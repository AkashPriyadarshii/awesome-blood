import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, prefersMarkdown } from '../functions/_middleware.js';
import { SITE_PAGES, renderSitemap } from '../scripts/build-site.mjs';
import { SITE_URL } from '../scripts/lib/common.mjs';

test('prefersMarkdown only honors an explicit Markdown preference', () => {
  assert.equal(prefersMarkdown('text/markdown'), true);
  assert.equal(prefersMarkdown('text/markdown; charset=utf-8'), true);
  assert.equal(prefersMarkdown('text/markdown, text/html;q=0.9'), true);
  assert.equal(prefersMarkdown('text/html'), false);
  assert.equal(prefersMarkdown('text/html, text/markdown;q=0.5'), false);
  assert.equal(prefersMarkdown('*/*'), false);
  assert.equal(prefersMarkdown(''), false);
  assert.equal(prefersMarkdown('application/json'), false);
});

test('SITE_URL points at the Cloudflare Pages deployment', () => {
  assert.equal(SITE_URL, 'https://awesome-blood.pages.dev');
});

test('sitemap lists the home page and every trust anchor', () => {
  const xml = renderSitemap('2026-12-23');
  for (const { path } of SITE_PAGES) {
    assert.ok(xml.includes(`<loc>https://awesome-blood.pages.dev${path}</loc>`), `missing ${path}`);
  }
  assert.ok(xml.includes('<lastmod>2026-12-23</lastmod>'));
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
});

function context({ path = '/', accept = '', status = 200, body = '<!doctype html><title>home</title>' } = {}) {
  const assets = {
    '/index.md': '# Awesome Blood\n\nMarkdown twin.',
    '/404.md': '# 404 · Not found\n\nUse the sitemap at https://awesome-blood.pages.dev/sitemap.xml or llms.txt.',
  };
  return {
    request: new Request(`https://awesome-blood.pages.dev${path}`, { headers: accept ? { Accept: accept } : {} }),
    next: async () => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    env: {
      ASSETS: {
        fetch: async (request) => {
          const pathname = new URL(request.url).pathname;
          return assets[pathname] ? new Response(assets[pathname]) : new Response('missing', { status: 404 });
        },
      },
    },
  };
}

test('home page negotiates Markdown and keeps HTML by default', async () => {
  const md = await onRequest(context({ accept: 'text/markdown' }));
  assert.equal(md.status, 200);
  assert.match(md.headers.get('Content-Type'), /^text\/markdown/);
  assert.equal(md.headers.get('Vary'), 'Accept');
  assert.ok((await md.text()).includes('Markdown twin'));

  const html = await onRequest(context({ accept: 'text/html' }));
  assert.match(html.headers.get('Content-Type'), /^text\/html/);
  assert.equal(html.headers.get('Vary'), 'Accept');
});

test('404s keep the 404 status and switch the body to Markdown on request', async () => {
  const md = await onRequest(context({ path: '/does-not-exist', accept: 'text/markdown', status: 404, body: '<h1>Not found</h1>' }));
  assert.equal(md.status, 404);
  assert.match(md.headers.get('Content-Type'), /^text\/markdown/);
  assert.equal(md.headers.get('Vary'), 'Accept');
  const body = await md.text();
  assert.ok(body.length >= 20);
  assert.ok(body.includes('llms.txt'));

  const html = await onRequest(context({ path: '/does-not-exist', accept: 'text/html', status: 404, body: '<h1>Not found</h1>' }));
  assert.equal(html.status, 404);
  assert.match(html.headers.get('Content-Type'), /^text\/html/);
  assert.equal(await html.text(), '<h1>Not found</h1>');
});

test('non-home assets pass through untouched', async () => {
  const response = await onRequest(context({ path: '/data/compat.json', accept: 'text/markdown', body: '{}' }));
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '{}');
});
