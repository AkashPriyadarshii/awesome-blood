# awesome-blood Repo Rules

Community verification matrix for the Blood programming language (`anomalyco/blood`). Not affiliated with Anomaly. Global rules live in `~/AGENTS.md`.

## Facts

- Layout: `data/` (curated projects, compat results, history), `scripts/` (Node 24 ESM, zero deps), `site/` (static report), `functions/` (Cloudflare Pages Functions: Markdown negotiation and 404s), `.github/workflows/` (verify, discover, compat-probe, pages).
- Commands: `node scripts/verify.mjs`; `node --test tests/*.test.mjs`; `node scripts/aggregate.mjs --check`; `node scripts/build-site.mjs`.
- Pipeline: `discover` -> `plan-matrix` -> `probe` (sandboxed, read-only, no secrets) -> `aggregate`/publish -> Pages.
- `README.md` is generated from `README.template.md` by `aggregate.mjs`; never hand-edit `README.md`.
- A pass is only `blood check` exit 0 on the stamped release, never a runtime or security audit.

## Gotchas

- Probe jobs must never hold a write token or secrets; untrusted repo code only runs through `probe.mjs` with a sanitized env.
- `infra-error` never overwrites a real previous verdict (see `mergeResult`).
- No social posting automation, no tokens in the repo, no claiming official affiliation.
- Data changes need `node scripts/aggregate.mjs` before `verify.mjs` will pass.
