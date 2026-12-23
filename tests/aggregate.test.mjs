import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectResults, latestTimestamp, mergeHistory, mergeResult, mergeResults } from '../scripts/aggregate.mjs';
import { failResult, passResult, skipResult } from './fixtures.mjs';

const at = (time) => `2026-12-${String(time).padStart(2, '0')}T09:00:00.000Z`;

test('mergeResult keeps a real verdict when the incoming run is infra-error', () => {
  const existing = { ...passResult, checked_at: at(22) };
  const infra = { ...passResult, status: 'infra-error', exit_code: null, error_head: 'runner timeout', checked_at: at(23), summary: 'blood check timed out' };
  assert.deepEqual(mergeResult(existing, infra), existing);
  assert.deepEqual(mergeResult({ ...passResult, status: 'infra-error', checked_at: at(21) }, { ...infra, status: 'infra-error' }), { ...infra, checked_at: at(23) });
});

test('mergeResult lets a newer real verdict replace a previous infra-error or older verdict', () => {
  const oldInfra = { ...passResult, status: 'infra-error', exit_code: null, error_head: 'clone failed', checked_at: at(20) };
  const fresh = { ...failResult, checked_at: at(23) };
  assert.deepEqual(mergeResult(oldInfra, fresh), fresh);
  assert.deepEqual(mergeResult({ ...passResult, checked_at: at(22) }, { ...skipResult, checked_at: at(23) }), { ...skipResult, checked_at: at(23) });
  assert.deepEqual(mergeResult({ ...passResult, checked_at: at(23) }, { ...failResult, checked_at: at(22) }), { ...passResult, checked_at: at(23) });
  assert.deepEqual(mergeResult(undefined, fresh), fresh);
});

test('mergeResults is order-independent and returns sorted lowercase keys', () => {
  const batch = [
    { ...passResult, repo: 'Acme/Widget', checked_at: at(21) },
    { ...failResult, checked_at: at(22) },
    { ...passResult, repo: 'acme/widget', checked_at: at(23) },
  ];
  const forward = mergeResults({}, batch);
  const backward = mergeResults({}, [...batch].reverse());
  assert.deepEqual(forward, backward);
  assert.deepEqual(Object.keys(forward), ['acme/pipe', 'acme/widget']);
  assert.equal(forward['acme/widget'].checked_at, at(23));
});

test('mergeHistory dedupes array-shaped history by repo and keeps the newest verdict', () => {
  const previous = {
    schema_version: 1,
    date: '2026-12-23',
    results: [
      { ...passResult, checked_at: at(21) },
      { ...failResult, checked_at: at(22) },
      { ...passResult, checked_at: at(23) },
    ],
  };
  const merged = mergeHistory(previous, [{ ...failResult, checked_at: at(24) }]);
  assert.equal(merged.length, 2);
  const byRepo = Object.fromEntries(merged.map((result) => [result.repo, result]));
  assert.equal(byRepo['acme/widget'].status, 'pass');
  assert.equal(byRepo['acme/pipe'].checked_at, at(24));
  assert.deepEqual(mergeHistory(null, [passResult]), [passResult]);
});

test('latestTimestamp picks the newest checked_at or null when there are no results', () => {
  assert.equal(latestTimestamp({}), null);
  assert.equal(latestTimestamp(fixtureMap()), at(23));
});

function fixtureMap() {
  return {
    a: { ...passResult, checked_at: at(21) },
    b: { ...failResult, checked_at: at(23) },
    c: { ...skipResult, checked_at: at(22) },
  };
}

test('collectResults reads nested result files and rejects schema-invalid payloads', () => {
  const goodDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-results-'));
  const badDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-results-bad-'));
  try {
    fs.mkdirSync(path.join(goodDir, 'probe-a'));
    fs.writeFileSync(path.join(goodDir, 'probe-a', 'one.json'), JSON.stringify(passResult), 'utf8');
    fs.writeFileSync(path.join(goodDir, 'notes.txt'), 'ignored', 'utf8');
    const collected = collectResults(goodDir);
    assert.equal(collected.length, 1);
    assert.deepEqual(collected[0], passResult);

    fs.writeFileSync(path.join(badDir, 'bad.json'), JSON.stringify({ ...failResult, status: 'fail', error_head: '' }), 'utf8');
    assert.throws(() => collectResults(badDir), /invalid probe result.*fail result must include error_head/);
    assert.throws(() => collectResults(path.join(badDir, 'missing')), /results directory not found/);
    assert.deepEqual(collectResults(''), []);
  } finally {
    fs.rmSync(goodDir, { recursive: true, force: true });
    fs.rmSync(badDir, { recursive: true, force: true });
  }
});
