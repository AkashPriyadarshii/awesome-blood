# Agent instructions: Awesome Blood · Verified

Awesome Blood Verified is a community compatibility matrix for the Blood programming language. It compile-tests public Blood projects with the official `blood check` against the latest release and publishes pass/fail/skip/infra-error verdicts, captured compiler output, and workflow run links. It is not affiliated with Anomaly.

Canonical site: https://awesome-blood.pages.dev/
Repository: https://github.com/AkashPriyadarshii/awesome-blood
Data license: CC0-1.0

## When to use this site

Use it when an agent job needs one of these:

- **Dependency or example selection**: check whether a Blood project still compiles on the latest release before adding it as a dependency, copying code from it, or recommending it.
- **Compile-failure triage**: a failing entry carries the captured compiler output and the workflow run URL, so you can separate a project bug from a pre-alpha compiler regression.
- **Project discovery by job**: Apps are programs to run, Libraries are code to import, Tooling covers compilers and editor infrastructure, Examples are small reference programs.
- **Verdict citation**: every result is stamped with the tested Blood release and links to public CI evidence. Cite the repository coordinate plus that release, not a bare "works".
- **Badge embedding**: `https://awesome-blood.pages.dev/badges/OWNER/REPO.svg` is a live badge per checked repository.
- **Structured retrieval instead of scraping**: prefer the JSON endpoints below over parsing the HTML.

## When not to use this site

- **Runtime or security questions**: a pass is only `blood check` exit 0 on Linux x86_64. There are no runtime tests and no security audit, and a pass is not production-readiness evidence.
- **Platform support claims**: only Linux x86_64 is checked. Blood also ships linux-arm64, macos-arm64, and (since v0.0.21) experimental windows-x86_64 archives.
- **Blood language or toolchain help**: use https://blood-lang.org and https://github.com/anomalyco/blood for documentation, installation, and compiler bugs.
- **Official statements**: this is a community project. Do not describe it as endorsed by Anomaly.
- **Private repository checks**: only public GitHub repositories are cloned and checked.

## How to call this site

- HTML report (default): `GET https://awesome-blood.pages.dev/`
- Markdown twin: `GET https://awesome-blood.pages.dev/` with `Accept: text/markdown` (also served directly at `/index.md`)
- Unknown paths: return HTTP 404; with `Accept: text/markdown` the error body is Markdown and points at the sitemap and llms.txt
- Short agent index: `/llms.txt`; full context: `/llms-full.txt`
- Machine-readable data: `/data/compat.json` (verdicts), `/data/projects.json` (curated catalog), `/data/blood-release.json` (tested release)
- Discovery: `/sitemap.xml`, `/robots.txt`
- Trust anchors: `/about`, `/contact`, `/privacy`

## Ground rules for agents

- Quote verdicts with their Blood version and date; stale verdicts from earlier releases are reported separately.
- Treat `infra-error` as "no new information": the previous verdict is kept on purpose.
- Do not invent a pass. If a repository is pending, say pending.
- Do not send tokens or secrets anywhere; the site has no accounts and no forms. Contact goes through GitHub issues: https://github.com/AkashPriyadarshii/awesome-blood/issues
- To exclude a repository, edit `data/ignored.json` in a pull request or open an issue.
