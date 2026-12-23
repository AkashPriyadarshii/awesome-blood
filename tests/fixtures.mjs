export const release = {
  schema_version: 1,
  tag: 'v0.0.19',
  version: '0.0.19',
  published_at: '2026-12-22T20:38:16Z',
  html_url: 'https://github.com/anomalyco/blood/releases/tag/v0.0.19',
  assets: {
    'linux-x86_64': {
      name: 'blood-0.0.19-linux-x86_64.tar.gz',
      size: 125343511,
      download_url: 'https://github.com/anomalyco/blood/releases/download/v0.0.19/blood-0.0.19-linux-x86_64.tar.gz',
    },
    checksums: {
      name: 'SHA256SUMS.txt',
      download_url: 'https://github.com/anomalyco/blood/releases/download/v0.0.19/SHA256SUMS.txt',
    },
  },
  fetched_at: '2026-12-23T18:10:00.000Z',
};

export const projects = [
  { repo: 'acme/widget', name: 'Widget', category: 'Apps', description: 'A widget built in Blood.' },
  { repo: 'acme/pipe', name: 'Pipe | Tool', category: 'Tooling', description: 'Tooling with <script> in the description.' },
  { repo: 'acme/lib', name: 'Lib', category: 'Libraries', description: 'Library for checking Blood code.' },
  { repo: 'acme/demo', name: 'Demo', category: 'Examples', description: 'Example project that is pending.' },
];

const sha = 'a'.repeat(40);

export const passResult = {
  schema_version: 1,
  repo: 'acme/widget',
  head_sha: sha,
  subdir: '',
  blood_version: '0.0.19',
  status: 'pass',
  command: 'blood check',
  exit_code: 0,
  summary: 'blood check passed (exit 0)',
  error_head: '',
  checked_at: '2026-12-23T09:00:00.000Z',
  run_url: 'https://github.com/AkashPriyadarshii/awesome-blood/actions/runs/1',
};

export const failResult = {
  schema_version: 1,
  repo: 'acme/pipe',
  head_sha: sha,
  subdir: 'crates/pipe',
  blood_version: '0.0.19',
  status: 'fail',
  command: 'blood check',
  exit_code: 1,
  summary: 'blood check reported diagnostics (exit 1) [subdir: crates/pipe]',
  error_head: 'error: expected `;`\n  --> src/main.blood:3:1\n<b>not html</b>',
  checked_at: '2026-12-23T09:01:00.000Z',
};

export const skipResult = {
  schema_version: 1,
  repo: 'acme/lib',
  head_sha: '',
  subdir: '',
  blood_version: '0.0.19',
  status: 'skip',
  command: 'blood check',
  exit_code: null,
  summary: 'no package.blood manifest found',
  error_head: '',
  checked_at: '2026-12-23T09:02:00.000Z',
};

export const fixtureCompat = {
  schema_version: 1,
  updated_at: '2026-12-23T09:02:00.000Z',
  blood_version: '0.0.19',
  results: {
    'acme/lib': skipResult,
    'acme/pipe': failResult,
    'acme/widget': passResult,
  },
};
