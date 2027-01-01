# The short test before a release

For the owner. It holds the things that matter most and that neither a chat nor GitHub can try: the trade site, the game, a real phone. Tell Claude what passed and what did not; "the phone is fine" is enough.

**Get the build:** GitHub > Actions > Release > Run workflow, on `main`. When it is done, open that run > Artifacts > `download`. This makes no release.

**No longer asked of him (2 Jan 2027).** That same run opens the app in its own window on a Windows PC and goes through what 1 to 3 asked: every page full and at two thirds, Back, closing and opening again, a backup, one analysis, the same next step everywhere, and the plan after a step was taken (`docs/app.md`, The window, tried by GitHub). The other numbers stay as they were.

## What is left

**In the app window**, with the new build
4. **A search finds something better.** On Upgrades pick a gear step and press Search trade: the items are for the right slot, and one of them would really beat yours (`docs/analysis.md`, Gear searches weigh the whole item).

**In the game**, with the app open and Watch what I copy on
5. **Craft or vendor.** Copy a few drops: the box is easy to read over the game, and it says the same as the page (`docs/crafting.md`, One call, on the page and in the box over the game). [seen: box, same]
6. **A craft follows itself.** Do the step it names and copy the item: the next step shows with nothing pressed. Copy another drop: it gets its own answer. Copy the first item again: its craft goes on, also after you closed the app (`docs/crafting.md`, Step by step fills itself in). [seen: follow, between, reopen]
7. **The box key.** In Settings > In game set a Box key and Large. The key brings the box back and takes it away, and the game still gets its own keys (`docs/app.md`, Known gaps). [seen: key, large]

**On your phone**
8. **The live dashboard.** Go through Home, Build, Skills, Tree, Craft, Strats and New character: everything reads well, nothing is off the side, and the bottom bar is clear of the home line.

**When it comes up** (this one never holds up a release)
9. **The update button.** The next time the app offers a new version, press it: the version under Settings is the new one, your characters are there and nothing looks old (`docs/app.md`, Files are read when they changed). [seen: update]

## For a chat
- He gets this list after the fresh check (`docs/release-check.md`), never before.
- **First see what the app saw by itself** (`docs/release-check.md`, What the app saw by itself). A line that ends in `[seen: ..]` is not asked for when each of those names is under SEEN TO WORK, on a version since the part last changed, and no possible fault has its name.
  So 5, 6 and 7 fall away once he has played with the app open. What they cannot tell is small: whether the box is easy to read over the game, and that the game still gets its own keys. Mention it, do not make a test of it.
- **Then the window test:** run Release by hand on the commit to be released and wait for it (about 15 minutes). Both its jobs in the window have to pass, and a chat looks at the pictures (artifacts `pages` and `analysis-pages`), as no check sees that something is ugly. Never hand 1 to 3 back to him because the run is slow or broken: put it right.
- Give the owner what is left of the list, in plain words. Ask for 4 to 8 before a release, and only for those the changes since the last one can have touched; one that passed on an earlier build and was not touched since need not be tried again.
- **Passed:** write the version behind it, such as "(passed on 2027.1.1.1)". Take that off when a change touches the part. **Failed:** it becomes a fault in `HANDOFF.md`.
- **Never more than ten.** A change adds a line only when it matters more than one that is here, which then goes to `docs/not-tried.md`; any other goes straight there. What matters: it could cost the player currency, lose characters, or break the app for everyone.
- `docs/not-tried.md` is not offered to the owner.
