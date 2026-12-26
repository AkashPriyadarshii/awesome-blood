import { execFileSync } from 'node:child_process';

const API = 'https://api.github.com';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function hasToken() {
  return Boolean(process.env.GITHUB_TOKEN);
}

export function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  for (const part of String(linkHeader).split(',')) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/i);
    if (match && match[1].startsWith(`${API}/`)) return match[1].slice(API.length + 1);
  }
  return null;
}

function retryDelayMs(response, attempt) {
  const retryAfter = response.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000 + 500, 90_000);
  }
  if (response.status === 403) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    const reset = Number(response.headers.get('x-ratelimit-reset'));
    if (remaining === '0' && Number.isFinite(reset)) {
      const wait = reset * 1000 - Date.now() + 1000;
      if (wait > 0 && wait <= 90_000) return wait;
    }
  }
  const base = Math.min(10_000 * 2 ** attempt, 60_000);
  return base + Math.floor(Math.random() * 1500);
}

export async function githubRequest(endpoint, { method = 'GET', body, timeoutMs = 30_000, maxRetries = 3 } = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token && method !== 'GET') {
    throw new Error(`GITHUB_TOKEN required for ${method} ${endpoint.split('?')[0]}`);
  }
  if (token) {
    const url = endpoint.startsWith('http') ? endpoint : `${API}/${endpoint}`;
    if (!url.startsWith(`${API}/`)) {
      throw new Error(`refusing off-origin GitHub API URL: ${url.slice(0, 80)}`);
    }
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const response = await fetch(url, {
        method,
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'awesome-blood-verified',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (response.ok) {
        const data = response.status === 204 ? null : await response.json();
        return { data, link: response.headers.get('link') || '', status: response.status };
      }
      const retryable = response.status === 429 || response.status === 403 || response.status >= 500;
      if (retryable && attempt < maxRetries) {
        const waitMs = retryDelayMs(response, attempt);
        if (response.status === 403 && !response.headers.get('retry-after') && response.headers.get('x-ratelimit-remaining') !== '0') {
          const text = (await response.text()).slice(0, 200);
          if (!/secondary rate limit|rate limit/i.test(text)) {
            const error = new Error(`GitHub API ${response.status} on ${method} ${endpoint.split('?')[0]}: ${text}`);
            error.status = response.status;
            throw error;
          }
        }
        await sleep(waitMs);
        continue;
      }
      const text = (await response.text()).slice(0, 240);
      const error = new Error(`GitHub API ${response.status} on ${method} ${endpoint.split('?')[0]}: ${text}`);
      error.status = response.status;
      throw error;
    }
  }
  try {
    const output = execFileSync('gh', ['api', endpoint], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 60000,
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    });
    return { data: JSON.parse(output), link: '', status: 200 };
  } catch (error) {
    const detail = String(error.stderr || error.message || '').replace(/\s+/g, ' ').slice(0, 220);
    throw new Error(`gh api failed for ${endpoint.split('?')[0]}: ${detail}`);
  }
}

export async function githubGet(endpoint, options) {
  const { data } = await githubRequest(endpoint, options);
  return data;
}
