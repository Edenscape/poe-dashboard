# Levelling plans for a new character

Asked for on 30 Dec 2026: say the ascendancy and the skill of a character that is not made yet, and get a plan for every act (level, skill, supports, passives), made again after each act.
`analysis/scripts/levelplan.py` makes the plan. **There is no page for it yet** (Next in `HANDOFF.md`).

## How to run it
`engine.py` first (half a minute), then `levelplan.py --asc "Titan" --skill "Sunder" --poe2 <poe2> --tree <tree.json> --out plan.json` (`--weapon "Two Hand Mace"` when the skill can use several).
Ten to fifteen minutes on two cores. `local/tools/test_levelplan.py plan.json --tree <tree.json>` holds the result to what the game allows.
After an act: the same with `--act <the next one> --code-file <their build code>`. It starts from the passives and the level in that code and plans the acts that are left.

## What it does
- **The way there** (`ACTS`, `GEM`, `SUP`): for every act its boss's area level, taken as the character's own level, the passive points (level less one, and four an act), Spirit (30, 60 from act 3, 100 from act 5), the
  trials (two Ascendancy points in act 2, two more in act 3) and which uncut gems drop. From two sites that read the 1.0 game files and agree; the support gem levels are the ones `autoplan.py` already had. `--levels` changes the levels.
- **Where it is going** (`goal`): what the top players of that ascendancy and skill take. This league's own trees where `top_builds.json` has them (three builds so far), else last league's trees of the ascendancy from
  poe2brain's build index. Its supports, Spirit skills, keystones and Ascendancy passives come from `top_builds.json`, which is this league's.
- **Passives** (`grow`): from the class start, always the cluster with the most gain for each point, measured at that level, times how many top players take it. Five clusters close by that they do not take are measured too. Nothing
  is refunded between acts. One that shows nothing yet waits (half weight, a keystone a third): often it pays once gear or charges are there, so its row says so (`idle`) and never that it does nothing.
- **The skill** (`stand_in`): the main one from the act its gem drops in. Before that, the closest in kind with the same weapon that deals most, with two others named. One that levelling guides for 1.0 play with that class
  (`GUIDES`, read 30 Dec 2026 from leprestore, raidrelay, conquestcapped and mgn.gg; none yet for Monk and Shadow) counts for more, as Path of Building cannot see how a skill clears.
- **Supports** (`supports`): only those that drop by then, one at a time by gain, with up to 15 points on top for what top players use.
- **Spirit skills** (`reserved`) that fit in what the act gives, and three other skills top players use that can already be cut (`also`).

## Tried
Titan with Sunder, Master at Arms with Eviscerate and Stormweaver with Comet, whole, and the Titan once more from act 3 with a build file: the same plan came out. Read against what is known: the Titan takes Colossal Capacity and Hulking Form at
the trials, the Duelist goes Perforate, Cyclone, Eviscerate, and the Sorceress Ember Fusillade, then Comet from act 3, as guides and top players do. At level 65 the Titan has 18 of the 34 notables most taken at level 96 and up.

## Our own figures
Gear is plain rares of that level (`gear`): life and one resistance a piece, one good damage line on the weapon. It is the same for everything compared, so the order holds better than the DPS shown. 1% of EHP counts for half of 1% of damage in
acts 1 and 2, three quarters in 3 and 4, the same in 5 and 6 (`WES`): in the early acts killing fast is most of staying alive. Support sockets: two in act 1, three from act 2, four from act 5.

## What it does not know
- How a skill plays. Path of Building ranks the skill for the acts before the main one, and it knows nothing of clearing, set-up or mana. Check that one with a levelling guide.
- Quest choices, uniques and gear worth buying, runes, jewels, weapon set passives (the quest points are spent on the main tree), charges and other conditions, minions beyond what Path of Building counts.
- Duelist and Shadow did not exist last league: without a read of this league's trees (`analysis/references/top-trees.md`, one build each) their plan rests on keystones, Ascendancy passives and Path of Building alone.
- Nothing was played.

## The page (not built)
- **Start:** Add a character gets a second way in, "Not made yet": ascendancy, main skill, weapon. The app makes the plan itself; on the live dashboard Claude does, as with an analysis.
- **What it shows:** the act you are on, open: the skill and its supports, the next cluster to take on the tree, what to do at the trial, what to look for on gear. The other acts are closed. One step first, as everywhere else.
- **After an act:** paste the new build code. The plan says what differs from it, keeps what was taken, and makes the acts that are left again. At level 65 the ordinary analysis takes over.
- **Stored** as `level_plan` on the character's document (about 25 KB), so the character becomes an ordinary one once it has a code.
