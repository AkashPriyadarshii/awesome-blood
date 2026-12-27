import { CATEGORIES, REPO_URL, SITE_URL } from './common.mjs';

export const REQUIRED_TEMPLATE_TOKENS = [
  'STATS',
  'RESULTS_SECTION',
  'FAILURE_DETAILS',
  'TOC',
  'CATALOG_TABLE',
  'BLOOD_VERSION',
  'BLOOD_TAG',
  'BLOOD_PUBLISHED',
];
export const TEMPLATE_TOKENS = [...REQUIRED_TEMPLATE_TOKENS, 'CHECKED_AT'];

const STATUS_ORDER = { pass: 0, fail: 1, skip: 2, 'infra-error': 3 };
const STATUS_LABEL = { pass: '✅ pass', fail: '❌ fail', skip: '⏭️ skip', 'infra-error': '⚠️ infra-error' };
const STATUS_COLOR = { pass: '#2da44e', fail: '#cf222e', skip: '#6e7781', 'infra-error': '#9a6700' };
const CATEGORY_BLURB = {
  Apps: 'Programs people run.',
  Libraries: 'Code you add to a Blood project.',
  Tooling: 'Compilers, editors, harnesses, and infrastructure.',
  Examples: 'Small reference programs.',
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value) {
  return escapeHtml(value);
}

export function mdCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '&#124;')
    .replace(/\[/g, '&#91;')
    .replace(/\]/g, '&#93;')
    .replace(/`/g, '&#96;');
}

export function statusLabel(status) {
  return STATUS_LABEL[status] ?? '⏳ pending';
}

export function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim()
    .replace(/ /g, '-');
}

export function countResults(results) {
  const list = Array.isArray(results) ? results : Object.values(results ?? {});
  const counts = { total: list.length, pass: 0, fail: 0, skip: 0, 'infra-error': 0 };
  for (const result of list) {
    if (result && Object.hasOwn(counts, result.status)) counts[result.status] += 1;
  }
  return counts;
}

function shortDate(timestamp) {
  return typeof timestamp === 'string' && timestamp.length >= 10 ? timestamp.slice(0, 10) : 'unknown';
}

function resultsArray(compat) {
  return Object.values(compat?.results ?? {}).sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()),
  );
}

function currentReleaseResults(compat, release) {
  const results = Object.values(compat?.results ?? {});
  const version = compat?.blood_version ?? release.version;
  const current = results.filter((result) => result.blood_version === version);
  return { results, current, stale: results.length - current.length, version };
}

function renderStats({ projects, compat, release }) {
  const { results, current, stale, version } = currentReleaseResults(compat, release);
  const counts = countResults(current);
  const total = projects.length;
  if (results.length === 0) {
    return `**0 of ${total} checked** · target Blood \`${release.version}\` · first matrix run queued (up to 40 repositories per run) · [live report](${SITE_URL}/)`;
  }
  const staleNote = stale > 0 ? ` · ${stale} older verdict${stale === 1 ? '' : 's'} awaiting re-check` : '';
  if (counts.total === 0) {
    return `**No verdicts yet on Blood \`${version}\`** · ${stale} verdict${stale === 1 ? '' : 's'} from earlier releases are kept until the next run re-checks them${staleNote}.`;
  }
  return [
    `**${counts.total} of ${total} checked on Blood \`${version}\`** · ✅ ${counts.pass} pass · ❌ ${counts.fail} fail · ⏭️ ${counts.skip} skip · ⚠️ ${counts['infra-error']} infra-error${staleNote}`,
    '',
    `Last checked ${shortDate(compat.updated_at)}. Up to 40 repositories are checked per run, so the curated catalog is covered every couple of days.`,
  ].join('\n');
}

// Results for repositories that are not curated yet; curated rows already carry their status in the catalog.
function renderResultsSection({ projects, compat }) {
  const byRepo = new Map(projects.map((project) => [project.repo.toLowerCase(), project]));
  const extras = resultsArray(compat).filter((result) => !byRepo.has(result.repo.toLowerCase()));
  if (extras.length === 0) return '';
  const rows = extras.map((result) => {
    const sub = result.subdir ? `<br><sub>\`${mdCell(result.subdir)}\`</sub>` : '';
    return `| [${mdCell(result.repo)}](https://github.com/${result.repo})${sub} | ${statusLabel(result.status)} | \`${mdCell(result.blood_version)}\` | ${shortDate(result.checked_at)} |`;
  });
  return [
    '## Also checked',
    '',
    `_Projects found by discovery that are not in the curated catalog yet._`,
    '',
    '| Repository | Status | Blood | Checked |',
    '|---|---|---|---|',
    ...rows,
  ].join('\n');
}

function renderFailureDetails({ compat }) {
  const failures = resultsArray(compat).filter((result) => result.status === 'fail');
  if (failures.length === 0) return '';
  const blocks = failures.map((result) => {
    const location = result.subdir ? ` (\`${escapeHtml(result.subdir)}\`)` : '';
    const body = result.error_head ? `<pre>${escapeHtml(result.error_head)}</pre>` : '<p><em>No compiler output captured.</em></p>';
    return `<b>${escapeHtml(result.repo)}</b>${location}\n\n${body}`;
  });
  return [
    '<details>',
    `<summary>❌ ${failures.length} failing on Blood ${escapeHtml(compat.blood_version)}: compiler output</summary>`,
    '',
    blocks.join('\n\n'),
    '',
    '<sub>A failure can come from the project or from a pre-alpha compiler regression. Owners can ask for a re-check or removal in an issue.</sub>',
    '',
    '</details>',
  ].join('\n');
}

function renderCatalogTable({ projects, compat }) {
  if (projects.length === 0) return '_No curated projects yet._';
  const results = compat?.results ?? {};
  const sections = [];
  for (const category of CATEGORIES) {
    const items = projects
      .filter((project) => project.category === category)
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    if (items.length === 0) continue;
    const rows = items.map((project) => {
      const result = results[project.repo.toLowerCase()];
      const status = result ? statusLabel(result.status) : '⏳ pending';
      return `| [${mdCell(project.name)}](https://github.com/${project.repo}) | ${mdCell(project.description)} | ${status} |`;
    });
    sections.push(
      [
        `### ${category} (${items.length})`,
        '',
        `_${CATEGORY_BLURB[category] ?? ''}_`,
        '',
        '| Project | Description | Status |',
        '|---|---|---|',
        ...rows,
      ].join('\n'),
    );
  }
  return sections.join('\n\n');
}

function renderToc({ projects }) {
  const links = [];
  for (const category of CATEGORIES) {
    const count = projects.filter((project) => project.category === category).length;
    if (count === 0) continue;
    const heading = `${category} (${count})`;
    links.push(`[${category}](#${slugify(heading)}) (${count})`);
  }
  links.push('[Statuses](#what-the-statuses-mean)', '[Add or fix](#add-or-fix-a-project)', '[How it works](#how-it-works)');
  return `**Contents:** ${links.join(' · ')}`;
}

export function renderReadme({ template, projects, compat, release }) {
  if (!release || typeof release.version !== 'string') throw new Error('release metadata is required to render README');
  for (const token of REQUIRED_TEMPLATE_TOKENS) {
    if (!template.includes(`{{${token}}}`)) throw new Error(`README template is missing token {{${token}}}`);
  }
  const values = {
    STATS: renderStats({ projects, compat, release }),
    RESULTS_SECTION: renderResultsSection({ projects, compat }),
    FAILURE_DETAILS: renderFailureDetails({ compat }),
    TOC: renderToc({ projects }),
    CATALOG_TABLE: renderCatalogTable({ projects, compat }),
    BLOOD_VERSION: release.version,
    BLOOD_TAG: release.tag,
    BLOOD_PUBLISHED: shortDate(release.published_at),
    CHECKED_AT: compat?.updated_at ? shortDate(compat.updated_at) : 'pending',
  };
  let output = template;
  for (const [token, value] of Object.entries(values)) {
    output = output.split(`{{${token}}}`).join(value);
  }
  const leftover = output.match(/\{\{[A-Z0-9_]+\}\}/);
  if (leftover) throw new Error(`README template has unknown token ${leftover[0]}`);
  return output.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '') + '\n';
}

export function renderBadge({ result, version }) {
  const status = result?.status ?? 'pending';
  const left = 'blood';
  const message = status === 'pass' ? `${version} · pass` : status === 'infra-error' ? `${version} · infra` : `${version} · ${status}`;
  const color = STATUS_COLOR[status] ?? '#6e7781';
  const leftWidth = 46;
  const charWidth = 6.4;
  const rightWidth = Math.ceil(message.length * charWidth) + 16;
  const width = leftWidth + rightWidth;
  const label = `Blood ${message}`;
  const leftX = leftWidth / 2;
  const rightX = leftWidth + rightWidth / 2;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${escapeXml(label)}">`,
    `<title>${escapeXml(label)}</title>`,
    `<rect width="${leftWidth}" height="20" rx="3" fill="#1f2328"/>`,
    `<rect x="${leftWidth}" width="${rightWidth}" height="20" rx="3" fill="${color}"/>`,
    `<rect x="${leftWidth}" width="4" height="20" fill="${color}"/>`,
    `<g fill="#ffffff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">`,
    `<text x="${leftX}" y="14">${escapeXml(left)}</text>`,
    `<text x="${rightX}" y="14">${escapeXml(message)}</text>`,
    '</g>',
    '</svg>',
  ].join('');
}

function renderHubPagesLines() {
  return [
    '## Pages',
    `- Categories: ${SITE_URL}/libraries, ${SITE_URL}/apps, ${SITE_URL}/tooling, ${SITE_URL}/examples`,
    `- Guides & comparison: ${SITE_URL}/compare, ${SITE_URL}/check-blood-compatibility`,
  ];
}

export function renderLlmsTxt({ projects, compat, release }) {
  const results = resultsArray(compat);
  const { current, stale, version } = currentReleaseResults(compat, release);
  const counts = countResults(current);
  const byRepo = new Map(projects.map((project) => [project.repo.toLowerCase(), project]));
  const staleNote = stale > 0 ? `; ${stale} older verdict${stale === 1 ? '' : 's'} from earlier releases awaiting re-check` : '';
  const lines = [
    '# Awesome Blood — Verified',
    '',
    '> Community-curated projects for the Blood programming language, compile-tested in CI with `blood check` against the latest release. Not affiliated with Anomaly. A pass means typecheck only, not a runtime or security audit.',
    '',
    `Site: ${SITE_URL}/`,
    `Repository: ${REPO_URL}`,
    `Data: ${SITE_URL}/data/compat.json`,
    `Full context: ${SITE_URL}/llms-full.txt`,
    `Target release: Blood ${release.version} (${release.tag}, published ${shortDate(release.published_at)})`,
    `Results: ${counts.total} checked on Blood ${version}, ${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip, ${counts['infra-error']} infra-error (last checked ${shortDate(compat?.updated_at)})${staleNote}`,
    '',
    '## When to use this',
    '- Choosing a Blood dependency or example: check whether a project still compiles on the latest release before adding, copying, or recommending it.',
    '- Triaging a compile failure: failing entries carry the captured compiler output and the workflow run URL, so you can tell a project bug from a pre-alpha compiler regression.',
    '- Finding Blood projects by job: Apps for programs to run, Libraries for code to import, Tooling for compilers and editor infrastructure, Examples for small reference programs.',
    '- Citing a reproducible verdict: every result is stamped with the tested Blood release and links to public CI evidence; badges are available per repository.',
    '- Preferring structured data over scraping: fetch the JSON endpoints below instead of parsing the HTML report.',
    '',
    '## When not to use this',
    '- As a runtime test, security audit, or production-readiness signal. A pass is only `blood check` exit 0 on Linux x86_64.',
    '- For Windows, macOS, or Linux arm64 compatibility claims. Only Linux x86_64 is checked.',
    '- For Blood language documentation or installation help. Use https://blood-lang.org and https://github.com/anomalyco/blood.',
    '- To claim official endorsement. This is a community project, not affiliated with Anomaly.',
    '',
    '## How to call this site',
    `- Human report: ${SITE_URL}/ (HTML by default).`,
    `- Markdown twin: request ${SITE_URL}/ with \`Accept: text/markdown\`; the same document is served at ${SITE_URL}/index.md.`,
    `- Agent instructions: ${SITE_URL}/agents.md`,
    `- Structured context: ${SITE_URL}/llms.txt and ${SITE_URL}/llms-full.txt`,
    `- Machine-readable data: ${SITE_URL}/data/compat.json, ${SITE_URL}/data/projects.json, ${SITE_URL}/data/blood-release.json`,
    `- Discovery: ${SITE_URL}/sitemap.xml and ${SITE_URL}/robots.txt`,
    `- Badges: ${SITE_URL}/badges/OWNER/REPO.svg`,
    '',
    ...renderHubPagesLines(),
    '',
    '## Verified results',
  ];
  if (results.length === 0) {
    lines.push('- Pending: first verification run has not completed yet.');
  } else {
    for (const result of results) {
      const project = byRepo.get(result.repo.toLowerCase());
      const desc = project?.description ?? 'Community project';
      const category = project?.category ?? 'Community';
      lines.push(`- ${result.status.toUpperCase()} ${result.repo} (${category}) — ${desc} Verified on Blood ${result.blood_version}, checked ${shortDate(result.checked_at)}.`);
    }
  }
  lines.push('', '## Curated catalog');
  for (const category of CATEGORIES) {
    const items = projects.filter((project) => project.category === category).sort((a, b) => a.name.localeCompare(b.name));
    if (items.length === 0) continue;
    lines.push('', `### ${category}`);
    for (const project of items) {
      const result = compat?.results?.[project.repo.toLowerCase()];
      const statusTag = result ? `${result.status} · ${result.blood_version}` : 'pending';
      lines.push(`- ${project.name} (${project.repo}) — ${project.description} [${statusTag}]`);
    }
  }
  lines.push('', '## Badges', `Embed: ${SITE_URL}/badges/OWNER/REPO.svg`);
  const availableVersions = [...new Set(resultsArray(compat).map((r) => r.blood_version).filter(Boolean))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  if (availableVersions.includes(release.version)) {
    lines.push(`Release report: ${SITE_URL}/releases/${release.tag}`);
  } else if (availableVersions.length > 0) {
    lines.push(`Latest checked release report: ${SITE_URL}/releases/v${availableVersions[0]}`);
  }
  return lines.join('\n') + '\n';
}

export function renderLlmsFullTxt({ projects, compat, release }) {
  return [
    renderLlmsTxt({ projects, compat, release }).trimEnd(),
    '',
    '## Method',
    '',
    '- The probe installs the official linux-x86_64 Blood release and verifies its SHA-256 against SHA256SUMS.txt.',
    '- Each probe job runs with no repository token and no secrets; target repositories are cloned anonymously over public HTTPS.',
    '- Locked dependencies are fetched with `blood pkg fetch` before `blood check`.',
    '- A pass is `blood check` exit 0 only. There are no runtime tests and no security audit.',
    '- Results are validated against `schemas/compat.schema.json` before merging, and an infra-error never replaces a real verdict.',
    `- Raw data: ${SITE_URL}/data/compat.json. Daily history: the data/history/compat directory in the repository.`,
    `- Source: ${REPO_URL}`,
    '',
    '## Statuses',
    '',
    '- pass: `blood check` exited 0 on the stamped release.',
    '- fail: compiler diagnostics were reported; the output is captured with the entry.',
    '- skip: no `package.blood` manifest was found in the repository.',
    '- infra-error: clone, dependency fetch, network, toolchain, or timeout problem. The previous verdict is kept.',
    '- pending: not yet checked in a completed run.',
    '',
    '## Limits',
    '',
    '- Only Linux x86_64 is checked. Blood also ships linux-arm64, macos-arm64, and (since v0.0.21) experimental windows-x86_64 archives.',
    '- Blood is pre-alpha and promises no backward compatibility before 1.0, so every verdict is stamped with the tested release.',
    `- Badges: ${SITE_URL}/badges/OWNER/REPO.svg. To dispute a verdict or opt out, open an issue or edit data/ignored.json.`,
    '',
  ].join('\n');
}

// Markdown twin of the home page, served for `Accept: text/markdown` and at /index.md.
export function renderSiteMarkdown({ projects, compat, release }) {
  const { current, stale, version } = currentReleaseResults(compat, release);
  const counts = countResults(current);
  const updated = shortDate(compat?.updated_at);
  const staleNote = stale > 0 ? `; ${stale} older verdict${stale === 1 ? '' : 's'} awaiting re-check` : '';
  const lines = [
    '# Awesome Blood · Verified',
    '',
    '> Community Blood projects compile-tested in CI against the latest official release, with the exact compiler output when a check fails. A pass means `blood check` exited 0: it is not a runtime test or a security audit. Not affiliated with Anomaly.',
    '',
    `Canonical report: ${SITE_URL}/`,
    `Repository: ${REPO_URL}`,
    `Target release: Blood ${release.version} (${release.tag}, published ${shortDate(release.published_at)})`,
    `Verdicts: ${counts.total} checked on Blood ${version} (${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip, ${counts['infra-error']} infra-error); last checked ${updated}${staleNote}`,
    '',
    '## When to use this',
    '- Before adding, copying, or recommending a Blood project: confirm it still compiles on the latest release.',
    '- While triaging a compile failure: failing entries include the captured compiler output and the workflow run URL.',
    '- To find Blood projects by job: Apps to run, Libraries to import, Tooling for compilers and editors, Examples to learn from.',
    '- To cite a reproducible verdict or embed a badge: every result is stamped with the tested release.',
    '',
    '## When not to use this',
    '- As a runtime test, security audit, or production-readiness signal. Passes are typecheck-only on Linux x86_64.',
    '- For Windows, macOS, or Linux arm64 compatibility claims, or for Blood language documentation (see https://blood-lang.org).',
    '- To claim official endorsement: this is a community project, independent of Anomaly.',
    '',
    '## How to call this site',
    `- HTML report: ${SITE_URL}/`,
    `- Markdown: request ${SITE_URL}/ with \`Accept: text/markdown\`, or fetch ${SITE_URL}/index.md directly.`,
    `- Agent instructions: ${SITE_URL}/agents.md`,
    `- Structured context: ${SITE_URL}/llms.txt and ${SITE_URL}/llms-full.txt`,
    `- Data: ${SITE_URL}/data/compat.json, ${SITE_URL}/data/projects.json, ${SITE_URL}/data/blood-release.json`,
    `- Discovery: ${SITE_URL}/sitemap.xml and ${SITE_URL}/robots.txt`,
    `- Trust anchors: ${SITE_URL}/about, ${SITE_URL}/contact, ${SITE_URL}/privacy`,
    '',
    ...renderHubPagesLines(),
    '',
    '## Curated catalog',
  ];
  for (const category of CATEGORIES) {
    const items = projects.filter((project) => project.category === category).sort((a, b) => a.name.localeCompare(b.name));
    if (items.length === 0) continue;
    lines.push('', `### ${category}`, '');
    for (const project of items) {
      const result = compat?.results?.[project.repo.toLowerCase()];
      const statusTag = result ? `${result.status} · ${result.blood_version}` : 'pending';
      lines.push(`- [${project.name}](https://github.com/${project.repo}) — ${project.description} [${statusTag}]`);
    }
  }
  const allResults = resultsArray(compat);
  const passRate = current.length > 0 ? ((counts.pass / current.length) * 100).toFixed(1) : '0.0';
  lines.push(
    '',
    `## Verified on Blood ${version} (${counts.pass}/${current.length} pass, ${passRate}%)`,
    '',
    ...(current.length > 0
      ? current.map((result) => `- ${result.status.toUpperCase()} [${result.repo}](${SITE_URL}/projects/${result.repo}) on Blood ${result.blood_version}${result.subdir ? ` (\`${result.subdir}\`)` : ''}, checked ${shortDate(result.checked_at)}.${result.run_url ? ` Run: ${result.run_url}` : ''}`)
      : ['- Pending: first verification run has not completed yet.']),
    ...(stale > 0
      ? [
          '',
          `## Older release verdicts (${stale} awaiting re-check)`,
          '',
          ...allResults
            .filter((r) => r.blood_version !== version)
            .map((result) => `- ${result.status.toUpperCase()} [${result.repo}](${SITE_URL}/projects/${result.repo}) on Blood ${result.blood_version}, checked ${shortDate(result.checked_at)}.${result.run_url ? ` Run: ${result.run_url}` : ''}`),
        ]
      : []),
    '',
  );
  return lines.join('\n') + '\n';
}
