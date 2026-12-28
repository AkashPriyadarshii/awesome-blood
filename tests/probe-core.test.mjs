import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  chooseManifest,
  classifyCheck,
  findLockfile,
  findManifests,
  normalizeHint,
  rankManifestPaths,
  safeRepoSlug,
} from '../scripts/lib/probe-core.mjs';

function makeRepo(tree) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-test-repo-'));
  for (const [rel, content] of Object.entries(tree)) {
    const full = path.join(dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

test('findManifests ignores heavy or hidden directories and sorts by depth', () => {
  const dir = makeRepo({
    'README.md': 'hello',
    'crates/b/package.blood': 'Package {}',
    'apps/a/package.blood': 'Package {}',
    'node_modules/pkg/package.blood': 'Package {}',
    'target/deep/package.blood': 'Package {}',
    'workspace.blood': 'Workspace {}',
  });
  try {
    const found = findManifests(dir);
    assert.deepEqual(found.manifests, ['apps/a/package.blood', 'crates/b/package.blood']);
    assert.deepEqual(found.workspaces, ['workspace.blood']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('chooseManifest prefers workspace root, then hint, then root manifest, then shallowest', () => {
  const workspace = makeRepo({ 'workspace.blood': 'Workspace {}', 'pkg/package.blood': 'Package {}' });
  const multi = makeRepo({ 'crates/a/package.blood': 'Package {}', 'apps/b/package.blood': 'Package {}', 'apps/c/package.blood': 'Package {}' });
  const empty = makeRepo({ 'README.md': 'no manifests here' });
  try {
    assert.deepEqual(chooseManifest(workspace), { subdir: '', reason: 'workspace.blood at repository root' });
    assert.deepEqual(chooseManifest(multi, 'apps/c/package.blood'), { subdir: 'apps/c', reason: 'manifest from discovery hint' });
    const shallow = chooseManifest(multi);
    assert.equal(shallow.subdir, 'apps/b');
    assert.match(shallow.reason, /subdirectory manifest \(3 packages found/);
    const fallback = chooseManifest(multi, 'missing/package.blood');
    assert.equal(fallback.subdir, 'apps/b');
    assert.deepEqual(chooseManifest(empty), { skip: 'no package.blood manifest found' });
    const root = makeRepo({ 'package.blood': 'Package {}', 'sub/package.blood': 'Package {}' });
    try {
      assert.equal(chooseManifest(root, 'sub/package.blood').subdir, 'sub');
      assert.deepEqual(chooseManifest(root), { subdir: '', reason: 'package.blood at repository root' });
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
    fs.rmSync(multi, { recursive: true, force: true });
    fs.rmSync(empty, { recursive: true, force: true });
  }
});

test('normalizeHint rejects absolute and traversal hints', () => {
  assert.equal(normalizeHint('./apps/a/package.blood'), 'apps/a/package.blood');
  assert.equal(normalizeHint('apps\\a\\package.blood'), 'apps/a/package.blood');
  assert.equal(normalizeHint('/etc/package.blood'), null);
  assert.equal(normalizeHint('apps/../package.blood'), null);
  assert.equal(normalizeHint('C:/x/package.blood'), null);
  assert.equal(normalizeHint(''), null);
  assert.equal(normalizeHint(undefined), null);
});

test('findLockfile prefers the package lockfile and falls back to the workspace root', () => {
  const root = makeRepo({ 'workspace.blood': 'Workspace {}' });
  const pkg = makeRepo({ 'package.blood': 'Package {}', 'package.lock': '{}' });
  const both = makeRepo({ 'package.lock': '{}', 'sub/package.lock': '{}' });
  try {
    assert.equal(findLockfile(root, root), null);
    assert.equal(findLockfile(pkg, pkg), path.join(pkg, 'package.lock'));
    assert.equal(findLockfile(both, path.join(both, 'sub')), path.join(both, 'sub', 'package.lock'));
    assert.equal(findLockfile(both, path.join(both, 'other')), path.join(both, 'package.lock'));
  } finally {
    for (const dir of [root, pkg, both]) fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('classifyCheck maps exit codes, timeouts, and spawn errors', () => {
  assert.deepEqual(classifyCheck({ exitCode: 0 }), { status: 'pass', exit_code: 0, summary: 'blood check passed (exit 0)' });
  const failed = classifyCheck({ exitCode: 1 });
  assert.equal(failed.status, 'fail');
  assert.equal(failed.exit_code, 1);
  const timedOut = classifyCheck({ exitCode: null, timedOut: true, timeoutMs: 180000 });
  assert.equal(timedOut.status, 'infra-error');
  assert.equal(timedOut.exit_code, null);
  assert.match(timedOut.summary, /timed out after 180s/);
  const spawn = classifyCheck({ exitCode: null, spawnError: new Error('spawn blood ENOENT\nmore') });
  assert.equal(spawn.status, 'infra-error');
  assert.match(spawn.summary, /could not run blood check: spawn blood ENOENT/);
  const killed = classifyCheck({ exitCode: null });
  assert.equal(killed.status, 'infra-error');
  assert.equal(killed.exit_code, null);
  assert.match(killed.summary, /killed by a signal/);
});

test('rankManifestPaths prefers root and primary packages over bench, fixture, and demo paths', () => {
  const input = [
    'checks/fixtures/projects/unknown-pin/package.blood',
    'bench/js/dom/package.blood',
    'docs/demo/package.blood',
    'pkg/app/package.blood',
    'crates/core/package.blood',
  ];
  assert.deepEqual(rankManifestPaths(input), [
    'crates/core/package.blood',
    'pkg/app/package.blood',
    'docs/demo/package.blood',
    'bench/js/dom/package.blood',
    'checks/fixtures/projects/unknown-pin/package.blood',
  ]);
  assert.equal(rankManifestPaths(['bench/a/package.blood', 'package.blood'])[0], 'package.blood');
  assert.deepEqual(rankManifestPaths([]), []);
});

test('safeRepoSlug produces filesystem- and artifact-name-safe slugs', () => {
  assert.equal(safeRepoSlug('zaydiscold/gyrase'), 'zaydiscold__gyrase');
  assert.equal(safeRepoSlug('InfinityTMBots/humanize.blood'), 'infinitytmbots__humanize__blood');
  assert.match(safeRepoSlug('a/b'), /^[a-z0-9_]+$/);
});
