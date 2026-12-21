# PoE2 characters dashboard

Source for the PoE2 characters dashboard (a Claude artifact) and the character analysis it runs.

- `analysis/` - the analysis guide (`SKILL.md`) and its Python scripts. They run on Windows, macOS or Linux, on a
  player's PC or in Claude's cloud, using [poe2brain](https://github.com/lifan-builds/poe2brain) and headless
  Path of Building. `scripts/engine.py` installs or updates the engine; the rest is listed in `SKILL.md`.
- `share/` - the copy kit (`COPY_GUIDE.md` and `manifest.json`) a friend's Claude follows to make or update their own copy;
  the live one is `data/team/copy_kit` in the dashboard.
- `src/` - the page's script, split by area. `python3 build.py` joins it into `dashboard/main.js`, the one script
  the page loads (it has to run as one script: the dashboard runs drawings between script tags).
- `dashboard/` - the dashboard page's files, as published (`asc_art.js` holds the class, ascendancy and unique-item picture links). `art.js` (item pictures from poe.ninja, which are the game's art) is left out of this public repository; the live dashboard keeps its own copy.

The live dashboard keeps its own copy of the analysis guide (`data/team/analysis_kit`), which is what the Analyse
button uses. This repository is the versioned source and backup.

## The downloadable version (`local/`)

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
