#!/usr/bin/env node
// Merge probe results into data/compat.json + history, render README from template.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countResults, renderReadme } from './lib/render.mjs';
import { fromRoot, isPlainObject, readJson, validateResult, writeJson, writeText } from './lib/common.mjs';

function parseArgs(argv) {
  const args = { check: false, resultsDir: process.env.RESULTS_DIR || '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--results-dir') args.resultsDir = argv[++i] || '';
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  return args;
}

export function mergeResult(existing, incoming) {
  if (!existing) return incoming;
  if (incoming.status === 'infra-error') {
    if (existing.status !== 'infra-error') return existing;
    return Date.parse(incoming.checked_at) >= Date.parse(existing.checked_at) ? incoming : existing;
  }
  if (existing.status === 'infra-error') return incoming;
  return Date.parse(incoming.checked_at) >= Date.parse(existing.checked_at) ? incoming : existing;
}

export function mergeResults(existingResults, incomingResults) {
  const merged = { ...existingResults };
  for (const incoming of incomingResults) {
    const key = incoming.repo.toLowerCase();
    merged[key] = mergeResult(merged[key], incoming);
  }
  const sorted = {};
  for (const key of Object.keys(merged).sort()) sorted[key] = merged[key];
  return sorted;
}

// History files store results as an array; reduce them to one entry per repo before merging.
export function mergeHistory(previousHistory, incoming) {
  const previousResults = Array.isArray(previousHistory?.results)
    ? Object.fromEntries(previousHistory.results.map((result) => [result.repo.toLowerCase(), result]))
    : previousHistory?.results ?? {};
  return Object.values(mergeResults(previousResults, incoming));
}

export function latestTimestamp(results) {
  let latest = null;
  for (const result of Object.values(results)) {
    if (!latest || Date.parse(result.checked_at) > Date.parse(latest)) latest = result.checked_at;
  }
  return latest;
}

export function collectResults(resultsDir) {
  if (!resultsDir) return [];
  if (!fs.existsSync(resultsDir)) throw new Error(`results directory not found: ${resultsDir}`);
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.json')) files.push(full);
    }
  };
  walk(resultsDir);
  files.sort();
  return files.map((file) => {
    const result = readJson(file);
    const errors = validateResult(result);
    if (errors.length > 0) throw new Error(`invalid probe result ${file}: ${errors.join('; ')}`);
    return result;
  });
}

function loadCompat() {
  const compat = readJson(fromRoot('data', 'compat.json'), null);
  if (!compat) return { schema_version: 1, updated_at: null, blood_version: null, results: {} };
  if (!isPlainObject(compat) || compat.schema_version !== 1 || !isPlainObject(compat.results)) {
    throw new Error('data/compat.json has an unexpected shape');
  }
  return compat;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectsData = readJson(fromRoot('data', 'projects.json'));
  const projects = Array.isArray(projectsData.projects) ? projectsData.projects : [];
  const release = readJson(fromRoot('data', 'blood-release.json'));
  const template = fs.readFileSync(fromRoot('README.template.md'), 'utf8');
  const compat = loadCompat();
  const incoming = collectResults(args.resultsDir);
  const mergedResults = incoming.length > 0 ? mergeResults(compat.results, incoming) : compat.results;
  const nextCompat = {
    schema_version: 1,
    updated_at: latestTimestamp(mergedResults) ?? compat.updated_at ?? null,
    blood_version: incoming.length > 0 ? release.version : compat.blood_version ?? release.version,
    results: mergedResults,
  };
  const readme = renderReadme({ template, projects, compat: nextCompat, release });

  if (args.check) {
    const current = fs.existsSync(fromRoot('README.md')) ? fs.readFileSync(fromRoot('README.md'), 'utf8') : '';
    if (current !== readme) {
      const currentLines = current.split('\n');
      const nextLines = readme.split('\n');
      let line = 0;
      while (line < Math.max(currentLines.length, nextLines.length) && currentLines[line] === nextLines[line]) line += 1;
      console.error(`aggregate --check: README.md differs from generated output at line ${line + 1}`);
      console.error(`  expected: ${String(nextLines[line] ?? '').slice(0, 140)}`);
      console.error(`  actual:   ${String(currentLines[line] ?? '').slice(0, 140)}`);
      process.exit(1);
    }
    console.log(`aggregate --check: README.md is current (${countResults(nextCompat.results).total} results)`);
    return;
  }

  writeJson(fromRoot('data', 'compat.json'), nextCompat);
  if (incoming.length > 0) {
    const incomingLatest = latestTimestamp(Object.fromEntries(incoming.map((result) => [result.repo.toLowerCase(), result])));
    const date = incomingLatest.slice(0, 10);
    const historyFile = fromRoot('data', 'history', 'compat', `${date}.json`);
    const previousHistory = readJson(historyFile, null);
    writeJson(historyFile, { schema_version: 1, date, results: mergeHistory(previousHistory, incoming) });
  }
  writeText(fromRoot('README.md'), readme);
  const counts = countResults(nextCompat.results);
  console.log(`aggregate: ${counts.total} checked (${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip, ${counts['infra-error']} infra-error); README.md rendered`);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  try {
    main();
  } catch (error) {
    console.error(`aggregate failed: ${error.message}`);
    process.exit(1);
  }
}
