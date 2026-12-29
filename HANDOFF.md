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

Last updated: 30 Dec 2026, after the back button on computers.

## Released
- Latest release: **2026.12.30.1** (tag on `233d201`, 29 Dec 2026).
- **At most one release a day** (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Before each one the owner
  does the short test in `docs/release-test.md`, on the build from Actions.
- **Not released yet:** the Overview's new first screen, plain gains, the loading screen, the back button (`docs/page.md`), the picker for a new plan, its top builds and the check against top players (`docs/levelling.md`), crafting goals price a base that already has a wanted mod, hard goals no longer look far too dear, Void Flux, a cheap retry after a bad reveal and the Mark of the Abyssal Lord are in the plans, unsure rules checked against copied items, High-end items (`docs/crafting.md`). `local/version.json` still has the last release's version and notes: set both before the next one.
- **Before a release** that changes `analysis/`: Actions > Deep analysis on Windows, and wait for it (about 45 minutes; it can stand in a queue as long). Last passed whole on 29 Dec 2026 (run 52482781116, the `analysis/` of `3d960aa`):
  **needed again**: `levelplan.py` and `levelslim.py` are new since.
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to `main` work). The owner does it: GitHub > Releases > Draft a new
  release > tag `v` + the version in `local/version.json`, on `main` > Publish. A link to `releases/new` with `tag`, `target`, `title` and `body` filled in saves him the typing (Save draft is on that page).
- The live dashboard has the same page files as `main` and the current stored analysis guide (29 Dec 2026). Its prices copy (which carries the good mods) follows `main` each morning.

## In progress
One page or part per chat.
- **A light mode** that follows Windows: asked about, left for last. About 650 colours in the stylesheets and 90 in the scripts are written by hand, and the trees are drawn on a canvas.
- **Faults and loose ends:**
  - On the live dashboard `main.js` does not see the functions of files that load after it (seen on the page 30 Dec 2026: the menu's mark never left Home until `window.svView` was set). Its other calls of that kind are skipped there without
    an error: `analysisDone`, `canRefresh`, `defaultRefresh`, `pickMain`, `upPick`, `upTable` (more.js), `lvData`, `oodBtn`, `staleText`, `topGain` (live.js). Put each on `window`, then try Analyse, Upgrades and Gear & skills on the live page.
  - Good mods rest on a thin read of this league: a new one is wanted (`docs/data.md`).
  - A bow build's sheet DPS read 6% under poe.ninja's, on a code rebuilt by hand: check it on a code pasted whole.
  - The live change log is short of 40 older entries of `local/data/changelog.json` (23 to 27 Dec, counted 28 Dec 2026). Not looked into.

## Next
1. **Levelling plans, followed in the game** (`docs/levelling.md`): one plan played through, and what it got wrong corrected. After a new league: `top_builds.json` and the trees of the Ascendancies that say "Path of Building only"
   (`local/tools/level_trees.py`), and the job on GitHub makes the plans again.

Put off by the owner (30 Dec 2026), from a look at what crafters use in 1.0 that the advisor does not know:
- **Blazing, Chilling and Crackling Flux:** Void Flux for fire, cold and lightning (about 30 ex): fixes a good item with the wrong resistance. The same code (`fluxMap`, `fluxGoal`), one map for each orb.
- **Astrid's Creativity:** a rune (about 1.7 div) that lets an item hold a second essence or alloy mod. It needs a free socket, and `hasCrafted` to count to two.
- **Liquid Emotions on jewels:** each puts a guaranteed mod on a rare jewel in place of a random one, as a Perfect Essence does. The advisor has no guaranteed mod for jewels: their mods have to come into the data first
   (`local/tools/game_data.py`). The biggest of the three.

After those nothing is next until the owner picks: In progress, Optional, or a "Not done" in `docs/`.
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
- **Look:** dark, with a changeable accent (Ivory unless changed), in the refined look: glass only over a picture, plain pages held together by space (a line only starts a new part), one filled button a page (the next step), Helvetica in two weights. A gain is plain and a loss is red. Minimalist, little text, pictures where possible. One version of
  each page: what to do is open, the depth is closed under it, and Open everything opens it all. It has to work on a phone and a PC.
- **Crafting:** for profit, not for the player's own characters. Mods, base and odds decide; an estimated price never settles a
  close call. In the game, show craft or vendor, then only the next step.
- **Advice:** passives stay apart from gear and gems. Every upgrade gives a reason and a trade-off, and every passive change says
  where the points come from.
- **Conditions:** boss numbers count only what the build reliably keeps up. No change in Path of Building does not prove
  that something does nothing.
- **Sharing:** other players use the Windows app, which starts empty. The live dashboard is private.

## Traps
- A stored page file may be at most 256 KB. `build.py` says how much room is left.
- The live dashboard runs each script in a scope of its own. As far as it shows: a file can use the let, const and class of files
  loaded before it, not of files loaded after it, so `main.js` cannot read a variable of `more.js`. A plain browser test does not
  catch this; `local/tools/scope_check.js` does (run by `test_units.py` on the folded files, which a release waits for).
  A function of a later file is not seen either, unless it is on `window`; the checker does not look for that yet.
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
