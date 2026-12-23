import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeRepo,
  safeSubdir,
  sanitizeOutput,
  validateProject,
  validateResult,
} from '../scripts/lib/common.mjs';
import { failResult, passResult, skipResult } from './fixtures.mjs';

test('isSafeRepo accepts normal coordinates and rejects traversal or malformed values', () => {
  assert.equal(isSafeRepo('zaydiscold/gyrase'), true);
  assert.equal(isSafeRepo('a/b.c_d-e'), true);
  for (const bad of ['', 'owner', 'owner/', '/repo', 'owner/repo/extra', '../etc', 'owner/..', 'owner/repo.git', 'own er/repo', 'owner/re po', '-bad/repo', null, 42]) {
    assert.equal(isSafeRepo(bad), false, `expected ${String(bad)} to be rejected`);
  }
});

test('safeSubdir allows empty and relative paths, rejects absolute and parent segments', () => {
  assert.equal(safeSubdir(''), true);
  assert.equal(safeSubdir('crates/core'), true);
  assert.equal(safeSubdir('package.blood'), true);
  for (const bad of ['/', '/abs', 'crates/../..', 'a//b', 'a/./b', 'a\\b', 'C:/x', 'a/', null]) {
    assert.equal(safeSubdir(bad), false, `expected ${String(bad)} to be rejected`);
  }
});

test('validateResult accepts every produced status shape', () => {
  assert.deepEqual(validateResult(passResult), []);
  assert.deepEqual(validateResult(failResult), []);
  assert.deepEqual(validateResult(skipResult), []);
});

test('validateResult rejects malformed or unsafe results', () => {
  const cases = [
    [{ ...passResult, schema_version: 2 }, /schema_version/],
    [{ ...passResult, repo: '../evil' }, /repo must be/],
    [{ ...passResult, head_sha: 'xyz' }, /head_sha/],
    [{ ...passResult, subdir: '/etc' }, /subdir/],
    [{ ...passResult, blood_version: 'latest' }, /blood_version/],
    [{ ...passResult, status: 'passed' }, /status must be/],
    [{ ...passResult, command: 'blood test' }, /command/],
    [{ ...passResult, exit_code: 300 }, /exit_code/],
    [{ ...passResult, summary: '' }, /summary/],
    [{ ...passResult, error_head: 'x'.repeat(2001) }, /error_head/],
    [{ ...passResult, error_head: Array.from({ length: 21 }, () => 'line').join('\n') }, /20 lines/],
    [{ ...passResult, checked_at: '2026-12-23 09:00' }, /checked_at/],
    [{ ...passResult, run_url: 'javascript:alert(1)' }, /run_url/],
    [{ ...passResult, run_url: 'https://github.com/someone/else/actions/runs/1' }, /this repository/],
    [{ ...passResult, checked_at: new Date(Date.now() + 86400000).toISOString() }, /future/],
    [{ ...failResult, error_head: '' }, /fail result must include error_head/],
    [{ ...passResult, extra: true }, /unknown keys/],
    [null, /must be an object/],
  ];
  for (const [value, pattern] of cases) {
    const errors = validateResult(value);
    assert.ok(errors.some((error) => pattern.test(error)), `expected ${pattern} in ${JSON.stringify(errors)}`);
  }
});

test('validateProject accepts a minimal entry and rejects bad fields', () => {
  assert.deepEqual(validateProject({ repo: 'acme/widget', name: 'Widget', category: 'Apps', description: 'A widget built in Blood.' }), []);
  assert.deepEqual(validateProject({ repo: 'acme/widget', name: 'Widget', category: 'Apps', description: 'A widget built in Blood.', homepage: 'https://example.com', tags: ['cli', 'blood-lang'] }), []);
  assert.ok(validateProject({ repo: 'acme/widget', name: 'Widget', category: 'Tools', description: 'A widget built in Blood.' }).some((error) => /category/.test(error)));
  assert.ok(validateProject({ repo: 'acme/widget', name: 'W', category: 'Apps', description: 'short' }).some((error) => /description/.test(error)));
  assert.ok(validateProject({ repo: 'acme/widget', name: 'Widget', category: 'Apps', description: 'A widget built in Blood.', extra: 1 }).some((error) => /unknown keys/.test(error)));
  assert.ok(validateProject({ repo: 'acme/widget', name: 'Widget', category: 'Apps', description: 'A widget built in Blood.', tags: ['Bad Tag'] }).some((error) => /lowercase slugs/.test(error)));
});

test('sanitizeOutput strips ANSI, control characters, and token-like secrets', () => {
  const fakeToken = ['gh', 'p_', 'A'.repeat(24)].join('');
  const raw = `\u001b[31merror:\u001b[0m boom\u0007\r\n  --> a.blood:1\nAuthorization: Bearer abc123\nleaked ${fakeToken} here\n${'line\n'.repeat(40)}`;
  const cleaned = sanitizeOutput(raw);
  assert.ok(!cleaned.includes('\u001b'));
  assert.ok(!cleaned.includes('\u0007'));
  assert.ok(cleaned.includes('error: boom'));
  assert.ok(!cleaned.includes(fakeToken));
  assert.ok(cleaned.includes('[redacted-token]'));
  assert.ok(!cleaned.includes('Bearer abc123'));
  assert.ok(!cleaned.includes('\r'));
  assert.ok(cleaned.split('\n').length <= 20);
  assert.ok(cleaned.length <= 2000);
});

test('sanitizeOutput trims blank edges, long lines, and enforces character cap', () => {
  const cleaned = sanitizeOutput('\n\n\nhello\n\n\n', { maxLines: 20 });
  assert.equal(cleaned, 'hello');
  const long = sanitizeOutput('x'.repeat(500), { maxLineLen: 100 });
  assert.equal(long.length, 100);
  const capped = sanitizeOutput(Array.from({ length: 20 }, () => 'y'.repeat(300)).join('\n'), { maxLines: 20, maxChars: 2000 });
  assert.ok(capped.length <= 2000);
  assert.equal(sanitizeOutput(null), '');
});
