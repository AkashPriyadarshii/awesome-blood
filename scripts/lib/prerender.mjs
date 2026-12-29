// Pre-render the report's data-driven sections into index.html so crawlers and
// no-JS readers see project names and verdicts. app.js replaces them on load.
import { escapeHtml } from './render.mjs';

const STATUS_ORDER = { pass: 0, fail: 1, skip: 2, 'infra-error': 3 };
const STATUS_TEXT = { pass: 'pass', fail: 'fail', skip: 'skip', 'infra-error': 'infra-error' };
const STAMP_TEXT = { pass: 'PASS', fail: 'FAIL', skip: 'SKIP', 'infra-error': 'INFRA' };
const STAMP_CLASS = { pass: 'stamp--pass', fail: 'stamp--fail', skip: 'stamp--skip', 'infra-error': 'stamp--infra' };
const GLOSS = {
  pass: 'blood check exited 0 on the stamped release',
  fail: 'compiler diagnostics are filed below the row',
  skip: 'no package.blood manifest found',
  'infra-error': 'runner problem, no new verdict',
};
const SAFE_REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;

const shortDate = (value) => (typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : 'pending');
const accession = (index) => String(index + 1).padStart(3, '0');
// Captured compiler output is untrusted: drop bidi/format controls before display.
const stripBidi = (value) => String(value).replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');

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

function projectLabel(result, project) {
  return project?.name || result.repo.split('/')[1];
}

function projectDescription(project) {
  return project?.description || 'Community Blood project discovered from its package.blood manifest.';
}

function rowMeta(result, project, version) {
  const meta = [];
  if (project?.category) meta.push(`<span class="cat">${escapeHtml(project.category)}</span>`);
  meta.push(`<span>blood ${escapeHtml(result.blood_version)}</span>`);
  if (result.subdir) meta.push(`<span>subdir /${escapeHtml(result.subdir)}</span>`);
  meta.push(`<span>checked ${escapeHtml(shortDate(result.checked_at))}</span>`);
  if (result.blood_version !== version) meta.push(`<span class="result__stale">stale · Blood ${escapeHtml(result.blood_version)}</span>`);
  const [owner, name] = result.repo.split('/');
  meta.push(`<a href="/projects/${encodeURIComponent(owner)}/${encodeURIComponent(name)}">details ↗</a>`);
  if (typeof result.run_url === 'string' && /^https?:\/\//.test(result.run_url)) {
    meta.push(`<a href="${escapeHtml(result.run_url)}" rel="noopener" target="_blank">workflow run ↗</a>`);
  } else {
    meta.push(`<a href="https://github.com/${escapeHtml(result.repo)}" rel="noopener" target="_blank">repo ↗</a>`);
  }
  return meta.join('');
}

function card(result, project, index, selected, version) {
  const note =
    result.status === 'infra-error'
      ? `<p class="result__note">${escapeHtml(result.summary)} - previous verdict kept if one existed.</p>`
      : '';
  let details = '';
  if ((result.status === 'fail' || result.status === 'infra-error') && result.error_head) {
    details = [
      `<details class="error-box">`,
      `<summary>${result.status === 'fail' ? 'Compiler output' : 'Runner output'}</summary>`,
      `<pre tabindex="0" role="region" aria-label="Captured output for ${escapeHtml(result.repo)}">${escapeHtml(stripBidi(result.error_head))}</pre>`,
      '</details>',
    ].join('');
  }
  return [
    `<li class="result" id="${escapeHtml(result.repo)}" data-status="${escapeHtml(result.status)}" data-selected="${selected ? 'true' : 'false'}"${result.blood_version !== version ? ' data-stale="true"' : ''}>`,
    `<button type="button" class="result__select" aria-controls="annotation" aria-pressed="${selected ? 'true' : 'false'}" aria-label="Accession ${accession(index)}, ${escapeHtml(projectLabel(result, project))}, ${escapeHtml(result.repo)}, verdict ${escapeHtml(STATUS_TEXT[result.status] ?? result.status)}">`,
    `<span class="result__no">${accession(index)}</span>`,
    `<span class="result__name">${escapeHtml(projectLabel(result, project))}</span>`,
    `<span class="result__repo">${escapeHtml(result.repo)}</span>`,
    `<span class="stamp ${STAMP_CLASS[result.status] ?? 'stamp--skip'}">${escapeHtml(STATUS_TEXT[result.status] ?? result.status)}</span>`,
    '</button>',
    `<p class="result__desc">${escapeHtml(projectDescription(project))}</p>`,
    `<div class="result__meta">${rowMeta(result, project, version)}</div>`,
    note,
    details,
    '</li>',
  ].join('');
}

function pendingRow(project, position, offset) {
  return [
    '<li>',
    `<a class="pending-row" href="https://github.com/${escapeHtml(project.repo)}" rel="noopener" target="_blank">`,
    `<span class="result__no">${accession(offset + position)}</span>`,
    `<span class="pending-row__name">${escapeHtml(project.name || project.repo.split('/')[1])}</span>`,
    `<small class="pending-row__repo">${escapeHtml(project.repo)}</small>`,
    '<span class="stamp stamp--pending">pending</span>',
    '</a>',
    '</li>',
  ].join('');
}

function annotationField(term, value, wide = false) {
  return `<div class="annotation__field${wide ? ' annotation__field--wide' : ''}"><dt>${term}</dt><dd>${value}</dd></div>`;
}

function annotation(result, project, index, version) {
  if (!result) {
    return [
      '<div class="annotation__empty">',
      '<p class="annotation__kicker"><span>Specimen note</span></p>',
      '<p class="annotation__empty-text">The margin is blank: no verdict has been filed yet. Pending projects wait below.</p>',
      '</div>',
    ].join('');
  }
  const evidence =
    typeof result.run_url === 'string' && /^https?:\/\//.test(result.run_url)
      ? `<a href="${escapeHtml(result.run_url)}" rel="noopener" target="_blank">workflow run ↗</a>`
      : `<a href="https://github.com/${escapeHtml(result.repo)}" rel="noopener" target="_blank">repository ↗</a>`;
  const fields = [
    annotationField('Category', escapeHtml(project?.category || 'uncategorised')),
    annotationField('Subdir', result.subdir ? `/${escapeHtml(result.subdir)}` : '-'),
    annotationField('Checked', escapeHtml(shortDate(result.checked_at))),
    annotationField('Blood', escapeHtml(result.blood_version || '-')),
    annotationField('Evidence', evidence, true),
  ].join('');
  const stale =
    version && result.blood_version && result.blood_version !== version
      ? `<p class="annotation__stale">Stale note: filed under Blood ${escapeHtml(result.blood_version)}; the register now targets ${escapeHtml(version)}.</p>`
      : '';
  const note =
    result.status === 'infra-error'
      ? `<p class="annotation__note">${escapeHtml(String(result.summary || 'Runner problem').replace(/\.$/, ''))}. Previous verdict kept if one existed.</p>`
      : '';
  return [
    '<div class="annotation__inner">',
    `<p class="annotation__kicker"><span>Specimen note</span><span class="annotation__no">No. ${accession(index)}</span></p>`,
    `<p class="annotation__verdict" data-status="${escapeHtml(result.status)}">${escapeHtml(STAMP_TEXT[result.status] ?? result.status)}</p>`,
    `<p class="annotation__gloss">${escapeHtml(GLOSS[result.status] || '')}</p>`,
    `<h3 class="annotation__name">${escapeHtml(projectLabel(result, project))}</h3>`,
    `<p class="annotation__repo">${escapeHtml(result.repo)}</p>`,
    `<dl class="annotation__fields">${fields}</dl>`,
    `<p class="annotation__desc">${escapeHtml(projectDescription(project))}</p>`,
    stale,
    note,
    '<div class="annotation__badge"><span class="annotation__badge-label">Badge</span>',
    `<button type="button" class="icon-btn js-only" aria-label="Copy badge for ${escapeHtml(result.repo)}">Copy badge</button>`,
    '</div>',
    '</div>',
  ].join('');
}

export function withNoindex(html) {
  if (/<meta name="robots" content="noindex/.test(html)) return html;
  return html.replace(/<head>/i, '<head>\n  <meta name="robots" content="noindex, follow">');
}

export function prerenderHtml(html, { projects = [], compat = {}, release = {} } = {}) {
  const results = sortedResults(compat);
  const version = compat.blood_version || release.version || 'latest';
  const current = results.filter((result) => result.blood_version === version);
  const stale = results.length - current.length;
  const tally = counts(current);
  const byRepo = new Map(projects.filter((p) => p && typeof p.repo === 'string').map((p) => [p.repo.toLowerCase(), p]));
  const done = new Set(results.map((result) => result.repo.toLowerCase()));
  const pending = projects
    .filter((project) => project && typeof project.repo === 'string' && SAFE_REPO.test(project.repo) && !done.has(project.repo.toLowerCase()))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const releaseParts = [];
  if (release.tag || release.version) releaseParts.push(`Target release Blood ${release.tag || `v${release.version}`} · published ${shortDate(release.published_at)}`);
  if (compat.updated_at) releaseParts.push(`matrix updated ${shortDate(compat.updated_at)}`);
  const updated = stale > 0
    ? `${stale} older verdict${stale === 1 ? '' : 's'} awaiting re-check`
    : projects.length
      ? `of ${projects.length} curated projects`
      : compat.updated_at
        ? `last checked ${shortDate(compat.updated_at)}`
        : 'awaiting first run';

  const jsonStringEscape = (value) => JSON.stringify(String(value ?? '')).slice(1, -1).replace(/</g, '\\u003c');
  const pct = (count) => (current.length > 0 ? (count / current.length) * 100 : 0);
  const passPct = pct(tally.pass);
  const failPct = pct(tally.fail);
  const skipPct = pct(tally.skip);
  const infraPct = pct(tally['infra-error']);
  const passRate = passPct.toFixed(1);
  const infraNote = tally['infra-error'] > 0 ? `, and ${tally['infra-error']} hit infra-error` : '';
  const answerSummary = current.length > 0
    ? `Awesome Blood Verified runs <code>blood check</code> daily in isolated CI against Blood <code>v${escapeHtml(version)}</code> (Linux x86_64). On <code>v${escapeHtml(version)}</code>, <strong>${tally.pass} of ${current.length}</strong> checked repositories pass (<strong>${passRate}%</strong>), ${tally.fail} fail with captured diagnostics, ${tally.skip} skip${infraNote}. Typecheck signal only — not a runtime or security audit.`
    : `Awesome Blood Verified runs <code>blood check</code> daily in isolated CI against Blood <code>v${escapeHtml(version)}</code> (Linux x86_64), filing exact compiler output when checks fail. Typecheck signal only — not a runtime or security audit.`;

  const values = {
    RELEASE_TAG: `v${escapeHtml(version)}`,
    DATASET_VERSION: jsonStringEscape(version),
    DATASET_PUBLISHED: jsonStringEscape(release.published_at || compat.updated_at || '2026-12-23T00:00:00Z'),
    DATASET_MODIFIED: jsonStringEscape(compat.updated_at || release.published_at || '2026-12-23T00:00:00Z'),
    ARTICLE_MODIFIED: escapeHtml(compat.updated_at || release.published_at || '2026-12-23T00:00:00Z'),
    ANSWER_SUMMARY: answerSummary,
    STAT_TOTAL: String(current.length),
    STAT_PASS: String(tally.pass),
    STAT_FAIL: String(tally.fail),
    STAT_SKIP: String(tally.skip),
    STAT_SKIP_SUB: `no manifest ${tally.skip} · infra ${tally['infra-error']}`,
    STAT_UPDATED: updated,
    PASS_PCT: passRate,
    FAIL_PCT: failPct.toFixed(1),
    SKIP_PCT: skipPct.toFixed(1),
    INFRA_PCT: infraPct.toFixed(1),
    PASS_FAIL_PCT: (passPct + failPct).toFixed(1),
    PASS_FAIL_SKIP_PCT: (passPct + failPct + skipPct).toFixed(1),
    ANNOTATION_STATUS: results[0] ? escapeHtml(results[0].status) : '',
    RELEASE_LINE: releaseParts.join(' · ') || 'Loading the latest Blood release…',
    RESULT_COUNT: results.length > 0
      ? stale > 0
        ? `${results.length} verdicts tracked · ${current.length} on Blood ${version}`
        : `${results.length} verdict${results.length === 1 ? '' : 's'} on Blood ${version}`
      : '',
    EMPTY_HIDDEN: results.length > 0 ? ' hidden' : '',
    RESULT_CARDS: results.map((result, index) => card(result, byRepo.get(result.repo.toLowerCase()), index, index === 0, version)).join('\n'),
    PENDING_HIDDEN: pending.length > 0 ? '' : ' hidden',
    PENDING_COUNT: `(${pending.length})`,
    PENDING_CHIPS: pending.map((project, position) => pendingRow(project, position, results.length)).join('\n'),
    ANNOTATION: annotation(results[0], results[0] ? byRepo.get(results[0].repo.toLowerCase()) : null, 0, version),
  };
  // Single pass: values are never rescanned, so data containing {{TOKEN}} stays literal.
  return html.replace(/\{\{([A-Z_]+)\}\}/g, (match, token) => {
    if (!Object.hasOwn(values, token)) throw new Error(`index.html has unknown placeholder ${match}`);
    return values[token];
  });
}
