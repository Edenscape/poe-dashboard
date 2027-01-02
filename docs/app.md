# The Windows app

How it works, the figures that are our own choice, what was not tested and what was not done. Read the part you change; put what a later change needs back in here.
Every page is opened in the Windows window before a release (`docs/app.md`, The window, tried by GitHub). Unless a part says otherwise, nobody has looked at it on a real phone or in the game: `docs/release-test.md`, `docs/not-tried.md`. What was tested is in `git log`.

## The name: Exile Desk (31 Dec 2026)
It was PoE2 Dashboard (and Poe Dashboard in a few places). The repository keeps its address, as installed apps update from it.
- **Old copies still update:** they look for `PoE2-Dashboard.exe` in the latest release and nothing else, so every release carries the same file under both names (`release.yml`, `exeAsset` and `oldAsset` in `app/update.go`). Never leave the old one out. An update keeps the file name it has on the
  player's disk.
- **Nothing is moved:** `named` in `app/main.go` keeps the folders `PoE2 Dashboard` (characters, and Claude's) where they are already there; a new player gets `Exile Desk`. `workName` in `local/app.js` says which one Claude will ask about.
- **Kept as they were:** the lock that stops two copies (`PoE2DashboardApp`), the `kind` of requests, results and backups, ` + Dashboard.filter` at the end of a filter copy, `POE2_DASHBOARD_*` in the tests. Filter rules and plans written under the old name are still known as ours.
- Not tested: an update from an old copy to this one on a real PC. Not done: the live dashboard's title in the owner's list, which other chats find it by.

## Saves go out in order (29 Dec 2026)
`inTurn` in `local/runtime.js`: a save of a document waits for the one before it. Two sent at once travel side by side, and the older one could reach the disk last (46 times in 100 with a big document),
which showed only once the app was opened again. A save that fails does not hold up the next, and other documents do not wait. Only the app: the live dashboard has its own store.

## Nothing saved is lost, and a save that failed says so (1 Jan 2027)
`local/tools/known/test_saving.py` holds all of this, in the app's real page.
- **Only what changed is saved** (`patchOf`, `savePatch` in `src/settings.js`; levelling plans too): the whole settings document went out each time, so a page that had been open on the PC wrote over ticks made on the phone. What is on its way is laid over what was read (`LOCAL`) until it has come back.
  What was taken away is saved as `null` and left out on reading (`noNull`): on the live dashboard a page's `update()` only promises to merge, not to remove a key.
- **`saveSettings` throws** when it was not saved, so nobody says Done after it. `quietly()` is for the places with nothing to say: Settings shows the reason itself. In the app a refused save is also taken back from memory (`writeDoc` in `local/runtime.js`).
- **`update()` makes no new document**, as on the live dashboard: a late word from an analysis brought a deleted character back as a card with no name. The analysis of a character that is gone is stopped (`pollDeep`).
- **A backup holds the crafts too** (`craft`, the crafting page's own storage in the window). Restoring them opens the page again, as the crafting page would write its memory back over them. A document that cannot be restored is named, and the rest are in.
- **A damaged file** is set aside as `.damaged`, as before, and now Home says which, and where (`/api/damaged`), until it is moved out of the folder.
- **Crafting memory with a broken entry** is read without it; one that still stops the page is set aside (`poe2craft.bad`).
- Not tested: two real devices on the live dashboard at once.
- **And what is typed on Strats** (`strats`, 3 Jan 2027; `STRATS_KEYS` in `local/local.js`): farm and Atlas choices, Genesis points, minutes a map, Temple board, faction, the ticks on League. Not where Strats was left or what is open there. A new entry of Strats needs a line in that list.
  The page opens again after it too. An entry that is not in the file (every backup from before) stays as it is here; a damaged one as well, and the message names it. Nothing is asked of the tablets on Strats: they are only shown, so there is nothing of them to keep.
- Not done: Budget and typed prices are still saved whole. When a document cannot be restored, the crafts and Strats entries of that backup are not put back either: Restore again once it can be saved.

## Files are read when they changed (1 Jan 2027)
`app/kept.go`.
- **Page files** carry a mark of what is in them (`pageMark`, ETag) with `no-cache`: the window keeps them, asks each time, and gets a new file as soon as one differs, so an update shows at once. Opening again sends 1 MB in place of 5.5. `/api/` is still never kept.
- **How are the analyses doing** (`deepList`, asked every 4 seconds) read and parsed every timing log and every waiting result each time. `kept` does it once per change of a file (time and size); one written in the last two seconds is always read. What it hands out is shared: copy before changing it (`eta` does).
  The walk through `poe2-analysis` and Path of Building's folder is kept for 10 seconds (`trees`): its time is only shown to 20. With 30 characters and 3,600 files: 1 ms in place of 63.
- **A backup** goes back in side by side, each document in its own line; one that cannot be saved is said after the rest are in.
- Not tested: an update from one version to the next in the app's own window.

## The window, tried by GitHub (2 Jan 2027)
The owner does not test by hand. `local/tools/window_test.py` opens the built `Exile-Desk.exe` on a Windows runner with a screen of 1920 by 1080 and goes through it with real presses. Two jobs of `release.yml`:
- **Every page in the window** (11 minutes, before every release and with Run workflow; a release waits for it): each page in the full window, at two thirds and at the smallest the app allows (900 by 600), closed sections shut and open, down to its foot; the first start; a code pasted; a backup made, and restored on a second empty folder; Back with the height it was left at;
  Windows turned light and dark with the app open, its title bar too; Dark, Gold and Red; one of everything that is saved, then closed with the cross and opened again, with no pale flash; the same next step on Home, Build and Upgrades, and on Tree when it is a passive; Done and Undo; Ctrl+K; the clipboard.
- **An analysis in the window** (13 minutes, only with Run workflow, so that a release does not wait for it): an analysis pressed on the page, the same next step everywhere, a passive step taken in the build code itself, analysed again, and What became of the last plan: that step done, a reason for each one dropped.
- **On every page** (`LOOK`, `PALE`, `see`): words cut off by the window or a box, a button that something lies over, words over words or over a button, a part never drawn, a next to empty page, a picture that did not load, NaN and the like, a script error, words under 3 to 1 on a plain colour.
- **Pictures** of every page are in the run's artifacts, `pages` and `analysis-pages`. Look at them: three of the faults below were seen there first, and became a check. Characters are made up (`sample.json`), as the artifacts are public.
- **How the window is reached:** WebView2's debugging port, opened by a policy in the runner's registry (HKLM, `AdditionalBrowserArguments`, by the name of the file). HKCU is not read, and the variable Edge offers is one that the app sets itself. So the file tested is the file people download, and nothing in it can open that port.
  Playwright holds a page it finds on light: `emulate_media(.. 'null')` lets it follow Windows again.
- **To work on it** with no Windows: `go build` in `app/`, then `window_test.py <that file> --out shots --sizes full` (5 minutes, in a test browser; what only the window has is named as SKIP). Nothing else may hold port 47653, or the page's own storage is another one after a restart.
- **It can fail:** on 2 Jan 2027 nine things were broken on purpose on a branch (`window-probe`, run 53173252069), and it named eight: a covered tick box, words cut off, another step on Home, Back that skips one, a title bar that stays pale, a pale flash on a dark start, a price that is not saved, a window without a smallest size. The ninth, an empty Skills page, it missed, and has a check since.
- **What it found the first night:** Watch items I copy could not be ticked on Craft in a window of 1700 or wider (the title row lay over it); the farm beside the list on Strats was out of place and its Atlas button lay over Full setup (two parts shared the class names `fs-a` and `fs-r`); the trees' names on Atlas ran up over the zoom buttons when the page was scrolled; a first start went to Craft after six seconds and stayed there;
  the Analysis done card stayed over the step's button and through the next analysis, and Save and analyse spoke of a Claude chat that the app does not open;
  Done, Undo and Done again within five seconds showed the step as not done; Home kept showing Add a character after one was added; the quick result's figures lay over each other in a small window.
- **Not seen by it:** the trade site, the game, the box over the game (the job before it tries that on Windows), a phone, an update from one version to the next, a slow PC, whether something is ugly or advice is good. A dropped step has a reason; whether you agree with it is not checked. Only one made-up build, a Spark Sorceress, goes through the window.
- Not done: after the first step was ticked Done, Build still explains it under the plan (Your Intelligence, Why this comes first), as the figures are those of the last analysis.

## Seen while you play (2 Jan 2027)
The owner does not test by hand, and asked that it be seen without him. `local/seen.js` (Windows app only) notes which parts worked and which went wrong, from what the app handles anyway. Settings > Seen while you play: closed, there only once something was seen, with one button that copies the list for a chat.
How a chat reads the list: `docs/release-check.md`. Which line of the two test lists each name stands for: the `[seen: ..]` at its end; `test_units.py` fails when a name is in one place and not in the other.
- **Who tells it:** `appSaw(what, ..)`, called from `SAW` in `src/craft_app.js` (every copy, two copies of one item, a step followed, a listing, a base for the goal), `local/app.js` (a box sent, an analysis loaded, weights, an update) and `src/level.js` (a plan made). On the live dashboard nobody listens.
- **The box:** `GET /api/box` gives `boxCount` (`app/clip.go`): came up, whole on its screen, near an edge, large, a late line, its key took it away or brought it back, or any of it failed. It is what Windows says of that one window. `TestRealToast` and `TestRealBoxKey` hold it on a Windows machine.
- **What counts:** `DEF` has each part with how often it has to be seen, each time on another item. Once where only the right working gives that result, twice or more where luck could. Our own figures. A step counts only when what changed on the item is what that step does (`stepFits`), and a craft only on a rare, as it has a name of its own.
- **A possible fault** is a copy that contradicts the app: a step that did what cannot be (not when leaving its omen out explains it), another tier, mod, figure or enchantment than the app has, the box and the page with two calls, a script error. Kept with the item's text, 25 at most and 5 of one part, for 90 days, or 21 once the version is another.
- **Kept** in the window's own storage (`poe2app.seen`), in no backup, sent nowhere. `APP_RUN` is when this run of the app began, so that a page that loads again is not taken for a restart.
- **No program can see:** whether the box lies over the game's own picture and reads well there (Windows only says that it is up), whether the game still gets a key, anything the game shows and nobody copies (the build planner, the stash search, a refused orb), pictures and colours, a phone.
- Checks: `local/tools/known/test_seen.js` (365 honest steps of the engine make no fault) and `test_seen.py` (the real page: crafts copied, the app closed and opened, the list).
- Not tested: a real copy from the game. The tier the game names is held against the app's number for it; if the two count differently, that shows as up to five faults called `tier`. An update is only seen from the second one on, as the version before this one does not note that the button was pressed.
- Not done: a reroll taken from the page's own list is only followed as an item copied twice, so its orb is not known there.

## Why a job stopped (3 Jan 2027)
A script that dies cannot always say why: with the drive full, its last state and its log do not fit on it either, and the page read "it stopped". So the app works it out (`app/why.go`) from the last state, the end of the log,
how the process ended (`aheadEnd`) and the free space. The first line is what happened and what to do; the lines under it are the details (step, time, free space, exit code, error, log). `failBox` in `local/app.js` shows both.
Levelling plans, measured items and the check of the weights get the first line.
- In this order: drive full, memory, the script's own words for the player, a file Windows refuses, another error, silent but still there (also a PC that slept), closed by itself, the app was closed.
- Our own figures: nothing starts with under 1 GB free (`lowRoom`: on the home folder's drive, the work folder's or the temporary one), a drive counts as full under 100 MB, a job is dead after two silent minutes.
- `ahead.py`: a sign of life that cannot be written no longer ends the thread that writes them (`beats`), and the last word is tried for ten seconds (`last_word`).
- Tested: `app/why_test.go`, `ahead.py` on a drive that was really full (Linux), the box in the page at two sizes. Not tested: a full drive on Windows, a PC that sleeps during a run (it is still stopped then, and says so).

## Known gaps
- **The box over the game** (`app/clip_draw.go`) is in the refined look: TeX Gyre Heros from `app/font/` (taken out of `dashboard/font.css`: change both together), the page's dark colours typed in by hand (change them with
  `pics.css`), the call as a word in its colour, no tile behind a picture, and one line, above what it means for the player's own character. Always dark, as it lies over the game. `POE2_BOX_SHOTS=<folder> go test .` in `app/` draws every kind. Not tested: in the game.
- **Settings, In game** (1 Jan 2027, `game_set` in `local/app.js`): Watch what I copy, Show the box, Box key, Box size (1.3 times), Stays for (4 s, 8 s, until the pointer moves). **The box key** shows the last box again or takes it away (`setBoxKey`, `keys.box` in
  `app/clip_windows.go`). It is only watched: it is not taken from the game and nothing is sent to it. Copying stays Ctrl+C in the game: the app presses no keys there (the game's makers do not say that a tool may). Ctrl+C and Ctrl+D (the game's skip) are warned about. The key and Large are tried on a Windows machine (`TestRealBoxKey`, 2 Jan 2027). Not tested: over the game.
- **The update notice** on Home (`.lc-update`, `local/base.css`) is a plain row with an outlined button. To see it: `LOCAL_STATE.update = {newer: true, version: 'x'}; dash.draw('lc_update')`.
- How the app is built, what it adds to the page and how to release: `README.md`. The owner's short test before a release: `docs/release-test.md`.

## Check the weights, from the app (28 Dec 2026)
Windows app only. Under a character the app analysed, a second folded line (`wtBox` in `local/app.js`, styles in `local/base.css`) runs the whole choosing again
with each weight of `sway.TRY` and shows which steps hold. No page file of `dashboard/` changed.
- `analysis/scripts/reweigh.py --run <runs/id> --state <file>`: `autoplan.py --plan-only --plan-to <run>/weights/plan.json`, once with today's weights and once
  for each weight (`POE2_KNOBS`). With `--plan-to` the choosing writes nothing of the analysis's own: `plan.json`, `sway.json` and `timing.log` stay (checked by
  hash). `autoplan.py` keeps `ahead_kept.json` and `request_kept.json` in the run folder at the end of an analysis, since the app clears its own copies once the
  result is loaded. So only an analysis run from this version on can be checked; an older one gets "Run the deep analysis again first".
- `app/server.go`: `GET /api/weights?id=` (state, `can`), `POST /api/weights` (`{id}` starts, `{id, stop: true}` stops and clears). `startScript` is
  `startAhead` for any script of the kit; the check is kept as `"w:" + id`, and a new analysis stops and clears it.
- The page saves a finished result as `analysis.detail.weights` (`of`: the analysis's `done_at`), then clears it in the app's folder. The next analysis replaces
  `detail`, so the check goes with the plan it was made for. It shows the count, the steps that lean and a row per weight.
- `local/tools/sway_check.py` now prints what `reweigh.py` returns, beside what `sway.py` had said; it takes a run folder too.
- Not tested: a big build (the time), an analysis older than `memo.db` keeps its answers (3 days: every choosing then measures again, slowly), the app closed
  while a check runs (the check goes on; the page picks the result up when the character is opened again), a boss focus build.
- Not done: the live dashboard has no button (there Claude can run `sway_check.py`). The bar is not tried. No time left is shown, only "3 of 11". A stopped
  check leaves an empty `<run>/weights/` until the next one. The three plans (`plans.py`) are not chosen again. The result is not in the Ask box's context.

## The sample character (28 Dec 2026)
Windows app only: the live dashboard is private and has characters. `local/data/sample.json` (176 KB) is a made-up level 85 Spark Sorceress with a finished
analysis (budget 40, mapping and bosses): 10 thousand boss DPS, 13 thousand EHP, 4 Intelligence and 8% Lightning Resistance short, so the plan has something to
fix. `sampleOpen` in `local/app.js` saves it as the character `sample` when someone asks for it: nothing is added by itself, so the app still starts empty.
- On its page: a bar in place of the deep analysis box, no Analyse, More or budget question (`#view-char.is-sample`), never out of date (`staleText`). `sample:
  true` on the document keeps it out of the crafting page's targets, price alerts and "your first character".
- **To make it again** after a patch or when the analysis changes a lot: `live_run.py` on a document with the sample's code (5 minutes), then
  `local/tools/make_sample.py <request.json> <merge.json>`. It is never a real player's build: `test_units.py` lets only this one build ship (`SAMPLE`).
- Not done: it ages (prices, league), and nothing reminds anyone to make it again. Its damage is low for a level 85 character.

## The loading screen is a skeleton (28 Dec 2026)
`local/boot.html`, Windows app only (the live dashboard has no loading screen, so nothing was published there). Grey shapes for the rail, the heading and two
character cards, at the sizes `pics.css` gives the Characters screen; below 861 wide, the phone layout. When the home screen's layout moves, move these.
- `local/app.js` takes it away as soon as the data is loaded and the cards are drawn: the 3 second minimum went with the logo.
- Not tested: a slow PC.
- Not done: it always draws two cards, whatever the number of characters (with none, the Welcome text fades in over them), and the four buttons over the characters have no shape.
