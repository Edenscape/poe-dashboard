# The fresh check before a release

For the agent or chat that checks. Whoever built a change tests what they thought of; this is for what they did not. The steps around it are in `CLAUDE.md`, Releases.

**Checked so far:** everything up to `7124cdf` (2 Jan 2027: the sword rule, saving, Rage and charges, the jobs on GitHub, the box, what is seen while playing, currency per hour, the app's window, levelling plans), and the one fault that came out of it: a lich omen still led on some weak swords (`test_swords.py` holds it, tried again with 130 random swords, and by another chat with 150 more at that day's prices: none wrong).
Start from the commit named here or from the last release's tag, whichever is newer, and write the new one here when done. A way to try the sword rule that found what made-up cases missed: random mods from the game's own list on random bases and item levels, at the day's prices.

## What the app saw by itself
He does not test by hand, so nobody asks him to. The app notes while he plays which parts it saw work and which went wrong (`docs/app.md`, Seen while you play). Ask for one thing only: Settings > Seen while you play > Copy the list, pasted in the chat. No list yet, or a part that
is not in it: say that it was not seen, and go on.
- **POSSIBLE FAULTS** come first. Each has its name, what was expected and the item's text before and after. Make it again from that text (`local/tools/known/test_seen.js` and `test_learn.js` show how) before calling it a fault: he may have used another orb in between, or copied another seller's item. Real: put it right with a
  check that holds the same text, or under Next. Not real: if the app could have known, make its rule in `local/seen.js` stricter.
- **SEEN TO WORK** names the version it was last seen on. It counts for a part that has not changed since (`git log` from that version's tag): write "(seen on <version>)" behind its line in `docs/release-test.md`, or delete the line in `docs/not-tried.md`.
- **SEEN, NOT OFTEN ENOUGH** and **NOT SEEN YET** prove nothing either way.
- **LEVELLING PLANS** says how many of a plan's steps a character's own tree has, and which were not taken: that is where a plan went wrong, or where he chose otherwise (`docs/levelling.md`).
- **UNSURE RULES OF CRAFTING** is what his items settled (`docs/crafting.md`, Unsure rules).

## What to do
1. `git log` and `git diff <that commit>..HEAD` on `src/`, `dashboard/*.js` edited by hand, `local/*.js`, `app/` and `analysis/`. Read the code itself. Commit messages, the change log and `docs/` say what should be true: each of those sentences is something to try to prove wrong.
2. Write down where it could break before running anything. What has gone wrong here before:
   - two things at once, or one while another is still being worked out (a second copy, another character, a press during an analysis);
   - the same thing twice, going back halfway, closing and opening again, a fresh start with nothing saved;
   - what an older version saved, read by the new one;
   - an item, build or weapon set of a kind the builder did not have (a unique with variants, no damage of its own, one life);
   - the page and the box over the game, or Home, Build, Upgrades and Tree, each saying something else;
   - a phone, and the window at two thirds of the screen.
3. Try each in the real page or script. `local/tools/known/test_advice.py` shows how to open the app's page in a browser and copy items into it. Then run the ordinary checks for what changed.
4. A suspicion is a fault only once it was seen. Check a fault against the last release too: an old one is put right when the new part makes it easier to meet, or else goes under Next.
5. First make sure that the test is right: one that gives the same answer for everything is usually broken itself.

## What to report
For each fault: what the player would see, how to get there, how bad, and since when. Then what was tried and held, in a line, and what could not be tried here. No list of passes, and no opinions on taste.
