# Data and tests

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## Reading poe.ninja's build codes
Two things do: the good mods of this league (`read_worn.js`) and top players' passives (`analysis/references/top-trees.md`). Measured 27 Dec 2026: about 20 reads, then it refuses (429), and gives back
roughly one read every two minutes. Repeated refusals turn into an hour-long one. Never run them in the same hour.

**A new read of good mods** (a new league, or when this one has moved on). `local/data/worn_counts.json` holds 110 builds of this league, read 30 Dec 2026 in 6 visits, shared out by how many play each ascendancy.
How: `local/tools/read_worn.js` with `START = [0, 0]`, `PER0 = null` in a browser that can run a script in the page (the built-in browser of the Claude app on the owner's PC does, Claude's cloud browser cannot), carry `__W.text` out,
`worn.py --add`, then set START and PER to what it prints for the next visit, six visits 48 minutes apart (18 a visit, 20 on the last: nothing was refused). When it is whole: `worn.py`, `worn.py --prices`, the same `worn`
into `local/tools/known/prices.json`, publish. The script can be fetched in the page from this repository, by commit, and run with `eval`. To carry a long text out unchanged: return it as base64 with padding behind it until the
answer is too long to show; it is then saved to a file. Check its SHA-256.

## Still true? One command, on request (29 Dec 2026)
`CLAUDE.md` has the steps for "check it is still relevant".
- **`local/tools/refresh.py`** (20 seconds, 2 to 4 minutes the first time): runs the 13 data scripts in order on a copy and compares. `--update` keeps what
  changed, builds, runs the unit checks. A step that fails, or leaves a file under 70% of its size, leaves nothing behind. `gems.py` and `explain.py` wait while
  poe2brain's database is older than the patch (1.0.0 today): they would bring old words back.
- **`local/tools/rules.json`**: 38 things a person typed in, where they are, what makes them old (the game's own words, a patch, a league, a number of days) and
  how to check each. **`seen.json`**: the game's words at the last look, so a changed omen or passive is shown as was and is. A unit check fails when a rule is
  no longer where the list says.
- **Found by the first run, and corrected:** Pounce was missing from the travel skills (`mapping.py`); Fully Broken Armour lasts 15 seconds, not 12
  (`conditions.py`); Shrouded Mail is a tier 2 base; Tornado Shot's wording. `bases.py` also wrote bases of equal worth in a random order.
- **How well the 26 were looked at:** held against the game's words today: orbs and omens, the bench, conditions, caps, quests, travel, monsters, Waystones, the
  glossary, the Atlas. Taken from earlier work of 27 to 29 Dec: the Strats tabs, how to do it, hourly figures, our own weights, good mods, the sample. **Only
  noted as they are, not judged:** today's list of traded currency, the skills that are never the main one, 30 bases
  and uniques without a picture, 27 bases without tier labels.
- **The league is named in one place**, `cr_prices.json` (`prices.py` finds it). `read_worn.js` and `read_top_builds.js` take it from the page they run in.
- **Another league's top players** (`agree.now`): they still give ideas to measure, but neither back a passive nor rule one out; the row says that only Path of
  Building backs it, and the analysis says which league they are from. Marking them unsure instead would take every passive out of the plan at the start of a
  league. Trees read by hand carry their own league (`notables_league`).
- `engine.py` takes Path of Building's newest tree folder. `bootstrap_pob2_git.sh` only repairs `0_5` when that folder is there: read, nothing to change.
- **The page says when the game has moved on** (`game_moved` in `src/guide.js`, above every page). The nightly job runs `refresh.py --night`, which writes
  `game` into `cr_prices.json`: a new patch (the first three numbers) or a new league always shows; a smaller update only when it changed the game's data or the
  words under a rule. It goes once `--update` has run and every rule a patch or league makes old has its `--ok` (both write `game` again), but for the rules
  marked `quiet`. Only the owner sees "Tell Claude: check it's still relevant". The live dashboard gets it with the morning price copy, a scheduled task that
  names the parts it copies: a new part of `cr_prices.json` has to be added there. The hourly farm figures (`earn`) were never copied for that reason: the live
  Strats list showed the typed-in ones until 29 Dec 2026. Not tested: a real patch, the morning copy with its new parts, the owner's hint on the live page.
- Not tested: a real new league or patch, a new tree folder on a PC.

## Rising and falling prices (30 Dec 2026)
`local/tools/price_moves.py`, run by `prices.py` every night. The nights are kept in `local/data/price_days.json` (28 nights, in divines, six of poe.ninja's lists: orbs, omens, bones, essences, Liquid Emotions, catalysts;
46 KB, only that script reads it). The answer goes into `cr_prices.json` as `moves`, which the app fetches already. The page: Strats > Prices (`strat_prices` in `dashboard/strats_maps.js`).
- **A move** (our own figures, at the top of the script): last night against the middle of the nights 5 to 7 days before; 20% or more; 2.5 times what the price does on ordinary nights; at least 40% of it there on both of
  the last two nights; 100 divines and 20 pieces traded in a day (the middle of three nights). At least 6 of the 8 nights are needed.
- **Why these:** poe.ninja still had 19 days of this league, so the rule was run on every week in them. An ordinary night moves a price by 10% (well traded) to 33% (under 20 divines a day). Of 459 moves, 93% had kept at least half three
  nights later and 2% were back where they began. With a plain 10% and no look at the swing it was 87% and 7%, and three things in four "moved". That is one stretch of one league, and the weeks overlap: it is no forecast, and the page says so.
- **The divine moves too.** `typ` is what the middle traded thing did in divines. From 10% on the page says so, and what moved less than that in the same direction is counted (`with`), not listed.
- **A new league** starts empty and shows after 8 nights. A list that could not be read leaves a gap, never a repeated price. A second read on one day (UTC) replaces the first.
- **The nights before 21 Dec** are poe.ninja's own daily figures (`/economy/exchange/current/details?league=&type=&id=<detailsId>`, one read an item, its rate in the currency it trades most in); from then on our nightly ones. The two differ by up to 15%, as
  one is a day's average. That address can fill a hole, by hand.
- **Pictures:** `art.py --currency <work> --new` made one more sheet for the 32 names that had none.
- **The live dashboard** gets `moves` with the morning copy (the scheduled task names it since 30 Dec 2026, and leaves it out when a row looks wrong: the tab then says the last weeks are missing).
- Not tested: the changed nightly job on GitHub, the first morning copy with `moves`, a real new league, the page in the app's window.
- Not done: fragments, runes, soul cores and idols are not followed; uniques neither. The crafting page and Ritual > What to buy do not say when a price is moving.

## A bad night at poe.ninja (29 Dec 2026)
`prices.py` used to write whatever it got: with most lists down, 607 prices became 4, every unique was gone (the analysis leaves out a unique with no price, without a word) and the league read Standard.
- **Now:** no league listed, or no Divine Orb rate, writes nothing. In the same league, when a list could not be read or a file would come out under 70% of its size (`KEEP`, the figure of
  `refresh.py`), the names it lacks keep their last price. A new league writes nothing until every list can be read, then starts from its own prices alone.
- **It shows:** the step ends with an error, the rest of the nightly job still runs and is saved, and the run ends red (GitHub mails the owner). A list poe.ninja drops for good keeps it red until it is taken
  out of `EXCHANGE` or `UNIQUES`.
- Not done: the page does not say which prices are older than the rest.
- Not tested: the changed nightly job on GitHub, a real bad night (made-up answers only, and one real good one).

## One way to publish, and is it level? (2 Jan 2027)
`local/tools/publish.py`; the steps are at its top. It holds what the live dashboard has against what this repository makes, document by document: page files and plans whole, the guide without its time of making, the data files by the
checksum of their upload, the change log entry by entry.
- **First use:** the page files, the plans, the guide and the 17 data files were level. Behind: the change log, with 3 entries missing (both on the box over the game, 1 Jan) and 12 with older words or dates.
- **Read right before writing.** That day another chat published the guide between the read and the write: the write was refused, as it should be, and a new read showed the guide level. Refused means start again at step 1.
- **What it will not do:** list anything while this copy is not the newest `main` or has changes that are not committed; call something behind that was not handed over (NOT READ); overwrite a part written on the live dashboard after its last
  change here (held back, then `--over`). Every write names the version it replaces, so one that changed in between is refused.
- **The picture sheets and the address** are in no file here, so they are taken out of the live `asc_art.js` and put back unchanged: they are not checked against anything, only that every picture the page names is uploaded.
- **Left alone:** the three price files (`REMOTE` in `build_download.py`), `data/team/analysis_own`, and the change log entries that are only there (76, the early days). Seven entries of 22 and 23 Dec stand there under another id: the same title counts as the same entry.
- A new data file in `FILES` of `build_download.py` is asked for on the live dashboard too: its document there is written by hand once, or it goes in `NOT_LIVE` with a reason.
- Not tested for real: uploading a data file and pointing its dataset at it (made-up answers in `test_units.py` only), new picture sheets with `--pics`.
- Not done: the other documents of the live dashboard (its views and figures, `calcs`) have no copy here. The verify skill still compares the page files only.

## Checks on every push (29 Dec 2026)
`.github/workflows/checks.yml`: the built files are the ones `src/` makes, `test_units.py`, `go vet` and `go test`. It names one version of terser, as another could space the built files differently: change it
there and in `README.md` together. The nightly price commit does not start it (GitHub does not run checks on a push by its own bot).
- **The crafting checks run there too** (1 Jan 2027): `local/tools/known/run.py` runs every `test_*.js` and `test_*.py` in that folder, a new one without being named anywhere, one at a time as some hold a plan to how long it may take. A job
  of its own in three parts beside each other: `engine` (16 checks, 3 minutes), `smart` (`test_smart.js`, 4 minutes and 1 GB) and `page` (the four through the real page, 7 minutes). GitHub names each wrong one on the run's page. A push
  soon after another stops the first one's run, so only the newest is checked to the end.
- A wrong one does not stop the live dashboard or a release by itself: look at the run before calling a crafting change done, and before a release.
- Not done: only `test_items.js` is part of a release (through `test_units.py`), as roll weights are refreshed there and a close call that moved should not stop one. `local/tools/stress/` still runs by hand only.

## What may be in this repository, and what its jobs may do (1 Jan 2027)
- **Public:** the live dashboard's address is taken from the live copy when publishing and is in no file. The notes on the owner's own character are on the live dashboard (`data/team/analysis_own`). `test_units.py` looks through every tracked file for such links, mail addresses and paths.
- **Jobs** read only, except where one saves: installed apps read `main`, so what can write to it reaches players. The jobs that run other people's tools have no key to it, and what they install has a fixed version: move those by hand (`pip index versions <name>`), and the release action by its commit.
- Still there: what older commits hold. Taking it out means rewriting the history, which is the owner's choice.

## Good mods count by players (28 Dec 2026)
`local/tools/worn_weight.py`, used by `worn.py`. A build's weight is its ascendancy's share of players over its share of the builds read (mean 1). Master at
Arms has 23% of the ladder, Abyssal Lich 0.2%; read four each, they counted the same.
- The shares are `found` in `worn_counts.json`, the exact number of characters of each ascendancy, saved by the read of 30 Dec 2026 (`play` is the rounded percentages of the same day). Only a new read refreshes them.
  Last league's index builds get the same weights.
- The counts are kept per ascendancy (`by`), so the weights are exact (`by: play` in `WORN`; the read of 27 Dec was spread evenly, `play-est`). The evidence (`eff`) went from 54 to 139 for rings, 33 to 91 for gloves, 17 to 61 for
  attack weapons; the thinnest are caster weapons (36) and body armours (38). What it changed: no verdict on the 25 or so items of the verify skill, chances by 1 or 2%. Three mods crossed the line to good (0.4): accuracy on attack weapons, rarity on gloves, flat Armour on boots.
- **The read** (`read_worn.js`): characters by share of players (`TOTAL` 108, 110 after rounding: 25 of the biggest, at least 1 of each), `PER` fixed for the whole read. It refuses to start on a page with a class picked (the tiles
  then read 100% and 0%). `worn.py --add` keeps a read that starts at `[0, 0]` apart (`redo`) until it has every ascendancy, then it replaces the saved counts; the old ones stay in use meanwhile.
- `local/tools/test_worn.js` (10 seconds, a made-up builds page, needs GitHub for the league's name; not part of a release): the reader and `--add` end to end,
  with a known answer. `test_units.py` has the sums. `WORN_COUNTS` points `worn.py` at another file, `--check --dump` prints every share before the cuts.
- Not tested: random items before and after the new read.
- Not done: the page does not say how the builds are weighed. The cut "seen in 3 ascendancies" is unweighted. "Top players" is the whole ladder's mix of
  ascendancies, not the top of it.

## The full suite: what is wrong in the tests, not on the page (27 Dec 2026)
- `stress/gen.js` fills bases with fewer slots (a ring with one suffix, an amulet with two) past their limit, which `ops.js` reports as "too many mods".
- Essence of Hysteria on a belt is given the ordinary top Stun Threshold mod (level 72) where the data also has the essence's own: 6 of 25,664 operations.
- A change log entry stamped ahead of its push fails the files check until that time passes.
- The verify skill's "a high roll is worth more than a low one of the same tier" fails when both rings round to the same whole chaos (2 Jan 2027: 2.51 against 3.48, both "at least 3 c"). The estimate does rise with the roll: compare what a finished one is worth (8 c against 11 c) before calling it a fault.
- The verify skill compares every live file with what `live_fold.py` makes of the branch since 1 Jan 2027 (the picture links in `asc_art.js` are left out). Before that it called files stored with short names different. The owner has to save the new version of the skill: an older one still says so.
- `stress/setup.sh` builds the page as written and stops when its test hook is missing: if every item times out, look there first.
- **The crafting stress test made every item on one base of its kind until 1 Jan 2027** (`gen.js` gave the base itself where its name was asked for), so bases with fewer prefixes or suffixes were never tried. They hold now.
