# Handoff

Where the project stands, for whoever picks it up next. Keep it to one page: history belongs in `git log` and the change log.

Last updated: 27 Dec 2026, after the refused tag push for 2026.12.27.2.

## Released
- Latest version tag: **2026.12.27.1**.
- **2026.12.27.2 is prepared but not tagged.** `local/version.json` and its notes are ready. It has the missing-states fixes,
  loot filter, Breakpoints, mods read by name, How to play it and the plain-copy notice. The notes leave out top players' passives read on demand.
  27 Dec 2026: the page checks passed on the repo (70 of 70), but the tag push was refused from a Claude chat (403; pushes to
  `main` work). The owner tags it: GitHub > Releases > Draft a new release > tag `v2026.12.27.2` on `main`, or `git push origin v2026.12.27.2`.
- The live dashboard has the same page files as `main` (compared file by file, 27 Dec 2026), and the stored analysis guide.

## In progress
Both read poe.ninja's build codes. Measured 27 Dec 2026: about 20 reads, then it refuses (429), and gives back roughly one read
every two minutes. Repeated refusals turn into an hour-long one. Never run them in the same hour.
- **Good mods from this league.** Blended: `local/data/worn_counts.json` holds 36 builds of this league (2 visits, Abyssal Lich
  to Gemling Legionnaire in A to Z order, so casters still weigh heavy), each counted in full, with last league filling in to a
  weight of 100 (`worn.py`). To add a visit: `local/tools/read_worn.js` with START set to `next` from that file, save `__W.text`,
  then `worn.py --add`, `worn.py`, `worn.py --prices`, publish. About four more visits, 45 minutes or more apart.
- **More test builds and top players' passives.** A bow build and an energy shield build through the full analysis, then
  passives for Deadeye and Lich into `local/data/top_builds.json` (about 60 reads).

## Next, in this order
1. **Currency per hour on Strats:** from estimates only, not the player's own tracked runs.
2. **Mapping score:** the analysis has a rough mapping estimate to start from.

Done from the same list: loot filter, Breakpoints, uptime and rotation. Dropped: character import (it needs a client ID from Grinding Gear Games).

## Uptime and rotation: what is there and what is not (27 Dec 2026)
`analysis/scripts/rotation.py` writes `detail.rotation`; the Skills tab draws it as How to play it (`dashboard/live.js`, `rotation`).
- A percentage only where the figures give one: lasts over ready-every, Shock, always on. A banner, a parry, Rage, charges a
  skill spends and Fully Broken Armour say what they depend on. Next step if wanted: Glory per hit, Rage filled per second.
- A character shows the panel after its next analysis. Nothing was written into saved characters.
- Tested: unit cases, the four test builds by hand, one full run of the app's analysis on the sample build, the panel on a PC
  and a phone in Simple and Details. Not tested: a bow build, a build with a curse or a mark, a totem build, the Windows window.

## Reading items (27 Dec 2026)
- A detailed copy (Ctrl+Alt+C) is read by each mod's name; a real one with two hybrids, fractured and crafted mods read right.
- A plain copy cannot always tell a hybrid from single mods. When more than one set fits, the card and the drop verdict say to
  copy with Ctrl+Alt+C. A magic item's name settles its mods (tested on generated items only, not a real magic copy).
- The live dashboard's crafting data has no mod names yet, so by-name reading only works in the Windows app from the next release.
- Not tested: the drop verdict's wording through "Watch items I copy" in the real app.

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
