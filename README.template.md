<div align="center">

# Awesome Blood · Verified

**Community projects for the [Blood programming language](https://github.com/anomalyco/blood), compile-tested in CI against the latest release.**

[Live report](https://akashpriyadarshii.github.io/awesome-blood/) · [Blood](https://github.com/anomalyco/blood) · [Language docs](https://blood-lang.org) · [Contribute](CONTRIBUTING.md)

<sub>Community project, not affiliated with Anomaly. A pass means `blood check` succeeded on Linux x86_64 for the release stamped below — not a runtime or security audit.</sub>

</div>

## Verification status

<!-- STATS:START -->
{{STATS}}
<!-- STATS:END -->

## Latest results

{{RESULTS_TABLE}}

{{FAILURE_DETAILS}}

## What the statuses mean

| Status | Meaning |
|---|---|
| ✅ pass | `blood check` exited 0 on the release below. |
| ❌ fail | `blood check` reported compiler diagnostics; output is captured above and on the live report. |
| ⏭️ skip | No `package.blood` manifest was found in the repository. |
| ⚠️ infra-error | Clone, network, toolchain, or timeout problem on the runner. The previous verdict is kept instead of flipping to fail. |

Verified with the `linux-x86_64` Blood release `{{BLOOD_VERSION}}` (`{{BLOOD_TAG}}`, published {{BLOOD_PUBLISHED}}). Blood is pre-alpha and promises no backward compatibility before 1.0, so every verdict is stamped with the exact release it was tested on. Projects in a monorepo are checked from their shallowest `package.blood` and the subdirectory is shown in the report.

## Catalog

{{CATALOG_TABLE}}

## Add or fix a project

- **Add**: open a PR that adds one entry to [`data/projects.json`](data/projects.json) (alphabetical inside its category), or tag your repository with the `blood-lang` topic so nightly discovery finds it. The next matrix run checks your default branch.
- **Fix**: failed? Read the diagnostics, push a fix, and the next run re-checks automatically.
- **Passing?** Embed the badge:

```md
[![Verified on Blood {{BLOOD_VERSION}}](https://akashpriyadarshii.github.io/awesome-blood/badges/OWNER/REPO.svg)](https://akashpriyadarshii.github.io/awesome-blood/#OWNER/REPO)
```

## How it works

- [`compat-probe.yml`](.github/workflows/compat-probe.yml) plans a batch, runs `blood check` for each repository in an isolated job with no repository token and no secrets, and uploads only the sanitized JSON result.
- The publish job validates each result against a schema, merges it into [`data/compat.json`](data/compat.json), appends a daily snapshot under [`data/history/compat/`](data/history/compat), regenerates this README from [`README.template.md`](README.template.md), and deploys the live report.
- [`discover.mjs`](scripts/discover.mjs) looks for new `package.blood` manifests and the `blood-lang` topic every night, and tracks the latest official release.
- Local gates: `node scripts/verify.mjs`, `node --test tests/*.test.mjs`, `node scripts/aggregate.mjs --check`, `node scripts/build-site.mjs`.

## Credits

Seed catalog adapted from [`neiii/awesome-blood`](https://github.com/neiii/awesome-blood)'s `projects.json` (CC0-1.0). [Blood](https://github.com/anomalyco/blood) is built by [Anomaly](https://anoma.ly).

## License

[CC0-1.0](LICENSE) — public domain dedication. Data and text are free to reuse.
