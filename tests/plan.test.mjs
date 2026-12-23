import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(ROOT, 'scripts', 'plan-matrix.mjs');

function runPlan(args = [], env = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, SPIKE_REPOS: '', PLAN_MAX_MATRIX: '', ...env },
    timeout: 20000,
  });
}

test('spike override is deterministic and returns curated names plus manifest hints', () => {
  const repos = 'zaydiscold/gyrase, infinitytmbots/humanize.blood';
  const first = runPlan(['--repos', repos]);
  const second = runPlan(['--repos', repos]);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stdout, second.stdout);
  const data = JSON.parse(first.stdout);
  assert.equal(data.count, '2');
  assert.match(data.blood_version, /^\d+\.\d+\.\d+$/);
  assert.equal(data.tag, `v${data.blood_version}`);
  assert.deepEqual(data.matrix.include.map((entry) => entry.repo), ['zaydiscold/gyrase', 'infinitytmbots/humanize.blood']);
  for (const entry of data.matrix.include) {
    assert.deepEqual(Object.keys(entry).sort(), ['manifest_hint', 'name', 'repo', 'slug']);
    assert.match(entry.slug, /^[a-z0-9_]+$/);
    assert.ok(entry.name.length > 0);
  }
  const humanize = data.matrix.include.find((entry) => entry.repo === 'infinitytmbots/humanize.blood');
  assert.equal(humanize.slug, 'infinitytmbots__humanize__blood');
});

test('spike slugs stay unique when different repos normalize to the same slug', () => {
  const result = runPlan(['--repos', 'a-b/c,a/b-c']);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.deepEqual(data.matrix.include.map((entry) => entry.slug), ['a__b__c', 'a__b__c-2']);
});

test('invalid spike repo is rejected with a non-zero exit', () => {
  const result = runPlan(['--repos', '../evil,owner/repo']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid repo in spike list/);
});

test('rotation batches are bounded, unique, and deterministic', () => {
  const first = runPlan([], { PLAN_MAX_MATRIX: '10' });
  const second = runPlan([], { PLAN_MAX_MATRIX: '10' });
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stdout, second.stdout);
  const data = JSON.parse(first.stdout);
  assert.equal(data.count, '10');
  assert.equal(data.matrix.include.length, 10);
  const repos = data.matrix.include.map((entry) => entry.repo.toLowerCase());
  assert.equal(new Set(repos).size, repos.length);
  const slugs = data.matrix.include.map((entry) => entry.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const entry of data.matrix.include) {
    assert.ok(!entry.repo.toLowerCase().startsWith('anomalyco/'));
    assert.match(entry.repo, /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/);
  }
});

test('unknown arguments fail loudly', () => {
  const result = runPlan(['--bogus']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown argument: --bogus/);
});
