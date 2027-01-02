# The analysis

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## The versions it runs on (29 Dec 2026)
- **Pinned:** `references/engine.json` names the commits of poe2brain and Path of Building the analysis was last tested on, and `engine.py` installs those. It took the newest of both before, so someone
  else's change could break an analysis or move its numbers from one day to the next.
- **The copy on `main` counts first,** then the one that came with the app, so a move reaches every player without a release. `POE2_PINS=kit` reads only the one beside the scripts (testing a move),
  `POE2_PINS=newest` takes the newest of both. Apps from before this change go on taking the newest.
- **Moving it** (after a patch, or when Path of Building fixes something we need): `local/tools/pin.py --newest`, then Actions > Deep analysis on Windows on that branch, or `test_auto.py` with
  `POE2_PINS=kit`, then push to `main`. It also notes the game's patch (`patch`), so run it after every patch, also when nothing newer is out: saved levelling plans go by it (`docs/levelling.md`). `refresh.py` lists it when that patch is behind, or when five changes to Path of Building's sums, data or tree have come since (`POBUSE`, `POBFEW`: our own figure), with their titles.
  It went by age before, and said nothing for two weeks.
  A newer poe2brain is listed at once, with the titles of its changes, but only when what we use of it changed (`BRAIN` in `refresh.py`: its code, data and requirements, not its README, docs, tests or packaging).
- **Two pairs of versions** (1 Jan 2027): `reads.2` is for the scripts beside the file, the ones on top for copies released before 2 Jan 2027. Path of Building wrote its jewel mods another way from 31 Dec, and the old scripts read none of them without a word:
  a move on top would have taken rare jewels away from every installed app. `pin.py` moves `reads.2`, and `--released` the ones on top. When no copy from before 2 Jan is in use any more, the top can follow.
- **Locked passives** (`keeps` in `treepath.py`): from 30 Dec 2026 Path of Building keeps what only a locked passive such as Aspect of the Sisters connects, as the game does. `fill` put those back by hand, so with the newer one they counted twice in every change and not in the build itself (7.9% on each row of `test_shock`).
  It now looks at which Path of Building is there.
- **After a move, hold what we read against the version before:** the number of runes, jewel mods, gems, corruptions and the like (`gaps.py`). An empty list of jewel mods now reads "not checked", in place of "nothing better".
- **The move to `fcd1c180`** (2 Jan 2027, 10 changes): all six test builds gave the same figures, steps and order before and after, on Windows. 21 passives are read now (Ambushing, Surpassing chance to Pierce). Bonuses for critical hits no longer count for ailments of hits that are not.
- poe2brain stays on `2aa82d1608`: its next version (29 Dec 2026) threw most of its modules out, trade and the Path of Building engine among them. `pin.py --newest` and `refresh.py` ask whether the newest still has the engine (`NEEDS` in `pin.py`) and leave it where it is until it does, so `--newest` moves Path of Building alone.
- **No GitHub:** on the pinned versions already, nothing is downloaded. When a move fails, the copy that is here goes on, put back as it was, and the analysis ends its findings with a sentence that says so
  (`held` in `finish.py`, from `engine.json` in the work folder). Only a part that is not there at all stops it.
- Tested on Linux: a first install, moves there and back, no connection, a version that does not exist, and `test_spark` whole, once as pinned and once with GitHub away and other versions wanted.
- Not tested: Windows, above all a Path of Building download that breaks off there.

## What nobody had asked about (1 Jan 2027)
From a look for missing information.
- **Runes of Aldur** (`ALDUR`, `converted`, `mod_texts` in `gaps.py`; `turned`, `TURN` in `autoplan.py`): Passion, Breath, Ire and Betrayal turn a rare weapon's Fire, Cold and Lightning mods into one element (Betrayal: Chaos). Path of Building reads their line and does nothing with it, so they were
  left out as "cannot score". The weapon is now written as the game would leave it and measured whole, for the main weapon set. The same tier, and as high in it, is our reading of "equivalent"; the Chaos ones are the game's own (`Converted...`). The row lists every number that changes.
- **Poison:** the list of lines not worth asking about had "on you", which is also in "Poison you inflict". No poison build was offered that jewel mod or the Soul Core of Tacati.
- Not tested: a rune used in the game, a caster weapon in a whole run.
- Not done: weapons of the other sets, a weapon the plan buys (it is not turned), a mod no list of Path of Building has (it stays as it was).

## A Knight's Squire (1 Jan 2027)
- **What can be known** (`squire.py`): the code has Summon Squire with his skills and supports (source `Tree:52006`). Path of Building, its newest version of 1 Jan 2027 too, works out no damage for him, and its import has no place for the gear he wears.
- **Having one says nothing** (99% of top Knights do), so a build counts as made around him by its passives: at least 5, and 8% of the tree, that give something to companions, minions or allies (`knobs.SQUIRE`, our own figures), and a skill of his that does damage. Of eight
  top Knights, two with a hit skill of their own (Eviscerate) had 0 and 4 such passives, the other six 23 to 36.
- **What it did before:** it took Resonating Shield at 7 thousand for the main skill of one such build and planned around that, and read what feeds the Squire as worth nothing.
- **Made around him now** (`SQM` in `autoplan.py`): the headline says Without your Squire, the first finding why. Passives with a line for him never pay (`FEEDS`), gear lines for him stay (`KEEPLINE`), and a rune, anoint, jewel or unique that takes one away is Unsure (`his`). What only raises the
  player's own damage is Unsure too (`own damage`), so the plan is defence and speed; not when the player picked the skill to measure for. Not made around him: one finding.
- **His skills are never the player's** (`main_skill.py`), also when a code has no source on them. With no damage of the player's own at all the analysis stops and says why.
- **On the page:** his card on Skills, Without your Squire under Boss DPS on Build, a line in the quick result.
- **Also fixed:** two ends of the tree that share passives counted them twice as payment (`pay`), and the whole analysis stopped. It was one of these builds, at level 100.
- Whole runs on Linux: three top Knights from poe.ninja (not in the repository), two made around him and one not, and one of them with its own skills taken out (it stops and says why).
- Not tested: Windows, a low level Knight, a Squire beside another minion the player's damage comes from, the live page itself (the same file ran clean in a test browser).
- Not done: his gear (poe.ninja's character page lists his six slots), anything about his damage, his skills' supports, or what would suit him better.

## Whole plans are compared, not sums (1 Jan 2027)
Ten more kinds of builds (made up from the ready levelling plans, with fair rares: bow, staff, crossbow, blood, knives, poison, two-hander, Detonate Dead, shaman, oracle) went through whole analyses. They showed one fault in all of the choosing: it adds up what each idea does by itself.
- **What it did:** a unique that takes all elemental resistance off the enemy stood beside an anoint and two passives that penetrate that resistance: +38% and +50% on paper, +4% and +6% together. A ring stood as a step at -0.5% boss DPS and five passives at +0.5%.
- **`polish`** in `autoplan.py`, after the plan is settled: when a step does under half of what it did alone (and at least 3 points less), or a resistance fix was left out, the finished plan is measured against the same plan with one thing changed, the six most promising changes a
  round, up to seven rounds. A change stays when the whole plan does at least 1 point more (`TOTAL`: the plan's own weights on the logarithm, as gains multiply), with no resistance, attribute or defence worse than the rules allow. On the first two builds: 90k boss DPS and +18% EHP where it was
  82k and +4%, and 8.8k where it was 5.3k. A plan whose steps all do what they did alone costs no measurement.
- **`"all"`** in `stack_plan.py`: several changes measured together, once. That is what makes a whole plan as cheap to ask for as one step.
- **A resistance fix goes where it costs least** (`takes`): on the slot whose best other piece is worth least, no longer on the best fix's slot whatever it kept out. A step that closes the gap by itself and does more takes the fix's place (`NEED`); the fix comes back if that step falls out. The summary names the step that closes it, and so does that step's own row, with the resistance to look for.
- **Ideas say what is left of them after the plan** (`AFTER` in `autoplan_words.py`): the strong ones that could stand beside it are measured on top of the finished plan, and one that loses more than half says so. They still show, and are still ordered by, what they do by themselves.
- **A filler keeps nothing better out.** A strong unique that breaks a cap gets a piece to cover it (`with`). That piece goes on the slot where the least is lost (`takes`), and `polish` may take it and its unique out for something better in that slot: +38% Cold Resistance on an off-hand had kept out one worth +70%.
- **When a cap breaks, the step worth least goes** (`settle`): of all the steps that took from that resistance, not the one that came last. `over` in a measurement is what a resistance has above its cap.
- **Two hands** (`hands.py`): Path of Building takes the off-hand off when a two-hander is put in by hand, but keeps both in a build that is loaded, so a staff was measured, and advised, beside a focus. A change to Weapon 1 that takes both hands now empties the other one, in every measurement (`whole_item` in
  `stack_plan.py`, so Check an item too), with Path of Building's own exceptions (quiver, Giant's Blood, Instruments of Power, Lord of the Wilds, Arcane Archery). Its entry says `off`: no plan has it with a step for the off-hand, it has to do more than the best one-hander and off-hand together, and the row says what goes.
- **Only near you** (`NEAR`, `near_line`): Path of Building puts the enemy at no distance unless the config says one, so "against Enemies within 2m" and "Enemies in your Presence" always count. For a build whose skill hits from afar (no Distance to enemy, which `conditions.py` sets for melee skills) such a unique,
  notable, anoint or support is Unsure, with the line it rests on, and no step, unless most top players of the build use it (50%; a unique 25%). It was half of the damage of two bow plans.
- Not done there: what the build has already is still counted as near, and the accuracy it loses over distance is not. Jewels, runes and single mods are not looked at. Whether 4 metres of Presence is enough for a skill is not worked out.
- `autoplan_words.py` holds the last part of `autoplan.py` (headline, summary, findings, what is said about each row). It is no module: `autoplan.py` runs it in its own place. The live dashboard's documents hold 256 KB and `autoplan.py` alone had filled one.
- Not done: `sway.py` runs the picking without `polish`, so it speaks of the first plan where the two differ; a step only `polish` found is judged by its bar alone. Changes are tried one at a time, so two that only pay together are missed. The three plans of `plans.py` still start from sums and are then stacked.

## A measurement in a third of the time (1 Jan 2027)
Every answer is the same to the last digit: over a thousand measurements on eight very different builds, old against new, and a whole analysis. One measurement on 2 cores: 1.02 seconds before, 0.32 to 0.38 now on a plain build, 1.2 to 0.95 on one whose code names its quest choices.
- **The build that was just measured goes once the next one is open** (`OLD` in `bench_worker.py`). Taking away the open one made Path of Building load its first build again for nothing: 0.4 seconds.
- **The tree is worked out once a load** (`TREE` in `quick/quickpob.py`), not for the empty tree, the class, the Ascendancy, the passives and the end.
- **Fixed quest rewards go on the tree before the build is worked out**, where the code says nothing about quests (`QUESTS`): poe2brain puts them on after, and everything was worked out twice. When the code names a choice it is left alone: doing that early as well gave another sheet DPS and Spirit on one build.
- **Memory is cleaned up less often where there is plenty** (`cores.ROOM`): a process may pile up 140 MB, 280 with 5 GB free, 560 with 12. `cores.workers()` counts with it.
- To compare: `POB_TREE_SLOW=1`, `POB_TWICE=1` or `POB_SLOW=1`. Test any change here the same way: the same plan file through `stack_plan.py` with the old and the new scripts, without `POE2_MEMO`, and the two outputs have to be equal.
- A whole analysis on 2 cores, same build: 9:41 before, 5:36 now with the comparing of whole plans in it (choosing 5:01 to 2:17, measuring the plan 3:21 to 2:03).
- What is left, by size: the what-ifs (one question takes 20 milliseconds, but a plan asks thousands), the modules of poe2brain, the small questions.
- Not tested: Windows.

## What very different builds broke (31 Dec 2026)
Six builds went through whole analyses, each twice with nothing remembered: a minion Infernalist, a Titan that does not trade, a Stormweaver on Chaos Inoculation, a Lich with Essence Drain, a Spirit Walker with
companions, and a made-up level 34 Amazon. Five are other players' characters from poe.ninja and are not in the repository. **The second run gave the same plan, order and figures every time.** What was wrong
was wrong both times:
- **One analysis had two plans.** The headline, the summary and the findings spoke of `autoplan.py`'s steps, and the page opened on whichever of the three plans was most like them, with other steps, another first step
  and other totals (the bundled sample still does: it is from before). Now `plan.json` says `goal` (boss: Damage, else Balanced) and that plan is the steps themselves (`own` in `plans.build`), and the page opens on it.
  Damage and Survival are made as before; one that gives less of its own goal than the main plan shows the main plan.
- **The picking never looked back** (`better` in `autoplan.py`): it went slot by slot, so a small gain on a new weapon kept out a rune worth twice as much on the old one. An idea worth at least 1 more than all it takes the
  place of now takes its place, and the passives from levels are chosen together. It is inside `<pick>`, so `sway.py` runs it too: the choosing takes about half a minute longer.
- **Order:** what costs nothing by gain, then gear, and passives that wait for a level last (below level 65 first, as levels come quickly there). A new amulet comes before its anoint, which `replace_lines` writes on whatever amulet is worn by then.
- **An apostrophe stopped every change to an item.** A real export writes `&apos;`, and the changes look for `'`. A line with one could not be swapped, without a word, and one minion build stopped the analysis. `prep_build.py` writes them plain.
- **A gem with a part chosen inside it** (`<Gem ...><StatSetIndex/></Gem>`, such as Essence Drain) was passed over, and the support behind it taken for the main skill: wrong names, and "as your main skill" figures of +0%.
- **Companions:** Path of Building calls every companion by the name of the last one, so a build with several was refused. Groups named Companion or Spectre are now matched by their place (`BEAST` in `ahead.py`).
- **"Fix first", and no step that did.** A resistance fix needed a line to give up, so gear with few lines got none. A suffix still open now takes it (`room` in `COVER`), and the row says whether it closes the gap or a part. A step that takes more off a
  resistance that is short, or takes back what a step before it closed, is an option with the reason (`sinks`, `low` in `settle`).
- **The campaign's penalty:** Path of Building takes the endgame's 60% off the resistances unless told otherwise. Below level 65 the analysis takes the act's, by level (`knobs.ACTS`, only in the build file), unless the code or the settings say one. The page's own quick result still reads the code's figures.
- **Out of Mana already:** a step may add at most 10% more to the Mana spent than to boss DPS (`knobs.THIRST`, our own figure), else it is an option with the reason. One plan took +60% boss DPS for +79% Mana.
- **Life flasks** are no advice for Chaos Inoculation. **Decay** counts as something Path of Building's numbers do not show when a passive pays (`UNSEEN`).
- **Minions:** an import from the game counts one of each minion. The analysis says so first (`ONEEACH`), treats no Spirit as free, and makes a passive that raises what minions reserve an option. Passives with the Life and resistances of minions and
  companions, and with Spirit, pay last (`MINLIFE`, `keepable`), as nothing measures them. `% increased Spirit` on a sceptre stays, as `to Spirit` did (`KEEPLINE`).
- **One notable, once:** an anoint for a notable the plan already takes with points is given to the next best one (`notable` on the entries, read by `plans.clash`).
- **Charm slots** a rune or a passive gives are not given up for a number, while a charm is worn.
- **After the advice was taken** (two builds analysed again with the first steps of their plan in): new gloves were asked for right after the gloves of the last plan, for +2.8%. Another whole item where one was found on advice, or where a
  rune was put in on advice, now needs the big gain too (`knobs.BACK`; a Cheaper piece does not count). And what a plan may cost in EHP (12% for bosses, else 5%) counts on from the advice that was followed (`followed.spent`): it began afresh with every
  analysis, so plan after plan could wear a build down.
- **An idea that reads higher than the step in its place** says so: a step shows what it adds after the others, an idea what it gives by itself.
- **Looked at and left:** the plan names what most top players press beside the main skill (Snap) as the main one when it does the most damage and the code has it selected.
- Not done: only one resistance fix for each element, so a build far under its caps ends the plan still short (the summary says by how much). `better` does not touch steps that need another. The Mana rule looks at each step by itself.

## No step that loses (29 Dec 2026)
- **What happened:** a chaos resistance line on a body armour stood in the main plan and in Damage, Balanced and Survival at 0% boss DPS and about 2% less EHP. Not a wrong measurement: the plan
  weighs defence by `defence.py`, where the biggest chaos hit counts for a tenth, and that rose far more than EHP fell. The page shows EHP, so it read as paying to get worse.
- **The rule** (`defence.costs`): a step also has to come out ahead on boss DPS and plain EHP, as shown, at the plan's weights, with movement speed and clear where the plan counts them. A loss that
  is paid for (+14.8% DPS for -11% EHP) is fine, and so is nothing on both. Kept whatever it reads: a fix for a resistance under its cap, and a piece another step needs.
- **In the main plan** (`settle`, `instead` in `autoplan.py`): the next best rare for that slot takes its place and is measured there; with none, the step goes. **In the three plans** (`plans.py`): the
  plan is put together again without it. The idea stays on the page, with what it measured.
- **On the page:** `lost` on each of the three plans holds what was left out for this and what it read; `whyNot` in `guide.js` says it on the card.
- Also fixed: `settle` stopped after nine rounds and could return a plan it had not measured. It now goes on until every step holds; the three plans get 12 tries, not 6.
- Not done: a small loss of EHP for a much bigger weakest hit is no step either, as the page has no figure for it on the card. A unique is never put in for a step that lost.
- Not tested: another rare taking the place in a whole run (unit cases only; the real case had none that paid), the sentence on the card on the live page.

## The track record, and why a plan changed (29 Dec 2026)
- **A rare the player chose is judged by itself** (`owned.py`, called by `autoplan.py` just before `finish.py`): all the gear that changed goes back to what was worn before, on the build of this
  run, then each new rare is worn on that, one at a time. What it gives stands beside what the row said of a fair one, with the row's range. The passives, gems and settings are today's: only this
  run's build is at hand, in the app and for the live dashboard alike. One run of `stack_plan.py`, only when a rare was taken.
- **The rest can still be judged:** what the rares gave is divided out of what the build did (`rest` in `track.py`), so a rare no longer spoils the count of a unique or a passive taken with it.
- **Also counted now:** an anoint and a rune (an anoint that changed used to go unseen, as it has no number in it), and a rare with none of the lines asked for when the player ticked it off.
- **What an analysis rests on** (`detail.made`): the mark of the choosing rules, Path of Building's commit, when top players were read, the odds file, the day of the prices, the skill group.
- **The rules' mark** (`rulesv.py`): made by `build.py` from the scripts in `PARTS`, without comments. Any other change to them counts as new rules, also one that moves no plan. A unit check
  fails when it was not rebuilt.
- **Why it changed** (`moved.py`, `detail.moved`): only steps of the plan (new, only an idea before, gone, moved by two places or more). A cause that was the same both times is ruled out. With
  one left, that is it. With more it says "may be", or "Most likely your build" when the very slot, the passives or the gems it is about changed. With none it is a close call, or prices for
  something that has one.
- A plan over 80 KB is not kept with the analysis (most are not), so what these need of it is in `made` and `budget_used`; its steps are in `made.steps` (next section).
- Not tested: a jewel or a rune taken in a whole run (unit cases only), a weapon set's own rare, the live dashboard's Analyse, a Claude-made plan, a smart refresh.
- Not done: with two causes, a new step still says "may be" (an old one mostly does not, next section). The first analysis after this one says it does not know the old rules and data. The
  record is per character; other characters' are not added to it.

## The last plan, measured again (31 Dec 2026)
- **Every step of the last plan reads done, still good or dropped, and why** (`again.py`, called by `autoplan.py` once its own plan is settled; `detail.moved.old`). It chooses nothing: the plan is the same with or
  without it, and a fault in it never stops the analysis.
- **What it needs is kept** in `detail.made.steps`: what each step changes and what it gave by itself, squeezed to 2 or 3 KB. `made` was in the request already (`local/local.js`, `live_run.py`). A gear step keeps the
  whole item, so it can be worn over whatever that slot holds now.
- **Done:** the player took it (`track.match`), or the build has it some other way. **Still good:** by itself it gains what a step has to (1 in the plan's sum), as the new plan's step or not. **Dropped:** it gains
  less, leaves something short, or no longer fits, and the words say what is in the way. A passive is fitted to the tree of now first (`refit`): what is taken already is left out, and other points pay when the old ones are gone.
- **Good, but no step now:** the step that has its slot, support or anoint, with what that one gives; else it is measured once more after the whole new plan, which says what it would still add.
- **By itself, both times.** The row said what it gave after the steps before it, so the two figures here can differ from the plan's.
- **Which cause** (`weighed` in `moved.py`): only the build and Path of Building move a figure. One that moved with the same Path of Building is the build's doing; one that reads the same is not. Same means within 0.3 points or a tenth.
- **On the page:** the fold under the plan (`up_moved` in `src/record.js`), called What became of the last plan. An analysis with no `old` shows the fold as it was.
- **The first analysis after an older one** knows only passives (their ids are in the row) and what it measured itself under the same name. The rest says it could not be measured again.
- 2 to 15 seconds. The same build twice gives the very same figures.
- It adds 4 to 6 KB to an analysis. A stored character may be 256 KB on the live dashboard; `live_run.py` says whether the result fits.
- Whole runs on Linux: `test_spark` and `test_rage` twice on the same build (every step still good, same figures), `test_spark` after taking four steps, `test_shock` on a build made not to fit (another amulet and weapon, a payer refunded, level 100).
  A test request has to carry the `config_json` of the last result, as the app does: without it the conditions read as switched off by the player, and every figure falls.
- Not tested: Windows, a real character, the live dashboard's Analyse, a smart refresh, no trade, a jewel, a buff or a unique with a covering piece in a whole run (unit cases or none).
- Not done: a step that is still good is not put into the new plan for it, it only says so. Nothing is said of ideas that were no step. The Ask box knows nothing of it.

## Whole items (29 Dec 2026)
A gear step was a two-line swap on the worn rare: it kept your four best lines, which no item for sale does.
- **A step of the plan** (`whole.py`, `whole_pieces` and `wholes` in `autoplan.py`): up to three whole rares a slot by the plan's weights (cheap, fair, strong)
  and two by EHP alone (not for weapons). Same base, runes, quality and anoint. What the build needs from the slot stays (resistance up to what it is short of
  without the piece, attributes, Spirit, movement speed, skill levels), then the lines that do most, on tiers and in numbers set by `knobs.WHOLE`: our own
  choice, not moved by `sway.py`. Only mods with an ordinary roll (`mod_odds.json`), three a side, one of a family, from one item level.
- The row takes the fair one, or the strong one where only that gains 1 or more by the plan's sum, and the plan stacks that item. `range` holds the least and
  the best as multiples of the row's own result, so the page (`rangeLine` in `src/guide.js`) can use it in any of the three plans. A slot where none gains gets
  no row; its note under Everything that was checked has the strong one's figure (`NOWHOLE`).
- A piece is written as line swaps (`replace`; '' takes a line out, a new text can be two lines), so `followed`, `plans`, `live`, `mkups` and the what-ifs go on
  reading it. `swap_all` on META is what `followed.undoes` reads. `whole.build` gives None when the swaps would not give exactly the item meant; that slot then
  falls back to `variant`.
- **An item in hand** (Check an item and the Ask box): `itemMeasured` in `local/app.js` asks `/api/item`, which runs `measure_item.py` on the last analysis's
  build with its conditions (`measure.json` in the run folder, so only analyses made since 29 Dec 2026). The page's own sum shows at once, is called an estimate, and gives
  way. The live dashboard has only the estimate. Not measured where an upgrade in that slot was ticked off since.
- **Mod tags matter.** Path of Building reads `{tags:...}` on an item's lines for catalysts and for passives that raise some kinds of mods: the same ring
  without them read 5% less boss DPS. New lines and pasted items get theirs from its own mod lists.
- **Time:** none to speak of, so it is on for every slot. `test_spark` 5:40 for 5:36, `test_shock` 12:53 for 13:21 (it needs fewer measurements after the first
  round).
- Also fixed: Check an item and Try changes said a resistance "falls below 75%" when an item raised one that was already short.
- Not tested: a real copy from the game (above all a ring or amulet with a catalyst: the numbers are taken as the item reads them), a followed ring or weapon
  met by a whole item, a smart refresh, whether the trade search finds such items.
- Not done: steps that close a resistance (`fix`, `cover`, `fixc`) are still one line changed on your piece. A corrupted item's extra socket is kept on the new
  one. What top players wear together is not used here (the ready-made crafting goals use
  it). A magnitude line on a pasted item is taken as counted already.

## Rough prices on gear steps (1 Jan 2027)
A gear step measured as whole items says what such an item may cost: in the list on Upgrades, on the card, under Best buys and in the Ask box. Always a range, always called an estimate.
- **Where it comes from:** the crafting page's own model (`rawWorth`, `docs/crafting.md`), corrected by the prices the player noted there. `window.crWorth(base, lines)` in `src/craft_app.js` asks it through a `craftMount` of its own
  that opens no page, restores no craft and saves nothing. The item: the worn base at item level 82 with the lines the step was measured with, without runes, quality or anoint.
- **The lines are read out of the row's words** (`piecesOf` in `src/guide.js`, written by `whole_words`), so it works on analyses already made and nothing under `analysis/` changed. `test_units.py` runs `whole_words` and has the page read it.
- **The range is ours:** half the estimate to three times it. Wider upward than for a sale, as a buyer pays what is asked and the model does not count how seldom all these lines meet. Under 10 chaos at the top end it only says "under 10 c".
- **It settles nothing:** `costOf` does not know it, so the plan, Best buys and every total stay as they were. A price typed under Best buys takes its place. The fold says so when the low end is over what the search stops at.
- No estimate for: a line the crafting data cannot read, a piece with no line buyers look for, one line changed on your piece (`fix`, `cover`), a slot that was empty or plain, jewels, no trade.
- `local/tools/known/test_rough.py` (a minute, real page) holds all of this, and that the crafting page says the same of the same item.
- Not tested: against real listings. The level of the model is an assumption, so a whole kind of item can be off by more than the range until the player notes a few prices. Look first at a weapon with physical and elemental lines together: it reads low. Nor was the live page itself looked at (his browser was not signed in; the files on it are those of `main`).

## Gear searches weigh the whole item (28 Dec 2026)
A gear step on a worn rare (`best`, `cheap`, `tank`) now has two links: **Best overall** first, then the old one as **These lines**.
- `gaps.whole`: every stat of the slot's weight files (`w_<slot>_dps/ehp.json`, explicit ids only) is worth `WD` x DPS% + `WE` x EHP% a point (EHP alone for
  `tank`). The worn piece's lines are scored the same way; the bar is that score plus 85% (70% for `cheap`) of what the measured swap adds. At most 14 stats,
  the worn and swapped-in ones first. No link when the weights see no gain.
- Asked for outright (`whole_link` in `autoplan.py`): the `KEEPLINE` lines at the same share, and per element the total resistance the build is short of without
  the piece (`gaps.res_floor`, from the gear score's `Missing...Resist`). Overcap is not asked for.
- `link()` passes `-w id:weight` and `--min-weight` to poe2brain's trade module, non-unique only, sorted by the sum. A link carries `tier`, which the Shopping
  list shows in place of Best / Looser (`src/core.js`, `assemble.py`). `trade_links.py` takes `-w` and `--min-weight` too.
- Not tested: the search opened on the trade site (it refuses Claude's browsers, so whether it finds good pieces is unknown), the Shopping list looked at with
  the new names, a minion build.
- The row's gain is a whole item's since 29 Dec 2026, and the search starts at the least one that beat yours (`whole_search`, `gaps.search`; section above).
  `gaps.whole` is left for the fallback.
- Not done: a weapon is summed line by line here, not read by its DPS (the crafting page does: `docs/crafting.md`). Fractured, desecrated and rune lines of a
  listed piece do not count in the sum. Empty slots (`new`) and resistance fixes keep the plain search. The sum is a straight line through today's build.

## Unsure suggestions (29 Dec 2026)
- **What counts as unsure** (`DOUBT`, `doubt` in `analysis/scripts/agree.py`, from the flags `autoplan.py` sets): the gain depends on distance, or on a
  condition that may not hold (Lineage gems); it replaces a support most top players keep, or a unique, that Path of Building cannot judge; it gives up a buff
  it sees nothing from; it was picked by its text. The row gets `unsure`, one sentence, and is never a step. Clashes keep their own tags.
- **What does not:** something hard to find (a drop, a corruption, random mods, a gem of a later area) or that leaves you short of something. The number holds
  once you have it, and the row says what it takes.
- **A notable nobody can give a second opinion on** (no trees read for the build) gets `alone` and stays a step. That is true of every notable of such a build,
  so the page says it once over the passives, and inside each card.
- **Open points of another weapon set:** the pick measured there is now the step, where one gained. The one picked by its text came first before; it is now
  unsure and in no plan, and a finding says when that leaves the points open.
- **The page:** `apart` in `src/core.js` says which rows go last; `unsureCards` and `unsureBox` in `src/more.js` draw the group, for passives, gear and gems, in
  plan order and sorted by a gain. The Ask box names them last and leaves them out of what a budget buys. An analysis with no plans keeps them out of its
  numbered list too.
- Not tested: an idea picked by its text in a whole run (no test build has one), a Claude-made plan with `unsure`, a smart refresh, the live dashboard inside
  Claude (its published files were opened in a browser with the owner's character: 22 checks passed).
- Not done: part of a gain being an estimate (how long a boss stays Shocked), a step close to the bar, and charms and flasks scored by rule say so in their text
  but are not called unsure. The full table under Details names the reason but keeps the rows in their places. Passives over a build with no trees read are not
  held to a higher gain.

## What one result checked by hand showed (1 Jan 2027)
- **Skill gems at a level you can use** (`gem_level` in `gaps.py`, `gem_ask` and `gem_at` in `autoplan.py`): curses, marks, other helping skills and Spirit buffs were tried at level 20 whatever they ask for. Now the highest
  level the attributes of the main weapon set and the character's level allow, and the row names it. The formula and the levels are read from Path of Building, not typed in. Other main skills (`alt_`) are still tried as they are.
- **Short already, and shorter still** (`breaks` in `stack_plan.py`): the need is the highest of all weapon sets, so a build whose second set asks for more read as short, and no change could break it any more. One that itself asks for more than there is does.
- **Only while nothing hits you** (`unhit` in `gaps.py`): Path of Building counts you as not hit unless told. A notable that rests on that alone is never picked for a Megalomaniac, and elsewhere it is unsure.
- **Kills** (`map_round` in `autoplan.py`): passives that grow with kills read 0% on a lone boss. Up to six are measured once more with 10 recent kills (`KILLS`, as `conditions.py` counts it). The row says what they give while mapping; one that gives
  nothing on a boss is marked for mapping, is no clash with top players and no step. With the focus on maps a finding names the best per point, from 2% a point (ours). One more measurement, only for a build that has such a passive in reach.
- **Unique jewels:** the search takes corrupted ones, as Megalomaniac and Prism of Belief only drop corrupted and the searches found nothing. It goes up to a tenth of the budget (`knobs.JEWEL`, ours): the usual price is for any of them, not the one with the right lines.
- **The early numbers** come from the audit that strips Frenzy Charges, a Banner and the like. On a build that counts any of those they now wait for `autoplan.py`'s first measurement, which is the one the result uses.
- **Damage taken from Mana before Life** on any passive or jewel: the row says that this part of the EHP only holds while there is Mana left. Not measured over a fight.
- **A run that failed** in a folder with an earlier result: `live_run.py` read the old one and called it done. It clears the folder's results first now.

## A protection that went (1 Jan 2027)
- **What it says** (`protect.py`, called by `finish.py`): what the last build could not suffer and this one can (Bleeding, Corrupted Blood, Poison, the elemental ailments, Stun, Curses, Slows and the like), what gave it, and whether a charm still answers it. It comes first in the findings, as neither EHP nor the biggest hit shows it.
- **Where it looks:** every worn item, jewels, the anoint and what a Megalomaniac gives, and the passives with the player's marks. Of a unique picked from Path of Building's own list only the chosen variant's lines count. Nothing is said when something else on the build has it. A condition on the helmet's Armour and Evasion is worked out; any other ("while Ignited") is kept with its words, and so is what only one weapon set has.
- **Kept until the build changes:** the loss is in `detail.made.lost`, so the same code analysed again still says it. With the next new code only what that change lost is named.
- Charms are told apart, as they only work once it has happened and for a few seconds. Whether there is a slot for each is not looked at.
- Not read: Crystallised Immunities' colours, skills and buffs that protect, a resistance that fell under its cap (the plan and the checks have that).
- Not tested: a code from the game with a Megalomaniac, the Windows app's own window.

## What Path of Building cannot read (31 Dec 2026)
- **The list** is `analysis/references/unread.json`: 681 passives, each with the lines the pinned version does not read, asked of Path of Building itself (`local/tools/unread.py`; `--check` says whether it still holds). Run it, and `local/tools/build_ids.py`,
  after moving the versions (`pin.py` says so).
- **A step names the line** ("Path of Building can't read ..."), in place of a general warning. `rows[].unread` has what it takes and gives up.
- **Nothing is given up unnoticed:** a passive that is taken and cannot be read counts as 3% for a notable and 0.5% for a small one (`hidden_worth`) when points are looked for, so what is known to be weaker goes first; what top players keep goes last, as before.
- **Not counted twice:** a line `readable()` puts back by hand is left alone once Path of Building reads it.
- **Too few to tell** (`agree.thin`, `upto`): with few trees read, a share is a range. When both "most take it" and "few take it" fit, there is no clash, and the row says so. Under 30 trees that is common: read 30 or more for a build that matters.
- Shares under 35% are kept in `top_counts.json` and `top_builds.json` (`notables_all`) from the next read on.
- Our own figures: 3% and 0.5%, and an 80% range (`z` in `upto`).

## Top players against Path of Building (29 Dec 2026)
- **The rule** (`analysis/scripts/agree.py`; `topsay`, `disagree`, `liked` in `autoplan.py`): a passive, keystone or ascendancy swap is a step only when it
  gains, 35% or more of top players take it (`FEW`) and it gives up nothing half of them take (`MOST`). Both figures are ours; 35% is also where the list of
  notables stops. Only the notable or keystone the change is about is judged, not the way to it. Small passives get no opinion.
- **Where the shares come from:** notables from `top_builds.json` or the run's `top_counts.json`, for builds whose trees were read, and from `main` for every build listed (below).
  With neither these nor `main` there is no opinion, the plan is as before, and a finding says the notables rest on Path of Building alone. Keystones and ascendancy picks are there
  for every build listed.
- **Two counts of notables** (31 Dec 2026): `main` is every character of level 96 and up (40 to 12,000 a build), but only their main tree, as poe.ninja's heatmap leaves weapon sets out; `notables` is
  12 to 38 whole trees, for the few builds somebody read. The higher share of the two counts (`share`). `main` can back a passive, make one worth trying, and speak for one that is given up. It can never say that
  few take something: 10 of 12 whole trees of one build had a notable in a weapon set that `main` gives 1%. Such a row says so (`why_thin`, `thin: 'main'`) and stays a step. With whole trees read, those decide.
- `Ascendancy|*` has no `main`: which passives pay depends on the skill.
- **A clash is a row, never a step or part of the three plans** (`clash` on the row, `plans: false`): `top` when top players do not back it, `pob` when half or
  more take it and it gains under 1 in the plan's sum here (`AGAINST`, the three most taken). Both sides are the first sentence of Why. A row they agree on says
  who takes it.
- What pays: passives most top players take come after the others (`liked`), and a payer that costs too much is passed over where the search used to stop.
  Notables from 35% are tried (was 45%).
- The raw list of best passives says how many top players take each, when their trees were read.
- **The page:** the tag on the card (`upCard` in `pics.js`), a group of its own under the passives whatever the goal (`passSplit`, `passBox` in `more.js`), last
  in the Ask box's answers (`aqNext`).
- Not tested: an ascendancy swap or keystone that clashes in a whole run (unit cases only), whether a build with no trees read gives the very same plan as
  before, a Claude-made plan with `clash`, a smart refresh.
- Not done: anoints are not compared, as top players spread theirs too thin. Try changes knows nothing of it. The whole trees read are 12 to 38 a build, so a share
  of those moves by 3 to 8 points with one player. How many hold a passive in a weapon set is known for the five builds with whole trees only.
- `prices` in `ahead.py` takes this file from `main`, so a push of `top_builds.json` reaches every installed app at once, with the rules that app has: a new field must mean nothing to old rules.
  With `POE2_PINS=kit` (tests) it takes the one beside the scripts.
- Tried on 31 Dec 2026, whole runs on Linux: `test_rage` gives the same plan as before; `test_spark`, which had no trees, now has three passives backed, three popular ones shown as a clash, and the rest marked `main`. Not tested: Windows, a real character on the page.

## No going back on advice already followed (28 Dec 2026)
- **What was followed** (`analysis/scripts/followed.py`, `ledger`): an upgrade of the last analysis that the new build code has and the last one had not. Saved
  as `analysis.followed` (the last 60), so it holds over later runs too, and dropped once the player undoes it. Passives count when all of them are there,
  whatever paid for them. A Done tick only settles a rare in that slot whose lines do not say which upgrade it was.
- **What undoes it** (`undoes`): giving up a passive it added; paying again for most of what it dropped; swapping out its gem, unique, anoint, rune or the line
  asked for on a rare (a better roll of that line is fine, and a unique over a Cheaper piece is the next step, not a way back). A path over one dropped passive
  with points from levels is not one.
- **The bar:** `knobs.BACK`, 10% in the plan's own sum, alone and once stacked (`weak`, `floor` in `autoplan.py`). The figure is ours; the owner said "a big
  gain". Below it the change is no step and no option: one finding says how many and the best of them. The bar is off, and the row says why (`why_free`), when
  the level is higher than at the last run (even by one, as the owner asked), or the main skill, the focus or Damage or defence changed.
- Passives taken on earlier advice pay last (`MINE`). A resistance under its cap may still go back on advice, and says so.
- **The page:** the tag "Goes back on earlier advice" on the card (`back` on the row, `upCard` in `pics.js`), the reason first under Why. `previous` in the
  request carries `followed`, `focus`, `safety` and `done` on each upgrade (`local/local.js`; `live_run.py --settings` for the live dashboard).
- Not tested: gems, items and anoints in a whole run (unit cases only), the tag on a PC's Upgrades tab (same card), Check the weights with followed advice, a
  smart refresh.
- Not done: advice followed before the last analysis is not known, as only its names were kept. Charms, flasks, jewels chosen by hand, quality and corruption
  are not guarded. The three plans (`plans.py`) and Try changes do not know about it.

## No trade, and the campaign (28 Dec 2026)
Two things that go together but do not need each other: a setting for each character, and what the analysis does below level 65.
- **No trade** (`chars[<id>].trade` = `none`, nothing saved for trading; `noTrade()` and `setTrade()` in `src/settings.js`): "I don't trade" where the page asks
  for divines, or Settings for a character > Getting gear. A budget saved there turns it off again. With it no budget is asked for, `costOf` gives no price,
  `safeTradeUrl` refuses every link on a character's pages, and `.tr-x` is hidden (`.no-trade` on `.pg`). An analysis made the other way (`analysis.trade`,
  `trade_built`) is out of date, and a refresh is a full run.
- **The analysis** (`SOLO` in `autoplan.py`; request `trade`, `live_run.py --trade none`): `knobs.FIND` (1 div) stands in for the budget as a measure of how
  rare a thing is, our own choice. Uniques, Lineage gems and random jewels are options only (`must drop`); what is only sold ready made (corrupted, level 21
  gems) is left out; rares aim one tier lower. No search is made. `unpriced` takes the money out of every sentence: a new sentence with a price in it needs a
  line in `UNPRICED`.
- **Getting it** (`getting`, the row's `get`, shown on the card): the item level the rolls need, the essence that forces one of them (Path of Building's
  `Essence.lua`), or the Uncut Support Gem and the area level it drops from (`UNCUT`, from RePoE's base items: read again after a patch).
- **The campaign** (`knobs.young`, below 65, with or without trade): plans `NEAR` 10 levels (`points_ahead`, also in `stack_plan.py`), leaves out what is thrown
  away while levelling (`TOOEARLY`), the top players, the mapping score and the Waystone search (`detail.young`), and says so. In no trade, a support whose gem
  drops more than 3 levels ahead is an option only.
- For everyone: a unique the character is too low a level to wear is no longer tried (`ureq`).
- **The test build for it** is `test_request.json` (level 60): `expect.notes` holds the areas left out (`TOOEARLY`, top players) to the reason they give. Move an area in or out of `TOOEARLY` and
  that list moves with it. The five other test builds are past level 65 and must find something there.
- Not tested: a real character of someone levelling or playing solo self-found, a boss or minion build, Check the weights on a no trade plan, the live
  dashboard's Analyse with `--trade none`.
- Fault seen, older than this: every rare in a plan is given at least 1 div, so with a budget of 2 the caps added up to 7.
- Not done: bosses are still a Pinnacle boss of the character's level (the finding says so), not act bosses. Quest rewards and what an act's vendor sells are
  not known. Runes and jewels have no Getting it line. The Ask box and the crafting page know nothing of levelling, and crafting is still for profit.

## Damage or defence is the player's setting (28 Dec 2026)
What 1% of defence counts for against 1% of boss DPS (`WE`) was the one weight of ours that moved plans. It is now the player's, for each character: Settings
for a character > Damage or defence, Glass cannon, Balanced or Tank (`#set-safety`, saved as `chars[<id>].safety`: `glass` or `tank`, nothing for Balanced).
- `knobs.SAFE`: glass 0.5, even 1, tank 2, times the focus's `we` (`knobs.focus(name, safety)`). Half and double are the two the whole runs of `weights.md` had
  measured. Balanced is what every plan used before: every known answer holds.
- The request carries `safety` (`local/local.js`; `live_run.py --safety`, read from the settings as the focus is: `SKILL.md`). `autoplan.py` reads it, writes it
  into `plan.json` and `sway.json`; `assemble.py` keeps it as `analysis.safety`; `reweigh.py` (Check the weights) halves and doubles from the player's figure.
- The finding about the weights names the setting (`sway.finding(S, safety)`). A plan with no `safety` reads as before.
- The page: an analysis made for another setting is out of date (`staleText` in `live.js`, `safety_built` in `refreshInfo`), and a refresh is then a full run
  (`compareBuilds`). An analysis from before this counts as Balanced.
- On the sample Spark build (the verify skill's, 16 steps): Tank keeps 12, drops 4 and adds 3 (an Energy Shield passive, The Taming, gloves with Energy Shield),
  the same steps `weights.md` has for defence doubled. Glass cannon changes no step.
- Not tested: a whole analysis from the start as Tank (the choosing was, on a Balanced run's measurements: what `ahead.py` measures does not depend on it), the
  live dashboard's Analyse with `--safety`, a smart refresh after the change, Check the weights on a Tank plan.
- Not done: Glass cannon moves little, since the plans were damage plans already: a stronger stop (a quarter) is untried. The setting is not on the character's
  header, only in its settings. The three plans (`plans.py`) keep their own weights and floors. The basic check and Try changes do not read it. The close call
  sentence in a row still says "by our own weights".

## How far the plan leans on our own weights (28 Dec 2026)
`analysis/scripts/knobs.py` now holds every weight that is our choice (`FOCUS`: what defence, movement speed and clear count against DPS; `W`, `REC`, `LEECH` of
the defence figure; `BAR`, the 90% of a boss fight a condition has to be held). `defence.py`, `autoplan.py` and `ahead.py` read them there. Same figures as
before: every known answer holds.
- **Every analysis says it** (`sway.py`, called at the end of `autoplan.py`, under a second, nothing measured): each weight at half and double, the defence
  figure as EHP alone and as weakest hit first. It runs `autoplan.py`'s own picking again, the lines between `# <pick>` and `# </pick>`, on a copy with
  measuring switched off, and holds each step to the score it must keep once stacked. A step that would be none gets "A close call, by our own weights" in its
  trade-off with the weight from which it moves; one finding for the plan; one more for a condition held 90 to 97% of the fight, or left out at 80 to 90%
  (`share` on the condition's row, written by `ahead.py`). `<run>/sway.json` keeps what each weight moved. No page file changed.
- **It is a floor.** The weights also decide what is measured in the first place (which uniques, which lines of a piece).
- **Whole runs** (`local/tools/sway_check.py <run folder> --kit <kit>`, the choosing again with `POE2_KNOBS` for each weight; results in
  `analysis/references/weights.md`): `test_spark` keeps 11 of 16 steps whatever the weight, `test_shock` 4 of 6. Defence doubled or judged on EHP alone is what
  moves them; movement speed, clear and recovery moved no step or one. The analysis had named 2 of the 5 steps that moved on the first (and 1 that did not) and
  both on the second. The bar at 97% on `test_shock`: 13.3 million boss DPS for 17.2, 5 of 6 steps stay.
- `POE2_KNOBS` (JSON in the environment) moves a weight for one run. Only the tool sets it; `test_units.py` fails if it is set.
- Not tested: the finding and the row sentence looked at on the page (they are plain findings and trade-offs, as before), a boss focus build, a build with a
  Banner near the bar, a smart refresh.
- Not done: the three plans (`plans.py`: their own weights and floors), `KILL_TOP`, `SPEED_TOP` and the other scales of the mapping score, `WD` x `WE` in the
  whole-item search, the bars of `waystone.py`, and the 80% and 97% tried for the bar, which are our own choice again. Shock under the bar gets no word when the
  conditions list has no row for it. Nothing here changes a weight: it only says what leans on them.

## What a condition near the bar is worth (28 Dec 2026)
The finding about the 90% bar now says the boss DPS that stands on the condition. No page file changed: it is a plain finding.
- `sway.other(row, conditions, whatif)`: what boss DPS is multiplied by with the condition counted the other way, from the what-ifs the analysis has anyway (the
  setting alone; with others, times `pairs`). Nothing is measured for it. A condition another one holds up goes with it: `ahead.py` (`lasting`) writes `rests`
  on the Exposure rows that only stay while the boss is Shocked.
- `sway.bars(cond, whatif=, now=)` words it. `autoplan.py` still writes the sentence without a figure (the what-ifs of the plan are measured after it);
  `assemble.py` replaces it once it has them, against `kpis.sustainable_dps`. No what-if for the setting: the old sentence stays.
- On `test_shock`: "held to 97% it would not, and boss DPS would be about 13.3 million, not 17.2 million (Fire, Cold and Lightning Exposure, which it keeps from
  running out, go with it)". The whole run with the bar at 97% had read the same 13.3.
- Not tested: a condition left out at 80 to 90% end to end (unit case only: no test build has one), a Banner near the bar, the finding looked at on the page, a
  smart refresh that keeps old what-ifs.
- Not done: EHP is not said (a condition that moves defence). Only the finding has the figure, not the condition's own row. A character shows it after its next
  analysis. Shock under the bar with no row in the conditions list still gets no word.

## Defence is more than EHP (28 Dec 2026)
`analysis/scripts/defence.py`. Every measurement of `stack_plan.py` now carries `hits` (the biggest hit of each of the five types, on the boss setup), `stun`,
`ail`, `leech` and `esregen` (`bench_worker.py`: `answer`, `more`, one call of a few milliseconds), and every row `def_pct` beside `ehp_pct`.
- The figure: EHP 50%, the weakest of the physical, fire, cold and lightning hits 30%, the chaos hit 10%, stun and ailment thresholds 10%, multiplied together,
  times recovery (each 1% of life and energy shield back a second is 2%; regeneration, and leech at half; below zero for a build that pays life). `W`, `REC`,
  `LEECH` at the top of `defence.py` are our own choice, with known answers in `test_units.py`. A measurement with nothing but EHP gives EHP's own percentage,
  so old answers still read.
- It steers: `score` and `DEFP` in `autoplan.py` (the order, what is good enough, the "not worth dying for" check, which now holds for EHP and for the figure),
  and the Damage, Balanced and Survival plans (`plans.py`, their floors included).
- It says: `defence.moved` adds to a row's trade-off what went another way than EHP (a new weakest type, the chaos hit, thresholds, recovery, a weakest hit that
  stays put while EHP rises); the summary names the type you die to first; one finding for the whole plan. Rows, headline and plans still show EHP. No page file
  changed.
- Not done, still EHP alone: what is tried in the first place (`gear()` line weights and `nodes_ehp` come from poe2brain's gear score and node search), runes
  (`worth`), `auto_ehp`, the other weapon sets, Try changes and the live figures (`live.py`, `whatif.py`: `phys` only). Energy shield recharge and recoup are in
  nothing; a row says when recharge moves. The thresholds are read with every condition on, not on the boss setup. Block, evasion and deflection count only
  through EHP.
- Not tested: a build with leech, an energy shield or Chaos Inoculation build end to end, the fallback when a build cannot be measured in the open engine
  (`measure_now`: no thresholds or leech), a smart refresh.

## Uptime and rotation: what is there and what is not (27 Dec 2026)
`analysis/scripts/rotation.py` writes `detail.rotation`; the Skills tab draws it as How to play it (`dashboard/live.js`, `rotation`).
- A percentage only where the figures give one: lasts over ready-every, Shock, always on, and a banner whose Glory the main attack fills (a boss is 20 Power, a
  banner gets half, hitting half of the time). A parry, Rage, charges a skill spends or a mark makes, Glory from Freezes or Stuns, and Fully Broken Armour say
  what they depend on. Rage has a rate a second.
- **A Banner held on a boss** (`banner.py`, with these sums): from 90% of the fight `ahead.py` (`planted`) turns `bannerPlanted` on after Shock, `autoplan.py`
  keeps it in the boss numbers, `live.py` leaves it on, and the page's `bossSet` (`src/whatif.js`) follows. The attack rate is asked without the Banner's own
  bonus. One an earlier analysis counted is taken off again when the build stops holding it; one the player switched off stays off. The game holds one placed
  Banner (more with the Tactician's Whoever Pays Best or a line for it) while Path of Building plants them all: a build with more than it can place is not
  counted, and no second one is suggested. Not tested: a Tactician. Not done: an upgrade that slows the attacks is not checked against it.
- Notes: more curses than Path of Building's `EnemyCurseLimit`.
- A character shows the panel after its next analysis. Nothing was written into saved characters.

## Stealth and Ambushing (2 Jan 2027)
- **Why:** from `fcd1c180` Path of Building reads "with Ambushing Skills", but only while its switch Are you in Stealth is on. With it off those passives measure 0%, and as they were no longer unread, nothing kept them from being the first to pay for something else.
- **Stealth is shown both ways** (`conditionInStealth` in `conditions.py`, state sometimes): a skill, support or item that puts you in Stealth, or makes an attack count as one from Stealth. Not one that only speaks of entering, breaking or being in it. It is never counted on a boss by itself, as only the attacks from Stealth are Ambushes; how many of them are is not worked out.
- **In such a build** an Ambush passive counts as an unread one does when points are looked for (`AMBUSH` beside `hidden_worth` in `autoplan.py`), and the row says that its figure leaves it out. With the switch on, or no way into Stealth, Path of Building's figure stands.
- A whole run on Linux, a made-up level 90 Assassin with Shadow Assault and Shroud: the switch is worth +19% boss DPS, From the Shadows (80% of top players, 0% here) says why, and the plan is the same as without this.
- Not done: Ambush lines on gear and gems (measured at 0% with the switch off, as before), what one Ambush in a fight is worth, Movement Speed and Mana while in Stealth.

## Rage and charges that are not kept up (2 Jan 2027)
`conditions.py` decides, `ragekept.py` and `ahead.py` (`spends`) settle Rage that is spent; tried in `test_units.py` (`conds`). What is not held is shown both ways, and what the player set stays.
- **Rage from melee hits** counts for a melee main skill only, and Rage from any hit for an attack, by Path of Building's own kinds of skill (`types`). A skill it has no kind for stays as it was.
- **Rage that is spent** (`rage` in `rotation.py`): what the hits make a second against what the main skill spends (Rageforged, Furious Slam, Molten Crash, Furious Wellspring). The game lets one hit every half second give Rage (`RAGE_HITS`), so a skill used
  twice a second with Rageforged II (7 a use) and Rage III (5 a hit) runs dry. Eviscerate does not: it pays once for about 30 Strikes (12 made, 3 spent on `test_rage`). Hateforge, Blood Rage, Lunar Blessing, Prototype Seventeen and a skill channelled on Rage empty it, so it is never counted with them.
- **Charges the main skill spends** count when something makes one for every use. Not: a chance, unless the chances add up to 100% (`SURE`, our own figure: Path of Building counts every use with all its charges, and 25% on hit is one in four uses); nor what a boss allows only
  now and then (`SHAKY`: a Stun, a Freeze, Electrocute or Pin as for Combat Frenzy, a Block, a corpse, a hit on you, Low Life, a flask or charm).
- **No source at all** (`makes`, `charges`): a chance for an additional charge, "if you would gain", charges for allies, lines that count or use up charges, "cannot generate" (Ferocity). All of these had counted. Resonance: the kind it is turned from has to be made. A rune that gives your charges away, or "Cannot gain", leaves none.
- **A character analysed before:** what an earlier analysis had switched on came back with the settings as if the player had set it, so no correction ever reached it. It is taken out again now (`removed`), and Shock, Exposure and a Banner are measured afresh.
- **Choosing the main skill** (`--pick`) still counts charges that hang on luck: the skill is chosen for what it does when used, and the boss number then says what it does without.
- **How far off it was.** Boss DPS of `c443a3a` against now, in Path of Building, on 42 public builds (poe2brain's test data) and our own test builds, 153 skills with three supports or more. 32 of those skills had Rage or charges counted; on 10 of them, on 6 public builds, that was wrong. Two of the 10 are Barrage, which has no damage of its own to read, one is a second copy of Spear Throw, and a Comet was not measured:

| Build | Counted wrongly | Was | Is | Too high by |
|---|---|---|---|---|
| Totem Tactician with Hateforge | Rage | 215 | 165 | 30% |
| Spear Throw with Combat Frenzy, two builds | Frenzy | 150,947 and 13,553 | 47,947 and 12,467 | 215% and 9% |
| Rend and Whirling Assault with Devour | Power | 1,207 and 6,111 | 998 and 5,365 | 21% and 14% |
| Spark with a Rage passive | Rage | 106,686 | 106,686 | 0% |
| Made up: a bow, and a spear, with Rage gloves | Rage | 73,380 and 418,643 | 46,942 and 321,760 | 56% and 30% |
| Made up: Falling Thunder, 8% on a Critical Hit or 25% on hit | Power | 79,471 | 46,299 | 72% |
| Made up: Quarterstaff Strike with Rage I and Rageforged II | Rage | 97,143 | 54,399 | 79% |
| Made up: Rend with Hateforge's line and Devour | both | 1,207 | 605 | 100% |
| Eviscerate (`test_rage`), Lightning Spear, Flicker Strike, Falling Thunder with Ailith's Chimes | nothing | | the same | 0% |

- **The other way round:** a skill that now gets none still has some of it, so its number is a little low: Rageforged on a build that makes a third of what it spends works on a third of the uses.
- Not tested: the game itself (nobody has published how long Rage or charges last on a boss).
- Not done: how many charges a use gets (a low Engage gives one, not three: Path of Building counts them all); charges from other skills' chances; Rage from Eternal Rage alone, which is not counted at all, so a spear or crossbow build on it reads low;
  Rage that is partly up. A parry, Shock for Siphoning Strike and Combo are taken as something the player can set up.

## Skills in Path of Building's order (2 Jan 2027)
- Path of Building merges, or takes out and puts back at the end, a skill group that the gear gives as well (Spear Throw on a spear, Crushing Fear on gloves), and numbers the rest anew. Everything that reads the build file by that number (`conditions.py`, `rotation.py`, `ragekept.py`,
  `banner.py`, `main_skill.py` when it ranks) looked at another skill, while the damage was of the right one. On 4 of 42 public builds: three with a spear in both weapon sets, one with a Talisman.
- `order.py` runs first in `ahead.py` and writes the code in Path of Building's order (two loads at most). Each group of the player's carries a mark through Path of Building, so two Spear Throws stay two groups. The player's text is kept, with the weapon set and the merged supports
  Path of Building gave it. The new file only counts when Path of Building reads the very same groups from it; else the code stays as it was and `order.left` in `ahead.json` says why (on none of the 42).
- `changes.py` gets the code as it was, and the result keeps the code as pasted (`code_raw`). The search by name further on in `ahead.py` stays, for a build `order.py` leaves alone.
- What it changed on the 4: the Rage or charges counted differ on three of them, for one skill or several (Oil Barrage was judged by Pounce and got 30 Rage it does not keep up; Whirling Slash did not get the Rage it does keep up).
- A granted group with a single gem that moves among its like at the end of the list is left alone: nothing is measured on it.
- Not tested: a smart refresh of such a build end to end, a build with three weapon sets that moves.

## Exposure that does not run out (27 Dec 2026)
Aspect of the Sisters: `conditions.py` marks the Exposure rows `lasting`; `ahead.py` (`lasting`) turns them on once `shocked.py` says the hits hold Shock on a
boss 90% of the time or more, and `autoplan.py` keeps them in the boss numbers.
- For a build that holds Shock but lacks the passive, `POE2_LASTING` makes `stack_plan.py` measure a change that takes it with Exposure up.
- Only Shock is measured: Chill and Ignite would hold it too, but nothing says how long a build keeps those on a boss. A build that only holds Shock once it has
  the passive gets no Exposure in the row that offers it (the row reads low).
- Path of Building's option is a plain 30% Exposure, raised by the build's Exposure Effect.
- Not tested: a build whose Shock comes and goes end to end, another source of Exposure than Exposing Cry, a refresh after dropping the passive.

## Mapping score (27 Dec 2026)
`analysis/scripts/mapping.py` works out `detail.mapping` inside `assemble.py`, from what the run already measured (no extra Path of Building run). The Overview
draws it (`dashboard/live.js`, `mapPanel`), in a closed section.
- Four parts, 0 to 100 each, weighed 35 / 25 / 20 / 20: killing (boss damage with the boss taken away and what needs kills switched on, against a normal
  monster's life at area level 79), reach (radius, projectiles, chains: always an estimate), speed (movement speed; killing and speed have longer scales since
  28 Dec 2026, next section) and safety (the biggest hit of the weakest type against a normal monster's base hit). The scales are our own choice, written at the
  top of `mapping.py`: change them there, and the known answers in `test_units.py` with them.
- `clears.py` (asked by `rotation.py`, which has Path of Building open) adds: explosions on a kill and Heralds (chance x share of life x 6 enemies nearby,
  counted only when the build sets them off, else named with what they need), a second skill with two or more supports that clears better than the main one
  (scored in its place, `with`), and for minions their own attack's size times how many there are.
- Not in the score, and the panel says so: Heralds whose damage Path of Building does not give (Ash, Plague), Mana that runs out. Not looked at at all: flask
  and life recovery, magic and rare monsters' real life, the player's bonuses to a minion's area.
- `measured.base.pack` now has the skill's `radius` in metres when Path of Building knows it. A base measured before this change and still in `memo.db` (kept 3
  days) has none: the size is then guessed from the area bonus and the row says so.
- A character shows the score after its next analysis. Nothing was written into saved characters. The plan's own weights for movement speed and clear (`WM`,
  `WC` in `autoplan.py`) are unchanged: the score describes the build, it does not rank upgrades.
- Not tested: a real build with an explosion.

## The mapping score does not top out (28 Dec 2026)
`analysis/scripts/mapping.py`, `detail.mapping.v` 2. Two parts were full too early.
- **Killing:** the same log scale, 0 at five seconds a normal monster, but 100 at `KILL_TOP` 4,000 monsters' worth of life a second (about 100 million at area
  level 79; it was 100, about 2.5 million). The top is our own choice. What it rests on is the game's: a rare has 8 times a normal monster's life and a unique
  29 (`RARE`, `BOSS`: `monster_life_+%_final_from_rarity` in RePoE's `mods.json`), a waystone adds up to 30%. 2.5 million now scores 63, 25 million 86. The row
  says the uses a monster and a rare take.
- **Speed:** the share of the time between packs saved, 1 - 1 / (1 + movement speed), full at `SPEED_TOP` 75% (the most Queen of the Forest allows). Boots' 35%
  is 60 of the 100. A travel skill among the enabled gems (`TRAVEL`: the game's Travel type in RePoE's `skills.json`, less Disengage and Gathering Storm, typed
  in by hand: read again after a patch) counts once as `TRAVEL_EQ` 10%, our own choice, and makes the part an estimate.
- Every score reads lower than before for the same build (the sample build 35 to 30). A character keeps its `v` 1 score until its next analysis; the panel says
  so under it (`dashboard/live.js`, `mapPanel`). The words (Fast from 80) did not move.
- Not tested: a real strong build end to end (the strong one on screen was made up), a build whose main skill is the travel skill.
- Not done: sprinting and its bonuses, what using skills costs in movement, a mount. The travel list does not know cooldowns or distance. Boss life has no
  per-boss multiplier, and no tablet or Delirium figure is in the scale. Reach and safety still stop at 8 enemies and 40 hits. The plan's own `WM` and `WC` are
  unchanged: the score still does not rank upgrades.

## Waystones to skip (27 Dec 2026)
`analysis/scripts/waystone.py` works out `detail.waystones` inside `assemble.py`, from what the run already has (no extra Path of Building run). The Overview
draws it under the mapping score (`dashboard/live.js`, `wayPanel`).
- Dangerous for a build, by its own figures (the bars are our own choice, at the top of `waystone.py`, with known answers in `test_units.py`): an extra element
  where that resistance is under its cap or its biggest hit is small, extra Chaos, penetration and lower maximum resistances, Elemental Weakness with little
  over the cap, more damage, crits and speed on a small biggest hit, less recovery on Energy Shield, leech or recoup, fewer flask charges when Mana needs the
  flask. A build with none gets no search.
- Slower, not dangerous, listed apart and unticked: curses do less (the build curses), crits do less (40% crit or more), slower cooldowns (a skill of the
  rotation has one). The player ticks rows on and off; ticks last until the page closes, not saved.
- The search is one run of whole words from each modifier's wording, joined with `|` in quotes, held to 250 characters (guides of 2026 say 250; early access had
  50, and twelve modifiers come to about 120). `WAY` in `waystone.py` must stay word for word the list in `dashboard/strats_maps.js` (a unit check compares
  them). Settled: no search for good modifiers; Strats has those.
- A character shows the panel after its next analysis. Nothing was written into saved characters.
- Not tested: the search pasted into the real game (the pieces are only checked against our own list of modifiers, so a Waystone line we do not list could light
  up too), the 250 limit in the game, a leech or recoup build end to end (only gear lines are read, not passives).

## A caster with many jewels in the tree (27 Dec 2026)
A line on a jewel in the tree takes poe2brain one to two seconds, because the whole tree is worked out again. With twelve of them its gear score ran past
poe2brain's limit of two minutes and gave nothing. Two things rested on it, both without a word:
- The check of the build (`prep_build.py`, up to four times a run) lost two minutes each time, and Path of Building was restarted, so it compared two fresh
  loads. Now `gear_lines.py --touch` swaps each worn item once and three jewels: seconds. On 22 builds, 5 of them with drift, it reads the same drift as the
  gear score did, to two decimals. `prep.json` says `drift_tested: false` when the swaps fail.
- `autoplan.py` takes its swaps of single mods from the gear score, so such a build got none. `run_modules.py` now asks `gear_lines.py`: worn gear first, then
  the jewels for 40 seconds (`not_scored` names the ones left out; only the digest shows jewels).
- `quickpob.py` (`TREE`): keystones are listed once instead of looked for among 5,000 passives at each question, and a line like "Notable Passive Skills in
  Radius also grant" is read once. A load takes a quarter less. `POB_TREE_SLOW=1` leaves it out, to compare.
- Timed on a top caster with twelve jewels, 2 cores: 24:33 before, 14:14 now (the check 8 minutes to 40 seconds, what-ifs 2:47 to 1:20).
- Left: the small questions (`gaps`, 3 minutes) are now the slowest part. `eval-item --rank-uniques` fails on a jewel socket in gloves, so no unique is offered
  there. Of the sample builds in poe2brain's own tests, several top casters read 28 to 32% drift and are refused with "bisect its items": which item does it is
  not known (they are exports of an older patch).

## What-ifs in fewer runs (27 Dec 2026)
Same questions and the same `whatif.json`, with fewer Path of Building runs (`whatif.py`, `par_run.py`, `quick/sitecustomize.py`).
- An upgrade under a setting was three runs, two of them for a breakdown nobody reads: `POE2_WHOLE_ONLY` (set by `par_run.py`) leaves them out.
- Settings not in `USUAL` go eight at a time; a group that lands exactly on the base has nothing in it, any other is halved.
- Pairs unlikely to interact are cleared in groups against the product of their parts (`bundles`). Two that cancel out inside a group would be missed: over five
  builds 22 of 1380 pairs were, none over 0.4%, most of them rounding.
- `par_run.py` answers an unmeasured question with exit code 75, so a pass does not ask what depends on it.

## Trigger gems, bows and energy shield casters (27 Dec 2026)
Two builds read from poe.ninja went through the whole analysis. They are other players' characters and are not in the repository.
- A skill cast by Spellslinger, Cast on Critical or another trigger gem is a main skill candidate, measured with that skill selected in its group (`main_skill.py`, `prep_build.py --main-active`,
  `gaps.main_gem`). `test_trigger.json` is an invented one, whose Comet is cast by a wand's Spellslinger; `expect.skill` says which skill must be the main one.
- `ahead.py` stops in the first minute when the main skill reads no damage, and finds the chosen skill again by name when Path of Building numbers the groups differently.
- Spirit: buffs are kept by group, so a gem an item also grants is not kept twice; a code with more buffs than Spirit gets a finding that says so, and no buff is added. Path of Building's own
  Spirit figure can read far too low with two weapon sets, so the sum comes from the Spirit module.
- Out of the plan, kept as options with the reason: a swap for a unique with a line Path of Building cannot score or that 25% or more of top players wear; dropping a support it sees nothing from
  that half of top players use; a pick that depends on distance.
- A dropped support's trade-off quotes what the gem does. "Do you use" is cleaned from condition names.
- Runes are told from their lines, also when the text runs over two lines, and read in items with "increased effect of Socketed Augment Items". There, a rune that works on the whole character is weighed at its plain
  value before it is tried (a little low); once written into the item it is measured at its real one.
- A code rebuilt by hand must keep `{tags:...}` on item lines (affinities count them), `source` on skill groups, and no empty `slot`.
- A bow build's code taken whole from poe.ninja (30 Dec 2026, a Deadeye with Ice Shot) reads the same DPS and EHP here as the code says of itself, to the last digit, also with its exported figures taken out first. So the
  6% that a code rebuilt by hand once read too low is not a fault of the engine or of `prep_build.py`; that first build was not kept, so its own cause was not found.
- Compare with the figures **in the code** (`PlayerStat`), not with poe.ninja's page: the page works its own out and they differ (the same Deadeye: 1.5 million and 24 thousand EHP on the page, 1.21 million and 37 thousand in the code).

## Top players' passives
Read on demand, one build per analysis, 15 codes (`analysis/references/top-trees.md`, kept with `analysis/scripts/top_counts.py`). In `local/data/top_builds.json`: Master at Arms Eviscerate, Deadeye
Ice Shot (12 trees) and Titan Sunder (15). It shares poe.ninja's limit with the read of good mods: `docs/data.md`.
