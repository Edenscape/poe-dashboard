# The fresh check before a release

For the agent or chat that checks. Whoever built a change tests what they thought of; this is for what they did not. The steps around it are in `CLAUDE.md`, Releases.

**Checked so far:** everything up to `822b504` (1 Jan 2027, the sword rule, the folded builds and the rough prices with it), and the faults that came out of it. What put those right (sword rule, twice: `test_swords.py`, saving, Rage and charges, the jobs on GitHub) and the base tier pill came after, and no fresh eye has been over them. Start from the commit named here or from the last release's tag, whichever is newer, and write the new one here when done.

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
