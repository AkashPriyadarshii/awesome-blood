#!/usr/bin/env node
// Keep a single GitHub issue in sync with discovered projects that are not curated yet.
// Runs in discover.yml with issues:write. Never touches repository code.
import { fromRoot, isSafeRepo, isoNow, readJson } from './lib/common.mjs';
import { githubRequest, parseNextLink } from './lib/github.mjs';
import { rankManifestPaths } from './lib/probe-core.mjs';

const MARKER = '<!-- blood-discovery -->';
const TITLE = 'New Blood projects found by nightly discovery';
const MAX_ISSUE_PAGES = 10;

function config() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !process.env.GITHUB_TOKEN) {
    console.log('report-discoveries: GITHUB_REPOSITORY or GITHUB_TOKEN missing; skipping issue sync');
    process.exit(0);
  }
  return { repo };
}

const cell = (value, max = 140) =>
  String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '/')
    .replace(/[<>\[\]]/g, '')
    .slice(0, max)
    .trim();

function buildBody(candidates) {
  const lines = [
    MARKER,
    `_Updated ${isoNow().slice(0, 10)} by \`.github/workflows/discover.yml\`._`,
    '',
  ];
  if (candidates.length === 0) {
    lines.push('No uncurated projects with a `package.blood` manifest were discovered today.');
    return lines.join('\n');
  }
  lines.push(
    `${candidates.length} discovered project${candidates.length === 1 ? '' : 's'} with a \`package.blood\` manifest ${candidates.length === 1 ? 'is' : 'are'} not in the curated catalog.`,
    '',
    'The compatibility matrix already checks these automatically. To give one a permanent display name, category, and description, add a single entry to `data/projects.json` in a PR.',
    '',
    '| Repository | Stars | Description | Manifest |',
    '|---|---|---|---|',
  );
  for (const item of candidates) {
    if (!isSafeRepo(item.repo)) continue;
    const manifest = (rankManifestPaths(item.manifest_paths)[0] || 'package.blood').replace(/[`\r\n]/g, '');
    lines.push(
      `| [${cell(item.repo, 100)}](https://github.com/${item.repo}) | ${item.stars ?? 0} | ${cell(item.description)} | \`${manifest}\` |`,
    );
  }
  lines.push('', `Suggested category: pick \`Apps\`, \`Libraries\`, \`Tooling\`, or \`Examples\` from the repository's own README.`);
  return lines.join('\n').slice(0, 60000);
}

async function findMarkerIssue(repo) {
  let endpoint = `repos/${repo}/issues?state=all&per_page=100&sort=updated&direction=desc`;
  for (let page = 1; page <= MAX_ISSUE_PAGES && endpoint; page += 1) {
    const { data, link } = await githubRequest(endpoint);
    const items = Array.isArray(data) ? data : [];
    const hit = items.find((issue) => !issue.pull_request && typeof issue.body === 'string' && issue.body.includes(MARKER));
    if (hit) return hit;
    endpoint = items.length === 100 ? parseNextLink(link) : null;
  }
  return null;
}

async function main() {
  const ctx = config();
  const discovered = readJson(fromRoot('data', 'discovered.json'), { projects: [] });
  const curated = new Set((readJson(fromRoot('data', 'projects.json'), { projects: [] }).projects ?? []).map((p) => p.repo.toLowerCase()));
  const ignored = new Set((readJson(fromRoot('data', 'ignored.json'), { ignored: [] }).ignored ?? []).map((item) => item.repo.toLowerCase()));
  const candidates = (discovered.projects ?? [])
    .filter((item) => isSafeRepo(item.repo) && Array.isArray(item.manifest_paths) && item.manifest_paths.length > 0)
    .filter((item) => !curated.has(item.repo.toLowerCase()) && !ignored.has(item.repo.toLowerCase()))
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()))
    .slice(0, 20);

  const existing = await findMarkerIssue(ctx.repo);
  const body = buildBody(candidates);
  const open = candidates.length > 0;

  if (existing) {
    const changed = existing.title !== TITLE || existing.state !== (open ? 'open' : 'closed') || existing.body !== body;
    if (changed) {
      await githubRequest(`repos/${ctx.repo}/issues/${existing.number}`, {
        method: 'PATCH',
        body: { title: TITLE, body, state: open ? 'open' : 'closed' },
      });
      console.log(`report-discoveries: updated issue #${existing.number} (${candidates.length} candidates, ${open ? 'open' : 'closed'})`);
    } else {
      console.log(`report-discoveries: issue #${existing.number} is already current (${candidates.length} candidates)`);
    }
    return;
  }
  if (!open) {
    console.log('report-discoveries: no candidates and no existing issue; nothing to do');
    return;
  }
  const { data: created } = await githubRequest(`repos/${ctx.repo}/issues`, {
    method: 'POST',
    body: { title: TITLE, body },
  });
  console.log(`report-discoveries: opened issue #${created.number} (${candidates.length} candidates)`);
}

main().catch((error) => {
  console.error(`report-discoveries failed: ${error.message}`);
  process.exit(1);
});
