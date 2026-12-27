# Security Policy

## Scope

Awesome Blood Verified checks public third-party Blood repositories on GitHub Actions. Because upstream code is untrusted:

- `probe` jobs run with `permissions: {}` (no write token, no secrets, anonymous HTTPS checkout).
- Only the official Blood release archive is downloaded and verified against `SHA256SUMS.txt`.
- Probe caches are restored read-only in `probe` jobs; only the trusted `plan` job saves archive caches.
- Only schema-validated, sanitized JSON leaves a probe job.

A `pass` verdict means `blood check` exited 0 on Linux x86_64 for the stamped release. It is **not** a security or runtime audit.

## Reporting a Vulnerability

Please report security issues (for example: sandbox escapes, token exposure, workflow injection, or XSS in rendered reports) privately via **GitHub Security Advisories**:

https://github.com/AkashPriyadarshii/awesome-blood/security/advisories/new

Do not open a public issue with exploit details. Include the affected file/workflow, reproduction steps, and expected impact.
