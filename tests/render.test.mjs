import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { countResults, mdCell, renderBadge, renderLlmsFullTxt, renderLlmsTxt, renderReadme, renderSiteMarkdown } from '../scripts/lib/render.mjs';
import { fixtureCompat, passResult, projects, release } from './fixtures.mjs';

const template = fs.readFileSync(new URL('./fixtures/readme.template.md', import.meta.url), 'utf8');
const golden = fs.readFileSync(new URL('./fixtures/readme.golden.md', import.meta.url), 'utf8');

test('renderReadme matches the golden fixture byte for byte', () => {
  const rendered = renderReadme({ template, projects, compat: fixtureCompat, release });
  assert.equal(rendered, golden);
  assert.ok(rendered.endsWith('\n'));
});

test('renderReadme is deterministic and order-independent for results', () => {
  const reversed = {
    ...fixtureCompat,
    results: Object.fromEntries(Object.entries(fixtureCompat.results).reverse()),
  };
  const first = renderReadme({ template, projects, compat: fixtureCompat, release });
  const second = renderReadme({ template, projects, compat: fixtureCompat, release });
  const third = renderReadme({ template, projects, compat: reversed, release });
  assert.equal(first, second);
  assert.equal(first, third);
});

test('renderReadme rejects templates with missing or unknown tokens', () => {
  assert.throws(() => renderReadme({ template: '# no tokens', projects, compat: fixtureCompat, release }), /missing token \{\{STATS\}\}/);
  const unknown = `${template}\n{{UNKNOWN_TOKEN}}\n`;
  assert.throws(() => renderReadme({ template: unknown, projects, compat: fixtureCompat, release }), /unknown token/);
  assert.throws(() => renderReadme({ template, projects, compat: fixtureCompat, release: null }), /release metadata is required/);
});

test('renderReadme handles the empty (pre-verification) state', () => {
  const emptyCompat = { schema_version: 1, updated_at: null, blood_version: null, results: {} };
  const rendered = renderReadme({ template, projects, compat: emptyCompat, release });
  assert.ok(rendered.includes('**0 of 4 checked** · target Blood `0.0.19` · first matrix run queued'));
  assert.ok(rendered.includes('⏳ pending'));
  assert.ok(rendered.includes('checked pending'));
  assert.ok(rendered.includes('`0.0.19`'));
  assert.ok(!rendered.includes('## Also checked'));
  assert.ok(!rendered.includes('compiler output'));
});

test('renderReadme lists uncurated results separately and builds a matching table of contents', () => {
  const extra = {
    ...passResult,
    repo: 'other/extra',
    summary: 'blood check passed (exit 0)',
    checked_at: '2026-12-23T09:30:00.000Z',
  };
  const compat = { ...fixtureCompat, results: { ...fixtureCompat.results, 'other/extra': extra } };
  const rendered = renderReadme({ template, projects, compat, release });
  assert.ok(rendered.includes('## Also checked'));
  assert.ok(rendered.includes('| [other/extra](https://github.com/other/extra) | ✅ pass | `0.0.19` | 2026-12-23 |'));
  // Curated repos appear in the catalog only, not twice.
  assert.equal(rendered.split('https://github.com/acme/widget').length - 1, 1);
  assert.ok(rendered.includes('**Contents:** [Apps](#apps-1) (1) · [Libraries](#libraries-1) (1) · [Tooling](#tooling-1) (1) · [Examples](#examples-1) (1)'));
  assert.ok(rendered.includes('### Apps (1)'));
});

test('renderReadme escapes unsafe HTML and markdown table pipes', () => {
  const rendered = renderReadme({ template, projects, compat: fixtureCompat, release });
  assert.ok(rendered.includes('Pipe &#124; Tool'));
  assert.ok(rendered.includes('&lt;b&gt;not html&lt;/b&gt;'));
  assert.ok(!rendered.includes('<script>'));
  assert.ok(!rendered.includes('<b>not html</b>'));
});

test('mdCell escapes table and code-span delimiters', () => {
  assert.equal(mdCell('a|b [c] `d` <e>'), 'a&#124;b &#91;c&#93; &#96;d&#96; &lt;e&gt;');
});

test('countResults counts statuses and tolerates a results map', () => {
  assert.deepEqual(countResults(fixtureCompat.results), { total: 3, pass: 1, fail: 1, skip: 1, 'infra-error': 0 });
  assert.deepEqual(countResults([]), { total: 0, pass: 0, fail: 0, skip: 0, 'infra-error': 0 });
});

test('renderBadge emits a valid SVG for every status and escapes the label', () => {
  for (const [status, color] of [['pass', '#2da44e'], ['fail', '#cf222e'], ['skip', '#6e7781'], ['infra-error', '#9a6700']]) {
    const svg = renderBadge({ result: { status }, version: '0.0.19' });
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.endsWith('</svg>'));
    assert.ok(svg.includes(color));
    assert.ok(svg.includes('Blood 0.0.19'));
    assert.ok(!svg.includes('&') || svg.includes('&amp;') || svg.includes('&lt;') || svg.includes('&quot;') || svg.includes('&#39;'));
  }
  const pending = renderBadge({ result: undefined, version: '0.0.19' });
  assert.ok(pending.includes('0.0.19 · pending'));
  assert.ok(pending.includes('#6e7781'));
});

test('renderLlmsTxt points agents at data and lists verdicts', () => {
  const text = renderLlmsTxt({ projects, compat: fixtureCompat, release });
  assert.ok(text.startsWith('# Awesome Blood — Verified'));
  assert.ok(text.includes('Not affiliated with Anomaly'));
  assert.ok(text.includes('https://awesome-blood.pages.dev/data/compat.json'));
  assert.ok(text.includes('PASS acme/widget'));
  assert.ok(text.includes('FAIL acme/pipe'));
  assert.ok(text.includes('3 checked on Blood 0.0.19, 1 pass, 1 fail, 1 skip, 0 infra-error'));
  const pendingText = renderLlmsTxt({ projects, compat: { results: {} }, release });
  assert.ok(pendingText.includes('Pending: first verification run has not completed yet.'));
  const full = renderLlmsFullTxt({ projects, compat: fixtureCompat, release });
  assert.ok(full.includes('Full context: https://awesome-blood.pages.dev/llms-full.txt'));
  assert.ok(full.includes('## Method'));
  assert.ok(full.includes('## Statuses'));
  assert.ok(full.includes('## Limits'));
  assert.ok(full.includes('experimental windows-x86_64'));
});

test('verdicts from an earlier release are reported separately from the current release', () => {
  const mixed = {
    schema_version: 1,
    updated_at: '2026-12-24T09:00:00.000Z',
    blood_version: '0.0.20',
    results: {
      'acme/widget': { ...fixtureCompat.results['acme/widget'], blood_version: '0.0.20', checked_at: '2026-12-24T09:00:00.000Z' },
      'acme/pipe': fixtureCompat.results['acme/pipe'],
      'acme/lib': fixtureCompat.results['acme/lib'],
    },
  };
  const nextRelease = { ...release, tag: 'v0.0.20', version: '0.0.20', published_at: '2026-12-24T08:00:00.000Z' };
  const rendered = renderReadme({ template, projects, compat: mixed, release: nextRelease });
  assert.ok(rendered.includes('**1 of 4 checked on Blood `0.0.20`** · ✅ 1 pass · ❌ 0 fail'));
  assert.ok(rendered.includes('2 older verdicts awaiting re-check'));
  assert.ok(rendered.includes('| [Pipe &#124; Tool](https://github.com/acme/pipe) | Tooling with &lt;script&gt; in the description. | ❌ fail |'));
  assert.ok(rendered.includes('<b>acme/pipe</b> (`crates/pipe`)'));
  const text = renderLlmsTxt({ projects, compat: mixed, release: nextRelease });
  assert.ok(text.includes('Results: 1 checked on Blood 0.0.20, 1 pass, 0 fail, 0 skip, 0 infra-error'));
  assert.ok(text.includes('2 older verdicts from earlier releases awaiting re-check'));

  const allStale = { ...mixed, results: { 'acme/pipe': fixtureCompat.results['acme/pipe'] } };
  const staleRendered = renderReadme({ template, projects, compat: allStale, release: nextRelease });
  assert.ok(staleRendered.includes('No verdicts yet on Blood `0.0.20`'));
});

test('llms.txt and the Markdown twin carry when-to-use guidance and pages.dev links', () => {
  const text = renderLlmsTxt({ projects, compat: fixtureCompat, release });
  assert.ok(text.includes('## When to use this'));
  assert.ok(text.includes('## When not to use this'));
  assert.ok(text.includes('## How to call this site'));
  assert.ok(text.includes('Accept: text/markdown'));
  assert.ok(text.includes('https://awesome-blood.pages.dev/agents.md'));
  assert.ok(!text.includes('github.io'));
  const full = renderLlmsFullTxt({ projects, compat: fixtureCompat, release });
  assert.ok(full.includes('## When to use this'));
  const md = renderSiteMarkdown({ projects, compat: fixtureCompat, release });
  assert.ok(md.startsWith('# Awesome Blood · Verified'));
  assert.ok(md.includes('## When to use this'));
  assert.ok(md.includes('## When not to use this'));
  assert.ok(md.includes('https://awesome-blood.pages.dev/'));
  assert.ok(md.includes('PASS [acme/widget](https://awesome-blood.pages.dev/projects/acme/widget)'));
  assert.ok(md.includes('[pass · 0.0.19]'));
  assert.ok(md.includes('### Apps'));
  assert.ok(md.includes('Trust anchors'));
  assert.ok(!md.includes('github.io'));
});
