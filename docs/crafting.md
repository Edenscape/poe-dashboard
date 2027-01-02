# The crafting advisor

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## One page for everyone, in the refined look (29 Dec 2026)
Drawn in the design "PoE2 dashboard glass mockup". The fixed layout is `MARKUP` in `dashboard/craft_data.js`; styles are the Crafting part at the end of `dashboard/look.css`.
- **Open:** the item and Mods you want on the frosted column (from 981 wide; the colours are the last character's, `--frost`), then the answer, Do this, and the next step. Before
  there is an item, what to try stands at the right (`#start`).
- **Closed, under More** (`.cr-f`): Other ways to make it (every route but the first, with Sort by), Reroll options, Ways to profit, Before you sell, Prices and settings, and the
  tools. The few words beside each name say what is inside. Open everything is the same button as on a character's pages (`allWire` in `src/overview.js`), key `craft`.
- **A closed section that is the answer opens by itself and moves up** (`autoOpen` in `src/craft_app.js`): a reroll when it pays or the item is full and no plan beats it, Before you
  sell when something in it is worth doing. In between it stays as the player left it.
- **Under Vendor it or Sell it the plan is closed** (If you try it anyway, `.try`), unless the mods were picked by hand.
- **One filled button:** Use this item while following. A plan has none (1 Jan 2027): its next step is in the game, and it follows itself. Record by hand is for a step without a copy, Follow this one picks another route.
  Plan crafts is filled only when there is no plan on show.
- **Changed:** while a plan is followed the whole plan part is hidden, not only its first card. The line on how an orb did is there only once something is recorded. The date of the
  prices is beside Currency prices, and at the top only when they are old (`#old`).
- `#triage` is `display: contents`, so it has no box of its own: a script that asks whether it is visible has to look at what is in it.
- Not tested: a Sold yet? row or Paste a target on a phone in the new look, the page with Text size on.
- **High-end, Bases, Sort and Loot filter** (1 Jan 2027) are tabs under Craft (`pageMark`), each a list with what is picked beside it from 1101 wide (`.ls`, `.ls-s`; `craftLists`). `src/high.js` draws the first, `craft_app.js` the others (`shopClick`).

## One call, on the page and in the box over the game (28 Dec 2026)
The box once called junk from a quick look (`judgeDrop`) before the full plan ran, and 17 of 104 items it had called Vendor became a craft or a gamble.
- `callNow` in `src/craft_app.js` is the one decision; `renderTriage` (the page) and `gameAnswer` (the box) only word it. Change the call there.
- The box says "Working it out" until the plan is done (median 1.9 s, slowest 7 s here). Only `lowRolls` is said at once (`sure`).
- Following a plan: the page's headline says the same as the box (Keep going, Stop, Done).
- Coming back to the window planned the item again every time (a `replan` that hid the intended one): now only after a price came in.
- `test_advice.py` fails when the page and the box differ, when the box takes a call back, or when Vendor stands over "Do this".
- A rare never turns white or magic (`sameItem`): a white one of the same base and level was taken for the next step and replaced the craft (1 Jan 2027).
- A step's cost is in the same currency in the box as on the page (`moneyLike` in `nextMove`; it read 2.9 ex for 0.2 c).
- Not done: after a Greater Essence of Opulence on a ring, a plain copy (Ctrl+C) reads its rarity as the prefix instead of the suffix, and the followed plan then tries for it again (1 to 3% to hit). Ctrl+Alt+C names the mod.
- Left: Sort drops still uses the quick look for items pasted there, and says so; opening one can change its call. An item copied while the one before is still
  being worked out takes its place, so the first gets no box.

## What the box says (1 Jan 2027)
Few words, more facts (the owner's wish). From top to bottom, each a field of its own on the answer (`gameAnswer`) and on `toast` in `app/clip.go`, so the drawing decides the lines:
- **The item at a glance** (`boxFacts`, worded by `craftGlance` in `src/record.js`): `pills` (Tier 1 base, Tier 2 base or Low base, and Less in demand, drawn as the page's own pills in `basePills`; kinds without tiers, such as jewellery, have none), `best` (a better base, beside a low one), `facts` (item level, a weapon's DPS and how close to the
  best of its type, free prefixes and suffixes of a rare) and `good` (the mods buyers want, with their tier, best first, four at most). `pills`, `best` and `facts` are there at once, while it is being worked out (`glance`).
- **The step**, then `odds` ("65% to hit, 0.4 c" with a dot between; Guaranteed for an essence), then `text` (only what the step's name does not say: `craftShort` takes the rest out), then `goal` (never "one more good mod", the owner's wish: `craftBest` names the best mod the step can land, at the best tier the item level allows, with "or similar" when others count, as the odds are for all of them; then the odds of
  getting there, left out when the step's own are the same or, for any good mod, within three points, as the two come from separate simulations; and when to stop). A craft that the app steers has no stop line: the box says Stop itself on the next copy.
- The page keeps its own, fuller words. Sort keeps the step, odds and text as its reason.
- Not tested: the taller box in the real window over the game.

## Better than yours? A line in the box over the game (30 Dec 2026)
Windows app only. Under craft or vendor, which stays for profit only, one line when a copied drop is worth a look for the player's own character. `yoursOf`, `yoursSay`, `yoursChar` in `local/app.js`.
- **Whose gear:** the character that is open, else the one opened last, else the first; analysed ones only, never the sample. The tick beside Watch items I copy names it and switches the line off. With none analysed the page says
  what is missing and the box says nothing. If another one or none is open, that character is opened behind the page, as figures are only worked out for the open one. With a character on the screen that has no analysis, there is no line.
- **Nothing waits.** The box comes as before; the line joins it with a second post (`late`), which never brings back a box that has gone (`box.up` in `app/clip_windows.go`). Posts go out in order.
- **Estimate, then measured.** The page's sum (`aqHold` in `live.js`, shared with Check an item) comes at once and says Estimate. Path of Building then measures the whole item (`itemMeasured`) and its figure takes the place, also
  when it says yours is better after all. It is only started when the estimate is a gain or close to one, so junk costs nothing.
- **Worth a look** (`YOURS`, our own choice): 2 points or more, 1% boss DPS being 1, 1% EHP 0.6 (half or double by Damage or defence) and 1% movement speed 0.3, as in the plan. With a catch it takes 10: a resistance, attribute or Spirit that
  falls short, a level or attribute you do not have, or (estimate only) a line you would lose that nothing counts. Losing over a quarter of what you gain, or any movement speed, is called a trade-off.
- **No line** for a step of a craft that is being followed (`mid`), an unidentified item, jewels, flasks and charms, or another kind of weapon than yours.
- As in Check an item, your runes and anoint are counted on the drop, and it is held against what you wore at the last analysis plus what you ticked off since.
- `local/tools/known/test_yours.py` copies items and reads the box back. Measured for real on the sample build too: the estimate can be far off (+4% for a ring that measured +14%, in the other ring slot).
- Not tested: the box redrawn while it is up in the real window, a measurement while the game runs.
- Not done: the Sort drops list does not keep the line. A drop the estimate puts well below yours is not measured, so one it misreads is missed.

## The track record of the odds (29 Dec 2026)
- Every step recorded (`hitAdd`) keeps the odds, hit or miss, the time, the kind of orb (`k`) and the version of the odds (`r`, `RULES` in `craft_engine.js`, written by `build.py`). Older ones have
  neither and are counted as "from before the kind was kept".
- **Under Why this**, for the plan and Step by step: how that kind of orb did, once any is recorded (`craftRecLine` in `src/record.js`). Under How this was judged: all of them, by kind, and the weak spot (`craftRecord`).
- Too few to judge: under 20 steps, or fewer than 3 hits or 3 misses expected. All together are off from 2 standard deviations, one kind from 2.6, as one of eight is always the unluckiest;
  from 1.5 it says lucky or unlucky so far. Our own choice.
- Not done: a new version of the odds does not start the count again, it only says how many are older. Essences are not counted: they always land.

## No budget: how a good item is judged (29 Dec 2026)
The owner's rule.
- **No budget box and no "over budget".** A simulated craft still has to end: at `FAR_DIV` (150 div) it counts as not finished. "Chance inside budget" is gone
  from both menus.
- **The call on a good item** (two good mods, or one on a magic item, and a base that is not weak): `byOdds` puts the best chance first, and of plans within 5
  points the cheapest (within 10 when it costs less than half: our reading, 29 Dec 2026). Craft from 20% when it fills a free slot, from 60% when it rolls over
  what is there.
- **Money speaks only when it is no close call** (`sane`): a plan that loses even at twice the estimated sale price does not lead; nor does one that rolls over
  mods already there and does not earn its cost back. This is our reading of "do not steer": without it a full ring worth 12 chaos was told to spend 3.4 div.
  Nor does one that loses by the estimate while another earns for less than half of its cost (1 Jan 2027, our reading too: a belt was sent from 76% for 6 c to 95% for 3 div).
  Nor does one that costs a divine or more over another with fair odds, unless it still earns more with every price half as high (`thrifty` in `craft_data.js`, the owner's choice, 3 Jan 2027): of 198 made-up rares five were sent from 34 to 78% for a few Exalted to 50 to 98% for 2.5 to 5 div, and the extra odds were worth less than that. The single rerolls
  are ordered by the same measure, their worth at half the price less the cost. The dear ones stay in the list. Not where a plan is followed already, a price is typed in, or it is for yourself.
- **Every plan found is judged** (1 Jan 2027). The list was cut to its 16 best earners before `byOdds` saw it. The likeliest plan, which all others are held against, is often a dear one near place 16, so chance decided whether it was there:
  a ring with top life and one resistance read 85% or 91% by the random tries. Fire, Cold and Lightning are the same in the data (the plans with orbs alone within 0.3 points at 80,000 tries). All plans judged, 36 runs with other random tries all read
  90 to 92% for the three. More tries alone did not help. The odds went up a little with it on good rings and boots, for a chaos or two more. More routes are listed under Other ways to make it.
- **The plan of the last item stays only with that item** (`onWay`, 1 Jan 2027): one being followed, or the same mods copied again. A white or magic item has no name to tell it by, so its plan led on the next drop of that base, which could turn
  a Cheap gamble into Vendor.
- Not done: two plans that are nearly as good can still trade places when the nightly prices move, and a magic ring with life can read 91% with one resistance and 100% (for 4 c more) with another: the first step is the same.
  The page says when a craft costs about what it adds.
- A weak start is judged as before, by estimate, and is never more than a gamble. Single rerolls are still ordered by worth; the plan wins over one when its
  odds are as good.
- More plans now start with a bone (Desecrate), as its odds are better.
- **The same judge while a craft is followed** (`estJudge`, asked by the headline and by `trkCall`, 1 Jan 2027). The first step went by mods, base and odds, the later ones by the estimated profit alone, so a Greater Essence that did
  just what was said could end in Stop and vendor it. When the way it began no longer passes and another plan leads, that one is followed (`trkRoute`). `drops.js` has two items with the mod the step puts on (`then`).
- Not done: an item pasted as a new one after such a step (a reload in between) is judged with no memory of it: a cheap gamble just over the line can then read Vendor, as the essence has already added its part (1 of 24 tried).
- Not tested: very dear goals (past 150 div), the time a plan takes on a slow PC.

## Void Flux: elemental resistance into chaos resistance (29 Dec 2026)
Chaos resistance is rare to roll, elemental resistance is not, and a bone offers Fire, Cold or Lightning **and Chaos** often (each from its own lich).
The best four routes with it are played out beside the others, never in their place: a dozen near copies once pushed a better plan for another mod off the list.
- **The orb** (`FLUX`, `fluxMap`, `fluxable` in `craft_engine.js`): since 1.0 one random fire, cold or lightning resistance, never a second of the same kind (patch notes and the game files). The
  tier it gives (`FLUX_TIER`) is the wiki's, and poe2db's table Mod Equivalencies for 1.0 has the same: T1 and T2 stay, T3 and T4 go up one, T5 to T8 up two; an elemental and chaos one always becomes T1. Maximum resistance on shields
  keeps its tier. All Elemental Resistances and implicits are left alone. The mod stays desecrated or crafted.
- **Only when it is sure** (`fluxSure`): every mod it could take has to become the target, and none may be wanted as it is. `fluxOpen`: a mod it can turn is only sought while no other such resistance is on.
- **Blazing, Chilling and Crackling Flux** (`FLUXES`, 30 Dec 2026) do the same between fire, cold and lightning: `fluxMap(slug, op)`, one map for each orb. The tier stays (the same table), an elemental and chaos one keeps its
  chaos half, and it never makes a second of the element. They matter only where one element is wanted: on a drop, where all three are worth the same, no plan uses them.
- **One Flux to a plan** (`fluxGoal(slug, targets, state)`): Void while chaos resistance is missing, then one that fixes a mod on the item, then any, on goals of three mods or fewer. Four would plan much slower for little.
- **In the plans:** `fluxGoal` finds the target it can meet and the mods that become it. A reveal takes a wanted mod first, then one of those (`want.flux`). Set routes: `p.flux` is `now` or `last` (kept until the
  rest is on, so a miss does not pay for it), on its own, behind each bone and lich, and after an elemental essence (`fluxOpeners`: a Greater one gives T2, the chaos essence stops at T3).
  The adaptive plan has it as a move (state 3 of the target, `s.e` for a resistance in the way).
- **On the page:** `fluxGets` and `fluxTake` in `src/craft_app.js`. The odds of a mod it can turn stand beside the odds of a hit (`nx.flux`), not in them, so the track record still counts hits alone.
- **The reveal** now knows which bone and lich omen the hidden mod came from when Step by step is on (`S.reveal`, set in `trkCommit`): it read 23% where the lich makes it 75%. And the
  box over the game named the next orb while a mod was still hidden: the adaptive plan now says Reveal first.
- `local/tools/known/test_flux.js`: the rules, the tiers, never used when it could miss, played cost against the one it says, and the same goals with the orbs out of reach (34 div against 0.7 for top chaos on a ring, 12.7 against 4.3 for top fire).
- Not tested: the orb in the game. One thing rests on no source: whether item level matters (T1 chaos needs 81 to roll; taken not to matter here).
- **A fractured resistance is left alone** since patch 0.5.1 (the wiki, `RULE.fluxLock` 'skip'), so a Flux beside one takes the other for sure and is planned (31 Dec 2026).
- Not done: a gamble when it could take the wrong one. With chaos and one element both missing, an element that could be fixed now waits until the chaos is on. No tick to
  leave it out. A step with it can be pasted or copied, not recorded by hand. A goal of four mods with chaos among them plans about a third slower.

## Another bone after a dud, and the Mark of the Abyssal Lord (30 Dec 2026)
An item holds one desecrated mod, so a bad reveal has to go before the next bone. Omen of Light does it for about 20 div, an alloy with a Crystallisation omen for well under one.
- **Overwrite** (`overwriters`, `overwrite` in `craft_engine.js`): the cheapest alloy or Perfect Essence for each side its own mod can go on. That mod is only filler, never of a wanted kind. Set routes
  (`p.desec.redo`, on the three best routes with a bone) and the note on a reroll use it when the dud is the only mod that can go; the adaptive plan may take the chance when it pays, and the step then names the risk.
  It needs the essence slot free: the next bone, taking the filler off, frees it again.
- **The Mark** (`ABYSS`, `markIdx`, `MARK_FLOOR`): Essence of the Abyss takes a random mod and leaves the Mark on a side picked at random of those with room. The next bone always takes the Mark; the hidden mod comes on
  its side, at level 33 or more. An Ancient bone (40) costs far more than the essence and a Preserved one. Never put beside a desecrated mod: the item would be stuck.
- **How fast** (1 Jan 2027): through the page, 195 random items took 1.2 seconds in the middle and 4 at most. Remembering repeated draws was tried and gave nothing.
- **In the adaptive plan** (`solveGroups`): `s.mk` is the Mark, moves `over` and `mark`. Not for five mods or more, nor four with chaos resistance among them, as it makes three times the groups. The moves are packed in rows (`MC`, `TO`, `PR`) and starting over is worked out in one go (`Q`), so one to three mods plan about as fast as before; four take up to half as long again.
- **The odds of a reveal** in the adaptive plan now count the chance that all three offers are low rolls of what is wanted (up to 23% on a side with few kinds left): it assumed there was always something else to take.
- **On the page:** `overGets` in `src/craft_app.js`. Step by step remembers that a hidden mod came from a Mark (`S.reveal.mark`). A plain copy does not say which side a Mark is on: Ctrl+Alt+C does.
- `local/tools/known/test_bones.js`: the rules, that nothing wanted goes unsaid, played cost against the one it says, the same goals without the two.
- The lowest level a bone offers on a Mark is 40% of the item level (`markMin`; the wiki): 33 at item level 82, 30 at 75. It was 33 for every item until 31 Dec 2026.
- Not tested: either in the game. The 40% is players' testing, and one site says it can change with a patch. That the essence is refused beside a desecrated mod is the wiki's (an old bug report had it go through and ruin the item).
- Not done: a side or lich omen on a bone that takes a Mark (the wiki says that a lich omen works there). A second essence mod (Astrid's Creativity) does not make room for either.

## Astrid's Creativity: a second essence or alloy mod (30 Dec 2026)
An item holds one crafted mod. This rune (about 2 div) makes it two, so +3 to all Attack Skills and 25 to 33% extra fire damage fit on one sword.
- **The rules** (`ASTRID`, `canSocket`, `hasCrafted`, `state.xc` in `craft_engine.js`): on armour, off-hands and weapons, not on jewellery, quivers or jewels. An Artificer's Orb for the socket is counted in its price, always (1 ex).
  A character can wear one such item (the game files). It keeps its socket for good since 1.0: poe2db and two guides say so, the rune's own text still says it can be replaced. The page goes by the first.
- **In the plans:** a way to free the essence slot (`freeWays`, `rune`) when what is in it is wanted, or fractured. A set route puts it on once nothing else is left to roll. The adaptive plan has it as a move (`s.xc`, `s.c2` the
  second crafted mod, `tidy`), only when two wanted mods can come from an essence or alloy: it doubles the groups. An unwanted essence mod is still taken off instead.
- **On the page:** `runeMove`, `slotNote`. A copied item with the rune is read (`stateFromInfo`), and a copy with only the rune added counts as the step. A plain copy marks no essence mod: `tagUsed` marks the second beside the first.
- **Picked and copied as goals:** the extra damage of a Perfect Essence (fire, cold, lightning, physical) is now four mods to pick from, where it was left out as one with four texts. A pasted target keeps its essence-only mods
  (`goalOf`), and one that only counts as an ordinary mod (+3 to all Attack Skills) stands for that one, named after it.
- `local/tools/known/test_astrid.js`: the rules, no rune where none is needed, played cost against the one it says.
- Not tested: the rune in the game, how a copied item words it.
- Not done: the rune is never suggested for a good drop with no goal, nor for the Mark or an overwrite beside a wanted essence mod. Whether the item on the page has an empty socket is not looked at.
  Before you sell does not say that the rune is on it. The box to mark an essence mod by hand marks one.

## Liquid Emotions on jewels (30 Dec 2026)
On a rare jewel a Liquid Emotion does what a Perfect Essence does on gear: a random mod goes, a known one comes, and it takes the one crafted slot. A jewel has four slots and about eighty mods, so this is most of what is left to luck.
- **Which gives what** is `EMOTIONS` in `local/tools/game_data.py`, typed in from vaal.tools, poe2db and dadsofexile, which agree: no game file we read has it. All but a few are ordinary jewel mods, by the game's own id. `game_data.py` makes an
  operator of each (`cat: 'emotion'`, kind `perfect_essence_or_alloy`) and adds the mods that only an emotion gives. The Ancient ones do the same for Time-Lost jewels.
- **What differs from an essence** (`isEmotion` in `craft_engine.js`): no Omen of Crystallisation, whose text names alloys and essences only. Potent Liquid Ferocity gives one of two mods (`choices`): the adaptive plan takes both outcomes into account.
- **A jewel with one more prefix or suffix** (Potent Liquid Contempt) is read whole: `parseItem` gives its base the extra slot.
- **On the page** it is a Liquid Emotion and the emotion slot (`isJewel`, `sureBy`), not an essence. Leave out > Essences, alloys and Liquid Emotions covers them.
- **Pictures** of these, the Flux orbs and the rune: `art.py --currency` (its list of names takes what the engine adds by itself by hand).
- `local/tools/known/test_emotions.js`: what each does, one to a jewel, played cost against the one it says, and the same goals without them (attack speed as the third mod on an emerald: 18 div without, under 1 with).
- Not tested: one used in the game.
- **On a Diamond** an emotion gives one of the three mods it has for the other jewels (the wiki and one guide), taken as equally likely; Isolation has its own there. The same for the Ancient ones on a Time-Lost Diamond (31 Dec 2026).
- Not done: Potent Liquid Contempt is not planned with. That Ferocity makes the other mods' numbers bigger is not
  taken into account when such a jewel is read. The trade search leaves out a mod that only an emotion gives, as it does for essences. Jewels were hardly looked at before this: what they are worth is a rough estimate.

## Which essence a white or magic item starts with (31 Dec 2026)
`thenAny` in `src/craft_app.js` tries every essence that gives a good mod in a short run of its own, and gives the best earner the full one.
- **A lesser essence is out before the runs** when another gives a better tier of the same mod for the same money or less. Lesser ones are often the dearer: on 31 Dec 2026 all 19 kinds cost more as the plain essence than as the Greater one.
- **Why it could win:** each run holds the sale price to `CEIL` (3) times the cheapest way to make the item *in that run*, so a dearer essence raised its own ceiling. `drops.js` has a ring and an amulet that got this wrong.
- The note that an essence falls a tier or two short (`nearEssence`) only shows when no priced essence reaches the target.
- Not done: the same ceiling still leans to the dearer of two essences with different mods, such as Opulence against Ruin. One ceiling for all of them would lean the other way, to the cheapest mod, so it needs its own look.

## Perfect Orbs to open with, and which items are left out (31 Dec 2026)
A white or magic item could only be opened with ordinary or Greater orbs. A Perfect Transmutation, Augmentation and Regal cost 15, 81 and 22 ex against 0.4, 0.4 and 3, so each has a tier of its own.
- **`OPEN`** in `craft_engine.js` lists the openings, `p.to` is a place in it, `openOrb(kind, to)` the orb. The first two are tried on every route. `perfectOpenings(state)` gives those with a Perfect orb that differ on this item (white 7,
  magic with one mod 3, with two 1): tried on the three best routes that open with orbs. At most three go on, beside the others and never in their place.
- **The adaptive plan** judges them by what it still has to spend on what each leaves (`worth`), and is worked out again only when one comes out over 1% cheaper. What a base with a mod on it may cost (`partSteps`) uses them too.
- **What it changes in practice:** little on a drop with any good mod as the goal: an essence and Exalted Orbs land one 90 to 95% of the time for a few chaos, so that still leads. It shows with exact mods picked on an item worth keeping
  (boots with top speed worth 3 div: 37% for 18.0 div where it was 35% for 18.6). On a cheap white base the plan that leads still opens with Greater orbs. A goal on a magic item takes up to a quarter longer to plan.
- `local/tools/known/test_openings.js`: which openings an item has, played cost against the one it says, no goal dearer than with the three out of reach, none on a cheap white base.
- Not tested: one used in the game.
- Not done: Bases to buy and High-end items still open with ordinary or Greater orbs (their lists are for cheap bases). A quick look (which essence to open with) tries a Perfect Regal only.

**Every currency in the game files (1.0.1.2.2) and on poe.ninja was held against the engine on 30 Dec 2026.** Each essence, alloy and Liquid Emotion is planned for its own mod, and every bone, Forgemark, Bloodvial and priced crafting omen
comes up, but for these. Not done:
- Vaal Siphoner: it works on corrupted jewellery, takes a random mod after a number of kills and lifts the others by an amount nobody has published.
- Altered Collarbone: a bone for jewellery with a chance of one of 36 otherworldly mods (`GenesisTree...` with the tag `breach_desecration` in the game files). The chance is not published. Such a mod on a copied item is read as unknown.
- Omen of the Blessed (a Divine Orb on implicits only), Potent Liquid Contempt and its Ancient one.
- Serle's Triumph in the plans: it is a reroll option only (below).
- Left out on purpose: Mirror of Kalandra, Hinekora's Lock. The omens of Coronation, Alchemy, Greater Annulment, Corruption and Homogenising have no price and are in no plan.

## A fourth suffix, and what works on a jewel (31 Dec 2026)
From a read of the wiki's crafting pages.
- **Serle's Triumph** (`SERLE`, `moreSuffix` in `craft_engine.js`), a rune of about 1 div: one more suffix, on anything with a socket, and it never comes out. The item's base gets the slot (`base.serle`), so all that counts slots knows. A copied item
  that has the rune is read with the free suffix; before, the page called it full.
- **Where:** Reroll options, A fourth suffix (`serle`), once the suffixes are full: the rune, then an Exalted Orb or a bone, with an Artificer's Orb counted in its price. Not on a one-socket item that has Astrid's Creativity.
- **Raw Bloodstone** works on every rare jewel at any item level (the wiki and two guides), and the Cranium on Diamonds and Time-Lost jewels too (the game's text). poe2brain's list had item level 64 and the three basic jewels, so on a jewel from maps the Bloodstone never came up.
- `local/tools/known/test_wiki.js`.
- Not tested: either in the game. Whether the item on the page has an empty socket is not looked at.
- Not done: Serle's Triumph for picked goals of four suffixes, on a magic item, or before the crafting starts.

## A weapon turned into one element, and what a catalyst lifts (1 Jan 2027)
- **Runes of Aldur** (`ALDUR`, `elemTwin`, `turn` in `finish`, `craft_engine.js`; the row in `renderFinish`): Passion, Breath and Ire turn every Fire, Cold and Lightning mod of a rare weapon into Fire, Cold or Lightning, for 4 to 6 ex. The same tier of Fire
  has the higher numbers (top two-handed: 167 on average, Cold 136, Lightning 158), so it is more damage for nearly nothing. Shown in Before you sell from 3% more of the weapon's whole damage, never more than Maybe: what buyers pay for an element is not known.
  The same tier and as high a roll in it is our reading, the game only says "equivalent". It comes last, as mods added later are not turned.
- **A weapon that was turned** has two mods of a kind no item could have: a plain copy left the second unknown, so it counted for nothing. Read now when the rune's line is on it (`ALDUR_ON`).
- **Catalysts** (`odd` in `cr_index.json`, made by `game_data.py`; `ODD` in the engine): which mods each one lifts goes by the game's own tags. `CATALYSTS` lists kinds of mod, and left out nearly all desecrated ones and some essence ones, so a ring with two Lightning mods was told
  to take Tul's. Plans with Omen of Catalysing Exaltation still go by the list: an Exalted Orb cannot add those mods.
- Known answers in `test_units.py`. Tried on the real page.
- Not tested: a rune used in the game, a real copy of a weapon that has one.
- Not done: no picture for the runes. Caster weapons (the numbers are the same for every element, so there is no gain to show) and Betrayal of Aldur (Chaos: no mod in our data, so such a weapon still reads an unknown mod). The plans do not count on a rune, and a goal never asks for two elements to turn later.

## Vaal Infusers in Before you sell (31 Dec 2026)
Quality past the maximum, as a step after Sanctify and before Corrupt. `infuseOdds(past)` and `INFUSE` in `craft_engine.js`, `F.infuse` in `renderFinish`.
- **From the game's text:** four Infusers (armour, martial weapons, caster weapons, rings and amulets), up to 10 points past the item's own maximum, only at or above it, with a chance to corrupt. It changes no mod: the item only locks.
- **From a player's test** (1,734 uses on 314 items, patch 0.4): 5% to lock for each point past the maximum, so never on the first; 2 points in place of 1 one time in five at item level 82. From 20% that gives 11% to reach 30% unlocked, which is
  what the test reported. That a use which locks still adds its quality is the wiki's.
- **What it says:** used until it locks or is full, from 20% about 6 take it to 27%. Skip when they cost more than the points are worth by the measure Quality uses (15% of the item's price for 20 points: our own figure). Else Maybe, with what the item has to sell for on top.
- **No step** on a magic item, a belt or jewel, a caster weapon (quality only lifts the skill it grants) or a weapon with no physical damage. Skip on +3 to skills with a 40% maximum: +5 needs 67%.
- `local/tools/known/test_infuse.js`: the odds against the reported ones and against playing them, and which item gets which.
- Not tested: one used in the game. The same risk on an item with a higher maximum (Breach Rings, Essence of the Breach) is an assumption, and the page says so.
- No item goes past 50% quality, so a Refined Breach Ring (45%) has room for 5 points, not 10.
- Not done: stopping early (only the first, which is safe). Plans do not count on an Infuser.
- Open: the crafting check's Staff example gave "no answer in 60 s" twice on 31 Dec, then passed five runs in a row on the same code. No Infuser step runs for a Staff. The examples are random. Possible cause, not proven: the page blanks `#verdict` when a reroll leads (`over`), and the check looks only there.

## Corrupted items: Orbs of Sacrifice and Architect's Orb (31 Dec 2026)
A corrupted item was only priced. Atziri's orbs still work on it, so Before you sell shows them.
- **Where:** `corruptOf` in `craft_engine.js` reads which corruption enchantments an item has and what they can become, `corNow` in `src/craft_app.js` weighs it. The enchantments and their better versions are the game's own (`corrupt` in
  `cr_index.json`, written by `game_data.py`: 111, of which 107 have a better one, such as +1 to +2 to Level of all Skills or 20-25% to 50-75% Fire Resistance).
- **Orbs of Sacrifice** (Kamasa's for jewellery, Kopec's armour, Yugul's jewels, Yaomac's weapons and quivers): one enchantment of a rare gets better, a random mod goes. Each enchantment once (the wiki); with two on it, either. A fractured mod is taken to be safe:
  one guide builds on it, the game's text does not say.
- **Architect's Orb:** half the time the item is gone, else one more enchantment, of another group, and it is Twice Corrupted for good. It adds no socket and rerolls nothing (three guides; one counted 91 of 199 that lived). How likely each one is, is not known: they count as equal,
  and it is never more than a Gamble.
- **Do it** needs a clear gain, as the prices are estimates: the item is worth half as much again on average after it, orb counted, and at most one mod in three to lose is a good one. Then it is also the headline and the answer over the game. Anything less is a Maybe or a Gamble, with what the
  better enchantment has to add.
- **An enchantment counts in the estimate** (`enWant`, `enPts`): by the wanted list, or `ENCHANT` in `craft_data.js` for those that are no ordinary mod (judged from guides), as given about a T4, the better one about a T1, a whole level, charge or arrow more. Our own figures. Top players' gear
  settles nothing here: 40% of their rares are corrupted, but what is on them is what the Vaal Orb happened to give.
- **Corrected with it:** Twice Corrupted was not read as corrupted, so such an item got a crafting plan. A pasted corrupted item now counts as one that sells for less (`VAL.sealed`), and gets nothing for its free slots.
- `local/tools/known/test_corrupt.js`: which orb, which enchantment, and Twice Corrupted.
- Not tested: either orb in the game.
- Not done: uniques (Architect's Orb works on them), Sort drops does not name the orb (it does count the enchantment), Crystallised Corruption on gems.

## What a bone offers, and what is not known (31 Dec 2026)
From a second look at how Desecration works. `RULE` in `craft_engine.js` has every choice.
- **How many lich mods are among the three:** `EXCL`, 80% one, 15% two, 5% three. Two sources agree that one is usual, nobody has counted the rest: our own reading. The odds beside a lich's mod say "rough" for that.
- **A side is drawn once for all three offers** (`boneSides`), by how much weight each open side has. Before, the odds mixed the sides.
- **A lich omen** fills the three offers with that lich's mods as far as he has them for that side, and shuts the other two liches out (`RULE.lich`, 'all'). Fewer than three (a ring has two Kurgal prefixes): all of his, and
  ordinary mods for the rest (the wiki too, in text the owner passed on 1 Jan 2027; the page itself could not be opened to check). None that fit, or item level under 65: the omen is used up for nothing. From the wiki's page of each omen; a ring reveal posted on the official forum (thread 3854927: Skill Speed, Life on Kill,
  Strength and Dexterity, all Ulaman's) would come up less than once in 500 if only one were promised. For one: two crafting tools, from the omen's wording. One report (thread 3958519, a ring prefix with no Kurgal mod at all) fits neither. For half a day on 31 Dec it was counted as one.
- **Omen of Putrefaction** never gives a lich's mod, and an Ancient bone's level does not hold for all six (the wiki), so only the cheaper bones are tried with it. It counted both before.
- **Known to be too careful:** the adaptive plan does not see that Strength or Dexterity on a ring shuts Ulaman's hybrid out, which makes his other mods surer (it said 0.69 div where 0.43 was spent). The other way round, a goal it blocks, is seen.
- **Whose a lich mod is** (`boss`): the name it carries ("of Amanamu"), which is what the omen goes by. The spawn tag in the game's files names another lich on some mace, dagger, talisman and wand mods; three dagger mods stood under the wrong lich for that (`LICH` in `game_data.py`).
- A lich omen goes by the bone, so it works on whatever a Jawbone or Collarbone does, quivers and belts too. Not on armour, shields or foci (the game refuses), and there is nothing to get on a sceptre.
- **A Forgemark** gives back a mod of the same side, a suffix for a suffix (`RULE.forgeSide`, `markSide`): the owner knows it from the game (31 Dec 2026), and two guides say so. It is not listed as unsure any more (`sure` in `RULES`), but a copied item that shows otherwise still brings it back and changes the plans.
- The chance to be offered a good mod is worked out exactly (`offerHit`), not tried out. `local/tools/known/test_reveal.js` holds it against 12,000 tries, also with Abyssal Echoes.
- **Bones on a jewel** use the jewel's own list. **A catalyst past 20%** counts for more than it did (`catAt`: 5 times at 20%, 7.4 times at 40%): from the published formula up to 20%, our own straight line after it.
- **Odds as ten dots** (`ten` in `craft_app.js`): the chance to finish and the chance of the next move, beside the number, always out of ten.
- The owner settled the lich omen on 1 Jan 2027: the wiki is trusted and nobody is asked to try it (`sure` in `RULES`). It was not seen in a reveal of his own. An answer of One is from before still counts and is listed.
- Not tested: a jewel with a bone.

## Weapon mods that need something, and mods that add little (31 Dec 2026)
Many of the lich-only weapon mods only work while something is true. The page counted Surrounded as a good mod like any other, and Ready Stance and Fully Broken Armour as junk.
- **What counts** (`DEMAND.attack` in `craft_data.js`): damage against Fully Broken Armour 0.5, Ready Stance 0.45, Surrounded, Empowered Attacks and the additional Fissure 0.4. Good are those that top players wear, and the two on swords by measurement. The other conditional ones (far or near
  enemies, Totem, Companion, Marked, moving, Ambush, channelling, Buried Blades, melee after a projectile) are not good mods, or stay as they were.
- **What each needs** is `COND`, there too, for attack and caster weapons. It is said under the plan for a mod on the item or picked as a goal (`condNote` in `src/craft_app.js`) and under the hits a move can land (`condHits`).
- **A lich omen that makes sure of one and nothing else** (looked at again 1 Jan 2027, the owner's choice): on swords to sell, the cheapest plain bone goes before it, in the plans (`nicheLast`) and among the single steps (`bone1`), when it has 20% or better. Which mods: `NICHE` in
  `craft_data.js`, Ready Stance and Surrounded, which none of the 30 top swords had. By 2,500 to 8,000 simulated reveals at item level 82, side fixed: a sword prefix has a good mod on offer 45% of the time with a plain bone and one wanted 0.6 or more 20%; with the omen 100% and 0%. By score the omen still averages more (0.45 to
  0.25), as long as Ready Stance is worth about half of what `DEMAND` says: our own estimate. A dearer bone (Abyssal Echoes, Ancient) is only named beside it, since most of what it adds is those same two mods. The plan says which omen makes sure of each.
  The planner tries out a dozen routes in full, and the plain bone was not always one: on 7 of 40 swords a bone of 2 to 8.5 div, or the omen, led. `planSteps` now keeps the cheapest plain route beside any with a lich omen, and `plainBone` takes no Ancient bone and no Abyssal Echoes. Under Reroll options the plain bone goes before the omen, before anything of a divine or more, and before what is dearer at about the same odds, measured as in `byOdds` (`behind`).
  A dear bone goes behind the plain one whatever the odds (looked at again the same night): where only a suffix is left the plain one is often under 20%, and a bone of 8 div still led on swords with six good lines; another cheap step usually leads there now. The same order holds under a typed sale price.
  A sword with one good mod, whose only paying plan was a lich omen, reads Vendor. `drops.js` has eight swords for it: several bases and item levels, as one of each hid this; `test_swords.py` holds 32 made-up ones to the whole rule (5 of the first 30 were still wrong with those eight right).
  The fresh check of 2 Jan 2027 put 60 random swords through it at that day's prices: 4 opened the list under Vendor it with a lich omen, for two reasons (none of those and none of 70 more since). The plain bone was passed over where only its estimate loses a little: the order is asked for again once the top plan is picked. And an omen was not
  seen as one for a niche mod when the other two offers can be ordinary mods, at a few percent each (`onlyNiche` now goes by the lich's own mods). Where the plain bone is under 20% the omen can still lead, as before. Under I'll use it, and for a goal picked by hand, the omen leads as before.
  **Amulets and belts to sell go by the same rule** (the owner's choice, 3 Jan 2027; `niche` and `boneSale` in `craft_data.js`): every lich mod there counts as one few buyers want, but for +1 to Level of all Skills when it is offered 40% of the time or more (our own line: 50% where only a suffix can come, 25% with both sides free
  and no side omen, where most of it is Deflection). That mod is of one family with +3 to Melee, Spell, Projectile and Minion Skills, so an amulet has one or the other, and 78 of 89 top amulets this league had one of those. None had Deflection Rating, Skill Speed or +1 to all Skills, five a lich's double resistance. On a belt the three omens are equal
  (a double resistance, 13 to 17%), so the night's price picked between them. By 8,000 simulated reveals: a +3 amulet with a suffix free has a good mod on offer 58% of the time with a plain bone and a strong one (wanted 0.6 or more) 8%, with the omen 90% and 0%; a belt suffix 37% and 12% against 75% and 0%. Only five top belts were read.
  Where a lich omen is worth it, the single steps go by their odds again, so they say the same as the plan. `test_swords.py` holds 17 of them.
  **Rings, quivers, crossbows, talismans and a wand's suffix too** (the owner's choice, 3 Jan 2027; `FEW` in `craft_data.js` says which mods), after 198 made-up rares went through the page: Skill Speed on rings (1 of 142 top rings had it), crit damage within 2 metres and the like on quivers, an extra chain, the additional Fissure and Empowered Attacks, cast speed
  on Full Mana. But for the rings that goes by what the mods do: next to no top item of these kinds was read. An omen of a lich who has no mod for the free side is wasted and counts as weak as well (a quiver with a prefix left was told to use one). Left as they are: maces (Fully Broken Armour is on 6 of 24 top ones), staves and bows, whose lich mods are good ones, and a wand's prefix.
- **Mods that add little** (`IDLE`, `idle`, the owner's choice): on a weapon with a fair physical line (T4 or better) and no fair elemental one, `increased Elemental Damage with Attacks` and plain accuracy are no hit, no good mod and worth nothing in the estimate. A goal picked by hand still counts. Kept where top
  players wear them on physical weapons: accuracy on spears, elemental damage on maces. Kept on quarterstaves and talismans too, as nobody read had one and their skills often turn physical into elemental. The page says Not counted as good here.
- **The order on a reveal** is the order of the list, and it says so.
- **What it rests on:** one build measured in Path of Building, the third prefix of a physical two-hand sword: Surrounded 86 to 99% gave 11 to 13% boss DPS, Ready Stance the same while it is up, top physical and accuracy 11%, top flat elemental 7 to 10%, elemental damage with attacks and accuracy under 1%.
  Rare weapons of top players, last league and this one: Fully Broken Armour on 6 of 24 maces, the additional Fissure on 3, Empowered Attacks on 1; plain accuracy (over 200) on physical weapons: 9 of 14 spears, 2 of 17 bows, 1 of 9 one-hand maces; elemental damage on 3 of 9 physical one-hand maces, 0 of 17 bows,
  0 of 6 crossbows, 1 of 14 spears, 0 of 30 swords. None of the 30 swords had Surrounded or Ready Stance; 38% of the top players of the main sword ascendancy wear Constricting Command.
- Known drops: seven weapons in `drops.js`.
- Not tested: a real reveal in the game, on the live page with a hidden mod.
- Not done: axes, claws and flails are in the game files but not in the game yet (1.0), so nobody wears one: look at them when they come out. Daggers came with 1.0 and only five rare ones were read (one physical, none with elemental damage with attacks), so there the rule goes by the swords. The box over the game does not say what a mod needs. The worth of conditional mods on wands and staves was not looked at, only what they need.

## Stronger augments need two sockets (2 Jan 2027)
The owner's rule: "increased effect of Socketed Augment Items" (Essence of Horror on gloves and boots, Sovereign Alloy on weapons) is never suggested on an item that can only have one socket.
- **Which items:** `oneSocket` in `craft_engine.js`. Two sockets on body armour and two-handers, one on the rest (`socketCap`, also used by Before you sell). An item whose text shows two keeps them (`state.socks`), and there the mod counts as before. An item whose text shows no sockets goes by its kind.
- **What it does:** `lone` in `src/craft_app.js`, asked by `idle`: no hit, no good mod, no target filled in, worth nothing in the estimate, not under Goes well with these, and left out of a copied goal (Copy every mod still takes it). On the item the page says Not counted as good here. Picked by hand from the list it still counts.
- **High-end:** its four sets with the mod (gloves, boots, two spears) are out of `high.json`, and `local/tools/high.js` leaves the mod out for such items from now on. The gaps fill at its next run: gloves and boots have two sets until then, spears one.
- `local/tools/known/test_sockets.py` reads the whole page, closed sections too.
- Not done: a socket that a Vaal Orb might add is not counted on, and the wish for a base that comes with two sockets is never a suggestion.

## Deflection and armour against elements go by the item (2 Jan 2027)
The owner's choice: "Gain Deflection Rating equal to % of Evasion Rating" and "% of Armour also applies to Elemental Damage" are wanted more on an item with much Evasion or Armour of its own, and less on a hybrid or a low base.
- **How:** `leanKit` in `craft_data.js` works out the item's own Armour or Evasion (base, flat and increased mods, with their rolls) beside the lowest tier 1 or 2 base of only that defence. As much as that leaves the score as it was; twice as much gives 1.2 times, the most; less takes it down to 0.7 times at the least, never under "good" (0.4).
  A body armour's Deflection goes from 0.77 to 0.92 on a strong evasion coat and 0.65 on a bare Armour and Evasion one. The 1.2, 0.7 and the slopes are our own figures, not measured from prices.
- **Less damage from Deflected Hits** (a bone's mod, body armour) is worth as much as the build deflects: the item's Evasion as above, times what is turned into Deflection (`turned`): its own Gain Deflection lines with their rolls, a Hardleather Coat's own line too, and 25% from the rest of the build (`ELSE`, our own figure).
  Its 0.45 stays on a bare evasion base with a top Gain Deflection. Strong evasion gives 0.54 with that line and 0.50 without, a bare base without it 0.40, a bare hybrid 0.40. So it moves little: 0.45 is close to the floor for a good mod (0.4).
- **Where it counts:** the estimate (`modValue`), the targets filled in, the ideas and quick plans, ready-made goals, Bases to buy. Since it reads the mods on the item, a defence mod that lands lifts the other. Which mods are good does not change.
- Shields are held against tower shields for Armour and against bucklers for Evasion. A base without figures stays as it was. Quality and runes are not counted.
- `local/tools/known/test_lean.py`.
- Not done: it does not lift Gain Deflection in turn (about a tenth more prevented, 2% on the score), and the same line on spear bases is not read. What a missed reveal is still good for (`setUse`) and the order of the list a goal is picked from go by the kind of item only. The page does not say why the score moved.

## Crit on weapons goes by the base and by both lines (2 Jan 2027)
The owner's order. Since patch 1.0 Critical Hit Chance on a martial weapon is a local increase ("57 to 66% increased"), so it multiplies the base's own chance: 5% on most types, 10% on quarterstaves, 15% and up on daggers.
- **How:** `critGain` in `craft_data.js`, asked by `leanKit`. What the mod adds to the damage of a crit build on this weapon, beside what the same mod adds alone on a 5% base. That leaves the score as it was; more lifts it, to 1.2 times at the most (the curve and the top of Deflection). Critical Damage Bonus goes by the base too, and each
  of the two by the roll of the other. The rest of the build is taken to double the chance and the bonus (`CRITTER`, our own figure).
- **A base that cannot crit** (`noCrit`: Smooth and Dreaming Quarterstaff, 0%; five sites agree): both mods are worth nothing there, are never suggested, and the page says why. Dreaming is a tier 1 base.
- **`idleKit`** in `craft_data.js` now holds all of "does nothing on this very item" (`lone`, `idle`, and `why` in words); it moved out of `craft_app.js`, which was full.
- **What moved**, on 400 made-up rares each of 8 types, before and after: one crit line on a 5% base not at all, both about 1.15 times; one line on a quarterstaff 1.3, on a dagger 1.4; both 1.9 to 2.1. On a base that cannot crit, about a quarter of what it was. Nothing else moved.
- `local/tools/known/test_crit.py`.
- Not tested: a real weapon from the game, or against what daggers and quarterstaves sell for: the lift there is from the sum, not from prices.
- Not done: wands, staves and foci (both lines add to what the build has, so they lift each other by 2 to 4% only). A crit line on the base itself (Warpick, Strife Pick), an old "+% to Critical Hit Chance" and the conditional crit mods are not counted in. The item card's Critical Hit Chance (`gearProps` in `live.js`) still
  adds up only "+% to Critical Hit Chance", so it leaves the new increase out.

## Elements that match on wands and staves (2 Jan 2027)
The owner's order: levels to one element's spells and % damage of another are not two good mods. Levels to all spells, and Gain as Extra damage, go with every element.
- **What is left of it in the game:** patch 1.0 gave "% increased Fire, Cold, Lightning, Chaos and Spell Physical Damage" on wands, staves and foci a weight of 0 (read in RePoE's export, 2 Jan 2027), so those five no longer roll. The one pair that still clashes is `increased Elemental Damage` (from a bone, wands only) beside
  levels to Chaos or Physical spells. The five are in the rule too, should they come back; an old item that has one reads as an unknown mod, as before.
- **How:** `odd` in `idleKit` (`craft_data.js`). Of two on the item the lesser counts for nothing, with its roll: a +1 to levels gives way to the damage. One still to come is no hit beside a T3 or better of the other. The page says why under Not counted as good here.
- **What moved:** 15 of 1,500 made-up wands, all with this pair, to between a quarter and a third of what they were. No stave, focus, sceptre, sword or bow.
- `val` is only asked about a mod that is on the item: an entry of `familyList` has no `fam`, and `modValue0` keeps the 0 it gives for it under the mod's id.
- `local/tools/known/test_elements.py`.
- Not done: a goal of Chaos levels picked by hand does not stop Elemental Damage from counting as good until the levels are on the item. Gain as Extra Fire beside both makes some of the damage elemental, which is not counted. Elemental Infusions beside Chaos or Physical levels still count.

## Unsure rules: checked against the player's own items (30 Dec 2026)
Some rules rest on one player's test or on sources that disagree. `src/learn.js` (in `guide.js`) lists them under Unsure rules, near the end of the crafting page, and settles them from two copies of an item.
- **Where a pair comes from** (`learnFrom` in `src/craft_app.js`): a step followed in Step by step (the orb is known), or any item copied twice (it is not: then only what no other orb can do counts, such as a
  lock that stays while the resistance changes). Lines picked by hand and examples are not read, nor a plain copy that fits more than one set of mods.
- **What a finding does:** `rule` goes to `setRules` in `craft_engine.js`, which moves `RULE` (`markFloor`, `mark`, `fluxLock`) or `FLUX_TIER`. One counterexample is enough to change a rule. A rule that would hold by luck half
  the time needs five in a row (`SURE`, our own choice). Two have two buttons, as they only show in what the game refuses; the lich omen has them too, for an answer from before.
- **Surprises** (`cannot`): after a followed step, 3,000 tries of the same orb on the same item. A result none of them gives, or a mod with no chance at all, is shown with the question whether just that orb was used. It
  changes nothing by itself: it is there so that a wrong rule nobody listed comes up.
- Luck never moves the odds: the track record only says when they look off.
- **Two desecrated mods named on one copy** settle `twice` by themselves (2 Jan 2027). The parts that were never tried in the game are noted from the same pairs: `docs/app.md`, Seen while you play.
- `S.learn` is kept in the browser with the rest of the crafting page (120 findings, 20 surprises). `local/tools/known/test_learn.js`: 369 honest steps give no surprise and no false finding.
- A new unsure rule: a line in `RULES` there, read from `S.learn.seen`, and a name in `RULE` if the plans rest on it. One that was seen in the game, or that the owner trusts, gets `sure: 1`: it is only listed when an item shows otherwise.
- Not tested: a real copy from the game after any of these steps.
- **Read against the wiki on 31 Dec 2026** (omens, orbs, bones, essences, alloys, Fluxes, Forgemarks, Liquid Emotions, Infusers, corruption, sanctifying, quality, catalysts, runes; the Recombinator is gone from the game): what is not said elsewhere here agreed. Two things of the wiki's are not used. *A second bone after a reforge:* it says that a reforged Forgemark
  takes the place of "desecrated", so an item can then take another bone and hold two desecrated mods. Its page is marked unfinished and the game's text does not say so, though one guide agrees: a question under Unsure rules (`twice`). *An ordinary Forgemark only takes a suffix:* the game's own text says a modifier of your choice, for every tier.
- Not done: how strongly Omen of Catalysing Exaltation favours matching mods, and the odds inside a Bloodvial, both of which need many uses. Lich omens on a Mark bone are not planned even when they are seen to work.

## Bloodmark or Forgemark (31 Dec 2026)
A Bloodvial puts a Bloodmark on one suffix, from item level 65; both marks share the item's one reforge. Above item level 64 the cheap Forgemarks do not work, so a Greater one is what a Bloodmark is held against.
- **Which Bloodforged suffixes are good** (`bloodStart`, `bloodWant` in `src/craft_app.js`): those this league's top players wear, from `WORN` (5% of a kind, three ascendancies), on the scale of `wornMove` and from `GOOD` up, so
  from about 8%. On 31 Dec that is chill and freeze immunity on boots, evasion against elemental damage on body armour, and Elemental Discharge on wands and staves. It moves with each new read of worn gear.
- **What one is worth** (`bloodValue`): by how many wear it. One ticked by hand that hardly anyone wears counts as the least a good mod does (our own choice; before, every ticked one was worth the same). A tick taken off stays off (`S.bloodOff`).
- An item that already has one is valued for it, and it counts as a good mod.
- **`versus`** in `renderReroll`: each mark's row names the other's odds and cost and which is the better pick, by the same score the list is sorted by.
- The Bloodmark goes on the suffix worth least. Strikes deal Splash Damage has no "nothing else" in the game's list, which had put Komaki on boots and amulets: closed in `loadGroup`.
- `local/tools/known/test_marks.py`: all of it through the real page (a minute).
- Not tested: a Bloodvial in the game, the rows on a real phone.
- Not done: Bloodmarks in the full plans. Belts and shields have too few rare items at the top to count, so nothing is ticked there; a mod one ascendancy wears a lot (vampiric Sand Disks on two-handed swords) is not either. The
  odds inside a vial are taken as equal.

## High-end items, and what goes well together (30 Dec 2026)
High-end items (top of the crafting page): the mods top players wear together, what a finished one costs, and the method. The other half is three buttons under the wanted mods of a goal, Goes well with these.
- **Made by `local/tools/high.js`** (4 minutes, `--saved <folder>` keeps the downloads): 2,042 worn rares from poe2brain's build index, read by the crafting engine, into `local/data/high.json`. `build.py` puts that and
  `src/high.js` in `dashboard/high.js`; on the live dashboard `strats_maps.js` carries it. Run it again when a league has 100 builds in the index, and when prices have moved a lot.
- **It is last league's gear** (346 of 348 builds) weighed by how many play each ascendancy now, a quarter to three times. A mod its base no longer rolls is left out. The page names both leagues.
- **What goes together** (`kinds.with`): beside a mod, those on at least 15% of the items that have it and 1.2 times as often as on the kind as a whole, five at most, seen on five items or more.
- **The sets** (`sets`): from every mod outward, always the one that comes along most, up to four (three on a weapon), worn by at least 3% (five items) and three ascendancies. Fire, cold and lightning resistance count as one.
- **The method:** the plan for that set at T2 or better, played until 300 are finished: per stage what is used most, how often it lands a mod, what it costs, how many bases are dropped there. The lucky, usual and unlucky
  run are the 20%, 50% and 80% marks. Only the next step is still shown on an item being crafted: this is the overview before one is started, and Plan it works the goal out with today's prices.
- **Checked on the Crafting simulator** (its own page, its own copy of the rules): 23 of the 36, played there step by step, cost the same and took as many bases. It shares this engine's odds, so that shows the
  steps are legal and the sums right, not that the odds are the game's.
- **Two faults in planning from a white or magic base, found by this:** with no set route finishing in its short run the page said there was no way at all (four high mods on a ring: now 8 div); and the start was judged on 200
  tries, so one lucky base passed for one in 200 and good bases were thrown away (an amulet took 4,200 bases a finished one, now about 100). Now 4,000 tries.
- `local/tools/known/test_high.js`: every mod still rolls, the figures add up, every kind has its page (by its rows, its stages and Plan it, not by its words), both faults.
- Not tested: a made item in the game, the page in the Windows window.
- Not done: jewels (a third of the mods worn no longer exist), belts, bows and other weapons rest on 5 to 20 items, two resistances on one item, a start from a fractured base. The armour sets are for energy shield, which most
  wear. The page's own plan can start with another orb than the list's method, so its cost can differ (2.9 against 4.4 div on a ring, with twice the bases).

## Mod data and Bases to buy: fetched together, worked out once (1 Jan 2027)
- **`warm`** (`src/craft_app.js`) fetches the mod data a list is about to need side by side: Sort drops (all kinds of item on it) and Bases to buy. The kind of item still in the box is fetched with the first data (`boot`, from `autoSig`).
- **Bases to buy is kept** in the browser (`poe2craft.shop`) once it is whole. `shopKey` marks all it rests on: the nightly and typed prices, the player's sales and Bloodmark ticks, For me or to sell, what was learnt, and the code itself. Another mark works it out again; the button that works it out again always does.
  A new thing the list depends on goes into `shopKey`. A change in `cr_g_*` alone shows only with the next night's prices. Leaving halfway stops it, and opening it goes on from there.
- Tried: worked out from the start, gone on from halfway and kept, the list is the same, also after a price is changed and put back. The calls of Sort drops are the same as before.
- Not done: looking at a drop takes about a second, all of it working out odds. Only a worker beside the page would make a long list faster.

## Only the next step (28 Dec 2026)
The owner's rule. Every roll changes what comes after, so nothing past the next move is shown, copied or said.
- **The rule:** `theMove(r, nx)` in `src/craft_app.js` is the one move of a plan: the engine's next move on the item as it is (`nextStepDetail`), in the plan's
  words (`planMoves`). The plan card (`movesHtml`), the other routes (their fold is now Next step), Step by step (`renderTrack`) and Copy (`planText`) all draw
  it. A new place that words a plan should call it too.
- **One move can be two visits:** a mark does not show on a copied item, so a Forgemark (or the mark on an essence mod) carries its Reforge in the same move
  (`then`). A catalyst goes with its Exalted Orb as before.
- **Several marks at once** ("2 × Incurable Hide"): the box over the game says only which mods they go on, and to reforge before the next copy (the owner's rule, 30 Dec 2026): no odds,
  cost, goal or when to stop. The page and Copy name the mods first. `nowAt` matches a move by its `unit`, as its `use` starts with the number.
- **Stays in view:** the goal (the line over the plans; with any good mod, "A hit is one of these" when the move lists none), the odds (the facts row; Step by
  step's heading now has "to finish on this item"), Done when and Stop when. The box over the game has the same after its move (`goal` on `nextMove`).
- Not tested: Copy's text read back (the clipboard), a catalyst route and a reveal with Omen of Light on the page, `test_smart.js` and `test_nice.js` (the
  engine did not change).
- Not done: a single reroll (What a single reroll could do) still lists its two steps where it has two (Annul and refill, +3 to +4): it is priced as one go. The
  other routes still name every orb they can use. `smartMoves` still works out the later moves, unused. The adaptive plan's Stop still points at Step by step,
  since only a followed craft knows what the first item cost. The numbered badge on the one move is always 1 outside Step by step (the verify skill reads the
  step by it).

## What each step costs, and the sum at the end (2 Jan 2027)
Asked by the owner.
- **The step on show** has its cost under This step, for the orb and its omens together, with each omen's own price beside its name. A step with no listed price says so. What later steps cost is not said, as only the next one is ever shown.
- **While a craft is followed:** Spent so far, a row for each step with what it did and what it cost, and Total so far.
- **When it is over** (`ended` in `src/high.js`): every step, the total, the plan's average, what the item was worth before and now, and whether it likely paid. The worths go by the low end and no profit is given as a figure, as everywhere; the real one is under Your crafts once the sale is typed in. An item under I'll use it has costs only.
  Over means: the goal is met, a good mod landed and no plan leads, the call is to stop, or Stop was pressed. After Stop, or a call to stop, the plan's figure is left out, as it is for a finished item. The box over the game says Spent, in how many steps.
- **The plan's figure is not orbs to spend** (3 Jan 2027): it is the average for one finished item (`comb.expected`), so it also counts what a new item is worth each time one fails, and on a dear item that is most of it. The line says so, and
  so does Your crafts ("new items included"). The orbs alone for one item are there too (`comb.c0`), but are not kept with a craft, and Total has a new item in it when the plan starts over, so they are not shown. The box gives no figure of the plan.
  Not done: Your crafts still calls crafts cheaper or dearer than planned by that average; a run that lands on its first item comes out cheaper by what it did not lose.
- It stays under its item until another one comes in (`ENDED`); it is not there after a reload. **Your crafts** keeps the last 40 steps of each craft, under What each step cost.
- A craft of over 12 steps is one row an orb. Another item, when the plan starts over, is a row at what the item was worth.
- `local/tools/known/test_costs.py`. Not tested: a craft over several items on the page.
- Not done: what a white base was bought for is not in the total, and neither are the gold and the trips to the bench. Crafts logged before this have no steps.

## The plan that adapts after every roll (28 Dec 2026)
- **Goals that rarely land** (1 Jan 2027). Three faults together made five and six good mods look impossible, or twice as dear:
  - `START_MIN`: working out what starting over is worth stopped at 1 finished item in 2,000. Under that the plan never settled, threw every item away and finished none in 300,000. It is 1 in 100,000 now, and settles three times faster.
  - Six mods had more groups than `SMART_MAX` (87 thousand of 60), so there was no adaptive plan at all. A fractured mod in the way for good (`dead`) is now one group, which halves them and changes no answer. Moves go in two long rows from the
    start: six mods run in 250 MB, where they took over 2 GB. Six mods look at one opening, not two.
  - `capS`: with a goal (`rankBy` fit, no typed sale price) a try may cost five times what the plan says a finished one takes. Held to 150 div, most tries that finish such an item counted as failed.
  - `local/tools/known/test_rare.js`: both kinds get a plan, what it says against what it plays, and what `cannotBe` names.
  - Not tested: six mods on a real phone (20 to 40 s here). Not done: two crafted mods among six (Astrid's Creativity) can still be too many groups; then the set routes alone are left.
The set routes fix their orbs up front; this one picks the cheapest next move from wherever the item is. Exact mods only: "any good mod" (every pasted drop) is
planned as before.
- `solveSmart` in `dashboard/craft_engine.js`: items are grouped by what matters (each wanted mod free, on, or shut out by a low roll of its own kind; other
  mods on each side; which is fractured, desecrated, crafted), every move's odds between groups are worked out, and policy iteration finds the least it costs to
  finish, starting over included. The odds between groups are close, not exact, so every figure shown comes from playing the plan with the real rules
  (`simulate`). `CLICK` (1 ex a move) and the bother of another item (the least profit worth crafting for, at most a tenth of what a finished one sells for) are
  our own choice; they steer it and are not in the prices shown.
- `planSteps` tries it when `opts.adaptive` is set (`smartOpts` in `src/craft_app.js`). A number typed under Most Chaos Orbs keeps Chaos out of it. While
  following it, `TRK.from` is the item the craft began with, so starting over means one like that; `startOver` on the result is "take another".
- **Kept from step to step** (3 Jan 2027): the plan holds every roll, so the one that is followed is used again and not worked out after each copy (`TRK.from.smart` in `src/craft_app.js`, `smartFrom.smart` in `planWhole`).
  Used again only when all it rests on is the same (`smartKey`, `BASIS`, which goes up when a price, the mod data or a rule changes; `sameMoney`) and it knows the item (`knows`). Something new that the solver depends on goes into `smartKey`.
  While following, only that plan is looked at (`opts.lean`): the other routes were not on show. Stop looks at them again. `TRK.from.ceil` keeps the cheapest way to make the item, which caps an estimated sale price.
  On the page a step went from 2.2 to 2.6 s to about 0.5 s. `test_kept.js` holds it against planning afresh, `test_follow.py` follows a craft on the page. After the app was closed the first step is worked out once.
  Not done: a craft for any good mod has no adaptive plan, so each step is planned as before; the first plan is as slow as it was. Both would gain from a worker beside the page (the prefix and the suffix run side by side took 1.3 s for 2.1 on a ring, same answer); not known whether claude.ai allows one.
- It leads when nothing pays by estimate and it is the cheapest with the bother counted. Otherwise it is always among the first routes.
- `local/tools/known/test_smart.js` (two minutes, not part of a release): six known goals, `--random N` for more. Every move legal, expected against played
  within 30%, no dearer than the set routes.
- Looked at on the page from a white base with five and six mods (1 Jan 2027).
- Not done: Hinekora's Lock (over 500 div; Homogenising omens and recombining are not in this league) and marking several mods for one reforge are not among its moves; it waits while a hidden mod is
  unrevealed (the set routes say reveal); a Fracturing Orb's step can only be pasted, not recorded by hand.

## Step by step fills itself in (29 Dec 2026)
A copy after a step goes to Step by step, not in as a new item, with nothing to press.
- **One door:** `follows(text)` in `src/craft_app.js` says whether a copy belongs to the craft, for a paste in Your item, a paste anywhere on the page and a
  copy in the game (`__crClip`); `trackItem` records it.
- **No plan followed yet** (`stepDone`): the same item, a plan that leads (`planLeads`: craft, maybe, aim, mine, blank, item), and a change that fits its next
  step. That starts the record (`TRK.auto`). `stepFits` and `modDiff` in `craft_engine.js` compare how many mods came and went, not which. A change that does
  not fit is planned as a new item, as before.
- **A good mod landed** (`trkOn`): judged afresh, and while a plan leads the same record goes on to its next step; else the panel closes and the headline says
  what to do. An exact goal stops at Done.
- **Crafts are kept by item** (`S.shelf`, 1 Jan 2027; the owner asked for no button). Every draw of Step by step saves the craft (`shelfPut`): item, goal, log, what was spent. Any other item gets its full answer and the page; a copy
  or paste of a crafted one (`shelfFor`) puts its craft back (`takeUp`) and takes the step. Also after the app was closed: the one on the page comes back by itself. Before, a craft started with the button held off every other drop
  (Keep it for now, or Vendor from a quick look, wrong in 9 of 16), and one that began by itself was lost to the next copy.
- **One copy at a time** (`CLIP_Q`, 1 Jan 2027): copies are answered in the order they came. A drop gives way as soon as a newer item waits, gets no box, and keeps only its quick look in the drops list (which calls some Vendor that a full plan would craft).
  A craft's own step is always finished first, as it has to be recorded, so a drop copied right after it waits a moment. Before, the older of two quick copies could keep the page, and the newer one got no box or the older one's answer. Copied currency, gems and maps push nothing aside.
- **Mods picked by hand:** the page goes back to that craft by itself once another drop has its answer (`BACK`), as bases bought for the goal have to find it there.
- The last 8 crafts, for 3 days, this league: our own choice. Stop forgets one, and so does a landed mod after which no plan leads. The craft log says Waiting for its next copy.
- A white or magic item has no name, so there the change has to fit at every step, or a look-alike drop would be recorded. A bone revealed before the copy
  counts as a hit or a miss.
- With a Stop call the step under it is headed If you carry on anyway.
- `ROOT.__crWatch` (set by `clipDraw`) says that the app is watching copies: the page then does not ask for a paste.
- Not tested: Forgemarks, Annulment and Fracturing Orbs through a copy, two rares with the same name, base and level.
- Not done: a goal picked by hand with no step taken and Follow not pressed is still dropped for the next drop copied. Crafts do not go from one device to another.
- Not done: a single reroll that leads (What a single reroll could do) has no Step by step: a copy after it is judged afresh. A white base with another item level
  than the goal's (82), with no goal's price worked out yet, is a new item and drops the goal.

## The odds of each good mod (29 Dec 2026)
"A hit is one of these" (the plan card, the other routes, Step by step, Copy) says how likely each mod is on this move.
- **`landOdds`** in `craft_engine.js`: exact for every orb, omen, Forgemark and bone, counted over 6000 tries for an Orb of Alchemy. One mod at a time they add
  up to the "to hit" above them. With two mods or a bone they add up to more: a bone's odds are the chance that the mod is among the ones offered, and the page
  says so.
- **`goodOdds`, `goodList`** in `src/craft_app.js`: what the move cannot land (wrong side, too high for the orb, boss or essence only) goes last and is folded.
  An essence or an annulment rolls none of them, and the list says so.
- Not tested: Copy's text read back, a Forgemark or a real reveal on the page (both only in the script). The box over the game still says only the total.

## Start from a goal: the base to buy, the most to pay, how many (28 Dec 2026)
- **The picker** (`goalPick`, `goalStart` in `src/craft_app.js`): under the paste box, a kind of item and a base (tier 1 first, then tier 2; the kinds are those
  of Bases to buy). Start puts a white one at item level 82 in Your item, sets exact targets from the most wanted mods, and plans the three versions (next
  section). The kind is remembered (`S.goalType`).
- **The card** (`runBuy`, `renderBuy`, `#buy` under the verdict): for any white base with picked mods (`goalOn`: also a pasted one and Craft this). It names the
  base, the most one may cost, and how many for each finished item (the mean, and the count that finishes one nine times in ten), with a search for white ones
  at that item level up to that price (`shopUrl`).
- **The price** (`buySteps` in `dashboard/craft_engine.js`): chance to finish x (sale - profit kept) - currency a try, every miss written off. Profit kept is
  Worth crafting from, for each finished item. The sale is the typed Real price finished; on an estimate, half of it and at most `SHOP_CEIL` (1.5) times the
  currency a finished one takes, as Bases to buy has it, so on estimates the answer is mostly "Nothing" until a price is typed: on purpose (an estimate never
  settles a close call). The adaptive plan is solved again at the price found, up to three rounds (`smart.again`, kept by `planSteps`), since it gives up on a
  base sooner the cheaper the next one is; a set route is the same at any price.
- On a phone Mods you want comes before the plan while a goal is open (`.is-goal` on `.cr`), and after it otherwise.
- `local/tools/known/test_smart.js` has a known answer for it (the price is one its plan breaks even at, never under the first round's).
- Not tested: a weapon or a jewel, six mods.
- Not done: the item level is the one planned at (82), not the lowest that can roll the mods. What a base costs today is not known (no feed), so the count is for a nearly free
  base unless a price is typed under Real price as it is. The card takes 1 to 10 seconds after the plan on a three mod goal. The bother of another item still
  counts in the plan, though a stack is being bought. Leftovers of a miss count for nothing.

## A base with a mod already on it (29 Dec 2026)
Under the Buy card: what a magic base with one or two of the wanted mods, or a rare with one fractured, may cost and still come out no dearer than white ones.
- **`partSteps`** in `craft_engine.js`: worth = chance to finish x what a finished one takes from white - currency, less one standard error. The plan is solved with
  "giving up costs what white takes" (`giveUp` in `solveSmart`) and then played with the real rules, on 24 items with random other mods (a fractured one: three
  others, no wanted ones). It needs no sale price; a typed one that is under what the craft takes brings the price down.
- **The page** (`runPart`, `partHtml`, `partUrl`): the best of each kind, the rest folded. Only what saves 5% of a finished one or more is named (`PART_MIN`, our own
  choice). The search leaves corrupted ones out and stops at the price; what they sell for today is not known here.
- **Bought and pasted** (`boughtFor`): the same base with a wanted mod (fractured, on a rare) keeps the goal at any item level that can roll it. From then on a miss goes
  back to white (`fallEx`, `fallDiv` in `planSteps`), not to another one like it. When going on takes more than white, the call is Start from a white base (`white` in `callNow`),
  on the page and in the box over the game.
- **The adaptive plan stays on hard goals:** it was dropped when none of 60 tries finished, which on a free base is normal. Four mods on boots read 128 div for 10. It now
  gets 6000 more tries, and is played until about 100 have finished (`triesFor`, at most 20,000).
- `test_smart.js`: planned afresh from an item bought at its price, a finished one takes what it takes from white. `--random N --parts` tries it on any kind of item.
- Not tested: a search opened on the trade site, a real bought item, a base copied in the game with the goal open.
- Not done: a rare with a wanted mod that is not fractured, or with two or more fractured or wanted beside the fractured one, is not named (paste it as Your item with a target).
  Desecrated and essence-only mods are not looked for. A magic item one Orb of Transmutation could have made, at the goal's own item level, is taken for the first step when it fits it.

## Cheap, Good and Great, and one plan (28 Dec 2026)
- **Three versions** (`VERSIONS`, `runVers`, `renderVers`, `verPick`, `#vers` in `src/craft_app.js`): the goal's mods at T4, T3 and T2 or better (a mod with
  fewer tiers stops at its last). The one picked is planned as before, then the others in the background with the same settings; a tap shows a finished plan at
  once. Good is picked at the start. Versions that come out the same are dropped, and with one left there are no buttons (quivers).
- **A goal is planned like a pasted target**: `S.copy.made` makes `aiming()` true, so the headline is How to make it, by chance and currency; a typed Real price
  finished brings profit back. A price goes with one set of mods at one version (`verPrice`). It holds until the item is finished or Drop the goal.
- **Changing a mod plans again by itself** (`goalEdit`): the version keeps its tiers, a tier set by hand picks none. Mods picked by hand on a pasted white base
  do the same.
- **The Buy card is always for the plan under Do this**, also with a typed price and for Craft this. It no longer looks for the route that lets a base cost
  most.
- Not tested: a jewel, five or six mods.
- Not done: Great can cost no more than Good (a wand), when a sure essence gives the higher tier; nothing points that out. What the bases cost is not in the
  figure. Three mods take about 10 seconds for all three.

## Ready-made goals: Defence, Attack, Caster (28 Dec 2026)
- **First what is worn together** (`wornSet` in `readyGoals`, 31 Dec 2026): of the 2,042 worn rares behind High-end items, the three mods (two on a weapon) most often on one item, for each kind of goal. `local/tools/high.js --goals` writes
  them into `local/data/high.json` (`goals`) in seconds and leaves the sets and their prices alone; `worn` in `src/high.js` hands them out. Only mods an orb can put on.
- **The bar** (our own figures): on 8 items and 5% of those read at least, in 3 ascendancies. Then by share, a little for more often than chance and for rolling often, more for a second damage mod. Every mod has to be a wanted
  one, unless the set is worn twice as often as chance (Mana with Cast Speed on rings). Armour with under 12 items of its type goes by the types near it: those with energy shield, or those without. The line under the buttons
  says how many, and "Our own pick" where the rules below decided.
- **What it changed:** life was on every armour goal; on energy shield bases nobody wears it. Spirit no longer leads on body armours (22% have it, 82% have the other three). Rings for attacks ask for two flat damage mods (30 of 417),
  which costs about four times as much at T3 (7.5 against 1.9 div), and a caster's amulet for Spirit too (11 against 1.2).
- **The rules**, where too little is known (most weapons, belts, quivers, gloves and amulets for attacks), are `readyGoals` in `dashboard/craft_engine.js`: which mods suit each kind, at most one of a class (one flat damage mod, one elemental
  resistance), three mods, two on weapons and quivers. The wanted scores (moved toward what is worn) and the odds pick inside them. Movement Speed leads on
  boots, Spirit on body armours and amulets. Left out: two-line, essence-only and desecrated mods, all resistances where any one can be asked for, skill levels
  on gloves (they made it ten times dearer).
- **The buttons** (`themes`, `themeBar`, `themePick` in `src/craft_app.js`, over the versions in `#vers`) show with two kinds or more, or when the mods were
  changed. The version stays when the kind changes; the kind picked last is used for the next item (`S.theme`). When only critical hits fit, Attack and Caster
  are one button, Damage (helmets).
- `local/tools/known/test_goals.js` holds the rules alone and what is worn, and that every set fits its base.
- Not done: Attack on an amulet means Melee Skills (a bow or spear player changes it by hand). No kind for minions, none for rarity, though two rarity mods and all resistances are the most worn ring there is. It is last league's gear, as High-end items.

## Must-have or nice to have (28 Dec 2026)
- **The rule:** `TARGETS` holds the must-haves alone, so success, cost, bases and Done need no special case. The extras travel on it as `TARGETS.nice`
  (`resolved` in `src/craft_app.js`); a list made from it by filter or map has none, on purpose. In `S.targets` an extra has `nice: true`. One must-have is
  always kept: the first mod becomes one when none is left.
- **The engine** (`wantSet`, `niceStep`, `niceOdds` in `dashboard/craft_engine.js`): an extra is taken on a reveal when no must-have is offered, and is marked
  for a Forgemark last. The cost of a plan never counts the extras. How often finished ones have them is counted on up to 300 finished items of the simulation,
  after filling their free slots with the best Exalted Orb that costs at most 3 times the least a hit.
- **The page:** a second menu beside the tier (`.tsel-n`, `setNice`), which plans again at once, also mid-craft; the odds under Do this (`niceLine`); once done,
  the safe orb and Go for (`niceLeft`), also in the text of the box over the game (`niceSay`). A sale price and the search for a finished one go by the
  must-haves.
- Not tested: a reveal's words on the page, a typed sale price with extras.
- Not done: the plan that adapts sees an extra as any other mod, so it can take one off while a must-have is missing. Ready-made goals and pasted targets start
  with every mod a must-have. The filling is not a step of Step by step: it is named on the Done card.

## Paste a target, and missing prices (28 Dec 2026)
- **Paste a target** (`aimHtml`, `aimItem`, `goalOf`, `aiming` in `src/craft_app.js`): the text of the item wanted sets the goal and the item in hand stays the
  start (`S.copy.on`); with none in hand it is Make one like this. Refused with the reason: a unique, another kind of item, too low an item level, a mod the
  base cannot roll.
- **While `aiming()`** (also Make one like this) the call is `aim`: How to get there, never sell or vendor, no reroll box. Routes are ranked by `fit`, and costs
  are currency alone (the item's estimated worth counts 0 unless typed). Another white base counts as a bother of 0.1 div, not Worth crafting from. A typed Real
  price finished brings the profit judgement back. The Buy card gives the count of bases for the plan on show and no price to pay.
- No route finishing: planned again with ten times the limit a try (`capDiv` in `src/craft_app.js`), so it still says what one takes. Slow on a five mod goal.
- **Never "no way" because no try finished** (1 Jan 2027: real gloves with five or six good mods were called impossible). `cannotBe` in `craft_engine.js` names what the rules of the game forbid: more wanted mods than a side holds, two that
  shut each other out, a fractured mod in the way. Only then does the page say This item cannot become that, with the reason (`neverWhy`). Else it is Possible, but too unlikely to aim for. A target of another kind of item or too
  high for the item level says that it can be made, but not from yours.
- The target stays while the same item comes back (`keepGoal`), and is dropped by another item, Drop the target, or Aim for any good mod.
- **Missing prices are ignored in planning** (owner's rule, replaces flagged and never the top pick): `P` in `craft_engine.js` reads them as 0, routes and
  rerolls compete as usual, and `noPrice` only makes the cost end in "+ ?" (named under Numbers). On 28 Dec no orb or omen the planner uses was without a price.
- Not tested: a jewel, a desecrated mod in a target.
- Not done: something without a price counts as free, so a rare one can lead a plan it would be too dear for. A target on another base of the same kind takes
  the mods only.

## Make one like this: copy an item (28 Dec 2026)
An item pasted on the crafting page (magic or rare, corrupted or not) has the button Make one like this under its mods.
- `copyItem`, `copyNote`, `canCopy` in `src/craft_app.js`: it calls `goalStart` with the item's own base and mods (each at its tier or better) and plans at
  once. Mods with no demand (`DEM.rank`) are left out and named, unless none has any; Copy every mod puts them back. `S.copy` keeps the item for Back to the
  item, also over a reload.
- The Buy card adds "If one like it is for sale for less than ..., buy it instead", from the currency a finished one takes. The headline is "How to make it",
  never Vendor.
- Not tested: a jewel, desecrated or essence mods on the page (the engine planned a desecrated one).
- Not done: runes, quality and corruption outcomes are
  not copied. A base that does not drop white is not flagged.

## The unlucky case, and the craft log (28 Dec 2026)
- **The unlucky case** (`unluckyHtml` in `src/craft_app.js`, inside the call of Step by step): what is still to spend on a typical run, one in five and one in
  twenty, from the followed plan's own `comb` (`p50`, `p80`, `p95`; past the limit where the simulation cuts it off). Not shown under a Stop call.
- **The adaptive plan makes a call** (`trkCall`): with Real price finished typed, Keep going while `smart.left` is under what finishing adds over selling now,
  else Stop and sell or vendor. The box over the game and the headline read the same call. On an estimate it is as before: the cost only. With a typed price, a
  warning when the one in five run costs more than finishing adds.
- **The craft log** (`craftNote`, `renderCrafts`, `craftClick`; `S.crafts`, at most 60, this league's shown): Your crafts under More tools, added by `bind()`
  after Your price checks. `TRK` now carries `id`, `exp` (the plan's cost per finished item when following began) and `start` (the item's worth then).
  `trkCommit` writes the entry after every step, so nothing has to mark the end. Sold goes through `logPrice` as a sale, which is what corrects the estimates
  (the price checks did that already: the log is the way in from a craft). Costs are shown against the plans and judged from five finished crafts (over 1.5
  times or under two thirds), never fed back: currency prices are live, and the rest is luck.
- Not tested: the adaptive plan's Stop call and the warning on the page (no plan is offered to follow when it does not pay, so they only show mid-craft), a
  craft over several items, an example (left out of the log on purpose).
- Not done: the three figures count a replacement as another item like the one in hand, at its worth now: for the adaptive plan mid-craft the real replacement
  is an item like the first one. A sale of an item that is not rare is kept in the log but teaches the estimates nothing. A craft followed by copying in game
  (the box) is logged only if Step by step is on. No export.

## Weapons are priced by their DPS (28 Dec 2026)
`weaponDps` and `rawWorth` in `src/craft_app.js`. On a martial weapon (`DEM.kind` is `attack`, and the base has damage in `BASE_STATS`) the lines that change
its own damage are no longer points to add up.
- `dmgOf` reads a mod's text: added physical, added elemental or chaos, % physical, % attack speed (a "reduced" line counts against). `dpsOf` is the game's sum,
  (base + added) x (1 + increased) x 1.2 quality x attacks a second; a roll not known is the middle.
- `topDps`: the best physical and the best elemental DPS of the type, every choice of ordinary prefixes at perfect rolls plus the best attack speed, on the
  strongest tier 1 or 2 base. Runeforged, Runemastered and tier 3 bases are not the yardstick.
- The share of the best becomes points on a straight line (`WDPS`: `floor` 0.1, `top` 24.2), fitted to what the old sum gave a weapon with every damage line at
  T3, T2, T1 and perfect. So the level did not move: such a weapon on the strongest base is priced as before. Elemental counts at 0.92 of physical and a mix of
  both at 0.9, as the old sum had them. The base tier factor is off for these weapons (the base is in the DPS). A weapon with no damage line is priced as
  before.
- What moved: the same mods on a weak base (131 to 0.5 div on a level 40 maul), one top line with nothing to multiply (lower), and a weapon on a tier 1 base
  that is not the strongest of its type (a Ruination Maul with every T1 line: 131 to 33 div).
- The page: `dpsNote` writes the DPS and its share of the best under a weapon's name. `window.gearBase` in `dashboard/live.js` hands `BASE_STATS` to the
  crafting page (it loads later: `topDps` remembers nothing until it is there).
- `local/tools/known/test_weapons.py` (about two minutes, real page, not part of a release): six weapon types held to what must be true of any weapon, the
  level, and the DPS worked out by hand. Run it after a change to `rawWorth`, `WDPS` or `BASE_STATS`.
- Not tested: a real weapon copied from the game, a Runeforged or Runemastered weapon (their base figures are far above the plain base's and were not checked
  against the game), a talisman, a trap.
- Not done: **`VAL`, `VAL_K` and `WDPS` are still assumptions**: no feed of rare prices exists, so only the player's own sales and listings move the level.
  Which mod to replace (`markValue`), the wanted lists and the targets still go line by line. Runes, the item's own quality, crit and a crossbow's reload time
  are not in the DPS.

## Armour is priced by its whole defence (2 Jan 2027)
`armourKit` in `craft_data.js`, asked by `rawWorth` in `src/craft_app.js`. Body armours, helmets, gloves, boots, shields and bucklers; foci stay with the caster weapons, line by line.
- **The defence:** (base + flat) x (1 + increased) for Armour, Evasion and Energy Shield, each by itself, with the rolls. Each is held against a good bare base of the same type (the middle one of its tier 1 and 2 bases), and the defences of a hybrid count alike. So a hybrid is set against hybrids, and a line for a
  defence the base does not have gives nothing.
- **Into points:** what that gives over the bare base is counted in units of one top % line alone. One unit is worth what that line was worth in the old sum, every defence prefix perfect what they were together, and it is straight in between, so the level did not move. Under 0.4 of a unit (`FREE`, our own figure) it is
  worth nothing, as low lines were. At most 1.05 of the best, as for weapons.
- **A mod with Life, Mana or Stun Threshold beside the defence** keeps that part as a line of its own (`keep`).
- **The base tier factor** fades as the defence makes up for the base (`baseK`); the lower demand for evasion pieces stays. A piece with no defence line, or a base without figures, is priced as before.
- **What moved**, on 300 made-up rares each of 13 types, before and after: the middle one between 1 and 1.3 times on every type. Up: flat beside %, and three lines together (a buckler with top flat Evasion 5 to 7 times: that line was not counted before, and it more than doubles a buckler). Down: one % line on a weak base,
  and flat alone on a body armour.
- **The page** says the defence at 20% quality and its share of the best under the item's name, as for weapons, and so does the box over the game.
- `local/tools/known/test_armour.py`: nine types held to what must be true of any piece, and the defence worked out by hand.
- Not tested: a real piece from the game, a Runeforged or Runemastered piece against its figures in the game.
- Not done: targets and which mod to replace (`markValue`) still go line by line. Runes, Runic Ward and block chance are not in the defence. Ornate Ringmail stands in the tier 1 list (`BASE_TIERS`) with almost three times the defence of the others, and one site says that it only drops as a unique: if so, it should not be
  named as a base to buy. A % line for a defence the base does not have still counts as a good mod, though it adds nothing (the data lets an armour shield roll one).

## Reading items (27 Dec 2026)
- A detailed copy (Ctrl+Alt+C) is read by each mod's name; a real one with two hybrids, fractured and crafted mods read right.
- A plain copy cannot always tell a hybrid from single mods. Under 95% sure (`SURE` in `craft_engine.js`, was 80%) the card, the drop verdict and the answer
  over the game say to copy with Ctrl+Alt+C. On 15,000 random plain rares 38 are still wrong without a word (94 before) and 21% get the warning (18% before). A
  magic item's name settles its mods (generated items only, not a real magic copy).
- The live dashboard's crafting data has no mod names (27 Dec 2026), so by-name reading only works in the Windows app.
- Not tested: the wording through "Watch items I copy" in the real app.

## Known items and known drops (27 Dec 2026)
`local/tools/known/`: fixed cases, beside the random ones in `local/tools/stress/`.
- `items.js` + `test_items.js` (two seconds, no browser): 25 items with the mods they really have. `test_units.py` runs it, so a release waits for it.
- `drops.js` + `test_advice.py` (two minutes, real page): 44 drops with the call each should get, two sets of three that have to read the same whatever the element (`same`), and one that may not depend on the item before it (`first`). Like every check in this folder it runs on GitHub
  on every push (`docs/data.md`, Checks on every push); by hand: `run.py`, or the one you need. Prices are fixed in `prices.json`; `--today` uses the current ones. Not part of a release: roll weights are refreshed there, and a close
  call that moved should not stop one.
- `test_weapons.py`: weapons priced by their DPS (their own section). `test_flux.js`: Void Flux, `test_astrid.js`: Astrid's Creativity, `test_openings.js`: Perfect Orbs to open with, `test_emotions.js`: Liquid Emotions, `test_bones.js`: bones after a dud and the Mark (their own sections).
- An answer the owner reports as wrong goes in here first, then gets fixed. Broken on purpose in three ways (names ignored, the old 80%, weak bases let
  through): each was caught.
- All of them are written by hand in the game's format. None is a real copy from the game yet: add real ones as they turn up, without a character name or
  anything else of a player's.
- **All low rolls is Vendor** (`lowRolls` in `craft_app.js`, and the same test in `judgeDrop0` for Sort drops): a rare with no good mod, worth under the sell
  line. Not while following a plan, with exact targets, made for yourself, or with a hidden mod to reveal. A middling item with no good mod that is worth
  selling can still be a Cheap gamble.
- **Omen of Putrefaction is never the advice**: listed last among the rerolls as a last resort, and `test_advice.py` fails if the headline, the verdict, the
  reroll advice or the answer over the game names it.
