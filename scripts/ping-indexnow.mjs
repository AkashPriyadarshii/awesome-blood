#!/usr/bin/env node
// Notify IndexNow (Bing, Yandex, Seznam, Naver) of URLs in the generated sitemap.
import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL, fromRoot } from './lib/common.mjs';

const INDEXNOW_KEY = '6f8c2a9e4b1d7035e2f9a4c8d1b6e370';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

function extractUrls(xml) {
  const urls = [];
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = match[1].trim();
    if (url.startsWith(`${SITE_URL}/`) || url === SITE_URL) urls.push(url);
  }
  return [...new Set(urls)];
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const outDir = path.resolve(process.env.SITE_OUT || fromRoot('_site'));
  const sitemapPath = path.join(outDir, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`sitemap not found at ${sitemapPath}; run build-site.mjs first`);
  }
  const urlList = extractUrls(fs.readFileSync(sitemapPath, 'utf8'));
  if (urlList.length === 0) throw new Error('no URLs found in sitemap.xml');

  const host = new URL(SITE_URL).host;
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: urlList.slice(0, 10000),
  };

  if (dryRun) {
    console.log(`indexnow dry-run: would submit ${payload.urlList.length} URLs for ${host}`);
    return;
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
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
