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
