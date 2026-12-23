#!/usr/bin/env node
// Nightly discovery: GitHub search for Blood projects + latest official release metadata.
import { fromRoot, isSafeRepo, isoNow, readJson, writeJson } from './lib/common.mjs';
import { githubGet } from './lib/github.mjs';

const REPO_QUERIES = [
  'topic:blood-lang',
  'topic:bloodlang',
  '"written in blood" in:description created:>=2026-12-12',
];
const CODE_QUERY = 'filename:package.blood -repo:anomalyco/blood';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function envNumber(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

const CODE_PAGES = envNumber('DISCOVER_CODE_PAGES', 2, 1, 5);
const CODE_DELAY_MS = envNumber('DISCOVER_CODE_DELAY_MS', 6500, 0, 60000);
const REPO_DELAY_MS = envNumber('DISCOVER_REPO_DELAY_MS', 2200, 0, 60000);
const ENRICH_MAX = envNumber('DISCOVER_ENRICH_MAX', 40, 0, 100);

function safeAdd(map, key, value, field) {
  const record = map.get(key);
  if (!record[field].includes(value)) record[field].push(value);
}

function ensureRecord(map, repo, name) {
  const key = repo.toLowerCase();
  if (!map.has(key)) {
    map.set(key, {
      repo,
      name: name || repo.split('/')[1],
      description: '',
      homepage: '',
      stars: 0,
      forks: 0,
      topics: [],
      pushed_at: '',
      created_at: '',
      signals: [],
      manifest_paths: [],
    });
  }
  return map.get(key);
}

function skipRepo(repo, item = {}) {
  if (!isSafeRepo(repo)) return true;
  if (repo.split('/')[0].toLowerCase() === 'anomalyco') return true;
  if (item.fork || item.archived || item.disabled) return true;
  return false;
}

async function searchRepositories(map, errors) {
  for (const query of REPO_QUERIES) {
    try {
      const endpoint = `search/repositories?q=${encodeURIComponent(query)}&per_page=100&page=1`;
      const data = await githubGet(endpoint);
      for (const item of data.items ?? []) {
        if (skipRepo(item.full_name, item)) continue;
        const record = ensureRecord(map, item.full_name, item.name);
        record.description = item.description || record.description;
        record.homepage = item.homepage || record.homepage;
        record.stars = item.stargazers_count ?? record.stars;
        record.forks = item.forks_count ?? record.forks;
        record.topics = Array.isArray(item.topics) ? item.topics : record.topics;
        record.pushed_at = item.pushed_at || record.pushed_at;
        record.created_at = item.created_at || record.created_at;
        safeAdd(map, record.repo.toLowerCase(), `repo:${query}`, 'signals');
      }
    } catch (error) {
      errors.push({ source: `repos:${query}`, message: String(error.message).slice(0, 240) });
    }
    await sleep(REPO_DELAY_MS);
  }
}

async function searchCode(map, errors) {
  for (let page = 1; page <= CODE_PAGES; page += 1) {
    try {
      const endpoint = `search/code?q=${encodeURIComponent(CODE_QUERY)}&per_page=100&page=${page}`;
      const data = await githubGet(endpoint);
      const items = Array.isArray(data.items) ? data.items : [];
      for (const item of items) {
        const repo = item.repository?.full_name;
        if (!repo || skipRepo(repo, item.repository ?? {})) continue;
        const record = ensureRecord(map, repo, item.repository?.name);
        if (typeof item.path === 'string' && item.path.endsWith('package.blood')) {
          safeAdd(map, record.repo.toLowerCase(), item.path, 'manifest_paths');
          safeAdd(map, record.repo.toLowerCase(), 'manifest:package.blood', 'signals');
        }
      }
      if (items.length < 100) break;
    } catch (error) {
      errors.push({ source: `code:${page}`, message: String(error.message).slice(0, 240) });
      break;
    }
    if (page < CODE_PAGES) await sleep(CODE_DELAY_MS);
  }
}

// Code search only returns repository names; fill in stars, description, and push date for the newest candidates.
async function enrichRecords(map, errors) {
  const targets = [...map.values()]
    .filter((record) => !record.pushed_at)
    .sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()))
    .slice(0, ENRICH_MAX);
  for (const record of targets) {
    try {
      const item = await githubGet(`repos/${record.repo}`);
      record.description = item.description || record.description;
      record.homepage = item.homepage || record.homepage;
      record.stars = item.stargazers_count ?? record.stars;
      record.forks = item.forks_count ?? record.forks;
      record.topics = Array.isArray(item.topics) ? item.topics : record.topics;
      record.pushed_at = item.pushed_at || record.pushed_at;
      record.created_at = item.created_at || record.created_at;
      safeAdd(map, record.repo.toLowerCase(), 'repo:metadata', 'signals');
    } catch (error) {
      errors.push({ source: `repo:${record.repo}`, message: String(error.message).slice(0, 240) });
    }
    await sleep(120);
  }
}

function sameRelease(a, b) {
  if (!a || !b) return false;
  return (
    a.tag === b.tag &&
    a.version === b.version &&
    a.published_at === b.published_at &&
    JSON.stringify(a.assets) === JSON.stringify(b.assets)
  );
}

async function fetchRelease() {
  const endpoint = 'repos/anomalyco/blood/releases/latest';
  const data = await githubGet(endpoint);
  const tag = data.tag_name;
  if (typeof tag !== 'string' || !tag.startsWith('v')) throw new Error(`unexpected release tag: ${String(tag).slice(0, 40)}`);
  const version = tag.slice(1);
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`unexpected release version: ${version.slice(0, 40)}`);
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const archiveName = `blood-${version}-linux-x86_64.tar.gz`;
  const archive = assets.find((asset) => asset.name === archiveName);
  const checksums = assets.find((asset) => asset.name === 'SHA256SUMS.txt');
  if (!archive || !checksums) throw new Error(`release ${tag} has no linux-x86_64 archive or SHA256SUMS.txt`);
  const release = {
    schema_version: 1,
    tag,
    version,
    published_at: data.published_at,
    html_url: data.html_url || `https://github.com/anomalyco/blood/releases/tag/${tag}`,
    assets: {
      'linux-x86_64': { name: archive.name, size: archive.size, download_url: archive.browser_download_url },
      checksums: { name: checksums.name, download_url: checksums.browser_download_url },
    },
    fetched_at: isoNow(),
  };
  return release;
}

async function main() {
  const errors = [];
  const records = new Map();
  await searchRepositories(records, errors);
  await searchCode(records, errors);
  await enrichRecords(records, errors);
  let release = null;
  try {
    release = await fetchRelease();
  } catch (error) {
    errors.push({ source: 'release:latest', message: String(error.message).slice(0, 240) });
  }
  const discovered = {
    schema_version: 1,
    generated_at: isoNow(),
    queries: { repositories: REPO_QUERIES, code: CODE_QUERY, code_pages: CODE_PAGES },
    projects: [...records.values()]
      .map((record) => ({
        ...record,
        signals: [...new Set(record.signals)].sort(),
        manifest_paths: [...new Set(record.manifest_paths)].sort(),
      }))
      .sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase())),
    errors,
  };
  // Keep the snapshot stable when only timestamps differ, so the workflow does not commit daily churn.
  const discoveredFile = fromRoot('data', 'discovered.json');
  const previousDiscovered = readJson(discoveredFile, null);
  const snapshot = (doc) => JSON.stringify({ queries: doc?.queries ?? null, projects: doc?.projects ?? null });
  const discoveredChanged = !previousDiscovered || snapshot(previousDiscovered) !== snapshot(discovered);
  if (discoveredChanged) writeJson(discoveredFile, discovered);
  const releaseFile = fromRoot('data', 'blood-release.json');
  const previousRelease = readJson(releaseFile, null);
  // Only rewrite the release file when the release itself changes, so the workflow can detect new releases reliably.
  if (release && !sameRelease(previousRelease, release)) writeJson(releaseFile, release);
  const currentRelease = release && !sameRelease(previousRelease, release) ? release : previousRelease ?? release;
  if (!currentRelease) {
    console.error('discover: no release metadata available and none on disk');
    process.exit(1);
  }
  const releaseChanged = Boolean(release && !sameRelease(previousRelease, release));
  console.log(`discover: ${discovered.projects.length} candidate repos, ${discovered.projects.filter((p) => p.manifest_paths.length > 0).length} with package.blood, release ${currentRelease.tag}${releaseChanged ? ' (new)' : ''}${discoveredChanged ? '' : ' (snapshot unchanged)'}, ${errors.length} errors`);
  for (const error of errors) console.log(`  warn ${error.source}: ${error.message}`);
}

main().catch((error) => {
  console.error(`discover failed: ${error.message}`);
  process.exit(1);
});
