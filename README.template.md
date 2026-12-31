<div align="center">

# Awesome Blood · Verified

Community projects for the [Blood programming language](https://github.com/anomalyco/blood), compile-tested in CI against the latest release.

[Live report](https://awesome-blood.pages.dev/) · [Data](https://awesome-blood.pages.dev/data/compat.json) · [Contribute](CONTRIBUTING.md) · [llms.txt](https://awesome-blood.pages.dev/llms.txt)

</div>

> [!NOTE]
> A community project, not affiliated with or endorsed by [Anomaly](https://anoma.ly).

> [!WARNING]
> Blood is pre-alpha and promises no backward compatibility before 1.0. A ✅ pass means `blood check` exited 0 on the stamped Linux x86_64 release. It is not a runtime test, a security audit, or a claim that a project is production-ready.

**Who this is for:** developers choosing what to run or build with Blood, and project owners who want a public, reproducible verdict on their code.

## Verification status

<!-- STATS:START -->
{{STATS}}
<!-- STATS:END -->

{{RESULTS_SECTION}}

{{FAILURE_DETAILS}}

{{TOC}}

## Catalog

{{CATALOG_TABLE}}

## What the statuses mean

| Status | Meaning |
|---|---|
| ✅ pass | `blood check` exited 0 on the stamped release. |
| ❌ fail | `blood check` reported compiler diagnostics. The captured output is above and on the live report. |
| ⏭️ skip | No `package.blood` manifest was found in the repository. |
| ⚠️ infra-error | Clone, dependency fetch, network, toolchain, or timeout problem on the runner. The previous verdict is kept instead of flipping to fail. |
| ⏳ pending | Not yet checked in a completed run. |

Verified with the `linux-x86_64` Blood release `{{BLOOD_VERSION}}` (`{{BLOOD_TAG}}`, published {{BLOOD_PUBLISHED}}). Every verdict is stamped with the exact release it was tested on. Monorepos are checked from their shallowest `package.blood`, and the subdirectory appears in the report.

## Add or fix a project

- **Add**: open a PR that adds one entry to [`data/projects.json`](data/projects.json). Valid add-only PRs auto-merge after `Verify` passes and queue an immediate `blood check` probe (`~1-3 min`). Or tag your repository with the [`blood-lang` topic](https://github.com/topics/blood-lang) and nightly discovery will find it.
- **Fix**: if the check failed, read the diagnostics, push a fix, and the 15-minute rotation re-checks automatically (or open a `Re-check or dispute: owner/repo` issue for an immediate re-run).
- **Dispute**: a verdict can be wrong, or caused by a pre-alpha compiler regression. Open a `Re-check or dispute: owner/repo` issue with the run URL to trigger an instant re-check, or ask to be excluded by adding your repository to [`data/ignored.json`](data/ignored.json) in a PR.
- **Passing?** Embed the badge for your repository:

```md
[![Verified on Blood {{BLOOD_VERSION}}](https://awesome-blood.pages.dev/badges/OWNER/REPO.svg)](https://awesome-blood.pages.dev/projects/OWNER/REPO)
```

## How it works

- [`compat-probe.yml`](.github/workflows/compat-probe.yml) runs every 15 minutes (`20` repos per batch, up to `80`/hr), and fires immediately on merged project PRs and `Re-check or dispute:` issues. Each repository runs `blood check` in an isolated job with no repository token and no secrets. Locked dependencies are fetched first, and only sanitized JSON leaves the job.
- The publish job validates each result against a schema, merges it into [`data/compat.json`](data/compat.json), appends a daily snapshot under `data/history/compat/`, regenerates this README from [`README.template.md`](README.template.md), and triggers the report deployment.
- [`discover.mjs`](scripts/discover.mjs) finds new `package.blood` manifests and the `blood-lang` topic nightly; [`release-watch.yml`](.github/workflows/release-watch.yml) checks for new official Blood releases hourly.
- Local gates: `node scripts/verify.mjs`, `node --test tests/*.test.mjs`, `node scripts/aggregate.mjs --check`, `node scripts/build-site.mjs`.

## Related

- [Blood on GitHub](https://github.com/anomalyco/blood) and [blood-lang.org](https://blood-lang.org)
- [GitHub topic: blood-lang](https://github.com/topics/blood-lang)
- [Live report](https://awesome-blood.pages.dev/) and [machine-readable data](https://awesome-blood.pages.dev/data/compat.json)
- [`Setup Blood Verified`](https://github.com/marketplace/actions/setup-blood-verified): 4-OS SHA-256-verified GitHub Action for Blood CI ([source](https://github.com/AkashPriyadarshii/setup-blood))
- [llms.txt](https://awesome-blood.pages.dev/llms.txt) for coding agents
- [`monikalnbo/awesome-blood`](https://github.com/monikalnbo/awesome-blood): broad version-classified ecosystem index consuming `/data/compat.json`

## Credits

Seed catalog adapted from [`neiii/awesome-blood`](https://github.com/neiii/awesome-blood)'s `projects.json` (CC0-1.0). [Blood](https://github.com/anomalyco/blood) is built by [Anomaly](https://anoma.ly).

Maintained by [Akash Priyadarshi](https://akashpriyadarshi.is-a.dev) · [GitHub](https://github.com/AkashPriyadarshii) · [LinkedIn](https://linkedin.com/in/akashpriyadarshii) · [X](https://x.com/AkashPdarshii)

Support: [GitHub Sponsors](https://github.com/sponsors/AkashPriyadarshii) · [Buy Me a Coffee](https://buymeacoffee.com/AkashPriyadarshi)

## License

[CC0-1.0](LICENSE): public domain dedication. Data and text are free to reuse.
