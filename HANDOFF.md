# Handoff: Exile Desk (PoE2 Dashboard until 31 Dec 2026)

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
| The owner's checks before a release (never more than ten) | `docs/release-test.md` |
| What was never tried for real, for a chat to look up when something looks wrong; not offered to the owner | `docs/not-tried.md` |

Last updated: 1 Jan 2027, after the code review's faults and testing without the owner were put under Next.

## Released
- Latest release: **2027.1.1.1** (tag on `6f5d797`, 1 Jan 2027): the redesign and everything on `main` up to that commit.
- **At most one release a day** (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Before each one the owner
  does the short test in `docs/release-test.md` (what the changes can have touched), on the build from Actions.
- **Not released yet** (set `local/version.json` when the owner wants it; not before 2 Jan 2027, one release a day):
  Crafting: crafts follow themselves and are kept by item, and the box over the game always gives the full answer (`docs/crafting.md`, Step by step fills itself in).
  Crafting: the box over the game says the base tier, item level, DPS, open slots and good mods, in fewer words (`docs/crafting.md`, What the box says).
  Crafting: on swords to sell a plain bone goes before a lich omen (`docs/crafting.md`, Weapon mods that need something).
  Analysis: faults found by checking one result by hand: gem levels you can use, kills, jewel searches, the early numbers (`docs/analysis.md`, What one result checked by hand showed), and a protection that went with a change is named (A protection that went).
  Analysis: a Knight made around his Squire is seen, and what feeds the Squire stays (`docs/analysis.md`, A Knight's Squire).
  Analysis: the newest Path of Building, the runes of Aldur and poison (`docs/analysis.md`, The versions it runs on, and What nobody had asked about). Copies already out stay on the Path of Building they can read until this is released.
  Crafting: catalysts by the game's own tags, and a weapon turned into one element (`docs/crafting.md`, A weapon turned into one element).
  Page: small faults on Tree, Try, Upgrades and Skills, and previous league builds folded on New character (the change log has them).
  Page: rough prices on gear steps (`docs/analysis.md`, Rough prices on gear steps).
  From the fresh check: two items copied quickly (`docs/crafting.md`, One copy at a time), and a unique's other variants no longer count as protection.
- **The fresh check is done for these but three** (`docs/release-check.md`, which names the commit): the sword rule and the folded builds came in beside it, and the rough prices after it. They, and what comes after, are still to be checked before this release.
- **Before a release** that changes `analysis/`: Actions > Deep analysis on Windows, and wait for it (about 45 minutes; it can stand in a queue as long). Last passed whole on 1 Jan 2027 (run 53103852157, on `1a4e18e`, the newest Path of Building). Only `protect.py` changed since (a unique's other variants).
  It does not run the levelling planner (`levelplan.py`).
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to `main` work). The owner does it: GitHub > Releases > Draft a new
  release > tag `v` + the version in `local/version.json`, on `main` > Publish. A link to `releases/new` with `tag`, `target`, `title` and `body` filled in saves him the typing (Save draft is on that page).
- The live dashboard has the whole redesign (1 Jan 2027: the files on it read back the same as `live_fold.py` makes of `main`) and the current stored analysis guide (up to the Squire, 1 Jan 2027). In the owner's list it is still called PoE2 characters dashboard. Its prices copy (which carries the good mods and the price moves) follows `main` each morning.

## In progress
**The redesign** (`docs/page.md`, The frame of a page and The desk), from the owner's canvas "Exile Desk redesign" in his artifacts. Every page is built, on `main` and on the live dashboard. Titles stay short.
- **Left:** a look at the live page itself, on a PC and at phone width (his Chrome was not connected when it was published; the same files ran clean in a test browser). It is released.

## Next
1. **Levelling plans, followed in the game (waits for the owner to play one)** (`docs/levelling.md`): one plan played through, and what it got wrong corrected. After a new league: `top_builds.json` and the trees of the Ascendancies that say "Path of Building only"
   (`local/tools/level_trees.py`), and the job on GitHub makes the plans again.
2. **The sword rule can name a dear bone** (`docs/crafting.md`, Weapon mods that need something; found by the code review of 1 Jan 2027; **hold the release until it is right**). It counts Ancient bones and Omen of Abyssal Echoes as plain, and the cheap bone can be dropped before the rule runs: of 40 made-up swords, five were sent to a bone of 2 to 8.5 div and two still put the lich omen first. Make such swords tests.
   With it, four small faults: the sword reroll list can name a 2 div orb as best; the box can show a goal as less likely than its own first step; flat and % armour both read "Armour" in the box; one Ask box sentence starts in lower case.
3. **Saving** (same review): a tick on one device can wipe ticks made on another, or made before a restore; "Done" shows when the save failed; a failed restore says nothing; a damaged character file is set aside without a word.
4. **Housekeeping of the repository** (same review): files that break the public rule in `CLAUDE.md`, and the Levelling plans job, which runs outside code with the right to write to `main`.
5. **Boss DPS counts what the build cannot keep up** (same review; `docs/analysis.md`, conditions): full Rage from melee hits on bow and spell builds, and charges as always up at a small chance to gain them. Measure how far off it is. Then Deep analysis on Windows.
6. **One way to publish everything to the live dashboard, and a check that it matches `main`** (`README.md`, Publishing to the live dashboard). Today it is several steps by hand, and a forgotten one stays unseen (eight `cr_g_*` files were four days behind).
   One command makes all of it (the page files, the stored guide, the levelling plans, the change log, the crafting and tree data) with a list of where each goes; a chat publishes from that list, as only it can reach the live dashboard. Then one check reads each part back and names what is behind.
   The verify skill already compares the page files: build on it (`docs/data.md`). Nothing is taken off the phone.
7. **The app's own window, tried by GitHub** (`docs/release-test.md` 1 to 3, `docs/not-tried.md`): the owner will not test by hand, so a job on a Windows runner opens the real app and goes through what those lists ask of its window, with pictures kept. What passes there comes off his list.
8. **What was never tried, noticed while playing** (`docs/not-tried.md`, `docs/release-test.md` 5 to 7): the app notes by itself when a part is seen to work, or to go wrong, such as a step followed and its item copied. The owner does nothing but play. A list of what was seen and what is still open, that he can hand to a chat.
   Build on what crafting keeps already: the track record of the odds and Unsure rules (`src/learn.js`, `docs/crafting.md`). What neither 7 nor this can see stays on the list, said plainly. Nothing is sent anywhere by itself.
9. **Currency per hour at the player's own speed** (`docs/strats.md`, Currency per hour): their minutes a map in place of the reports' pace.
10. **Levelling plans from every top player's tree** (`docs/levelling.md`): `read_top_builds.js` now gets all passives of a build from the heatmap (`tree`), which `level_trees.json` could hold for each ready plan. It makes them all again.

1 waits for the owner, so "do the next item" means the first one after it that is still here. 2 to 10 are scheduled, one chat each, for the night of 1 to 2 Jan 2027: look at `git log` before starting one by hand. What is left of the redesign is done when his Chrome is connected. After 10 nothing is next until the owner picks: In progress, Optional, or a "Not done" in `docs/`.
The aim behind all of it: advice the owner does not have to doubt. A suggestion is backed by top players and a measured Path of Building number, shows its reason and what it costs, and stays the same
from one run to the next.

Optional, when the owner asks for it:
- **Two desecrated mods on one item** (`docs/crafting.md`, Unsure rules): the wiki says that an item can take another bone after its reforge. Try it on junk in the game first; if it holds, the plans can use it.
- **For new players.** What would stop them (from a read of the code, no new player asked): a build only gets in as a Path of Building code, the unsigned app and Git and uv to install, a long analysis,
  crafting for profit only. A running analysis shows its numbers and plan early since 31 Dec 2026.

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
- A gap is 4, 8, 12, 16, 24, 32, 48 or 64px: `local/tools/steps.py` (`docs/page.md`, One set of steps).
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
- The analysis runs on pinned versions of Path of Building and poe2brain. After a patch they have to be moved: `local/tools/pin.py --newest` (`docs/analysis.md`). Run it also when nothing newer is out: it notes the patch, and until then saved levelling plans say that the planner has not caught up.
- The Levelling plans job on GitHub saves new plans on `main`: publish them to the live dashboard after it (`level_plans.json` and `level_plans_2.json` from `live_fold.py` to `data/team/level/plans` and `plans_2`, and `craft_engine.js`, which holds the list of builds).
- After a change under `analysis/`, publish the stored guide too (`local/tools/live_kit.py`). `autoplan.py` is the biggest file in it: `autoplan_words.py` took its last part (1 Jan 2027), so the documents have room again.
- The live dashboard reads the crafting and tree data (`cr_g_*`, `cr_index`, `cr_trade`, `modtiers`, `explain`, `treemap` ...) from uploaded copies: after a change to one in `local/data/`, upload it as an asset and point `datasets/<name>` at it.
  Compare the checksums in the asset list with `local/data/` (the three price files are reshaped by the morning copy, so they differ). Eight `cr_g_*` files were four days behind until 31 Dec 2026.
- `build.py` writes the mark of the rules into `analysis/scripts/rulesv.py` and `dashboard/craft_engine.js`: run it after a change to either, also when no page file changed.
- `ahead.py` run straight from `analysis/` has no `configopts.json` beside it: no condition is worked out and nothing says so
  (`test_shock` read 632 thousand boss DPS for 17 million). Run it from a kit: `analysis/` plus the six data files that
  `local/build_download.py` puts beside it (`claude-kit`).
- Nothing between `# <pick>` and `# </pick>` in `autoplan.py` may need a measurement to go on: `sway.py` runs those lines with
  measuring switched off.
- Every release has the app under two names, `Exile-Desk.exe` and `PoE2-Dashboard.exe`: copies from before the new name only look for the second (`docs/app.md`).
- A pushed version tag releases to everyone. Set `local/version.json` to the same version first.
