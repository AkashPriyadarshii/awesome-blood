#!/usr/bin/env node
// Repository gate: data schemas, generated README parity, and secret/path scan.
import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORIES,
  ROOT,
  fromRoot,
  hasOnlyKeys,
  isHttpUrl,
  isIsoTimestamp,
  isPlainObject,
  isSafeRepo,
  readJson,
  safeSubdir,
  validateProject,
  validateResult,
} from './lib/common.mjs';
import { renderReadme } from './lib/render.mjs';

const errors = [];
const checks = [];
const fail = (message) => errors.push(message);
const pass = (label) => checks.push(label);

function checkProjects() {
  const data = readJson(fromRoot('data', 'projects.json'));
  if (!isPlainObject(data) || data.schema_version !== 1 || !Array.isArray(data.projects)) return fail('data/projects.json must be {schema_version:1, projects:[]}');
  if (!hasOnlyKeys(data, ['schema_version', 'projects'])) fail('data/projects.json has unknown top-level keys');
  if (data.projects.length === 0) fail('data/projects.json must contain at least one project');
  const repos = new Set();
  data.projects.forEach((project, index) => {
    for (const error of validateProject(project, index)) fail(`projects: ${error}`);
    if (typeof project?.repo === 'string') {
      const key = project.repo.toLowerCase();
      if (repos.has(key)) fail(`projects: duplicate repo ${project.repo}`);
      repos.add(key);
    }
  });
  for (const category of CATEGORIES) {
    if (!data.projects.some((project) => project?.category === category)) fail(`projects: category ${category} is empty`);
  }
  pass(`projects (${data.projects.length})`);
  return data;
}

function checkIgnored() {
  const data = readJson(fromRoot('data', 'ignored.json'), null);
  if (!data) return fail('data/ignored.json is missing');
  if (!isPlainObject(data) || data.schema_version !== 1 || !Array.isArray(data.ignored)) return fail('data/ignored.json must be {schema_version:1, ignored:[]}');
  const seen = new Set();
  data.ignored.forEach((item, index) => {
    if (!isPlainObject(item) || !hasOnlyKeys(item, ['repo', 'reason'])) fail(`ignored[${index}] must have only repo and reason`);
    if (!isSafeRepo(item?.repo)) fail(`ignored[${index}].repo must be owner/name`);
    if (typeof item?.reason !== 'string' || item.reason.length < 3 || item.reason.length > 200) fail(`ignored[${index}].reason must be 3-200 characters`);
    if (seen.has(String(item?.repo).toLowerCase())) fail(`ignored[${index}] duplicates ${item?.repo}`);
    seen.add(String(item?.repo).toLowerCase());
  });
  pass(`ignored (${data.ignored.length})`);
  return data;
}

function checkDiscovered() {
  const data = readJson(fromRoot('data', 'discovered.json'), null);
  if (!data) return { projects: [] };
  if (!isPlainObject(data) || data.schema_version !== 1 || !Array.isArray(data.projects)) return fail('data/discovered.json must be {schema_version:1, projects:[]}');
  const seen = new Set();
  data.projects.forEach((item, index) => {
    if (!isPlainObject(item) || !isSafeRepo(item.repo)) {
      fail(`discovered[${index}] must be an object with a safe repo`);
      return;
    }
    const key = item.repo.toLowerCase();
    if (seen.has(key)) fail(`discovered: duplicate ${item.repo}`);
    seen.add(key);
    if (!Array.isArray(item.signals) || item.signals.some((signal) => typeof signal !== 'string')) fail(`discovered[${index}].signals must be strings`);
    if (!Array.isArray(item.manifest_paths) || item.manifest_paths.some((entry) => typeof entry !== 'string' || !safeSubdir(entry) || !entry.endsWith('package.blood'))) {
      fail(`discovered[${index}].manifest_paths must be safe package.blood paths`);
    }
    if (!(item.stars === null || (Number.isInteger(item.stars) && item.stars >= 0))) fail(`discovered[${index}].stars must be a non-negative integer or null`);
  });
  if (data.errors !== undefined && (!Array.isArray(data.errors) || data.errors.some((entry) => typeof entry?.source !== 'string' || typeof entry?.message !== 'string'))) {
    fail('data/discovered.json errors must be {source, message}');
  }
  pass(`discovered (${data.projects.length})`);
  return data;
}

function checkRelease() {
  const release = readJson(fromRoot('data', 'blood-release.json'), null);
  if (!release) {
    fail('data/blood-release.json is missing');
    return null;
  }
  if (!isPlainObject(release) || release.schema_version !== 1) fail('blood-release.json schema_version must be 1');
  if (typeof release.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(release.version)) fail('blood-release.json version must be X.Y.Z');
  if (release.tag !== `v${release.version}`) fail('blood-release.json tag must be v<version>');
  if (!isIsoTimestamp(release.published_at)) fail('blood-release.json published_at must be ISO UTC');
  if (!isHttpUrl(release.html_url)) fail('blood-release.json html_url must be http(s)');
  const archive = release.assets?.['linux-x86_64'];
  const checksums = release.assets?.checksums;
  if (archive?.name !== `blood-${release.version}-linux-x86_64.tar.gz`) fail('blood-release.json linux-x86_64 asset name mismatch');
  if (!(Number.isInteger(archive?.size) && archive.size > 1_000_000)) fail('blood-release.json linux-x86_64 asset size invalid');
  if (!isHttpUrl(archive?.download_url)) fail('blood-release.json linux-x86_64 download_url must be http(s)');
  if (checksums?.name !== 'SHA256SUMS.txt' || !isHttpUrl(checksums?.download_url)) fail('blood-release.json checksums asset invalid');
  pass(`release (${release.tag})`);
  return release;
}

function checkCompat() {
  const compat = readJson(fromRoot('data', 'compat.json'), null);
  if (!compat) return { schema_version: 1, updated_at: null, blood_version: null, results: {} };
  if (!isPlainObject(compat) || compat.schema_version !== 1 || !isPlainObject(compat.results)) {
    fail('data/compat.json must be {schema_version:1, results:{}}');
    return { results: {} };
  }
  if (!hasOnlyKeys(compat, ['schema_version', 'updated_at', 'blood_version', 'results'])) fail('data/compat.json has unknown top-level keys');
  if (compat.updated_at !== null && !isIsoTimestamp(compat.updated_at)) fail('data/compat.json updated_at must be ISO UTC or null');
  if (compat.blood_version !== null && !/^\d+\.\d+\.\d+$/.test(compat.blood_version)) fail('data/compat.json blood_version must be X.Y.Z or null');
  for (const [key, result] of Object.entries(compat.results)) {
    for (const error of validateResult(result)) fail(`compat[${key}]: ${error}`);
    if (key !== key.toLowerCase() || key !== String(result?.repo).toLowerCase()) fail(`compat[${key}]: key must be lowercase repo matching result.repo`);
  }
  pass(`compat (${Object.keys(compat.results).length})`);
  return compat;
}

function checkHistory() {
  const dir = fromRoot('data', 'history', 'compat');
  if (!fs.existsSync(dir)) return pass('history (0)');
  let count = 0;
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith('.json')) {
      fail(`history: unexpected file ${name}`);
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) fail(`history: ${name} must be YYYY-MM-DD.json`);
    const data = readJson(path.join(dir, name));
    if (!isPlainObject(data) || data.schema_version !== 1 || data.date !== name.slice(0, 10) || !Array.isArray(data.results)) {
      fail(`history: ${name} has an unexpected shape`);
      continue;
    }
    for (const result of data.results) {
      for (const error of validateResult(result)) fail(`history ${name}: ${error}`);
    }
    count += 1;
  }
  pass(`history (${count})`);
}

function checkReadme({ projects, compat, release }) {
  const templateFile = fromRoot('README.template.md');
  const readmeFile = fromRoot('README.md');
  if (!fs.existsSync(templateFile)) return fail('README.template.md is missing');
  if (!fs.existsSync(readmeFile)) return fail('README.md is missing');
  if (!release) return;
  try {
    const rendered = renderReadme({ template: fs.readFileSync(templateFile, 'utf8'), projects: projects?.projects ?? [], compat, release });
    const current = fs.readFileSync(readmeFile, 'utf8');
    if (current !== rendered) fail('README.md is stale; run node scripts/aggregate.mjs');
    else pass('README parity');
  } catch (error) {
    fail(`README render failed: ${error.message}`);
  }
}

const SECRET_PATTERNS = [
  ['windows home path', /[A-Za-z]:[\\/]Users[\\/][^\\/\s"'`]+/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{20,}/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{20,}/],
  ['API secret key', /\bsk-[A-Za-z0-9]{20,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['env key assignment', /\b[A-Z0-9_]*_KEY=[A-Za-z0-9_\-]{12,}/],
  ['conflict marker', /^(?:<{7} |>{7} )/m],
];
const SKIP_DIRS = new Set(['.git', 'scratch', '_site', 'node_modules', 'probe-results', 'probe-out']);
const SKIP_FILES = new Set(['LICENSE']);
const TEXT_EXT = new Set(['.md', '.mjs', '.js', '.json', '.yml', '.yaml', '.html', '.css', '.svg', '.txt', '.sh', '']);

function scanSecrets() {
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      if (/\.(jks|keystore)$/.test(entry.name) || entry.name === '.dev.vars' || /^\.env(\.|$)/.test(entry.name) && entry.name !== '.env.example') {
        hits.push(`${path.relative(ROOT, full)} (forbidden file)`);
        continue;
      }
      if (SKIP_FILES.has(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!TEXT_EXT.has(ext)) continue;
      const stat = fs.statSync(full);
      if (stat.size > 512 * 1024) continue;
      const text = fs.readFileSync(full, 'utf8');
      const lines = text.split('\n');
      for (const [label, pattern] of SECRET_PATTERNS) {
        for (let index = 0; index < lines.length; index += 1) {
          if (pattern.test(lines[index])) {
            hits.push(`${path.relative(ROOT, full)}:${index + 1} (${label})`);
          }
        }
      }
    }
  };
  walk(ROOT);
  for (const hit of hits.slice(0, 20)) fail(`secret scan: ${hit}`);
  if (hits.length === 0) pass('secret scan');
}

const SKIP_README_PARITY = process.argv.includes('--skip-readme-parity');
const projects = checkProjects();
checkIgnored();
checkDiscovered();
const release = checkRelease();
const compat = checkCompat();
checkHistory();
if (SKIP_README_PARITY) {
  pass('README parity (skipped)');
} else {
  checkReadme({ projects, compat, release });
}
scanSecrets();

if (errors.length > 0) {
  console.error(`verify: FAILED (${errors.length} errors, ${checks.length} checks passed)`);
  for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`verify: ok (${checks.length} checks: ${checks.join(', ')})`);
