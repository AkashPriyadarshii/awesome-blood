// Generate crawlable static SEO/AEO/GEO pages as flat .html files (matching about.html/contact.html/privacy.html
// so Cloudflare Pages serves clean URLs without trailing-slash redirects):
//   - /releases/vX.Y.Z.html        -> served at /releases/vX.Y.Z
//   - /apps.html, /libraries.html, /tooling.html, /examples.html -> served at /<slug>
//   - /projects/<owner>/<repo>.html -> served at /projects/<owner>/<repo> (checked compat.json repos only)
import path from 'node:path';
import { CATEGORIES, REPO_URL, SITE_URL, isSafeRepo, writeText } from './common.mjs';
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

const CATEGORY_COPY = {
  Apps: { slug: 'apps', heading: 'Blood CLI & Desktop Apps', blurb: 'Programs and applications written in Blood, compile-tested in CI with blood check.' },
  Libraries: { slug: 'libraries', heading: 'Blood Libraries & Packages', blurb: 'Reusable packages and libraries written in Blood, compile-tested in CI with blood check.' },
  Tooling: { slug: 'tooling', heading: 'Blood Compiler & Developer Tooling', blurb: 'Linters, test runners, editor integrations, and build tooling for Blood.' },
  Examples: { slug: 'examples', heading: 'Blood Example Projects', blurb: 'Small reference programs demonstrating Blood syntax, stdlib, and package manifests.' },
};

function pageShell({ title, description, canonicalPath, robots = '', breadcrumbs = [], bodyHtml, extraJsonLd = [] }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${canonical}#page`,
      url: canonical,
      name: title,
      description,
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
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${robots ? `<meta name="robots" content="${escapeHtml(robots)}">` : ''}
  <meta name="color-scheme" content="light">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:site_name" content="Awesome Blood">
  <meta name="twitter:card" content="summary">
  <script type="application/ld+json">${jsonLdSafe({ '@context': 'https://schema.org', '@graph': graph })}</script>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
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
      <a href="/about">About</a>
      <a href="${escapeHtml(REPO_URL)}" rel="noopener">GitHub</a>
    </nav>
  </header>
  <main id="main" style="max-width:var(--max);margin:0 auto;padding:var(--s8) var(--pad) var(--s12);">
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

export function buildSeoPages({ outDir, projects = [], compat = {}, release = {} }) {
  const sitemapEntries = [];
  const results = Object.values(compat?.results ?? {}).filter(
    (r) => r && isSafeRepo(String(r.repo || '')) && SEMVER_RE.test(String(r.blood_version || '')),
  );
  const byRepo = new Map(projects.filter((p) => p?.repo && isSafeRepo(p.repo)).map((p) => [p.repo.toLowerCase(), p]));
  const resultByRepo = new Map(results.map((r) => [r.repo.toLowerCase(), r]));
  const latestMod = shortDate(compat?.updated_at ?? release?.published_at);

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
    const year = (latestMod || '2026').slice(0, 4);
    const title = `Best ${meta.heading} (${year}) — Awesome Blood Verified`;
    const description = trimWord(`${items.length} curated ${category.toLowerCase()} for the Blood programming language, compile-tested in CI with blood check (latest target Blood ${release.version}).`);
    const bodyHtml = [
      '<p class="eyebrow"><a href="/">← Register</a> · Category</p>',
      `<h1>${escapeHtml(meta.heading)} <em>(${items.length})</em></h1>`,
      `<p class="lede">${escapeHtml(meta.blurb)} Last updated ${escapeHtml(latestMod)}. Pass means <code>blood check</code> exited 0 on Linux x86_64 — not a runtime or security audit.</p>`,
      '<div style="overflow-x:auto;margin-top:var(--s6);">',
      '<table class="seo-table"><thead><tr><th>Project</th><th>Description</th><th>Verdict</th><th>Blood</th><th>Checked</th></tr></thead>',
      `<tbody>${rows.join('\n')}</tbody></table></div>`,
    ].join('\n');
    const html = pageShell({
      title,
      description,
      canonicalPath: `/${meta.slug}`,
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: category, path: `/${meta.slug}` },
      ],
      bodyHtml,
    });
    writeText(path.join(outDir, `${meta.slug}.html`), html);
    sitemapEntries.push({ path: `/${meta.slug}`, lastmod: latestMod, priority: '0.8' });
  }

  // 2. Release compatibility report pages (/releases/vX.Y.Z)
  const byVersion = new Map();
  for (const r of results) {
    const ver = r.blood_version;
    if (!byVersion.has(ver)) byVersion.set(ver, []);
    byVersion.get(ver).push(r);
  }
  const versions = [...byVersion.keys()].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  for (const ver of versions) {
    const list = byVersion.get(ver).sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()));
    const c = tally(list);
    const passRate = c.total > 0 ? ((c.pass / c.total) * 100).toFixed(1) : '0.0';
    const verMod = list.reduce((max, r) => (shortDate(r.checked_at) > max ? shortDate(r.checked_at) : max), latestMod);
    const rows = list.map((r) => {
      const link = `/projects/${encodeRepoPath(r.repo)}`;
      return `<tr><td><a href="${escapeHtml(link)}">${escapeHtml(r.repo)}</a>${r.subdir ? `<br><small>/${escapeHtml(r.subdir)}</small>` : ''}</td><td>${verdictPill(r.status)}</td><td>${shortDate(r.checked_at)}</td><td>${escapeHtml(r.summary || '')}</td></tr>`;
    });
    const failures = list.filter((r) => r.status === 'fail' && r.error_head).slice(0, 12);
    const failBlocks = failures.map((r) => `<article class="faq-item"><h3>${escapeHtml(r.repo)}</h3><pre style="overflow-x:auto;">${escapeHtml(stripBidi(r.error_head))}</pre></article>`);
    const title = `Blood v${ver} Compatibility Report — ${c.pass}/${c.total} Pass (${passRate}%)`;
    const description = trimWord(`CI blood check compatibility results for Blood v${ver}: ${c.pass} pass, ${c.fail} fail, ${c.skip} skip, ${c['infra-error']} infra-error across ${c.total} public repositories.`);
    const bodyHtml = [
      '<p class="eyebrow"><a href="/">← Register</a> · Release Report</p>',
      `<h1>Blood <em>v${escapeHtml(ver)}</em> compatibility report</h1>`,
      `<p class="lede">Out of <strong>${c.total}</strong> repositories checked on Blood <code>v${escapeHtml(ver)}</code> (Linux x86_64), <strong>${c.pass}</strong> passed (<strong>${passRate}%</strong>), <strong>${c.fail}</strong> failed, <strong>${c.skip}</strong> skipped (no <code>package.blood</code>), and <strong>${c['infra-error']}</strong> hit infra-error. Updated ${escapeHtml(verMod)}.</p>`,
      `<p>Other releases: ${versions.map((v) => (v === ver ? `<strong>v${escapeHtml(v)}</strong>` : `<a href="/releases/v${escapeHtml(v)}">v${escapeHtml(v)}</a>`)).join(' · ')}</p>`,
      '<div style="overflow-x:auto;margin-top:var(--s6);">',
      '<table class="seo-table"><thead><tr><th>Repository</th><th>Verdict</th><th>Checked</th><th>Summary</th></tr></thead>',
      `<tbody>${rows.join('\n')}</tbody></table></div>`,
      failures.length > 0 ? `<section style="margin-top:var(--s8);"><h2>Sample compiler diagnostics (v${escapeHtml(ver)})</h2><div class="faq-list">${failBlocks.join('\n')}</div></section>` : '',
    ].join('\n');
    const html = pageShell({
      title,
      description,
      canonicalPath: `/releases/v${ver}`,
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: `Blood v${ver}`, path: `/releases/v${ver}` },
      ],
      bodyHtml,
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
    // Avoid indexing thin uncurated skip/infra-error stubs; keep curated and diagnostic/pass pages indexable.
    const isThinStub = !project && (r.status === 'skip' || r.status === 'infra-error');
    const title = `Does ${r.repo} compile on Blood ${r.blood_version}? (${r.status.toUpperCase()}, ${checkedDate})`;
    const description = trimWord(`${name} (${r.repo}) scored ${r.status} on Blood ${r.blood_version} (Linux x86_64 blood check, ${checkedDate}). ${desc}`, 190);
    const bodyHtml = [
      `<p class="eyebrow"><a href="/">← Register</a> · <a href="/releases/v${escapeHtml(r.blood_version)}">Blood v${escapeHtml(r.blood_version)}</a></p>`,
      `<h1>Does <em>${escapeHtml(r.repo)}</em> compile on Blood ${escapeHtml(r.blood_version)}?</h1>`,
      `<p class="lede">${verdictPill(r.status)} <strong>${escapeHtml(r.status.toUpperCase())}</strong> on Blood <code>v${escapeHtml(r.blood_version)}</code> (Linux x86_64, checked ${escapeHtml(checkedDate)}). ${escapeHtml(desc)}</p>`,
      '<dl class="seo-dl">',
      `<dt>Repository</dt><dd><a href="https://github.com/${escapeHtml(encodedPath)}" rel="noopener">${escapeHtml(r.repo)} ↗</a></dd>`,
      `<dt>Category</dt><dd>${project ? `<a href="/${escapeHtml(CATEGORY_COPY[project.category]?.slug || 'apps')}">${escapeHtml(project.category)}</a>` : 'Discovered (uncurated)'}</dd>`,
      `<dt>Command</dt><dd><code>${escapeHtml(r.command || 'blood check')}</code>${r.exit_code !== null && r.exit_code !== undefined ? ` (exit ${escapeHtml(String(r.exit_code))})` : ''}</dd>`,
      `<dt>Subdir</dt><dd>${r.subdir ? `<code>/${escapeHtml(r.subdir)}</code>` : 'repository root'}</dd>`,
      commitHref ? `<dt>Commit</dt><dd><a href="${escapeHtml(commitHref)}" rel="noopener"><code>${escapeHtml(r.head_sha.slice(0, 7))}</code> ↗</a></dd>` : '',
      runHref ? `<dt>CI Evidence</dt><dd><a href="${escapeHtml(runHref)}" rel="noopener">GitHub Actions workflow run ↗</a></dd>` : '',
      '</dl>',
      r.error_head
        ? `<section style="margin-top:var(--s6);"><h2>${r.status === 'fail' ? 'Captured compiler output' : 'Captured runner output'}</h2><pre style="overflow-x:auto;">${escapeHtml(stripBidi(r.error_head))}</pre></section>`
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
      robots: isThinStub ? 'noindex, follow' : '',
      breadcrumbs: [
        { name: 'Awesome Blood', path: '/' },
        { name: `Blood v${r.blood_version}`, path: `/releases/v${r.blood_version}` },
        { name: r.repo, path: `/projects/${owner}/${repo}` },
      ],
      bodyHtml,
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

  // Keep escapeXml import referenced only if needed by callers via build-site.mjs
  void escapeXml;
  return sitemapEntries;
}
