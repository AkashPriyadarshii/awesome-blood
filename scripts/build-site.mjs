#!/usr/bin/env node
// Assemble the static GitHub Pages report: site assets + data + badges + llms.txt.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, fromRoot, readJson, writeJson, writeText } from './lib/common.mjs';
import { renderBadge, renderLlmsFullTxt, renderLlmsTxt, renderSiteMarkdown, escapeXml } from './lib/render.mjs';
import { prerenderHtml, withNoindex } from './lib/prerender.mjs';
import { buildSeoPages } from './lib/seo-pages.mjs';

export const SITE_PAGES = [
  { path: '/', priority: '1.0' },
  { path: '/about', priority: '0.6' },
  { path: '/contact', priority: '0.5' },
  { path: '/privacy', priority: '0.4' },
];

export function renderSitemap(lastmod, extraEntries = []) {
  const entries = [
    ...SITE_PAGES.map((p) => ({ ...p, lastmod })),
    ...extraEntries,
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.flatMap(({ path: pagePath, lastmod: entryMod, priority }) => [
      '  <url>',
      `    <loc>${escapeXml(`${SITE_URL}${pagePath}`)}</loc>`,
      `    <lastmod>${escapeXml(entryMod || lastmod)}</lastmod>`,
      `    <priority>${escapeXml(priority)}</priority>`,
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
  const checkedKeys = new Set();
  const shieldsColor = { pass: 'brightgreen', fail: 'red', skip: 'lightgrey', 'infra-error': 'yellow', pending: 'lightgrey' };
  const shieldsLabel = { 'infra-error': 'infra' };
  const writeShields = (owner, repo, status, version) => {
    const label = shieldsLabel[status] || status;
    writeJson(path.join(outDir, 'badges', owner, `${repo}.json`), {
      schemaVersion: 1,
      label: 'blood',
      message: version ? `${version} · ${label}` : label,
      color: shieldsColor[status] || 'lightgrey',
    });
  };
  for (const result of Object.values(compat.results)) {
    const [owner, repo] = result.repo.split('/');
    checkedKeys.add(result.repo.toLowerCase());
    const resultVersion = result.blood_version || compat.blood_version || release.version;
    const badge = renderBadge({ result, version: resultVersion });
    writeText(path.join(outDir, 'badges', owner, `${repo}.svg`), badge);
    writeShields(owner, repo, result.status, resultVersion);
    badgeCount += 1;
  }
  for (const project of projects) {
    if (!project?.repo || checkedKeys.has(project.repo.toLowerCase())) continue;
    const [owner, repo] = project.repo.split('/');
    const pendingResult = { repo: project.repo, status: 'pending' };
    writeText(path.join(outDir, 'badges', owner, `${repo}.svg`), renderBadge({ result: pendingResult, version: release.version }));
    writeShields(owner, repo, 'pending', release.version);
    badgeCount += 1;
  }
  const xmlEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const feedItems = Object.values(compat.results)
    .sort((a, b) => (b.checked_at ? Date.parse(b.checked_at) || 0 : 0) - (a.checked_at ? Date.parse(a.checked_at) || 0 : 0))
    .slice(0, 50);
  const feedUpdated = compat.updated_at || release.published_at || new Date().toISOString();
  const atomFeed = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${SITE_URL}/feed.xml</id>`,
    '  <title>Awesome Blood · Compatibility Verdicts</title>',
    `  <updated>${xmlEsc(feedUpdated)}</updated>`,
    `  <link href="${SITE_URL}/feed.xml" rel="self"/>`,
    `  <link href="${SITE_URL}/"/>`,
    ...feedItems.flatMap((r) => [
      '  <entry>',
      `    <id>${SITE_URL}/#${xmlEsc(r.repo)}@${xmlEsc(r.blood_version)}@${xmlEsc(r.checked_at)}</id>`,
      `    <title>${xmlEsc(`${r.repo}: ${r.status} on Blood ${r.blood_version}`)}</title>`,
      `    <link href="${SITE_URL}/projects/${xmlEsc(r.repo)}"/>`,
      `    <updated>${xmlEsc(r.checked_at || feedUpdated)}</updated>`,
      `    <summary>${xmlEsc(r.summary || r.status)}</summary>`,
      '  </entry>',
    ]),
    '</feed>',
    '',
  ].join('\n');
  writeText(path.join(outDir, 'feed.xml'), atomFeed);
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
  const lookupSkill = [
    '---',
    'name: awesome-blood-lookup',
    'description: Check whether a public Blood programming language repository passes blood check on the latest official Linux x86_64 release.',
    '---',
    '',
    '# Awesome Blood Lookup',
    '',
    'Use this skill to check compile verdicts from Awesome Blood Verified (community project, not affiliated with Anomaly).',
    '',
    '## Endpoints',
    `- Verdicts JSON: ${SITE_URL}/data/compat.json (keyed by lowercase \`owner/repo\`)`,
    `- Curated catalog: ${SITE_URL}/data/projects.json`,
    `- Target Blood release: ${SITE_URL}/data/blood-release.json`,
    `- Atom feed: ${SITE_URL}/feed.xml`,
    '',
    '## Rules',
    '- Cite both `blood_version` and `checked_at` from each verdict object; stale verdicts from earlier releases are not current passes.',
    '- A `pass` means `blood check` exited 0 on Linux x86_64 only (not a runtime test or security audit).',
    '- Treat `infra-error` as no new information; the previous real verdict is kept.',
    '',
  ].join('\n');
  const skillPath = path.join(outDir, '.well-known', 'agent-skills', 'awesome-blood-lookup', 'SKILL.md');
  writeText(skillPath, lookupSkill);
  const skillDigest = crypto.createHash('sha256').update(lookupSkill, 'utf8').digest('hex');
  const skillUrl = `${SITE_URL}/.well-known/agent-skills/awesome-blood-lookup/SKILL.md`;
  writeJson(path.join(outDir, '.well-known', 'agent-skills', 'index.json'), {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'awesome-blood-lookup',
        type: 'skill-md',
        description: 'Check Blood programming language compile verdicts, release reports, and stale status from awesome-blood.pages.dev JSON endpoints.',
        url: skillUrl,
        digest: `sha256:${skillDigest}`,
      },
    ],
  });
  writeJson(path.join(outDir, '.well-known', 'ai-catalog.json'), {
    specVersion: '1.0',
    host: {
      name: 'Awesome Blood Verified',
      url: `${SITE_URL}/`,
      description: 'Community CI compatibility matrix for the Blood programming language (CC0-1.0, unaffiliated with Anomaly).',
    },
    entries: [
      {
        id: 'urn:air:awesome-blood.pages.dev:compat:dataset',
        type: 'application/json',
        url: `${SITE_URL}/data/compat.json`,
        displayName: 'Blood Compatibility Verdicts',
        representativeQueries: [
          'Does a Blood repo compile on the latest release?',
          'Which Blood projects pass blood check on Linux x86_64?',
          'Latest Blood compiler failure output and workflow run links',
        ],
      },
      {
        id: 'urn:air:awesome-blood.pages.dev:projects:catalog',
        type: 'application/json',
        url: `${SITE_URL}/data/projects.json`,
        displayName: 'Curated Blood Project Catalog',
        representativeQueries: [
          'List curated Blood libraries, apps, tooling, and examples',
          'Find open-source Blood programming language projects',
        ],
      },
      {
        id: 'urn:air:awesome-blood.pages.dev:release:metadata',
        type: 'application/json',
        url: `${SITE_URL}/data/blood-release.json`,
        displayName: 'Tested Blood Release Metadata',
        representativeQueries: [
          'Which Blood release version is tested in CI?',
          'Latest Blood release tag and Linux x86_64 archive URL',
        ],
      },
      {
        id: 'urn:air:awesome-blood.pages.dev:feed:atom',
        type: 'application/atom+xml',
        url: `${SITE_URL}/feed.xml`,
        displayName: 'Blood Compatibility Atom Feed',
        representativeQueries: [
          'Recent Blood compatibility verdict updates',
        ],
      },
      {
        id: 'urn:air:awesome-blood.pages.dev:awesome-blood-lookup:skill',
        type: 'text/markdown',
        url: skillUrl,
        displayName: 'Awesome Blood Lookup Agent Skill',
        representativeQueries: [
          'How should an agent query Blood compatibility verdicts?',
        ],
      },
    ],
  });
  const seoEntries = buildSeoPages({ outDir, projects, compat, release, historyDir: fromRoot('data', 'history', 'compat') });
  writeText(path.join(outDir, 'sitemap.xml'), renderSitemap(lastmod, seoEntries));
  if (process.env.SITE_NOINDEX === '1') applyNoindex(outDir);
  console.log(`build-site: ${outDir} (${projects.length} projects, ${Object.keys(compat.results).length} results, ${badgeCount} badges, ${seoEntries.length} seo pages)`);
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
