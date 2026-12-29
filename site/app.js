/* Awesome Blood · Verified: data-driven static report. All project text is inserted with textContent. */
(() => {
  'use strict';

  const SITE = 'https://awesome-blood.pages.dev';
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

  const state = {
    compat: { results: {}, updated_at: null, blood_version: null },
    projects: [],
    release: null,
    filter: 'all',
    category: 'all',
    query: '',
    selected: null,
    dataLoaded: false,
  };

  let copyTimer = 0;
  let annotationFor = null;
  let annotationEmpty = null;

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
  const accession = (index) => String(index + 1).padStart(3, '0');
  // Captured compiler output is untrusted: drop bidi/format controls before display.
  const stripBidi = (value) => String(value).replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');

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

  function currentVersion() {
    return state.compat.blood_version || state.release?.version || '';
  }

  function badgeMarkdown(repo, version, status = 'pass') {
    const [owner, name] = repo.split('/');
    const svg = `${SITE}/badges/${encodeURIComponent(owner)}/${encodeURIComponent(name)}.svg`;
    const alt = status === 'pass' ? `Verified on Blood ${version}` : `Blood ${version}: ${status}`;
    return `[![${alt}](${svg})](${SITE}/projects/${encodeURIComponent(owner)}/${encodeURIComponent(name)})`;
  }

  function setSnippet(repo, version, status = 'pass') {
    const code = $('badge-snippet');
    if (!code) return;
    code.textContent = repo ? badgeMarkdown(repo, version, status) : `[![Verified on Blood](${SITE}/badges/OWNER/REPO.svg)](${SITE}/projects/OWNER/REPO)`;
  }

  function flashCopy(button) {
    button.classList.remove('is-flash');
    void button.offsetWidth;
    button.classList.add('is-flash');
  }

  const isIOS = () =>
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // iOS only honors execCommand('copy') inside the tap itself, before any await.
  function legacyCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.width = '1px';
    area.style.height = '1px';
    area.style.padding = '0';
    area.style.border = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    let ok = false;
    try {
      area.focus({ preventScroll: true });
      area.select();
      area.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function copyText(text, button, restoreLabel) {
    const clipboard = navigator.clipboard && window.isSecureContext ? navigator.clipboard : null;
    // Run the legacy path synchronously when it is the one iOS will accept.
    const needsSync = isIOS() || !clipboard;
    let ok = needsSync ? legacyCopy(text) : false;
    const failLabel = isIOS() ? 'Copy failed' : 'Press Ctrl+C';

    const finish = (copied) => {
      window.clearTimeout(copyTimer);
      button.textContent = copied ? 'Copied ✓' : failLabel;
      flashCopy(button);
      const status = $('copy-status');
      if (status) {
        status.textContent = '';
        window.setTimeout(() => {
          status.textContent = copied ? 'Badge markdown copied.' : `Copy failed. Select the text and ${isIOS() ? 'tap Copy' : 'press Ctrl+C'}.`;
        }, 30);
      }
      copyTimer = window.setTimeout(() => {
        button.textContent = restoreLabel;
      }, 1600);
    };

    button.focus({ preventScroll: true });
    if (ok) {
      finish(true);
      return;
    }
    if (clipboard) {
      clipboard.writeText(text).then(
        () => finish(true),
        () => finish(false),
      );
      return;
    }
    finish(false);
  }

  function setActiveFilter(button) {
    document.querySelectorAll('.filter').forEach((node) => {
      const active = node === button;
      node.classList.toggle('is-active', active);
      node.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setToolbarDisabled(disabled) {
    const toolbar = $('toolbar');
    if (!toolbar) return;
    for (const node of toolbar.querySelectorAll('input, button, select')) node.disabled = disabled;
  }

  function currentRelease() {
    const results = sortedResults();
    const version = currentVersion();
    const current = results.filter((result) => result.blood_version === version);
    return { results, current, stale: results.length - current.length, version };
  }

  function renderStats() {
    const { current, stale, version } = currentRelease();
    const counts = { total: current.length, pass: 0, fail: 0, skip: 0, 'infra-error': 0 };
    for (const result of current) if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
    const set = (id, value) => {
      const node = $(id);
      if (node) node.textContent = value;
    };
    set('stat-total', String(counts.total));
    set('stat-pass', String(counts.pass));
    set('stat-fail', String(counts.fail));
    set('stat-skip', String(counts.skip));
    set('stat-skip-sub', `no manifest ${counts.skip} · infra ${counts['infra-error']}`);
    for (const [key, value] of Object.entries(counts)) {
      document.querySelectorAll(`[data-stat="${key}"]`).forEach((node) => {
        node.textContent = String(value);
      });
    }
    const pct = (count) => (counts.total > 0 ? (count / counts.total) * 100 : 0);
    const passPct = pct(counts.pass);
    const failPct = pct(counts.fail);
    const skipPct = pct(counts.skip);
    const infraPct = pct(counts['infra-error']);
    set('pass-rate', passPct.toFixed(1));
    const segments = [
      ['pass', passPct, 0],
      ['fail', failPct, passPct],
      ['skip', skipPct, passPct + failPct],
      ['infra', infraPct, passPct + failPct + skipPct],
    ];
    for (const [key, share, offset] of segments) {
      const node = document.querySelector(`.pulse__seg--${key}`);
      if (!node) continue;
      node.style.setProperty('--seg', share.toFixed(1));
      node.style.setProperty('--offset', offset.toFixed(1));
    }
    const curated = state.projects.length;
    if (stale > 0) {
      set('stat-updated', `${stale} older verdict${stale === 1 ? '' : 's'} awaiting re-check`);
    } else if (curated) {
      set('stat-updated', `of ${curated} curated projects`);
    } else {
      set('stat-updated', state.compat.updated_at ? `last checked ${shortDate(state.compat.updated_at)}` : 'awaiting first run');
    }

    const tagText = `v${version || 'latest'}`;
    set('release-tag', tagText);
    document.querySelectorAll('[data-release-tag]').forEach((node) => {
      node.textContent = tagText;
    });
    const parts = [];
    if (state.release) parts.push(`Target release Blood ${state.release.tag || tagText} · published ${shortDate(state.release.published_at)}`);
    if (state.compat.updated_at) parts.push(`matrix updated ${shortDate(state.compat.updated_at)}`);
    set('release-line', parts.join(' · ') || 'Loading the latest Blood release…');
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

  function buildResultRow(result, byRepo, index, selected) {
    const project = byRepo.get(result.repo.toLowerCase());
    const label = project?.name || result.repo.split('/')[1];
    const entry = el('li', 'result');
    entry.id = result.repo;
    entry.dataset.status = result.status;
    entry.dataset.selected = selected ? 'true' : 'false';
    if (result.blood_version !== currentVersion()) entry.dataset.stale = 'true';

    // The row itself is one control: everything interactive lives in the margin note.
    const button = el('button', 'result__select');
    button.type = 'button';
    button.setAttribute('aria-controls', 'annotation');
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    button.setAttribute('aria-label', `Accession ${accession(index)}, ${label}, ${result.repo}, verdict ${STATUS_TEXT[result.status] || result.status}`);
    button.appendChild(el('span', 'result__no', accession(index)));
    button.appendChild(el('span', 'result__name', label));
    button.appendChild(el('span', 'result__repo', result.repo));
    button.appendChild(el('span', `stamp ${STAMP_CLASS[result.status] || 'stamp--skip'}`, STATUS_TEXT[result.status] || result.status));
    button.addEventListener('click', () => selectResult(result.repo, { animate: true, updateHash: true }));
    entry.appendChild(button);

    entry.appendChild(el('p', 'result__desc', project?.description || 'Community Blood project discovered from its package.blood manifest.'));

    const meta = el('div', 'result__meta');
    if (project?.category) meta.appendChild(el('span', 'cat', project.category));
    meta.appendChild(el('span', '', `blood ${result.blood_version}`));
    if (result.subdir) meta.appendChild(el('span', '', `subdir /${result.subdir}`));
    meta.appendChild(el('span', '', `checked ${shortDate(result.checked_at)}`));
    if (result.blood_version !== currentVersion()) meta.appendChild(el('span', 'result__stale', `stale · Blood ${result.blood_version}`));
    if (typeof result.run_url === 'string' && safeHref(result.run_url)) {
      const run = el('a', '', 'workflow run ↗');
      run.href = safeHref(result.run_url);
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
    entry.appendChild(meta);

    if (result.status === 'infra-error') {
      const summary = String(result.summary || 'Runner problem').replace(/\.$/, '');
      entry.appendChild(el('p', 'result__note', `${summary}. Previous verdict kept if one existed.`));
    }
    if ((result.status === 'fail' || result.status === 'infra-error') && result.error_head) {
      const details = el('details', 'error-box');
      const summary = el('summary', '', result.status === 'fail' ? 'Compiler output' : 'Runner output');
      const pre = el('pre', '', stripBidi(result.error_head));
      pre.tabIndex = 0;
      pre.setAttribute('role', 'region');
      pre.setAttribute('aria-label', `Captured output for ${result.repo}`);
      details.append(summary, pre);
      entry.appendChild(details);
    }
    return entry;
  }

  function annotationField(dl, term, value) {
    const field = el('div', 'annotation__field');
    field.appendChild(el('dt', '', term));
    const dd = el('dd');
    if (value instanceof Node) dd.appendChild(value);
    else dd.textContent = value;
    field.appendChild(dd);
    dl.appendChild(field);
    return field;
  }

  function renderAnnotationEmpty(reason) {
    const panel = $('annotation');
    if (!panel) return;
    annotationFor = null;
    annotationEmpty = reason;
    delete panel.dataset.status;
    const inner = el('div', 'annotation__empty');
    const kicker = el('p', 'annotation__kicker');
    kicker.appendChild(el('span', '', 'Specimen note'));
    inner.appendChild(kicker);
    inner.appendChild(el('p', 'annotation__empty-text', reason === 'none'
      ? 'Nothing filed under that query. Clear the filters to reopen the register.'
      : 'The margin is blank: no verdict has been filed yet. Pending projects wait below.'));
    panel.replaceChildren(inner);
  }

  function renderAnnotation(result) {
    const panel = $('annotation');
    if (!panel) return;
    const project = projectIndex().get(result.repo.toLowerCase());
    const index = sortedResults().findIndex((item) => item.repo === result.repo);
    const version = currentVersion();
    annotationFor = result.repo;
    panel.dataset.status = result.status;

    const inner = el('div', 'annotation__inner');
    const kicker = el('p', 'annotation__kicker');
    kicker.appendChild(el('span', '', 'Specimen note'));
    kicker.appendChild(el('span', 'annotation__no', `No. ${accession(index)}`));
    inner.appendChild(kicker);

    const verdict = el('p', 'annotation__verdict', STAMP_TEXT[result.status] || result.status);
    verdict.dataset.status = result.status;
    inner.appendChild(verdict);
    inner.appendChild(el('p', 'annotation__gloss', GLOSS[result.status] || ''));

    inner.appendChild(el('h3', 'annotation__name', project?.name || result.repo.split('/')[1]));
    inner.appendChild(el('p', 'annotation__repo', result.repo));

    const dl = el('dl', 'annotation__fields');
    annotationField(dl, 'Category', project?.category || 'uncategorised');
    annotationField(dl, 'Subdir', result.subdir ? `/${result.subdir}` : '-');
    annotationField(dl, 'Checked', shortDate(result.checked_at));
    annotationField(dl, 'Blood', result.blood_version || '-');
    if (result.exit_code !== null && result.exit_code !== undefined) {
      annotationField(dl, 'Exit', String(result.exit_code));
    }
    if (typeof result.head_sha === 'string' && /^[0-9a-f]{7,40}$/i.test(result.head_sha)) {
      const commitLink = el('a', '', result.head_sha.slice(0, 7));
      commitLink.href = `https://github.com/${result.repo}/commit/${result.head_sha}`;
      commitLink.rel = 'noopener';
      commitLink.target = '_blank';
      annotationField(dl, 'Commit', commitLink);
    }
    const evidence = el('a');
    const run = typeof result.run_url === 'string' ? safeHref(result.run_url) : null;
    evidence.rel = 'noopener';
    evidence.target = '_blank';
    if (run) {
      evidence.href = run;
      evidence.textContent = 'workflow run ↗';
    } else {
      evidence.href = `https://github.com/${result.repo}`;
      evidence.textContent = 'repository ↗';
    }
    annotationField(dl, 'Evidence', evidence).classList.add('annotation__field--wide');
    inner.appendChild(dl);

    inner.appendChild(el('p', 'annotation__desc', project?.description || 'Community Blood project discovered from its package.blood manifest.'));

    if (version && result.blood_version && result.blood_version !== version) {
      inner.appendChild(el('p', 'annotation__stale', `Stale note: filed under Blood ${result.blood_version}; the register now targets ${version}.`));
    }
    if (result.status === 'infra-error') {
      const summary = String(result.summary || 'Runner problem').replace(/\.$/, '');
      inner.appendChild(el('p', 'annotation__note', `${summary}. Previous verdict kept if one existed.`));
    }

    const badgeVersion = result.blood_version || version;
    const badge = el('div', 'annotation__badge');
    badge.appendChild(el('span', 'annotation__badge-label', 'Badge'));
    const [badgeOwner, badgeName] = result.repo.split('/');
    const badgeImg = document.createElement('img');
    badgeImg.className = 'annotation__badge-preview';
    badgeImg.src = `badges/${encodeURIComponent(badgeOwner)}/${encodeURIComponent(badgeName)}.svg`;
    badgeImg.alt = `${result.repo} ${result.status} on Blood ${badgeVersion}`;
    badgeImg.loading = 'lazy';
    badge.appendChild(badgeImg);
    const copy = el('button', 'icon-btn js-only', 'Copy badge');
    copy.type = 'button';
    copy.setAttribute('aria-label', `Copy badge for ${result.repo}`);
    copy.addEventListener('click', () => {
      setSnippet(result.repo, badgeVersion, result.status);
      copyText(badgeMarkdown(result.repo, badgeVersion, result.status), copy, 'Copy badge');
    });
    badge.appendChild(copy);
    inner.appendChild(badge);

    const actions = el('p', 'annotation__actions');
    const detailLink = el('a', '', 'Full details ↗');
    detailLink.href = `projects/${encodeURIComponent(badgeOwner)}/${encodeURIComponent(badgeName)}`;
    actions.appendChild(detailLink);
    actions.appendChild(document.createTextNode(' · '));
    const issueParams = new URLSearchParams({
      template: 'dispute-or-recheck.yml',
      title: `Re-check or dispute: ${result.repo}`,
      repo: result.repo,
      ...(run ? { run_url: run } : {}),
    });
    const reportLink = el('a', '', 'Report wrong result ↗');
    reportLink.href = `https://github.com/AkashPriyadarshii/awesome-blood/issues/new?${issueParams.toString()}`;
    reportLink.rel = 'noopener';
    reportLink.target = '_blank';
    actions.appendChild(reportLink);
    inner.appendChild(actions);

    panel.replaceChildren(inner);
  }

  function syncAnnotation({ animate = false, reason = 'empty' } = {}) {
    const panel = $('annotation');
    const result = sortedResults().find((item) => item.repo === state.selected);
    if (!result) {
      if (annotationEmpty !== reason || !panel?.querySelector('.annotation__empty')) renderAnnotationEmpty(reason);
      return;
    }
    annotationEmpty = null;
    if (!animate && annotationFor === result.repo) return;
    renderAnnotation(result);
    if (animate && panel) {
      panel.classList.remove('is-in');
      void panel.offsetWidth;
      panel.classList.add('is-in');
    }
  }

  function selectResult(repo, { animate = false, updateHash = false } = {}) {
    state.selected = repo;
    document.querySelectorAll('.result').forEach((entry) => {
      const active = entry.id === repo;
      entry.dataset.selected = active ? 'true' : 'false';
      const button = entry.querySelector('.result__select');
      if (button) button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    syncAnnotation({ animate });
    const selected = sortedResults().find((item) => item.repo === repo);
    if (selected) setSnippet(selected.repo, selected.blood_version || currentVersion(), selected.status);
    if (updateHash) {
      try {
        window.history.replaceState(null, '', `#${repo}`);
      } catch {
        window.location.hash = repo;
      }
    }
  }

  function renderResults() {
    // Never trade the pre-rendered register for an empty one before data arrives.
    if (!state.dataLoaded) return;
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
      state.selected = null;
      syncAnnotation({ reason: 'empty' });
      renderPending();
      return;
    }
    empty.hidden = true;
    const byRepo = projectIndex();
    const visible = visibleResults();
    if (visible.length === 0) {
      const none = el('li', 'empty');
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
      list.replaceChildren(none);
      count.textContent = `Showing 0 of ${results.length} verdicts`;
      state.selected = null;
      syncAnnotation({ reason: 'none' });
      renderPending();
      return;
    }
    if (!state.selected || !visible.some((item) => item.repo === state.selected)) state.selected = visible[0].repo;
    const fragment = document.createDocumentFragment();
    for (const result of visible) {
      const index = results.indexOf(result);
      fragment.appendChild(buildResultRow(result, byRepo, index, result.repo === state.selected));
    }
    list.replaceChildren(fragment);
    const checked = results.length;
    const { current, stale } = currentRelease();
    const version = currentVersion();
    const scope = stale > 0 ? `${checked} verdicts tracked · ${current.length} on Blood ${version}` : `${checked} verdict${checked === 1 ? '' : 's'} on Blood ${version}`;
    count.textContent = visible.length === checked ? scope : `Showing ${visible.length} of ${checked} verdicts`;
    syncAnnotation();
    renderPending();
  }

  function renderPending() {
    const wrap = $('pending-wrap');
    const list = $('pending-list');
    const done = new Set(Object.keys(state.compat.results || {}).map((key) => key.toLowerCase()));
    const q = state.query.trim().toLowerCase();
    const pending = state.projects
      .filter((project) => project && typeof project.repo === 'string' && SAFE_REPO.test(project.repo) && !done.has(project.repo.toLowerCase()))
      .filter((project) => {
        if (state.filter !== 'all') return false;
        if (state.category !== 'all' && project.category !== state.category) return false;
        if (q) {
          const hay = `${project.name || ''} ${project.repo} ${project.description || ''} ${project.category || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    if (pending.length === 0) {
      wrap.hidden = true;
      list.replaceChildren();
      return;
    }
    wrap.hidden = false;
    $('pending-count').textContent = `(${pending.length})`;
    const offset = sortedResults().length;
    const fragment = document.createDocumentFragment();
    pending.forEach((project, position) => {
      const li = el('li');
      const link = el('a', 'pending-row');
      link.href = `https://github.com/${project.repo}`;
      link.rel = 'noopener';
      link.target = '_blank';
      link.appendChild(el('span', 'result__no', accession(offset + position)));
      link.appendChild(el('span', 'pending-row__name', project.name || project.repo.split('/')[1]));
      link.appendChild(el('small', 'pending-row__repo', project.repo));
      link.appendChild(el('span', 'stamp stamp--pending', 'pending'));
      li.appendChild(link);
      fragment.appendChild(li);
    });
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
    if (!state.dataLoaded) {
      // Degraded page: keep the pre-rendered register untouched, only mark the row.
      target.classList.add('is-focus');
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }
    document.querySelectorAll('.result.is-focus').forEach((node) => node.classList.remove('is-focus'));
    target.classList.add('is-focus');
    selectResult(raw, { animate: true });
    const button = target.querySelector('.result__select');
    if (button) button.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function wireEvents() {
    document.querySelectorAll('.filter').forEach((button) => {
      button.addEventListener('click', () => {
        if (!state.dataLoaded) return;
        state.filter = button.dataset.filter || 'all';
        setActiveFilter(button);
        renderResults();
      });
    });
    const search = $('search');
    search.addEventListener('input', (event) => {
      if (!state.dataLoaded) return;
      state.query = event.target.value;
      renderResults();
    });
    // On phones the margin note steps aside while the keyboard is open.
    search.addEventListener('focus', () => document.body.classList.add('is-searching'));
    search.addEventListener('blur', () => document.body.classList.remove('is-searching'));
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        if (!state.dataLoaded || search.disabled) return;
        event.preventDefault();
        search.focus();
      } else if (event.key === 'Escape' && document.activeElement === search) {
        search.blur();
      }
    });
    $('category').addEventListener('change', (event) => {
      if (!state.dataLoaded) return;
      state.category = event.target.value;
      renderResults();
    });
    $('copy-badge').addEventListener('click', (event) => {
      const button = event.currentTarget;
      copyText($('badge-snippet').textContent, button, 'Copy Markdown');
    });
    window.addEventListener('hashchange', focusFromHash);
    window.addEventListener('resize', measureTopbar, { passive: true });
  }

  function measureTopbar() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const height = Math.round(topbar.getBoundingClientRect().height);
    if (height > 0) document.documentElement.style.setProperty('--topbar-h', `${height}px`);
  }

  async function loadJson(path, fallback) {
    try {
      const response = await fetch(path, {
        cache: 'no-cache',
        signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(8000) : undefined,
      });
      if (!response.ok) throw new Error(`${response.status} for ${path}`);
      return { ok: true, data: await response.json() };
    } catch (error) {
      console.warn(`awesome-blood: ${error.message}`);
      return { ok: false, data: fallback };
    }
  }

  function showLoadError() {
    const section = $('results');
    if (!section) return;
    if (!document.querySelector('.load-error')) {
      const banner = el('p', 'load-error');
      banner.setAttribute('role', 'status');
      banner.textContent = 'Live data did not load. Showing the pre-rendered register; search and filters are unavailable until the page is reloaded.';
      const head = section.querySelector('.section-head');
      if (head) head.insertAdjacentElement('afterend', banner);
      else section.prepend(banner);
    }
    for (const node of section.querySelectorAll('#toolbar input, #toolbar button, #toolbar select')) node.disabled = true;
  }

  async function main() {
    measureTopbar();
    if (document.fonts?.ready) document.fonts.ready.then(measureTopbar);
    wireEvents();
    // The pre-rendered rows already played their entrance; JS re-renders must not replay it.
    $('result-list').classList.add('is-settled');
    // Controls stay disabled until live data is in: an early tap must not wipe the register.
    setToolbarDisabled(true);
    const [compatLoad, projectsLoad, releaseLoad] = await Promise.all([
      loadJson('data/compat.json', { results: {} }),
      loadJson('data/projects.json', { projects: [] }),
      loadJson('data/blood-release.json', null),
    ]);
    if (!compatLoad.ok || !projectsLoad.ok) {
      // Never trade a correct static register for an empty one.
      showLoadError();
      return;
    }
    const compat = compatLoad.data;
    state.compat = compat && typeof compat.results === 'object' && compat.results ? compat : { results: {}, updated_at: null, blood_version: null };
    state.projects = Array.isArray(projectsLoad.data?.projects) ? projectsLoad.data.projects : [];
    state.release = releaseLoad.ok ? releaseLoad.data : null;
    state.dataLoaded = true;
    renderStats();
    renderFilters();
    setToolbarDisabled(false);
    renderResults();
    renderPending();
    focusFromHash();
    registerWebMcpTools();
  }

  function registerWebMcpTools() {
    const tools = [
      {
        name: 'search_projects',
        title: 'Search Blood compatibility register',
        description: 'Filter checked Blood repositories by keyword, verdict status, or category.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Optional keyword to match repo, name, or description.' },
            status: { type: 'string', enum: ['pass', 'fail', 'skip', 'infra-error'], description: 'Optional verdict filter.' },
          },
        },
        annotations: { readOnlyHint: true },
        execute: async (input = {}) => {
          const q = String(input.query || '').trim().toLowerCase();
          const st = String(input.status || '').trim();
          const byRepo = projectIndex();
          const matches = sortedResults()
            .filter((r) => (!st || r.status === st))
            .filter((r) => {
              if (!q) return true;
              const p = byRepo.get(r.repo.toLowerCase());
              return `${r.repo} ${p?.name || ''} ${p?.description || ''} ${p?.category || ''}`.toLowerCase().includes(q);
            })
            .slice(0, 25)
            .map((r) => ({ repo: r.repo, status: r.status, blood_version: r.blood_version, checked_at: r.checked_at, subdir: r.subdir || '' }));
          return { count: matches.length, target_version: currentVersion(), results: matches };
        },
      },
      {
        name: 'get_project_verdict',
        title: 'Get Blood verdict for a repository',
        description: 'Return the stamped blood check verdict, commit SHA, summary, and run URL for one owner/repo.',
        inputSchema: {
          type: 'object',
          properties: { repo: { type: 'string', description: 'GitHub coordinate in owner/repo format.' } },
          required: ['repo'],
        },
        annotations: { readOnlyHint: true },
        execute: async (input = {}) => {
          const key = String(input.repo || '').trim().toLowerCase();
          const result = state.compat.results?.[key];
          if (!result) return { found: false, repo: input.repo || '' };
          return { found: true, target_version: currentVersion(), result };
        },
      },
    ];
    try {
      if (typeof window.toolManager?.registerTool === 'function') {
        for (const t of tools) {
          Promise.resolve(
            window.toolManager.registerTool({
              name: t.name,
              naturalLanguageProperties: {
                title: t.title,
                description: t.description,
                inputSchema: t.inputSchema,
                annotations: t.annotations,
              },
              execute: t.execute,
            }),
          ).catch(() => {});
        }
      } else if (typeof document.modelContext?.registerTool === 'function') {
        for (const t of tools) {
          Promise.resolve(document.modelContext.registerTool(t)).catch(() => {});
        }
      }
    } catch {
      // Progressive enhancement only; ignore unsupported WebMCP runtimes.
    }
  }

  function boot() {
    main().catch((error) => {
      console.warn(`awesome-blood: ${error.message}`);
      showLoadError();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
