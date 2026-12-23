import { execFileSync } from 'node:child_process';

const API = 'https://api.github.com';

export function hasToken() {
  return Boolean(process.env.GITHUB_TOKEN);
}

export async function githubGet(endpoint) {
  if (hasToken()) {
    const response = await fetch(`${API}/${endpoint}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'awesome-blood-verified',
      },
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 200);
      const error = new Error(`GitHub API ${response.status} for ${endpoint.split('?')[0]}: ${body}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }
  try {
    const output = execFileSync('gh', ['api', endpoint], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 60000,
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    });
    return JSON.parse(output);
  } catch (error) {
    const detail = String(error.stderr || error.message || '').replace(/\s+/g, ' ').slice(0, 220);
    throw new Error(`gh api failed for ${endpoint.split('?')[0]}: ${detail}`);
  }
}
