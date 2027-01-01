# Exile Desk

A dashboard for Path of Exile 2: your characters and what to upgrade next, a crafting advisor, and farming strats. This is the source of the Windows app, of its live version (a Claude artifact) and of the character
analysis both run. It was called PoE2 Dashboard until 31 Dec 2026; the repository keeps its address, as installed apps update from it.
Where the project stands and what is next: `HANDOFF.md`. How each part works and what is left to do in it: `docs/`.

- `analysis/` - the analysis guide (`SKILL.md`) and its Python scripts. They run on Windows, macOS or Linux, on a
  player's PC or in Claude's cloud, using [poe2brain](https://github.com/lifan-builds/poe2brain) and headless
  Path of Building. `scripts/engine.py` installs the engine, on the versions named in `references/engine.json` (`local/tools/pin.py` moves them); the rest is listed in `SKILL.md`.
- `src/` - most of the page's script, split by area. `python3 build.py` joins it into `dashboard/main.js` and
  `dashboard/more.js` (it has to run as one script: the dashboard runs drawings between script tags). It needs
  [terser](https://terser.org) to fit the 256 KB a stored file may have: `npm install -g terser@5.51.4`.
  `src/craft_app.js` is the crafting page: the same build writes `dashboard/craft_app.js` from it without comments and spacing.
- `dashboard/` - the page's files, as published. `live.js` (live figures, Try changes, the Ask box, What's new, mod tier
  labels), `craft_engine.js`, `craft_data.js`, `strats*.js`, `index.html` and the stylesheets are edited here directly. `asc_art.js` holds the
  picture links: classes, ascendancies and the game's icon for every gear base and unique, made by `local/tools/art.py` (sizes: `docs/page.md`, Pictures).
  The item pictures are game art and are not in this repository: the live dashboard has them uploaded, the app links to
  RePoE's export of the game files.
  `pics.js` and `pics.css` draw the pictures and symbols on every other screen. Gem, passive and map-item pictures come
  from `local/tools/skill_art.py`, which packs them into sheets: the release build runs it for the app, and for the live
  dashboard upload the sheets, then run it with `--live urls.json` to write `pics_data.js`, for `publish.py --pics` (neither is in this repository).
- `dashboard/look.css` (loaded last) and `src/frost.js` make the refined look: the frosted menu and character column over the class art, and the
  Overview. The frost colours come from `local/tools/frost.py`; run it again when the class art changes. `dashboard/font.css` holds the font, TeX Gyre Heros (a free Helvetica).
- `app/` and `local/` - the Windows app that shows the same page (below).

**Publishing to the live dashboard:** one command makes every part, says where each goes and names what is behind `main`: `python3 local/tools/publish.py <out> <saved reads>`. Only a Claude chat can reach the live
dashboard, so the chat saves what is there first and writes what the command lists in `<out>/publish.json`; the steps are at the top of the script. Do it after the push, as it only lists what is on `main`, and run it again afterwards: done when it says
LEVEL. The parts: the page files, the analysis guide, the levelling plans, the crafting and tree data, and the change log (one document an entry, under the same id). The three price files are left to the morning copy.

It makes them with `local/tools/live_fold.py` and `live_kit.py`. The live dashboard does not load page files added after it was first set up, so the first folds the picture files into `asc_art.js`, `main.js` and `page.css`, which it does load
(22 Dec 2026: a separate `pics.js` stopped the page with "pic is not defined").

The live dashboard is the author's own and private. Everyone else uses the Windows app. Both are built from the same files,
so a change to the page goes to both: publish `dashboard/` to the live dashboard, and release a version of the app.

The live dashboard keeps its own copy of the analysis guide (`data/team/analysis_kit`), which is what the Analyse
button uses. This repository is the versioned source and backup. The guide tells Claude to clone this repository first and run
the app's own analysis (`analysis/scripts/live_run.py`), so the stored copy is the fallback.

## Get it (Windows)

Download **Exile-Desk.exe** from the [latest release](https://github.com/Edenscape/poe-dashboard/releases/latest)
and open it. There is nothing to install. (**PoE2-Dashboard.exe** beside it is the same file: copies from before the new name update from that.) The app is not code-signed, so the first time Windows may say it protected
your PC: press **More info**, then **Run anyway**.

Characters are saved in `%LOCALAPPDATA%\Exile Desk\characters` (in `PoE2 Dashboard` for whoever had the app before the new name: nothing is moved). The app runs the deep analysis by
itself (it needs Git and uv, which Settings installs) and needs no Claude; your own Claude (desktop app) can go over the result, or do
it instead. How long each step of an analysis took is in
`%USERPROFILE%\poe2-analysis\runs\<id>\timing.log` (steps done twice are marked AGAIN). The time left
on the progress bar is worked out from those logs and from how far the measuring is (`app/eta.go`). Updates install from a button in the app.

## The desktop app (`app/`)

A small Go program that shows the page in its own window (WebView2) and adds what a page cannot do. Windows only: there is no
browser version any more (the zip ended with 2026.12.22.4).

- `server.go`: serves the embedded page on 127.0.0.1 with a one-time key; saves characters as files; the hand-off to
  Claude in `%USERPROFILE%\Exile Desk` (or `PoE2 Dashboard`, as above; `claude-kit/`, `analyses/<id>/request.json`, `progress.json`, `result.json`).
  Check the weights (`/api/weights`, `analysis/scripts/reweigh.py`, `wtBox` in `local/app.js`): the whole choosing again with each of
  our own weights moved, for a character the app analysed; the result is kept with the character.
  An item pasted under Check an item (`/api/item`, `analysis/scripts/measure_item.py`, `itemMeasured` in `local/app.js`): measured whole on the build of the last
  analysis, in the place of the page's own sum; the live dashboard has only the sum.
- `eta.go`: how much longer an analysis takes; `eta_test.go` replays a real run against it.
- `filter.go`: the loot filters in the game's folder, and a copy of one with the crafting page's rules on top (the player's own
  file is never written to). The rules themselves are made in `src/craft_app.js` from the engine's base tiers.
- `update.go`: updates from this repository's latest release, checked against GitHub's SHA-256.
- `os_windows.go`: the window, links, installed-tool checks. `local/app.js`: what the page does differently in the app. `local/seen.js`: what it saw work while playing.
- Build: `app/build.sh` makes `app/Exile-Desk.exe`, and the same file as `PoE2-Dashboard.exe`. Try it without Windows: `go run . --serve` in `app/`.
- Try a build before releasing it: Actions > Release > Run workflow on `main` (it releases nothing), then that run > Artifacts > `download`, and go through
  `docs/release-test.md`. Or tick *Set as a pre-release* on the
  release: apps are only offered the latest full release.
- Release, at most once a day: set `local/version.json` (version, date, notes), add what is new to `local/data/changelog.json` (with a `short` line on the headline changes; dated just before
  the release: players see the entries newer than their last visit), push to `main`, then push a tag of the same version.
  `release.yml` builds, goes through every page of the app in its own window on a Windows machine (`tools/window_test.py`), and publishes only if that passes. Apps already out there offer the update.

## What the app adds to the page (`local/`)

- `runtime.js` stands in for the Claude Data artifact (`dash`, `claude.use('db')`): datasets come from bundled files, saved
  documents go to the app, drawings run as in the artifact. The page code runs unchanged.
- `local.js` and `app.js` are what differs in the app: no owner; Analyse saves the quick result (`dashboard/quick.js`, worked out in the page: Path of
  Building's exported numbers, caps, attributes, Spirit, rule-based trade searches within the budget) and offers the deep
  analysis with `claude-kit/` (this `analysis/` folder plus `DEEP_ANALYSIS.md`). The app runs it alone (`ahead.py` measures, `autoplan.py`
  picks by rules, measures every pick and writes it up; test: `local/tools/test_auto.py`, which also holds every run to the rules that hold for any build, and to the known answers in a request's `expect`; `local/tools/test_units.py` checks in seconds, with no Path of Building, that faults found on other classes stay fixed and that nothing of the author's is in the app) or the player's own Claude does; picking
  Path of Building saves; setup; updates; backup and restore.
- `data/sample.json` is the sample character of the first screen, an invented build with a finished analysis (`tools/make_sample.py`).
- `data/` holds the bundled data: crafting data, passive tree, mod tiers (`analysis/scripts/tier_table.py`), gem table
  (`tools/gems.py`, from poe2brain), trade stat ids (`tools/trade_ids.py`), prices (`tools/prices.py`, poe.ninja), change log.
  `price_days.json` is the last four weeks of currency prices: `tools/price_moves.py` works out from it what rose and fell (Strats > Prices). It is not in the app, the answer is (`moves` in `cr_prices.json`).
- `.github/workflows/checks.yml` runs the quick checks on every push, and beside them the crafting checks of `tools/known/` (7 minutes).
- `tools/refresh.py` checks everything against the game as it is now, after a patch, in a new league or on request: it runs the data scripts in order on a
  copy and compares, and says which hand-written rules (`tools/rules.json`) have lost their ground since they were last looked at (`tools/seen.json`).
- `build_download.py` puts all of it in `app/web`; `app/build.sh` runs it.
- `.github/workflows/prices.yml` refreshes the prices nightly, with what rose or fell in the week, and with them the currency per hour of the Strats tabs (`tools/earn.py`, from the guide pages; `data/earn_hand.json` holds what is still typed in). The app reads them from `main` when it opens, and a scheduled task
  copies them into the live dashboard each morning. This works only while the repository is public.
