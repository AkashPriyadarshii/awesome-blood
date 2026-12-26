import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE_URL = 'https://awesome-blood.pages.dev';
export const REPO_URL = 'https://github.com/AkashPriyadarshii/awesome-blood';
export const STATUSES = ['pass', 'fail', 'skip', 'infra-error'];
export const CATEGORIES = ['Apps', 'Libraries', 'Tooling', 'Examples'];
export const MAX_MATRIX = 40;

export function fromRoot(...parts) {
  return path.join(ROOT, ...parts);
}

export function posix(value) {
  return value.split(path.sep).join('/');
}

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    if (fallback !== undefined && error.code === 'ENOENT') return fallback;
    throw new Error(`Cannot read JSON ${path.relative(ROOT, file) || file}: ${error.message}`);
  }
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function writeText(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value, 'utf8');
}

export function isoNow() {
  return new Date().toISOString();
}

export function isIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time);
}

export function isSafeRepo(value) {
  if (typeof value !== 'string' || value.length > 140) return false;
  const parts = value.split('/');
  if (parts.length !== 2) return false;
  const [owner, name] = parts;
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner)) return false;
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(name)) return false;
  if (name === '.' || name === '..' || name.endsWith('.git')) return false;
  return true;
}

export function isHttpUrl(value) {
  if (typeof value !== 'string' || value.length > 300 || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function safeSubdir(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || value.length > 200) return false;
  if (value.startsWith('/') || value.includes('\\') || /^[A-Za-z]:/.test(value)) return false;
  return value.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}

export function hasOnlyKeys(object, allowed) {
  return Object.keys(object).every((key) => allowed.includes(key));
}

export function validateProject(project, index = 0) {
  const where = `projects[${index}]`;
  if (!isPlainObject(project)) return [`${where} must be an object`];
  const errors = [];
  if (!hasOnlyKeys(project, ['repo', 'name', 'category', 'description', 'homepage', 'tags'])) {
    errors.push(`${where} has unknown keys`);
  }
  if (!isSafeRepo(project.repo)) errors.push(`${where}.repo must be owner/name`);
  if (typeof project.name !== 'string' || project.name.trim().length < 1 || project.name.length > 60) {
    errors.push(`${where}.name must be 1-60 characters`);
  }
  if (!CATEGORIES.includes(project.category)) errors.push(`${where}.category must be one of ${CATEGORIES.join(', ')}`);
  if (typeof project.description !== 'string' || project.description.length < 10 || project.description.length > 200) {
    errors.push(`${where}.description must be 10-200 characters`);
  }
  if (project.homepage !== undefined && !isHttpUrl(project.homepage)) errors.push(`${where}.homepage must be http(s)`);
  if (project.tags !== undefined) {
    if (!Array.isArray(project.tags) || project.tags.length > 6) {
      errors.push(`${where}.tags must be an array of at most 6 strings`);
    } else if (project.tags.some((tag) => typeof tag !== 'string' || !/^[a-z0-9][a-z0-9-]{0,24}$/.test(tag))) {
      errors.push(`${where}.tags must be lowercase slugs`);
    }
  }
  return errors;
}

export function validateResult(result) {
  if (!isPlainObject(result)) return ['result must be an object'];
  const errors = [];
  const allowed = ['schema_version', 'repo', 'head_sha', 'subdir', 'blood_version', 'status', 'command', 'exit_code', 'summary', 'error_head', 'checked_at', 'run_url'];
  if (!hasOnlyKeys(result, allowed)) errors.push('result has unknown keys');
  if (result.schema_version !== 1) errors.push('schema_version must be 1');
  if (!isSafeRepo(result.repo)) errors.push('repo must be owner/name');
  if (typeof result.head_sha !== 'string' || (result.head_sha !== '' && !/^[0-9a-f]{40}$/.test(result.head_sha))) {
    errors.push('head_sha must be empty or a 40-char lowercase SHA');
  }
  if (!safeSubdir(result.subdir)) errors.push('subdir must be empty or a safe relative path');
  if (typeof result.blood_version !== 'string' || !/^\d+\.\d+\.\d+$/.test(result.blood_version)) {
    errors.push('blood_version must be X.Y.Z');
  }
  if (!STATUSES.includes(result.status)) errors.push(`status must be one of ${STATUSES.join(', ')}`);
  if (result.command !== 'blood check') errors.push('command must be "blood check"');
  if (!(result.exit_code === null || (Number.isInteger(result.exit_code) && result.exit_code >= 0 && result.exit_code <= 255))) {
    errors.push('exit_code must be null or 0-255');
  }
  if (typeof result.summary !== 'string' || result.summary.length < 1 || result.summary.length > 200) {
    errors.push('summary must be 1-200 characters');
  }
  if (typeof result.error_head !== 'string' || result.error_head.length > 2000) {
    errors.push('error_head must be a string of at most 2000 characters');
  } else if (result.error_head !== '' && result.error_head.split('\n').length > 20) {
    errors.push('error_head must have at most 20 lines');
  }
  if (!isIsoTimestamp(result.checked_at)) errors.push('checked_at must be an ISO UTC timestamp');
  else if (Date.parse(result.checked_at) > Date.now() + 5 * 60 * 1000) errors.push('checked_at must not be in the future');
  if (result.run_url !== undefined) {
    if (!isHttpUrl(result.run_url)) errors.push('run_url must be http(s)');
    else if (!result.run_url.startsWith(`${REPO_URL}/actions/runs/`)) errors.push('run_url must point at this repository');
  }
  if (result.status === 'fail' && result.error_head === '') errors.push('a fail result must include error_head');
  return errors;
}

const ANSI_RE = /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g;
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export function sanitizeOutput(text, { maxLines = 20, maxChars = 2000, maxLineLen = 300 } = {}) {
  let value = String(text ?? '').replace(/\r\n?/g, '\n');
  value = value.replace(ANSI_RE, '').replace(CONTROL_RE, '');
  value = value.replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]{20,}/g, '[redacted-token]');
  value = value.replace(/\bsk-[A-Za-z0-9_-]{20,}/g, '[redacted-key]');
  value = value.replace(/\b([A-Z0-9_]*_KEY=)[A-Za-z0-9_\-]{12,}/g, '$1[redacted]');
  value = value.replace(/[A-Za-z]:[\\/]Users[\\/][^\\/\s"'`]+/g, '[redacted-home]');
  value = value.replace(/((?:token|password|passwd|secret|authorization)\s*[:=]\s*)\S+/gi, '$1[redacted]');
  value = value.replace(/^(<{7}|>{7}) /gm, '$1_');
  const lines = value
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').slice(0, maxLineLen));
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.slice(0, maxLines).join('\n').slice(0, maxChars).replace(/\s+$/g, '');
}

export function relativeToRoot(file) {
  return posix(path.relative(ROOT, file));
}
