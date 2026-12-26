#!/usr/bin/env node
// CI-only probe: clone a public repo without credentials, run `blood check`, emit sanitized JSON.
// Never run this in a job that holds a write token or secrets.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isSafeRepo, isoNow, sanitizeOutput, writeJson } from './lib/common.mjs';
import { chooseManifest, classifyCheck, findLockfile } from './lib/probe-core.mjs';

function parseArgs(argv) {
  const args = { repo: '', version: '', hint: '', out: '', timeoutMs: Number(process.env.PROBE_TIMEOUT_MS || 120000), bloodBin: process.env.BLOOD_BIN || 'blood' };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === '--repo') args.repo = argv[++i] || '';
    else if (key === '--version') args.version = argv[++i] || '';
    else if (key === '--hint') args.hint = argv[++i] || '';
    else if (key === '--out') args.out = argv[++i] || '';
    else if (key === '--timeout-ms') args.timeoutMs = Number(argv[++i]);
    else if (key === '--blood-bin') args.bloodBin = argv[++i] || 'blood';
    else throw new Error(`unknown argument: ${key}`);
  }
  if (!isSafeRepo(args.repo)) throw new Error(`invalid --repo: ${args.repo}`);
  if (!/^\d+\.\d+\.\d+$/.test(args.version)) throw new Error(`invalid --version: ${args.version}`);
  if (!args.out) throw new Error('--out is required');
  if (!Number.isFinite(args.timeoutMs) || args.timeoutMs < 1000) throw new Error('invalid --timeout-ms');
  return args;
}

function cleanEnv(version, extra = {}) {
  const allow = ['PATH', 'USER', 'LOGNAME', 'LANG', 'LC_ALL', 'TMPDIR', 'TMP', 'TEMP', 'TERM', 'CC', 'CXX', 'BLOOD_STD_STORE'];
  const env = { CI: 'true', NO_COLOR: '1', BLOOD_TOOLCHAIN: version, BLOOD_TOOLCHAIN_AUTO: '0', BLOOD_CPU: 'generic' };
  for (const key of allow) if (typeof process.env[key] === 'string') env[key] = process.env[key];
  return { ...env, ...extra };
}

function runUrl() {
  const server = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repo = process.env.GITHUB_REPOSITORY;
  const runId = process.env.GITHUB_RUN_ID;
  return repo && runId ? `${server}/${repo}/actions/runs/${runId}` : undefined;
}

function baseResult(args, status, fields) {
  const result = {
    schema_version: 1,
    repo: args.repo,
    head_sha: fields.head_sha ?? '',
    subdir: fields.subdir ?? '',
    blood_version: args.version,
    status,
    command: 'blood check',
    exit_code: fields.exit_code ?? null,
    summary: String(fields.summary || '').slice(0, 200),
    error_head: sanitizeOutput(fields.error_head || ''),
    checked_at: isoNow(),
  };
  const url = runUrl();
  if (url) result.run_url = url;
  return result;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-probe-'));
  const repoDir = path.join(tmpRoot, 'repo');
  const probeHome = path.join(tmpRoot, 'home');
  const bloodCache = path.join(tmpRoot, 'blood-cache');
  fs.mkdirSync(probeHome, { recursive: true });
  fs.mkdirSync(bloodCache, { recursive: true });
  const gitIsolation = {
    HOME: probeHome,
    BLOOD_CACHE_DIR: bloodCache,
    GIT_TERMINAL_PROMPT: '0',
    GIT_ALLOW_PROTOCOL: 'https',
    GIT_LFS_SKIP_SMUDGE: '1',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: os.devNull,
  };
  let result;
  try {
    const versionCheck = spawnSync(args.bloodBin, ['--version'], {
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv(args.version, { HOME: probeHome, BLOOD_CACHE_DIR: bloodCache }),
      maxBuffer: 1024 * 1024,
    });
    const versionText = sanitizeOutput(`${versionCheck.stdout || ''} ${versionCheck.stderr || ''}`, { maxLines: 2, maxChars: 160, maxLineLen: 160 });
    if (versionCheck.error || versionCheck.status !== 0) {
      result = baseResult(args, 'infra-error', { summary: 'blood --version failed', error_head: versionText || String(versionCheck.error?.message || '') });
    } else if (!versionText.includes(args.version)) {
      result = baseResult(args, 'infra-error', { summary: `toolchain mismatch: expected ${args.version}`, error_head: versionText });
    } else {
      const clone = spawnSync(
        'git',
        ['clone', '--depth', '1', '--no-tags', '--single-branch', '--recurse-submodules', '--shallow-submodules', `https://github.com/${args.repo}.git`, repoDir],
        {
          encoding: 'utf8',
          timeout: 180000,
          env: cleanEnv(args.version, gitIsolation),
          maxBuffer: 8 * 1024 * 1024,
        },
      );
      if (clone.error || clone.status !== 0) {
        const timedOut = clone.error?.code === 'ETIMEDOUT';
        const cloneOut = `${clone.stderr || ''}\n${clone.stdout || ''}`;
        const inaccessible = /could not read Username|Repository not found|authentication failed/i.test(cloneOut);
        const summary = timedOut
          ? 'git clone timed out'
          : inaccessible
            ? 'repository inaccessible (private, deleted, or renamed)'
            : `git clone failed (exit ${clone.status ?? 'none'})`;
        result = baseResult(args, 'infra-error', { summary, error_head: cloneOut || String(clone.error?.message || '') });
      } else {
        const head = spawnSync('git', ['-C', repoDir, 'rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 15000, env: cleanEnv(args.version, gitIsolation) });
        const headSha = head.status === 0 ? String(head.stdout).trim().toLowerCase() : '';
        const manifest = chooseManifest(repoDir, args.hint);
        if (manifest.skip) {
          result = baseResult(args, 'skip', { head_sha: /^[0-9a-f]{40}$/.test(headSha) ? headSha : '', summary: manifest.skip });
        } else {
          const packageDir = manifest.subdir ? path.join(repoDir, ...manifest.subdir.split('/')) : repoDir;
          const lockfile = findLockfile(repoDir, packageDir);
          let fetchIssue = null;
          if (lockfile) {
            const fetchTimeout = Math.min(args.timeoutMs, 120000);
            let fetch = spawnSync(args.bloodBin, ['pkg', 'fetch'], {
              cwd: packageDir,
              encoding: 'utf8',
              timeout: fetchTimeout,
              killSignal: 'SIGKILL',
              env: cleanEnv(args.version, gitIsolation),
              maxBuffer: 4 * 1024 * 1024,
            });
            let fetchOut = `${fetch.stderr || ''}\n${fetch.stdout || ''}`;
            let fetchCmd = 'blood pkg fetch';
            // When package.lock pins an older Blood release than the target toolchain, retry once with `blood pkg update` in the ephemeral clone.
            if (!fetch.error && fetch.status !== 0 && /exceeds its package\.blood edge|run\s+blood\s+pkg\s+update/i.test(fetchOut)) {
              const update = spawnSync(args.bloodBin, ['pkg', 'update'], {
                cwd: packageDir,
                encoding: 'utf8',
                timeout: fetchTimeout,
                killSignal: 'SIGKILL',
                env: cleanEnv(args.version, gitIsolation),
                maxBuffer: 4 * 1024 * 1024,
              });
              if (!update.error && update.status === 0) {
                fetch = spawnSync(args.bloodBin, ['pkg', 'fetch'], {
                  cwd: packageDir,
                  encoding: 'utf8',
                  timeout: fetchTimeout,
                  killSignal: 'SIGKILL',
                  env: cleanEnv(args.version, gitIsolation),
                  maxBuffer: 4 * 1024 * 1024,
                });
                fetchOut = `${fetch.stderr || ''}\n${fetch.stdout || ''}`;
              } else {
                fetchCmd = 'blood pkg update';
                fetch = update;
                fetchOut = `${update.stderr || ''}\n${update.stdout || ''}`;
              }
            }
            const fetchTimedOut = fetch.error?.code === 'ETIMEDOUT';
            if (fetch.error || fetch.status !== 0) {
              fetchIssue = {
                summary: fetchTimedOut ? `${fetchCmd} timed out` : `${fetchCmd} failed (exit ${fetch.status ?? 'none'})`,
                error_head: sanitizeOutput(fetchOut || String(fetch.error?.message || '')),
              };
            }
          }
          if (fetchIssue) {
            // Locked dependencies could not be fetched, so this is not a verdict on the project's code.
            result = baseResult(args, 'infra-error', {
              head_sha: /^[0-9a-f]{40}$/.test(headSha) ? headSha : '',
              subdir: manifest.subdir,
              summary: fetchIssue.summary,
              error_head: fetchIssue.error_head,
            });
          } else {
            const check = spawnSync(args.bloodBin, ['check'], {
              cwd: packageDir,
              encoding: 'utf8',
              timeout: args.timeoutMs,
              killSignal: 'SIGKILL',
              env: cleanEnv(args.version, gitIsolation),
              maxBuffer: 4 * 1024 * 1024,
            });
            const timedOut = check.error?.code === 'ETIMEDOUT';
            const verdict = classifyCheck({ exitCode: check.status, timedOut, spawnError: timedOut ? null : check.error, timeoutMs: args.timeoutMs });
            const rawOutput = `${check.stderr || ''}\n${check.stdout || ''}`.trim();
            let errorHead = verdict.status === 'pass' ? '' : sanitizeOutput(rawOutput);
            if (verdict.status === 'fail' && !errorHead) errorHead = `blood check exited with code ${verdict.exit_code} and no output`;
            const suffix = manifest.subdir ? ` [subdir: ${manifest.subdir}]` : '';
            result = baseResult(args, verdict.status, {
              head_sha: /^[0-9a-f]{40}$/.test(headSha) ? headSha : '',
              subdir: manifest.subdir,
              exit_code: verdict.exit_code,
              summary: `${verdict.summary}${suffix}`.slice(0, 200),
              error_head: errorHead,
            });
          }
        }
      }
    }
  } catch (error) {
    result = baseResult(args, 'infra-error', {
      summary: `probe error: ${String(error.message || error).split('\n')[0]}`,
      error_head: sanitizeOutput(error.stack || String(error)),
    });
  } finally {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 2 });
    } catch {
      // best-effort cleanup; the runner is ephemeral
    }
  }
  writeJson(args.out, result);
  console.log(`probe: ${result.repo} -> ${result.status} (${result.summary})`);
}

try {
  main();
} catch (error) {
  console.error(`probe failed before writing a result: ${error.message}`);
  process.exit(1);
}
