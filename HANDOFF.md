# Handoff

Where the project stands, for whoever picks it up next. Keep it to one page: history belongs in `git log` and the change log.

Last updated: 29 Dec 2026, after the Overview became one page for Simple and Details (section One view).

## Released
- Latest release: **2026.12.29.2** (tag on `cefc6fd`: up to and including whole items). At most one release a day stands, unless the owner asks.
- **Not released yet:** One view, Upgrades and Overview, and the plan's end figure (on `main` and live). `local/version.json` still has the last release's version and notes: set both before the next one.
- A Claude chat cannot tag or release: pushing a tag and creating, drafting or publishing a release are all refused (pushes to
  `main` work). The owner does it: GitHub > Releases > Draft a new release > tag `v` + the version in `local/version.json`, on `main` > Publish.
- The live dashboard has the same page files as `main` (29 Dec 2026), and the stored analysis guide (published again 29 Dec with
  whole items). Its prices copy (which carries the good mods) follows `main` each morning.
- The live change log is short of 40 older entries of `local/data/changelog.json` (23 to 27 Dec, counted by id and title on 28 Dec 2026;
  an earlier note here said it had them all). Not looked into. Every entry from 28 Dec is there.

## In progress
- **One view in place of Simple and Details** (agreed with the owner 29 Dec 2026; the section One view). One page per chat, and the switch goes when the last is done:
  1. Upgrades: done.
  2. Overview: done.
  3. **Gear & skills and Passive tree.** Try changes, and its bar above every page (`.sv-on .try-bar`), show for everyone.
  4. Crafting: the answer and the next step, with odds, prices and other routes closed.
  5. Strats, Settings and Home, then the switch, `svSimple`, `svPeek` and every `.sv-on` rule.
  The rules: what only repeats something else is deleted, not folded, and a pro gets one button a page that opens every closed section (`.ov-all`, `data-all` is the tab; in `overview.js`).
- **The refined look** (chosen by the owner and begun 29 Dec 2026; the section Refined look). Built: the font and colours on every page, the frosted column, the Overview. Left, one per chat:
  1. **Crafting**, drawn in the design "PoE2 dashboard glass mockup": the item on the frosted column at the left, the answer on the plain page, Step by step the one filled button.
  2. Upgrades, Gear & skills, Try changes, Passive tree, Strats, Settings and Home: filled boxes and symbol tiles still to go. Not drawn.
  3. Phones, and windows under 1440 wide or 700 tall: they have the font and colours, not the column. Not drawn.
  4. **A light mode** that follows Windows: asked about, left for last. About 650 colours in the stylesheets and 90 in the scripts are written by hand, and the trees are drawn on a canvas.
Both read poe.ninja's build codes. Measured 27 Dec 2026: about 20 reads, then it refuses (429), and gives back roughly one read
every two minutes. Repeated refusals turn into an hour-long one. Never run them in the same hour.
- **Good mods from this league.** `local/data/worn_counts.json` holds 108 builds of this league (6 visits, four of each of the 27
  ascendancies), with last league filling in to a weight of 100 (`worn.py`). They now count by players, as an estimate, and **a new
  read is wanted** (section "Good mods count by players" below): `local/tools/read_worn.js` with `START = [0, 0]`, `PER0 = null` in a
  browser that can run a script in the page (Claude's cloud browser cannot), save `__W.text`, `worn.py --add`, then set START and
  PER to what it prints for the next visit, six or seven visits 45 minutes apart. When it is whole: `worn.py`, `worn.py --prices`,
  the same `worn` into `local/tools/known/prices.json`, publish.
- **A bow build and an energy shield caster through the full analysis** (27 Dec 2026, both read from poe.ninja). Fixed:
  - A skill cast by Spellslinger, Cast on Critical or another trigger gem is a main skill candidate, measured with that skill selected
    in its group (`main_skill.py`, `prep_build.py --main-active`, `gaps.main_gem`). The caster went from 17 thousand boss DPS on the
    trigger to 283 thousand on the skill it casts; EHP matches poe.ninja.
  - `ahead.py` stops in the first minute when the main skill reads no damage, and finds the chosen skill again by name when Path of
    Building numbers the groups differently. (The wrong group on the bow build came from a code rebuilt by hand with `slot=""` on a
    tree-granted group; real exports keep their order. The stop is still worth having.)
  - Spirit: buffs are kept by group, so a gem an item also grants is not kept twice; a code with more buffs than Spirit gets a
    finding that says so, and no buff is added. Path of Building's own Spirit figure can read far too low with two weapon sets, so
    the sum comes from the Spirit module.
  - Out of the plan, kept as options with the reason: a swap for a unique with a line Path of Building cannot score or that 25% or
    more of top players wear; dropping a support it sees nothing from that half of top players use; a pick that depends on distance.
  - A dropped support's trade-off quotes what the gem does. "Do you use" is cleaned from condition names. Runes are read in items
    with "increased effect of Socketed Augment Items".
  The slow caster is done (section below). The bow build's sheet DPS read 6% under poe.ninja's, on a code rebuilt by hand: check it on a code
  pasted whole.
  The two builds are other players' characters and are not in the repository. A code rebuilt by hand must keep `{tags:...}` on item
  lines (affinities count them), `source` on skill groups, and no empty `slot`.
- **Top players' passives** are read on demand, one build per analysis, 15 codes (`analysis/references/top-trees.md`, kept with
  `analysis/scripts/top_counts.py`). The guide's script was run as written on Titan Sunder: 15 of 15 read, none refused. In
  `local/data/top_builds.json`: Master at Arms Eviscerate, Deadeye Ice Shot (12 trees) and Titan Sunder (15).
- **Known answers:** `local/tools/test_trigger.json` is an invented build whose Comet is cast by a wand's Spellslinger; `expect.skill`
  says which skill must be the main one. Runes are told from their lines also when the text runs over two lines. In an item that
  makes its runes stronger, a rune that works on the whole character is still weighed at its plain value before it is tried (a
  little low); once written into the item it is measured at its real one.

## Next, in this order
The review of the logic (28 Dec 2026) is done, and so is what its last item left open (Damage or defence, section below).
One per chat, in this order. After the two items below, nothing is next until the owner picks: the optional items here, the faults under
In progress, or a "Not done" of a section below, or what is listed under Redundant now.

From the owner's interview (28 Dec 2026): five items, all done (Crafting shows only the next step, No going back on advice already followed, Top players against Path of Building,
Unsure suggestions, Crafting has no budget: sections below). The aim behind all five: advice he does not have to doubt. A suggestion is backed by
top players and a measured Path of Building number, shows its reason and what it costs, and stays the same from one run to the next.
1. **A short handoff and a daily release** (picked by the owner, 29 Dec 2026).
   - **This file back to one page.** It is over 1,000 lines and every chat reads it. Keep Released, In progress, Next, Undecided, Decisions to keep and Traps. A finished section goes; what a later
     change still needs from it (how a part works, bars that are our own choice, "Not done") moves to a file per area under `docs/`, read only when that area is changed. Lose no "Not done" and no trap.
     Check that `CLAUDE.md`, `README.md` and comments that name a section here still point somewhere.
   - **At most one release a day** for now (the owner's choice, 29 Dec 2026), sooner only for something broken. Changes still go to `main` and the live dashboard as they are finished. Write it into `CLAUDE.md` and Released.
   - **A short test for the owner before each one,** a few minutes, only what changed since the last release, on the build from Actions: a short tick list of what a chat cannot try (the Windows window, a real copy in the game, the box over the game, a search opened on
     the trade site, a real phone). Fill it from the "Not tested" lines, and take a line off once it has passed.
2. **The track record where the advice is** (picked by the owner, 29 Dec 2026, from a read of the code; nothing was run). Half of it exists, so build on it, do not
   start again: `track.py` and `trackBox` (Was the advice right?, Overview) for upgrades, `S.hits` and `recordHtml` for crafting odds, copies in game included. What is missing:
   - **Seen next to the advice.** Today it sits at the end of the Overview's progress box and in the crafting details. Put one short line by the plan and by Do this, and say when
     there are too few results to judge.
   - **By kind.** `S.hits` keeps only the odds, hit or miss, and the time. Keep the kind of orb and the version of the rules too, so the weak spot shows.
   - **Rares count for something.** `track.py` never counts a rare the player chose, and most gear is rare. Find a fair way to judge one (for example, measure the item bought in the
     old build: `measure_item.check` does that for a pasted one), or say plainly that rares are not judged.
   - **How it felt.** One tap after some maps: better, same or worse, per upgrade taken. Path of Building against itself cannot say this. Shown beside the figures, never mixed into them.
   - **Why a suggestion changed.** Save the version of the rules and the date of the data with each analysis; when a suggestion is new, gone or moved, say which it was: the build, the data or the rules.
     `followed.py` covers only going back on advice that was taken.

Optional, when the owner asks for it:
- **Ready-made goals from real combinations** (28 Dec 2026): `worn_counts.json` counts one mod at a time. A read that keeps which mods sit on one item together (with the
  fresh read under In progress) could replace the rules in `readyGoals`; the buttons would stay the same.
- **A better name for the app** (28 Dec 2026). "Poe Dashboard" does not say Path of Exile 2 and undersells the crafting advisor.
  Ideas: Exile Desk (suggested), Atlas Bench, Waystone, or just PoE2 Dashboard. Nothing is renamed yet: the owner picks first.
  A rename touches the page title, the Windows app's name and installer, the README and maybe the repository.
- **For new players** (28 Dec 2026, from a read of the code and this file, no new player asked). What would stop them: a build
  only gets in as a Path of Building code, the unsigned app and Git and uv to install, a long analysis,
  crafting for profit only. One per chat:
  - Shorter waits: what the first analysis can show before it is whole.

Other open choices are the faults under In progress and the next steps named in the sections below.

Done from the interview: crafting shows only the next step, no going back on advice already followed, top players against Path of Building, unsure suggestions, crafting has no budget.
Done from the review: defence is more than EHP, gear searches weigh the whole item, weapons priced by their DPS, good mods counted by
players, the mapping score's longer scales, currency per hour read again every night, the plan's own weights, Check the weights,
what a condition near the bar is worth, Damage or defence as the player's setting (sections below). From the list for new players: the next 3 steps, no trade and the campaign, the quick result, tap-to-explain, the sample character.
Done from the advisor's four steps, all of them: the plan that adapts, start from a goal, the unlucky case, the craft log.
Done from the list before it: loot filter, Breakpoints, uptime and rotation, currency per hour (Map setups, then the other tabs), mapping score, Waystone search. Dropped: character import (it needs a client ID from Grinding Gear Games).

## One view (29 Dec 2026)
The owner agreed to drop the Simple / Details switch for one version of each page: Simple's layout, with the depth closed on the page. Upgrades is the first.
- **The page** is `.up1` in `index.html`, styles at the end of `look.css`: the plan, the budget, Sort by beside Check an item, the two lists (`sv_ups`: the one that holds the next step is first, `treeFirst`), Best buys, What top players use, and Everything that was
  checked (closed: the areas, every idea, every slot, passives by gain a point). In Details it went from about 26 screens to 5 on a PC.
- **Best buys** (`buys`, `buyRow` in `guide.js`; `budgetPlan` in `extras.js`): one row per idea that costs divines, with all its searches. The picks that fit the budget together, then the rest. An unsure idea and a free step are not in it.
- **A typed price** is saved by the upgrade's words (`buyKey`), not its number, and `costOf` uses it everywhere: cards, picks, the Ask box. Older ones (`main:3:0`) are left out, as they could land on another idea after an analysis.
- **How and why** on a plan step ends with the boss DPS and EHP once it is done (`runLine`, from `c_ladder`).
- **Gone:** the calcs `roadmap`, `roadmap_sum`, `c_ladder_gear`, `c_tiers`, their drawings (`rm_*`, `tier_*`, `budget_*`, `gear_ups`, `tree_ups`), Best single buy, and Check an item on the Overview. `main.js` has 27 KB free.
- Tested: unit checks; the page checks on the repo and on the folded copy; by hand on a PC (1536, 1920, 1100 wide) and a phone size: budget, a typed price kept over a reload, Tab through the prices, each sort, Done and undo, each plan, an item pasted, no trade,
  an analysis with no plans, the links from the Overview.
- Not tested: the Windows window, a real phone, whether a search finds what a row asks for.
- **Overview** (`src/overview.js`, a part of `guide.js`; styles at the end of `look.css`): the coach, `ov_steps` (three steps, `topSteps`), `ov_weak` (only a failing check that neither the coach nor a step says), `ov_figs` (one row), then
  closed sections. On a PC it went from 6,662 to about 2,000 pixels in Details for the owner's build. The few words beside a section's name are `OV_META`; one that gives null hides its section.
- **A hidden part may not be drawn again when its data comes,** so what is there at all is settled in `ovShow` (on every change of data), not in a drawing.
- **A weak or fair area** links to the step that helps it most (`weakFix`), in place of the Weak spots list. A risk a check already flags is left out (`riskSaid`). Bosses with the same figures are one row.
- **Gone from the Overview:** the headline cards (`kpi_*`), At a glance, the plan's cards (`do_next`), the budget question (Upgrades and Analyse ask it), Copy a build summary (it is under More), the short forms of the mapping score and Waystones, and
  the Passive points table on the tree. The old names of sections in a saved arrangement are still read (`OV_WAS`).
- **Found and fixed:** After your plan rose when a step was ticked off. Two causes: `rest` in `c_live` added every gear and passive idea instead of the plan's steps; and `live_run.py` wrote its result as a merge without deleting what the last analysis
  had, so gear rows kept old passives and old slots. It deletes them now, as `finish.py` did; until the next analysis `lvOwn` in `live.js` drops what does not belong to a row. A leftover it cannot see is a `with` or `r` on a row that has none of its own.
- Tested (Overview): unit checks; the page checks; by hand on a PC (1536 by 730, 1920 by 950) and a phone size, in both views: three builds (one with only the quick result), the lane links, Done and undo of every step of a plan, Follow, Playing for, each
  section, Open everything over a reload, a saved arrangement with the old names, the link from the Ask box.
- Not tested (Overview): the Windows window, a real phone, a real save by `live_run.py` (only a made-up one).

## Redundant now (reviewed 29 Dec 2026, nothing removed yet)
Found by reading the code, by opening every page (PC and phone, Simple and Details) and noting what never showed, and by reading what the live dashboard stores. The owner picks what goes.
- **Repeated on the page (Details), done:** Upgrades and the Overview, which drew the plan's cards again. Passive points table repeats Where your points go and Keystones and notables. Pinnacle boss readiness shows two bosses with the same figures (true of both
  analyses looked at). Done with One view: the Overview and both of these.
- **Never shown, safe to take out:** `compare` and `boss_check` in `src/more.js` (about 6 KB; no place on the page has them); the Skill gems and supports panel (`#sec-skills`, `gems_body`, `gems_err` in `core.js`: the analysis writes no swaps there, so
  it is always hidden; keep `c_gems`, the Ask box reads it); `ICONKEY` in `core.js`; `welcome` in `src/refresh.js` and the "shared with you to look at only" text in `setup.js` (the live dashboard is private, and the app draws its own); the hidden `#e-salv`
  field, always 0; `foreign` and `NUM` in `craft_app.js`; `scrF`, `coll`, `NUM`, `sd0`, `needsRare` in `craft_engine.js`; the change log's code for Build entries, which `logRows` leaves out; about 11 KB of styles for classes nothing uses, mostly in `page.css`.
  In Python: `with_runes` in `gaps.py`, `shown` in `whatif.py`, and a few unused imports and variables.
- **Bundled for nothing:** the app carries `top_builds` twice (376 KB each). No page reads the one in `data/`; only the kit's copy is used (`FILES` in `local/build_download.py`).
- **Stored on the live dashboard:** `files/pics.css`, `files/pics.js` and `files/pics_data.js` are from 22 Dec and not loaded. **Do not fold with that `pics_data.js`:** it has 91 item pictures, and the one inside the live `asc_art.js` has 410. Six Build entries in the stored change log are never shown.
- **Kept on purpose:** the typed-in hourly figures (shown until prices load), the messages for older analyses (app users may have some), Archivo in `app/font/` (the box over the game still draws in it).

## Still true? One command, on request (29 Dec 2026)
The item was "Ready for a new league". The owner asked for a check he can ask for at any time, as things change within a league too. `CLAUDE.md` has the steps for "check it is still relevant".
- **`local/tools/refresh.py`** (20 seconds, 2 to 4 minutes the first time): runs the 13 data scripts in order on a copy and compares. `--update` keeps what changed, builds, runs the unit checks. A step that
  fails, or leaves a file under 70% of its size, leaves nothing behind. `gems.py` and `explain.py` wait while poe2brain's database is older than the patch (1.0.0 today): they would bring old words back.
- **`local/tools/rules.json`**: 26 things a person typed in, where they are, what makes them old (the game's own words, a patch, a league, a number of days) and how to check each. **`seen.json`**: the game's
  words at the last look, so a changed omen or passive is shown as was and is. A unit check fails when a rule is no longer where the list says.
- **Found by the first run, and corrected:** Pounce was missing from the travel skills (`mapping.py`); Fully Broken Armour lasts 15 seconds, not 12 (`conditions.py`); Shrouded Mail is a tier 2 base; Tornado Shot's
  wording. `bases.py` also wrote bases of equal worth in a random order.
- **How well the 26 were looked at:** held against the game's words today: orbs and omens, the bench, conditions, caps, quests, travel, monsters, Waystones, the glossary, the Atlas. Taken from earlier work of 27 to 29 Dec: the
  Strats tabs, how to do it, hourly figures, our own weights, good mods, the sample. **Only noted as they are, not judged:** which mod families each catalyst boosts, today's list of traded currency, the skills that are never the main one,
  30 bases and uniques without a picture, 27 bases without tier labels.
- **The league is named in one place**, `cr_prices.json` (`prices.py` finds it). `read_worn.js` and `read_top_builds.js` take it from the page they run in.
- **Another league's top players** (`agree.now`): they still give ideas to measure, but neither back a passive nor rule one out; the row says that only Path of Building backs it, and the analysis says which league they are from.
  The item said "marked unsure". That would have taken every passive out of the plan at the start of a league, so it was not done that way. Trees read by hand carry their own league (`notables_league`).
- `engine.py` takes Path of Building's newest tree folder. `bootstrap_pob2_git.sh` only repairs `0_5` when that folder is there: read, nothing to change.
- **The page says when the game has moved on** (`game_moved` in `src/guide.js`, above every page). The nightly job runs `refresh.py --night`, which writes `game` into `cr_prices.json`: a new patch (the first three numbers)
  or a new league always shows; a smaller update only when it changed the game's data or the words under a rule. It goes once `--update` has run and every rule a patch or league makes old has its `--ok` (both write `game` again), but for
  the rules marked `quiet`. Only the owner sees "Tell Claude: check it's still relevant". The live dashboard gets it with the morning price copy, a scheduled task that names the parts it copies: a new part of `cr_prices.json` has to be added there.
  The hourly farm figures (`earn`) were never copied for that reason: the live Strats list showed the typed-in ones until 29 Dec 2026.
  Tested: a pretended small update with and without an effect, a patch and a league, each through the nightly path; the line on a PC and a phone size. The job ran on GitHub (29 Dec). Not tested: a real patch, the morning copy with its new parts, the owner's hint on the live page.
- Tested: unit checks; `test_worn.js`; the page and crafting checks (81 pass); a pretended patch and league with a changed omen and a broken source, each told apart; one Master at Arms build through the whole
  analysis twice: in this league as before, and in a pretended next one, where 3 agreements and 8 disagreements with top players were gone, every passive said it rests on Path of Building, and the summary said why.
- Not tested: a real new league or patch, the two browser scripts on poe.ninja itself, `top_builds.py`, a new tree folder on a PC, the Windows window.

## Whole items (29 Dec 2026)
A gear step was a two-line swap on the worn rare: it kept your four best lines, which no item for sale does.
- **A step of the plan** (`whole.py`, `whole_pieces` and `wholes` in `autoplan.py`): up to three whole rares a slot by the plan's weights (cheap, fair, strong) and two by EHP alone (not for weapons). Same base, runes, quality and
  anoint. What the build needs from the slot stays (resistance up to what it is short of without the piece, attributes, Spirit, movement speed, skill levels), then the lines that do most, on tiers and in numbers set by
  `knobs.WHOLE`: our own choice, not moved by `sway.py`. Only mods with an ordinary roll (`mod_odds.json`), three a side, one of a family, from one item level.
- The row takes the fair one, or the strong one where only that gains 1 or more by the plan's sum, and the plan stacks that item. `range` holds the least and the best as multiples of the row's own result, so the page
  (`rangeLine` in `src/guide.js`) can use it in any of the three plans. A slot where none gains gets no row; its note under Everything that was checked has the strong one's figure (`NOWHOLE`).
- A piece is written as line swaps (`replace`; '' takes a line out, a new text can be two lines), so `followed`, `plans`, `live`, `mkups` and the what-ifs go on reading it. `swap_all` on META is what `followed.undoes` reads. `whole.build` gives
  None when the swaps would not give exactly the item meant; that slot then falls back to `variant`.
- **An item in hand** (Check an item and the Ask box): `itemMeasured` in `local/app.js` asks `/api/item`, which runs `measure_item.py` on the last analysis's build with its conditions (`measure.json` in the run folder, so only
  analyses from now on). The page's own sum shows at once, is called an estimate, and gives way. The live dashboard has only the estimate. Not measured where an upgrade in that slot was ticked off since.
- **Mod tags matter.** Path of Building reads `{tags:...}` on an item's lines for catalysts and for passives that raise some kinds of mods: the same ring without them read 5% less boss DPS. New lines and pasted items get theirs from its own mod lists.
- **Time:** none to speak of, so it is on for every slot. `test_spark` 5:40 for 5:36, `test_shock` 12:53 for 13:21 (it needs fewer measurements after the first round).
- **What moved:** `test_shock`, a well geared build: rings, belt and gloves lost their small gear rows, the main weapon and the boots gain only from a strong one. `test_spark`: weapons 27% and 19% became 20% and 22%.
- Also fixed: Check an item and Try changes said a resistance "falls below 75%" when an item raised one that was already short.
- Tested: unit cases; whole analyses of `test_spark`, `test_shock` (before the tags, then its choosing again with them), `test_minion` and a no-trade `test_spark`; every worn rare of `test_shock` pasted back as the game writes it measures 0.0% on all three
  figures; the item box on a PC and a phone size; the page checks (all but the one that still asks for Archivo); Go tests.
- Not tested: a real copy from the game (above all a ring or amulet with a catalyst: the numbers are taken as the item reads them), the Windows window, a followed ring or weapon met by a whole item, a smart refresh, the owner's own character,
  whether the trade search finds such items, the live dashboard itself after publishing.
- Not done: steps that close a resistance (`fix`, `cover`, `fixc`) are still one line changed on your piece. A corrupted item's extra socket is kept on the new one. No price is known, so cheap, fair and strong say nothing of divines. What top
  players' whole items look like is not used (the optional item Ready-made goals would give that). A magnitude line on a pasted item is taken as counted already.

## Refined look (29 Dec 2026)
- **Styles** are in `dashboard/look.css`, loaded last (folded into `strats.css` on the live dashboard: `page.css` there has 5 KB left). The colours are variables in `pics.css` (`.pg.pg`), where the rules it replaced were
  taken out. Dark greys written by hand in the older stylesheets were moved to the page's hue by a script.
- **Font:** `font.css` holds TeX Gyre Heros, a free Helvetica (Windows has none and would show Arial), in 400 and 700 only. `--font-anthropic-serif` points at it too, so item names are Helvetica.
- **Frost:** `src/frost.js` (in `guide.js`). `FROST` is 8 by 6 points for each class, made by `local/tools/frost.py`, which stops if text over any of them falls under 4.5:1. Run it when `class_art.py` makes a new sheet.
  The menu keeps the last character's colours on the pages without one (`localStorage` poe2-frost).
- **The column** (1440 wide and 700 tall or more): `.fr` is the art and the sheet; the name and buttons (`#top`) and the tabs stand on it. `--pt` is the height of the art, less on a short window; `--fr-top` is measured, so the
  tabs follow whatever stands above them. The computed height is read, not `offsetHeight`, which counts Text size twice.
- **An empty slot's rare** shows a plain base of its kind (`SLOT_PIC` in `pics.js`).
- Checked: the page checks on the repo and on the folded live copy (all pass but the one that still asked for Archivo); 1440, 1536 by 730, 1680 and 1920 wide, a phone, five classes, the orange accent, Text size, Ask from another
  page, the end of a long page. Not tried: the Windows window, a real phone, the crafting suite (its code did not change).
- Not done: the box over the game (`app/clip_draw.go`) still draws in Archivo, from `app/font/`.

## Strats: one list of farms, one page for each (29 Dec 2026)
- Three tabs: Farms, Atlas choices, League. What shows is decided at the end of `strats_maps.js` (`go`, `head`, `FARMS`, `GUIDES`, `OUTSIDE`); the old tabs are still
  panels of their own, shown inside a farm. `StratsKit.tab(name)` still takes the old names. The place is kept in the browser (`strats-nav`).
- **Owner's rule:** Strats never judges what a build can do. `HARD` marks a farm easy or hard for everyone, from what guides say; a farm in between has no label.
  `ASKS`, `lacks` and `guideBuild`, which did judge, are gone.
- Older sections below name Map setups, its chart and its goal buttons: the chart is now the bar in each row of the list, the buttons are the list.
- Tested: every farm and its guide part, PC (1536 by 730) and phone (393), Simple and Details; the page checks on `main` and on the live copy. Not tested: the Windows
  window, a non-ivory accent. The League, Temple, Genesis and guide panels moved but were not redrawn.

## Strats checked against 1.0.1 (29 Dec 2026)
Every tab read against 1.0 and 1.0.1 guides, the patch notes and the game's own Atlas tree (RePoE, 1.0.1.2.2).
- **New:** setups `cleansed` and `grand`, and a Trial of Chaos tab (`strat_trial`, `TRIAL_MODS`). `earn.py` reads `cleansed` and `trial` from the
  guide pages; both rest on one player so far, so they show as "about". The three tablets' modifiers on Cleansed maps are our pick, and the page says so.
- **Removed:** the Strongboxes setup (no 1.0 report; guides call it a bonus, not a farm).
- **Corrected:** Abyss is two Abyss Tablets and one Delirium Tablet (omens come from the Depths); Breach has one Hiveblood tablet; castles reset only
  from burning battles at Tier 15; two thirds of the enemy's Army Power starts a battle (guides that say half are older); Chaotic omens are out of
  Ritual; Armaments of Evil is a choice; On the Wind has a third option; the Research Room's extra room is off since Hotfix 5: put it back when it returns.
- Kept with a warning: the Delirium fog bank (no 1.0 report) and the Snake board (two built in 1.0 on a planner site, no income known).
- Two options of Armaments of Evil have no text in the game export: their wording follows the patch notes.
- `EARN_NEW`: prices read up to 29 Dec lack the new farms, so the typed-in figure stands in for them.
- Tested: unit checks; the page checks (`files,pages`); all 11 setups and six other tabs on a PC and a phone. Not tested: the next nightly read of the
  two new farms on the real pages, the Windows window, anything in the game.

## Guidance: where the build stands, how sure, how to do it (29 Dec 2026)
The owner asked for a night of improvements with guidance first, for beginners and pros alike. Page only, but for one line cut (below): it works on analyses that exist.
- **`src/guide.js` and `src/motion.js`** make `dashboard/guide.js`, a file of its own: `live_fold.py` puts it at the end of `strats.js`, as `more.js` has no room on the live dashboard. What other files call in it is on `window`
  (`guideCard`, `coachBox`, `guideBuild`, `craftWhy`), and each call checks that it is there.
- **Where the build stands** (`standing`, `coachBox`): Damage and Speed from the mapping score (75 strong, 55 fair), Survival from the biggest hit against its target, Resistances from the checks. The bars are ours. `planFit` offers another plan only when
  Survival is what to fix and the plan followed takes EHP off, or Damage is and the plan is Survival. Not on a quick result, and Damage has no word while playing for bosses.
- **How sure** (`sureOf`): 3 dots measured and used by half of top players, 2 measured, 1 `unsure` or `clash`. For an analysis from before the `unsure` field, `doubtOf` in `core.js` reads it from the text the analysis wrote
  (a buff counted as always on, part of a gain an estimate). A step of the plan can carry the mark and keeps its place.
- **How to do it** (`howTo`): by kind of row (passive, gear, rune, gem, Spirit, corrupted). Refunds at the Hooded One, checked against 1.0 guides on 29 Dec. `whyLine` replaces the first sentence on a card when the analysis's own is about its method.
- **Why this** under Do this (`whyMove` in `craft_app.js`, the words in `craftWhy`): by kind of orb, only what always holds.
- **Gear plan in Details** (`guideRow`, called from `rm_list` in `plan.js`): the same dots, steps and reasons as the cards; a step under 0.5% on DPS and EHP says what it is for.
- **The Ask box** (`guideAsk`, called first in `aqAnswer`): how to do the step it just named, how sure that is, and where the build stands.
- **What does not work comes first:** short of an attribute or of Spirit is the headline before resistances (`broke` in `standing`).
- **Step by step:** `.trk-on` on the crafting page hides the plan's own copy of the move, and in Simple the plans and rerolls. The recommended tree has a colour key (`.tm-key`).
- **Why an idea is not in the plan** (`whyNot`, `shortOf` in `guide.js`): read from the sentences `autoplan.py` writes and from the plan's own steps; a unit check fails when those sentences change. Nothing is said when neither explains it.
- **Next levels** (`levelUps`, in `coachBox`): ideas paid for by points from levelling, best per point for the plan followed. None that is unsure or leaves the character short.
- **How to do a crafting move** (`craftHow`, drawn by `howMove`): by kind of orb, checked against 1.0 guides on 29 Dec. Only the move itself, as the owner wants. The fold stays open once opened (`HOW_OPEN`).
- **Home and Overview agree** (`nowKeep`, `nowOf`): the Overview keeps its figures in the browser with a mark of what they came from; the card shows them while the mark holds, else the analysis's.
- **Check an item** (`aqItem`, `aqStep` in `live.js`; was Found a drop?): on the Upgrades tab. `aqStep` holds it against the plan's step for that slot. The biggest physical hit comes from `c_defence` (`physNow`), as everywhere else. The PoE2 trade site has no copy button of its own (add-ons only), so the page says to copy the item in the seller's shop; that was not tried in the game.
- **One visit to the Hooded One** (`treeOrder`, called from `tm_plan_msg` in `tree.js`): refunds by name, then picks per weapon set. Not shown when a change moves passives between sets or opens a locked one.
- **No trading** (`howTo`): gear steps say how to find or craft the piece. `guideCard` also takes the analysis's notes on its own searches and caps off the card.
- Looked at on 29 Dec at 360, 393, 768, 1024, 1366, 1536 and 1920 wide: nothing runs off the side.
- **Order and progress** (`guideOrder`, `guideProg`): the column with the next step is first in plan order (from 961px), and a bar counts the plan's ticked steps.
- **A bone is counted** as a hit or a miss when its hidden mod is revealed (`moveDone`), so the verify skill's counting check passes again (79 pass, 0 fail, 29 Dec).
- **Motion:** only after a press, never on load, off with the system's reduced motion. A list is often drawn twice for one press, so a moving step hands its movement to its new copy (`mvAct`).
- Fixed on the way: the card on Home showed the gain before the plan; a lost notable's text was cut inside a line (`whole` in `autoplan.py`, from the next analysis on).
- Tested: 192 unit cases and more; the owner's character and the sample on a PC (1536) and a phone size (393), Simple and Details; a plan followed from the panel; the verify skill's files, pages and crafting checks.
- Not tested: a whole new analysis after the change to `whole`, the Windows window, a real phone, a real analysis of a build with a strong or an uncapped side in the panel (made-up figures only).
- Room: `main.js` 3 KB; on the live dashboard `more.js` 2 KB and `page.css` 4 KB (put new styles in `strats.css`); `craft_app.js` 4 KB; `guide.js` plenty.

## Step by step fills itself in (29 Dec 2026)
Asked for by the owner: a copy after a step goes to Step by step, not in as a new item, with nothing to press. Page and `local/app.js` only.
- **One door:** `follows(text)` in `src/craft_app.js` says whether a copy belongs to the craft, for a paste in Your item, a paste anywhere on the page and a copy in the game (`__crClip`); `trackItem` records it.
- **No plan followed yet** (`stepDone`): the same item, a plan that leads (`planLeads`: craft, maybe, aim, mine, blank, item), and a change that fits its next step. That starts the record (`TRK.auto`).
  `stepFits` and `modDiff` in `craft_engine.js` compare how many mods came and went, not which. A change that does not fit is planned as a new item, as before.
- **A good mod landed** (`trkOn`): judged afresh, and while a plan leads the same record goes on to its next step; else the panel closes and the headline says what to do. An exact goal stops at Done.
- **Another item** takes over from a craft that began by itself. One started with the button, or on its way to an exact goal, still says Keep it for now in the app.
- A white or magic item has no name, so there the change has to fit at every step, or a look-alike drop would be recorded. A bone revealed before the copy counts as a hit or a miss.
- With a Stop call the step under it is headed If you carry on anyway.
- `ROOT.__crWatch` (set by `clipDraw`) says that the app is watching copies: the page then does not ask for a paste.
- Tested on the page (1536 and 393 wide) and through `__crClip`: a miss, a hit, unchanged, another item, a look-alike, white to magic to rare, a hidden mod and its reveal, a pasted target to Done, Stop and on again,
  a full item; the known drops; the verify skill's files and crafting checks.
- Not tested: the Windows window and a real copy in the game, a real phone, Forgemarks, Annulment and Fracturing Orbs through a copy, a reload in the middle (the record is not kept over one, as before).
- Not done: a single reroll that leads (What a single reroll could do) has no Step by step: a copy after it is judged afresh. A base with another item level than the goal's (82) is a new item and drops the goal.
- Room: `craft_app.js` has under 1 KB left as stored. Put new code in `craft_engine.js` or `guide.js`.

## The odds of each good mod (29 Dec 2026)
Asked for by the owner. Page only: "A hit is one of these" (the plan card, the other routes, Step by step, Copy) says how likely each mod is on this move.
- **`landOdds`** in `craft_engine.js`: exact for every orb, omen, Forgemark and bone, counted over 6000 tries for an Orb of Alchemy. One mod at a time they add up to the "to hit" above them.
  With two mods or a bone they add up to more: a bone's odds are the chance that the mod is among the ones offered, and the page says so.
- **`goodOdds`, `goodList`** in `src/craft_app.js`: what the move cannot land (wrong side, too high for the orb, boss or essence only) goes last and is folded. An essence or an annulment rolls none of them, and the list says so.
- Tested: `local/tools/known/test_odds.js` (new: against the odds of a hit, and against 20,000 orbs used), six rings on the page on a phone size and a PC, Step by step, the verify skill's files and crafting checks.
- Not tested: the Windows window, a real phone, Copy's text read back, a Forgemark or a real reveal on the page (both only in the script). The box over the game still says only the total.

## Crafting has no budget (29 Dec 2026)
The last item of the owner's interview. Page only.
- **No budget box and no "over budget".** A simulated craft still has to end: at `FAR_DIV` (150 div) it counts as not finished. "Chance inside budget" is gone from both menus.
- **The call on a good item** (two good mods, or one on a magic item, and a base that is not weak): `byOdds` puts the best chance first, and of plans within 5 points the cheapest (within 10 when it costs less than half: our reading, 29 Dec 2026). Craft from 20% when it fills a free slot, from 60% when it rolls over what is there.
- **Money speaks only when it is no close call** (`sane`): a plan that loses even at twice the estimated sale price does not lead; nor does one that rolls over mods already there and does not earn its cost back. This is our reading of "do not steer":
  without it a full ring worth 12 chaos was told to spend 3.4 div. The page says when a craft costs about what it adds.
- A weak start is judged as before, by estimate, and is never more than a gamble. Single rerolls are still ordered by worth; the plan wins over one when its odds are as good.
- More plans now start with a bone (Desecrate), as its odds are better.
- Tested: the 26 known drops (all calls right), the ready-made goals, nice to have and smart checks, the verify skill's crafting checks: all pass.
  The known resistance check passes now.
- Not tested: the Windows window, a real copy, very dear goals (past 150 div), the time a plan takes on a slow PC.

## Unsure suggestions (29 Dec 2026)
The fourth item of the owner's interview. It works from the next analysis on.
- **What counts as unsure** (`DOUBT`, `doubt` in `analysis/scripts/agree.py`, from the flags `autoplan.py` sets): the gain depends on distance, or on a condition that may not hold (Lineage gems); it replaces a support most
  top players keep, or a unique, that Path of Building cannot judge; it gives up a buff it sees nothing from; it was picked by its text. The row gets `unsure`, one sentence, and is never a step. Clashes keep their own tags.
- **What does not:** something hard to find (a drop, a corruption, random mods, a gem of a later area) or that leaves you short of something. The number holds once you have it, and the row says what it takes.
- **A notable nobody can give a second opinion on** (no trees read for the build) gets `alone` and stays a step. That is true of every notable of such a build, so the page says it once over the passives, and inside each card.
- **Open points of another weapon set:** the pick measured there is now the step, where one gained. The one picked by its text came first before; it is now unsure and in no plan, and a finding says when that leaves the points open.
- **The page:** `apart` in `src/core.js` says which rows go last; `unsureCards` and `unsureBox` in `src/more.js` draw the group, for passives, gear and gems, in plan order and sorted by a gain. The Ask box names them last and leaves them
  out of what a budget buys. An analysis with no plans keeps them out of its numbered list too.
- Tested: the unit checks; whole analyses of the sample Spark build (10 rule checks passed), `test_rage.json`, `test_trigger.json` and `test_shock.json` (every known answer holds; rage and shock each have one real unsure row, a buff swap Path of Building cannot judge);
  the group on a PC (1536) and a phone size (393), Simple and Details, in plan order and by DPS, with and without plans, on a result with four rows marked by hand; the verify skill's files and pages checks (16 passed).
- Not tested: an idea picked by its text in a whole run (no test build has one), a Claude-made plan with `unsure`, a smart refresh, the Windows window, a real phone, a new analysis of the owner's character, the live dashboard inside Claude (its published files were opened in a browser with the owner's character: 22 checks passed).
- Not done: part of a gain being an estimate (how long a boss stays Shocked), a step close to the bar, and charms and flasks scored by rule say so in their text but are not called unsure. The full table under Details names the reason but keeps
  the rows in their places. Passives over a build with no trees read are not held to a higher gain.
  `more.js` on the live dashboard has about 3 KB left.

## Top players against Path of Building (29 Dec 2026)
The third item of the owner's interview. It works from the next analysis on.
- **The rule** (`analysis/scripts/agree.py`; `topsay`, `disagree`, `liked` in `autoplan.py`): a passive, keystone or ascendancy swap is a step only when it gains, 35% or more of top players take it (`FEW`)
  and it gives up nothing half of them take (`MOST`). Both figures are ours; 35% is also where the list of notables stops. Only the notable or keystone the change is about is judged, not the way to it.
  Small passives get no opinion.
- **Where the shares come from:** notables from `top_builds.json` or the run's `top_counts.json`, so only for builds whose trees were read (three in the file). With none there is no opinion, the plan is as before,
  and a finding says the notables rest on Path of Building alone. Keystones and ascendancy picks are there for every build listed.
- **A clash is a row, never a step or part of the three plans** (`clash` on the row, `plans: false`): `top` when top players do not back it, `pob` when half or more take it and it gains under 1 in the plan's sum here
  (`AGAINST`, the three most taken). Both sides are the first sentence of Why. A row they agree on says who takes it.
- What pays: passives most top players take come after the others (`liked`), and a payer that costs too much is passed over where the search used to stop. Notables from 35% are tried (was 45%).
- The raw list of best passives says how many top players take each, when their trees were read.
- **The page:** the tag on the card (`upCard` in `pics.js`), a group of its own under the passives whatever the goal (`passSplit`, `passBox` in `more.js`), last in the Ask box's answers (`aqNext`).
- Fixed on the way: the finding about our own weights went missing on some builds (`over`, a function, was overwritten by a number in `autoplan.py`).
- Tested: 189 unit cases; the whole analysis of `test_rage.json` before and after: Aspect of the Sisters (+16.4%, under 35% take it) went from first step to a clash and Cruel Methods (+3.1%, 74%) came in, so the plan adds
  63.9% where it added 80.1%; every known answer of `test_rage.json` and `test_shock.json` holds; the verify skill's analysis check (the sample Spark build, no trees read: 10 passed); the group on a PC (1536 by 730, Details) and a phone size (393, Simple); the verify skill's files and pages checks.
- Not tested: an ascendancy swap or keystone that clashes in a whole run (unit cases only), whether a build with no trees read gives the very same plan as before, a Claude-made plan with `clash`, a smart refresh, the Windows window,
  the owner's own character, the live dashboard itself after publishing.
- Not done: anoints are not compared, as top players spread theirs too thin. Try changes knows nothing of it. The trees read are 12 to 38 a build, so a share moves by 3 to 8 points with one player.
  `main.js` has 5 KB left of 256.

## No going back on advice already followed (28 Dec 2026)
The second item of the owner's interview. It works from the next analysis on; the page only gained a tag.
- **What was followed** (`analysis/scripts/followed.py`, `ledger`): an upgrade of the last analysis that the new build code has and the last one had not. Saved as `analysis.followed` (the last 60),
  so it holds over later runs too, and dropped once the player undoes it. Passives count when all of them are there, whatever paid for them. A Done tick only settles a rare in that slot whose lines do not say which upgrade it was.
- **What undoes it** (`undoes`): giving up a passive it added; paying again for most of what it dropped; swapping out its gem, unique, anoint, rune or the line asked for on a rare (a better roll of that line is fine,
  and a unique over a Cheaper piece is the next step, not a way back). A path over one dropped passive with points from levels is not one.
- **The bar:** `knobs.BACK`, 10% in the plan's own sum, alone and once stacked (`weak`, `floor` in `autoplan.py`). The figure is ours; the owner said "a big gain". Below it the change is no step and no option: one finding says how many and the best of them.
  The bar is off, and the row says why (`why_free`), when the level is higher than at the last run (even by one, as the owner asked), or the main skill, the focus or Damage or defence changed.
- Passives taken on earlier advice pay last (`MINE`). A resistance under its cap may still go back on advice, and says so.
- **The page:** the tag "Goes back on earlier advice" on the card (`back` on the row, `upCard` in `pics.js`), the reason first under Why. `previous` in the request carries `followed`, `focus`, `safety` and `done` on each upgrade
  (`local/local.js`; `live_run.py --settings` for the live dashboard).
- Tested: 184 unit cases; whole runs on the sample Spark build: analysed, three defence passives of its plan followed, analysed again. The choosing before this change went back on them three times (once as a step), now never.
  With nearly every passive that could pay marked as followed: one change held back, two over 10% kept as options and named; the same with a level gained: named with the level. A first analysis gives the same plan as before, to the letter.
  The tag on a phone (393), the request built on the page with and without a tick, `live_run.py`'s request.
- Not tested: gems, items and anoints in a whole run (unit cases only), the tag on a PC's Upgrades tab (same card), Check the weights with followed advice, a smart refresh, the owner's own character, the live dashboard itself after publishing.
- Not done: advice followed before the last analysis is not known, as only its names were kept. Charms, flasks, jewels chosen by hand, quality and corruption are not guarded. The three plans (`plans.py`) and Try changes do not know about it.
  `main.js` has 5 KB left of 256 (8 on the live dashboard): the next page change should move something out first.

## Crafting shows only the next step (28 Dec 2026)
Page only: no analysis is needed. The first item of the owner's interview. Every roll changes what comes after, so nothing past the next move is shown, copied or said.
- **The rule:** `theMove(r, nx)` in `src/craft_app.js` is the one move of a plan: the engine's next move on the item as it is (`nextStepDetail`), in the plan's words (`planMoves`).
  The plan card (`movesHtml`), the other routes (their fold is now Next step), Step by step (`renderTrack`) and Copy (`planText`) all draw it. A new place that words a plan should call it too.
- **One move can be two visits:** a mark does not show on a copied item, so a Forgemark (or the mark on an essence mod) carries its Reforge in the same move (`then`). A catalyst goes with its Exalted Orb as before.
- **Gone:** the list of later steps, "What it can ask for after that" on the adaptive plan, "After that" in Step by step, "One run that worked" under Numbers, the sentences that told the move after
  ("Then fill the open slot again", the useless reveal, "It took another mod instead?"), and the arrows between a route's orbs (`.cr .plan .route` in `craft.css`: what it can use, with no order).
- **Stays in view:** the goal (the line over the plans; with any good mod, "A hit is one of these" when the move lists none), the odds (the facts row; Step by step's heading now has "to finish on this item"),
  Done when and Stop when. The box over the game says the three after its move (`keep` on `nextMove`, fitted into the box's 260 characters by `fit` in `gameAnswer`: the goal's names go first when it is too long).
  "N% by the end" in the box went: "to get there" says it.
- **Room:** `craft_app.js` is 251 KB as stored, of 256.
- Tested: on the page on a PC (1536 by 730, Details) and a phone size (393, Simple): a ring with three good mods, a full ring (an alloy), a white and a magic ring, a goal from a white base followed through
  Step by step (magic, rare, a hidden mod, a full item: start again), Forgemark routes (mark and bench in one move), the text of the box for each; the unit checks; every known drop;
  the verify skill's files and crafting checks (66 passed, the one known resistance fail).
- Not tested: the Windows window and the real box, a real phone, Copy's text read back (the clipboard), a catalyst route and a reveal with Omen of Light on the page, `test_smart.js` and `test_nice.js` (the engine did not change),
  the live dashboard itself after publishing.
- Not done: a single reroll (What a single reroll could do) still lists its two steps where it has two (Annul and refill, +3 to +4): it is priced as one go. The other routes still name every orb they can use.
  `smartMoves` still works out the later moves, unused. The adaptive plan's Stop still points at Step by step, since only a followed craft knows what the first item cost.
  The numbered badge on the one move is always 1 outside Step by step (the verify skill reads the step by it).

## Must-have or nice to have (28 Dec 2026)
Page only: no analysis is needed.
- **The rule:** `TARGETS` holds the must-haves alone, so success, cost, bases and Done need no special case. The extras travel on it as `TARGETS.nice` (`resolved` in `src/craft_app.js`); a list made
  from it by filter or map has none, on purpose. In `S.targets` an extra has `nice: true`. One must-have is always kept: the first mod becomes one when none is left.
- **The engine** (`wantSet`, `niceStep`, `niceOdds` in `dashboard/craft_engine.js`): an extra is taken on a reveal when no must-have is offered, and is marked for a Forgemark last. The cost of a plan never counts
  the extras. How often finished ones have them is counted on up to 300 finished items of the simulation, after filling their free slots with the best Exalted Orb that costs at most 3 times the least a hit.
- **The page:** a second menu beside the tier (`.tsel-n`, `setNice`), which plans again at once, also mid-craft; the odds under Do this (`niceLine`); once done, the safe orb and Go for (`niceLeft`), also in the text of the
  box over the game (`niceSay`). A sale price and the search for a finished one go by the must-haves.
- **Room:** the text under Sources and limits moved to `sources` in `craft_engine.js`. `craft_app.js` is 251 KB as stored and `craft_engine.js` 237, of 256 (the last sections counted in thousands of bytes, of 262).
- Tested: `local/tools/known/test_nice.js` (new, 20 seconds); on the page on a PC (1536 by 730, Details) and a phone size (393, Simple): a goal from a white base with one and two extras, all versions, the only must-have
  removed, a reload, a pasted target on a rare ring, Step by step with an extra landing, a change mid-craft, done, Go for, a full item, a new drop after it, the text of the box; the known goals and items; the verify
  skill's files and crafting checks (the one known resistance fail).
- Not tested: the Windows window, a real phone, a reveal's words on the page, a typed sale price with extras, the live dashboard itself after publishing.
- Not done: the plan that adapts sees an extra as any other mod, so it can take one off while a must-have is missing. Ready-made goals and pasted targets start with every mod a must-have. The filling is not a step of
  Step by step: it is named on the Done card.

## Ready-made goals: Defence, Attack, Caster (28 Dec 2026)
Page only: no analysis is needed.
- **The rules** are `readyGoals` in `dashboard/craft_engine.js`: which mods suit each kind, at most one of a class (one flat damage mod, one elemental resistance), three mods, two on weapons and quivers.
  The wanted scores (moved toward what is worn) and the odds pick inside them. Movement Speed leads on boots, Spirit on body armours and amulets. Left out: two-line, essence-only
  and desecrated mods, all resistances where any one can be asked for, skill levels on gloves (they made it ten times dearer).
- **The buttons** (`themes`, `themeBar`, `themePick` in `src/craft_app.js`, over the versions in `#vers`) show with two kinds or more, or when the mods were changed. The version stays when the
  kind changes; the kind picked last is used for the next item (`S.theme`). When only critical hits fit, Attack and Caster are one button, Damage (helmets).
- **Room:** the loot filter's rules moved from `src/craft_app.js` to `lootFilter` in `craft_engine.js` (the text came out the same, two sets of ticks). `craft_app.js` is 256 KB as stored and `craft_engine.js` 235, of 262.
- Tested: the mods picked on all 49 kinds of item; plans on 11 of them; buttons by mouse and keyboard, quick taps, the kind remembered, a price cleared, a reload, a tier by hand, no mods, Step by step; a phone
  size (393, Simple); `local/tools/known/test_goals.js` (new); the verify skill's files and crafting checks (the one known resistance fail), the unit checks, the known drops and goals.
- Not tested: the Windows window, a real phone, the live dashboard itself after publishing.
- Not done: Attack on an amulet means Melee Skills (a bow or spear player changes it by hand). No kind for minions. Life leads on energy shield bases too.

## Cheap, Good and Great, and one plan (28 Dec 2026)
Page only: no analysis is needed. Before it, all 8 kinds tried started on a goal said to lose money, and the Buy card counted bases for another plan than Do this.
- **Three versions** (`VERSIONS`, `runVers`, `renderVers`, `verPick`, `#vers` in `src/craft_app.js`): the goal's mods at T4, T3 and T2 or better (a mod with fewer tiers
  stops at its last). The one picked is planned as before, then the others in the background with the same settings; a tap shows a finished plan at once.
  Good is picked at the start. Versions that come out the same are dropped, and with one left there are no buttons (quivers).
- **A goal is planned like a pasted target**: `S.copy.made` makes `aiming()` true, so the headline is How to make it, by chance and currency; a typed Real price finished brings
  profit back. A price goes with one set of mods at one version (`verPrice`). It holds until the item is finished or Drop the goal.
- **Changing a mod plans again by itself** (`goalEdit`): the version keeps its tiers, a tier set by hand picks none. Mods picked by hand on a pasted white base do the same.
- **The Buy card is always for the plan under Do this**, also with a typed price and for Craft this. It no longer looks for the route that lets a base cost most.
- Tested on the page: 13 kinds on a PC (1536 and 1920 wide), Simple on a phone size (393): each version against its plan and Buy count, add, remove, a tier by hand, quick taps,
  a typed price, a reload, a tiny budget, no mods, one mod, Any good mod, a white base pasted, a copied item, a magic and a rare one coming back, Step by step started
  and stopped; the verify skill's files and crafting checks (the one known resistance fail), the unit checks, the known drops, items and goals.
- Not tested: the Windows window, a real phone, a jewel, five or six mods, the box over the game, the live dashboard itself after publishing.
- Not done: Great can cost no more than Good (a wand), when a sure essence gives the higher tier; nothing points that out. What the bases cost is not in the figure. Three
  mods take about 10 seconds for all three.

## Paste a target, and missing prices (28 Dec 2026)
Page only: no analysis is needed.
- **Paste a target** (`aimHtml`, `aimItem`, `goalOf`, `aiming` in `src/craft_app.js`): the text of the item wanted sets the goal and the item in hand stays the
  start (`S.copy.on`); with none in hand it is Make one like this. Refused with the reason: a unique, another kind of item, too low an item level, a mod the base cannot roll.
- **While `aiming()`** (also Make one like this) the call is `aim`: How to get there, never sell or vendor, no reroll box. Routes are ranked by `fit`, and costs are currency
  alone (the item's estimated worth counts 0 unless typed). Another white base counts as a bother of 0.1 div, not Worth crafting from. A typed Real price finished brings
  the profit judgement back. The Buy card gives the count of bases for the plan on show and no price to pay.
- Nothing finishing inside the budget: planned again with 30 times the budget a try, so it still says what one takes (about 45 seconds on a five mod goal).
- The target stays while the same item comes back (`keepGoal`), and is dropped by another item, Drop the target, or Aim for any good mod.
- **Missing prices are ignored in planning** (owner's rule, replaces flagged and never the top pick): `P` in `craft_engine.js` reads them as 0, routes and rerolls compete as usual,
  and `noPrice` only makes the cost end in "+ ?" (named under Numbers). On 28 Dec no orb or omen the planner uses was without a price.
- Tested: on the page on a PC (1536 by 730, Details) and a phone size (393, Simple): a ring to a target, after a step, reached, a reload, dropped, each refusal, from a white
  base, from empty, a magic start, Step by step, five mods past the budget, two prices blanked, the text of the box over the game; the known drops, items and goals; the unit
  checks; the verify skill's files and crafting checks (67 passed, the one known resistance fail).
- Not tested: a real copy from the game or the trade site, the Windows window, a jewel, a desecrated mod in a target, the live dashboard itself after publishing.
- Not done: something without a price counts as free, so a rare one can lead a plan it would be too dear for. A target on another base of the same kind takes the mods only.

## Make one like this: copy an item (28 Dec 2026)
Page only: no analysis is needed. An item pasted on the crafting page (magic or rare, corrupted or not) has the button Make one like this under its mods.
- `copyItem`, `copyNote`, `canCopy` in `src/craft_app.js`: it calls `goalStart` with the item's own base and mods (each at its tier or better) and plans at once.
  Mods with no demand (`DEM.rank`) are left out and named, unless none has any; Copy every mod puts them back. `S.copy` keeps the item for Back to the item, also over a reload.
- The Buy card adds "If one like it is for sale for less than ..., buy it instead", from the currency a finished one takes. The headline is "How to make it", never Vendor.
- Tested: a corrupted ring, a body armour, a ring with six mods and a magic quarterstaff on a PC (1536 by 730) in Details and Simple, a ring and
  the quarterstaff on a phone (393): the plan, Copy every mod, a reload, back to the item, a new drop after it; the verify skill's files and crafting checks (62
  passed, the one known resistance fail), the known drops, the unit checks.
- Not tested: a real copy from the game or the trade site, a jewel, desecrated or essence mods on the page (the engine planned a desecrated one), the
  Windows window, the live dashboard itself after publishing.
- Not done: it always starts from a white base, never from a magic or fractured one that has a wanted mod already. Runes, quality and corruption outcomes
  are not copied. A base that does not drop white is not flagged. `craft_app.js` is 242 KB as stored, of 256.

## The start page (28 Dec 2026)
Page only. The Characters page is called Home (`data-go="home"`, `#view-home` as before) and has four buttons over the characters: `#home-start`
in `index.html`, `START_DO` and `startChar` in `src/characters.js`, `.hs` at the end of `pics.css`. They are away while a character is being added.
- Upgrade my character opens the character used last (`lastChar`), else the first analysed one; with none it opens Add a character. The sample is left out.
- Tested: every button on a PC (1536 by 730) and a phone, with a character and from empty; the look also at 1920 and 800 wide; the page checks (`files,pages`).
- Not tested: the Windows window, a real phone, a non-ivory accent, the live dashboard itself after publishing.

## The unlucky case, and the craft log (28 Dec 2026)
The third and fourth of the four steps towards an advisor top crafters would use, done in one chat at the owner's word. Page only.
- **The unlucky case** (`unluckyHtml` in `src/craft_app.js`, inside the call of Step by step): what is still to spend on a typical run, one in
  five and one in twenty, from the followed plan's own `comb` (`p50`, `p80`, `p95`; "over budget" where the budget cuts it off), and how often
  it stays inside the budget when under 95%. Not shown under a Stop call.
- **The adaptive plan makes a call** (`trkCall`): with Real price finished typed, Keep going while `smart.left` is under what finishing adds over
  selling now, else Stop and sell or vendor. The box over the game and the headline read the same call. On an estimate it is as before: the cost only.
  With a typed price, a warning when the one in five run costs more than finishing adds.
- **The craft log** (`craftNote`, `renderCrafts`, `craftClick`; `S.crafts`, at most 60, this league's shown): Your crafts under More tools, added by
  `bind()` after Your price checks. `TRK` now carries `id`, `exp` (the plan's cost per finished item when following began) and `start` (the
  item's worth then). `trkCommit` writes the entry after every step, so nothing has to mark the end. Sold goes through `logPrice` as a sale,
  which is what corrects the estimates (the price checks did that already: the log is the way in from a craft). Costs are shown against the
  plans and judged from five finished crafts (over 1.5 times or under two thirds), never fed back: currency prices are live, and the rest is luck.
- Tested: on the page on a PC (1536 by 730, Details): a pasted ring followed two steps by hand to Done, logged, sold, kept over a reload; an
  exact goal with a typed price on a set route (over budget shown); the adaptive plan from a goal with a typed price (Keep going, three figures),
  also on a phone (393, Simple). The unit checks, the known drops, the verify skill's files and crafting checks.
- Not tested: the adaptive plan's Stop call and the warning on the page (no plan is offered to follow when it does not pay, so they only show
  mid-craft), a craft over several items, an example (left out of the log on purpose), the box over the game, the Windows window, a non-ivory accent, the log on a phone.
- Not done: the three figures count a replacement as another item like the one in hand, at its worth now: for the adaptive plan mid-craft the
  real replacement is an item like the first one. A sale of an item that is not rare is kept in the log but teaches the estimates nothing. A
  craft followed by copying in game (the box) is logged only if Step by step is on. No export. Simple does not show the log.
- **All four steps are done.**

## Start from a goal: the base to buy, the most to pay, how many (28 Dec 2026)
The second of the four steps towards an advisor top crafters would use. Page only: no analysis is needed.
- **The picker** (`goalPick`, `goalStart` in `src/craft_app.js`): under the paste box, a kind of item and a base (tier 1 first, then tier 2; the kinds are
  those of Bases to buy). Start puts a white one at item level 82 in Your item, sets exact targets from the most wanted mods, and plans
  the three versions (section above). The kind is remembered (`S.goalType`).
- **The card** (`runBuy`, `renderBuy`, `#buy` under the verdict): for any white base with picked mods (`goalOn`: also a pasted one and Craft this). It
  names the base, the most one may cost, and how many for each finished item (the mean, and the count that finishes one nine times in ten),
  with a search for white ones at that item level up to that price (`shopUrl`).
- **The price** (`buySteps` in `dashboard/craft_engine.js`): chance to finish x (sale - profit kept) - currency a try, every miss written off. Profit
  kept is Worth crafting from, for each finished item. The sale is the typed Real price finished; on an estimate, half of it and at most
  `SHOP_CEIL` (1.5) times the currency a finished one takes, as Bases to buy has it, so on estimates the answer is mostly "Nothing" until a
  price is typed: on purpose (an estimate never settles a close call). The adaptive plan is solved again at the price found, up to three
  rounds (`smart.again`, kept by `planSteps`), since it gives up on a base sooner the cheaper the next one is; a set route is the same at any price.
- In Simple the mods and the Plan button stay while a goal is open (`.is-goal` on `.cr`, rules in `craft.css`).
- `local/tools/known/test_smart.js` has a known answer for it (the price is one its plan breaks even at, never under the first round's).
- Tested: that; the unit checks; the known drops (23 of 23); the verify skill's files and crafting checks (62 passed, the one known resistance
  fail); on the page on a PC (1536 by 730) in Details and a phone (393) in Simple: boots and a ring, a typed sale price, an estimate, a goal over
  the budget, one that loses, a typed base price, the same plan twice, a reload, Aim for any good mod, Clear item, an example over a goal.
- Not tested: the Windows window, 1920 wide, a non-ivory accent, the search opened on the trade site (it refuses Claude's browsers), a weapon or
  a jewel, six mods, the live dashboard itself after publishing.
- Not done: only white bases are named: a magic or fractured one with a wanted mod already on it, which is what top crafters often buy, is not
  weighed. The item level is the one planned at (82), not the lowest that can roll the mods. What a base costs today is not known (no
  feed), so the count is for a nearly free base unless a price is typed under Real price as it is. The card takes 1 to 10 seconds
  after the plan on a three mod goal. The bother of another item still counts in the plan, though a stack is being bought. Leftovers of a miss count for nothing.
- `craft_app.js` is 241 KB as stored by `build.py`, of 256. `craft_engine.js` is 225 KB on disk.

## The sample character (28 Dec 2026)
Windows app only: the live dashboard is private and has characters. `local/data/sample.json` (176 KB) is a made-up level 85 Spark Sorceress with a
finished analysis (budget 40, mapping and bosses): 10 thousand boss DPS, 13 thousand EHP, 4 Intelligence and 8% Lightning Resistance short, so
the plan has something to fix. `sampleOpen` in `local/app.js` saves it as the character `sample` when someone asks for it: nothing is added
by itself, so the app still starts empty.
- On its page: a bar in place of the deep analysis box, no Analyse, More or budget question (`#view-char.is-sample`), never out of date
  (`staleText`). `sample: true` on the document keeps it out of the crafting page's targets, price alerts and "your first character".
- **To make it again** after a patch or when the analysis changes a lot: `live_run.py` on a document with the sample's code (5 minutes), then
  `local/tools/make_sample.py <request.json> <merge.json>`. It is never a real player's build: `test_units.py` lets only this one build ship (`SAMPLE`).
- Tested: from an empty app on a PC (1536 by 730) and a phone: open, every tab in Simple and Details, a tick, a reload, Add my character, remove (its
  ticks go too), open again from Settings; the page checks (`files,pages`); unit cases.
- Not tested: the Windows window, the sample beside a real character, a backup with it in.
- Not done: it ages (prices, league), and nothing reminds anyone to make it again. Its damage is low for a level 85 character.

## The quick result, and tap to explain (28 Dec 2026)
Page only: no analysis is needed. Both came from the list for new players.
- **Quick result** (`dashboard/quick.js`; it was `local/analyse.js`, the app's basic check, and holds that code unchanged but for its words).
  `window.quickPanel(id, code)` is drawn by step 3 of Add a character and by the page of a character with no analysis, in the app and on
  the live dashboard: figures from the `<PlayerStat>` lines, up to three steps from `nextSteps`, and what is fine. No prices or searches,
  since a budget may not be set. `runBasic` (app only) still saves it as the first analysis, now from Open its page. Players read "quick
  result"; the code still says `basic`.
- With only a quick result, Details' headline says Sheet DPS, not Boss DPS, and the figure for the plan is hidden (`.kp-quick`).
- **Terms** (`src/terms.js`, `GLOSS`): words found in the page's text, underlined with the CSS Custom Highlight API, so nothing is added to the
  page and no drawing knows of it. Once a panel; not in headings, links, buttons or anything with a pointer cursor (`GL_NOT`). To add
  a term, add a line to `GLOSS`: longer phrases first. Settings > Explain game terms saves `terms: 'off'`.
- `live_fold.py` puts `quick.js` at the end of `strats.js`: `more.js` had no room. **The live `more.js` has about 3 KB left** (craft_data.js is
  in it): move something to `strats.js` before adding to `src/more.js` or `src/terms.js`.
- Tested: Add a character with made-up numbers (healthy, broken, none at all) on a PC (1536 by 730) and a phone, paste to result in 0.9 s; every
  underlined word pressed on each character tab, Strats and Settings, PC and phone, Simple and Details; a pasted ring; the setting
  off and after a reload; unit cases; the page checks (`files,pages`); the live copy's files in a browser.
- Not tested: a real build code with its own numbers, a real phone (Safari's highlights), the Windows window, a non-ivory accent, the live
  dashboard itself after publishing.
- Not done: a keyboard cannot reach an underlined word (What the words mean, under Overview, lists them all). A browser without
  highlights shows no underline, though a tap still works.

## The crafting plan that adapts after every roll (28 Dec 2026)
The first of four steps towards an advisor top crafters would use (the owner's question). The set routes fix their orbs up front; this one
picks the cheapest next move from wherever the item is. Exact mods only: "any good mod" (every pasted drop) is planned as before.
- `solveSmart` in `dashboard/craft_engine.js`: items are grouped by what matters (each wanted mod free, on, or shut out by a low roll of its
  own kind; other mods on each side; which is fractured, desecrated, crafted), every move's odds between groups are worked out, and policy
  iteration finds the least it costs to finish, starting over included. The odds between groups are close, not exact, so every figure
  shown comes from playing the plan with the real rules (`simulate`). `CLICK` (1 ex a move) and the bother of another item (the least profit worth
  crafting for, at most a tenth of what a finished one sells for) are our own choice; they steer it and are not in the prices shown.
- `planSteps` tries it when `opts.adaptive` is set (`smartOpts` in `src/craft_app.js`). A number typed under Most Chaos Orbs keeps Chaos out of it.
  While following it, `TRK.from` is the item the craft began with, so starting over means one like that; `startOver` on the result is "take another".
- It leads when nothing pays by estimate and it is the cheapest with the bother counted. Otherwise it is always among the first routes.
- On the test boots (top movement speed, three more at T2 or better, 1 div each): 27 div, against 280 for the best set route.
- Fixed on the way: a Fracturing Orb's step was read as "nothing changed"; + Add mod refused on a full item.
- `local/tools/known/test_smart.js` (half a minute, not part of a release): six known goals, `--random N` for more. Every move legal, expected
  against played within 30%, no dearer than the set routes.
- Tested: that, with 60 random goals on every kind of item; each Leave out box; every known drop and item; the unit checks; the verify skill's
  files and crafting checks; the four mod craft on the page on a PC (1536 by 864) and a phone, followed step by step through a lock, hits,
  misses, a restart and Done. Searching takes 1 to 5 seconds here, longest with four wanted mods.
- Not tested: the box over the game while following it (Windows), a real item, a white base on the page (the engine was), six wanted mods.
- Not done: Homogenising omens, recombining, Hinekora's Lock and marking several mods for one reforge are not among its moves; it waits while a hidden
  mod is unrevealed (the set routes say reveal); a Fracturing Orb's step can only be pasted, not recorded by hand.
- The other three of the four steps are done: start from a goal, the unlucky case and the craft log (sections above).
- The verify skill's "Fire, Cold and Lightning Resistance ... within 15%" fails on `main` before this too (88, 91 and 92%, and 3 points are allowed): the odds
  moved with the prices.

## Phone look fixes (28 Dec 2026)
Page only: no analysis is needed.
- **Temple board:** under 560px a square shows two letters at 13px (`TILE` in `dashboard/strats_maps.js`) and a key under the board names the
  rooms on it (`.tp-key`). Wider screens keep the words. A new room needs a line in `ROOMS` and in `TILE`.
- **Strats strips:** the tab row and the goals row fade on the side that has more (`st-more-l`, `st-more-r`; `stripEdge` in
  `dashboard/strats.js`), and open with the chosen one in view. The Temple's third board had been off the screen with nothing to say so.
- **Overview's checks** start with Fix or Watch, the words of the Health tiles (`CHK_SYM`), as well as red or amber.
- Tested: the three boards, the strips (start, end, middle, after a reload) and the checks at 360, 393, 600, 844, 1536 and 1920 wide, Simple
  and Details: nothing under 12px on the Temple tab, no word wider than its square, no script errors; the page checks (`files,pages`).
- Not tested: a real phone (Safari), the Windows window, a non-ivory accent.
- Not done: Watch is also the word for a resistance far under its cap, as on the Health tiles.

## No trade, and the campaign (28 Dec 2026)
Two things that go together but do not need each other: a setting for each character, and what the analysis does below level 65.
- **No trade** (`chars[<id>].trade` = `none`, nothing saved for trading; `noTrade()` and `setTrade()` in `src/settings.js`): "I don't
  trade" where the page asks for divines, or Settings for a character > Getting gear. A budget saved there turns it off again. With it
  no budget is asked for, `costOf` gives no price, `safeTradeUrl` refuses every link on a character's pages, and `.tr-x` is hidden
  (`.no-trade` on `.pg`). An analysis made the other way (`analysis.trade`, `trade_built`) is out of date, and a refresh is a full run.
- **The analysis** (`SOLO` in `autoplan.py`; request `trade`, `live_run.py --trade none`): `knobs.FIND` (1 div) stands in for the budget
  as a measure of how rare a thing is, our own choice. Uniques, Lineage gems and random jewels are options only (`must drop`); what is
  only sold ready made (corrupted, level 21 gems) is left out; rares aim one tier lower. No search is made. `unpriced` takes the money
  out of every sentence: a new sentence with a price in it needs a line in `UNPRICED`.
- **Getting it** (`getting`, the row's `get`, shown on the card): the item level the rolls need, the essence that forces one of them
  (Path of Building's `Essence.lua`), or the Uncut Support Gem and the area level it drops from (`UNCUT`, from RePoE's base items:
  read again after a patch).
- **The campaign** (`knobs.young`, below 65, with or without trade): plans `NEAR` 10 levels (`points_ahead`, also in
  `stack_plan.py`), leaves out what is thrown away while levelling (`TOOEARLY`), the top players, the mapping score and the Waystone
  search (`detail.young`), and says so. In no trade, a support whose gem drops more than 3 levels ahead is an option only.
- For everyone: a unique the character is too low a level to wear is no longer tried (`ureq`).
- Tested: unit cases; whole analyses without trade of the sample Spark at level 92 and of the same build cut down to level 30 (38
  passives, weak gear), every row read; the pages of both on a PC (1536 by 730) and a phone, Simple and Details, searched for any word
  about money; the setting on, off and on again; the basic check with it; the verify skill's files, pages and analysis checks (the analysis of a
  trading character inside its known answers); the level 30 build trading with 2 div through the analysis.
- Not tested: a real character of someone levelling or playing solo self-found, a boss or
  minion build, Check the weights on a no trade plan, the live dashboard's Analyse with `--trade none`, the Windows window.
- Fault seen, older than this: every rare in a plan is given at least 1 div, so with a budget of 2 the caps added up to 7.
- Not done: bosses are still a Pinnacle boss of the character's level (the finding says so), not act bosses. Quest rewards and
  what an act's vendor sells are not known. Runes and jewels have no Getting it line. The Ask box and the crafting page know nothing of
  levelling, and crafting is still for profit. `main.js` has 6 KB left of the 256 KB a stored file may have: move a part to `more.js` soon.

## Simple opens with the next 3 steps (28 Dec 2026)
The panel is above the figures, and what is in it is no longer the first three of the plan. Page only: no analysis is needed.
- `nextSteps` in `src/characters.js` (used by `topSteps` in `src/more.js` and by `cardNext`, the Next line of a character's card):
  a failing attribute or Spirit check (`fixOf`, status `bad`), then the open step that gives back the most missing Fire, Cold and
  Lightning Resistance (`resGain`, read from the step's own words; 10% short or more), then the plan in its order. A passive that
  needs points from levelling, or a step whose `needs` are still open, waits. New code since the analysis: step 1 is Analyse.
- A fix has no upgrade row. Done on one is saved under its text ("Get 45 more Intelligence"), so another figure brings it back.
- The numbers 1 to 3 are the panel's own: the Upgrades tab keeps the plan's. Weak spots leaves out what a step above already says
  and points at the step that helps.
- Tested: known answers (`test_units.py`); the sample build broken, healthy, one resistance short, with one step, none, and new
  code, on a PC (1536 by 730, 1920) and a phone; Done, Undo, a reload; the page checks (`files,pages`).
- Not tested: a picked plan (DPS, EHP) with something broken, a real character, the Windows window.
- Not done: Chaos Resistance does not count as missing resistance here. The Ask box's "what next" and Details keep the plan's order.

## Damage or defence is the player's setting (28 Dec 2026)
What 1% of defence counts for against 1% of boss DPS (`WE`) was the one weight of ours that moved plans. It is now the player's,
for each character: Settings for a character > Damage or defence, Glass cannon, Balanced or Tank (`#set-safety`, saved as
`chars[<id>].safety`: `glass` or `tank`, nothing for Balanced).
- `knobs.SAFE`: glass 0.5, even 1, tank 2, times the focus's `we` (`knobs.focus(name, safety)`). Half and double are the two
  the whole runs of `weights.md` had measured. Balanced is what every plan used before: every known answer holds.
- The request carries `safety` (`local/local.js`; `live_run.py --safety`, read from the settings as the focus is: `SKILL.md`).
  `autoplan.py` reads it, writes it into `plan.json` and `sway.json`; `assemble.py` keeps it as `analysis.safety`; `reweigh.py`
  (Check the weights) halves and doubles from the player's figure.
- The finding about the weights names the setting (`sway.finding(S, safety)`). A plan with no `safety` reads as before.
- The page: an analysis made for another setting is out of date (`staleText` in `live.js`, `safety_built` in `refreshInfo`), and
  a refresh is then a full run (`compareBuilds`). An analysis from before this counts as Balanced.
- On the sample Spark build (the verify skill's, 16 steps): Tank keeps 12, drops 4 and adds 3 (an Energy Shield passive, The
  Taming, gloves with Energy Shield), the same steps `weights.md` has for defence doubled. Glass cannon changes no step.
- Tested: unit cases; the verify skill's files, pages and analysis checks (26 passed, the full analysis inside its known answers
  with the finding naming Balanced); the choosing run again as Tank and as Glass cannon on that analysis; the setting on the built
  app on a PC (1400) and a phone: shown, saved, kept over a reload, the out of date note there and gone again, no script errors.
- Not tested: a whole analysis from the start as Tank (the choosing was, on a Balanced run's measurements: what `ahead.py`
  measures does not depend on it), the live dashboard's Analyse with `--safety`, a smart refresh after the change, Check the
  weights on a Tank plan, the Windows window.
- Not done: Glass cannon moves little, since the plans were damage plans already: a stronger stop (a quarter) is untried. The
  setting is not on the character's header, only in its settings. The three plans (`plans.py`) keep their own weights and floors.
  The basic check and Try changes do not read it. The close call sentence in a row still says "by our own weights".

## What a condition near the bar is worth (28 Dec 2026)
The finding about the 90% bar now says the boss DPS that stands on the condition. No page file changed: it is a plain finding.
- `sway.other(row, conditions, whatif)`: what boss DPS is multiplied by with the condition counted the other way, from the what-ifs
  the analysis has anyway (the setting alone; with others, times `pairs`). Nothing is measured for it. A condition another one holds
  up goes with it: `ahead.py` (`lasting`) writes `rests` on the Exposure rows that only stay while the boss is Shocked.
- `sway.bars(cond, whatif=, now=)` words it. `autoplan.py` still writes the sentence without a figure (the what-ifs of the plan are
  measured after it); `assemble.py` replaces it once it has them, against `kpis.sustainable_dps`. No what-if for the setting: the
  old sentence stays.
- On `test_shock`: "held to 97% it would not, and boss DPS would be about 13.3 million, not 17.2 million (Fire, Cold and Lightning
  Exposure, which it keeps from running out, go with it)". The whole run with the bar at 97% had read the same 13.3.
- Tested: unit cases (`test_units.py`); a full analysis of `test_shock` through the built app, inside its known answers; the verify
  skill's files and analysis checks.
- Not tested: a condition left out at 80 to 90% end to end (unit case only: no test build has one), a Banner near the bar, the
  finding looked at on the page, a smart refresh that keeps old what-ifs, the Windows window.
- Not done: EHP is not said (a condition that moves defence). Only the finding has the figure, not the condition's own row. A
  character shows it after its next analysis. Shock under the bar with no row in the conditions list still gets no word.

## Check the weights, from the app (28 Dec 2026)
Windows app only. Under a character the app analysed, a second folded line (`wtBox` in `local/app.js`, styles in `local/base.css`)
runs the whole choosing again with each weight of `sway.TRY` and shows which steps hold. No page file of `dashboard/` changed.
- `analysis/scripts/reweigh.py --run <runs/id> --state <file>`: `autoplan.py --plan-only --plan-to <run>/weights/plan.json`, once
  with today's weights and once for each weight (`POE2_KNOBS`). With `--plan-to` the choosing writes nothing of the analysis's
  own: `plan.json`, `sway.json` and `timing.log` stay (checked by hash). `autoplan.py` keeps `ahead_kept.json` and
  `request_kept.json` in the run folder at the end of an analysis, since the app clears its own copies once the result is loaded.
  So only an analysis run from this version on can be checked; an older one gets "Run the deep analysis again first".
- `app/server.go`: `GET /api/weights?id=` (state, `can`), `POST /api/weights` (`{id}` starts, `{id, stop: true}` stops and clears).
  `startScript` is `startAhead` for any script of the kit; the check is kept as `"w:" + id`, and a new analysis stops and clears it.
- The page saves a finished result as `analysis.detail.weights` (`of`: the analysis's `done_at`), then clears it in the app's
  folder. The next analysis replaces `detail`, so the check goes with the plan it was made for. Simple shows the count and the
  steps that lean; Details adds a row per weight.
- `local/tools/sway_check.py` now prints what `reweigh.py` returns, beside what `sway.py` had said; it takes a run folder too.
- Tested: unit cases with a made-up `autoplan.py` (`test_units.py`); the server (`TestCheckTheWeights`); a full analysis of
  `test_spark` through the built app, then the check through its API (11 of 16 hold, 4:18 on two cores, the same steps out and in
  as `analysis/references/weights.md`); the panel in a browser on a PC (1536 by 730, 1920) and a phone, Simple and Details:
  not checkable, fresh, running, stopped (no process left), failed, done. The verify skill's files, pages and analysis checks (26 passed;
  the full analysis of `test_spark` inside its known answers with the changed `autoplan.py`).
- Not tested: the Windows window, a big build (the time), an analysis older than `memo.db` keeps its answers (3 days: every
  choosing then measures again, slowly), the app closed while a check runs (the check goes on; the page picks the result up when
  the character is opened again), a boss focus build, a non-ivory accent.
- Not done: the live dashboard has no button (there Claude can run `sway_check.py`). The bar is not tried. No time left is shown,
  only "3 of 11". A stopped check leaves an empty `<run>/weights/` until the next one. The three plans (`plans.py`) are not
  chosen again. The result is not in the Ask box's context.

## How far the plan leans on our own weights (28 Dec 2026)
`analysis/scripts/knobs.py` now holds every weight that is our choice (`FOCUS`: what defence, movement speed and clear count
against DPS; `W`, `REC`, `LEECH` of the defence figure; `BAR`, the 90% of a boss fight a condition has to be held). `defence.py`,
`autoplan.py` and `ahead.py` read them there. Same figures as before: every known answer holds.
- **Every analysis says it** (`sway.py`, called at the end of `autoplan.py`, under a second, nothing measured): each weight at half
  and double, the defence figure as EHP alone and as weakest hit first. It runs `autoplan.py`'s own picking again, the lines
  between `# <pick>` and `# </pick>`, on a copy with measuring switched off, and holds each step to the score it must keep once
  stacked. A step that would be none gets "A close call, by our own weights" in its trade-off with the weight from which it
  moves; one finding for the plan; one more for a condition held 90 to 97% of the fight, or left out at 80 to 90% (`share` on the
  condition's row, written by `ahead.py`). `<run>/sway.json` keeps what each weight moved. No page file changed.
- **It is a floor.** The weights also decide what is measured in the first place (which uniques, which lines of a piece).
- **Whole runs** (`local/tools/sway_check.py <run folder> --kit <kit>`, the choosing again with `POE2_KNOBS` for each weight;
  results in `analysis/references/weights.md`): `test_spark` keeps 11 of 16 steps whatever the weight, `test_shock` 4 of 6.
  Defence doubled or judged on EHP alone is what moves them; movement speed, clear and recovery moved no step or one. The
  analysis had named 2 of the 5 steps that moved on the first (and 1 that did not) and both on the second. The bar at 97% on
  `test_shock`: 13.3 million boss DPS for 17.2, 5 of 6 steps stay.
- `POE2_KNOBS` (JSON in the environment) moves a weight for one run. Only the tool sets it; `test_units.py` fails if it is set.
- Tested: unit cases (`test_units.py`); full analyses of `test_spark` and `test_shock` from a kit, both inside their known answers
  (`test_spark` with the same 16 steps as before the change); `sway_check.py` on both; a whole analysis with the bar at 97%; the verify skill's files
  and analysis checks (20 passed).
- Not tested: the finding and the row sentence looked at on the page (they are plain findings and trade-offs, as before), a boss
  focus build, a build with a Banner near the bar, a smart refresh, the Windows window.
- Not done: the three plans (`plans.py`: their own weights and floors), `KILL_TOP`, `SPEED_TOP` and the other scales of the
  mapping score, `WD` x `WE` in the whole-item search, the bars of `waystone.py`, and the 80% and 97% tried for the bar, which
  are our own choice again. Shock under the bar gets no word when the conditions list has no row for it. Nothing here changes a
  weight: it only says what leans on them.

## The loading screen is a skeleton (28 Dec 2026)
`local/boot.html`, Windows app only (the live dashboard has no loading screen, so nothing was published there). Grey shapes for the rail, the heading and two character cards, at the sizes
`pics.css` gives the Characters screen; below 861 wide, the phone layout. When the home screen's layout moves, move these.
- `local/app.js` takes it away as soon as the data is loaded and the cards are drawn: the 3 second minimum went with the logo.
- Tested: the skeleton laid over the real page at 1440, 1100 and 393 wide (shapes within a few pixels); the built app's server
  opened with two characters and with none (up at 0.25 s, gone by 0.9 s, no script errors); the verify skill's files check.
- Not tested: the Windows window itself, a slow PC, the full suite.
- Not done: it always draws two cards, whatever the number of characters (with none, the Welcome text fades in over them); the
  phone layout has no Simple / Details switch shape. A design check of the page against 7 look rules was run in the same chat:
  what it found is under "Optional" above.

## Currency per hour is read again every night (28 Dec 2026)
`local/tools/earn.py`, run by `.github/workflows/prices.yml` after the prices. It writes `earn` into `cr_prices.json`, which the app
and the live dashboard's morning copy already fetch, so the figures move with no release (`prices.py` keeps `earn` as it keeps `worn`).
- **Read by the tool:** vtomes' "Profit reports" tables (a creator's run and its div an hour) and farmofexile's strategies list (runs
  priced again at today's prices: these move daily). **Still by hand:** kami-labs and AOEAH are prose, in
  `local/data/earn_hand.json` with each farm's note. kami-labs is only watched: when the div figures on its page are not the ones
  seen before, `changed` is set, the page says so, and the workflow log says to read it. After reading it, change `read` in
  `earn_hand.json`: that clears the flag.
- **One rule for every farm** (top of `earn.py`, known answers in `test_units.py`): lowest report to highest, a per-map one at 8 maps
  an hour; the dot on the median of the timed runs. A vtomes run and a farmofexile run by one creator within 15% are one run
  (today's pricing kept). A claim with no maps, hours or profit is listed, not counted. Runs marked as from before 1.0 are skipped.
- A page that cannot be read, or gives fewer reports than `MIN`, keeps its last good ones (`local/data/earn.json`, which also holds
  what was seen of kami-labs; creators are kept as a hash, only to tell runs apart) and the page says since when.
- The page (`dashboard/strats_maps.js`): `earnLive` takes `px.earn` only when every farm in it is whole, else the typed-in `EARN` and
  `EARN_MORE` stand (they are now only the fallback: do not update them by hand). `earnAge` writes when each source was read and
  what is wrong. The Map setups chart is drawn again when other figures arrive.
- What moved on the first read: Ritual 20 to 31 became 20 to 39 (farmofexile's live pricing); the dot for Breach (24 to 20), Abyss
  (21 to 20), Genesis (24 to 20) and Grand Expedition (43 to 35) sits lower, Essences higher (7 to 9).
- Tested: unit cases on made-up pages (range, one run on two pages, a claim, a broken page, a changed prose page); a real read of
  all three pages; the page checks (`files,pages`); Map setups and the five other tabs on a PC and a phone in Simple and Details
  with the new figures, none, a failed source, a changed page, old figures, a broken farm (falls back) and missing farms.
- Not tested: **the nightly job on GitHub** (the step is new: look at the first run's log), a real layout change on either site, the
  Windows window.
- Not done: Simple does not say how old the figures are (the sentence is in Details). The typed-in reports still need a person.
  A farm of theirs the tool does not know is only named in the log. Nothing scales the figures to the player's own speed.

## The mapping score does not top out (28 Dec 2026)
`analysis/scripts/mapping.py`, `detail.mapping.v` 2. Two parts were full too early.
- **Killing:** the same log scale, 0 at five seconds a normal monster, but 100 at `KILL_TOP` 4,000 monsters' worth of life a second
  (about 100 million at area level 79; it was 100, about 2.5 million). The top is our own choice. What it rests on is the game's:
  a rare has 8 times a normal monster's life and a unique 29 (`RARE`, `BOSS`: `monster_life_+%_final_from_rarity` in RePoE's
  `mods.json`), a waystone adds up to 30%. 2.5 million now scores 63, 25 million 86. The row says the uses a monster and a rare take.
- **Speed:** the share of the time between packs saved, 1 - 1 / (1 + movement speed), full at `SPEED_TOP` 75% (the most Queen of the
  Forest allows). Boots' 35% is 60 of the 100. A travel skill among the enabled gems (`TRAVEL`: the game's Travel type in RePoE's
  `skills.json`, less Disengage and Gathering Storm, typed in by hand: read again after a patch) counts once as `TRAVEL_EQ` 10%,
  our own choice, and makes the part an estimate.
- Every score reads lower than before for the same build (the sample build 35 to 30). A character keeps its `v` 1 score until its
  next analysis; the panel says so under it (`dashboard/live.js`, `mapPanel`). The words (Fast from 80) did not move.
- Tested: unit cases with the new known answers; a full run of the app's analysis on the sample build (the analysis check, 10 of
  10; score 30); the page checks (`files,pages`); the panel on a PC and a phone in Simple and Details with a strong, a middling, a
  fresh and an old-scale score.
- Not tested: a real strong build end to end (the strong one on screen was made up), a build whose main skill is the travel skill,
  the Windows window.
- Not done: sprinting and its bonuses, what using skills costs in movement, a mount. The travel list does not know cooldowns or
  distance. Boss life has no per-boss multiplier, and no tablet or Delirium figure is in the scale. Reach and safety still stop
  at 8 enemies and 40 hits. The plan's own `WM` and `WC` are unchanged: the score still does not rank upgrades.

## Good mods count by players (28 Dec 2026)
`local/tools/worn_weight.py`, used by `worn.py`. A build's weight is its ascendancy's share of players over its share of the builds
read (mean 1). Master at Arms has 23% of the ladder, Abyssal Lich 0.2%; read four each, they counted the same.
- The shares are `play` in `worn_counts.json`: the percentages on the class tiles of poe.ninja's builds page, read by hand 27 Dec
  2026 (rounded: "1%" can be 0.95 to 1.5). A new read saves them itself, and `found`, the exact number of characters per
  ascendancy, which `worn.py` uses once it has all 27. Nothing else refreshes them. Last league's index builds get the same weights.
- **An estimate for now** (`by: play-est` in `WORN`): the saved read kept, per mod, a count and which ascendancies wore it, not how
  many of each. So a count is spread evenly over those ascendancies, and a kind's items over the ascendancies that wear it (a weapon
  per base). Right in direction, rough in size.
- What moved: melee and armour mods up (melee skill levels on gloves 26 to 41%, armour on body armour 12 to 27%), caster mods down
  (more spell damage 52 to 37%, cast speed on amulets 17 to 8%). 234 mods kept became 224.
- **The evidence is thinner**: four builds stand for 23% of players, so `eff` fell to about 38% (rings 140 to 54) and the page's
  `sure` with it (0.74 to 0.52): the written scores (`DEMAND`) count for more until the new read.
- **The new read** (`read_worn.js`): characters by share of players (`TOTAL` 108: 24 of the biggest, at least 1 of each), counts per
  ascendancy (`by` in `worn_counts.json`), `PER` fixed for the whole read. It refuses to start on a page with a class picked (the
  tiles then read 100% and 0%). `worn.py --add` keeps a read that starts at `[0, 0]` apart (`redo`) until it has every ascendancy,
  then it replaces the saved counts; the old ones stay in use meanwhile.
- `local/tools/test_worn.js` (10 seconds, a made-up builds page, needs GitHub for the league's name; not part of a release): the
  reader and `--add` end to end, with a known answer. `test_units.py` has the sums. `WORN_COUNTS` points `worn.py` at another file,
  `--check --dump` prints every share before the cuts.
- Tested: both of those; the crafting checks of the verify skill (63 passed); the known drops at fixed and current prices (26 of
  26; `known/prices.json` now carries the new `worn`, since the page takes the one that comes with the prices).
- Not tested: **`read_worn.js` in a real browser on the real page** (the tile text, "Found N characters" and 100 links a list were
  seen there by hand, the script was only run against the made-up page), random items before and after, the Windows window.
- Not done: the page does not say how the builds are weighed. The cut "seen in 3 ascendancies" is unweighted. "Top players" is the
  whole ladder's mix of ascendancies, not the top of it.

## Weapons are priced by their DPS (28 Dec 2026)
`weaponDps` and `rawWorth` in `src/craft_app.js`. On a martial weapon (`DEM.kind` is `attack`, and the base has damage in `BASE_STATS`)
the lines that change its own damage are no longer points to add up.
- `dmgOf` reads a mod's text: added physical, added elemental or chaos, % physical, % attack speed (a "reduced" line counts against).
  `dpsOf` is the game's sum, (base + added) x (1 + increased) x 1.2 quality x attacks a second; a roll not known is the middle.
- `topDps`: the best physical and the best elemental DPS of the type, every choice of ordinary prefixes at perfect rolls plus the best
  attack speed, on the strongest tier 1 or 2 base. Runeforged, Runemastered and tier 3 bases are not the yardstick.
- The share of the best becomes points on a straight line (`WDPS`: `floor` 0.1, `top` 24.2), fitted to what the old sum gave a weapon
  with every damage line at T3, T2, T1 and perfect. So the level did not move: such a weapon on the strongest base is priced as
  before. Elemental counts at 0.92 of physical and a mix of both at 0.9, as the old sum had them. The base tier factor is off for
  these weapons (the base is in the DPS). A weapon with no damage line is priced as before.
- What moved: the same mods on a weak base (131 to 0.5 div on a level 40 maul), one top line with nothing to multiply (lower), and a
  weapon on a tier 1 base that is not the strongest of its type (a Ruination Maul with every T1 line: 131 to 33 div).
- The page: `dpsNote` writes the DPS and its share of the best under a weapon's name. `window.gearBase` in `dashboard/live.js` hands
  `BASE_STATS` to the crafting page (it loads later: `topDps` remembers nothing until it is there).
- `local/tools/known/test_weapons.py` (about two minutes, real page, not part of a release): six weapon types held to what must be true
  of any weapon, the level, and the DPS worked out by hand. Run it after a change to `rawWorth`, `WDPS` or `BASE_STATS`.
- Tested: that test; every known drop; the unit checks; the verify skill's files and crafting checks; five made-up weapons
  read on the page on a PC and a phone.
- Not tested: a real weapon copied from the game, a Runeforged or Runemastered weapon (their base figures are far above the plain
  base's and were not checked against the game), a talisman, a trap, the Windows window.
- Not done: **`VAL`, `VAL_K` and `WDPS` are still assumptions**: no feed of rare prices exists, so only the player's own sales and
  listings move the level. Which mod to replace (`markValue`), the wanted lists and the targets still go line by line. Runes, the
  item's own quality, crit and a crossbow's reload time are not in the DPS. Armour is still a sum of lines, not its defence figures.

## Gear searches weigh the whole item (28 Dec 2026)
A gear step on a worn rare (`best`, `cheap`, `tank`) now has two links: **Best overall** first, then the old one as **These lines**.
- `gaps.whole`: every stat of the slot's weight files (`w_<slot>_dps/ehp.json`, explicit ids only) is worth `WD` x DPS% + `WE` x EHP% a
  point (EHP alone for `tank`). The worn piece's lines are scored the same way; the bar is that score plus 85% (70% for `cheap`)
  of what the measured swap adds. At most 14 stats, the worn and swapped-in ones first. No link when the weights see no gain.
- Asked for outright (`whole_link` in `autoplan.py`): the `KEEPLINE` lines at the same share, and per element the total resistance
  the build is short of without the piece (`gaps.res_floor`, from the gear score's `Missing...Resist`). Overcap is not asked for.
- `link()` passes `-w id:weight` and `--min-weight` to poe2brain's trade module, non-unique only, sorted by the sum. A link carries
  `tier`, which the Shopping list shows in place of Best / Looser (`src/core.js`, `assemble.py`). `trade_links.py` takes `-w` and
  `--min-weight` too.
- Tested: unit cases; full runs on the sample build and `test_spark` (ring, boots and both weapons got the link; rows and gains as
  before); the verify skill's files, pages and analysis checks.
- Not tested: the search opened on the trade site (it refuses Claude's browsers, so whether it finds good pieces is unknown), the
  Shopping list looked at with the new names, a minion build, Windows.
- The row's gain is a whole item's since 29 Dec 2026, and the search starts at the least one that beat yours (`whole_search`, `gaps.search`; section Whole items). `gaps.whole` is left for the fallback.
- Not done: a
  weapon is summed line by line here, not read by its DPS (the crafting page does: section above). Fractured, desecrated and rune lines of a listed piece do not count in the
  sum. Empty slots (`new`) and resistance fixes keep the plain search. The sum is a straight line through today's build.

## Defence is more than EHP (28 Dec 2026)
`analysis/scripts/defence.py`. Every measurement of `stack_plan.py` now carries `hits` (the biggest hit of each of the five types, on
the boss setup), `stun`, `ail`, `leech` and `esregen` (`bench_worker.py`: `answer`, `more`, one call of a few milliseconds), and
every row `def_pct` beside `ehp_pct`.
- The figure: EHP 50%, the weakest of the physical, fire, cold and lightning hits 30%, the chaos hit 10%, stun and ailment
  thresholds 10%, multiplied together, times recovery (each 1% of life and energy shield back a second is 2%; regeneration, and
  leech at half; below zero for a build that pays life). `W`, `REC`, `LEECH` at the top of `defence.py` are our own choice, with
  known answers in `test_units.py`. A measurement with nothing but EHP gives EHP's own percentage, so old answers still read.
- It steers: `score` and `DEFP` in `autoplan.py` (the order, what is good enough, the "not worth dying for" check, which now holds
  for EHP and for the figure), and the Damage, Balanced and Survival plans (`plans.py`, their floors included).
- It says: `defence.moved` adds to a row's trade-off what went another way than EHP (a new weakest type, the chaos hit,
  thresholds, recovery, a weakest hit that stays put while EHP rises); the summary names the type you die to first; one finding
  for the whole plan. Rows, headline and plans still show EHP. No page file changed.
- `memo.db` answers of the plan are asked again once (`stack_plan2`), so the first analysis after this is not faster for them.
- Tested: unit cases; full runs of the app's analysis on `test_spark`, `test_request` and `test_shock`, each inside its known
  answers. On `test_spark` against the run before: 15 steps became 16, two passives changed places, and resistance pieces that
  do not lift the weakest hit count for less. On `test_shock` it found that more maximum Rage costs life a second.
- Not done, still EHP alone: what is tried in the first place (`gear()` line weights and `nodes_ehp` come from poe2brain's gear
  score and node search), runes (`worth`), `auto_ehp`, the other weapon sets, Try changes and the live figures (`live.py`,
  `whatif.py`: `phys` only). Energy shield recharge and recoup are in nothing; a row says when recharge moves. The thresholds are
  read with every condition on, not on the boss setup. Block, evasion and deflection count only through EHP.
- Not tested: a build with leech, an energy shield or Chaos Inoculation build end to end, the fallback when a build cannot be
  measured in the open engine (`measure_now`: no thresholds or leech), a smart refresh, Windows.

## A caster with many jewels in the tree (27 Dec 2026)
A line on a jewel in the tree takes poe2brain one to two seconds, because the whole tree is worked out again. With twelve of them its gear
score ran past poe2brain's limit of two minutes and gave nothing. Two things rested on it, both without a word:
- The check of the build (`prep_build.py`, up to four times a run) lost two minutes each time, and Path of Building was restarted, so it
  compared two fresh loads. Now `gear_lines.py --touch` swaps each worn item once and three jewels: seconds. On 22 builds, 5 of them with drift, it reads
  the same drift as the gear score did, to two decimals. `prep.json` says `drift_tested: false` when the swaps fail.
- `autoplan.py` takes its swaps of single mods from the gear score, so such a build got none. `run_modules.py` now asks `gear_lines.py`:
  worn gear first, then the jewels for 40 seconds (`not_scored` names the ones left out; only the digest shows jewels).
- `quickpob.py` (`TREE`): keystones are listed once instead of looked for among 5,000 passives at each question, and a line like "Notable
  Passive Skills in Radius also grant" is read once. A load takes a quarter less. `POB_TREE_SLOW=1` leaves it out, to compare.
- Timed on a top caster with twelve jewels, 2 cores: 24:33 before, 14:14 now (the check 8 minutes to 40 seconds, what-ifs 2:47 to 1:20).
- Tested: `whatif.json` and `live.json` the same with and without `TREE`; two full runs with the same rows; the known answers of `test_spark` and
  `test_trigger` (before merging the Banner change); unit cases. Not tested: Windows.
- Left: the small questions (`gaps`, 3 minutes) are now the slowest part. `eval-item --rank-uniques` fails on a jewel socket in gloves, so no
  unique is offered there. Of the sample builds in poe2brain's own tests, several top casters read 28 to 32% drift and are refused with
  "bisect its items": which item does it is not known (they are exports of an older patch).

## What-ifs in fewer runs (27 Dec 2026)
Same questions and the same `whatif.json`, with fewer Path of Building runs (`whatif.py`, `par_run.py`, `quick/sitecustomize.py`).
- An upgrade under a setting was three runs, two of them for a breakdown nobody reads: `POE2_WHOLE_ONLY` (set by `par_run.py`) leaves them out.
- Settings not in `USUAL` go eight at a time; a group that lands exactly on the base has nothing in it, any other is halved.
- Pairs unlikely to interact are cleared in groups against the product of their parts (`bundles`). Two that cancel out inside a group would
  be missed: over five builds 22 of 1380 pairs were, none over 0.4%, most of them rounding.
- `par_run.py` answers an unmeasured question with exit code 75, so a pass does not ask what depends on it.
- Tested: `whatif.json` old against new on five builds (all but those pairs the same), the sample build with its upgrades (42 to 26 seconds),
  an invented engine in `test_units.py`. A slow caster: section above.

## Uptime and rotation: what is there and what is not (27 Dec 2026)
`analysis/scripts/rotation.py` writes `detail.rotation`; the Skills tab draws it as How to play it (`dashboard/live.js`, `rotation`).
- A percentage only where the figures give one: lasts over ready-every, Shock, always on, and a banner whose Glory the main attack fills
  (a boss is 20 Power, a banner gets half, hitting half of the time). A parry, Rage, charges a skill spends or a mark makes, Glory from
  Freezes or Stuns, and Fully Broken Armour say what they depend on. Rage has a rate a second.
- **A Banner held on a boss** (`banner.py`, with these sums): from 90% of the fight `ahead.py` (`planted`) turns `bannerPlanted` on after Shock,
  `autoplan.py` keeps it in the boss numbers, `live.py` leaves it on, and the page's `bossSet` (`src/whatif.js`) follows. The attack rate is
  asked without the Banner's own bonus. One an earlier analysis counted is taken off again when the build stops holding it; one the player
  switched off stays off. The game holds one placed Banner (more with the Tactician's
  Whoever Pays Best or a line for it) while Path of Building plants them all: a build with more than it can place is not counted, and no
  second one is suggested. Tested: unit cases, full runs of `test_shock` (12.2 to 17.2 million boss DPS) and `test_rage` (12.9 million), and
  switching it off on the page gives the old figure back. Not tested: a Tactician, the Windows window. Not done: an upgrade that slows the attacks is not checked against it.
- Notes: more curses than Path of Building's `EnemyCurseLimit`.
- A character shows the panel after its next analysis. Nothing was written into saved characters.
- Tested: unit cases; the test builds; invented bow, totem and curse builds with a mark and with skills that need Glory, asked of Path of
  Building; full runs of the app's analysis; the panel on a PC and a phone in Simple and Details. Not tested: the Windows window.

## Gear picture and item card (27 Dec 2026)
`renderGear` in `src/core.js`; styles in `dashboard/page.css` (item card, weapon sets, empty slots) and `dashboard/pics.css` (sockets).
- **Item card, as the game draws an item** (owner's request, with a screenshot of the game): `showDetail` builds `.nj-th` (name and
  base in a banner of the rarity's colour, `--rc` on `.nj-detail[data-rar]`: bright ends, a double rule, a diamond each side, drawn
  in `page.css`; the game's own header art is not used, on purpose: it is not in RePoE's export and the app is shared), `.nj-tbody` (`.nj-props`: type, quality, level needed;
  `hr.nj-rule`; the mods; `.nj-tstate` for Corrupted, Sanctified, Mirrored), then `.nj-tfoot` for what the dashboard adds (slot,
  verdict, price, sockets, flag, gains, trade links). Serif small capitals (`--gfont`), centred. Tier labels and the coloured bars stay.
  `window.gearClass` (`dashboard/live.js`) words the type from the base's tags in the mod tier data ("Two Hand Sword").
  The crafting page writes the item's name and mods in the same type (`craft.css`, `.it-head b`, `.it-mods`).
- **Damage and defences on the card:** `window.gearProps` (`dashboard/live.js`) gives Physical Damage, added elemental and Chaos
  damage, Critical Hit Chance, Attacks per Second and Reload Time for a weapon, Block chance, Armour, Evasion Rating and Energy
  Shield for armour, and Spirit for a sceptre:
  (base + added) x (1 + increased) x (1 + quality), from the item's own lines (`gmLines`), Bonded lines left out. A figure the item
  raised is blue (`.v.aug`). The bases' raw numbers are `BASE_STATS` in `live.js`, one packed string written by
  `local/tools/base_stats.py` from RePoE's export, with reload time and Spirit from Path of Building's base lists, which is also
  where the rules for block (rounded down), Spirit (no quality) and reload time come from (1675 bases; `--check` says when it is
  out of date; run it after a patch).
  Checked against the owner's screenshot of the game (a Giant Maul: 600-974, 5.00%, 1.08, all three exact).
  Not shown: range, Runic Ward on a base that has it. Not checked against the game: armour pieces, block, Spirit, reload time, an item with
  elemental damage, a Sanctified item, a unique whose own lines change its base figures in a way a rare's cannot.
  `live.js` is 224 KB as stored, of 256. The game's own font (Fontin) is not used: it would have to be built in like Archivo.
- **Catalyst quality and magnitude mods** (owner's report, a ring in the game): `gmScale` in `live.js` gives each line a `show`, what
  the item reads: rolled x (1 + catalyst quality on a line with its tag + every "...Modifier magnitudes" line that names it), rounded
  down. `t` and `v` stay as rolled, for the tiers. The card draws `show` and "Quality (Cold Modifiers)" (`window.gearCatalyst`);
  `lvItemDelta` sums the worn item's lines through `gmShown`, since `analysis/scripts/live.py` writes them down as rolled (its lines
  are also what `--remove-mod` is given, so they were left alone). Checked against the game on that ring: 16 > 23, 35 > 44, 44 > 64,
  implicit 24 > 28.
  **Replacement searches** (owner chose a warning, not a stricter search): a gear step's search keeps two lines at 85% of what
  rolled (`keepers`), so on such a piece it asks for less than the piece gives (35 where it reads 44). `gaps.raised` (the same
  rule as `gmScale`, with a known answer in `test_units.py`) finds those lines and the row in `autoplan.py` adds a sentence to the
  trade-off with both figures. The search is unchanged. Tested: the unit case, the sentence printed for that ring, the analysis
  check on the sample build (which has no such piece). Not tested: a full analysis of a build with such a piece.
  Not looked at: the crafting page on a pasted item with a magnitude line, a "reduced" or an "Implicit" magnitude line, a jewel.
- The card stays beside the gear from about 1340 wide (measured beside at 1400, under at 1280): the gear squares are 45px from 961 to 1700 wide (Stats 310px from 1440).
  Narrower than that it sits under the gear, as before, up to 440px wide.
- Weapon sets: serif numerals, the set's colour as a line under the one in use. An empty slot is drawn with the slot's outline (`GHOST`).
- Sockets: read from the item's `Rune:` lines, drawn in the tile's top left corner; an empty one is an amber ring. Pictures come
  from `SKILL_ART.item` (`local/tools/skill_art.py`, 14 sheets). The 12 old sheets are still stored on the live dashboard, unused.
- **Visual pass, same day:** fields are 16px on a phone (under that an iPhone zooms in), at the end of `pics.css`, with `!important`
  on purpose. Tick boxes 18px in the accent colour (`:where(.pg, .cr) input[type=checkbox]` in `page.css`, early, so the switches'
  own rule wins). `.nj-tgain.hi` has dark text (was 2.1:1). Temple Workshop tile darker (4.1:1 before). On a phone: Craft this, tree
  chips and crafting folds are taller. Found by a script that reads every screen for text under 13px, contrast under 4.5 and
  targets under 36px. Left as it is: Temple tile words are 8.5px on a phone (36px tiles).
- `main.js` has 10.9 KB left as stored by `build.py`: the next addition to `src/` should go to a file that lands in `more.js`.
- Tested: the card on a PC (1536 by 730, 1920 by 950) and a phone, Simple and Details, a rare, a unique, a corrupted item, a
  fractured and desecrated amulet, a blue accent; the crafting page with an example on a PC and a phone; the unit checks and the
  page checks (`files,pages`). Not tested: a magic or normal item, a jewel, an item whose base is not in the tier data (no type
  line then), the Text size setting, the Windows window.

## Undo on Done (27 Dec 2026)
`toast(msg, act)` in `src/qol.js` takes one button (`{ label, run }`) and then stays 7 seconds, not 4. `setDone` (`src/plan.js`) and
`toggleGot` (`src/extras.js`) show "Done: ..." with Undo; the folded done list keeps its own Undo. On a phone a toast with a button
sits above the bottom bar and stops short of the Ask button (`page.css`, `html.nj-barup .nj-toast.act`).
- Tested: every Done button on the sample build, pressed and undone, on a PC and a phone in Simple and Details; two Dones then
  one Undo; the toast leaving by itself; the unit checks and the page checks (`files,pages`). Not tested: a failed save, a
  non-ivory accent, the Windows window.

## Passives marked by hand (27 Dec 2026)
Any passive's card on the tree (Current) has "I have this" or "I don't have this", for a build code that differs from the game.
- Saved on the character as `tree_marks`, text of `{code, have: {id: weapon set, 0 for all}, gone: [ids], attr: {id: Str, Dex or Int}}`. It is text because a write
  merges objects. The marks only count for the code whose hash they carry, so a new code starts clean.
- Page: `marksOf`, `treePlaces`, `haveUp` in `src/tree.js` (each map row has `taken`, `was` in the code, `an` as analysed); `markPlan`,
  `markSave`, `tmHave`, `tmMarks` in `src/treemap.js`; `lvMarks` in `dashboard/live.js` moves the headline figures at once, from what each
  passive was measured at alone. That estimate is low for passives that help each other: only the next analysis is exact.
- Analysis: `treepath.mark` changes the code before anything is measured (`ahead.py`); the result keeps the code as pasted, with
  `analysis.tree_marks` and `detail.tree_marked` (what they changed, so the page can take it back).
- `unlock` / `lockPlan`: an opener that is taken already can be the way in, so no second path is charged (it was 5 points where 3 do).
- Attribute passives ask which one was picked (`tmAttr`, first choice `attrShort`: least to spare); `treepath.mark` writes it into the code's
  `AttributeOverride`, without which Path of Building gives nothing. On a code with several trees the marks go on the one in use.
- Points: `tmPoints` in `src/treemap.js`. The most a build may have is level - 1 + 24, 24 in a weapon set and 8 ascendancy, or what the
  code already uses when that is more. The card warns before a mark, the line above the map after it (on Current, not on Recommended).
- The basic check (`addMarks` in `local/analyse.js`) counts marks in passives, points and attributes (5 per attribute passive only, no other
  passive's attributes or resistances). Its points now leave out quest rewards and count only the fullest weapon set.
- Known: the headline does not move when a passive Path of Building drops (Aspect of the Sisters and what it opens) is marked as not taken
  after an analysis that counted it: nothing was measured for losing it.
- Tested: on a PC (1536 by 730, Details) and a phone (Simple): locked, core, weapon set and ascendancy passives, chains, Undo, Clear
  marks, before and after an analysis; the attribute choice, the warnings and the basic check on the sample build; the attribute read
  back in Path of Building (+5 each); a full run of the app's analysis with two marked attribute passives; the page's tree and `treepath.mark` agree each time; a plan for every taken passive and about
  150 others; a full analysis with marks both ways; unit cases; the page checks (`files,pages`). Not tested: a blank tree, a smart
  refresh after a mark, the Windows window.

## Exposure that does not run out (27 Dec 2026)
Aspect of the Sisters: `conditions.py` marks the Exposure rows `lasting`; `ahead.py` (`lasting`) turns them on once `shocked.py` says the
hits hold Shock on a boss 90% of the time or more, and `autoplan.py` keeps them in the boss numbers.
- For a build that holds Shock but lacks the passive, `POE2_LASTING` makes `stack_plan.py` measure a change that takes it with Exposure up.
- Only Shock is measured: Chill and Ignite would hold it too, but nothing says how long a build keeps those on a boss. A build that only
  holds Shock once it has the passive gets no Exposure in the row that offers it (the row reads low).
- Path of Building's option is a plain 30% Exposure, raised by the build's Exposure Effect.
- Tested: unit cases; a full run on a build with the passive (all three Exposures counted, +5% boss DPS); taking the passive on the same
  build without it reads the same final DPS; the known answers of `test_shock.json`. Not tested: a build whose Shock comes and goes
  end to end, another source of Exposure than Exposing Cry, a refresh after dropping the passive, the Windows window.

## Mapping score (27 Dec 2026)
`analysis/scripts/mapping.py` works out `detail.mapping` inside `assemble.py`, from what the run already measured (no extra Path of
Building run). The Overview draws it (`dashboard/live.js`, `mapPanel`); Simple draws the short form unless the character is set to bosses.
- Four parts, 0 to 100 each, weighed 35 / 25 / 20 / 20: killing (boss damage with the boss taken away and what needs kills switched
  on, against a normal monster's life at area level 79), reach (radius, projectiles, chains: always an estimate), speed (movement
  speed; killing and speed have longer scales since 28 Dec, section above) and safety (the biggest hit of the weakest type against a normal monster's base hit). The scales are our own
  choice, written at the top of `mapping.py`: change them there, and the known answers in `test_units.py` with them.
- `clears.py` (asked by `rotation.py`, which has Path of Building open) adds: explosions on a kill and Heralds (chance x share of life x 6
  enemies nearby, counted only when the build sets them off, else named with what they need), a second skill with two or more supports that
  clears better than the main one (scored in its place, `with`), and for minions their own attack's size times how many there are.
- Not in the score, and the panel says so: Heralds whose damage Path of Building does not give (Ash, Plague), Mana that runs out. Not looked
  at at all: flask and life recovery, magic and rare monsters' real life, the player's bonuses to a minion's area.
- `measured.base.pack` now has the skill's `radius` in metres when Path of Building knows it. A base measured before this change and
  still in `memo.db` (kept 3 days) has none: the size is then guessed from the area bonus and the row says so.
- A character shows the score after its next analysis. Nothing was written into saved characters. The plan's own weights for
  movement speed and clear (`WM`, `WC` in `autoplan.py`) are unchanged: the score describes the build, it does not rank upgrades.
- Tested: unit cases; a full run of the app's analysis on the Spark test build (35, Slow) and the analysis check (10 of 10); the
  panel on a PC (1400, 1536 by 730, 1920) and a phone in Simple and Details with a weak and a made-up strong build; the page checks
  (`files,pages`). Then, with `clears.py`: Heralds on an invented
  build measured in Path of Building, a minion and an area build. Not tested: a real build with an explosion, the Windows window.
- Found on the way, fixed since: Build health names ("Quest reward: ...") ran off the right edge on a phone. `.chk-n` in `page.css` belongs
  to the "What was checked" list and is now held to it (`.chk-r .chk-n`). Tested: four long names on phones 360, 393 and 440 wide and a
  PC (1400), Details. Not tested: the Windows window.

## Waystones to skip (27 Dec 2026)
`analysis/scripts/waystone.py` works out `detail.waystones` inside `assemble.py`, from what the run already has (no extra Path of
Building run). The Overview draws it under the mapping score (`dashboard/live.js`, `wayPanel`); Simple draws the search alone.
- Dangerous for a build, by its own figures (the bars are our own choice, at the top of `waystone.py`, with known answers in
  `test_units.py`): an extra element where that resistance is under its cap or its biggest hit is small, extra Chaos, penetration
  and lower maximum resistances, Elemental Weakness with little over the cap, more damage, crits and speed on a small biggest hit,
  less recovery on Energy Shield, leech or recoup, fewer flask charges when Mana needs the flask. A build with none gets no search.
- Slower, not dangerous, listed apart and unticked: curses do less (the build curses), crits do less (40% crit or more), slower
  cooldowns (a skill of the rotation has one). The player ticks rows on and off; ticks last until the page closes, not saved.
- The search is one run of whole words from each modifier's wording, joined with `|` in quotes, held to 250 characters (guides
  of 2026 say 250; early access had 50, and twelve modifiers come to about 120). `WAY` in `waystone.py` must stay word for word
  the list in `dashboard/strats_maps.js` (a unit check compares them). Settled: no search for good modifiers; Strats has those.
- A character shows the panel after its next analysis. Nothing was written into saved characters.
- Tested: unit cases; a full run of the app's analysis on the sample build (11 modifiers, 1 slower); the panel on a PC (1536 by
  730, 1920) and a phone in Simple and Details with a thin, a safe and the sample build, ticking rows, Copy, nothing ticked; the
  page checks (`files,pages`). Not tested: the search pasted into the real game (the pieces are only checked against our own list
  of modifiers, so a Waystone line we do not list could light up too), the 250 limit in the game, a leech or recoup build end to
  end (only gear lines are read, not passives), the Windows window.

## Currency per hour (27 Dec 2026)
`EARN` in `dashboard/strats_maps.js`: Divine Orbs an hour for six map setups, as a low, a high and where most hourly reports
sit. Map setups shows the figure under a setup's name and ranks the six in a chart at the bottom.
- The figures are players' reports of 1.0 runs collected by three guide sites (linked on the page). Since 28 Dec they are read
  again every night (section above); `EARN`, dated `EARN_AT`, is what shows until the prices arrive. A report given per map is
  counted at 8 maps an hour (`EARN_PACE`, the same in `earn_hand.json`: a unit check compares them).
- No figure, and the page says so: climbing tiers, everyday maps, Delirium, Strongboxes (no 1.0 reports found). Not done: the
  scaling by the player's own speed.
- **The other tabs** (27 Dec 2026): Genesis, Temple, Ritual, Essences and Expedition open with the figure (`earnBox`, `KIT.earnInto`),
  and the reports fold away under it. Ritual, Essences and Expedition in maps reuse `EARN`. `EARN_MORE` holds the rest, kept out of
  `EARN` so the Map setups chart keeps its six rows: `genesis` (the whole Breach farm with births sold; nobody reports the tree
  alone by the hour), `grand` (juiced Grand Expedition), and one for each Temple board. `farm` rests on a single report. `rush`
  has no timed 1.0 hour: reports per 60 crystals are counted at `EARN_TEMPLE` hours (1.5: ten runs and about 40 minutes of beacon
  maps, a pace taken from guides of 0.5). A fourth source, AOEAH, is used for the rush only. The Genesis tab is drawn by
  `strats.js`, which loads first, so it asks `window.StratsKit.earnInto` and `strats_maps.js` also fills the box when it loads.
- Tested (the other tabs): the unit checks and the page checks (`files,pages`); the five tabs read on a PC and a phone in Simple
  and Details. Not tested: the fold opened, the Atziri rush board's figure on screen, a non-ivory accent, the Windows window.
- Tested: the Map setups tab on a PC and a phone in Simple and Details, pressing a chart row, a setup with no figure, and the
  page checks (`files,pages`). Not tested: the Windows window.

## Temple tab: the Snake board (27 Dec 2026)
A third entry in `BOARDS` (`dashboard/strats_maps.js`, id `snake`), with rooms `H`, `T`, `Y` in `ROOMS` and their colours in
`strats.css`. It draws the snake that outlived 0.5: one chain around the edge, ended beside the Architect, with bait rooms that
touch it on one side. The squares are this page's own arrangement of the guides' rules, checked only for no loops (no room or bait
touches two parts of the chain). The room order comes from a guide written for 0.4, the rest from guides for 0.5 and a planner with
no patch named: nothing here is confirmed for 1.0, and the board says so. No figure in `EARN_MORE` (no 1.0 report), so
`KIT.earnInto` now empties the box for an id with none.
- Tested: the page checks (`files,pages`); the three boards switched back and forth on a PC and a phone in Simple and Details
  (the figure clears on Snake), a room pressed, no script errors. Not tested: in the game, the Windows window, a non-ivory accent.

## League tab: enemy Army Power (27 Dec 2026)
`LEAGUE` in `dashboard/strats_maps.js` has two more boxes (`#lg-power`, `#lg-farm`): how to bring the enemy's Army Power down, and
what to farm once it is low. The 1,800 minimum is from the game's own hotfix notes; that enemy power follows the army placed in the
last battle is players' reading from one guide, with no official formula, and the note at the bottom says so. Typed in by hand and
dated: read the linked pages again after a patch.
- Tested: the page checks (`files,pages`); the League tab's text on a PC and a phone in Simple and Details. Not tested: the two
  boxes looked at below the first screen on a phone, whether 1.0.1 changed the scaling, the Windows window.

## Change log: Highlights (27 Dec 2026)
An entry with a `short` line is a highlight. The change log opens on Highlights (short lines by day, at most six a day, the rest
counted), Everything is the old list, Simple shows the highlights only, and What's new shows short lines with no long text.
- 27 of the 170 entries have a `short`. Give one only to a headline change, or the list stops being short.
- Tested: the change log and What's new on a PC (1536 by 730, 1920) and a phone in Simple and Details, the filters, Show all,
  the unit checks, and the page checks (`files,pages`). Not tested: the Windows window.

## The box over the game and the page: one answer (28 Dec 2026)
Owner's report: the box and the app sometimes said different things. The box called junk from a quick look (`judgeDrop`) before the full
plan ran; on 104 random items it had called Vendor at once, 17 became a craft or a gamble once planned.
- `callNow` in `src/craft_app.js` is the one decision; `renderTriage` (the page) and `gameAnswer` (the box) only word it. Change the call there.
- The box says "Working it out" until the plan is done (median 1.9 s, slowest 7 s here). Only `lowRolls` is said at once (`sure`).
- Following a plan: the page's headline says the same as the box (Keep going, Stop, Done).
- Coming back to the window planned the item again every time (a `replan` that hid the intended one): now only after a price came in.
- `test_advice.py` fails when the page and the box differ, when the box takes a call back, or when Vendor stands over "Do this". On the old page it finds 6.
- Tested: 129 random items, 22 with "Vendor under 1 div", 12 pasted after another item, a plan followed step by step, listings noted in
  between, corrupted, mirrored and unique items; the crafting checks. Not tested: the real box in the Windows app.
- Left: Sort drops still uses the quick look for items pasted there, and says so; opening one can change its call. An item copied while the
  one before is still being worked out takes its place, so the first gets no box.

## Reading items (27 Dec 2026)
- A detailed copy (Ctrl+Alt+C) is read by each mod's name; a real one with two hybrids, fractured and crafted mods read right.
- A plain copy cannot always tell a hybrid from single mods. Under 95% sure (`SURE` in `craft_engine.js`, was 80%) the card, the drop
  verdict and the answer over the game say to copy with Ctrl+Alt+C. On 15,000 random plain rares 38 are still wrong without a word
  (94 before) and 21% get the warning (18% before). A magic item's name settles its mods (generated items only, not a real magic copy).
- The live dashboard's crafting data has no mod names yet, so by-name reading only works in the Windows app from the next release.
- Not tested: the wording through "Watch items I copy" in the real app.

## Known items and known drops (27 Dec 2026)
`local/tools/known/`: fixed cases, beside the random ones in `local/tools/stress/`.
- `items.js` + `test_items.js` (two seconds, no browser): 25 items with the mods they really have. `test_units.py` runs it, so a release waits for it.
- `drops.js` + `test_advice.py` (under a minute, real page): 23 drops with the call each should get. Run it after a change to
  `craft_app.js`, `craft_engine.js` or the crafting data. Prices are fixed in `prices.json`; `--today` uses the current ones. Not part of a
  release: roll weights are refreshed there, and a close call that moved should not stop one.
- `test_weapons.py`: weapons priced by their DPS (section above).
- An answer the owner reports as wrong goes in here first, then gets fixed. Broken on purpose in three ways (names ignored, the old 80%,
  weak bases let through): each was caught.
- All of them are written by hand in the game's format. None is a real copy from the game yet: add real ones as they turn up, without a
  character name or anything else of a player's.
- **All low rolls is Vendor** (`lowRolls` in `craft_app.js`, and the same test in `judgeDrop0` for Sort drops): a rare with no good mod, worth under the
  sell line. Not while following a plan, with exact targets, made for yourself, or with a hidden mod to reveal. A middling item with no
  good mod that is worth selling can still be a Cheap gamble.
- **Omen of Putrefaction is never the advice**: listed last among the rerolls as a last resort, and `test_advice.py` fails if the headline, the
  verdict, the reroll advice or the answer over the game names it.
- Tested: 23 drops at fixed and current prices, the crafting checks (64 passed), three rings on a PC, the reroll list on a phone. Not tested: Windows.

## Full suite (27 Dec 2026, on `6c97e6e`)
The owner asked for all of it: the page checks on `main` and on the live files, the analysis check, the unit checks with the app built,
the known items and drops (fixed and current prices), and the four stress steps. Nothing a player would see is broken.
- **Fixed, the stress test itself:** `stress/setup.sh` lifted `build.py`'s size cap, so `build.py` stopped before it made `craft_app.js`,
  the test hook never reached the page and every item timed out. It now builds as written and stops when the hook is missing.
  `judge.py` counted "Put it on ... Thorns" (the mod marked to be replaced) as aiming for Thorns.
- The live files are `live_fold.py`'s output of `main`, byte for byte. The verify skill's own comparison says `main.js` and `more.js`
  differ, because it does not know they are stored with short names since today: its check is out of date, not the page.
- Left, all in the tests or the data, none on the page: `stress/gen.js` fills bases with fewer slots (a ring with one suffix, an amulet
  with two) past their limit, which `ops.js` reports as "too many mods"; Essence of Hysteria on a belt is given the ordinary top Stun
  Threshold mod (level 72) where the data also has the essence's own, 6 of 25,664 operations; a change log entry was stamped half an
  hour ahead of its push, which the files check fails until that time passes.
- Not tested: the Windows window, the clipboard and the updater.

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
