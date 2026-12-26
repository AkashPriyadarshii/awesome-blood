import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSeoPages } from '../scripts/lib/seo-pages.mjs';
import { renderSitemap } from '../scripts/build-site.mjs';
import { fixtureCompat, projects, release } from './fixtures.mjs';

test('buildSeoPages emits flat .html release, category, and checked project pages only', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awesome-blood-seo-'));
  try {
    const entries = buildSeoPages({ outDir, projects, compat: fixtureCompat, release });
    // 4 categories (Apps, Libraries, Tooling, Examples) + 1 release (0.0.19) + 3 checked curated repos = 8
    assert.equal(entries.length, 8);
    assert.ok(entries.some((e) => e.path === '/releases/v0.0.19'));
    assert.ok(entries.some((e) => e.path === '/libraries'));
    assert.ok(entries.some((e) => e.path === '/projects/acme/widget'));
    assert.ok(!entries.some((e) => e.path === '/projects/acme/example'), 'pending repo must not get a stub page');

    // Flat .html files prevent Cloudflare Pages trailing-slash redirects breaking relative assets.
    assert.ok(fs.existsSync(path.join(outDir, 'apps.html')));
    assert.ok(fs.existsSync(path.join(outDir, 'releases', 'v0.0.19.html')));
    const projHtml = fs.readFileSync(path.join(outDir, 'projects', 'acme', 'pipe.html'), 'utf8');
    assert.ok(projHtml.includes('Does acme/pipe compile on Blood 0.0.19?'));
    assert.ok(projHtml.includes('&lt;script&gt;'));
    assert.ok(projHtml.includes('href="/styles.css"'));
    assert.ok(!projHtml.includes('<script>alert'));
    assert.ok(projHtml.includes('BreadcrumbList'));

    // Verify JSON-LD parses cleanly.
    const ldMatch = projHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch);
    assert.doesNotThrow(() => JSON.parse(ldMatch[1]));

    const relHtml = fs.readFileSync(path.join(outDir, 'releases', 'v0.0.19.html'), 'utf8');
    assert.ok(relHtml.includes('1/3 Pass (33.3%)'));
    assert.ok(relHtml.includes('acme/pipe'));

    const sitemap = renderSitemap('2026-12-26', entries);
    assert.ok(sitemap.includes('<loc>https://awesome-blood.pages.dev/releases/v0.0.19</loc>'));
    assert.ok(sitemap.includes('<loc>https://awesome-blood.pages.dev/projects/acme/widget</loc>'));
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('buildSeoPages marks uncurated skip/infra-error stubs as noindex and excludes from sitemap', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awesome-blood-seo-stub-'));
  try {
    const compat = {
      ...fixtureCompat,
      results: {
        ...fixtureCompat.results,
        'other/stub': {
          schema_version: 1,
          repo: 'other/stub',
          head_sha: '',
          subdir: '',
          blood_version: '0.0.19',
          status: 'skip',
          command: 'blood check',
          exit_code: null,
          summary: 'no package.blood',
          error_head: '',
          checked_at: '2026-12-25T10:00:00.000Z',
        },
      },
    };
    const entries = buildSeoPages({ outDir, projects, compat, release });
    assert.ok(!entries.some((e) => e.path === '/projects/other/stub'));
    const stubHtml = fs.readFileSync(path.join(outDir, 'projects', 'other', 'stub.html'), 'utf8');
    assert.ok(stubHtml.includes('content="noindex, follow"'));
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
