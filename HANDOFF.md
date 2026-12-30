# Handoff

Where the project stands. **One page, read by every chat:** what is finished goes out of here. History is in `git log` and the change log; how a part works, our own figures, what was not tested
and what was not done are in the file of its area. Read only the one you change:

| Area | File |
|---|---|
| The page: look, one version of each page, guidance, track record, Home, quick result, item card, tree marks, room left in each file, dead code | `docs/page.md` |
| Crafting advisor, Step by step, the box over the game | `docs/crafting.md` |
| The analysis: plan, track record, why a plan changed, passives, defence, conditions, mapping score, Waystones | `docs/analysis.md` |
| Strats and currency per hour | `docs/strats.md` |
| Levelling plans for a new character | `docs/levelling.md` |
| Data, "still relevant?", good mods, reading poe.ninja, faults in the tests | `docs/data.md` |
| What only the Windows app has | `docs/app.md` |
| The owner's short test before a release | `docs/release-test.md` |

Last updated: 30 Dec 2026, after the Flux orbs, Astrid's Creativity and Liquid Emotions.

## Released
- Latest release: **2026.12.30.2** (tag on `ff58844`, 30 Dec 2026).
- **At most one release a day** (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Before each one the owner
  does the short test in `docs/release-test.md`, on the build from Actions.
- **Not released yet:** the light mode (30 Dec 2026; it changes `app/` too: the title bar), Blazing, Chilling and Crackling Flux, Astrid's Creativity, Liquid Emotions on jewels. `local/version.json` still has the last release's version and notes: set both before the next one.
- **Before a release** that changes `analysis/`: Actions > Deep analysis on Windows, and wait for it (about 45 minutes; it can stand in a queue as long). Last passed whole on 30 Dec 2026 (run 52624233636, on `ff58844`):
  needed again once `analysis/` changes. It does not run the levelling planner (`levelplan.py`).
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to `main` work). The owner does it: GitHub > Releases > Draft a new
  release > tag `v` + the version in `local/version.json`, on `main` > Publish. A link to `releases/new` with `tag`, `target`, `title` and `body` filled in saves him the typing (Save draft is on that page).
- The live dashboard has the same page files as `main` and the current stored analysis guide (29 Dec 2026). Its prices copy (which carries the good mods) follows `main` each morning.

## In progress
One page or part per chat.
- **Faults and loose ends:**
  - Good mods rest on a thin read of this league: a new one is under way, about six visits (`docs/data.md`; how far it is: `redo` in `local/data/worn_counts.json`).

## Next
1. **"Better than yours?" in the box over the game** (Windows app, `docs/crafting.md`, `docs/app.md`): the box says craft or vendor only. A copied drop is also held against the piece the main character wears in that slot,
   with one line when it is worth a look. The measuring is there (`/api/item`, Check an item: `docs/analysis.md`, Whole items). Craft or vendor must not wait for it, and stays for profit only. To settle: a character with no analysis
   to measure on, and an estimate said to be one.
2. **Rising or falling prices** (`docs/data.md`): keep a few weeks of the nightly prices in a small file of its own (`prices.py`, `prices.yml`) and show which currencies and omens move. Older nights are in the git history of
   `cr_prices.json`. To settle: how much is a move and not noise, thinly traded things, and what it says until there are enough days. It says what moved, not what will.
3. **A saved levelling plan says when it is old** (`docs/levelling.md`): a line on a plan made before the game's last patch or in another league, with a way to make the acts that are left again. A plan already has `made`, `league` and
   `pv`. What was ticked stays.
4. **Levelling plans, followed in the game (waits for the owner to play one)** (`docs/levelling.md`): one plan played through, and what it got wrong corrected. After a new league: `top_builds.json` and the trees of the Ascendancies that say "Path of Building only"
   (`local/tools/level_trees.py`), and the job on GitHub makes the plans again.

After that nothing is next until the owner picks: In progress, Optional, or a "Not done" in `docs/`.
The aim behind all of it: advice the owner does not have to doubt. A suggestion is backed by top players and a measured Path of Building number, shows its reason and what it costs, and stays the same
from one run to the next.

Optional, when the owner asks for it:
- **Ready-made goals from real combinations:** `local/data/high.json` has the mods top players wear together (High-end items, `docs/crafting.md`). It could replace the rules in `readyGoals`; the buttons would stay the same.
- **A better name for the app.** "Poe Dashboard" does not say Path of Exile 2 and undersells the crafting advisor. Ideas: Exile Desk (suggested), Atlas Bench, Waystone, or just PoE2 Dashboard. The owner
  picks first. A rename touches the page title, the Windows app's name and installer, the README and maybe the repository.
- **For new players.** What would stop them (from a read of the code, no new player asked): a build only gets in as a Path of Building code, the unsigned app and Git and uv to install, a long analysis,
  crafting for profit only. Left to do: what the first analysis can show before it is whole.

Dropped: character import (it needs a client ID from Grinding Gear Games).

## Undecided
- A Path of Exile 1 version: the same dashboard or a separate one.

## Decisions to keep
- **Look:** dark or light, as the device is unless Settings says otherwise, with a changeable accent (Ivory unless changed), in the refined look: glass only over a picture, plain pages held together by space (a line only starts a new part), one filled button a page (the next step), Helvetica in two weights. A gain is plain and a loss is red. Minimalist, little text, pictures where possible. One version of
  each page: what to do is open, the depth is closed under it, and Open everything opens it all. It has to work on a phone and a PC.
- **Crafting:** for profit, not for the player's own characters. Mods, base and odds decide; an estimated price never settles a
  close call. In the game, show craft or vendor, then only the next step.
- **Advice:** passives stay apart from gear and gems. Every upgrade gives a reason and a trade-off, and every passive change says
  where the points come from.
- **Conditions:** boss numbers count only what the build reliably keeps up. No change in Path of Building does not prove
  that something does nothing.
- **Sharing:** other players use the Windows app, which starts empty. The live dashboard is private.

## Traps
- claude.ai wraps the live page in elements with a look of their own (`color-scheme`, `data-mode`). What a browser test shows can differ there: look at the live page (his Chrome is signed in) before calling a change of colours done.
- A colour written by hand is the dark one: `build.py` turns it into `light-dark(light, dark)`. In a script write the pair yourself, and on a canvas put it through `tone()` (`docs/page.md`, Light and dark).
- A stored page file may be at most 256 KB. `build.py` says how much room is left.
- The live dashboard runs each script in a scope of its own. As far as it shows: a file can use the let, const and class of files
  loaded before it, not of files loaded after it, so `main.js` cannot read a variable of `more.js`. A plain browser test does not
  catch this; `local/tools/scope_check.js` does (run by `test_units.py` on the folded files, which a release waits for).
  A function of a later file is not seen either, unless it is on `window`; the checker fails on one that is not.
  Every part of `main.js` is used by another part, so the next move out of it needs the live page looked at.
- What the live dashboard's database hands out is read-only all the way down, and a change to it is dropped without an error; the Windows app and a test page hand out ordinary objects. Copy it before changing it
  (`copy` in `src/level.js`; 30 Dec 2026: a second plan, a tick and Remove did nothing there). To test: freeze what is read. And `db.doc()` there refuses an address with an odd number of parts, at once:
  code that redraws and asks again after a failure freezes the page. A change that reads something new is opened on the live page itself before it is called done.
- New page files do not load on the live dashboard: publish the output of `local/tools/live_fold.py`.
- The analysis runs on pinned versions of Path of Building and poe2brain. After a patch they have to be moved: `local/tools/pin.py` (`docs/analysis.md`).
- The Levelling plans job on GitHub saves new plans on `main`: publish them to the live dashboard after it (`level_plans.json` from `live_fold.py` to `data/team/level/plans`).
- After a change under `analysis/`, publish the stored guide too (`local/tools/live_kit.py`).
- `build.py` writes the mark of the rules into `analysis/scripts/rulesv.py` and `dashboard/craft_engine.js`: run it after a change to either, also when no page file changed.
- `ahead.py` run straight from `analysis/` has no `configopts.json` beside it: no condition is worked out and nothing says so
  (`test_shock` read 632 thousand boss DPS for 17 million). Run it from a kit: `analysis/` plus the six data files that
  `local/build_download.py` puts beside it (`claude-kit`).
- Nothing between `# <pick>` and `# </pick>` in `autoplan.py` may need a measurement to go on: `sway.py` runs those lines with
  measuring switched off.
- A pushed version tag releases to everyone. Set `local/version.json` to the same version first.
