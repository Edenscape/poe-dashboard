# Handoff

Where the project stands. **One page, read by every chat:** what is finished goes out of here. History is in `git log` and the change log; how a part works, our own figures, what was not tested
and what was not done are in the file of its area. Read only the one you change:

| Area | File |
|---|---|
| The page: look, One view, guidance, Home, quick result, item card, tree marks, room left in each file, dead code | `docs/page.md` |
| Crafting advisor, Step by step, the box over the game | `docs/crafting.md` |
| The analysis: plan, passives, defence, conditions, mapping score, Waystones | `docs/analysis.md` |
| Strats and currency per hour | `docs/strats.md` |
| Data, "still relevant?", good mods, reading poe.ninja, faults in the tests | `docs/data.md` |
| What only the Windows app has | `docs/app.md` |
| The owner's short test before a release | `docs/release-test.md` |

Last updated: 29 Dec 2026, after this file was cut to one page.

## Released
- Latest release: **2026.12.29.2** (tag on `cefc6fd`: up to and including whole items).
- **At most one release a day** (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Before each one the owner
  does the short test in `docs/release-test.md`, on the build from Actions.
- **Not released yet:** One view, Upgrades and Overview, and the plan's end figure (on `main` and live). `local/version.json` still has the last release's version and notes: set both before the next one.
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to `main` work). The owner does it: GitHub > Releases > Draft a new
  release > tag `v` + the version in `local/version.json`, on `main` > Publish.
- The live dashboard has the same page files as `main` and the current stored analysis guide (29 Dec 2026). Its prices copy (which carries the good mods) follows `main` each morning.

## In progress
One page or part per chat.
- **One view in place of Simple and Details** (`docs/page.md`). Upgrades and Overview are done. Left; the switch goes with the last:
  1. **Gear & skills and Passive tree.** Try changes, and its bar above every page (`.sv-on .try-bar`), show for everyone.
  2. Crafting: the answer and the next step, with odds, prices and other routes closed.
  3. Strats, Settings and Home, then the switch, `svSimple`, `svPeek` and every `.sv-on` rule.
- **The refined look** (`docs/page.md`). The font and colours on every page, the frosted column and the Overview are done. Left:
  1. **Crafting**, drawn in the design "PoE2 dashboard glass mockup": the item on the frosted column at the left, the answer on the plain page, Step by step the one filled button.
  2. Upgrades, Gear & skills, Try changes, Passive tree, Strats, Settings and Home: filled boxes and symbol tiles still to go. Not drawn.
  3. Phones, and windows under 1440 wide or 700 tall: they have the font and colours, not the column. Not drawn.
  4. **A light mode** that follows Windows: asked about, left for last. About 650 colours in the stylesheets and 90 in the scripts are written by hand, and the trees are drawn on a canvas.
- **Faults and loose ends:**
  - Good mods rest on a thin read of this league: a new one is wanted (`docs/data.md`).
  - A bow build's sheet DPS read 6% under poe.ninja's, on a code rebuilt by hand: check it on a code pasted whole.
  - The live change log is short of 40 older entries of `local/data/changelog.json` (23 to 27 Dec, counted 28 Dec 2026). Not looked into.

## Next, in this order
One per chat. After this one, nothing is next until the owner picks: In progress, Optional, or a "Not done" or "Redundant now" in `docs/`.
The aim behind all of it: advice the owner does not have to doubt. A suggestion is backed by top players and a measured Path of Building number, shows its reason and what it costs, and stays the same
from one run to the next.
1. **The track record where the advice is** (picked by the owner, 29 Dec 2026, from a read of the code; nothing was run). Half of it exists, so build on it, do not start again: `track.py` and `trackBox`
   (Was the advice right?, Overview) for upgrades, `S.hits` and `recordHtml` for crafting odds, copies in game included. What is missing:
   - **Seen next to the advice.** Today it sits at the end of the Overview's progress box and in the crafting details. Put one short line by the plan and by Do this, and say when there are too few results to judge.
   - **By kind.** `S.hits` keeps only the odds, hit or miss, and the time. Keep the kind of orb and the version of the rules too, so the weak spot shows.
   - **Rares count for something.** `track.py` never counts a rare the player chose, and most gear is rare. Find a fair way to judge one (for example, measure the item bought in the old build:
     `measure_item.check` does that for a pasted one), or say plainly that rares are not judged.
   - **How it felt.** One tap after some maps: better, same or worse, per upgrade taken. Path of Building against itself cannot say this. Shown beside the figures, never mixed into them.
   - **Why a suggestion changed.** Save the version of the rules and the date of the data with each analysis; when a suggestion is new, gone or moved, say which it was: the build, the data or the rules.
     `followed.py` covers only going back on advice that was taken.

Optional, when the owner asks for it:
- **Ready-made goals from real combinations:** `worn_counts.json` counts one mod at a time. A read that keeps which mods sit on one item together (with the fresh read above) could replace the rules in
  `readyGoals`; the buttons would stay the same.
- **A better name for the app.** "Poe Dashboard" does not say Path of Exile 2 and undersells the crafting advisor. Ideas: Exile Desk (suggested), Atlas Bench, Waystone, or just PoE2 Dashboard. The owner
  picks first. A rename touches the page title, the Windows app's name and installer, the README and maybe the repository.
- **For new players.** What would stop them (from a read of the code, no new player asked): a build only gets in as a Path of Building code, the unsigned app and Git and uv to install, a long analysis,
  crafting for profit only. Left to do: what the first analysis can show before it is whole.

Dropped: character import (it needs a client ID from Grinding Gear Games).

## Undecided
- A Path of Exile 1 version: the same dashboard or a separate one.

## Decisions to keep
- **Look:** dark, with a changeable accent (Ivory unless changed), in the refined look: glass only over a picture, plain pages with hairlines, one filled button a page, Helvetica in two weights. Minimalist, little text, pictures where possible. One Simple / Details switch
  changes every page but Upgrades and the Overview, until One view is done and it goes. It has to work on a phone and a PC.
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
  Every part of `main.js` is used by another part, so the next move out of it needs the live page looked at.
- New page files do not load on the live dashboard: publish the output of `local/tools/live_fold.py`.
- After a change under `analysis/`, publish the stored guide too (`local/tools/live_kit.py`).
- `ahead.py` run straight from `analysis/` has no `configopts.json` beside it: no condition is worked out and nothing says so
  (`test_shock` read 632 thousand boss DPS for 17 million). Run it from a kit: `analysis/` plus the six data files that
  `local/build_download.py` puts beside it (`claude-kit`).
- Nothing between `# <pick>` and `# </pick>` in `autoplan.py` may need a measurement to go on: `sway.py` runs those lines with
  measuring switched off.
- A pushed version tag releases to everyone. Set `local/version.json` to the same version first.
