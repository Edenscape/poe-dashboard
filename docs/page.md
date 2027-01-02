# The page

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## Room (29 Dec 2026)
A stored page file may be at most 256 KB; `build.py` says what is left, and `live_fold.py` what each file is as the live dashboard stores it. Measured 2 Jan 2027, room left: `craft_app.js` under 1 KB (shared parts go in `craft_data.js`, as `priceKit` and `wantKit` did), `strats.js` 274 bytes (it carries `quick.js` and `guide.js`), `more.js` 19 KB (with `craft_data.js`), `strats.css` 13 KB (it carries `font.css` and
`look.css`, the last without its notes), `strats_maps.js` 18 KB (with `high.js`), `main.js` 32 KB, `page.css` 37 KB. Every script is stored with short names inside its functions; the app keeps the long names. A new page's code goes in `src/` under `guide.js` (`build.py`) until now; `strats.js` is full, so it goes under `more.js` or beside `high.js`.

## One set of steps (31 Dec 2026)
The owner asked for it on every page.
- **Text:** title 34, heading 22, lead 17, body 15, caption 13 on a wide window (16, 14 and 12 for the last three under 1440px); 28, 20, 16, 14, 12 on a phone. The one figure on the Overview is bigger by design. The values are the `--fs-` lines in `pics.css`: write
  plain px and `build.py` picks the step. A page has one title; what stands under it is a heading.
- **Gaps:** 4 8 12 16 24 32 48 64. `python3 local/tools/steps.py` lists a margin, padding or gap that is not one, `--fix` writes the nearest. `/* fit */` in a rule leaves it alone: it is measured against something else (the page's frame, an arrow, the Back button).
- `test_units.py` fails on a gap or a size that is not on the list.
- A width worked out from gaps has to follow them: the gear picture on a phone counts seven (`--u`), and Playing for stands under five tabs (302px under `#top`).

## Light and dark (30 Dec 2026)
Settings > Look and feel > Light or dark: Match my device (the default), Light or Dark (`settings.look`). The dark look is as it was, compared picture by picture on every page.
- **Every colour is a pair,** `light-dark(light, dark)`, in one set of stylesheets. The browser takes the side the page's `color-scheme` asks for, inside variables too, so a part that has to stay dark needs only `color-scheme: dark`.
- **A pair with variables in it** (`light-dark(#fff, var(--x, ...))`) is left alone by the build, up to three brackets deep.
- **A new colour** is written as before, for the dark look: `build.py` gives it its light partner by what it is for (`local/tools/light.py`: a page turns pale, text dark until it reads at 4.5:1, a line or a bar until 3:1).
  A pair is never changed after that, so one that looks wrong is put right by hand. The same in both: write the pair twice. A unit check fails on a colour without one.
- **The light palette** was chosen by hand: page `#f8f7f9`, panels `#f0eff1`, ink `#1a171c`, two greys `#48444b` and `#5e5a61`, and white for what floats (menus, cards, tips, the Trying out bar) and for fields.
  The greys lean the way the dark page does (a touch of violet), not to cream: cream with a brick red is what every generated page looks like. Rare is gold, not olive.
- **`applyLook`** (`core.js`) sets it, keeps the choice in the browser (`poe2-look`, for the loading screen), puts `data-look` on `html` and sends the event `poe2-look` when the page turns. What is drawn, not styled, listens for it:
  the trees, the frost, the bars moved out of the page on a phone, the app's title bar.
- **On claude.ai** the page stands in boxes with a `color-scheme` of their own, and the frame sets `html`'s again: words followed the box, the page did not (30 Dec 2026, pale words on a light page). The last rules of `look.css` set it on `.pg`,
  `body` and the bars moved out of the page, with `!important`. A plain browser test does not show this: put `color-scheme: dark` on `#dash-root` and on `html`, pick Light, and look at the words; then the other way round. The loading screen there still follows the frame.
- **In a script,** a colour given to an element is a pair as text. A canvas cannot read one: `tone()` picks the side.
- **Accents** (`accentLight`): the same colour, chosen by hand for ours (`ACC_LIGHT`), darker until white reads on it for one the player picked. Ivory becomes ink, and Settings calls it Ink then.
- **The frost** in light is the same points made pale (`frPale` in `frost.js`) under thin veils; the sheet is thicker at its top, where it lies over the art. `frost.py` checks both looks.
- A picture in a `url()` cannot be a pair: the arrows on selects have a `[data-look="light"]` rule at the end of `look.css`.
- **The app:** `savedLook` and `windowsLight` choose the window's first colour, then the page tells it (`/api/look`).
- Looked at on the live dashboard itself in Chrome, with the game's pictures (30 Dec 2026), and in the app's own window (2 Jan 2027, `docs/app.md`, The window, tried by GitHub). Not tested: a real phone.
- Not done: the box over the game stays dark, as it lies over the game.

## On claude.ai: the frame (2 Jan 2027)
The live page was looked at in his Chrome: every page at 1920 or 1400 wide in dark, the menu's pages and a character's in light too (not Strats), and the menu's and a character's pages at 568 wide in dark (not Try, nor the pages inside Craft and Strats). What only shows there:
- **A strip round the page**, about 24px on every side, inside the box that scrolls. `gnFit` (`src/more.js`) measures it when `DASH_LINK` is set (only the live dashboard has it), and `.on-claude` (end of `look.css`) takes it back: on top everywhere, so the foot of the menu is on screen; at the sides up to 860 wide, so a phone has its whole width.
- **The page is narrower than the window.** A width worked out from `100vw` runs off it: the gear picture did, on a phone. Use `--pw`, the page's own width.
- **Claude's own buttons** float over the foot of the page (Ask Claude in the middle, a round one at the right). The tree map's weapon sets, small map and zoom, and the row under the Atlas map, stand 64px higher there. At phone width in a browser they lie over the bar at the bottom (Craft, or Try): not ours to move, and not known for the Claude app on a phone.
- **What is hidden is not drawn when data arrives:** an open farm kept the typed-in hourly figure until it was opened again. `dash.onData` at the end of `strats_maps.js` puts its header right.
- To try it without the live page: put `.pg` in a box that scrolls, with 24px of padding on a box between the two, and set `DASH_LINK`.
- Chrome there can be narrowed to 568, not to 390, and only when its window is not maximised.
- **Dates** are `en-NZ` everywhere (1 Jan): with no language given, his Chrome wrote Jan 1 beside it.

## One view: one version of each page (29 Dec 2026)
Agreed with the owner on 29 Dec 2026: one version of each page, Simple's layout with the depth closed on the page. What only repeats something else is deleted,
not folded, and a pro gets one button a page that opens every closed section (`.ov-all`, `data-all` is the tab; in `overview.js`; Strats has its own, `docs/strats.md`). Every page is done, and the
Simple / Details switch, `svSimple` and the `.sv-on` rules are gone. An old `settings.view` may still be stored: nothing reads it.
- **Settings** (1 Jan 2027) is one column: Trade (budget, sellers, Worth selling from), Look, In game (the app only), Help, then closed sections: Setup, Updates and backup, Saved data, What's new. No Open everything: they have nothing to do with each other.
  With no budget saved, the row says what searches use until there is one (`tiers_note`). Worth selling from is Crafting's own line (`econ.sellmin`), not a second one. Taken out as nobody needed them: start page, spacing, pictures, game terms, and on a character its accent, the tab it opens on and hide done (done is always folded).
- **Home** lost only Price alerts (`price_alerts`). It never showed: a part with `hidden` is not drawn, so its prices were never asked for. Made to work, it listed what Best buys lists.
- **The page** is `.up1` in `index.html`, styles near the end of `look.css`, rows in `src/upgrades.js` (bundled in `guide.js`): the plan, the budget, the next step by itself (`up_next`, with the page's one
  filled button and the plan's progress), Sort by beside Check an item, the two lists without that step (`sv_ups`: the one that holds the step after it is first, `treeFirst`), Best buys, then closed: What top
  players use, and Everything that was checked (the areas, every idea, every slot, passives by gain a point). When all steps are ticked, `up_next` says so and offers Analyse again.
- **A row** (`quietCard`, on the Overview too) is the name, what it does, the most to pay and a short reason (`shortWhy`: the full one stays under How and why). How sure it is shows only where it is
  unsure. Unsure ideas and passives outside the plan are closed under the lists, with their count: the owner was asked whether they should stay open and has not said.
- **Best buys** (`buys`, `buyRow` in `guide.js`; `budgetPlan` in `extras.js`): one row per idea that costs divines, with all its searches. The picks that fit
  the budget together, then the rest (closed). An unsure idea and a free step are not in it.
- **A typed price** is saved by the upgrade's words (`buyKey`), not its number, and `costOf` uses it everywhere: cards, picks, the Ask box. Older ones
  (`main:3:0`) are left out, as they could land on another idea after an analysis.
- **How and why** on a plan step ends with the boss DPS and EHP once it is done (`runLine`, from `c_ladder`).
- **Gone:** the calcs `roadmap`, `roadmap_sum`, `c_ladder_gear`, `c_tiers`, their drawings (`rm_*`, `tier_*`, `budget_*`, `gear_ups`, `tree_ups`), Best single
  buy, and Check an item on the Overview.
- Not tested: whether a search finds what a row asks for.
- **Overview** (`src/overview.js`, a part of `guide.js`; styles at the end of `look.css`): the headline, `ov_steps` (the step to do first and the rest of the plan; The Overview's first screen, below), `ov_weak` (only a
  failing check that neither of them says), `ov_figs` (one row), then closed sections. The few words beside a section's name are `OV_META`; one
  that gives null hides its section.
- **A hidden part may not be drawn again when its data comes,** so what is there at all is settled in `ovShow` (on every change of data), not in a drawing.
- **A weak or fair area** (Everything else, `areaBox`) links to the step that helps it most (`weakFix`), in place of the Weak spots list. A risk a check already flags is left out
  (`riskSaid`). Bosses with the same figures are one row.
- **Gone from the Overview:** the headline cards (`kpi_*`), At a glance, the plan's cards (`do_next`), the budget question (Upgrades and Analyse ask it), Copy a
  build summary (it is under More), the short forms of the mapping score and Waystones, and the Passive points table on the tree. The old names of sections in a
  saved arrangement are still read (`OV_WAS`).
- **Found and fixed:** After your plan rose when a step was ticked off. Two causes: `rest` in `c_live` added every gear and passive idea instead of the plan's
  steps; and `live_run.py` wrote its result as a merge without deleting what the last analysis had, so gear rows kept old passives and old slots. It deletes
  them now, as `finish.py` did; until the next analysis `lvOwn` in `live.js` drops what does not belong to a row. A leftover it cannot see is a `with` or `r` on
  a row that has none of its own.
- Not tested: a real save by `live_run.py` (only a made-up one).
- **Gear & skills** (`src/gear.js`, a part of `guide.js`): the gear, the item card, What to change (`gear_next`: a few words a step, a press opens it on Upgrades), the skills,
  How to play it, then Stats, The biggest hit and How often each buff is up, closed (`OV_META` in `overview.js` has their few words).
- **One answer a slot** (`slotBest` in `extras.js`): the plan's step for it, else the best idea left. The badge on the square, the card (`gearStep`) and the list all say the same;
  an idea outside the plan says so, and why (`whyNot`). It was the biggest gain of any idea before.
- **Passive tree:** each recommended change is a row with its gain, Done, and How and why (`tm_plan_msg` in `tree.js`). The cards under the map are gone: Upgrades has them.
- **Which tree it opens on** (`tmAuto` in `gear.js`): Recommended while something is left to change, else Current. A press stands until another character or a newer analysis, and nothing
  moves while the tab is open. On a phone Recommended leaves out the weapon sets and the search.
- **Marks on Recommended:** only when they take more points than there are, since the tree is then made from a wrong one.
- **Try changes** and its bar are there for everyone. The plan's steps come first, in its order; every other idea is closed under them.
- **Gone:** the Main skill block in Stats (it repeated boss DPS, with an older figure), the flag and second search on the item card, What to change and Passives to change as full cards.
- Not tested: a build with a step that moves passives between weapon sets or opens a locked one, in the new rows.

## One next step, and what it rests on (31 Dec 2026)
The owner picked five ideas from mockups and asked for all of them. This one is `src/lead.js`.
- **One step, the same on every page** (`window.leadUp`): Build (`bd_step`), the picked row on Upgrades, and Home. Home shows the gain the character's page showed last (`nowKeep`, `next`), so the two never differ.
- **What it rests on** (`restsOn`, `restLine`): a word (Sure, Worth trying, Unsure, They disagree) and up to three short facts, a green dot for what speaks for it, amber against, grey for what cannot be said. In a list a plain "Measured on your build" is left
  out: a line every row has is not read. Sure needs a measurement and half of top players.
- **What Path of Building cannot read** comes from `UNREAD` (`build.py`, from `analysis/references/unread.json`), so analyses from before have it too.
- `Survival is your weakest side` says where the build is thin and no longer what to do next: that is the step's job alone.

## Search (31 Dec 2026, redrawn 1 Jan 2027)
`src/jump.js`: Ctrl+K, or the glass at the foot of the menu, finds a character, a page, a farm (`StratsKit.farms`), and of the character on screen (else the last one) its skills, supports, open steps and every keystone or notable. Each has its picture. Exact starts first, then the start of a word, then anywhere in it; from three letters also
what a passive says. Ctrl+Enter, or the line at the foot, asks instead. A character whose page was not opened yet is read from what is saved of it. Not on a phone: there is no key for it there.

## Passives that differ by class (31 Dec 2026)
The game swaps some passives near a class's start: one spot is Remorseless for a Mercenary and Guts and Glory for a Duelist. `treemap.json` has the Duelist's. `forClass` in `src/core.js` puts the right ones on the tree of every other class, from
`local/data/class_nodes.txt` (`local/tools/build_ids.py`). `treepath.as_class` does the same for the analysis and the levelling plans. Before this a character of another class, and 51 steps of the ready plans, could name a passive the player does not have.

## The frame of a page, and a character's pages (1 Jan 2027)
Built from the owner's canvas (see The desk). On a PC (from 861 wide) a page is a frosted column beside the menu and the page itself.
- **The column:** `--side` is its width, 0 on a page without one (`look.css`, search "--side"). `#view-char[data-at]` says which tab is open (`selectTab`); each tab's column is an aside `.bs[data-side]`, with the name (`#top`) and the tabs standing over it by `--fr-top`. A levelling plan, the Atlas and a character with no analysis draw the same column with `::before`.
  The column is only colour (`--frost`): the picture of the class is on Home alone. A tab's opening movement would hold an absolute panel in place, so such a tab has `animation: none`.
- **Build** (`src/build.js`): the gear in the column with the plan's numbers on it. Beside it the step to do next (`bd_step`), or the item pressed: what it should have (`bd_item`, Look for) and its card. Then a line of divines (`bd_money`): the slider picks the steps that give most for that much (`bdSets`, a knapsack over the plan's measured gains, so a sum of parts and marked as one). The old Gear tab leads here.
- **Upgrades** (`up_list`, `up_side`): one list in the plan's order, or by DPS or EHP when that heading is pressed; the row picked stands beside it with the search, Done, and How and why. Both ask `ulNow`, and a thing to fix first is known by its words (`ulId`): all of them have the rank `fix`.
- **Try** (`src/skills.js`: `trySet`, `try_slots`, `try_gems`): changes switched on in the column, what they come to together beside it, and Paste an item. The bar sticks at 16px from 861 wide and at 58 under that: it has to be less than where it stands by itself (31), or it lies over the row below it.
- **Skills** (`skList`, `sk_side`): the skill picked in the column with its supports and what each is worth, the others, Spirit and the order to press them beside it. The build code says what is in the sockets; in a code without gem ids (made by hand, as the sample's) the first gem is the skill and the rest its supports (`parseProfile`).
- **Tree:** the changes in the column, the map over the whole height. The weapon sets are a box in the map's corner on a PC and a row under the map to 860 wide. In one visit, step by step is open on a PC.
- **Playing for** is in the character's own Settings now, no longer beside the tabs.
- **The headline** of where the build stands (`coach`, `bigOf`, `scaleBox`) is on Build under the plan: one figure for the area `standing()` names, its scale ends at the boss slam when the analysis has one for that kind of hit, else at twice the aim. The size of the figure is worked out (`--hl`).
- **What to do first** (`nextSteps`) has one rule more (`hitStep`): with nothing broken and no resistance short, a physical hit under 70% of its aim puts the step that raises it most first (1% or more, from `live.ups`; it needs a picked plan). The plan keeps its own numbers, so it can be step 8.
- **Gains are plain, a loss is red** in every list. A new list uses `gainTag` and needs nothing more. The plan's gains were measured in its own order, so a step done early can give a little more or less than its row says.
- **A character with no analysis** (`basic_view`, only the live dashboard has them): its gear in the column too.
- Not tested: a phone in the hand, Text size, a build whose worst hit is not physical.

## Back (30 Dec 2026)
The owner asked for one, on phones first and then on a computer. `src/back.js` (in `main.js`), `#nav-back`.
- **What it goes to:** the place before this one: the page, the character and its tab, a page inside Crafting (High-end items, Bases to buy, Sort drops, Loot filter), the list behind a farm or the picker behind a plan, at the height it was left. With nothing before it, Home. Home empties the list.
- **How it knows:** it watches which pages, tabs and inner pages are hidden, so a new way to move needs nothing. A new page inside a page does: a line in `BK_IN`, or `window.backCheck()` as in `level.js`. Two moves within 0.2 s are one press.
- **Where, on a computer** (from 861px): in the menu, in the place the logo has on Home, so the menu under it does not move. `put` moves the button when the window changes between the two.
- **Where, on a phone:** round, frosted, fixed at the top left and out of the page's frames, like the bar at the bottom. A page's title stands beside it (`look.css`): a new page's title needs the same line.
- On a character the name is the switch, as on a computer. The pill with the name is only on the tree.
- Tabs count as places. Things opened over a page (a card, a menu) do not.
- **No hover cards on a touch screen** (`more.js`): one came up by itself after a tap, for whatever then lay under the finger.
- Tried in WebKit as an iPhone 15 Pro. Playwright's WebKit can be installed here: `python3 -m playwright install webkit`. Use it for anything on a phone: Chromium showed none of the picker's faults. Not tried: the live dashboard in the Claude app.

## Show me around (30 Dec 2026)
`TOUR` in `src/more.js`, styles at the end of `page.css`. Settings > Help, and by itself on a first visit (the character part when the first analysed character is opened).
- **It opens the real pages.** A step is its page or tab, what it points at, a heading and one or two short sentences. A new page, or a renamed button that a step names, needs its step looked at: the words are typed in, nothing checks them.
- **Which steps:** `tourStart`. With an analysed character (the one used last, else the sample) its tabs are in it; with none at all it ends on Add a character. A step whose part does not come up within 1.2 to 3 seconds is left out.
- **What it points at** is a list: the second is taken only when the first has not come after 0.9 s. Pick something under half a screen high, so that the words fit under or over it (beside it on a computer).
- **Where it lands is measured** (`tourPin`): the live dashboard's frames put what is pinned 16px lower than the app does, and Text size stretches it.
- **Back:** the whole walk is one move (`window.backHold` in `back.js`).
- **On the app's first page** (2 Jan 2027) it begins there (`first`): its two steps on Home had nothing to point at any more, so after six seconds it went to Craft, and Skip left a new player there. Skip now goes back to Home when it began there.
- Not tested: a real phone.

## The loading screen (30 Dec 2026)
`local/boot.html`, for the app and the live dashboard (`live_fold.py` puts its styles at the end of `page.css` and its shapes at the top of `index.html`). The owner asked for the logo first, then a skeleton that stays a little.
- **One clock, all CSS:** the logo draws itself (0 to 0.7 s), moves to its place in the menu (0.8 to 1.34), the skeleton comes up (from 0.96) and stands until 2.1 s at least (`BOOT_MIN` in `src/motion.js`, which takes the screen away once the characters are
  drawn). On a phone the menu has no logo, so it fades where it is. With reduced motion there is no wait and no movement. It goes by itself after 14 seconds if no script runs.
- **The app** shows it at `/start` and again on the page: `--d` carries the clock over, so the logo is not drawn twice. A refresh in the app has no wait.
- The grey shapes are Home's since 1 Jan 2027, laid over it at 1536 and 390 wide.
- Not tested: the app's own window (the swap from `/start`), a slow phone.

## The track record, where the advice is (29 Dec 2026)
All in `src/record.js` (in `guide.js`); styles at the end of `look.css`. What it reads is made by `track.py` and `moved.py` (`docs/analysis.md`).
- **One line under the three plans** (`adv_rec`, `rcLine`; nothing while no upgrade could be judged), with See each one to the Overview's Progress (`trackBox`, on `window`: `main.js` calls it). Our own figures: under 5 upgrades is too
  few to judge (`RC_FEW`), and a middle miss over 10% says the gains are rough (`RC_ROUGH`).
- **What became of the last plan** (`up_moved`): closed, with the counts beside its name (done, still good, dropped, new, moved); the same sentence is in the card's fold (`movedLine`). Dropped comes first, then still good
  but not in this plan. An analysis from before 31 Dec 2026 shows Why the plan changed there, as before.
- **How it felt** (`felt_ask`): asked on the Overview for one upgrade at a time, the last one ticked off, else one the analysis found in the build. Better, Same, Worse or Skip, saved in
  `chars[<id>].felt` under the upgrade's words, the last 60. Each can be changed in the record. It is in no figure.
- Not done: the Ask box knows nothing of the record. What was felt is not used to choose anything.

## Refined look (29 Dec 2026)
- **Styles** are in `dashboard/look.css`, loaded last (folded into `strats.css` on the live dashboard). The colours are
  variables in `pics.css` (`.pg.pg`), where the rules it replaced were taken out. Dark greys written by hand in the older stylesheets were moved to the page's
  hue by a script.
- **Font:** `font.css` holds TeX Gyre Heros, a free Helvetica (Windows has none and would show Arial), in 400 and 700 only. `--font-anthropic-serif` points at
  it too, so item names are Helvetica.
- **Frost:** `src/frost.js` (in `guide.js`). `FROST` is 8 by 6 points for each class, made by `local/tools/frost.py`, which stops if text over any of them falls
  under 4.5:1. Run it when `class_art.py` makes a new sheet. The menu keeps the last character's colours on the pages without one (`localStorage` poe2-frost).
- **The column:** The frame of a page, above. `--fr-top` is measured, so the tabs follow whatever stands above them. The computed height is read, not `offsetHeight`,
  which counts Text size twice.
- **Phones** (860 wide or less, the end of `look.css`): the same `.fr` is a band across the top, behind the menu, the character switch (`.nj-crumb`, now on the menu's row) and `#top`.
  `--pt` is the height of the art (196px, 132 on a phone on its side), `--fr-top` the measured height of `#top`. On the Passive tree, where `#top` is hidden, only a strip 68px high is left.
  The bottom bar (640 or less) takes `--frost` too: it is moved out of `.pg`, so `frSet` puts the colours on the `html` element. On Crafting `#p-item` has the band once there is an item.
- Not tested: a real phone (a browser at 340, 393, 768 and 852 wide only), Text size on a phone.
- **Every page has it** (29 Dec 2026): "Every other page in the refined look" at the end of `look.css`. The rules for a new part: no box, no lines between rows (Lines, pills and buttons, below), no tile behind a picture,
  one of a few is marked by a 2px accent line and bold (`.nj-fsw`, `.tm-btn`, `.tm-set`, `.fm-seg`, `.st-seg`, `.nj-logf`, `.pl3-b`, `.st-goal`), a badge is a word in its colour. Filled on purpose: Playing for on the
  glass, the switch on the tree map, the gear squares and the Temple board.
- **Calmer colours:** the weapon sets and Take or Refund first on the tree (`TM_COL` in `tree.js`, and by hand in `page.css`), the Spirit bar (`SEGCOL` in `core.js`), the Temple's rooms. The accents a
  player can pick in Settings are as they were.
- **An empty slot's rare** shows a plain base of its kind (`SLOT_PIC` in `pics.js`).
- **The box over the game** (`app/clip_draw.go`) has it too: `docs/app.md`.

**Lines, pills and buttons** (29 Dec 2026, last block of `look.css`): the owner asked for less of what makes pages look machine-made. Rows are held together by space. A line only starts a new part of a page, or
belongs to the game's item card and to tables. One filled button a page, the next step's: while it shows, Analyse beside it is outlined. A small action is an underlined link, a pill is for a choice or a
form's button. No squeezed letter spacing. A new list follows this: give its rows no `border-top`. Not tested: a real phone.

## Guidance: where the build stands, how sure, how to do it (29 Dec 2026)
Guidance comes first, for beginners and pros alike (the owner's word). It works on analyses that exist.
- **`src/guide.js` and `src/motion.js`** make `dashboard/guide.js`, a file of its own: `live_fold.py` puts it at the end of `strats.js`, as `more.js` has no
  room on the live dashboard. What other files call in it is on `window` (`guideCard`, `coachBox`, `craftWhy`), and each call checks that it is there.
- **Where the build stands** (`standing`, `coachBox`): Damage and Speed from the mapping score (75 strong, 55 fair), Survival from the biggest hit against its
  target, Resistances from the checks. The bars are ours. `planFit` offers another plan only when Survival is what to fix and the plan followed takes EHP off,
  or Damage is and the plan is Survival. Not on a quick result, and Damage has no word while playing for bosses.
- **How sure** (`sureOf`): 3 dots measured and used by half of top players, 2 measured, 1 `unsure` or `clash`. For an analysis from before the `unsure` field,
  `doubtOf` in `core.js` reads it from the text the analysis wrote (a buff counted as always on, part of a gain an estimate). A step of the plan can carry the
  mark and keeps its place.
- **How to do it** (`howTo`): by kind of row (passive, gear, rune, gem, Spirit, corrupted). Refunds at the Hooded One, checked against 1.0 guides on 29 Dec.
  `whyLine` replaces the first sentence on a card when the analysis's own is about its method.
- **Why this** under Do this (`whyMove` in `craft_app.js`, the words in `craftWhy`): by kind of orb, only what always holds.
- **The Ask box** (`guideAsk`, called first in `aqAnswer`): how to do the step it just named, how sure that is, and where the build stands.
- **What does not work comes first:** short of an attribute or of Spirit is the headline before resistances (`broke` in `standing`).
- **Step by step:** `.trk-on` on the crafting page hides the plan's own copy of the move. The recommended tree has a colour
  key (`.tm-key`).
- **Why an idea is not in the plan** (`whyNot`, `shortOf` in `guide.js`): read from the sentences `autoplan.py` writes and from the plan's own steps; a unit
  check fails when those sentences change. A step the plan dropped because it lost is read from the plan itself (`lost`). Nothing is said when none of these explains it.
- **Next levels** (`levelUps`, in `coachBox`): ideas paid for by points from levelling, best per point for the plan followed. None that is unsure or leaves the
  character short.
- **How to do a crafting move** (`craftHow`, drawn by `howMove`): by kind of orb, checked against 1.0 guides on 29 Dec. Only the move itself, as the owner
  wants. The fold stays open once opened (`HOW_OPEN`).
- **Home and Overview agree** (`nowKeep`, `nowOf`): the Overview keeps its figures in the browser with a mark of what they came from; the card shows them while
  the mark holds, else the analysis's.
- **Paste an item** (`aqItem`, `aqStep` in `live.js`): on Try. `aqStep` holds it against the plan's step for that slot. The
  biggest physical hit comes from `c_defence` (`physNow`), as everywhere else. The PoE2 trade site has no copy button of its own (add-ons only), so the page
  says to copy the item in the seller's shop; that was not tried in the game.
- **One visit to the Hooded One** (`treeOrder`, called from `tm_plan_msg` in `tree.js`): refunds by name, then picks per weapon set. Not shown when a change
  moves passives between sets or opens a locked one.
- **No trading** (`howTo`): gear steps say how to find or craft the piece. `guideCard` also takes the analysis's notes on its own searches and caps off the
  card.
- **Progress** (`guideProg`): once a step is ticked, the next step says how many are done and about how much of the plan's gain that is.
- **A bone is counted** as a hit or a miss when its hidden mod is revealed (`moveDone`).
- **Motion:** only after a press, never on load, off with the system's reduced motion. A list is often drawn twice for one press, so a moving step hands its
  movement to its new copy (`mvAct`).
- Fixed on the way: the card on Home showed the gain before the plan; a lost notable's text was cut inside a line (`whole` in `autoplan.py`, from the next
  analysis on).
- Not tested: a whole new analysis after the change to `whole`, a real analysis of a build with a strong or an uncapped side in the panel (made-up figures
  only).

## The desk: menu, Home and the point to spend (1 Jan 2027)
The owner's redesign, picked on a canvas ("Exile Desk redesign" in his artifacts), built whole on 1 Jan 2027. `src/desk.js` (in `guide.js`), styles under "The desk" in `look.css`.
- **The menu** holds Home, Build, Skills, Tree, Craft, Strats and Settings. Build, Skills and Tree (`data-desk`, `deskGo`) open the character on top of Home, or the open one. On a PC they are therefore not among its tabs (`deskMark` says which is lit); on a phone the tabs at the bottom keep them.
- **Names are one word** where one will do: Tree, Craft, High-end, Bases, Sort, Atlas. These notes still use the long ones (Crafting, High-end items, Bases to buy, Sort drops, Passive tree).
- **The first start** (`welcome` in `local/app.js`, only the app): one page with the code to paste, a saved build, the sample, a new character, or just crafting. A pasted code goes through Add a character as before.
- **Home:** the character on top (`home_hero`: `heroChar` is the card pressed, else the one used last, else the sample) with its next three steps, a card for each (`homeCards`; the first press puts it on top, the second opens it), then Paste a drop (`#desk-drop`, goes to Craft) and the farm that pays most
  (`KIT.top` in `strats_maps.js`). New figures can redraw the top at any moment: a name being typed and an open More stay.
- **A point to spend** is the plus in a gold ring the game uses (`ptMark`, `--gold`): on Tree in the menu, on the card, over the map and on the way to the next passive (`ptNodes`, drawn by `treemap.js`). `sparePts` counts level - 1 + 24 less the points of the last analysis: nothing under level 65 or once the code has changed.
- **Craft with no item** shows each kind of item as a picture (`.gk`): a press sets the two lists under it.
- Not tested: a point to spend on a real character (none had one: tried with a made-up count), a phone in the hand, a non-ivory accent.

## The next three steps (28 Dec 2026)
What the Overview and a character's card name as next is not simply the first of the plan.
- `nextSteps` in `src/characters.js` (used by `topSteps` in `src/overview.js` and by `cardNext`, the Next line of a character's card): a failing attribute or
  Spirit check (`fixOf`, status `bad`), then the open step that gives back the most missing Fire, Cold and Lightning Resistance (`resGain`, read from the step's
  own words; 10% short or more), then the plan in its order. A passive that needs points from levelling, or a step whose `needs` are still open, waits. New code
  since the analysis: step 1 is Analyse.
- A fix has no upgrade row. Done on one is saved under its text ("Get 45 more Intelligence"), so another figure brings it back.
- The Overview, the Upgrades tab and the table show the plan's numbers (30 Dec 2026).
- Not tested: a picked plan (DPS, EHP) with something broken.
- Not done: Chaos Resistance does not count as missing resistance here.

## What a running analysis already knows (31 Dec 2026)
The page waited for the whole result. It now shows what is known: the build's own numbers, then the plan.
- **From the scripts:** `early` in `progress.json`. `ahead.py` (`EARLY`) writes the main skill, boss DPS, EHP and what counts as up on a boss once the build is checked; `autoplan.py` adds the plan (`plan.steps`: name, what it costs, DPS and EHP) once it is chosen
  and stacked. Two real runs on two cores: the numbers after 20 and 60 seconds, the plan at 61 and 60% of the time (212 of 345 s, 148 of 248 s).
- **Only what the result will say too.** What gains while the build is still being measured can drop out of the plan again, so nothing is shown of it. `local/tools/test_auto.py` fails when a step or a number shown early is not the one of the result: both runs had every step the same (15 and 9).
- **On the page:** `runBox` in `src/whatif.js` says what it is doing, how long is left and the four parts, the first with the build's DPS and EHP, the second with how many are measured (`APP_AHEAD`); Stop stands under it. Then `src/early.js` (`an_early`) with the plan once it is chosen. Reasons, trade-offs, searches and what-ifs come with the result, and it says so.
- **The live dashboard** shows it when the Claude that runs the analysis copies `early` over (`analysis/SKILL.md`, Progress). It says there that a step may still change, as Claude goes over the plan.
- Not tested: a run on a real PC, a refresh, the live dashboard with a real run.
- Not done: Home only has the bar. The first run on a PC still waits for the tools to download (about 600 MB) before any number; the quick result is there meanwhile.

## The quick result, and tap to explain (28 Dec 2026)
Both came from the list for new players.
- **Quick result** (`dashboard/quick.js`, the app's basic check). `window.quickPanel(id, code)` is drawn by step 3 of Add a character and by the page of a
  character with no analysis, in the app and on the live dashboard: figures from the `<PlayerStat>` lines, up to three steps from `nextSteps`, and what is fine.
  No prices or searches, since a budget may not be set. `runBasic` (app only) still saves it as the first analysis, now from Open its page. Players read "quick
  result"; the code still says `basic`.
- **Terms** (`src/terms.js`, `GLOSS`): words found in the page's text, underlined with the CSS Custom Highlight API, so nothing is added to the page and no
  drawing knows of it. Once a panel; not in headings, links, buttons or anything with a pointer cursor (`GL_NOT`). To add a term, add a line to `GLOSS`: longer
  phrases first. Settings > Explain game terms saves `terms: 'off'`.
- `live_fold.py` puts `quick.js` at the end of `strats.js`, as `more.js` had no room there.
- Not tested: a real build code with its own numbers.
- Not done: a keyboard cannot reach an underlined word (What the words mean, under Overview, lists them all). A browser without highlights shows no underline,
  though a tap still works.

## Pictures (31 Dec 2026)
Every picture is kept at the size the game has it, as a phone draws three points to a pixel. Before, gear was cut to 108 by 168, gems and passives to 52, currency to 60 and class art to 320, and all of it looked soft there.
- **Sheets** are 1120 square, quality 85: `art.py` (gear and uniques, 57 sheets; currency, 3) and `skill_art.py` (gems 88, passives 128 or 64, runes and map items up to 108; 23 sheets, one size of picture to a sheet). A sheet is about 250 KB, three times what it was;
  a page loads only the sheets it shows.
- **Class art:** one file each at the full 1050 (`local/art/class/<place>.webp`, `ASC_SHEET.big`), so a page loads one picture and not all 37. The old sheet of 320 stays for the small round faces (`ascArtHTML(asc, cls, true)`) and for `frost.py`.
- **As sharp as they get:** rings, amulets and currency are about 100 pixels in the game's files and 120 passives are 64, so the largest places on a phone still stretch these, by up to 2 times.
- **Names without a picture:** only Silver Wolves Heirloom (its picture is not in RePoE's export). A unique the export does not name yet gets its picture from the file name in its poe.ninja icon address, and a name the game dropped keeps its old one.
- The sheets from before 31 Dec 2026 are still stored on the live dashboard, unused.

## Gear picture and item card (29 Dec 2026)
`renderGear` in `src/core.js`; styles in `dashboard/page.css` (weapon sets, empty slots), `dashboard/look.css` (item card) and `dashboard/pics.css` (sockets).
- **Item card** (29 Dec 2026, from a picture the owner sent, in the refined look: his words, "adapt to my style", so no filled band and no boxes): `showDetail` in `core.js` builds `.nj-th` (name
  and base in the rarity's colour, `--rc`), `.nj-tbody` (`.nj-props`: type, quality, figures, item level, then Requires; the mods; `.nj-tstate`; the key; the item's picture, `.nj-tart`), then
  `.nj-tfoot` for what the dashboard adds. Styles: the end of `look.css`. `window.gearClass` (`dashboard/live.js`) words the type from the base's tags in the mod tier data.
- **A mod's row** (`gearMods` in `live.js`): on the left R for a rune, C for crafted, or the tier, red for a prefix and blue for a suffix, with a bar for how far it rolled in its tier (`gmRoll`; gold at the
  top, none when it cannot roll or the item is Sanctified; a unique has the bar alone, from the code's `{range}`). On the right the rune that gives the line (`gearMore` in `more.js` matches the line with
  the game's text for each rune) or an abyssal bone on a desecrated mod: the bone for that kind of item, not the one that was used, which the code does not say. A newer build code says prefix or
  suffix (`sd`), and `gmExplain` keeps to it. Bonded lines are grey.
- **Requires:** the attributes come from `BASE_REQ`, in the same packed string as `BASE_STATS` (`base_stats.py`), less any reduced Attribute Requirements. Checked against the owner's picture: Utzaal
  Cuirass, level 75 and 121 Str. Not checked: a unique that changes what its base needs, a base with a reduction.
- **Underlined on the card only:** Quality, Armour, Evasion, Accuracy, Rage, Elemental Damage (the fifth field of a `GLOSS` line, `src/terms.js`).
- Not done: where the item drops (the picture had Source): no data for it here.
- **Damage and defences on the card:** `window.gearProps` (`dashboard/live.js`) gives Physical Damage, added elemental and Chaos damage, Critical Hit Chance,
  Attacks per Second and Reload Time for a weapon, Block chance, Armour, Evasion Rating and Energy Shield for armour, and Spirit for a sceptre: (base + added) x
  (1 + increased) x (1 + quality), from the item's own lines (`gmLines`), Bonded lines left out. A figure the item raised is blue (`.v.aug`). The bases' raw
  numbers are `BASE_STATS` in `live.js`, one packed string written by `local/tools/base_stats.py` from RePoE's export, with reload time and Spirit from Path of
  Building's base lists, which is also where the rules for block (rounded down), Spirit (no quality) and reload time come from (1675 bases; `--check` says when
  it is out of date; run it after a patch). Checked against the owner's screenshot of the game (a Giant Maul: 600-974, 5.00%, 1.08, all three exact). Not shown:
  range, Runic Ward on a base that has it. Not checked against the game: armour pieces, block, Spirit, reload time, an item with elemental damage, a Sanctified
  item, a unique whose own lines change its base figures in a way a rare's cannot. The game's own font (Fontin) is not used: it would have to be built in.
- **Catalyst quality and magnitude mods** (owner's report, a ring in the game): `gmScale` in `live.js` gives each line a `show`, what the item reads: rolled x
  (1 + catalyst quality on a line with its tag + every "...Modifier magnitudes" line that names it), rounded down. `t` and `v` stay as rolled, for the tiers.
  The card draws `show` and "Quality (Cold Modifiers)" (`window.gearCatalyst`); `lvItemDelta` sums the worn item's lines through `gmShown`, since
  `analysis/scripts/live.py` writes them down as rolled (its lines are also what `--remove-mod` is given, so they were left alone). Checked against the game on
  that ring: 16 > 23, 35 > 44, 44 > 64, implicit 24 > 28. **Replacement searches** (owner chose a warning, not a stricter search): a gear step's search keeps
  two lines at 85% of what rolled (`keepers`), so on such a piece it asks for less than the piece gives (35 where it reads 44). `gaps.raised` (the same rule as
  `gmScale`, with a known answer in `test_units.py`) finds those lines and the row in `autoplan.py` adds a sentence to the trade-off with both figures. The
  search is unchanged. Not tested: a full analysis of a build with such a piece. Not looked at: the crafting page on a pasted item with a magnitude line, a
  "reduced" or an "Implicit" magnitude line, a jewel.
- The card stays beside the gear from about 1340 wide (measured beside at 1400, under at 1280): the gear squares are 45px from 961 to 1700 wide (Stats 310px
  from 1440). Narrower than that it sits under the gear, as before, up to 440px wide.
- Weapon sets: serif numerals, the set's colour as a line under the one in use. An empty slot is drawn with the slot's outline (`GHOST`).
- **Quiet squares** (29 Dec 2026, the owner's pick of four, with squarer corners: 4px): no outline; the fill is the rarity's tint, a red diamond is corrupted, a ring is the item on the card. The two
  biggest open gains among the worn pieces show their figure (`topGain` in `live.js`; a jewel shows its own when it is as big), the rest a green dot; the figure is in the square's tooltip and name for
  screen readers, and on the card. `.nj-gkey` under the picture names only what this gear has. On a phone the picture fills the width. Styles: the end of `look.css`.
- Sockets: read from the item's `Rune:` lines, drawn in the tile's top left corner; an empty one is an amber ring. Pictures come from `SKILL_ART.item`
  (`local/tools/skill_art.py`).
- **Visual pass, same day:** fields are 16px on a phone (under that an iPhone zooms in), at the end of `pics.css`, with `!important` on purpose. Tick boxes 18px
  in the accent colour (`:where(.pg, .cr) input[type=checkbox]` in `page.css`, early, so the switches' own rule wins). 
  Temple Workshop tile darker (4.1:1 before). On a phone: Craft this, tree chips and crafting folds are taller. Found by a script that reads every screen for
  text under 13px, contrast under 4.5 and targets under 36px.
- Not tested: a magic or normal item, a jewel, an item whose base is not in the tier data (no type line then), the Text size setting.

## Passives marked by hand (27 Dec 2026)
Any passive's card on the tree (Current) has "I have this" or "I don't have this", for a build code that differs from the game.
- Saved on the character as `tree_marks`, text of `{code, have: {id: weapon set, 0 for all}, gone: [ids], attr: {id: Str, Dex or Int}}`. It is text because a
  write merges objects. The marks only count for the code whose hash they carry, so a new code starts clean.
- Page: `marksOf`, `treePlaces`, `haveUp` in `src/tree.js` (each map row has `taken`, `was` in the code, `an` as analysed); `markPlan`, `markSave`, `tmHave`,
  `tmMarks` in `src/treemap.js`; `lvMarks` in `dashboard/live.js` moves the headline figures at once, from what each passive was measured at alone. That
  estimate is low for passives that help each other: only the next analysis is exact.
- Analysis: `treepath.mark` changes the code before anything is measured (`ahead.py`); the result keeps the code as pasted, with `analysis.tree_marks` and
  `detail.tree_marked` (what they changed, so the page can take it back).
- `unlock` / `lockPlan`: an opener that is taken already can be the way in, so no second path is charged (it was 5 points where 3 do).
- Attribute passives ask which one was picked (`tmAttr`, first choice `attrShort`: least to spare); `treepath.mark` writes it into the code's
  `AttributeOverride`, without which Path of Building gives nothing. On a code with several trees the marks go on the one in use.
- Points: `tmPoints` in `src/treemap.js`. The most a build may have is level - 1 + 24, 24 in a weapon set and 8 ascendancy, or what the code already uses when
  that is more. The card warns before a mark, the line above the map after it (on Recommended only when it is more than there is).
- The basic check (`addMarks` in `dashboard/quick.js`) counts marks in passives, points and attributes (5 per attribute passive only, no other passive's
  attributes or resistances). Its points now leave out quest rewards and count only the fullest weapon set.
- Known: the headline does not move when a passive Path of Building drops (Aspect of the Sisters and what it opens) is marked as not taken after an analysis
  that counted it: nothing was measured for losing it.
- Not tested: a blank tree, a smart refresh after a mark.

## Undo on Done (27 Dec 2026)
`toast(msg, act)` in `src/qol.js` takes one button (`{ label, run }`) and then stays 7 seconds, not 4. `setDone` (`src/plan.js`) and `toggleGot`
(`src/extras.js`) show "Done: ..." with Undo; the folded done list keeps its own Undo. On a phone a toast with a button sits above the bottom bar and stops
short of the Ask button (`page.css`, `html.nj-barup .nj-toast.act`).
- Not tested: a failed save.

## Nothing waits that need not (1 Jan 2027)
On the live dashboard every question to the store or about the user is a trip to the server.
- **At the start** (`setupLoad` in `src/setup.js`): the loading screen waits only to hear whether this is the owner (`window.__dashSetup`). The ticks of the setup list, and the save that shows whether saving works, come after it. With 150 ms an answer: 334 ms in place of 838.
- **The user's folder** is asked for once (`userDir` in `src/characters.js`), and every save goes through `userDoc`: one trip in place of two (179 ms for 322). A failure is not kept. New code that saves for the user calls `userDoc(name)`, never `claude.use('user')`.
- **`maindoc` is read again** once the owner is known, only when the list of characters was already made without it.
- **Long lists come a page at a time:** the change log (`LOG.n`: 3 days, then 7 more; 6 entries, then 25 more), and in Crafting the price checks and the craft log (`PAGE`, 20). An entry that is open stays open.
- Not done: the live change log is still read whole when Home opens (one document an entry, 342 of them), for the count on What's new.

## Change log: Highlights (27 Dec 2026)
An entry with a `short` line is a highlight. The change log opens on Highlights (short lines by day, at most six a day, the rest counted), Everything is the old
list, and What's new shows short lines with no long text.
- 101 of the 282 entries have a `short` (29 Dec 2026). Give one only to a headline change, or the list stops being short.

## Phone look (28 Dec 2026)
Page only: no analysis is needed.
- **Temple board:** under 560px a square shows two letters at 13px (`TILE` in `dashboard/strats_maps.js`) and a key under the board names the rooms on it
  (`.tp-key`). Wider screens keep the words. A new room needs a line in `ROOMS` and in `TILE`.
- **Strats strips:** the tab row and the goals row fade on the side that has more (`st-more-l`, `st-more-r`; `stripEdge` in `dashboard/strats.js`), and open
  with the chosen one in view. The Temple's third board had been off the screen with nothing to say so.
- **Overview's checks** start with Fix or Watch, the words of the Health tiles (`CHK_SYM`), as well as red or amber.
- Not done: Watch is also the word for a resistance far under its cap, as on the Health tiles.

## Unused code, cleared 29 Dec 2026
What nothing used is out of the scripts, the stylesheets and the analysis; every page was compared before and after at three sizes, element by element.
- **How it was found:** all page scripts joined and read by eslint (`no-unused-vars`), pyflakes and vulture for the Python, every `dash.draw` name against the places in `index.html`, and every class and id in the
  stylesheets against the scripts. A class can be put together at run time (`'nj-v-' + ...`, `sy-`, `pg-c-`, `tp-`): those stay.
- **The app's welcome** (`local/app.js`) makes its own place on Home: `index.html` has none, as the live dashboard is private and does not need one.
- **`EARN_TEMPLE`** in `strats_maps.js` looks unused: a unit check holds it to the reader's own figure. `logRows` still leaves out Build entries, though none are stored any more.
- **Folding for the live dashboard:** take `pics_data.js` from the end of the live `asc_art.js` (410 item pictures), or make it again with `skill_art.py --live`; it is not in this repository.
- **Kept on purpose:** the typed-in hourly figures (shown until prices load), the messages for older analyses (app users may have some).
