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

Last updated: 3 Jan 2027, with 2027.1.2.2 released.

## Released
- Latest release: **2027.1.2.2** (tag on `9e87a44`, 2 Jan 2027).
- **At most one release a day** (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Before each one a chat reads
  what the app saw by itself (`docs/release-check.md`) and the owner does what is left of `docs/release-test.md` (what the changes can have touched), on the build from Actions.
- The change to Rage and charges was also tried on the owner's saved data (2 Jan 2027, nothing written): nothing is switched off, so no new analysis is needed for it.
- **On `main` after the fresh check, not checked by another chat yet:** a followed craft keeps its plan from step to step (`docs/crafting.md`, Kept from step to step); a plain bone before a lich omen on amulets and belts to sell; and the app says why an analysis stopped
  (`docs/app.md`, Why a job stopped). That one changes `analysis/scripts/ahead.py`, so the next release needs Deep analysis on Windows again.
- **The fresh check** is done up to `17703b8` (2 Jan 2027, `docs/release-check.md`), no fault found.
- **Before a release** that changes `analysis/`: Actions > Deep analysis on Windows, and wait for it (about 45 minutes; it can stand in a queue as long). Last passed whole on 2 Jan 2027 (run 53271749169, on `c07c71b`, which has all of `analysis/` but `ahead.py` of 3 Jan). A later change under `analysis/` needs it again.
  It does not run the levelling planner (`levelplan.py`).
- **Before every release:** Actions > Release > Run workflow on the commit, which also goes through the app in its own window (15 minutes; `docs/app.md`, The window, tried by GitHub). Last passed on 2 Jan 2027 (run 53196394196, on `7124cdf`, and the release itself, 53199547333); a later commit needs it again.
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to `main` work). The owner does it: GitHub > Releases > Draft a new
  release > tag `v` + the version in `local/version.json`, on `main` > Publish. A link to `releases/new` with `tag`, `target`, `title` and `body` filled in saves him the typing (Save draft is on that page).
- The live dashboard is level with `main` (3 Jan 2027, every part read back by `local/tools/publish.py`). In the owner's list it is still called PoE2 characters dashboard. Its prices copy (which carries the good mods and the price moves) follows `main` each morning.

## In progress
Nothing. The redesign is finished: looked at on the live page itself, on a PC (dark and light) and at phone width (2 Jan 2027, `docs/page.md`, On claude.ai: the frame).

## Next
1. **Levelling plans, followed in the game (waits for the owner to play one)** (`docs/levelling.md`): one plan played through, and what it got wrong corrected. The app holds the character's own tree against the plan by itself (`docs/levelling.md`, Was a plan followed?) once a build code is saved while it levels: read its list first. After a new league: a new `top_builds.json` (the plans go by what every top player in it takes),
   and the job on GitHub makes the plans again.

1 waits for the owner, so until he has played a plan "do the next item" means asking him to pick from Optional, or a "Not done" in `docs/`.
The aim behind all of it: advice the owner does not have to doubt. A suggestion is backed by top players and a measured Path of Building number, shows its reason and what it costs, and stays the same
from one run to the next.

Optional, when the owner asks for it:
- **Other steps that lead too often, on items to sell** (a survey of 198 made-up rares, 3 Jan 2027; the owner has not chosen yet). (1) Divines for a little more odds: on 5 of them Abyssal Echoes, an Ancient bone or a Perfect Exalted Orb led for 2.5 to 5 div where a step of a few Exalted had 34 to 78%, and by the page's own lowest estimate
  the extra odds were worth less than they cost. (2) A lich omen that is mostly weak there: quivers (crit damage within 2 metres, 7 of 9), talismans (Fissure, Empowered Attacks, 7 of 9), crossbows (an extra chain, 5 of 6), a wand suffix (cast speed on Full Mana), rings (Skill Speed, which 1 of 142 top rings had, 4 of 8).
  (3) Less sure: maces (Fully Broken Armour, 17 of 17, but on 6 of 24 top maces) and Liege on a wand prefix. Right as they are: staves, bows. The place for it is `niche` and `boneSale` in `craft_data.js`.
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
- A stored page file may be at most 256 KB. `build.py` says how much room is left. `craft_app.js` has under 500 bytes as stored live: move something out of it before adding to it (drawing to `src/high.js`, rules to `craft_data.js`).
- The live dashboard runs each script in a scope of its own. As far as it shows: a file can use the let, const and class of files
  loaded before it, not of files loaded after it, so `main.js` cannot read a variable of `more.js`. A plain browser test does not
  catch this; `local/tools/scope_check.js` does (run by `test_units.py` on the folded files, which a release waits for).
  A function of a later file is not seen either, unless it is on `window`; the checker fails on one that is not.
  Every part of `main.js` is used by another part, so the next move out of it needs the live page looked at.
- What the live dashboard's database hands out is read-only all the way down, and a change to it is dropped without an error; the Windows app and a test page hand out ordinary objects. Copy it before changing it
  (`copy` in `src/level.js`; 30 Dec 2026: a second plan, a tick and Remove did nothing there). To test: freeze what is read. And `db.doc()` there refuses an address with an odd number of parts, at once:
  code that redraws and asks again after a failure freezes the page. A change that reads something new is opened on the live page itself before it is called done.
- New page files do not load on the live dashboard, and a part published by hand is a part forgotten: always `local/tools/publish.py` (`docs/data.md`, One way to publish), for all parts at once.
- The analysis runs on pinned versions of Path of Building and poe2brain. After a patch they have to be moved: `local/tools/pin.py --newest` (`docs/analysis.md`; poe2brain stays behind on purpose, and the tool sees to that). Run it also when nothing newer is out: it notes the patch, and until then saved levelling plans say that the planner has not caught up.
- The Levelling plans job on GitHub saves new plans on `main`: publish after it (`publish.py` names them).
- After a change under `analysis/` the stored guide is behind too. `autoplan.py` is the biggest file in it: `autoplan_words.py` took its last part (1 Jan 2027), so the documents have room again.
- The live dashboard reads the crafting and tree data from uploaded copies: `publish.py` says which one to upload, then which dataset to point at it.
- `build.py` writes the mark of the rules into `analysis/scripts/rulesv.py` and `dashboard/craft_engine.js`: run it after a change to either, also when no page file changed.
- `ahead.py` run straight from `analysis/` has no `configopts.json` beside it: no condition is worked out and nothing says so
  (`test_shock` read 632 thousand boss DPS for 17 million). Run it from a kit: `analysis/` plus the six data files that
  `local/build_download.py` puts beside it (`claude-kit`).
- Nothing between `# <pick>` and `# </pick>` in `autoplan.py` may need a measurement to go on: `sway.py` runs those lines with
  measuring switched off.
- Every release has the app under two names, `Exile-Desk.exe` and `PoE2-Dashboard.exe`: copies from before the new name only look for the second (`docs/app.md`).
- A pushed version tag releases to everyone. Set `local/version.json` to the same version first.
