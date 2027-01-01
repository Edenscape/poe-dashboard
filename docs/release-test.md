# The short test before a release

For the owner. It holds the nine things that matter most and that a chat cannot try: the app's own window, the game, the trade site, a real phone. Tell Claude what passed and what did not; "the phone is fine" is enough.

**Get the build:** GitHub > Actions > Release > Run workflow, on `main`. When it is done, open that run > Artifacts > `download`. This makes no release.

## The nine (1 Jan 2027)

**In the app window**, with the new build
1. **Every page.** Open it: your characters are all there. Go down the menu page by page and press a few things on each, then make the window about two thirds of the screen: nothing is cut off, covered or empty. Back goes where you came from (`docs/page.md`, The frame of a page).
2. **One analysis, one plan.** Analyse a character again. It finishes, and Home, Build, Upgrades and Tree name the same next step (`docs/analysis.md`, What very different builds broke).
3. **The plan after you follow it.** Take one step of that plan, paste the new code and analyse again. Under Upgrades, What became of the last plan has the step you took as done, and a reason you agree with for each dropped one (`docs/analysis.md`, The last plan, measured again). [seen: plan]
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
  So 5, 6 and 7 fall away once he has played with the app open. What they cannot tell is small: whether the box is easy to read over the game, and that the game still gets its own keys. Mention it, do not make a test of it. 1 to 4 and 8 stay until the window test on GitHub has them.
- Give the owner what is left of the list, in plain words. Ask for 1 to 8 before a release, and only for those the changes since the last one can have touched; one that passed on an earlier build and was not touched since need not be tried again.
- **Passed:** write the version behind it, such as "(passed on 2027.1.1.1)". Take that off when a change touches the part. **Failed:** it becomes a fault in `HANDOFF.md`.
- **Never more than ten.** A change adds a line only when it matters more than one that is here, which then goes to `docs/not-tried.md`; any other goes straight there. What matters: it could cost the player currency, lose characters, or break the app for everyone.
- `docs/not-tried.md` is not offered to the owner.
