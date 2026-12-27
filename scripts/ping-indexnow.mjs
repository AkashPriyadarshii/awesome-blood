#!/usr/bin/env node
// Notify IndexNow (Bing, Yandex, Seznam, Naver) of URLs in the generated sitemap.
// Pass --diff to submit only URLs that are new or whose <lastmod> changed vs live sitemap.xml.
import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL, fromRoot } from './lib/common.mjs';

const INDEXNOW_KEY = '6f8c2a9e4b1d7035e2f9a4c8d1b6e370';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

function extractEntries(xml) {
  const map = new Map();
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
    const lastmod = block[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim() || '';
    if (loc && (loc.startsWith(`${SITE_URL}/`) || loc === SITE_URL)) map.set(loc, lastmod);
  }
  return map;
}

async function fetchLiveSitemap() {
  try {
    const res = await fetch(`${SITE_URL}/sitemap.xml`, {
      headers: { Accept: 'application/xml' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return extractEntries(await res.text());
  } catch {
    return null;
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const diffOnly = process.argv.includes('--diff');
  const outDir = path.resolve(process.env.SITE_OUT || fromRoot('_site'));
  const sitemapPath = path.join(outDir, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`sitemap not found at ${sitemapPath}; run build-site.mjs first`);
  }
  const localEntries = extractEntries(fs.readFileSync(sitemapPath, 'utf8'));
  if (localEntries.size === 0) throw new Error('no URLs found in sitemap.xml');

  let urlList = [...localEntries.keys()];
  if (diffOnly) {
    const liveEntries = await fetchLiveSitemap();
    if (!liveEntries || liveEntries.size === 0) {
      console.log('indexnow: live sitemap unavailable, skipping --diff submission to avoid burst');
      return;
    }
    urlList = urlList.filter((url) => !liveEntries.has(url) || liveEntries.get(url) !== localEntries.get(url));
  }

  if (urlList.length === 0) {
    console.log('indexnow: no new or updated URLs to submit');
    return;
  }

  const host = new URL(SITE_URL).host;
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: urlList.slice(0, 10000),
  };

  if (dryRun) {
    console.log(`indexnow dry-run: would submit ${payload.urlList.length} URLs for ${host}${diffOnly ? ' (diff)' : ''}`);
    return;
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`indexnow HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  console.log(`indexnow: submitted ${payload.urlList.length} URLs (HTTP ${res.status})`);
}

main().catch((err) => {
  console.error(`indexnow failed: ${err.message}`);
  process.exit(1);
});
