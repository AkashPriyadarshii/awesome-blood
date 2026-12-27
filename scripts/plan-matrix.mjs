#!/usr/bin/env node
// Choose the next batch of repos to compile-test and emit a GitHub Actions matrix.
import fs from 'node:fs';
import { MAX_MATRIX, fromRoot, isSafeRepo, readJson } from './lib/common.mjs';
import { safeRepoSlug } from './lib/probe-core.mjs';

function parseArgs(argv) {
  const args = { githubOutput: false, repos: process.env.SPIKE_REPOS || '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--github-output') args.githubOutput = true;
    else if (argv[i] === '--repos') args.repos = argv[++i] || '';
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  return args;
}

function parseRepos(value) {
  return [...new Set(String(value || '').split(/[\s,;]+/).map((repo) => repo.trim()).filter(Boolean))];
}

function shortestManifest(paths) {
  if (!Array.isArray(paths) || paths.length === 0) return '';
  return [...paths].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))[0];
}

function buildEntries({ spikeRepos, projects, discovered, compat, ignored, maxEntries, targetVersion = '' }) {
  const hints = new Map();
  for (const item of discovered.projects ?? []) {
    const hint = shortestManifest(item.manifest_paths);
    if (hint) hints.set(item.repo.toLowerCase(), hint);
  }
  const curated = new Map(projects.map((project) => [project.repo.toLowerCase(), project]));
  if (spikeRepos.length > 0) {
    const seenSlugs = new Set();
    return spikeRepos.slice(0, maxEntries).map((repo) => {
      if (!isSafeRepo(repo)) throw new Error(`invalid repo in spike list: ${repo}`);
      const project = curated.get(repo.toLowerCase());
      return { repo: project?.repo ?? repo, name: project?.name ?? repo.split('/')[1], slug: uniqueSlug(repo, seenSlugs), manifest_hint: hints.get(repo.toLowerCase()) ?? '' };
    });
  }

  const lastRealCheck = (key) => compat.results[key]?.checked_at ?? '';
  const isInfraError = (key) => compat.results[key]?.status === 'infra-error';
  const isStaleVersion = (key) => {
    if (!targetVersion) return false;
    const ver = compat.results[key]?.blood_version;
    return Boolean(ver && ver !== targetVersion);
  };

  const candidates = [];
  for (const project of projects) {
    const key = project.repo.toLowerCase();
    if (ignored.has(key)) continue;
    candidates.push({ repo: project.repo, name: project.name, curated: 1, stars: 0, hint: hints.get(key) ?? '', last: lastRealCheck(key), stale: isStaleVersion(key), infra: isInfraError(key) });
  }
  for (const item of discovered.projects ?? []) {
    const key = item.repo.toLowerCase();
    if (ignored.has(key) || curated.has(key)) continue;
    const hint = shortestManifest(item.manifest_paths);
    if (!hint) continue;
    candidates.push({ repo: item.repo, name: item.name || item.repo.split('/')[1], curated: 0, stars: item.stars ?? 0, hint, last: lastRealCheck(key), stale: isStaleVersion(key), infra: isInfraError(key) });
  }
  candidates.sort(
    (a, b) =>
      Number(Boolean(a.last)) - Number(Boolean(b.last)) ||
      Number(a.infra) - Number(b.infra) ||
      Number(b.stale) - Number(a.stale) ||
      a.last.localeCompare(b.last) ||
      b.curated - a.curated ||
      b.stars - a.stars ||
      a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()),
  );
  const seenSlugs = new Set();
  return candidates.slice(0, maxEntries).map((candidate) => ({
    repo: candidate.repo,
    name: candidate.name,
    slug: uniqueSlug(candidate.repo, seenSlugs),
    manifest_hint: candidate.hint,
  }));
}

function uniqueSlug(repo, seen) {
  let slug = safeRepoSlug(repo);
  let suffix = 2;
  while (seen.has(slug)) slug = `${safeRepoSlug(repo)}-${suffix++}`;
  seen.add(slug);
  return slug;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const release = readJson(fromRoot('data', 'blood-release.json'));
  const projectsData = readJson(fromRoot('data', 'projects.json'));
  const discovered = readJson(fromRoot('data', 'discovered.json'), { schema_version: 1, projects: [] });
  const compat = readJson(fromRoot('data', 'compat.json'), { schema_version: 1, results: {} });
  const ignoredData = readJson(fromRoot('data', 'ignored.json'), { schema_version: 1, ignored: [] });
  const ignored = new Set((ignoredData.ignored ?? []).map((item) => item.repo.toLowerCase()));
  const spikeRepos = parseRepos(args.repos);
  const envMax = Number(process.env.PLAN_MAX_MATRIX);
  const maxEntries = spikeRepos.length > 0 ? Math.min(spikeRepos.length, 20) : Number.isFinite(envMax) && envMax > 0 ? Math.min(envMax, 60) : MAX_MATRIX;
  const entries = buildEntries({
    spikeRepos,
    projects: projectsData.projects ?? [],
    discovered,
    compat: compat.results ? compat : { results: {} },
    ignored,
    maxEntries,
    targetVersion: release.version || '',
  });
  const matrix = { include: entries };
  const outputs = {
    matrix: JSON.stringify(matrix),
    count: String(entries.length),
    blood_version: release.version,
    tag: release.tag,
  };
  if (args.githubOutput) {
    const lines = Object.entries(outputs).map(([key, value]) => `${key}=${value}`).join('\n');
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `${lines}\n`, 'utf8');
    console.log(`plan: ${entries.length} repos queued for Blood ${release.version} (${spikeRepos.length > 0 ? 'spike override' : 'rotation'})`);
  } else {
    console.log(JSON.stringify({ ...outputs, matrix }, null, 2));
  }
}

try {
  main();
} catch (error) {
  console.error(`plan-matrix failed: ${error.message}`);
  process.exit(1);
}
