// Generate crawlable static SEO/AEO/GEO pages as flat .html files (matching about.html/contact.html/privacy.html
// so Cloudflare Pages serves clean URLs without trailing-slash redirects):
//   - /releases/vX.Y.Z.html        -> served at /releases/vX.Y.Z
//   - /apps.html, /libraries.html, /tooling.html, /examples.html -> served at /<slug>
//   - /projects/<owner>/<repo>.html -> served at /projects/<owner>/<repo> (checked compat.json repos only)
import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES, REPO_URL, SITE_URL, fromRoot, isSafeRepo, readJson, writeText } from './common.mjs';
import { escapeHtml, escapeXml } from './render.mjs';

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const shortDate = (value) => (typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : 'pending');
const stripBidi = (value) => String(value ?? '').replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
const jsonLdSafe = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
const encodeRepoPath = (repo) => {
  const [owner, name] = repo.split('/');
  return `${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
};
const trimWord = (text, max = 190) => {
  const value = String(text ?? '').trim();
  if (value.length <= max) return value;
  const sliced = value.slice(0, max);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:—-]+$/, '') + '…';
};

const trimTitle = (text, max = 60) => {
  const value = String(text ?? '').trim();
  if (value.length <= max) return value;
  const sliced = value.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:—-]+$/, '') + '…';
};

function loadHistorySnapshots(historyDir) {
  if (!historyDir || !fs.existsSync(historyDir)) return [];
  const snapshots = [];
  for (const name of fs.readdirSync(historyDir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      const snap = readJson(path.join(historyDir, name));
      if (snap && Array.isArray(snap.results)) snapshots.push(snap);
    } catch {
      // Ignore malformed historical snapshot files
    }
  }
  return snapshots;
}

const CATEGORY_COPY = {
  Apps: { slug: 'apps', heading: 'Blood CLI & Desktop Apps', blurb: 'Programs and applications written in Blood, compile-tested in CI with blood check.' },
  Libraries: { slug: 'libraries', heading: 'Blood Libraries & Packages', blurb: 'Reusable packages and libraries written in Blood, compile-tested in CI with blood check.' },
  Tooling: { slug: 'tooling', heading: 'Blood Compiler & Developer Tooling', blurb: 'Linters, test runners, editor integrations, and build tooling for Blood.' },
  Examples: { slug: 'examples', heading: 'Blood Example Projects', blurb: 'Small reference programs demonstrating Blood syntax, stdlib, and package manifests.' },
};

function pageShell({ title, description, canonicalPath, modifiedAt = '', robots = '', breadcrumbs = [], bodyHtml, extraJsonLd = [] }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${canonical}#page`,
      url: canonical,
      name: title,
      description,
      ...(modifiedAt ? { dateModified: modifiedAt } : {}),
      isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Awesome Blood Verified', url: `${SITE_URL}/` },
    },
    ...(breadcrumbs.length >= 2
      ? [
          {
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbs.map((b, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: b.name,
              item: `${SITE_URL}${b.path}`,
            })),
          },
        ]
      : []),
    ...extraJsonLd,
  ];
  const breadcrumbNav =
    breadcrumbs.length >= 2
      ? `<nav class="eyebrow" aria-label="Breadcrumb">${breadcrumbs
          .map((b, i) => (i === breadcrumbs.length - 1 ? `<span>${escapeHtml(b.name)}</span>` : `<a href="${escapeHtml(b.path)}">${escapeHtml(b.name)}</a>`))
          .join(' / ')}</nav>`
      : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${modifiedAt ? `<meta property="article:modified_time" content="${escapeHtml(modifiedAt)}">` : ''}
  ${robots ? `<meta name="robots" content="${escapeHtml(robots)}">` : ''}
  <meta name="color-scheme" content="light">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="alternate" type="application/atom+xml" href="/feed.xml" title="Awesome Blood verdicts">
  <link rel="describedby" href="/llms.txt">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:site_name" content="Awesome Blood">
  <meta property="og:image" content="${SITE_URL}/assets/social-preview.png">
  <meta property="og:image:width" content="1280">
  <meta property="og:image:height" content="640">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}/assets/social-preview.png">
  <script type="application/ld+json">${jsonLdSafe({ '@context': 'https://schema.org', '@graph': graph })}</script>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="/styles.css">
  <noscript>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap">
  </noscript>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="topbar">
    <a class="brand" href="/" aria-label="Awesome Blood Verified home">
      <svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c3.6 4.4 6.6 8 6.6 12.1A6.6 6.6 0 0 1 12 21.4a6.6 6.6 0 0 1-6.6-6.8C5.4 10.5 8.4 6.9 12 2.5Z" fill="currentColor"/><path d="M9.2 14.6c.2 1.7 1.3 2.8 3 3.1" fill="none" stroke="#f7f2ea" stroke-width="1.4" stroke-linecap="round"/></svg>
      <span class="brand__name">Awesome Blood</span>
      <span class="brand__tag">Verified</span>
    </a>
    <nav class="topnav" aria-label="Primary">
      <a href="/">Report</a>
      <a href="/libraries">Libraries</a>
      <a href="/apps">Apps</a>
      <a href="/compare">Compare</a>
      <a href="${escapeHtml(REPO_URL)}" rel="noopener">GitHub</a>
    </nav>
  </header>
  <main id="main" style="max-width:var(--max);margin:0 auto;padding:var(--s8) var(--pad) var(--s12);">
${breadcrumbNav}
${bodyHtml}
  </main>
  <footer class="footer">
    <div class="footer__brand">
      <svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c3.6 4.4 6.6 8 6.6 12.1A6.6 6.6 0 0 1 12 21.4a6.6 6.6 0 0 1-6.6-6.8C5.4 10.5 8.4 6.9 12 2.5Z" fill="currentColor"/></svg>
      <div>
        <p class="footer__title">Awesome Blood · Verified</p>
        <p class="footer__note">Community project by <a href="https://akashpriyadarshi.is-a.dev" rel="noopener">Akash Priyadarshi</a>. Not affiliated with Anomaly. Blood is by <a href="https://anoma.ly" rel="noopener">Anomaly</a>.</p>
      </div>
    </div>
    <nav class="footer__links" aria-label="Resources">
      <a href="/about">about</a>
      <a href="/contact">contact</a>
      <a href="/privacy">privacy</a>
      <a href="/data/compat.json">compat.json</a>
      <a href="/feed.xml">feed.xml</a>
      <a href="/llms.txt">llms.txt</a>
      <a href="/sitemap.xml">sitemap.xml</a>
      <a href="${escapeHtml(REPO_URL)}" rel="noopener">Source</a>
    </nav>
  </footer>
</body>
</html>
`;
}

function verdictPill(status) {
  const cls = status === 'infra-error' ? 'infra' : status;
  return `<span class="pill pill--${escapeHtml(cls)}">${escapeHtml(status)}</span>`;
}

function tally(list) {
  const out = { total: list.length, pass: 0, fail: 0, skip: 0, 'infra-error': 0 };
  for (const r of list) if (Object.hasOwn(out, r.status)) out[r.status] += 1;
  return out;
}

export function buildSeoPages({ outDir, projects = [], compat = {}, release = {}, historyDir = null }) {
  const sitemapEntries = [];
  const results = Object.values(compat?.results ?? {}).filter(
    (r) => r && isSafeRepo(String(r.repo || '')) && SEMVER_RE.test(String(r.blood_version || '')),
  );
  const byRepo = new Map(projects.filter((p) => p?.repo && isSafeRepo(p.repo)).map((p) => [p.repo.toLowerCase(), p]));
  const resultByRepo = new Map(results.map((r) => [r.repo.toLowerCase(), r]));
  const latestMod = shortDate(compat?.updated_at ?? release?.published_at);
  const historySnapshots = loadHistorySnapshots(historyDir);

  // 1. Category hub pages (/apps, /libraries, /tooling, /examples)
  for (const category of CATEGORIES) {
    const meta = CATEGORY_COPY[category];
    const items = projects
      .filter((p) => p.category === category && isSafeRepo(p.repo))
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    if (items.length === 0) continue;
    const rows = items.map((p) => {
      const r = resultByRepo.get(p.repo.toLowerCase());
      const href = r ? `/projects/${encodeRepoPath(r.repo)}` : `https://github.com/${encodeRepoPath(p.repo)}`;
      const statusHtml = r ? verdictPill(r.status) : '<span class="pill pill--skip">pending</span>';
      const ver = r ? escapeHtml(r.blood_version) : '-';
      const checked = r ? shortDate(r.checked_at) : 'pending';
      return `<tr><td><a href="${escapeHtml(href)}">${escapeHtml(p.name)}</a><br><small>${escapeHtml(p.repo)}</small></td><td>${escapeHtml(p.description)}</td><td>${statusHtml}</td><td>${ver}</td><td>${checked}</td></tr>`;
    });
    const checkedResults = items.map((p) => resultByRepo.get(p.repo.toLowerCase())).filter(Boolean);
    const catCounts = tally(checkedResults);
    const title = trimTitle(`${meta.heading} (${items.length}) · Awesome Blood`);
    const description = trimWord(`${items.length} curated ${category.toLowerCase()} for Blood: ${catCounts.pass} pass, ${catCounts.fail} fail checked in CI (target Blood ${release.version}).`, 158);
    const bodyHtml = [
      `<h1>${escapeHtml(meta.heading)} <em>(${items.length})</em></h1>`,
      `<p class="lede">Awesome Blood Verified tracks <strong>${items.length}</strong> curated ${escapeHtml(category.toLowerCase())} (${catCounts.pass} pass, ${catCounts.fail} fail, ${items.length - checkedResults.length} pending). ${escapeHtml(meta.blurb)} Updated ${escapeHtml(latestMod)}. Pass means <code>blood check</code> exited 0 on Linux x86_64 — not a runtime or security audit.</p>`,
      '<div tabindex="0" role="region" aria-label="' + escapeHtml(meta.heading) + ' table" style="overflow-x:auto;margin-top:var(--s6);">',
      '<table class="seo-table"><thead><tr><th scope="col">Project</th><th scope="col">Description</th><th scope="col">Verdict</th><th scope="col">Blood</th><th scope="col">Checked</th></tr></thead>',
      `<tbody>${rows.join('\n')}</tbody></table></div>`,
    ].join('\n');
    const html = pageShell({
      title,
      description,
      canonicalPath: `/${meta.slug}`,
      modifiedAt: latestMod,
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: category, path: `/${meta.slug}` },
      ],
      bodyHtml,
      extraJsonLd: [
        {
          '@type': 'ItemList',
          name: `${meta.heading} (${items.length})`,
          numberOfItems: items.length,
          itemListElement: items.map((p, i) => {
            const r = resultByRepo.get(p.repo.toLowerCase());
            const itemUrl = r ? `${SITE_URL}/projects/${encodeRepoPath(r.repo)}` : `https://github.com/${encodeRepoPath(p.repo)}`;
            return {
              '@type': 'ListItem',
              position: i + 1,
              name: p.name,
              url: itemUrl,
            };
          }),
        },
      ],
    });
    writeText(path.join(outDir, `${meta.slug}.html`), html);
    sitemapEntries.push({ path: `/${meta.slug}`, lastmod: latestMod, priority: '0.8' });
  }

  // 2. Release compatibility report pages (/releases/vX.Y.Z) — backed by history snapshots + current compat.json
  const byVersionMap = new Map();
  const addVersionResult = (r) => {
    if (!r || !isSafeRepo(String(r.repo || '')) || !SEMVER_RE.test(String(r.blood_version || ''))) return;
    const ver = r.blood_version;
    if (!byVersionMap.has(ver)) byVersionMap.set(ver, new Map());
    const key = r.repo.toLowerCase();
    const prev = byVersionMap.get(ver).get(key);
    if (!prev || String(r.checked_at || '') >= String(prev.checked_at || '')) {
      byVersionMap.get(ver).set(key, r);
    }
  };
  for (const snap of historySnapshots) {
    for (const r of snap.results) addVersionResult(r);
  }
  for (const r of results) addVersionResult(r);
  const byVersion = new Map([...byVersionMap.entries()].map(([ver, map]) => [ver, [...map.values()]]));
  const versions = [...byVersion.keys()].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const diffLinks = [];
  for (let i = 0; i < versions.length - 1; i += 1) {
    const newer = versions[i];
    const older = versions[i + 1];
    const oldMap = byVersionMap.get(older);
    const newMap = byVersionMap.get(newer);
    const broken = [];
    const fixed = [];
    let unchanged = 0;
    for (const [key, rNew] of newMap.entries()) {
      const rOld = oldMap.get(key);
      if (!rOld) continue;
      if (rOld.status === 'pass' && rNew.status === 'fail') broken.push({ repo: rNew.repo, error_head: rNew.error_head || '' });
      else if (rOld.status === 'fail' && rNew.status === 'pass') fixed.push({ repo: rNew.repo });
      else if (rOld.status === rNew.status) unchanged += 1;
    }
    if (broken.length === 0 && fixed.length === 0) continue;
    const diffPath = `/releases/diff/v${older}-to-v${newer}`;
    const diffMod = [...newMap.values()].map((r) => shortDate(r.checked_at)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).reduce((max, d) => (d > max ? d : max), '') || latestMod;
    const brokenRows = broken
      .sort((a, b) => a.repo.localeCompare(b.repo))
      .map((b) => `<tr><td><a href="/projects/${escapeHtml(encodeRepoPath(b.repo))}">${escapeHtml(b.repo)}</a></td><td>${verdictPill('pass')} → ${verdictPill('fail')}</td></tr>`);
    const fixedRows = fixed
      .sort((a, b) => a.repo.localeCompare(b.repo))
      .map((f) => `<tr><td><a href="/projects/${escapeHtml(encodeRepoPath(f.repo))}">${escapeHtml(f.repo)}</a></td><td>${verdictPill('fail')} → ${verdictPill('pass')}</td></tr>`);
    const diffHtml = pageShell({
      title: trimTitle(`Blood v${older} → v${newer} Diff · ${broken.length} broken, ${fixed.length} fixed`),
      description: trimWord(`Compatibility diff between Blood v${older} and v${newer}: ${broken.length} newly failing, ${fixed.length} newly passing, ${unchanged} unchanged across shared repos.`, 158),
      canonicalPath: diffPath,
      modifiedAt: diffMod,
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: `Blood v${newer}`, path: `/releases/v${newer}` },
        { name: `v${older} → v${newer}`, path: diffPath },
      ],
      bodyHtml: [
        `<p class="eyebrow"><a href="/releases/v${escapeHtml(newer)}">← Blood v${escapeHtml(newer)}</a> · Release Diff</p>`,
        `<h1>Blood v${escapeHtml(older)} → v${escapeHtml(newer)} <em>diff</em></h1>`,
        `<p class="lede">Across repositories checked on both Blood <code>v${escapeHtml(older)}</code> and <code>v${escapeHtml(newer)}</code> (Linux x86_64): <strong>${broken.length}</strong> newly failing, <strong>${fixed.length}</strong> newly passing, and <strong>${unchanged}</strong> unchanged. Updated ${escapeHtml(diffMod)}.</p>`,
        brokenRows.length > 0 ? `<section style="margin-top:var(--s6);"><h2>Newly failing (${broken.length})</h2><table class="seo-table"><thead><tr><th scope="col">Repository</th><th scope="col">Change</th></tr></thead><tbody>${brokenRows.join('\n')}</tbody></table></section>` : '',
        fixedRows.length > 0 ? `<section style="margin-top:var(--s6);"><h2>Newly passing (${fixed.length})</h2><table class="seo-table"><thead><tr><th scope="col">Repository</th><th scope="col">Change</th></tr></thead><tbody>${fixedRows.join('\n')}</tbody></table></section>` : '',
      ].join('\n'),
    });
    writeText(path.join(outDir, 'releases', 'diff', `v${older}-to-v${newer}.html`), diffHtml);
    sitemapEntries.push({ path: diffPath, lastmod: diffMod, priority: '0.8' });
    diffLinks.push({ older, newer, path: diffPath });
  }
  for (const ver of versions) {
    const list = byVersion.get(ver).sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()));
    const c = tally(list);
    const passRate = c.total > 0 ? ((c.pass / c.total) * 100).toFixed(1) : '0.0';
    const verMod = list.map((r) => shortDate(r.checked_at)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).reduce((max, d) => (d > max ? d : max), '') || latestMod;
    const rows = list.map((r) => {
      const link = `/projects/${encodeRepoPath(r.repo)}`;
      return `<tr><td><a href="${escapeHtml(link)}">${escapeHtml(r.repo)}</a>${r.subdir ? `<br><small>/${escapeHtml(r.subdir)}</small>` : ''}</td><td>${verdictPill(r.status)}</td><td>${shortDate(r.checked_at)}</td><td>${escapeHtml(r.summary || '')}</td></tr>`;
    });
    const failures = list.filter((r) => r.status === 'fail' && r.error_head).slice(0, 12);
    const failBlocks = failures.map((r) => `<article class="faq-item"><h3>${escapeHtml(r.repo)}</h3><pre tabindex="0" role="region" aria-label="Compiler diagnostics for ${escapeHtml(r.repo)}">${escapeHtml(stripBidi(r.error_head))}</pre></article>`);
    const title = trimTitle(`Blood v${ver} Report · ${c.pass}/${c.total} Pass (${passRate}%)`);
    const description = trimWord(`CI blood check compatibility results for Blood v${ver}: ${c.pass} pass, ${c.fail} fail, ${c.skip} skip, ${c['infra-error']} infra-error across ${c.total} public repositories.`, 158);
    const relDiffs = diffLinks.filter((d) => d.newer === ver || d.older === ver);
    const bodyHtml = [
      '<p class="eyebrow"><a href="/">← Register</a> · Release Report</p>',
      `<h1>Blood <em>v${escapeHtml(ver)}</em> compatibility report</h1>`,
      `<p class="lede">Awesome Blood Verified checked <strong>${c.total}</strong> repositories on Blood <code>v${escapeHtml(ver)}</code> (Linux x86_64): <strong>${c.pass}</strong> passed (<strong>${passRate}%</strong>), <strong>${c.fail}</strong> failed, <strong>${c.skip}</strong> skipped (no <code>package.blood</code>), and <strong>${c['infra-error']}</strong> hit infra-error. Updated ${escapeHtml(verMod)}.</p>`,
      `<p>Other releases: ${versions.map((v) => (v === ver ? `<strong>v${escapeHtml(v)}</strong>` : `<a href="/releases/v${escapeHtml(v)}">v${escapeHtml(v)}</a>`)).join(' · ')}${relDiffs.length > 0 ? ` · Diff: ${relDiffs.map((d) => `<a href="${escapeHtml(d.path)}">v${escapeHtml(d.older)}→v${escapeHtml(d.newer)}</a>`).join(', ')}` : ''}</p>`,
      '<div tabindex="0" role="region" aria-label="Release ' + escapeHtml(ver) + ' verdicts table" style="overflow-x:auto;margin-top:var(--s6);">',
      '<table class="seo-table"><thead><tr><th scope="col">Repository</th><th scope="col">Verdict</th><th scope="col">Checked</th><th scope="col">Summary</th></tr></thead>',
      `<tbody>${rows.join('\n')}</tbody></table></div>`,
      failures.length > 0 ? `<section style="margin-top:var(--s8);"><h2>Sample compiler diagnostics (v${escapeHtml(ver)})</h2><div class="faq-list">${failBlocks.join('\n')}</div></section>` : '',
    ].join('\n');
    const html = pageShell({
      title,
      description,
      canonicalPath: `/releases/v${ver}`,
      modifiedAt: verMod,
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: `Blood v${ver}`, path: `/releases/v${ver}` },
      ],
      bodyHtml,
      extraJsonLd: [
        {
          '@type': 'ItemList',
          name: `Blood v${ver} compatibility report`,
          numberOfItems: list.length,
          itemListElement: list.map((r, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: r.repo,
            url: `${SITE_URL}/projects/${encodeRepoPath(r.repo)}`,
          })),
        },
      ],
    });
    writeText(path.join(outDir, 'releases', `v${ver}.html`), html);
    sitemapEntries.push({ path: `/releases/v${ver}`, lastmod: verMod, priority: '0.9' });
  }

  // 3. Evidence-gated project detail pages (/projects/<owner>/<repo>.html) — checked repos only
  for (const r of results) {
    const [owner, repo] = r.repo.split('/');
    const project = byRepo.get(r.repo.toLowerCase());
    const name = project?.name || repo;
    const desc = project?.description || `Community Blood project ${r.repo}, discovered from its package.blood manifest.`;
    const checkedDate = shortDate(r.checked_at);
    const encodedPath = encodeRepoPath(r.repo);
    const badgeAlt = r.status === 'pass' ? `Verified on Blood ${r.blood_version}` : `Blood ${r.blood_version}: ${r.status}`;
    const badgeMd = `[![${badgeAlt}](${SITE_URL}/badges/${encodedPath}.svg)](${SITE_URL}/projects/${encodedPath})`;
    const runHref = typeof r.run_url === 'string' && /^https?:\/\//.test(r.run_url) ? r.run_url : '';
    const commitHref = typeof r.head_sha === 'string' && /^[0-9a-f]{7,40}$/i.test(r.head_sha) ? `https://github.com/${encodedPath}/commit/${r.head_sha}` : '';
    const issueParams = new URLSearchParams({
      template: 'dispute-or-recheck.yml',
      title: `Re-check or dispute: ${r.repo}`,
      repo: r.repo,
      ...(runHref ? { run_url: runHref } : {}),
    });
    // Avoid indexing thin skip/infra-error stubs (no compiler verdict); keep pass/fail pages indexable.
    const isThinStub = r.status === 'skip' || r.status === 'infra-error';
    const title = trimTitle(`${r.repo} · Blood ${r.blood_version} (${r.status.toUpperCase()})`);
    const description = trimWord(`${name} (${r.repo}) scored ${r.status} on Blood ${r.blood_version} (Linux x86_64 blood check, ${checkedDate}). ${desc}`, 158);
    const bodyHtml = [
      `<p class="eyebrow"><a href="/">← Register</a> · <a href="/releases/v${escapeHtml(r.blood_version)}">Blood v${escapeHtml(r.blood_version)}</a></p>`,
      `<h1>Does <em>${escapeHtml(r.repo)}</em> compile on Blood ${escapeHtml(r.blood_version)}?</h1>`,
      `<p class="lede">Awesome Blood Verified result: ${verdictPill(r.status)} <strong>${escapeHtml(r.status.toUpperCase())}</strong> for <code>${escapeHtml(r.repo)}</code> on Blood <code>v${escapeHtml(r.blood_version)}</code> (Linux x86_64, checked ${escapeHtml(checkedDate)}). ${escapeHtml(desc)}</p>`,
      '<dl class="seo-dl">',
      `<dt>Repository</dt><dd><a href="https://github.com/${escapeHtml(encodedPath)}" rel="noopener">${escapeHtml(r.repo)} ↗</a></dd>`,
      `<dt>Category</dt><dd>${project ? `<a href="/${escapeHtml(CATEGORY_COPY[project.category]?.slug || 'apps')}">${escapeHtml(project.category)}</a>` : 'Discovered (uncurated)'}</dd>`,
      `<dt>Command</dt><dd><code>${escapeHtml(r.command || 'blood check')}</code>${r.exit_code !== null && r.exit_code !== undefined ? ` (exit ${escapeHtml(String(r.exit_code))})` : ''}</dd>`,
      `<dt>Subdir</dt><dd>${r.subdir ? `<code>/${escapeHtml(r.subdir)}</code>` : 'repository root'}</dd>`,
      commitHref ? `<dt>Commit</dt><dd><a href="${escapeHtml(commitHref)}" rel="noopener"><code>${escapeHtml(r.head_sha.slice(0, 7))}</code> ↗</a></dd>` : '',
      runHref ? `<dt>CI Evidence</dt><dd><a href="${escapeHtml(runHref)}" rel="noopener">GitHub Actions workflow run ↗</a></dd>` : '',
      '</dl>',
      r.error_head
        ? `<section style="margin-top:var(--s6);"><h2>${r.status === 'fail' ? 'Captured compiler output' : 'Captured runner output'}</h2><pre tabindex="0" role="region" aria-label="Captured output for ${escapeHtml(r.repo)}">${escapeHtml(stripBidi(r.error_head))}</pre>${r.status === 'fail' || r.status === 'infra-error' ? '<p>Need help fixing a compile break or stale <code>package.lock</code>? Read the <a href="/check-blood-compatibility">Blood compatibility guide</a>.</p>' : ''}</section>`
        : '',
      '<section style="margin-top:var(--s6);"><h2>Embed badge</h2>',
      `<p><img src="/badges/${escapeHtml(encodedPath)}.svg" alt="${escapeHtml(badgeAlt)}" height="20"></p>`,
      `<div class="snippet"><code>${escapeHtml(badgeMd)}</code></div>`,
      `<p style="margin-top:var(--s4);"><a href="${escapeHtml(`${REPO_URL}/issues/new?${issueParams.toString()}`)}" rel="noopener">Report wrong result or request re-check ↗</a></p></section>`,
    ].join('\n');
    const html = pageShell({
      title,
      description,
      canonicalPath: `/projects/${owner}/${repo}`,
      modifiedAt: checkedDate !== 'pending' ? checkedDate : latestMod,
      robots: isThinStub ? 'noindex, follow' : '',
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: `Blood v${r.blood_version}`, path: `/releases/v${r.blood_version}` },
        { name: r.repo, path: `/projects/${owner}/${repo}` },
      ],
      bodyHtml,
      extraJsonLd: [
        {
          '@type': 'SoftwareSourceCode',
          name,
          description: desc,
          url: `${SITE_URL}/projects/${owner}/${repo}`,
          codeRepository: `https://github.com/${encodedPath}`,
          programmingLanguage: 'Blood',
        },
      ],
    });
    writeText(path.join(outDir, 'projects', owner, `${repo}.html`), html);
    if (!isThinStub) {
      sitemapEntries.push({
        path: `/projects/${owner}/${repo}`,
        lastmod: checkedDate !== 'pending' ? checkedDate : latestMod,
        priority: r.status === 'fail' ? '0.7' : '0.6',
      });
    }
  }

  // 4. Honest comparison page (/compare.html) — verified facts for every Blood catalog/registry
  const compareRows = [
    ['Awesome Blood Verified', 'awesome-blood.pages.dev', 'Yes (blood check CI, Linux x86_64)', 'Yes (verbatim error_head + run URL)', 'Yes (SVG + Shields JSON)', 'CC0-1.0', 'Daily'],
    ['rbobillot/awesome-blood', 'github.com/rbobillot/awesome-blood', 'Yes (Docker fetch, test, use)', 'Check repo workflow', 'No', 'See repo', 'Twice daily'],
    ['hashgraph-online/awesome-blood', 'hol.org/blood-lang', 'Static blood-scanner (0–100)', 'Static report (no code exec)', 'Registry score', 'See repo', 'Daily'],
    ['neiii/awesome-blood', 'github.com/neiii/awesome-blood', 'No (curated catalog)', 'No', '28-day commit sparklines', 'CC0-1.0', 'Nightly discovery'],
    ['ExtraBinoss/awesome-blood', 'github.com/ExtraBinoss/awesome-blood', 'No (1,100+ index + Blood Watch)', 'No', 'No', 'See repo', 'Active'],
    ['monikalnbo/awesome-blood', 'github.com/monikalnbo/awesome-blood', 'Version tags + consumes compat.json', 'Links awesome-blood verdicts', '2,042-entry index.yaml', 'See repo', 'Daily'],
    ['blood.supply/registry/', 'blood.supply/registry/', 'Package registry', 'No', 'Registry listing', 'See site', 'Active'],
  ]
    .map((cols) => `<tr>${cols.map((col, idx) => (idx === 0 ? `<td><strong>${escapeHtml(col)}</strong></td>` : `<td>${escapeHtml(col)}</td>`)).join('')}</tr>`)
    .join('\n');
  const compareTitle = trimTitle('Blood Catalogs & Registries Compared (2026)');
  const compareDesc = trimWord('Factual comparison of Blood programming language catalogs, registries, and CI verification matrices: Awesome Blood Verified, rbobillot, hashgraph-online, neiii, ExtraBinoss, and blood.supply.', 158);
  const compareHtml = pageShell({
    title: compareTitle,
    description: compareDesc,
    canonicalPath: '/compare',
    modifiedAt: latestMod,
    breadcrumbs: [
      { name: 'Awesome Blood', path: '/' },
      { name: 'Compare', path: '/compare' },
    ],
    bodyHtml: [
      '<p class="eyebrow"><a href="/">← Register</a> · Comparison</p>',
      '<h1>Blood catalogs &amp; registries <em>compared</em></h1>',
      `<p class="lede">Awesome Blood Verified is a community CI verification matrix for the Blood programming language (not affiliated with Anomaly). The table below compares active Blood catalogs and registries side by side using observed public facts as of ${escapeHtml(latestMod)}.</p>`,
      '<div tabindex="0" role="region" aria-label="Blood catalogs and registries comparison" style="overflow-x:auto;margin-top:var(--s6);">',
      '<table class="seo-table"><thead><tr><th scope="col">Project</th><th scope="col">Location</th><th scope="col">Verification</th><th scope="col">Failure Output</th><th scope="col">Badges / Extras</th><th scope="col">License</th><th scope="col">Cadence</th></tr></thead>',
      `<tbody>${compareRows}</tbody></table></div>`,
      '<section style="margin-top:var(--s8);"><h2>When to pick each</h2>',
      '<dl class="seo-dl">',
      '<dt>Awesome Blood Verified</dt><dd>Quick daily <code>blood check</code> signal across curated and discovered repos, verbatim compiler diagnostics, embeddable SVG/Shields badges, JSON/Atom/Markdown endpoints.</dd>',
      '<dt>rbobillot/awesome-blood</dt><dd>Docker-isolated fetch/test/use checks that go beyond typechecking.</dd>',
      '<dt>hashgraph-online/awesome-blood</dt><dd>Static security and conformance scoring without executing untrusted repo code.</dd>',
      '<dt>neiii / ExtraBinoss</dt><dd>Broad curated discovery indexes and commit-activity sparklines.</dd>',
      '</dl></section>',
    ].join('\n'),
    extraJsonLd: [
      {
        '@type': 'TechArticle',
        headline: 'Blood catalogs & registries compared',
        description: compareDesc,
        url: `${SITE_URL}/compare`,
        ...(latestMod !== 'pending' ? { dateModified: latestMod } : {}),
        author: { '@type': 'Person', name: 'Akash Priyadarshi', url: 'https://akashpriyadarshi.is-a.dev' },
      },
    ],
  });
  writeText(path.join(outDir, 'compare.html'), compareHtml);
  sitemapEntries.push({ path: '/compare', lastmod: latestMod, priority: '0.7' });

  // 5. Problem-words guide (/check-blood-compatibility.html) — answers developer problems without jargon
  const compatGuideTitle = trimTitle('Which Blood Packages Compile After a Release?');
  const compatGuideDesc = trimWord('Practical guide to checking whether a Blood project compiles on the latest pre-alpha release, triaging stale package.lock pins, and separating project bugs from compiler regressions.', 158);
  const compatGuideHtml = pageShell({
    title: compatGuideTitle,
    description: compatGuideDesc,
    canonicalPath: '/check-blood-compatibility',
    modifiedAt: latestMod,
    breadcrumbs: [
      { name: 'Awesome Blood', path: '/' },
      { name: 'Compatibility guide', path: '/check-blood-compatibility' },
    ],
    bodyHtml: [
      '<p class="eyebrow"><a href="/">← Register</a> · Guide</p>',
      '<h1>Which Blood packages still compile after a <em>release</em>?</h1>',
      `<p class="lede">Awesome Blood Verified checks public Blood repositories every day with <code>blood check</code> on the latest official Linux x86_64 release (currently <code>v${escapeHtml(release.version)}</code>) so you can tell which packages broke before adding them as dependencies.</p>`,
      '<section style="margin-top:var(--s6);"><h2>1. Check your repo before guessing</h2>',
      `<p>Open the <a href="/releases/v${escapeHtml(release.version)}">Blood v${escapeHtml(release.version)} compatibility report</a> or search the <a href="/">register</a> for your repository. Each checked repository has a dedicated page with its exit status, tested commit SHA, manifest subdir, and captured compiler output.</p></section>`,
      '<section style="margin-top:var(--s6);"><h2>2. Tell a stale lockfile from a real compile break</h2>',
      '<p>Pre-alpha Blood releases frequently bump checkout pins and lockfile formats. If CI logs report <code>exceeds its package.blood edge</code> or ask you to run <code>blood pkg update</code>, update your lockfile locally and re-run <code>blood check</code> before assuming source code is broken.</p></section>',
      '<section style="margin-top:var(--s6);"><h2>3. Reproduce the exact CI check locally</h2>',
      '<pre tabindex="0" role="region" aria-label="Local blood check commands">BLOOD_TOOLCHAIN=' + escapeHtml(release.version) + ' BLOOD_TOOLCHAIN_AUTO=0 blood pkg fetch\nBLOOD_TOOLCHAIN=' + escapeHtml(release.version) + ' BLOOD_TOOLCHAIN_AUTO=0 blood check</pre>',
      '<p>If it fails only on Linux x86_64 CI (for example, missing native dependencies), open an issue using the <a href="https://github.com/AkashPriyadarshii/awesome-blood/issues/new?template=dispute-or-recheck.yml" rel="noopener">dispute or re-check form ↗</a>.</p></section>',
      '<section style="margin-top:var(--s6);"><h2>4. Know what a pass does and does not prove</h2>',
      '<p>A <code>pass</code> means <code>blood check</code> exited 0 on Linux x86_64 for that single Blood release. It is not a runtime test, a security audit, or a guarantee on macOS arm64, Linux arm64, or experimental Windows x86_64 builds.</p></section>',
    ].join('\n'),
    extraJsonLd: [
      {
        '@type': 'TechArticle',
        headline: 'Which Blood packages still compile after a release?',
        description: compatGuideDesc,
        url: `${SITE_URL}/check-blood-compatibility`,
        ...(latestMod !== 'pending' ? { dateModified: latestMod } : {}),
        author: { '@type': 'Person', name: 'Akash Priyadarshi', url: 'https://akashpriyadarshi.is-a.dev' },
      },
    ],
  });
  writeText(path.join(outDir, 'check-blood-compatibility.html'), compatGuideHtml);
  sitemapEntries.push({ path: '/check-blood-compatibility', lastmod: latestMod, priority: '0.8' });

  // Keep escapeXml import referenced only if needed by callers via build-site.mjs
  void escapeXml;
  return sitemapEntries;
}
