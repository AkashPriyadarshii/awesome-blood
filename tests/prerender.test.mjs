import test from 'node:test';
import assert from 'node:assert/strict';
import { prerenderHtml, withNoindex } from '../scripts/lib/prerender.mjs';
import { fixtureCompat, projects, release } from './fixtures.mjs';

const template = [
  '<span id="release-tag">{{RELEASE_TAG}}</span>',
  '<span id="stat-total">{{STAT_TOTAL}}</span>',
  '<span id="stat-pass">{{STAT_PASS}}</span>',
  '<span id="stat-fail">{{STAT_FAIL}}</span>',
  '<span id="stat-skip">{{STAT_SKIP}}</span>',
  '<span id="stat-skip-sub">{{STAT_SKIP_SUB}}</span>',
  '<span id="stat-updated">{{STAT_UPDATED}}</span>',
  '<p id="release-line">{{RELEASE_LINE}}</p>',
  '<p id="result-count">{{RESULT_COUNT}}</p>',
  '<div id="empty"{{EMPTY_HIDDEN}}></div>',
  '<div id="result-list">{{RESULT_CARDS}}</div>',
  '<div id="pending-wrap"{{PENDING_HIDDEN}}><span id="pending-count">{{PENDING_COUNT}}</span><ul id="pending-list">{{PENDING_CHIPS}}</ul></div>',
].join('\n');

test('prerenderHtml inlines verdicts, stats, and pending projects', () => {
  const html = prerenderHtml(template, { projects, compat: fixtureCompat, release });
  assert.ok(html.includes('<span id="release-tag">v0.0.19</span>'));
  assert.ok(html.includes('<span id="stat-total">3</span>'));
  assert.ok(html.includes('<span id="stat-pass">1</span>'));
  assert.ok(html.includes('<span id="stat-fail">1</span>'));
  assert.ok(html.includes('<span id="stat-skip">1</span>'));
  assert.ok(html.includes('no manifest 1 · infra 0'));
  assert.ok(html.includes('3 verdicts on Blood 0.0.19'));
  assert.ok(html.includes('id="empty" hidden'));
  assert.ok(html.includes('id="acme/widget"'));
  assert.ok(html.includes('id="acme/pipe"'));
  assert.ok(html.includes('<span id="pending-count">(1)</span>'));
  assert.ok(html.includes('href="https://github.com/acme/demo"'));
  assert.ok(!html.includes('{{'));
});

test('prerenderHtml escapes project text and never emits raw script tags', () => {
  const html = prerenderHtml(template, { projects, compat: fixtureCompat, release });
  assert.ok(html.includes('Tooling with &lt;script&gt; in the description.'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;b&gt;not html&lt;/b&gt;'));
});

test('prerenderHtml shows the empty state when no verdict exists', () => {
  const html = prerenderHtml(template, { projects, compat: { results: {} }, release });
  assert.ok(html.includes('<div id="empty"></div>'));
  assert.ok(html.includes('<span id="stat-total">0</span>'));
  assert.ok(!html.includes('class="result"'));
  assert.ok(html.includes('id="pending-count">(4)'));
});

test('withNoindex injects the robots meta exactly once', () => {
  const html = '<!doctype html><html><head><title>x</title></head><body></body></html>';
  const once = withNoindex(html);
  assert.ok(once.includes('<meta name="robots" content="noindex, follow">'));
  assert.equal(withNoindex(once), once);
});

test('prerenderHtml rejects an unknown placeholder', () => {
  assert.throws(() => prerenderHtml(`${template}\n{{UNKNOWN_TOKEN}}`, { projects, compat: fixtureCompat, release }), /unknown placeholder/);
});
