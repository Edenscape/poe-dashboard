# Strats

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## One version of each page (29 Dec 2026)
What to do is open; the reasons, the reports and the sources are closed sections under it (the rules: `docs/page.md`, One view).
- **A closed section** is `KIT.fold(title, few words, html, name)` and the line over them `KIT.moreHead` (both in `strats.js`). With a name, the few words are `S('<name>-few')`, so a drawing can set them.
- **A page is drawn when it is first opened,** so what is open is settled in `KIT.fill`, not in the markup. A new page uses it in place of `host.innerHTML`.
- **Open everything** (`.st-all`, the end of `strats_maps.js`) opens every closed section of every Strats page, the folds inside a page too, and is kept in the browser (`open-all:strats`). It is
  not the button of the other pages (`.ov-all[data-all]`), which the live dashboard loads before these pages are drawn.
- **Atlas choices:** a card shows the option to take and the one marked as yours; Why holds the reason and the other options. A card opened by hand stays open when the cards are drawn again.
- **How old the figures are** is beside About these figures and Who made what (`earnWhen`): more than 7 days without a new read, or a site that could not be read, is said there.
- Open on purpose: Trade-offs on Genesis and the Temple (what can go wrong, and there is room beside the picture). On League, What to do first now follows the faction.
- Not tested: a site that could not be read, in the few words.

## At the player's own pace (2 Jan 2027)
"Your minutes a map" over the list of farms, 1 to 60, kept in the browser (`strats-pace`). Empty: everything as reported. It is not a judgement of a build: it takes the player's maps to pay what the reports' maps paid.
- **The sum:** divines a map times 60 / minutes. Divines a map come with the prices (`earn.map`: low, high, middle, reports with a pace, reports counted), made by `earn.py`: a report's hourly figure over the maps an hour behind it. That
  pace is its maps over its hours, or its maps and its profit (vtomes), or `paces` in `earn_hand.json` (farmofexile: hourly over profit per map, both on the run's own page, read by hand on 2 Jan 2027; it does not move with prices).
  A report with no pace is left out, never given one. A new farmofexile run with no pace is named in the workflow log: type its pace in.
- **Scaled:** Ritual, Breach (and Genesis, the same farm), Abyss, Essences, Cleansed, Grand Expedition (`by_map`), each only while more than half of its counted reports have a pace (our own choice).
- **Not scaled,** marked "as reported", with the reason under Who made what and About these figures (`OWN_NOT`): Bosses and Citadels (follow what is found), the Temple and the Trial (runs, not maps). Expedition is not yet: one of its three reports gives a pace, and it is a far dearer farm than the rest.
- At 8 maps an hour the sums come within a few divines of the reported figures for Ritual, Breach and Abyss. Cleansed (reported at 20 maps an hour) and Essences (a guess of 20) fall the most, as they should.
- `ownOf` in `strats_maps.js` is what every page shows; `earnOf` stays the reported one. `EARN_MAP` stands in until prices with `map` arrive. Checks: `local/tools/known/test_pace.py`, `test_units.py`.
- Not tested: the real claude.ai page, a phone in the hand, the app's window. Not done: one pace for each farm; the same on every device; Atziri's rush, whose beacon maps are only part of its hour.

## Since the redesign (1 Jan 2027)
- **Farms:** from 1101 wide a press on a farm shows it beside the list (`pickFarm`: map device, what pays); Full setup opens its page and Atlas goes to its tree. Narrower, a press opens the page at once. A farm's page is a step for the back button (`KIT.at`).
- **Atlas:** the picks in the column, the map beside them over the whole height (`.at-m`).
- **League:** the three factions, the order to build in, and a list to tick off (`strats-first`, kept in the browser). **Prices:** Up and Down side by side.
- Not tested: a phone in the hand, the app's window.

## One list of farms, one page for each (29 Dec 2026)
- Four tabs: Farms, Atlas, League, and Prices (30 Dec 2026: what rose and fell, `docs/data.md`). What shows is decided at the end of `strats_maps.js` (`go`, `head`, `FARMS`, `GUIDES`, `OUTSIDE`); the old tabs are
  still panels of their own, shown inside a farm. `StratsKit.tab(name)` still takes the old names. The place is kept in the browser (`strats-nav`).
- **Owner's rule:** Strats never judges what a build can do. `HARD` marks a farm easy or hard for everyone, from what guides say; a farm in between has no
  label. The code that did judge is gone.
- Sections below name Map setups, its chart and its goal buttons: the chart is now the bar in each row of the list, the buttons are the list.
- The League, Temple, Genesis and guide panels moved but were not redrawn.

## Checked against 1.0.1 (29 Dec 2026)
Every tab read against 1.0 and 1.0.1 guides, the patch notes and the game's own Atlas tree (RePoE, 1.0.1.2.2).
- **New:** setups `cleansed` and `grand`, and a Trial of Chaos tab (`strat_trial`, `TRIAL_MODS`). `earn.py` reads `cleansed` and `trial` from the guide pages;
  both rest on one player so far, so they show as "about". The three tablets' modifiers on Cleansed maps are our pick, and the page says so.
- **Removed:** the Strongboxes setup (no 1.0 report; guides call it a bonus, not a farm).
- **Corrected:** Abyss is two Abyss Tablets and one Delirium Tablet (omens come from the Depths); Breach has one Hiveblood tablet; castles reset only from
  burning battles at Tier 15; two thirds of the enemy's Army Power starts a battle (guides that say half are older); Chaotic omens are out of Ritual; Armaments
  of Evil is a choice; On the Wind has a third option; the Research Room's extra room is off since Hotfix 5: put it back when it returns.
- Kept with a warning: the Delirium fog bank (no 1.0 report) and the Snake board (two built in 1.0 on a planner site, no income known).
- Two options of Armaments of Evil have no text in the game export: their wording follows the patch notes.
- `EARN_NEW`: prices read up to 29 Dec lack the new farms, so the typed-in figure stands in for them.
- Not tested: anything in the game.

## Currency per hour is read again every night (28 Dec 2026)
`local/tools/earn.py`, run by `.github/workflows/prices.yml` after the prices. It writes `earn` into `cr_prices.json`, which the app and the live dashboard's
morning copy already fetch, so the figures move with no release (`prices.py` keeps `earn` as it keeps `worn`).
- **Read by the tool:** vtomes' "Profit reports" tables (a creator's run and its div an hour) and farmofexile's strategies list (runs priced again at today's
  prices: these move daily). **Still by hand:** kami-labs and AOEAH are prose, in `local/data/earn_hand.json` with each farm's note. kami-labs is only watched:
  when the div figures on its page are not the ones seen before, `changed` is set, the page says so, and the workflow log says to read it. After reading it,
  change `read` in `earn_hand.json`: that clears the flag.
- **One rule for every farm** (top of `earn.py`, known answers in `test_units.py`): lowest report to highest, a per-map one at 8 maps an hour; the dot on the
  median of the timed runs. A vtomes run and a farmofexile run by one creator within 15% are one run (today's pricing kept). A claim with no maps, hours or
  profit is listed, not counted. Runs marked as from before 1.0 are skipped.
- A page that cannot be read, or gives fewer reports than `MIN`, keeps its last good ones (`local/data/earn.json`, which also holds what was seen of kami-labs;
  creators are kept as a hash, only to tell runs apart) and the page says since when.
- The page (`dashboard/strats_maps.js`): `earnLive` takes `px.earn` only when every farm in it is whole, else the typed-in `EARN` and `EARN_MORE` stand (they
  are now only the fallback: do not update them by hand). `earnAge` writes when each source was read and what is wrong. The Map setups chart is drawn again when
  other figures arrive.
- Not tested: a real layout change on either site.
- Not done: the typed-in reports still need a person. A farm of theirs the tool does
  not know is only named in the log.

## Currency per hour: what the figures are (27 Dec 2026)
`EARN` in `dashboard/strats_maps.js`: Divine Orbs an hour for the map setups, as a low, a high and where most hourly reports sit.
- The figures are players' reports of 1.0 runs collected by three guide sites (linked on the page). Since 28 Dec they are read again every night (section
  above); `EARN`, dated `EARN_AT`, is what shows until the prices arrive. A report given per map is counted at 8 maps an hour (`EARN_PACE`, the same in
  `earn_hand.json`: a unit check compares them).
- No figure, and the page says so: climbing tiers, everyday maps, Delirium (no 1.0 reports found).
- **The other tabs** (27 Dec 2026): Genesis, Temple, Ritual, Essences and Expedition open with the figure (`earnBox`, `KIT.earnInto`), and the reports fold away
  under it. Ritual, Essences and Expedition in maps reuse `EARN`. `EARN_MORE` holds the rest, kept out of `EARN` so the list of setups keeps its own rows:
  `genesis` (the whole Breach farm with births sold; nobody reports the tree alone by the hour), `grand` (juiced Grand Expedition), and one for each Temple
  board. `farm` rests on a single report. `rush` has no timed 1.0 hour: reports per 60 crystals are counted at `EARN_TEMPLE` hours (1.5: ten runs and about 40
  minutes of beacon maps, a pace taken from guides of 0.5). A fourth source, AOEAH, is used for the rush only. The Genesis tab is drawn by `strats.js`, which
  loads first, so it asks `window.StratsKit.earnInto` and `strats_maps.js` also fills the box when it loads.
- Not tested: the fold opened, the Atziri rush board's figure on screen.

## Temple: the Snake board (27 Dec 2026)
A third entry in `BOARDS` (`dashboard/strats_maps.js`, id `snake`), with rooms `H`, `T`, `Y` in `ROOMS` and their colours in `strats.css`. It draws the snake
that outlived 0.5: one chain around the edge, ended beside the Architect, with bait rooms that touch it on one side. The squares are this page's own arrangement
of the guides' rules, checked only for no loops (no room or bait touches two parts of the chain). The room order comes from a guide written for 0.4, the rest
from guides for 0.5 and a planner with no patch named: nothing here is confirmed for 1.0, and the board says so. No figure in `EARN_MORE` (no 1.0 report), so
`KIT.earnInto` now empties the box for an id with none.
- Not tested: in the game.

## League tab: enemy Army Power (27 Dec 2026)
`LEAGUE` in `dashboard/strats_maps.js` has two more boxes (`#lg-power`, `#lg-farm`): how to bring the enemy's Army Power down, and what to farm once it is low.
The 1,800 minimum is from the game's own hotfix notes; that enemy power follows the army placed in the last battle is players' reading from one guide, with no
official formula, and the note at the bottom says so. Typed in by hand and dated: read the linked pages again after a patch.
- Not tested: the two boxes looked at below the first screen on a phone, whether 1.0.1 changed the scaling.
