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
**83 of 83 checked on Blood `0.0.19`** · ✅ 52 pass · ❌ 7 fail · ⏭️ 2 skip · ⚠️ 22 infra-error

Last checked 2026-12-25. Up to 40 repositories are checked per run, so the curated catalog is covered every couple of days.
<!-- STATS:END -->

## Also checked

_Projects found by discovery that are not in the curated catalog yet._

| Repository | Status | Blood | Checked |
|---|---|---|---|
| [0xCydral/blood-anything](https://github.com/0xCydral/blood-anything)<br><sub>`examples/closest`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [acoyfellow/spore](https://github.com/acoyfellow/spore)<br><sub>`examples/blood-warden-wasm`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [aperturerobotics/starpc](https://github.com/aperturerobotics/starpc)<br><sub>`blood`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [arjaythedev/twelve-dollar-server-challenge](https://github.com/arjaythedev/twelve-dollar-server-challenge)<br><sub>`submissions/blood-iouring-oh-meh`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [cameronapak/bible-sdk](https://github.com/cameronapak/bible-sdk)<br><sub>`experiments/concordance`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [danieljvdm/dracula](https://github.com/danieljvdm/dracula) | ✅ pass | `0.0.19` | 2026-12-25 |
| [elianiva/quorum](https://github.com/elianiva/quorum)<br><sub>`packages/qmc`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [everruns/bashkit](https://github.com/everruns/bashkit)<br><sub>`examples/blood/bashkit`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [jamesward/easyracer](https://github.com/jamesward/easyracer)<br><sub>`blood-stdlib`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [nearbycoder/node-pirate](https://github.com/nearbycoder/node-pirate) | ✅ pass | `0.0.19` | 2026-12-25 |
| [ngutman/diskpulse](https://github.com/ngutman/diskpulse)<br><sub>`BloodCore`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [obviyus/pong](https://github.com/obviyus/pong) | ✅ pass | `0.0.19` | 2026-12-25 |
| [OpenAgentsInc/openagents](https://github.com/OpenAgentsInc/openagents)<br><sub>`apps/psionic-code-blood`</sub> | ✅ pass | `0.0.19` | 2026-12-25 |
| [jkindrix/blood](https://github.com/jkindrix/blood)<br><sub>`src/selfhost`</sub> | ❌ fail | `0.0.19` | 2026-12-25 |
| [mweinbach/agent-coworker](https://github.com/mweinbach/agent-coworker)<br><sub>`blood/aws_auth`</sub> | ❌ fail | `0.0.19` | 2026-12-25 |
| [luxus/bargain_poe2](https://github.com/luxus/bargain_poe2) | ⚠️ infra-error | `0.0.19` | 2026-12-25 |

<details>
<summary>❌ 7 failing on Blood 0.0.19: compiler output</summary>

<b>0xZKnw/bloodc</b> (`assembly`)

<pre>error: package.blood: dependency &#39;http&#39; is not a workspace member; add it to workspace.blood or specify a source (.Blood, .Git, .Path)</pre>

<b>AfkaraLP/transfusion</b> (`pkg/cli`)

<pre>[load] rejected duplicate_definition: `cli.UsageKind` is declared in std/cli/lib.blood and cli.blood (cli.blood) at cli.blood:11:1
  --&gt; cli.blood:11:1
   |
11 | enum cli.UsageKind {
12 |     Help,
13 |     Version,
14 |     Error(cli.Problem),
15 | }
[load] rejected duplicate_definition: `cli.Usage` is declared in std/cli/lib.blood and cli.blood (cli.blood) at cli.blood:18:1
  --&gt; cli.blood:18:1
   |
18 | struct cli.Usage {
19 |     kind: cli.UsageKind,
20 |     message: str,
21 | }
[load] rejected duplicate_definition: `cli.Command` is declared in std/cli/lib.blood and cli.blood (cli.blood) at cli.blood:24:1
  --&gt; cli.blood:24:1
   |
24 | struct cli.Command {
25 |     positional: bool = false,</pre>

<b>jkindrix/blood</b> (`src/selfhost`)

<pre>error: /tmp/blood-probe-micZFa/repo/src/selfhost/package.blood: 316:14: expected decimal integer with optional integer suffix</pre>

<b>MarrowMC/marrow</b>

<pre>[check] rejected trait_impl: no trait impl providing `view_of_mut` for `std.Box&lt;runtime.HostBridge&gt;` (runtime.RuntimeData) at packages/runtime/world.blood:5583:36 (expr 8)
    --&gt; packages/runtime/world.blood:5583:36
     |
5583 |         let b_sl84: [HostBridge] = std.Box.view_of_mut&lt;HostBridge&gt;(mut b_bx84)
[check] rejected trait_impl: no trait impl providing `view_of_mut` for `std.Box&lt;runtime.HostBridge&gt;` (runtime.RuntimeGpu) at packages/runtime/layers.blood:708:36 (expr 756)
   --&gt; packages/runtime/layers.blood:708:36
    |
708 |         let b_sl32: [HostBridge] = std.Box.view_of_mut&lt;HostBridge&gt;(mut b_bx32)
[check] rejected trait_impl: no trait impl providing `view_of_mut` for `std.Box&lt;runtime.HostBridge&gt;` (runtime.RuntimeHost) at packages/runtime/layers.blood:378:35 (expr 444)
   --&gt; packages/runtime/layers.blood:378:35
    |
378 |         let b_sl1: [HostBridge] = std.Box.view_of_mut&lt;HostBridge&gt;(mut b_bx1)
[check] rejected trait_impl: no trait impl providing `view_of_mut` for `std.Box&lt;runtime.HostBridge&gt;` (runtime.RuntimeSave) at packages/runtime/world.blood:5530:36 (expr 143)
    --&gt; packages/runtime/world.blood:5530:36
     |
5530 |         let b_sl79: [HostBridge] = std.Box.view_of_mut&lt;HostBridge&gt;(mut b_bx79)
[check] rejected trait_impl: no trait impl providing `view_of_mut` for `std.Box&lt;runtime.HostBridge&gt;` (runtime.RuntimeWorld) at packages/runtime/world.blood:2698:35 (expr 3029)
    --&gt; packages/runtime/world.blood:2698:35
     |
2698 |         let b_sl1: [HostBridge] = std.Box.view_of_mut&lt;HostBridge&gt;(mut b_bx1)</pre>

<b>mweinbach/agent-coworker</b> (`blood/aws_auth`)

<pre>error: vendor/psychoscript/blood/psychoscript: is not a directory inside the checkout</pre>

<b>OneNoted/blood-bonk</b>

<pre>[load] rejected syntax_error: expected literal type size (src/art/atlas.blood) at src/art/atlas.blood:7:17
 --&gt; src/art/atlas.blood:7:17
  |
7 |     hats: [Tile;HATS] = [Tile {};HATS]
[load] rejected syntax_error: expected literal type size (src/art/pets.blood) at src/art/pets.blood:9:22
 --&gt; src/art/pets.blood:9:22
  |
9 |     let colors: [u32;CREATURES] = [
[load] rejected syntax_error: expected literal type size (src/art/souvenirs.blood) at src/art/souvenirs.blood:62:22
  --&gt; src/art/souvenirs.blood:62:22
   |
62 | const LOOT: [Picture;SOUVENIRS] = trinkets()
[load] rejected syntax_error: expected literal type size (src/art/symbols.blood) at src/art/symbols.blood:395:24
   --&gt; src/art/symbols.blood:395:24
    |
395 | const ICONS: [Picture; SYMBOLS] = compile_icons()
[load] rejected syntax_error: expected `max_concurrency = N` (src/art/workroom.blood) at src/art/workroom.blood:385:5
   --&gt; src/art/workroom.blood:385:5
    |
385 |     scope(r, 258, 85)</pre>

<b>OxFrancesco/blotion</b>

<pre>error: pkg/svg: is not a directory inside the checkout</pre>

<sub>A failure can come from the project or from a pre-alpha compiler regression. Owners can ask for a re-check or removal in an issue.</sub>

</details>

**Contents:** [Apps](#apps-44) (44) · [Libraries](#libraries-21) (21) · [Tooling](#tooling-12) (12) · [Examples](#examples-6) (6) · [Statuses](#what-the-statuses-mean) · [Add or fix](#add-or-fix-a-project) · [How it works](#how-it-works)

## Catalog

### Apps (44)

_Programs people run._

| Project | Description | Status |
|---|---|---|
| [Apogee](https://github.com/OneNoted/blood-apogee) | A 3D mountain flight game about flying a mail courier, exported as a single offline HTML file. | ✅ pass |
| [Atoll](https://github.com/OneNoted/blood-atoll) | Builds, inspects and checks FAT disk images in regular files. | ⚠️ infra-error |
| [bless](https://github.com/hyein-cbio/bless) | A terminal pager for fast navigation of large text and BGZF-compressed files. | ✅ pass |
| [Blood Transfusion](https://github.com/robzilla1738/blood-transfusion) | Sends files between two computers with a short code, end-to-end encrypted and account-free, with a small Rust desktop window. | ✅ pass |
| [blood-jmeter](https://github.com/QAInsights/blood-jmeter-poc) | A proof-of-concept load-test runner that takes Apache JMeter .jmx plans and writes .jtl results. | ✅ pass |
| [Bloodcraft](https://github.com/nearbycoder/bloodcraft) | A sandbox of blocks written in Blood with survival and creative modes, multiplayer, live-loaded plugins and AI companions. | ✅ pass |
| [Bloodground](https://github.com/praveenperera/bloodground) | Five small standalone programs, including a graph auditor, a speaker diff for RTTM files and a Markdown indexer. | ✅ pass |
| [Bloodmark](https://github.com/Ness-alt/bloodmark) | Local-only Obsidian-style Markdown editor with wikilinks, backlinks, search and two switchable themes, built on Blood's ui and md packages. | ⏳ pending |
| [Bloodsweeper](https://github.com/luiscleto/bloodsweeper) | Minesweeper with a no-guess assist and drops of blood for mines, written in Blood with its interface included. | ✅ pass |
| [Blotion](https://github.com/OxFrancesco/blotion) | An unofficial, early port of Remotion's core idea: make videos with code, with no browser or GPU. | ❌ fail |
| [Bonk](https://github.com/OneNoted/blood-bonk) | A multiplayer incremental game about bonking a drop of blood, compiled to WebAssembly and playable at blood.notes.supply. | ❌ fail |
| [Cartograph](https://github.com/OneNoted/blood-cartograph) | A single-player sailing and trading game set in a deterministic island world, playable offline in the browser. | ⚠️ infra-error |
| [Daybook](https://github.com/OneNoted/blood-daybook) | A local calendar planner that combines iCalendar schedules and finds meeting times across time zones. | ⚠️ infra-error |
| [envbro](https://github.com/nicolasLuduena/envbro) | An encrypted local vault for development keys that you and your coding agents can look up or inject into commands. | ✅ pass |
| [Etch](https://github.com/OneNoted/blood-etch) | A workshop for two-layer printed circuit boards, with routing, clearance checks and KiCad exchange. | ⚠️ infra-error |
| [Farad](https://github.com/OneNoted/blood-farad) | A circuit simulator for exploring small analog designs described in text files. | ⚠️ infra-error |
| [Folio](https://github.com/OneNoted/blood-folio) | An offline spreadsheet with a browser editor and command line that exchanges live formulas with XLSX and ODS. | ⚠️ infra-error |
| [Galley](https://github.com/OneNoted/blood-galley) | A typesetting engine that turns manuscripts into paginated, searchable PDFs. | ⚠️ infra-error |
| [Groove](https://github.com/OneNoted/blood-groove) | A lossless audio workstation that encodes and decodes FLAC and edits recordings down to individual samples. | ✅ pass |
| [Gyrase](https://github.com/zaydiscold/gyrase) | Searches, aligns, translates and cleans up DNA and protein files, finding a protein's relatives among 576,073 others. | ✅ pass |
| [Hearth](https://github.com/OneNoted/blood-hearth) | A WebAssembly workbench that traces exported values to the instructions and file offsets that produced them. | ⚠️ infra-error |
| [ichor](https://github.com/terror/ichor) | A JavaScript engine in pure Blood. | ✅ pass |
| [Kestrel](https://github.com/OneNoted/blood-kestrel) | Tools for assembling, linking and testing small RISC-V firmware images. | ⚠️ infra-error |
| [Lantern](https://github.com/OneNoted/blood-lantern) | A local full-text search engine for source trees, manuals and archives, with saved indexes. | ⚠️ infra-error |
| [Lode](https://github.com/OneNoted/blood-lode) | An offline reader for Git history and object files. | ⚠️ infra-error |
| [Mark of Blood](https://github.com/blood-grimoire/mark-of-blood) | A Stdio-only provenance stamper written in Blood that adds an FNV-1a checksum mark naming its handler to a document and verifies it later. | ⏳ pending |
| [Marrow](https://github.com/MarrowMC/marrow) | A standalone Minecraft mod loader written in Blood, with fast startup, live reload and built-in headless testing. | ❌ fail |
| [mrkdwn](https://github.com/Mvrxel/bloody-mrkdwn) | A fast CommonMark to HTML renderer that matches every CommonMark 0.31.2 example. | ✅ pass |
| [muninn-vault-lint](https://github.com/raythurman2386/muninn-vault-lint) | Read-only Markdown vault linter in pure Blood: broken wikilinks, missing heading and block fragments, duplicate titles, JSON reports and Muninn-compatible --list-links. | ✅ pass |
| [Napkin](https://github.com/inxilpro/napkin) | A notepad calculator for macOS in the spirit of Soulver and Numi: type maths in plain words and see answers as you go. | ✅ pass |
| [Nightjar](https://github.com/OneNoted/blood-nightjar) | A public transport journey planner that runs locally on GTFS timetables. | ⚠️ infra-error |
| [Optic](https://github.com/OneNoted/blood-optic) | A raster engine and image compositor driven by a text scene language. | ⚠️ infra-error |
| [PipeDown](https://github.com/saeedvaziry/pipedown) | A macOS app that mutes every microphone when you squeeze your AirPods stem, in any app. | ✅ pass |
| [Quarry](https://github.com/OneNoted/blood-quarry) | A small relational database that runs SQL queries over CSV files. | ⚠️ infra-error |
| [Rebound](https://github.com/kkondaurov/rebound) | A kinetic string synthesizer in the browser, with matching Blood and Rust engines you can compare side by side. | ✅ pass |
| [Ridgeline](https://github.com/OneNoted/blood-ridgeline) | A terrain workbench for elevation grids, with catchments, contours, routes and lines of sight. | ✅ pass |
| [Rivet](https://github.com/OneNoted/blood-rivet) | A parametric solid modeler for parts, assemblies and technical drawings, with STL export. | ✅ pass |
| [Scent of Blood](https://github.com/blood-grimoire/scent-of-blood) | A Stdio-only secret scanner written in Blood that reports secret-shaped patterns by line, column and kind without echoing the matched text. | ⏳ pending |
| [senn-waybar](https://github.com/binoverfl0w/senn-waybar) | An unofficial Waybar module for Sennheiser MOMENTUM 5 headphones, with battery level and a control popup. | ✅ pass |
| [sennctl](https://github.com/binoverfl0w/sennctl) | An unofficial Linux command line for Sennheiser MOMENTUM 5 headphones: noise control, equalizer, settings and devices. | ✅ pass |
| [Shuttle](https://github.com/OneNoted/blood-shuttle) | A grammar toolkit that generates standalone Blood parsers and helps debug LR conflicts. | ✅ pass |
| [Soundloom](https://github.com/OneNoted/blood-soundloom) | A text score sequencer and synthesizer that renders music to audio. | ⚠️ infra-error |
| [Vampi](https://github.com/nearbycoder/vampi) | Malleable software driven by agents, written in Blood. | ✅ pass |
| [Vixen](https://github.com/adonm/vixen) | An experimental web browser for reading, with its own HTML, CSS and JavaScript engines. | ⚠️ infra-error |

### Libraries (21)

_Code you add to a Blood project._

| Project | Description | Status |
|---|---|---|
| [Bento for Blood](https://github.com/bentonow/bento-blood) | An experimental SDK for the Bento email API: send mail, manage subscribers and track events. | ✅ pass |
| [bgpu](https://github.com/Joseluk/bgpu) | An early port of wgpu to pure Blood. It translates WGSL to IR but can't draw yet. | ✅ pass |
| [blood-contrib](https://github.com/yuseferi/blood-contrib) | Community packages for Blood in one repository that takes pull requests. | ⏳ pending |
| [blood-kernels](https://github.com/atbender/blood-kernels) | Write NVIDIA GPU kernels in Blood, inspect their PTX and launch them through the CUDA driver API. | ✅ pass |
| [blood-metal](https://github.com/0xZKnw/blood-metal) | Typed Apple Metal compute bindings, with precompiled kernels and benchmarks. | ✅ pass |
| [Bloodgraph](https://github.com/oieduardorabelo/bloodgraph) | Durable workflows that survive a crash: a typed graph runtime for Blood inspired by LangGraph. | ⚠️ infra-error |
| [BloodRDP](https://github.com/orkuhh/bloodrdp) | An early pre-alpha Remote Desktop Protocol client library, with an example viewer. Its cryptography is unaudited. | ⚠️ infra-error |
| [blu](https://github.com/cortesi/blu) | An embeddable Luau runtime written in Blood, with a type checker, bytecode compiler and virtual machine. | ⏳ pending |
| [bsoup](https://github.com/dallas-ng/bsoup) | A port of Python's Beautiful Soup that parses, searches, edits and prints HTML, even when it is broken. | ⏳ pending |
| [gdblood](https://github.com/Den1zzDev/gdblood) | Proof-of-concept GDExtension bindings that connect Blood to Godot 4.8. | ✅ pass |
| [html-sanitizer.blood](https://github.com/distortriver/html-sanitizer.blood) | Cleans untrusted HTML against an allowlist to prevent XSS. | ⏳ pending |
| [humanize.blood](https://github.com/infinitytmbots/humanize.blood) | Formats numbers, byte sizes, durations and times as readable text for Blood programs. | ✅ pass |
| [libphonenumber.blood](https://github.com/distortriver/libphonenumber.blood) | A port of Google's libphonenumber that parses, validates and formats phone numbers of every country. | ⏳ pending |
| [PostShiba for Blood](https://github.com/postshiba/postshiba-blood) | An experimental client for the PostShiba email API, with stubs for testing sends offline. | ✅ pass |
| [Strata](https://github.com/OneNoted/blood-strata) | A power-cut tolerant NOR flash journal for sensor readings, with a small file store. | ⚠️ infra-error |
| [telegram-bot.blood](https://github.com/distortriver/telegram-bot.blood) | A Telegram Bot API library with every method and type, long polling, webhooks and file uploads. | ⏳ pending |
| [temporal-blood](https://github.com/jmeyers35/temporal-blood) | An experimental Temporal SDK: write workflows in Blood and connect directly over gRPC. | ✅ pass |
| [type-o](https://github.com/oorestisime/type-o) | An AI SDK for Blood that aims to be compatible with every type. | ✅ pass |
| [uap-blood](https://github.com/Siemko/uap-blood) | Browser, operating system and device detection from user agent strings, ported from uap-go. | ✅ pass |
| [Violet Blood](https://github.com/third774/violet-blood) | An experimental SDK for writing small native VioletOS apps and games. | ✅ pass |
| [wikilink](https://github.com/raythurman2386/blood-wikilink) | Obsidian-style wikilink, heading and block-reference parsing for Markdown in pure Blood, with byte-offset spans, completion queries, parity fixtures and shrinking property tests. | ✅ pass |

### Tooling (12)

_Compilers, editors, harnesses, and infrastructure._

| Project | Description | Status |
|---|---|---|
| [Blood Grimoire](https://github.com/blood-grimoire/grimoire) | An MCP server and registry book of small capability-jailed Blood programs (spells) that agents can list, inspect and run inside declared limits. | ⏳ pending |
| [blood-actionlint](https://github.com/yuseferi/blood-actionlint) | Checks GitHub Actions workflow files, with actionlint's messages. | ⏳ pending |
| [blood-flake](https://github.com/itsethandev/blood-flake) | A Nix flake for the Blood compiler and standard library on x86-64 Linux. | ⏭️ skip |
| [blood-hadolint](https://github.com/yuseferi/blood-hadolint) | Finds common mistakes in Dockerfiles, using hadolint's rule codes. | ⏳ pending |
| [blood-load](https://github.com/yuseferi/blood-load) | Load-tests an HTTP server and reports requests per second, latency percentiles and errors. | ⏳ pending |
| [blood-lychee](https://github.com/yuseferi/blood-lychee) | Finds broken links between files and headings in Markdown, without using the network. | ⏳ pending |
| [blood-repocheck](https://github.com/yuseferi/blood-repocheck) | Checks workflows, Dockerfiles and Markdown links of a repository in one run. | ⏳ pending |
| [blood-watchexec](https://github.com/yuseferi/blood-watchexec) | Runs a command again whenever files change, and restarts servers. | ⏳ pending |
| [BloodC](https://github.com/0xZKnw/bloodc) | An unofficial, experimental Blood compiler written in Rust, for native code and WebAssembly. Documented in French. | ❌ fail |
| [ERipGrep](https://github.com/RoiSoleil/eripgrep) | Eclipse search view backed by ripgrep or bgrep, with multiline and regex search, replace with preview and file filters. Auto mode prefers bgrep. | ⏭️ skip |
| [Sanguine](https://github.com/slb350/sanguine) | A fast, extensible coding agent harness written natively in Blood. | ✅ pass |
| [Transfusion](https://github.com/AfkaraLP/transfusion) | An unofficial Blood interpreter, native linker and WebAssembly compiler written in Rust. | ❌ fail |

### Examples (6)

_Small reference programs._

| Project | Description | Status |
|---|---|---|
| [Firefly](https://github.com/OneNoted/blood-firefly) | A headless 16-bit computer with 4,096 words of RAM that you can step one instruction at a time. | ⚠️ infra-error |
| [First Blood](https://github.com/southpolesteve/first-blood) | A small example of Blood compiled to WebAssembly and running on Cloudflare Workers, with a live demo. | ✅ pass |
| [Fulcrum](https://github.com/OneNoted/blood-fulcrum) | A 2D rigid body physics engine and interactive mechanics workshop that runs offline in the browser. | ✅ pass |
| [mandelblood](https://github.com/fbehrens/mandelblood) | A deep-zoom Mandelbrot explorer with arbitrary-precision maths in a 19 KB WebAssembly module, live at mandelblood.aufb.de. | ✅ pass |
| [php-blood](https://github.com/artisan-build/php-blood) | An experiment in reproducing PHP 8.5's value model and shared references, able to run a small subset of PHP. | ✅ pass |
| [Spruce](https://github.com/OneNoted/blood-spruce) | A scripting language with a bytecode compiler, stack machine and diagnostics. | ⚠️ infra-error |

## What the statuses mean

| Status | Meaning |
|---|---|
| ✅ pass | `blood check` exited 0 on the stamped release. |
| ❌ fail | `blood check` reported compiler diagnostics. The captured output is above and on the live report. |
| ⏭️ skip | No `package.blood` manifest was found in the repository. |
| ⚠️ infra-error | Clone, dependency fetch, network, toolchain, or timeout problem on the runner. The previous verdict is kept instead of flipping to fail. |
| ⏳ pending | Not yet checked in a completed run. |

Verified with the `linux-x86_64` Blood release `0.0.23` (`v0.0.23`, published 2026-12-25). Every verdict is stamped with the exact release it was tested on. Monorepos are checked from their shallowest `package.blood`, and the subdirectory appears in the report.

## Add or fix a project

- **Add**: open a PR that adds one entry to [`data/projects.json`](data/projects.json), or tag your repository with the [`blood-lang` topic](https://github.com/topics/blood-lang) and the nightly discovery run will find it.
- **Fix**: if the check failed, read the diagnostics, push a fix, and the next run re-checks automatically.
- **Dispute**: a verdict can be wrong, or caused by a pre-alpha compiler regression. Open an issue with the run URL, or ask to be excluded by adding your repository to [`data/ignored.json`](data/ignored.json) in a PR.
- **Passing?** Embed the badge for your repository:

```md
[![Verified on Blood 0.0.23](https://awesome-blood.pages.dev/badges/OWNER/REPO.svg)](https://awesome-blood.pages.dev/#OWNER/REPO)
```

## How it works

- [`compat-probe.yml`](.github/workflows/compat-probe.yml) plans a batch and runs `blood check` for each repository in an isolated job with no repository token and no secrets. Locked dependencies are fetched first, and only sanitized JSON leaves the job.
- The publish job validates each result against a schema, merges it into [`data/compat.json`](data/compat.json), appends a daily snapshot under `data/history/compat/`, regenerates this README from [`README.template.md`](README.template.md), and triggers the report deployment.
- [`discover.mjs`](scripts/discover.mjs) finds new `package.blood` manifests and the `blood-lang` topic nightly, and tracks the latest official release.
- Local gates: `node scripts/verify.mjs`, `node --test tests/*.test.mjs`, `node scripts/aggregate.mjs --check`, `node scripts/build-site.mjs`.

## Related

- [Blood on GitHub](https://github.com/anomalyco/blood) and [blood-lang.org](https://blood-lang.org)
- [GitHub topic: blood-lang](https://github.com/topics/blood-lang)
- [Live report](https://awesome-blood.pages.dev/) and [machine-readable data](https://awesome-blood.pages.dev/data/compat.json)
- [llms.txt](https://awesome-blood.pages.dev/llms.txt) for coding agents

## Credits

Seed catalog adapted from [`neiii/awesome-blood`](https://github.com/neiii/awesome-blood)'s `projects.json` (CC0-1.0). [Blood](https://github.com/anomalyco/blood) is built by [Anomaly](https://anoma.ly).

## License

[CC0-1.0](LICENSE): public domain dedication. Data and text are free to reuse.
