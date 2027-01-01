# Levelling plans for a new character

Asked for on 30 Dec 2026: say the ascendancy and the skill of a character that is not made yet, and get a plan for every act (level, skill, supports, passives), made again after each act.
`analysis/scripts/levelplan.py` makes the plan. The page is `src/level.js`.

## How to run it
`levelplan.py --asc "Titan" --skill "Sunder" --work <dir> --out plan.json` (`--weapon "Two Hand Mace"` when the skill can use several).
Ten to fifteen minutes on two cores. `local/tools/test_levelplan.py plan.json --tree <tree.json>` holds the result to what the game allows.
After an act: the same with `--act <the next one> --code-file <their build code>`. It starts from the passives and the level in that code and plans the acts that are left.

## What it does
- **The way there** (`ACTS`, `GEM`, `SUP`): for every act its boss's area level, taken as the character's own level, the passive points (level less one, and four an act), Spirit (30, 60 from act 3, 100 from act 5), the
  trials (two Ascendancy points in act 2, two more in act 3) and which uncut gems drop. From two sites that read the 1.0 game files and agree; the support gem levels are the ones `autoplan.py` already had. `--levels` changes the levels.
- **Where it is going** (`goal`): what the top players of that ascendancy and skill take. Every one of them this league, where `top_builds.json` has the build (`main`, 163 builds and all the ready plans; see Every top player below), else a few whole trees of the ascendancy: this league's
  (`level_trees.json`) or last league's from poe2brain's build index. Its supports, Spirit skills, keystones and Ascendancy passives come from `top_builds.json`, which is this league's.
- **Passives** (`grow`): from the class start, always the cluster with the most gain for each point, measured at that level, times how many top players take it. Five clusters close by that they do not take are measured too. Nothing
  is refunded between acts. One that shows nothing yet waits (half weight, a keystone a third): often it pays once gear or charges are there, so its row says so (`idle`) and never that it does nothing.
  Two kinds are left out: one that fewer than 20% of top players take and that shows nothing, or is a keystone; and one that stops a kind of damage ("You deal no ..") unless half of them take it. Keystones go by this league's own figures in `top_builds.json` where it has them, in place of the few old trees, and a passive that costs more than it gives is never taken
  (30 Dec 2026: a Lich plan had two keystones from other builds of the ascendancy, one at 19% less EHP, and a notable that stops Essence Drain's damage).
- **The skill** (`stand_in`): the main one from the act its gem drops in. Before that, the closest in kind with the same weapon that deals most, with two others named. One that levelling guides for 1.0 play with that class
  (`GUIDES`, read 30 Dec 2026 from leprestore, raidrelay, conquestcapped and mgn.gg; none yet for Monk and Shadow) counts for more, as Path of Building cannot see how a skill clears.
- **The weapon base** (`arm`): of the four with the most damage of their own by that level, the one that does most with the skill. A crossbow with few bolts made Rapid Shot 20% weaker than an act before.
- **When the main skill can be cut** the plan goes over to it. Where the one before it still shows over a quarter more, the page says to stay with that one if the new one feels weak (`stay`).
- **Supports** (`supports`): only those that drop by then, one at a time by gain, with up to 15 points on top for what top players use. Those of the act before stay where the new ones come out worse.
- **Spirit skills** (`reserved`) that fit in what the act gives, and three other skills top players use that can already be cut (`also`).

## Every top player (2 Jan 2027)
- **Where it comes from:** `main` in `top_builds.json`, the share of ALL characters of level 96 and up with each notable in their main tree (`every` in `levelplan.py`; `goal.n` is how many players; `goal.main` marks a plan whose shares are of main trees alone, so not the five with whole trees too). Nothing new was read: poe.ninja refused the session that built this.
- **The small passives are not in it** (`top_builds.py` keeps notables from 5% up). Each gets the share of the notable it first leads to (`lanes`, from 20% up): our own reading, used only to choose between ways and for the last points, never shown.
  Held against the two builds whose whole trees were read: of those it gives half or more, 52 of 68 and 64 of 67 are taken by that many. Where whole trees of the very build were read, the small ones are theirs.
- **Weapon sets are not counted**, so a notable that sits in one reads far too low (Gas Arrow: two that all 15 whole trees have show 5 and 6%). Whole trees of the same build of this league make up for it, the higher figure counts; most builds have none. Where there are none the page says "have it in their main tree".
- **Sixteen clusters are measured at each step, not nine:** with this many notables, popular ones that show nothing yet filled the nine, and Battle Fever (13% more damage) was never tried on the Titan.
- **Tried on three, old against new:** the mean share of players behind a notable went from 38 to 44% (Titan with Sunder), 54 to 62% (Amazon with Lightning Spear) and 35 to 59% (Stormweaver with Spark). DPS in act 6 was 13% lower, 88% higher and 6% lower, EHP 22, 7 and 8% higher.
- **All 51 made again, against the ones before** (the middle one): 54% of players behind a notable (was 33), 57% more DPS and 5% more EHP in act 6. Six lost damage (most: Warbringer with Sunder, 30%, for 18% more EHP). The three Witchhunters gave up 29 to 42% EHP for three to eight times the DPS.
- **Not done:** a far notable that nearly everyone takes can still be left out when it measures low for its points (Battle Trance on Master at Arms with Eviscerate: 91% take it, nine points, 4% EHP). Players have it at level 96; whether it should come by act 6 is not known.
- A skill without figures of its own goes by the old way, and says "an older league" or "Path of Building only" as before.
- **A full count with the small passives** needs a browser that poe.ninja lets in: `read_top_builds.js` gives it (`tree`), and `top_builds.py` would have to keep more than the notables.

## Tried
Titan with Sunder, Master at Arms with Eviscerate and Stormweaver with Comet, whole, and the Titan once more from act 3 with a build file: the same plan came out. Read against what is known: the Titan takes Colossal Capacity and Hulking Form at
the trials, the Duelist goes Perforate, Cyclone, Eviscerate, and the Sorceress Ember Fusillade, then Comet from act 3, as guides and top players do. The six ready plans (these three, Deadeye with Ice Shot, Lich with Essence Drain, Amazon with Lightning Spear) pass `test_levelplan.py`.

## Our own figures
Gear is plain rares of that level (`gear`): life and one resistance a piece, one good damage line on the weapon. It is the same for everything compared, so the order holds better than the DPS shown. 1% of EHP counts for half of 1% of damage in
acts 1 and 2, three quarters in 3 and 4, the same in 5 and 6 (`WES`): in the early acts killing fast is most of staying alive. Support sockets: two in act 1, three from act 2, four from act 5.

## What it does not know
- How a skill plays. Path of Building ranks the skill for the acts before the main one, and it knows nothing of clearing, set-up or mana. Check that one with a levelling guide.
- Quest choices, uniques and gear worth buying, runes, jewels, weapon set passives (the quest points are spent on the main tree), charges and other conditions, minions beyond what Path of Building counts.
- Duelist and Shadow did not exist last league, so their trees have to be read from this one: `local/tools/level_trees.py` keeps them, small passives and all, in `analysis/references/level_trees.json`, one build at a time. Read so far:
  Infiltrator with Gas Arrow and Assassin with Shadow Assault. An Ascendancy goes by its other builds where its own was not read. Knight has whole trees of none: a Knight skill that `top_builds.json` does not have says "Path of Building only".
- Skills whose damage Path of Building does not count whole (a gas cloud, the many fragments of Incendiary Shot): the DPS reads far too low, and supports and passives are ranked on the part it counts.
- Nothing was played.

## The page (`src/level.js`, 30 Dec 2026)
- **Where:** Home, Levelling plans, and a line in Add a character. `showView('level')`; Home stays marked in the menu. The code and the ready plans are `dashboard/level.js`, which the live dashboard carries in `craft_engine.js`.
- **A plan** (redrawn 1 Jan 2027): on a PC the act's skill, its supports and Spirit skills in the column, with Send to the game and Check top players under them. Beside it the acts, the passives in order (the next one open, a press on the number ticks it, and the number is the one on the map), the part of the tree they are on (`map`, drawn from `treemap`), the gear and the trial. How sure the plan is shows only when it does not follow this league's top players.
- **The picker** (`skillField`, 30 Dec 2026, after the owner found it buggy on his phone): a box with the skills under it. Never a `datalist`: an iPhone shows none. The list is part of the page on a phone and closes only when a press is over, or
  the button moves from under the finger. The weapon is asked for only when there is a choice. A redraw the page asks for itself (`draw()`) lets go of the field first, because an iPhone keeps it in focus after a button is pressed and the
  page then kept still; one that comes by itself (`draw(false)`, the data) waits until the field is left. The chat opens through a link, not `window.open`.
- **Top builds:** the most played builds of every Ascendancy this league that can be planned (`local/data/top_builds.json`, up to three each; `BESIDE` in `local/tools/level_plans.py` leaves out skills that are played beside another
  one: our own reading). Those with a plan open at once; the others fill in the form.
- **Previous league** (`past`, 1 Jan 2027, asked for by the owner): builds whose passives go by an older league's trees (`basis` says `old`, also when only some of the trees are old) are folded under Most played, closed until pressed, and Your plans folds
  the plans made in another league the same way. A build moves up by itself once its plan follows this league. Since 2 Jan 2027 every ready plan follows this league, so nothing is folded there until the next one. Home still shows every plan under way.
- **Ready plans:** `local/data/level_plans.json`, made on GitHub: `.github/workflows/level-plans.yml` runs when the planner's `PV`, the patch of its tools (`engine.json`), the trees or `top_builds.json` change (or by hand, "all" for every one), makes what is missing or old,
  about ten minutes each and twenty at a time, holds each to `test_levelplan.py` and saves on `main`. `local/tools/level_plans.py --todo` says what is missing. **Then the live dashboard needs publishing:** `live_fold.py` puts the plans in
  documents of their own, `data/team/level/plans` (`plans_2` ..), as they are too big for a page file. `analysis/scripts/levelslim.py` is what the page keeps of a plan. A skill Path of Building shows no damage for is not offered.
- **What a plan rests on** is on every plan and every build of the list (`basis`): so many top players of this league, of an older league, or "Path of Building only" in amber. `trees` in the data says it for a plan not made yet.
- **Check against top players** (on a plan, and before one is made): the player opens poe.ninja's list, copies three or more build codes with its own button and pastes them. The page keeps the passives and the supports, no names.
  `levelplan.py --top-file` goes by those in place of all others, and `--have-file` carries what is taken already. poe.ninja refuses its lists and codes to anything but a browser (30 Dec 2026), so the app does not read them itself: do not
  work around that. On the live dashboard "Ask Claude to read them instead" does (`ask.check`).
- **Saved** in `data/users/<id>/level_plans`: `plans` (each with `act` and `done`), and `ask` while one is being made. Nothing of it is on a character's document.
- **An old plan** (`aged`, 30 Dec 2026): a line on the plan, and a few words under Your plans, when the game is on a newer patch (the first three numbers) or in another league. A plan keeps the `patch` its tools were on (`patch_of` in
  `levelplan.py`, from `engine.json`; without one it is 1.0.1, before that was kept). Where the game is and which patch the planner is on (`tools`) comes with the prices each night (`game` in `cr_prices.json`, `behind` in `refresh.py`).
  The button is there only when the planner is on the new patch and `top_builds.json` is from the new league: before that a new plan would be the old one, and the line says so. So after every patch `pin.py --newest` has to be run, also when
  nothing newer is out. Pushing `engine.json` for a new patch has the job make the ready plans again.
- **Made again** (`afresh`): from the acts behind and what is ticked (`sofar`, trial passives too), for this act and after. `merge` puts what was ticked back on top of its act. With nothing taken yet and a ready plan that is not old, that one takes its place at once.
- **The Windows app** makes a plan itself: `app/levelplan.go`, `GET` and `POST /api/levelplan` (`{asc, skill, weapon, act, code}` or `{stop: true}`), one at a time and not beside an analysis. The state is `<work>/levelling/plan.json`
  (`--state`); the page saves the result, then clears it.

## In the game (31 Dec 2026)
The game reads `.build` files from Documents, My Games, Path of Exile 2, BuildPlanner and shows them on its own tree and gem window (pathofexile.com/developer/docs/game, marked experimental). `src/planner.js` makes one from a levelling plan, and from the
Recommended tree of an analysed character: each passive from the level it is due, with the step, the gain and what to refund. The Windows app saves it (`app/buildplan.go`: only over files it made itself), a browser downloads it.
- The game's names are in `local/data/build_ids.json` (`local/tools/build_ids.py`, again after a patch; `--check` holds it against the ready plans). The live dashboard has it as `data/team/level/ids`.
- Which weapon set a passive is for is only in its note: how the file marks it is not clear from the page.
- Not tested: the game opening one.

## For the live dashboard
The page opens a chat with the request written, and shows it as asked for until the plan is there. In that chat:
1. Read `data/users/<the person's id>/level_plans` on the dashboard: `ask` has `asc`, `skill`, `weapon`, `act`, and `code` when it goes on from a build (write it to a file for `--code-file`).
2. `python3 analysis/scripts/levelplan.py --asc .. --skill .. [--weapon ..] [--act N --code-file F] --work <dir> --state state.json --out plan.json`. No `--poe2` or `--tree` needed: `--work` gets the tools ready. Run it in the background and look
   at `state.json`: it takes 10 to 20 minutes.
   `ask.top` (builds the person pasted) goes in a file for `--top-file`, `ask.have` in one for `--have-file`. With `ask.check`, first read 15 top players of the build in the built-in browser with the script in
   `analysis/references/top-trees.md` (its 35 changed to 20): the answer, `{n, c}`, is a `--top-file` as it is. No browser, or refused: say so, and make the plan without.
3. `local/tools/test_levelplan.py plan.json --tree <tree.json>` for a plan from act 1.
4. Write `result` from `state.json` as the whole document `data/users/<the person's id>/level_new`. Never write `level_plans`: the page takes the new plan in by itself, keeps what was ticked and deletes `level_new`.

## Not tested, not done
- The Windows window making a plan from start to end, and the chat on the live dashboard. The app's own server, built for Linux, made an act 6 plan for Pathfinder with Poisonburst Arrow in 10 minutes (30 Dec 2026).
- An old plan made again after a real patch: tried with a made-up patch in the app's own server and in unit checks. The planner itself, from act 3 with two passives and a trial one ticked, gave the same rest of the plan as before (30 Dec 2026). A passive the patch took out of the tree is left out of what is taken, but a gap that leaves in the path is not mended: "My tree is different" is the way then.
- A plan made while the tools could not be moved keeps no patch (`patch` is empty), and says nothing when a patch comes.
- The page does not compare a pasted build with the plan: it only plans on from it.

## Was a plan followed? (2 Jan 2027)
Copied items cannot say it: a plan is passives, skills and supports, and none of those are copied. The character's own tree can. When a build code of the same Ascendancy is saved after a plan was begun, `levelled` in `local/seen.js` holds its passives against the steps due by its level (Windows app, no press needed).
- **Followed** is at least 70% of five or more steps due by the end of an act: our own figures. Steps the plan was made with (`have`) do not count.
- **What the plan got wrong** has to be read from the copied list: the steps not taken, and how many passives the plan does not have, for the last eight codes. Why a step was not taken, the skills and the supports it does not know.
- It needs a code: the character saved in Path of Building, or pasted, while it levels. With none, nothing is seen.
- Not tested: a real levelling character.
