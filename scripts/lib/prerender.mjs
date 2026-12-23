// Pre-render the report's data-driven sections into index.html so crawlers and
// no-JS readers see project names and verdicts. app.js replaces them on load.
import { escapeHtml } from './render.mjs';

const STATUS_ORDER = { pass: 0, fail: 1, skip: 2, 'infra-error': 3 };
const STATUS_TEXT = { pass: 'pass', fail: 'fail', skip: 'skip', 'infra-error': 'infra-error' };
const PILL_CLASS = { pass: 'pill--pass', fail: 'pill--fail', skip: 'pill--skip', 'infra-error': 'pill--infra' };
const SAFE_REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;

const shortDate = (value) => (typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : 'pending');

function sortedResults(compat) {
  return Object.values(compat?.results ?? {})
    .filter((result) => result && typeof result.repo === 'string' && SAFE_REPO.test(result.repo))
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()));
}

function counts(results) {
  const out = { pass: 0, fail: 0, skip: 0, 'infra-error': 0 };
  for (const result of results) if (Object.hasOwn(out, result.status)) out[result.status] += 1;
  return out;
}

function card(result, project) {
  const label = project?.name || result.repo.split('/')[1];
  const desc = project?.description || 'Community Blood project discovered from its package.blood manifest.';
  const meta = [];
  if (project?.category) meta.push(`<span class="cat">${escapeHtml(project.category)}</span>`);
  meta.push(`<span>blood ${escapeHtml(result.blood_version)}</span>`);
  if (result.subdir) meta.push(`<span>subdir /${escapeHtml(result.subdir)}</span>`);
  meta.push(`<span>checked ${escapeHtml(shortDate(result.checked_at))}</span>`);
  if (typeof result.run_url === 'string' && /^https?:\/\//.test(result.run_url)) {
    meta.push(`<a href="${escapeHtml(result.run_url)}" rel="noopener" target="_blank">workflow run ↗</a>`);
  } else {
    meta.push(`<a href="https://github.com/${escapeHtml(result.repo)}" rel="noopener" target="_blank">repo ↗</a>`);
  }
  const note =
    result.status === 'infra-error'
      ? `<p class="result__note">${escapeHtml(result.summary)} - previous verdict kept if one existed.</p>`
      : '';
  let details = '';
  if ((result.status === 'fail' || result.status === 'infra-error') && result.error_head) {
    details = [
      `<details class="error-box"${result.status === 'fail' ? ' open' : ''}>`,
      `<summary>${result.status === 'fail' ? 'Compiler output' : 'Runner output'}</summary>`,
      `<pre tabindex="0" aria-label="Captured output for ${escapeHtml(result.repo)}">${escapeHtml(result.error_head)}</pre>`,
      '</details>',
    ].join('');
  }
  return [
    `<article class="result" data-status="${escapeHtml(result.status)}" id="${escapeHtml(result.repo)}">`,
    '<div class="result__top">',
    `<h3 class="result__title"><a href="https://github.com/${escapeHtml(result.repo)}" rel="noopener" target="_blank">${escapeHtml(label)}</a><span class="result__repo">${escapeHtml(result.repo)}</span></h3>`,
    `<span class="pill ${PILL_CLASS[result.status] ?? 'pill--skip'}">${escapeHtml(STATUS_TEXT[result.status] ?? result.status)}</span>`,
    '</div>',
    `<p class="result__desc">${escapeHtml(desc)}</p>`,
    `<div class="result__meta">${meta.join('')}</div>`,
    note,
    details,
    '</article>',
  ].join('\n');
}

function pendingChip(project) {
  return `<li><a href="https://github.com/${escapeHtml(project.repo)}" rel="noopener" target="_blank"><span>${escapeHtml(project.name || project.repo.split('/')[1])}</span><small>${escapeHtml(project.repo)}</small></a></li>`;
}

export function withNoindex(html) {
  if (/<meta name="robots" content="noindex/.test(html)) return html;
  return html.replace(/<head>/i, '<head>\n  <meta name="robots" content="noindex, follow">');
}

export function prerenderHtml(html, { projects = [], compat = {}, release = {} } = {}) {
  const results = sortedResults(compat);
  const tally = counts(results);
  const version = compat.blood_version || release.version || 'latest';
  const byRepo = new Map(projects.filter((p) => p && typeof p.repo === 'string').map((p) => [p.repo.toLowerCase(), p]));
  const done = new Set(results.map((result) => result.repo.toLowerCase()));
  const pending = projects
    .filter((project) => project && typeof project.repo === 'string' && !done.has(project.repo.toLowerCase()))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const releaseParts = [];
  if (release.version) releaseParts.push(`Target release Blood ${release.version} (${release.tag}, published ${shortDate(release.published_at)})`);
  if (compat.updated_at) releaseParts.push(`last matrix update ${shortDate(compat.updated_at)}`);
  if (results.length > 0) releaseParts.push(`${results.length} verdict${results.length === 1 ? '' : 's'} tracked`);

  const values = {
    RELEASE_TAG: `v${version}`,
    STAT_TOTAL: String(results.length),
    STAT_PASS: String(tally.pass),
    STAT_FAIL: String(tally.fail),
    STAT_SKIP: String(tally.skip),
    STAT_SKIP_SUB: `no manifest ${tally.skip} · infra ${tally['infra-error']}`,
    STAT_UPDATED: compat.updated_at ? `last checked ${shortDate(compat.updated_at)}` : 'awaiting first run',
    RELEASE_LINE: releaseParts.join(' · ') || 'Loading the latest Blood release…',
    RESULT_COUNT: results.length > 0 ? `${results.length} verdict${results.length === 1 ? '' : 's'} on Blood ${version}` : '',
    EMPTY_HIDDEN: results.length > 0 ? ' hidden' : '',
    RESULT_CARDS: results.map((result) => card(result, byRepo.get(result.repo.toLowerCase()))).join('\n'),
    PENDING_HIDDEN: pending.length > 0 ? '' : ' hidden',
    PENDING_COUNT: `(${pending.length})`,
    PENDING_CHIPS: pending.map(pendingChip).join('\n'),
  };
  let output = html;
  for (const [token, value] of Object.entries(values)) output = output.split(`{{${token}}}`).join(value);
  const leftover = output.match(/\{\{[A-Z_]+\}\}/);
  if (leftover) throw new Error(`index.html has unknown placeholder ${leftover[0]}`);
  return output;
}
