/* Awesome Blood · Verified: data-driven static report. All project text is inserted with textContent. */
(() => {
  'use strict';

  const SITE = 'https://awesome-blood.pages.dev';
  const STATUS_ORDER = { pass: 0, fail: 1, skip: 2, 'infra-error': 3 };
  const STATUS_TEXT = { pass: 'pass', fail: 'fail', skip: 'skip', 'infra-error': 'infra-error' };
  const PILL_CLASS = { pass: 'pill--pass', fail: 'pill--fail', skip: 'pill--skip', 'infra-error': 'pill--infra' };

  const state = {
    compat: { results: {}, updated_at: null, blood_version: null },
    projects: [],
    release: null,
    filter: 'all',
    category: 'all',
    query: '',
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const SAFE_REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
  const safeHref = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
      return null;
    }
  };

  const shortDate = (value) => (typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : 'pending');

  function formatWhen(value) {
    if (typeof value !== 'string') return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return shortDate(value);
    const days = Math.floor((Date.now() - date.getTime()) / 86400000);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days}d ago`;
    return shortDate(value);
  }

  function projectIndex() {
    const map = new Map();
    for (const project of state.projects) {
      if (project && typeof project.repo === 'string') map.set(project.repo.toLowerCase(), project);
    }
    return map;
  }

  function sortedResults() {
    return Object.values(state.compat.results || {})
      .filter((result) => result && typeof result.repo === 'string' && SAFE_REPO.test(result.repo))
      .sort((a, b) => {
        const delta = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
        if (delta !== 0) return delta;
        return a.repo.toLowerCase().localeCompare(b.repo.toLowerCase());
      });
  }

  function badgeMarkdown(repo, version) {
    const [owner, name] = repo.split('/');
    const svg = `${SITE}/badges/${encodeURIComponent(owner)}/${encodeURIComponent(name)}.svg`;
    return `[![Verified on Blood ${version}](${svg})](${SITE}/#${repo})`;
  }

  function setSnippet(repo, version) {
    const code = $('badge-snippet');
    if (!code) return;
    code.textContent = repo ? badgeMarkdown(repo, version) : `[![Verified on Blood](${SITE}/badges/OWNER/REPO.svg)](${SITE}/#OWNER/REPO)`;
  }

  async function copyText(text, button, restoreLabel) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
    }
    button.textContent = ok ? 'Copied ✓' : 'Press Ctrl+C';
    const status = $('copy-status');
    if (status) {
      status.textContent = '';
      window.setTimeout(() => {
        status.textContent = ok ? 'Badge markdown copied.' : 'Copy failed. Select the text and press Ctrl+C.';
      }, 30);
    }
    window.setTimeout(() => {
      button.textContent = restoreLabel;
    }, 1600);
  }

  function setActiveFilter(button) {
    document.querySelectorAll('.filter').forEach((node) => {
      const active = node === button;
      node.classList.toggle('is-active', active);
      node.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function currentRelease() {
    const results = sortedResults();
    const version = state.compat.blood_version || state.release?.version || '';
    const current = results.filter((result) => result.blood_version === version);
    return { results, current, stale: results.length - current.length, version };
  }

  function renderStats() {
    const { current, stale, version } = currentRelease();
    const counts = { total: current.length, pass: 0, fail: 0, skip: 0, 'infra-error': 0 };
    for (const result of current) if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
    $('stat-total').textContent = String(counts.total);
    $('stat-pass').textContent = String(counts.pass);
    $('stat-fail').textContent = String(counts.fail);
    $('stat-skip').textContent = String(counts.skip);
    $('stat-skip-sub').textContent = `no manifest ${counts.skip} · infra ${counts['infra-error']}`;
    const curated = state.projects.length;
    if (stale > 0) {
      $('stat-updated').textContent = curated ? `of ${curated} curated · ${stale} awaiting re-check` : `+${stale} older verdict${stale === 1 ? '' : 's'} awaiting re-check`;
    } else if (curated) {
      $('stat-updated').textContent = `of ${curated} curated projects`;
    } else {
      $('stat-updated').textContent = state.compat.updated_at ? `last checked ${formatWhen(state.compat.updated_at)}` : 'awaiting first run';
    }

    $('release-tag').textContent = `v${version || 'latest'}`;
    const parts = [];
    if (state.release) parts.push(`Target release Blood ${state.release.tag} · published ${shortDate(state.release.published_at)}`);
    if (state.compat.updated_at) parts.push(`matrix updated ${shortDate(state.compat.updated_at)}`);
    $('release-line').textContent = parts.join(' · ') || 'Loading the latest Blood release…';
  }

  function renderFilters() {
    const select = $('category');
    const current = state.category;
    const categories = [...new Set(state.projects.map((project) => project.category).filter(Boolean))];
    const results = sortedResults();
    for (const status of ['pass', 'fail', 'skip', 'infra-error']) {
      const has = results.some((result) => result.status === status);
      const button = document.querySelector(`.filter[data-filter="${status}"]`);
      if (button) button.hidden = !has;
    }
    if (state.filter !== 'all' && !results.some((result) => result.status === state.filter)) {
      state.filter = 'all';
      setActiveFilter(document.querySelector('.filter[data-filter="all"]'));
    }
    select.replaceChildren(new Option('All categories', 'all'));
    for (const category of categories) select.add(new Option(category, category));
    select.value = categories.includes(current) ? current : 'all';
    state.category = select.value;
  }

  function visibleResults() {
    const byRepo = projectIndex();
    const query = state.query.trim().toLowerCase();
    return sortedResults().filter((result) => {
      if (state.filter !== 'all' && result.status !== state.filter) return false;
      const project = byRepo.get(result.repo.toLowerCase());
      if (state.category !== 'all' && project?.category !== state.category) return false;
      if (!query) return true;
      const haystack = [result.repo, project?.name, project?.description, project?.category, result.subdir, result.summary]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  function buildResultCard(result, byRepo, version) {
    const project = byRepo.get(result.repo.toLowerCase());
    const label = project?.name || result.repo.split('/')[1];
    const card = el('article', 'result');
    card.dataset.status = result.status;
    card.id = result.repo;

    const top = el('div', 'result__top');
    const title = el('h3', 'result__title');
    const link = el('a', '', label);
    link.href = `https://github.com/${result.repo}`;
    link.rel = 'noopener';
    link.target = '_blank';
    title.appendChild(link);
    title.appendChild(el('span', 'result__repo', result.repo));
    top.appendChild(title);
    top.appendChild(el('span', `pill ${PILL_CLASS[result.status] || 'pill--skip'}`, STATUS_TEXT[result.status] || result.status));

    const desc = el('p', 'result__desc', project?.description || 'Community Blood project discovered from its package.blood manifest.');
    card.append(top, desc);

    const meta = el('div', 'result__meta');
    if (project?.category) meta.appendChild(el('span', 'cat', project.category));
    meta.appendChild(el('span', '', `blood ${result.blood_version}`));
    if (result.subdir) meta.appendChild(el('span', '', `subdir /${result.subdir}`));
    meta.appendChild(el('span', '', `checked ${formatWhen(result.checked_at)}`));
    if (result.run_url) {
      const run = el('a', '', 'workflow run ↗');
      run.href = safeHref(result.run_url) || '#';
      run.rel = 'noopener';
      run.target = '_blank';
      meta.appendChild(run);
    } else if (/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(result.repo)) {
      const tree = el('a', '', 'repo ↗');
      tree.href = `https://github.com/${result.repo}`;
      tree.rel = 'noopener';
      tree.target = '_blank';
      meta.appendChild(tree);
    }

    const actions = el('div', 'result__actions');
    const badgeBtn = el('button', 'icon-btn', 'Copy badge');
    badgeBtn.type = 'button';
    badgeBtn.setAttribute('aria-label', `Copy badge for ${result.repo}`);
    badgeBtn.addEventListener('click', () => {
      setSnippet(result.repo, version);
      copyText(badgeMarkdown(result.repo, version), badgeBtn, 'Copy badge');
    });
    actions.appendChild(badgeBtn);
    meta.appendChild(actions);
    card.appendChild(meta);

    if (result.status === 'fail' || result.status === 'infra-error') {
      if (result.status === 'infra-error') {
        const summary = String(result.summary || 'Runner problem').replace(/\.$/, '');
        card.appendChild(el('p', 'result__note', `${summary}. Previous verdict kept if one existed.`));
      }
      if (result.error_head) {
        const details = el('details', 'error-box');
        if (result.status === 'fail') details.open = true;
        const summary = el('summary', '', result.status === 'fail' ? 'Compiler output' : 'Runner output');
        const pre = el('pre', '', result.error_head);
        pre.tabIndex = 0;
        pre.setAttribute('aria-label', `Captured output for ${result.repo}`);
        details.append(summary, pre);
        card.appendChild(details);
      }
    }
    return card;
  }

  function renderResults() {
    const list = $('result-list');
    const empty = $('empty');
    const count = $('result-count');
    const toolbar = $('toolbar');
    const results = sortedResults();
    if (toolbar) toolbar.hidden = results.length === 0;
    if (results.length === 0) {
      list.replaceChildren();
      empty.hidden = false;
      count.textContent = '';
      return;
    }
    empty.hidden = true;
    const byRepo = projectIndex();
    const version = state.compat.blood_version || state.release?.version || '';
    const visible = visibleResults();
    const fragment = document.createDocumentFragment();
    if (visible.length === 0) {
      const none = el('div', 'empty');
      none.appendChild(el('p', 'empty__kicker', 'No matches'));
      none.appendChild(el('h3', '', 'Nothing matches those filters.'));
      none.appendChild(el('p', '', 'Clear the search or filters to see every verdict again.'));
      const reset = el('button', 'button button--ghost', 'Clear filters');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        state.filter = 'all';
        state.category = 'all';
        state.query = '';
        $('search').value = '';
        $('category').value = 'all';
        setActiveFilter(document.querySelector('.filter[data-filter="all"]'));
        renderResults();
        $('search').focus();
      });
      none.appendChild(reset);
      fragment.appendChild(none);
    }
    for (const result of visible) fragment.appendChild(buildResultCard(result, byRepo, version));
    list.replaceChildren(fragment);
    const checked = results.length;
    const { current, stale } = currentRelease();
    const scope = stale > 0 ? `${checked} verdicts tracked · ${current.length} on Blood ${version}` : `${checked} verdict${checked === 1 ? '' : 's'} on Blood ${version}`;
    count.textContent = visible.length === checked ? scope : `Showing ${visible.length} of ${checked} verdicts`;
  }

  function renderPending() {
    const wrap = $('pending-wrap');
    const list = $('pending-list');
    const done = new Set(Object.keys(state.compat.results || {}).map((key) => key.toLowerCase()));
    const pending = state.projects
      .filter((project) => project && typeof project.repo === 'string' && !done.has(project.repo.toLowerCase()))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    if (pending.length === 0) {
      wrap.hidden = true;
      list.replaceChildren();
      return;
    }
    wrap.hidden = false;
    $('pending-count').textContent = `(${pending.length})`;
    const fragment = document.createDocumentFragment();
    for (const project of pending) {
      if (!SAFE_REPO.test(project.repo)) continue;
      const li = el('li');
      const link = el('a');
      link.href = `https://github.com/${project.repo}`;
      link.rel = 'noopener';
      link.target = '_blank';
      link.appendChild(el('span', '', project.name || project.repo.split('/')[1]));
      link.appendChild(el('small', '', project.repo));
      li.appendChild(link);
      fragment.appendChild(li);
    }
    list.replaceChildren(fragment);
  }

  function focusFromHash() {
    let raw;
    try {
      raw = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    } catch {
      return;
    }
    if (!raw) return;
    const card = document.getElementById(raw);
    if (!card || !card.classList.contains('result')) return;
    // A deep link should always resolve, even if the current filter would hide the row.
    if (state.filter !== 'all' || state.category !== 'all' || state.query) {
      state.filter = 'all';
      state.category = 'all';
      state.query = '';
      $('search').value = '';
      $('category').value = 'all';
      setActiveFilter(document.querySelector('.filter[data-filter="all"]'));
      renderResults();
    }
    const target = document.getElementById(raw);
    if (!target) return;
    document.querySelectorAll('.result.is-focus').forEach((node) => node.classList.remove('is-focus'));
    target.classList.add('is-focus');
    const repo = raw;
    const version = state.compat.blood_version || state.release?.version || '';
    if (SAFE_REPO.test(repo)) setSnippet(repo, version);
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function wireEvents() {
    document.querySelectorAll('.filter').forEach((button) => {
      button.addEventListener('click', () => {
        state.filter = button.dataset.filter || 'all';
        setActiveFilter(button);
        renderResults();
      });
    });
    $('search').addEventListener('input', (event) => {
      state.query = event.target.value;
      renderResults();
    });
    $('category').addEventListener('change', (event) => {
      state.category = event.target.value;
      renderResults();
    });
    $('copy-badge').addEventListener('click', (event) => {
      const button = event.currentTarget;
      copyText($('badge-snippet').textContent, button, 'Copy');
    });
    window.addEventListener('hashchange', focusFromHash);
  }

  async function loadJson(path, fallback) {
    try {
      const response = await fetch(path, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${response.status} for ${path}`);
      return await response.json();
    } catch (error) {
      console.warn(`awesome-blood: ${error.message}`);
      return fallback;
    }
  }

  async function main() {
    wireEvents();
    const [compat, projectsData, release] = await Promise.all([
      loadJson('data/compat.json', { results: {} }),
      loadJson('data/projects.json', { projects: [] }),
      loadJson('data/blood-release.json', null),
    ]);
    state.compat = compat && typeof compat.results === 'object' && compat.results ? compat : { results: {}, updated_at: null, blood_version: null };
    state.projects = Array.isArray(projectsData?.projects) ? projectsData.projects : [];
    state.release = release;
    renderStats();
    renderFilters();
    renderResults();
    renderPending();
    focusFromHash();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();
