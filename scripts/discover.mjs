#!/usr/bin/env node
// Nightly discovery: GitHub search for Blood projects + latest official release metadata.
import { fromRoot, isSafeRepo, isoNow, readJson, safeSubdir, sanitizeOutput, writeJson } from './lib/common.mjs';
import { githubGet, githubRequest, parseNextLink } from './lib/github.mjs';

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

const REPO_MAX_PAGES = envNumber('DISCOVER_REPO_PAGES', 5, 1, 10);
const CODE_PAGES = envNumber('DISCOVER_CODE_PAGES', 2, 1, 5);
const CODE_COOLDOWN_MS = envNumber('DISCOVER_CODE_COOLDOWN_MS', 12000, 0, 60000);
const CODE_DELAY_MS = envNumber('DISCOVER_CODE_DELAY_MS', 8500, 0, 60000);
const REPO_DELAY_MS = envNumber('DISCOVER_REPO_DELAY_MS', 2200, 0, 60000);
const ENRICH_MAX = envNumber('DISCOVER_ENRICH_MAX', 40, 0, 100);

function safeAdd(map, key, value, field) {
  const record = map.get(key);
  if (!record[field].includes(value)) record[field].push(value);
}

function cleanText(value, max = 240) {
  const collapsed = String(value ?? '').replace(/\r?\n/g, ' ');
  return sanitizeOutput(collapsed, { maxLines: 1, maxChars: max, maxLineLen: max });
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
    let endpoint = `search/repositories?q=${encodeURIComponent(query)}&per_page=100&page=1`;
    let page = 1;
    while (endpoint && page <= REPO_MAX_PAGES) {
      try {
        const { data, link } = await githubRequest(endpoint);
        for (const item of data.items ?? []) {
          if (skipRepo(item.full_name, item)) continue;
          const record = ensureRecord(map, item.full_name, item.name);
          record.description = cleanText(item.description || record.description);
          record.homepage = item.homepage || record.homepage;
          record.stars = item.stargazers_count ?? record.stars;
          record.forks = item.forks_count ?? record.forks;
          record.topics = Array.isArray(item.topics) ? item.topics : record.topics;
          record.pushed_at = item.pushed_at || record.pushed_at;
          record.created_at = item.created_at || record.created_at;
          safeAdd(map, record.repo.toLowerCase(), `repo:${query}`, 'signals');
        }
        endpoint = (data.items?.length ?? 0) === 100 ? parseNextLink(link) : null;
        page += 1;
      } catch (error) {
        errors.push({ source: `repos:${query}`, message: String(error.message).slice(0, 240) });
        break;
      }
      await sleep(REPO_DELAY_MS);
    }
  }
}

async function searchCode(map, errors) {
  if (CODE_COOLDOWN_MS > 0) await sleep(CODE_COOLDOWN_MS);
  for (let page = 1; page <= CODE_PAGES; page += 1) {
    try {
      const endpoint = `search/code?q=${encodeURIComponent(CODE_QUERY)}&per_page=100&page=${page}`;
      const data = await githubGet(endpoint);
      const items = Array.isArray(data.items) ? data.items : [];
      for (const item of items) {
        const repo = item.repository?.full_name;
        if (!repo || skipRepo(repo, item.repository ?? {})) continue;
        const record = ensureRecord(map, repo, item.repository?.name);
        if (typeof item.path === 'string' && safeSubdir(item.path) && (item.path === 'package.blood' || item.path.endsWith('/package.blood'))) {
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

// Seed records with previous metadata so code-search-only repos keep their stars/push date across runs.
function seedPrevious(map, previousDiscovered) {
  for (const prev of previousDiscovered?.projects ?? []) {
    if (!isSafeRepo(prev.repo)) continue;
    const record = ensureRecord(map, prev.repo, prev.name);
    if (!record.description && prev.description) record.description = cleanText(prev.description);
    if (!record.homepage && prev.homepage) record.homepage = prev.homepage;
    if (!record.stars && prev.stars) record.stars = prev.stars;
    if (!record.forks && prev.forks) record.forks = prev.forks;
    if ((!record.topics || record.topics.length === 0) && Array.isArray(prev.topics)) record.topics = prev.topics;
    if (!record.pushed_at && prev.pushed_at) record.pushed_at = prev.pushed_at;
    if (!record.created_at && prev.created_at) record.created_at = prev.created_at;
    for (const s of prev.signals ?? []) safeAdd(map, record.repo.toLowerCase(), s, 'signals');
    for (const p of prev.manifest_paths ?? []) {
      if (typeof p === 'string' && safeSubdir(p) && (p === 'package.blood' || p.endsWith('/package.blood'))) {
        safeAdd(map, record.repo.toLowerCase(), p, 'manifest_paths');
      }
    }
  }
}

// Code search only returns repository names; fill in stars, description, and push date for unenriched candidates.
async function enrichRecords(map, errors) {
  const targets = [...map.values()]
    .filter((record) => !record.pushed_at)
    .sort((a, b) => a.repo.toLowerCase().localeCompare(b.repo.toLowerCase()))
    .slice(0, ENRICH_MAX);
  for (const record of targets) {
    try {
      const item = await githubGet(`repos/${record.repo}`);
      record.description = cleanText(item.description || record.description);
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
    await sleep(150);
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
  return {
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
}

async function main() {
  const releaseOnly = process.argv.includes('--release-only');
  if (releaseOnly) {
    let release;
    try {
      release = await fetchRelease();
    } catch (error) {
      console.log(`::warning::discover --release-only skipped: ${String(error.message).slice(0, 200)}`);
      return;
    }
    const releaseFile = fromRoot('data', 'blood-release.json');
    const previousRelease = readJson(releaseFile, null);
    const releaseChanged = !sameRelease(previousRelease, release);
    if (releaseChanged) writeJson(releaseFile, release);
    console.log(`discover --release-only: ${release.tag}${releaseChanged ? ' (new)' : ' (unchanged)'}`);
    return;
  }
  const discoveredFile = fromRoot('data', 'discovered.json');
  const previousDiscovered = readJson(discoveredFile, null);
  const errors = [];
  const records = new Map();
  await searchRepositories(records, errors);
  await searchCode(records, errors);
  const hadSearchErrors = errors.some((e) => e.source.startsWith('repos:') || e.source.startsWith('code:'));
  // Preserve previously discovered entries and skip enrichment when any search query failed so transient errors never wipe or waste quota.
  if (!hadSearchErrors) {
    await enrichRecords(records, errors);
  } else if (previousDiscovered) {
    seedPrevious(records, previousDiscovered);
  }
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
  const snapshot = (doc) => JSON.stringify({ queries: doc?.queries ?? null, projects: doc?.projects ?? null });
  const discoveredChanged = !hadSearchErrors && (!previousDiscovered || snapshot(previousDiscovered) !== snapshot(discovered));
  if (discoveredChanged) writeJson(discoveredFile, discovered);
  const releaseFile = fromRoot('data', 'blood-release.json');
  const previousRelease = readJson(releaseFile, null);
  const releaseChanged = Boolean(release && !sameRelease(previousRelease, release));
  if (releaseChanged) writeJson(releaseFile, release);
  const currentRelease = releaseChanged ? release : previousRelease ?? release;
  if (!currentRelease) {
    console.error('discover: no release metadata available and none on disk');
    process.exit(1);
  }
  console.log(`discover: ${discovered.projects.length} candidate repos, ${discovered.projects.filter((p) => p.manifest_paths.length > 0).length} with package.blood, release ${currentRelease.tag}${releaseChanged ? ' (new)' : ''}${discoveredChanged ? '' : ' (snapshot unchanged)'}, ${errors.length} errors`);
  for (const error of errors) console.log(`  warn ${error.source}: ${error.message}`);
}

main().catch((error) => {
  console.error(`discover failed: ${error.message}`);
  process.exit(1);
});
