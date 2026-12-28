import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'target', 'dist', 'build', '.blood', '.cache', 'vendor', '.next']);
const MAX_DEPTH = 5;
const MAX_ENTRIES = 6000;

function walk(dir, depth, state, manifests, workspaces) {
  if (depth > MAX_DEPTH || state.entries > MAX_ENTRIES) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (++state.entries > MAX_ENTRIES) return;
    if (entry.name === '.git' || (entry.isDirectory() && SKIP_DIRS.has(entry.name))) continue;
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      walk(full, depth + 1, state, manifests, workspaces);
    } else if (entry.isFile()) {
      const rel = path.relative(state.base, full).split(path.sep).join('/');
      if (entry.name === 'package.blood') manifests.push(rel);
      else if (entry.name === 'workspace.blood') workspaces.push(rel);
    }
  }
}

const SECONDARY_SEGMENTS = new Set([
  'bench', 'benchmarks', 'checks', 'demo', 'demos', 'doc', 'docs',
  'example', 'examples', 'experimental', 'fixture', 'fixtures',
  'release-examples', 'sample', 'samples', 'test', 'tests',
]);

function manifestRank(relPath) {
  if (relPath === 'package.blood') return 0;
  const parts = relPath.toLowerCase().split('/').slice(0, -1);
  return parts.some((part) => SECONDARY_SEGMENTS.has(part)) ? 2 : 1;
}

export function rankManifestPaths(paths) {
  if (!Array.isArray(paths) || paths.length === 0) return [];
  return [...paths].sort(
    (a, b) =>
      manifestRank(a) - manifestRank(b) ||
      a.split('/').length - b.split('/').length ||
      a.localeCompare(b),
  );
}

export function findManifests(repoDir) {
  const manifests = [];
  const workspaces = [];
  walk(repoDir, 0, { base: repoDir, entries: 0 }, manifests, workspaces);
  const byDepth = (a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b);
  const ranked = rankManifestPaths(manifests);
  workspaces.sort(byDepth);
  return { manifests: ranked, workspaces };
}

export function normalizeHint(hint) {
  if (typeof hint !== 'string') return null;
  let value = hint.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (value === '' || value.startsWith('/') || /^[A-Za-z]:/.test(value)) return null;
  while (value.startsWith('./')) value = value.slice(2);
  if (value.split('/').some((part) => part === '' || part === '.' || part === '..')) return null;
  return value;
}

export function chooseManifest(repoDir, hint = '') {
  const { manifests, workspaces } = findManifests(repoDir);
  if (workspaces.includes('workspace.blood')) return { subdir: '', reason: 'workspace.blood at repository root' };
  const cleanHint = normalizeHint(hint);
  if (cleanHint && manifests.includes(cleanHint)) {
    const subdir = path.posix.dirname(cleanHint);
    return { subdir: subdir === '.' ? '' : subdir, reason: 'manifest from discovery hint' };
  }
  if (manifests.includes('package.blood')) return { subdir: '', reason: 'package.blood at repository root' };
  if (workspaces.length > 0) {
    const subdir = path.posix.dirname(workspaces[0]);
    return { subdir: subdir === '.' ? '' : subdir, reason: 'nested workspace.blood' };
  }
  if (manifests.length === 0) return { skip: 'no package.blood manifest found' };
  const first = manifests[0];
  const subdir = path.posix.dirname(first);
  const extra = manifests.length > 1 ? ` (${manifests.length} packages found; shallowest chosen)` : '';
  return { subdir: subdir === '.' ? '' : subdir, reason: `subdirectory manifest${extra}` };
}

// A lockfile means `blood check` may refuse to resolve dependencies until they are fetched.
export function findLockfile(repoDir, packageDir) {
  for (const dir of [packageDir, repoDir]) {
    const candidate = path.join(dir, 'package.lock');
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

export function classifyCheck({ exitCode, timedOut = false, spawnError = null, timeoutMs = 120000 }) {
  if (timedOut) {
    return { status: 'infra-error', exit_code: null, summary: `blood check timed out after ${Math.round(timeoutMs / 1000)}s` };
  }
  if (spawnError) {
    const message = String(spawnError.message || spawnError).split('\n')[0].slice(0, 140);
    return { status: 'infra-error', exit_code: null, summary: `could not run blood check: ${message}` };
  }
  if (exitCode === null || exitCode === undefined) {
    return { status: 'infra-error', exit_code: null, summary: 'blood check was killed by a signal before exiting' };
  }
  if (exitCode === 0) {
    return { status: 'pass', exit_code: 0, summary: 'blood check passed (exit 0)' };
  }
  return { status: 'fail', exit_code: Number.isInteger(exitCode) ? exitCode : null, summary: `blood check reported diagnostics (exit ${exitCode})` };
}

export function safeRepoSlug(repo) {
  return repo.toLowerCase().replace(/[^a-z0-9]+/g, '__').replace(/^_+|_+$/g, '').slice(0, 70);
}
