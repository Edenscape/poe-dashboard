# PoE2 characters dashboard

Source for the PoE2 characters dashboard (a Claude artifact) and the character analysis it runs.

- `analysis/` - the analysis guide (`SKILL.md`) and its Python scripts. They run on Windows, macOS or Linux, on a
  player's PC or in Claude's cloud, using [poe2brain](https://github.com/lifan-builds/poe2brain) and headless
  Path of Building. `scripts/engine.py` installs or updates the engine; the rest is listed in `SKILL.md`.
- `share/` - the copy kit (`COPY_GUIDE.md` and `manifest.json`) a friend's Claude follows to make or update their own copy;
  the live one is `data/team/copy_kit` in the dashboard.
- `src/` - the page's script, split by area. `python3 build.py` joins it into `dashboard/main.js`, the one script
  the page loads (it has to run as one script: the dashboard runs drawings between script tags).
- `dashboard/` - the dashboard page's files, as published (`asc_art.js` holds the picture links: classes, ascendancies and the game's icon for every gear base and unique, made by `local/tools/art.py`). The item pictures are game art and are not in this repository: the live dashboard has them uploaded, the download links to RePoE's export of the game files.

The live dashboard keeps its own copy of the analysis guide (`data/team/analysis_kit`), which is what the Analyse
button uses. This repository is the versioned source and backup.

## Get it (Windows)

Download **PoE2-Dashboard.exe** from the [latest release](https://github.com/Edenscape/poe-dashboard/releases/latest)
and open it. There is nothing to install. The app is not code-signed, so the first time Windows may say it protected
your PC: press **More info**, then **Run anyway**.

Characters are saved in `%LOCALAPPDATA%\PoE2 Dashboard\characters`. The deep analysis runs on your own Claude (desktop
app): one button opens it with the request written, and the result loads by itself. Updates install from a button in the app.

## The desktop app (`app/`)

A small Go program that shows the same page as the zip in its own window (WebView2) and adds what a page cannot do.

- `server.go`: serves the embedded page on 127.0.0.1 with a one-time key; saves characters as files; the hand-off to
  Claude in `%USERPROFILE%\PoE2 Dashboard` (`claude-kit/`, `analyses/<id>/request.json`, `progress.json`, `result.json`).
- `update.go`: updates from this repository's latest release, checked against GitHub's SHA-256.
- `os_windows.go`: the window, links, installed-tool checks. `local/app.js`: what the page does differently in the app.
- Build: `app/build.sh` makes `app/PoE2-Dashboard.exe`. Try it without Windows: `go run . --serve` in `app/`.
- Release: set `local/version.json`, then push a tag of the same version. `release.yml` builds, opens the app on a
  Windows machine to check it, and publishes.

## The browser version, a zip (`local/`)

A plain folder anyone can download: open `index.html`, no Claude account or artifact needed. It starts blank, and
each player's characters are saved in their own browser.

- `local/runtime.js` stands in for the Claude Data artifact (`dash`, `claude.use('db')`): datasets come from bundled
  files, the store is the browser's IndexedDB, drawings run as in the artifact. The page code in `src/` runs unchanged.
- `local/local.js` is what differs in the download: no owner or copies; Analyse runs `local/analyse.js` (the basic
  check in the page: Path of Building's exported numbers, caps, attributes, Spirit, rule-based trade searches within the
  budget) and offers the deep analysis, which the player's own Claude runs with `claude-kit/` (this `analysis/` folder
  plus `local/DEEP_ANALYSIS.md`) and the player imports; update notice; backup and restore.
- `local/data/` holds the bundled data: crafting data, passive tree, gem table (`tools/gems.py`, from poe2brain), trade
  stat ids (`tools/trade_ids.py`), prices (`tools/prices.py`, poe.ninja).
- Build: `python3 local/build_download.py --zip` makes `dist/PoE2 Dashboard/` and the zip.
- `.github/workflows/prices.yml` refreshes prices nightly; `release.yml` builds the zip and attaches it to a release
  when a `v*` tag is pushed. The update notice reads `local/version.json` on `main`. Both reach players only while the
  repository is public.
