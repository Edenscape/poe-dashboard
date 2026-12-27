# Working on this repository

**Only analysing a character?** Skip this file and follow `analysis/SKILL.md`.

Changing the dashboard, crafting advisor, analysis or Windows app:

1. `git pull` first. Other chats push here, so an old copy can undo their work.
2. Read `HANDOFF.md`: what is released, in progress and next.
3. Do one item per chat. "Do the next item" means the first one under Next.
4. Read `README.md` for how to build and publish. Edit `src/`, not the files `build.py` makes from it
   (`dashboard/main.js`, `more.js`, `craft_app.js`).

Before saying it is done:

1. Check the part you changed. The full test suite runs at most once a day, or when the owner asks.
2. Add the change to `local/data/changelog.json` if a user would notice it. A headline change also gets a `short`: one plain line
   for people who skip the details (Highlights and What's new show only those). Most entries have none.
3. Update `HANDOFF.md` in the same commit: move the item, note what was not tested, remove what is out of date.
4. Pull again, then push to `main`.
5. Publish to the existing live dashboard, never a new copy. Say plainly what is live, what is only on `main` and what is released.

This repository is public: no names, builds, budgets, private links or keys in any file, `HANDOFF.md` included.
