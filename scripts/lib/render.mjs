import { CATEGORIES, REPO_URL, SITE_URL } from './common.mjs';

export const REQUIRED_TEMPLATE_TOKENS = [
  'STATS',
  'RESULTS_TABLE',
  'FAILURE_DETAILS',
  'CATALOG_TABLE',
  'BLOOD_VERSION',
  'BLOOD_TAG',
  'BLOOD_PUBLISHED',
];
export const TEMPLATE_TOKENS = [...REQUIRED_TEMPLATE_TOKENS, 'CHECKED_AT'];

const STATUS_ORDER = { pass: 0, fail: 1, skip: 2, 'infra-error': 3 };
const STATUS_LABEL = { pass: '✅ pass', fail: '❌ fail', skip: '⏭️ skip', 'infra-error': '⚠️ infra-error' };
const STATUS_COLOR = { pass: '#2da44e', fail: '#cf222e', skip: '#6e7781', 'infra-error': '#9a6700' };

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
    .replace(/\]/g, '&#93;');
}

export function statusLabel(status) {
  return STATUS_LABEL[status] ?? '— pending';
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
  if (results.length === 0) {
    return [
      '⏳ **First verification run queued.** CI runs `blood check` on community Blood projects against the latest release; results land here automatically.',
      '',
      `Target release: \`${release.version}\` (${release.tag}, published ${shortDate(release.published_at)}). Curated catalog: ${projects.length} projects.`,
    ].join('\n');
  }
  const staleNote = stale > 0 ? ` · ${stale} verdict${stale === 1 ? '' : 's'} from earlier releases awaiting re-check` : '';
  if (counts.total === 0) {
    return [
      `⏳ **No verdicts yet on Blood \`${version}\`.** ${stale} verdict${stale === 1 ? '' : 's'} from earlier releases are kept below until the next matrix run re-checks them.`,
      '',
      `Target release: \`${release.version}\` (${release.tag}, published ${shortDate(release.published_at)}). Curated catalog: ${projects.length} projects.`,
    ].join('\n');
  }
  return [
    `**${counts.total} packages checked on Blood \`${version}\`** · ✅ ${counts.pass} pass · ❌ ${counts.fail} fail · ⏭️ ${counts.skip} skip · ⚠️ ${counts['infra-error']} infra-error${staleNote}`,
    '',
    `Last checked ${shortDate(compat.updated_at)} · curated catalog ${projects.length} projects · results update daily via GitHub Actions.`,
  ].join('\n');
}

function renderResultsTable({ projects, compat }) {
  const results = resultsArray(compat);
  if (results.length === 0) return '_No verification results yet._';
  const byRepo = new Map(projects.map((project) => [project.repo.toLowerCase(), project]));
  const rows = results.map((result) => {
    const project = byRepo.get(result.repo.toLowerCase());
    const label = project?.name ?? result.repo.split('/')[1];
    const category = project?.category ?? 'Community';
    const sub = result.subdir ? `<br><sub>\`${mdCell(result.subdir)}\`</sub>` : '';
    return `| [${mdCell(label)}](https://github.com/${result.repo})${sub} | ${mdCell(category)} | ${statusLabel(result.status)} | \`${mdCell(result.blood_version)}\` | ${shortDate(result.checked_at)} |`;
  });
  return ['| Project | Category | Status | Blood | Checked |', '|---|---|---|---|---|', ...rows].join('\n');
}

function renderFailureDetails({ compat }) {
  const failures = resultsArray(compat).filter((result) => result.status === 'fail');
  if (failures.length === 0) return '';
  const blocks = failures.map((result) => {
    const location = result.subdir ? ` — \`${escapeHtml(result.subdir)}\`` : '';
    const body = result.error_head ? `<pre>${escapeHtml(result.error_head)}</pre>` : '<p><em>No compiler output captured.</em></p>';
    return `<b>${escapeHtml(result.repo)}</b>${location}\n\n${body}`;
  });
  return [
    '<details>',
    `<summary>❌ ${failures.length} failing on Blood ${escapeHtml(compat.blood_version)} — compiler output</summary>`,
    '',
    blocks.join('\n\n'),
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
      const status = result ? statusLabel(result.status) : '— pending';
      return `| [${mdCell(project.name)}](https://github.com/${project.repo}) | ${mdCell(project.description)} | ${status} |`;
    });
    sections.push([`### ${category} (${items.length})`, '', '| Project | Description | Status |', '|---|---|---|', ...rows].join('\n'));
  }
  return sections.join('\n\n');
}

export function renderReadme({ template, projects, compat, release }) {
  if (!release || typeof release.version !== 'string') throw new Error('release metadata is required to render README');
  for (const token of REQUIRED_TEMPLATE_TOKENS) {
    if (!template.includes(`{{${token}}}`)) throw new Error(`README template is missing token {{${token}}}`);
  }
  const values = {
    STATS: renderStats({ projects, compat, release }),
    RESULTS_TABLE: renderResultsTable({ projects, compat }),
    FAILURE_DETAILS: renderFailureDetails({ compat }),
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
    `Target release: Blood ${release.version} (${release.tag}, published ${shortDate(release.published_at)})`,
    `Results: ${counts.total} checked on Blood ${version}, ${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip, ${counts['infra-error']} infra-error (last checked ${shortDate(compat?.updated_at)})${staleNote}`,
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
      lines.push(`- ${project.name} (${project.repo}) — ${project.description} [${result ? result.status : 'pending'}]`);
    }
  }
  lines.push('', '## Badges', `Embed: ${SITE_URL}/badges/OWNER/REPO.svg`);
  return lines.join('\n') + '\n';
}
