# Handoff

Where the project stands, for whoever picks it up next. Keep it to one page: history belongs in `git log` and the change log.

Last updated: 27 Dec 2026, at commit a001841.

## Released
- Latest version tag: **2026.12.27.1**.
- **2026.12.27.2 is prepared but not tagged.** `local/version.json` and its notes are ready. It has the missing-states fixes,
  loot filter, Breakpoints and mods read by name. The notes leave out the last change, top players' passives read on demand.
- `main` was not compared with the live dashboard when this was written. Compare them before the next publish.

## In progress
Both read poe.ninja, which refuses for about an hour after roughly 100 build-code reads. Never run them in the same hour.
- **Good mods from this league.** `local/tools/read_worn.js` (about 108 reads) has not run to the end. Then `worn.py`
  updates the crafting data. Until then the page uses last league's mods and says so.
- **More test builds and top players' passives.** A bow build and an energy shield build through the full analysis, then
  passives for Deadeye and Lich into `local/data/top_builds.json` (about 60 reads).

## Next, in this order
1. **Uptime and rotation:** how often each buff and condition is really up, and the order to press skills.
2. **Currency per hour on Strats:** from estimates only, not the player's own tracked runs.
3. **Mapping score:** the analysis has a rough mapping estimate to start from.

Done from the same list: loot filter, Breakpoints. Dropped: character import (it needs a client ID from Grinding Gear Games).

## Undecided
- A Path of Exile 1 version: the same dashboard or a separate one.

## Decisions to keep
- **Look:** Ivory only, with a changeable accent. Minimalist, little text, pictures where possible. One Simple / Details switch
  changes every page. It has to work on a phone and a PC.
- **Crafting:** for profit, not for the player's own characters. Mods, base and odds decide; an estimated price never settles a
  close call. In the game, show craft or vendor, then only the next step.
- **Advice:** passives stay apart from gear and gems. Every upgrade gives a reason and a trade-off, and every passive change says
  where the points come from.
- **Conditions:** boss numbers count only what the build reliably keeps up. No change in Path of Building does not prove
  that something does nothing.
- **Sharing:** other players use the Windows app, which starts empty. The live dashboard is private.

## Traps
- A stored page file may be at most 256 KB. `build.py` says how much room is left.
- The live dashboard runs each script in a scope of its own, so `main.js` cannot read a variable from `more.js`. A plain browser
  test does not catch this.
- New page files do not load on the live dashboard: publish the output of `local/tools/live_fold.py`.
- After a change under `analysis/`, publish the stored guide too (`local/tools/live_kit.py`).
- A pushed version tag releases to everyone. Set `local/version.json` to the same version first.
