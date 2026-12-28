# The plan's own weights, and how far it moves when they do

The plan ranks every measured change by one sum. Four kinds of figure in it are our own choice, not the game's. They are kept
in `scripts/knobs.py`:

| What | Today | Where it acts |
|---|---|---|
| 1% of defence against 1% of boss DPS (`WE`) | 0.4 for bosses, 0.5 for mapping, 0.6 for both | `autoplan.py`: what is looked for, what is good enough, the order |
| 1% movement speed (`WM`), 1% of the clear estimate (`WC`) | 0 and 0, 0.6 and 0.3, 0.3 and 0.15 | the same, while mapping |
| What the defence figure is made of (`W`, `REC`, `LEECH`) | EHP 50%, weakest hit 30%, chaos hit 10%, thresholds 10%; 1% of the pool back a second counts 2%; leech half | `defence.py` |
| How much of a boss fight a condition has to be held to count (`BAR`) | 90% | `ahead.py`: Shock, a planted Banner, Exposure that Shock keeps up |
| The whole rares a gear step is measured with (`WHOLE`) | cheap: 3 useful lines on the 4th best tier; fair: 4 on the 3rd; strong: 5 on the 2nd | `whole.py`. Not moved by `sway.py` |

## The one weight that is the player's (28 Dec 2026)
What defence is worth is set per character: Settings > Damage or defence. Glass cannon halves the figure in the table, Balanced
leaves it, Tank doubles it (`knobs.SAFE`, the request's `safety`). The analysis names the setting in its finding about the
weights, and everything below that halves or doubles a weight starts from the player's figure. On the sample Spark build Tank
keeps 12 of 16 steps, drops 4 and adds 3; Glass cannon changes none.

## What every analysis says
`sway.py`, called at the end of `autoplan.py`, takes what was measured and moves one weight at a time: defence, movement speed and
clear to half and to double, the defence figure to EHP alone and to the weakest hit first (30 / 50 / 10 / 10), recovery to half
and double. For each it runs `autoplan.py`'s own picking again (the lines between `# <pick>` and `# </pick>`, on a copy, with
measuring switched off) and holds each step to the score it has to keep once stacked. A step that would be none gets "A close
call, by our own weights" in its row, with the weight from which it moves; one finding sums it up. A condition held between 90%
and 97% of the fight, or left out between 80% and 90%, gets a finding of its own. It costs under a second.

It is a floor. The weights also decide what is looked for before anything is measured (which lines of a piece are worth
replacing, which uniques are tried), and a step that leaves frees a slot, points or money. Only a whole run shows that.

## What whole runs showed (28 Dec 2026)
`scripts/reweigh.py` runs the whole choosing again with each weight (`POE2_KNOBS`); `local/tools/sway_check.py <run folder> --kit <kit>`
prints it beside what `sway.py` had said.
poe2brain 0.10.2, Path of Building cce19dd.

| Build | Steps | Stay whatever the weight | What moved them | The analysis had named |
|---|---|---|---|---|
| `test_spark` (weak caster, both, 40 div) | 16 | 11 | defence double: 4 steps out, 3 in. EHP alone: 2 out, 1 in. Nothing else moved a step | 3 steps: 2 of the 5 that moved, and 1 that did not |
| `test_shock` (strong melee, mapping, 260 div) | 6 | 4 | defence double: 2 out, 4 in. EHP alone: 2 out, 6 in. Defence half, weakest hit first, recovery double: 1 out each time (the same step), 1 in | 2 steps: both that moved, and no other |

- **Movement speed and clear moved no step** on either build, at half or at double. They changed the order once.
- **Recovery at half and the weakest hit first** moved nothing on the caster and one marginal step on the melee build.
- **What defence is worth is the weight that matters**: doubled, a quarter to a third of the steps change, and they change to
  defensive pieces and passives, as one would want. Halved, next to nothing moves: the plans are damage plans already.
- The step that moved for almost any weight on the melee build was the chaos resistance piece, which is in the plan as one row
  among others and scores close to its bar.
- The steps the analysis did not see coming were uniques and rares for a slot that the run with the other weight measured and
  today's run did not (The Taming, a rare with Energy Shield). That is the floor above.

**The bar.** `test_shock` holds Shock about 94% of a boss fight, so it counts. A whole analysis with the bar at 97%
(`POE2_KNOBS={"bar": 0.97}`) reads 13.3 million boss DPS where today's reads 17.2 million (Shock, and the Exposure it keeps up, are
gone). Of the 6 steps, 5 stay, the gloves get another damage line, and 3 steps are added. So the bar moves the headline by a
quarter on a build that sits near it, and the plan by less. A build far from the bar on either side is not touched by it.
Since 28 Dec 2026 the analysis says that figure itself (`sway.other`, read from the what-ifs: Shock off, each Exposure it holds
up off, times how far those land from their product): 13.3 million on `test_shock`, the same as the whole run.

## From the app: Check the weights (28 Dec 2026)
The Windows app runs `reweigh.py` on a finished analysis of its own (the folded line under the character, `wtBox` in `local/app.js`)
and keeps the result with the character as `analysis.detail.weights`. `autoplan.py` leaves `ahead_kept.json` and
`request_kept.json` in the run folder for it, and with `--plan-to` writes the plan and its working files to `<run>/weights/`, so
the analysis's own `plan.json`, `sway.json` and `timing.log` are not touched. `test_spark` through the app: 11 of 16 steps hold,
the same steps out and in as the table above, 4:18 on two cores. The bar is not tried there.

Run the tool again after a change to `knobs.py`, `sway.py` or how `autoplan.py` picks, and put what it shows here.
