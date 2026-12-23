<div align="center">

# Awesome Blood · Verified

**Community projects for the [Blood programming language](https://github.com/anomalyco/blood), compile-tested in CI against the latest release.**

[Live report](https://akashpriyadarshii.github.io/awesome-blood/) · [Data](https://akashpriyadarshii.github.io/awesome-blood/data/compat.json) · [Contribute](CONTRIBUTING.md) · [llms.txt](https://akashpriyadarshii.github.io/awesome-blood/llms.txt)

</div>

> [!NOTE]
> A community project, not affiliated with or endorsed by [Anomaly](https://anoma.ly).

> [!WARNING]
> Blood is pre-alpha and promises no backward compatibility before 1.0. A ✅ pass means `blood check` exited 0 on the stamped Linux x86_64 release. It is not a runtime test, a security audit, or a claim that a project is production-ready.

**Who this is for:** developers choosing what to run or build with Blood, and project owners who want a public, reproducible verdict on their code.

## Verification status

<!-- STATS:START -->
**3 of 67 checked on Blood `0.0.19`** · ✅ 2 pass · ❌ 1 fail · ⏭️ 0 skip · ⚠️ 0 infra-error

Last checked 2026-12-23. The matrix rotates through the catalog daily.
<!-- STATS:END -->

<details>
<summary>❌ 1 failing on Blood 0.0.19: compiler output</summary>

<b>oorestisime/type-o</b>

<pre>error: package.lock: official dependency http path cannot be verified against repository workspace.blood; run blood pkg fetch</pre>

<sub>A failure can come from the project or from a pre-alpha compiler regression. Owners can ask for a re-check or removal in an issue.</sub>

</details>

**Contents:** [Apps](#apps-41) (41) · [Libraries](#libraries-15) (15) · [Tooling](#tooling-5) (5) · [Examples](#examples-6) (6) · [Statuses](#what-the-statuses-mean) · [Add or fix](#add-or-fix-a-project) · [How it works](#how-it-works)

## Catalog

### Apps (41)

_Programs people run._

| Project | Description | Status |
|---|---|---|
| [Apogee](https://github.com/OneNoted/blood-apogee) | A 3D mountain flight game about flying a mail courier, exported as a single offline HTML file. | ⏳ pending |
| [Atoll](https://github.com/OneNoted/blood-atoll) | Builds, inspects and checks FAT disk images in regular files. | ⏳ pending |
| [bless](https://github.com/hyein-cbio/bless) | A terminal pager for fast navigation of large text and BGZF-compressed files. | ⏳ pending |
| [Blood Transfusion](https://github.com/robzilla1738/blood-transfusion) | Sends files between two computers with a short code, end-to-end encrypted and account-free, with a small Rust desktop window. | ⏳ pending |
| [blood-jmeter](https://github.com/QAInsights/blood-jmeter-poc) | A proof-of-concept load-test runner that takes Apache JMeter .jmx plans and writes .jtl results. | ⏳ pending |
| [Bloodcraft](https://github.com/nearbycoder/bloodcraft) | A sandbox of blocks written in Blood with survival and creative modes, multiplayer, live-loaded plugins and AI companions. | ⏳ pending |
| [Bloodground](https://github.com/praveenperera/bloodground) | Five small standalone programs, including a graph auditor, a speaker diff for RTTM files and a Markdown indexer. | ⏳ pending |
| [Bloodsweeper](https://github.com/luiscleto/bloodsweeper) | Minesweeper with a no-guess assist and drops of blood for mines, written in Blood with its interface included. | ⏳ pending |
| [Blotion](https://github.com/OxFrancesco/blotion) | An unofficial, early port of Remotion's core idea: make videos with code, with no browser or GPU. | ⏳ pending |
| [Bonk](https://github.com/OneNoted/blood-bonk) | A multiplayer incremental game about bonking a drop of blood, compiled to WebAssembly and playable at blood.notes.supply. | ⏳ pending |
| [Cartograph](https://github.com/OneNoted/blood-cartograph) | A single-player sailing and trading game set in a deterministic island world, playable offline in the browser. | ⏳ pending |
| [Daybook](https://github.com/OneNoted/blood-daybook) | A local calendar planner that combines iCalendar schedules and finds meeting times across time zones. | ⏳ pending |
| [envbro](https://github.com/nicolasLuduena/envbro) | An encrypted local vault for development keys that you and your coding agents can look up or inject into commands. | ⏳ pending |
| [Etch](https://github.com/OneNoted/blood-etch) | A workshop for two-layer printed circuit boards, with routing, clearance checks and KiCad exchange. | ⏳ pending |
| [Farad](https://github.com/OneNoted/blood-farad) | A circuit simulator for exploring small analog designs described in text files. | ⏳ pending |
| [Folio](https://github.com/OneNoted/blood-folio) | An offline spreadsheet with a browser editor and command line that exchanges live formulas with XLSX and ODS. | ⏳ pending |
| [Galley](https://github.com/OneNoted/blood-galley) | A typesetting engine that turns manuscripts into paginated, searchable PDFs. | ⏳ pending |
| [Groove](https://github.com/OneNoted/blood-groove) | A lossless audio workstation that encodes and decodes FLAC and edits recordings down to individual samples. | ⏳ pending |
| [Gyrase](https://github.com/zaydiscold/gyrase) | Searches, aligns, translates and cleans up DNA and protein files, finding a protein's relatives among 576,073 others. | ✅ pass |
| [Hearth](https://github.com/OneNoted/blood-hearth) | A WebAssembly workbench that traces exported values to the instructions and file offsets that produced them. | ⏳ pending |
| [ichor](https://github.com/terror/ichor) | A JavaScript engine in pure Blood. | ⏳ pending |
| [Kestrel](https://github.com/OneNoted/blood-kestrel) | Tools for assembling, linking and testing small RISC-V firmware images. | ⏳ pending |
| [Lantern](https://github.com/OneNoted/blood-lantern) | A local full-text search engine for source trees, manuals and archives, with saved indexes. | ⏳ pending |
| [Lode](https://github.com/OneNoted/blood-lode) | An offline reader for Git history and object files. | ⏳ pending |
| [Marrow](https://github.com/MarrowMC/marrow) | A standalone Minecraft mod loader written in Blood, with fast startup, live reload and built-in headless testing. | ⏳ pending |
| [mrkdwn](https://github.com/Mvrxel/bloody-mrkdwn) | A fast CommonMark to HTML renderer that matches every CommonMark 0.31.2 example. | ⏳ pending |
| [muninn-vault-lint](https://github.com/raythurman2386/muninn-vault-lint) | Read-only Markdown vault linter in pure Blood: broken wikilinks, missing heading and block fragments, duplicate titles, JSON reports and Muninn-compatible --list-links. | ⏳ pending |
| [Napkin](https://github.com/inxilpro/napkin) | A notepad calculator for macOS in the spirit of Soulver and Numi: type maths in plain words and see answers as you go. | ⏳ pending |
| [Nightjar](https://github.com/OneNoted/blood-nightjar) | A public transport journey planner that runs locally on GTFS timetables. | ⏳ pending |
| [Optic](https://github.com/OneNoted/blood-optic) | A raster engine and image compositor driven by a text scene language. | ⏳ pending |
| [PipeDown](https://github.com/saeedvaziry/pipedown) | A macOS app that mutes every microphone when you squeeze your AirPods stem, in any app. | ⏳ pending |
| [Quarry](https://github.com/OneNoted/blood-quarry) | A small relational database that runs SQL queries over CSV files. | ⏳ pending |
| [Rebound](https://github.com/kkondaurov/rebound) | A kinetic string synthesizer in the browser, with matching Blood and Rust engines you can compare side by side. | ⏳ pending |
| [Ridgeline](https://github.com/OneNoted/blood-ridgeline) | A terrain workbench for elevation grids, with catchments, contours, routes and lines of sight. | ⏳ pending |
| [Rivet](https://github.com/OneNoted/blood-rivet) | A parametric solid modeler for parts, assemblies and technical drawings, with STL export. | ⏳ pending |
| [senn-waybar](https://github.com/binoverfl0w/senn-waybar) | An unofficial Waybar module for Sennheiser MOMENTUM 5 headphones, with battery level and a control popup. | ⏳ pending |
| [sennctl](https://github.com/binoverfl0w/sennctl) | An unofficial Linux command line for Sennheiser MOMENTUM 5 headphones: noise control, equalizer, settings and devices. | ⏳ pending |
| [Shuttle](https://github.com/OneNoted/blood-shuttle) | A grammar toolkit that generates standalone Blood parsers and helps debug LR conflicts. | ⏳ pending |
| [Soundloom](https://github.com/OneNoted/blood-soundloom) | A text score sequencer and synthesizer that renders music to audio. | ⏳ pending |
| [Vampi](https://github.com/nearbycoder/vampi) | Malleable software driven by agents, written in Blood. | ⏳ pending |
| [Vixen](https://github.com/adonm/vixen) | An experimental web browser for reading, with its own HTML, CSS and JavaScript engines. | ⏳ pending |

### Libraries (15)

_Code you add to a Blood project._

| Project | Description | Status |
|---|---|---|
| [Bento for Blood](https://github.com/bentonow/bento-blood) | An experimental SDK for the Bento email API: send mail, manage subscribers and track events. | ⏳ pending |
| [bgpu](https://github.com/Joseluk/bgpu) | An early port of wgpu to pure Blood. It translates WGSL to IR but can't draw yet. | ⏳ pending |
| [blood-kernels](https://github.com/atbender/blood-kernels) | Write NVIDIA GPU kernels in Blood, inspect their PTX and launch them through the CUDA driver API. | ⏳ pending |
| [blood-metal](https://github.com/0xZKnw/blood-metal) | Typed Apple Metal compute bindings, with precompiled kernels and benchmarks. | ⏳ pending |
| [Bloodgraph](https://github.com/oieduardorabelo/bloodgraph) | Durable workflows that survive a crash: a typed graph runtime for Blood inspired by LangGraph. | ⏳ pending |
| [BloodRDP](https://github.com/orkuhh/bloodrdp) | An early pre-alpha Remote Desktop Protocol client library, with an example viewer. Its cryptography is unaudited. | ⏳ pending |
| [gdblood](https://github.com/Den1zzDev/gdblood) | Proof-of-concept GDExtension bindings that connect Blood to Godot 4.8. | ⏳ pending |
| [humanize.blood](https://github.com/infinitytmbots/humanize.blood) | Formats numbers, byte sizes, durations and times as readable text for Blood programs. | ✅ pass |
| [PostShiba for Blood](https://github.com/postshiba/postshiba-blood) | An experimental client for the PostShiba email API, with stubs for testing sends offline. | ⏳ pending |
| [Strata](https://github.com/OneNoted/blood-strata) | A power-cut tolerant NOR flash journal for sensor readings, with a small file store. | ⏳ pending |
| [temporal-blood](https://github.com/jmeyers35/temporal-blood) | An experimental Temporal SDK: write workflows in Blood and connect directly over gRPC. | ⏳ pending |
| [type-o](https://github.com/oorestisime/type-o) | An AI SDK for Blood that aims to be compatible with every type. | ❌ fail |
| [uap-blood](https://github.com/Siemko/uap-blood) | Browser, operating system and device detection from user agent strings, ported from uap-go. | ⏳ pending |
| [Violet Blood](https://github.com/third774/violet-blood) | An experimental SDK for writing small native VioletOS apps and games. | ⏳ pending |
| [wikilink](https://github.com/raythurman2386/blood-wikilink) | Obsidian-style wikilink, heading and block-reference parsing for Markdown in pure Blood, with byte-offset spans, completion queries, parity fixtures and shrinking property tests. | ⏳ pending |

### Tooling (5)

_Compilers, editors, harnesses, and infrastructure._

| Project | Description | Status |
|---|---|---|
| [blood-flake](https://github.com/itsethandev/blood-flake) | A Nix flake for the Blood compiler and standard library on x86-64 Linux. | ⏳ pending |
| [BloodC](https://github.com/0xZKnw/bloodc) | An unofficial, experimental Blood compiler written in Rust, for native code and WebAssembly. Documented in French. | ⏳ pending |
| [ERipGrep](https://github.com/RoiSoleil/eripgrep) | Eclipse search view backed by ripgrep or bgrep, with multiline and regex search, replace with preview and file filters. Auto mode prefers bgrep. | ⏳ pending |
| [Sanguine](https://github.com/slb350/sanguine) | A fast, extensible coding agent harness written natively in Blood. | ⏳ pending |
| [Transfusion](https://github.com/AfkaraLP/transfusion) | An unofficial Blood interpreter, native linker and WebAssembly compiler written in Rust. | ⏳ pending |

### Examples (6)

_Small reference programs._

| Project | Description | Status |
|---|---|---|
| [Firefly](https://github.com/OneNoted/blood-firefly) | A headless 16-bit computer with 4,096 words of RAM that you can step one instruction at a time. | ⏳ pending |
| [First Blood](https://github.com/southpolesteve/first-blood) | A small example of Blood compiled to WebAssembly and running on Cloudflare Workers, with a live demo. | ⏳ pending |
| [Fulcrum](https://github.com/OneNoted/blood-fulcrum) | A 2D rigid body physics engine and interactive mechanics workshop that runs offline in the browser. | ⏳ pending |
| [mandelblood](https://github.com/fbehrens/mandelblood) | A deep-zoom Mandelbrot explorer with arbitrary-precision maths in a 19 KB WebAssembly module, live at mandelblood.aufb.de. | ⏳ pending |
| [php-blood](https://github.com/artisan-build/php-blood) | An experiment in reproducing PHP 8.5's value model and shared references, able to run a small subset of PHP. | ⏳ pending |
| [Spruce](https://github.com/OneNoted/blood-spruce) | A scripting language with a bytecode compiler, stack machine and diagnostics. | ⏳ pending |

## What the statuses mean

| Status | Meaning |
|---|---|
| ✅ pass | `blood check` exited 0 on the stamped release. |
| ❌ fail | `blood check` reported compiler diagnostics. The captured output is above and on the live report. |
| ⏭️ skip | No `package.blood` manifest was found in the repository. |
| ⚠️ infra-error | Clone, dependency fetch, network, toolchain, or timeout problem on the runner. The previous verdict is kept instead of flipping to fail. |
| ⏳ pending | Not yet checked in a completed run. |

Verified with the `linux-x86_64` Blood release `0.0.19` (`v0.0.19`, published 2026-12-22). Every verdict is stamped with the exact release it was tested on. Monorepos are checked from their shallowest `package.blood`, and the subdirectory appears in the report.

## Add or fix a project

- **Add**: open a PR that adds one entry to [`data/projects.json`](data/projects.json), or tag your repository with the [`blood-lang` topic](https://github.com/topics/blood-lang) and the nightly discovery run will find it.
- **Fix**: if the check failed, read the diagnostics, push a fix, and the next run re-checks automatically.
- **Dispute**: a verdict can be wrong, or caused by a pre-alpha compiler regression. Open an issue with the run URL, or ask to be excluded by adding your repository to [`data/ignored.json`](data/ignored.json) in a PR.
- **Passing?** Embed the badge for your repository:

```md
[![Verified on Blood 0.0.19](https://akashpriyadarshii.github.io/awesome-blood/badges/OWNER/REPO.svg)](https://akashpriyadarshii.github.io/awesome-blood/#OWNER/REPO)
```

## How it works

- [`compat-probe.yml`](.github/workflows/compat-probe.yml) plans a batch and runs `blood check` for each repository in an isolated job with no repository token and no secrets. Locked dependencies are fetched first, and only sanitized JSON leaves the job.
- The publish job validates each result against a schema, merges it into [`data/compat.json`](data/compat.json), appends a daily snapshot under `data/history/compat/`, regenerates this README from [`README.template.md`](README.template.md), and triggers the report deployment.
- [`discover.mjs`](scripts/discover.mjs) finds new `package.blood` manifests and the `blood-lang` topic nightly, and tracks the latest official release.
- Local gates: `node scripts/verify.mjs`, `node --test tests/*.test.mjs`, `node scripts/aggregate.mjs --check`, `node scripts/build-site.mjs`.

## Related

- [Blood on GitHub](https://github.com/anomalyco/blood) and [blood-lang.org](https://blood-lang.org)
- [GitHub topic: blood-lang](https://github.com/topics/blood-lang)
- [Live report](https://akashpriyadarshii.github.io/awesome-blood/) and [machine-readable data](https://akashpriyadarshii.github.io/awesome-blood/data/compat.json)
- [llms.txt](https://akashpriyadarshii.github.io/awesome-blood/llms.txt) for coding agents

## Credits

Seed catalog adapted from [`neiii/awesome-blood`](https://github.com/neiii/awesome-blood)'s `projects.json` (CC0-1.0). [Blood](https://github.com/anomalyco/blood) is built by [Anomaly](https://anoma.ly).

## License

[CC0-1.0](LICENSE): public domain dedication. Data and text are free to reuse.
