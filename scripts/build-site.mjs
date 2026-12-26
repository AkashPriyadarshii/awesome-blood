#!/usr/bin/env node
// Assemble the static GitHub Pages report: site assets + data + badges + llms.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, fromRoot, readJson, writeJson, writeText } from './lib/common.mjs';
import { renderBadge, renderLlmsFullTxt, renderLlmsTxt, renderSiteMarkdown } from './lib/render.mjs';
import { prerenderHtml, withNoindex } from './lib/prerender.mjs';

export const SITE_PAGES = [
  { path: '/', priority: '1.0' },
  { path: '/about', priority: '0.6' },
  { path: '/contact', priority: '0.5' },
  { path: '/privacy', priority: '0.4' },
];

export function renderSitemap(lastmod) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITE_PAGES.flatMap(({ path: pagePath, priority }) => [
      '  <url>',
      `    <loc>${SITE_URL}${pagePath}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <priority>${priority}</priority>`,
      '  </url>',
    ]),
    '</urlset>',
    '',
  ].join('\n');
}

function copyDir(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

// The github.io deployment is a mirror of the canonical pages.dev site and must not be indexed.
function applyNoindex(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) applyNoindex(full);
    else if (entry.isFile() && entry.name.endsWith('.html')) writeText(full, withNoindex(fs.readFileSync(full, 'utf8')));
  }
}

function main() {
  const outDir = path.resolve(process.env.SITE_OUT || fromRoot('_site'));
  const projectsData = readJson(fromRoot('data', 'projects.json'));
  const projects = projectsData.projects ?? [];
  const discovered = readJson(fromRoot('data', 'discovered.json'), { projects: [] });
  const compat = readJson(fromRoot('data', 'compat.json'), { schema_version: 1, updated_at: null, blood_version: null, results: {} });
  const release = readJson(fromRoot('data', 'blood-release.json'));
  if (!Array.isArray(projects) || !compat.results) throw new Error('projects or compat data is malformed');

  fs.rmSync(outDir, { recursive: true, force: true });
  copyDir(fromRoot('site'), outDir);
  writeText(path.join(outDir, '.nojekyll'), '');
  writeJson(path.join(outDir, 'data', 'compat.json'), compat);
  writeJson(path.join(outDir, 'data', 'projects.json'), projectsData);
  writeJson(path.join(outDir, 'data', 'blood-release.json'), release);
  writeJson(path.join(outDir, 'data', 'discovered.json'), {
    schema_version: discovered.schema_version ?? 1,
    generated_at: discovered.generated_at ?? null,
    projects: (discovered.projects ?? []).map((item) => ({ repo: item.repo, description: item.description || '', stars: item.stars ?? 0, manifest_paths: item.manifest_paths ?? [] })),
  });

  let badgeCount = 0;
  for (const result of Object.values(compat.results)) {
    const [owner, repo] = result.repo.split('/');
    const badge = renderBadge({ result, version: compat.blood_version ?? release.version });
    writeText(path.join(outDir, 'badges', owner, `${repo}.svg`), badge);
    badgeCount += 1;
  }
  writeText(path.join(outDir, 'llms.txt'), renderLlmsTxt({ projects, compat, release }));
  writeText(path.join(outDir, 'llms-full.txt'), renderLlmsFullTxt({ projects, compat, release }));
  writeText(path.join(outDir, 'index.md'), renderSiteMarkdown({ projects, compat, release }));
  const indexPath = path.join(outDir, 'index.html');
  writeText(indexPath, prerenderHtml(fs.readFileSync(indexPath, 'utf8'), { projects, compat, release }));
  const lastmod = String(compat.updated_at ?? release.published_at ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10);
  const robotsTxt = [
    'User-agent: *',
    'Allow: /',
    'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
    '',
    'User-agent: OAI-SearchBot',
    'User-agent: ChatGPT-User',
    'User-agent: PerplexityBot',
    'User-agent: Claude-SearchBot',
    'User-agent: Claude-User',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
  writeText(path.join(outDir, 'robots.txt'), robotsTxt);
  const apiCatalog = {
    linkset: [
      {
        anchor: `${SITE_URL}/data/compat.json`,
        'service-doc': [{ href: `${SITE_URL}/llms.txt`, type: 'text/plain' }],
        'service-desc': [{ href: 'https://raw.githubusercontent.com/AkashPriyadarshii/awesome-blood/main/schemas/compat.schema.json', type: 'application/schema+json' }],
      },
      {
        anchor: `${SITE_URL}/data/projects.json`,
        'service-doc': [{ href: `${SITE_URL}/llms.txt`, type: 'text/plain' }],
        'service-desc': [{ href: 'https://raw.githubusercontent.com/AkashPriyadarshii/awesome-blood/main/schemas/projects.schema.json', type: 'application/schema+json' }],
      },
      {
        anchor: `${SITE_URL}/data/blood-release.json`,
        'service-doc': [{ href: `${SITE_URL}/llms.txt`, type: 'text/plain' }],
      },
    ],
  };
  writeJson(path.join(outDir, '.well-known', 'api-catalog'), apiCatalog);
  writeText(path.join(outDir, 'sitemap.xml'), renderSitemap(lastmod));
  if (process.env.SITE_NOINDEX === '1') applyNoindex(outDir);
  console.log(`build-site: ${outDir} (${projects.length} projects, ${Object.keys(compat.results).length} results, ${badgeCount} badges)`);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  try {
    main();
  } catch (error) {
    console.error(`build-site failed: ${error.message}`);
    process.exit(1);
  }
}
