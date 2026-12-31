# Contributing

Thanks for helping keep Blood projects honest. This repository is a community project and is not affiliated with Anomaly.

## Add a project

1. Edit [`data/projects.json`](data/projects.json) and add one object to `projects`, alphabetically by `name` inside its category:

   ```json
   {
     "repo": "owner/name",
     "name": "Display Name",
     "category": "Apps",
     "description": "One sentence, 10-200 characters, ending with a period."
   }
   ```

   - `category` must be one of `Apps`, `Libraries`, `Tooling`, `Examples`.
   - `repo` must be `owner/name` on GitHub. Optional fields: `homepage` (http/https) and `tags` (up to 6 lowercase slugs).
   - Descriptions must be factual, written in your own words, and free of marketing filler.

2. Run the local gates:

   ```sh
   node scripts/verify.mjs --skip-readme-parity
   node --test tests/*.test.mjs
   ```

   Do **not** edit `README.md` in your PR; it is regenerated automatically after merge on `main` (which prevents merge conflicts across concurrent PRs).

3. Open a PR with one project per PR. Valid add-only PRs modifying only `data/projects.json` auto-merge after `Verify` passes, post a thank-you comment with your badge snippet, and queue an immediate `blood check` probe (`~1-3 min`).

If your repository has a `package.blood` manifest or the `blood-lang` topic, nightly discovery will find it too; a PR is only needed to pin a curated display name and description.

## What the checks mean

- **pass**: `blood check` exited 0 with the official `linux-x86_64` Blood release named in the report.
- **fail**: `blood check` reported compiler diagnostics. Fix the code, push, and the 15-minute rotation re-checks (or open a `Re-check or dispute: owner/repo` issue for an immediate re-run).
- **skip**: no `package.blood` manifest was found (workspaces at the repository root and shallowest package directories are supported).
- **infra-error**: clone, network, toolchain, or timeout problem on the runner. It never replaces a previous real verdict.

A pass is a typecheck signal for one release. It is not a runtime, correctness, or security audit, and Blood's release notes state there is no backward compatibility before 1.0.

## Report a wrong result

Open an issue with the repository, the run URL from the report, and what you expected. If a project needs native dependencies that are not available on `ubuntu-latest`, say so in the issue.

To exclude a repository entirely, add it to [`data/ignored.json`](data/ignored.json) with a one-line reason in a PR. Discovery, the matrix, and the issue sync all honor that list.

## Contributing code

- Node 24 ESM, zero npm dependencies. Keep every script small and deterministic.
- Never execute code from untrusted repositories in a job with a write token or secrets.
- Never add secrets, tokens, or personal machine paths to the repository.
- Do not automate posting to X or other social networks from CI.
- Be precise: claims about a project should be verifiable from its repository or from the captured compiler output.
