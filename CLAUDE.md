# Working on this repository

**Only analysing a character?** Skip this file and follow `analysis/SKILL.md`.

Changing the dashboard, crafting advisor, analysis or Windows app:

1. `git pull` first. Other chats push here, so an old copy can undo their work.
2. Read `HANDOFF.md`: what is released, in progress and next. It names a file under `docs/` for each area: read the one you change.
3. Do one item per chat. "Do the next item" means the first one under Next.
4. Read `README.md` for how to build and publish. Edit `src/`, not the files `build.py` makes from it
   (`dashboard/main.js`, `more.js`, `craft_app.js`).
5. Graphify, if the chat has it, is for finding where something lives; without it, search the files. Check that the `commitSha` it gives is the
   newest commit, or read the file itself. It misses callers and tests, so before changing shared code find what uses it with a text search (`git grep`).
   It also lists the built files in 4: make the change in `src/`. It does not read `HANDOFF.md` or `docs/`.

**"Check it is still relevant"** (or: a patch came out, a new league started, update the logic):

1. Search the web for the game's newest patch and its notes: the game files the script reads can be days behind.
2. `python3 local/tools/refresh.py` changes nothing and lists what is out of date and why. `--update` brings the data up to date.
3. Go through the rules it lists, each with its own "how". Correct the code, or keep it, then `refresh.py --ok <id>`. Never `--ok` one that was
   not looked at: say it is still open. A figure or list from the game typed into the code gets a line in `local/tools/rules.json`.
4. If it lists the tools the analysis runs on: move them with `local/tools/pin.py`, test, then push (`docs/analysis.md`, The versions it runs on).
5. Commit `cr_prices.json` too: `--update` and `--ok` write into it whether the line "the game has moved on" stays up on the page.
6. Tell the owner in plain words what changed, what still holds and what could not be checked. Then as below.

Before saying it is done:

1. Check the part you changed. The full test suite runs at most once a day, or when the owner asks.
2. Add the change to `local/data/changelog.json` if a user would notice it. A headline change also gets a `short`: one plain line
   for people who skip the details (Highlights and What's new show only those). Most entries have none.
3. Update the notes in the same commit. `HANDOFF.md` stays one page (under 130 lines): take the finished item out, no story of how it was done.
   How the part works, figures that are our own choice, "Not tested" and "Not done" go in the area's file under `docs/`, in place of what they make out of date.
   What only the owner can try (the game, the trade site, a phone) gets a line in `docs/not-tried.md`, or in the ten of `docs/release-test.md` when it matters more than one of those (never more than ten).
   A new page or button of the app's window goes into `local/tools/window_test.py` instead (`docs/app.md`, The window, tried by GitHub).
   Let the app see it by itself where it can (`local/seen.js`, `docs/app.md`, Seen while you play): he does not test by hand.
4. Pull again, then push to `main`. After a change to crafting, wait for Checks on GitHub (7 minutes): the crafting checks run there.
5. Publish to the existing live dashboard, never a new copy: `local/tools/publish.py` (the steps are at its top) makes every part and names what is behind; done when it says LEVEL. Say plainly what is live, what is only on `main` and what is released.

**Releases:** at most one a day, sooner only for something broken. A finished change goes to `main` and the live dashboard and waits there.
When the owner wants one, in this order:

1. **A fresh checker.** One agent that built none of it tries to break what is new since the last release (a chat that built none of it does it itself). No team of agents. It gets the last release's commit and
   `docs/release-check.md`, and not what the builders think of their work.
2. Its faults are put right, each with a check that would have caught it, or written down under Next with a reason. What was put right is tried once more.
3. Set `local/version.json`. If `analysis/` changed, Deep analysis on Windows has to have passed on that commit (`HANDOFF.md`, Before a release).
4. Actions > Release > Run workflow on that commit: both jobs in the app's window have to pass, and the chat looks at their pictures (`docs/app.md`, The window, tried by GitHub).
5. Give him what is left of 4 to 8 of `docs/release-test.md`, those the changes can have touched; he releases once they have passed.

This repository is public: no names, builds, budgets, private links or keys in any file, `HANDOFF.md` and `docs/` included.
