---
name: "poe2-character-analysis"
description: "Run a full Path of Building analysis of a character in the user's PoE2 characters dashboard and write back the detailed result the dashboard shows (summary, upgrades with measured gains and trade links, skills and Spirit, build health, passives)."
---

# PoE2 character analysis

Use this when a character in the PoE2 characters dashboard shows "Analysis requested", or the user asks for a full analysis or refresh of a Path of Building build. The dashboard draws whatever is in `analysis.detail` on the character's document; this skill produces that document. The page needs no change for a new character.

Scripts compute; Claude chooses the changes and writes the words. Read `digest.txt`, never module JSON, logs or page files. Send script output to files and read only summary lines.

## Mode (the Analyse panel's choice, saved as `analysis.refresh`)
- **full** (also when the doc has no `analysis.plan` or `analysis.code_analysed`, or `changes.py` says `full`): every section.
- **smart:** `changes.py` picks the sections and gear slots from what changed since `analysis.code_analysed`. `unchanged`: re-measure the saved plan, nothing else.
- **custom:** exactly the ticked `sections`; every gear slot when `gear` is ticked.

Sections: `overview` (always: prep, audit, Spirit, max hits, the plan measured again), `gear`, `skills` (supports, Lineage), `passives`, `bosses` (boss checks, config what-ifs), `risks` (ablation).
In a refresh, start from the saved `analysis.plan` and rewrite only the rows of refreshed sections; keep other rows word for word, drop rows whose item, gem or node is gone. `finish.py` keeps the detail of sections not rerun.

## Where it runs
Python on Windows, macOS or Linux: `python3 -X utf8 <script>` in the cloud (`/home/claude/work`), `uv run --no-project --python 3.13 python -X utf8 <script>` on a PC. Prefer the player's PC when this chat has a shell there (`device_bash`): `engine.py` keeps poe2brain in `~/poe2-analysis` (or `--use <their poe2brain folder>`, read-only), and the mods folder lives at `<work>/runs/<doc id>/mods` so refreshes reuse results. Missing `git` or `uv`: say which, point to the dashboard's Settings > Setup checklist, run in the cloud. Say where it ran in `basis_extra`.

## Ground rules (the user set these)
- **Zero in PoB is not zero in game.** Never call a passive, gem or line idle from the sheet alone; check its condition. Run `node_value.py` on every passive you would give up and say what each trades.
- **Top trees.** Before choosing passives or supports, read poe.ninja adoption for the same ascendancy and main skill (`references/top-trees.md`). Popular nodes PoB scores at zero mean an unmodelled condition: keep them.
- **Every point is spent.** Never write "unspent", "spare" or "missing" points. Every passive row says what pays for it: `dealloc` (checked with `--tree`) or `"points_from": "levels"` (levels up to 100). `points_free` only with the player's own words in `points_free_why`. `stack_plan.py` and `assemble.py` enforce this.
- **Boss setup.** The audit strips Frenzy Charges and other flags. For a build built on one (Eviscerate spends Frenzy Charges), measure with it kept: `POE2BRAIN_AUDIT_KEEP=useFrenzyCharges,multiplierRage` (plus `customMods` when dropped passives were added back). Count a condition only when the build reliably makes it in boss fights; show both ways when a boss may not allow it; leave off conditions nothing in the build makes.
- **Engine current.** Start every run with `engine.py` (`--gamedata` only after a big patch or failed stat lookups). Name the PoB commit in `basis_extra`; if the sheet moved a lot since the last run, find which flag moved it.
- **Weapon sets.** Main-tree nodes count for every set, `<WeaponSetN>` nodes only while that set is out. Passives whose path starts from a weapon-set node drop on load: the digest leaves them out; never plan them. Attributes are judged per set (`weapon_sets.py`, run by `assemble.py`): an Intelligence shortfall that comes from another set's gems is not real.

## Standing preferences
- Use all of poe2brain's modules, not just PoB. Trade links only from poe2brain's trade module (`assemble.py` builds them).
- Say which buffs to run against max Spirit and each Spirit cost; the doc's `buffs_off` are off and measured without.
- Consider every slot and skill group: give each a verdict in `plan.coverage` (Upgrade with rank, Option, Keep, Empty, Drop; one sentence why).
- Every upgrade row (not Done or Keep) has `why` (beyond the number), `tradeoff` (what it costs, when not to take it) and `fits` (`map`, `boss`, `both`). Play focus from `data/users/<id>/settings` (`chars[<id>].focus`, else `focus`, else `map`): a change that trades mapping for boss damage is `boss` and never comes first for a mapper.
- Budget from `data/users/<id>/budget` (`div`); ask if missing; state it. Gear and Lineage gems are ranked by measured gain per divine of their cap and never go over the budget.
- Overcapped resistance is good. It is only waste when a rune is there purely for the surplus and could hold something better with every resistance still capped.

## Progress (the dashboard draws a bar from `analysis.progress`)
Three merges: start `{analysis: {status: "running", progress: {stage: "Reading the build", step: 1, steps: 4, started_at, updated_at, eta_s}}}` (`eta_s`: last run of the same mode in `analysis.runs`, else 900 full / 300 refresh), then `{stage: "poe2brain modules", step: 2}`, then `{stage: "Measuring the plan", step: 3}`. Keep each write's returned version. Note each stage's start time for `finish.py --stages`. If you stop early, set status back to `requested`.

## Steps
1. **Read the doc** once with `db_get ... as_file` and keep its version: `data/team/meta/main` for the Duelist, `data/users/<db_whoami id>/dashboard/characters/<id>` otherwise. Read `code`, `config_json`, `buffs_off`, `analysis.refresh`, `analysis.plan`, `analysis.code_analysed`, `analysis.config_hash`, `analysis.budget_used`, `analysis.sections_at`, `analysis.runs`. Full mode with code, config (`fnv` of sorted `[key, value]` pairs; 32-bit FNV-1a over UTF-16 units, start `0x811c9dc5`, prime `16777619`) and `buffs_off` all unchanged: ask before rerunning.
2. **Engine**, first, in the background: `engine.py`. It prints `poe2`, `tree`, `work`; `failed` must be empty.
3. **Prep:** save `code` to `code.txt` exactly (no trailing newline) and `analysis.code_analysed` to `prev.txt`, then
   `prep_build.py --poe2 <poe2> --out <dir> --code-file code.txt --prev-code-file prev.txt --skill-group <N> --config-json '<config_json>' [--quest-nodes <list>] [--buffs-off "<buffs_off>"]`
   It fixes what newer exports break, writes the config into the active ConfigSet, puts quest-reward passives on the tree, and proves the numbers are stable. **UNSTABLE: stop and bisect items.** Pick the main skill's group from `prep.json`. Then `dropped_nodes.py --build <dir>/build.xml --tree <tree> --group <N>`: add any dropped node's stats as a `CustomModifierBlock` and rerun prep with `--xml`. Unmappable quest keys go in the findings.
   Smart: `changes.py --code-file code.txt --prev-code-file prev.txt --config-hash <new> --prev-config-hash <saved> --budget <div> --prev-budget <saved> --risks-age-days <n> --out changes.json`; its `sections` and `slots` drive the rest. Buffs switched since add `skills`.
   **Conditions, before anything is measured:** `conditions.py --build <dir>/build.xml --tree <tree> --group <N> --configopts <configopts asset> --config-json '<config_json>' --prev <step 1 file> --config-out config.json --out conditions.json`. It reads the gems, worn items and passives and says which combat conditions the build makes: `on` (kept up on a boss: added to the config), `sometimes`, `mapping`, `auto` (PoB counts it already). When it `added` anything, rerun prep with `config.json` and use that as `<config_json>` in every later step; write it to the doc as `config_json` with the final merge and delete `config_base`. Every number, weight and gain is then measured with the conditions the build really has. Check each `on` against the ground rules yourself, and name any you overrule in `basis_extra`. An upgrade whose gain rests on a `sometimes` or `mapping` condition says so in its `tradeoff`, with both numbers.
4. **Modules**, in the background: `TREE=<tree> SECTIONS=<sections|all> NO_RUNES=1 run_modules.py <poe2> <dir>/build.xml <mods> <group> <budget> [slots]` (`NO_RUNES=1` when prep removed rune lines; slots only for a smart refresh). Copy `build.xml` to `<mods>/build_used.xml` (and `build_all_on.xml` when prep wrote one). Read `<mods>/digest.txt`.
   Lineage (full, `skills`, or `gear` with a changed budget): save the `datasets/lineage_prices` asset as `<mods>/lineage_prices.json`, run `lineage.py --mods <mods> --prices <mods>/lineage_prices.json --budget <div> --poe2 <poe2>`. Use it only as a shortlist: its sheet gains (and the digest's support swaps) are artefacts. Check each pick's condition and what it replaces, then measure the main skill's picks in the plan.
5. **Plan** (`plan.json`; see `examples/plan_example.json` and the docstrings of `stack_plan.py` and `assemble.py`):
   - Gear: replace `DEAD` lines (or say what you accept losing) with the slot's best-weight stat at a real roll (`modtiers.py "<words>" --item <type>`). Never replace Spirit, attribute, movement speed or `NEEDED:` resistance lines. PoB scores mana lines `DEAD`; they matter when skills cost Mana.
   - Gems: XML from `gemxml.py "<name>" ...`; put every gem swap you recommend in the plan.
   - Passives: from `NODES_DPS`/`NODES_EHP`, the respec and top trees.
   - Put every candidate in `alone` and the likely winners in `steps`, and measure once. Order steps: no-divine steps first, then gear by gain per divine of its cap. Rerun only if the numbers change the order or a row breaks.
   - Mana-based EHP with regen far below cost: `Skip` row with the reason.
6. **Measure:** `POE2BRAIN_AUDIT_KEEP=... stack_plan.py --poe2 <poe2> --xml <dir>/build.xml --plan plan.json --out measured.json --tree <tree>`. Check `breaks`.
7. **What-ifs** (every run unless `unchanged`: the page's live config figures come from them, and old ones describe the old build), in the background: `mkups.py <build> <spec> upgrades.json` (gear and `alloc` steps by final rank), `fresh.py <poe2> <build> <slot> <group>`, then `whatif.py --config-json '<config_json>' --code-file code.txt` with the `configopts` dataset asset and presets (`set` is only the change on top of the analysed config: `Pinnacle boss`; `Banner not planted`; `Nothing assumed` = the stripped flags off, which should reproduce the stripped audit). It measures each toggle alone and in pairs, and number options at several values; the page multiplies them (`references/detail-schema.md`).
   It tests every option on the Config tab and every quest reward (about 6 minutes: run it in the background, never in the foreground). `not_measured` should list only `presetBossSkills`. Then run `conditions.py` again with `--whatif whatif.json` and read its `unmatched` list: if the build makes one of those, add a rule and say so.
   **Live figures** (every run unless `unchanged`), in the background after `measured.json`, about 2 minutes: `live.py --poe2 <poe2> --xml <dir>/build.xml --tree <tree> --group <N> --plan plan.json --out live.json`. It measures gear stats, worn items, every support in every socket, reachable and dropped passives, buffs and charms one at a time, and the page adds them up on the Try changes tab, on the tree, and on the headline cards when an upgrade is ticked off. Run it after the plan's `rows` are final: it is keyed by rank. Things PoB cannot model but the build has (a flask buff, for example) go in `plan.json` `situ` (`{id, name, mods, note}`); a row that is that same thing gets `"live": {"situ": "<id>"}`.
8. **Write:** finish `rows`, `text`, `notes`, `coverage`, `basis_extra`, `points` in `plan.json` (tokens `{dps}` `{ehp}` `{sus}` `{prev_sus}` `{sheet}` `{phys}` `{top_sus}` `{top_pct}` `{top_ehp_pct}` `{cap_total}`), then
   `assemble.py --mods <mods> --plan plan.json --measured measured.json --poe2 <poe2> [--whatif whatif.json] [--live live.json] --conditions conditions.json --budget <div> --code-file code.txt --prev-code-file prev.txt --config-json '<config_json>' --buffs-off "<buffs_off>" --engine "<poe2brain and PoB versions>" --out doc.json`
   `postfix.py --doc doc.json --build <dir>/build.xml --tree <tree> --current <step 1 file>`
   `finish.py --doc doc.json --current <step 1 file> --mods <mods> --build <dir>/build.xml --tree <tree> --measured measured.json --plan plan.json --mode <mode> --sections <sections|all> [--slots "..."] [--audit-keep <flags>] --started <started_at> --stages '{"Reading the build": s, "poe2brain modules": s, "Measuring the plan": s, "Writing": s}'`
   Lineage gem rows: put the trade link from `lineage.json` (`link`) into the row in `doc.json` (cap = the row's budget share). Then one `db_write_files` merge of `doc.json` with the current version (re-read and retry if the user clicked meanwhile).
9. **Crafting advisor:** it is a view inside the dashboard and reads the character doc: nothing to publish.
10. **Change log** (only when the page, its data or this kit changes; a routine analysis adds nothing): one `data/team/changelog` doc (`d<yyyymmdd><letter>`, unused id) `{at, area: "Dashboard" | "Crafting advisor", character: "", title, detail}`; never edit `area: "Note"` entries. The Windows app has the same page and kit: they come from `https://github.com/Edenscape/poe-dashboard` (page in `src/` and `dashboard/`, this kit in `analysis/`), so make the change there too and release a version (README, Release).
11. **Check:** read `data/users/<id>/check` if present. Say you have not seen the page render unless you have.

## Wording
- Gains are measured percentages of boss (sustainable) DPS or EHP, in plan order. Label sheet-only numbers.
- A budget cap is never a price. Never invent an item or a roll that does not exist.
- Plain words. `detail` says what to swap and what to keep; `why` and `tradeoff` give the reasoning.
- Finish by saying what was not verified (prices, what prep changed, what PoB cannot model).

## Files
`ahead.py` (the Windows app's own run of steps 2 to 4; Claude only waits for it: see DEEP_ANALYSIS.md), `engine.py` (poe2brain, PoB, tree), `prep_build.py` (read the export, config, quests, stability), `changes.py` (smart refresh), `run_modules.py` + `digest.py` (modules, one page to read), `lineage.py` (Lineage shortlist with prices), `gemxml.py` (gem XML), `modtiers.py` (real mod tiers), `node_value.py` (cost of giving up a passive), `dropped_nodes.py`, `treecheck.py`, `measure_swap.py` (quick screen of one gear line), `stack_plan.py` (measure the plan), `audit_keep.py` (boss audit with flags kept), `mkups.py` + `whatif.py` (config what-ifs), `live.py` (what each part is worth, for the live figures), `tier_table.py` (the `modtiers` dataset behind P1/S1 in the item preview: rerun after a patch that changes mods), `assemble.py` + `extras_summary.py` + `trade_links.py` + `weapon_sets.py` (the document), `postfix.py` (weapon-set tree rows, history), `finish.py` (last corrections, refresh merge), `fresh.py`. `references/detail-schema.md` lists every field the page reads.

## The Duelist's setup
`config_json` (kept on `data/team/meta/main`): `useFrenzyCharges` true, `multiplierRage` 50, `bannerPlanted` true, `bannerValour` 50, `enemyIsBoss` None, and his quest strings. He confirmed Frenzy Charges and Rage are up in fights: boss setup `POE2BRAIN_AUDIT_KEEP=useFrenzyCharges,multiplierRage`, Banner shown separately. His exports have no campaign quest rewards; pass
`--quest-nodes "22820:59392,61963:28333,64768:37114,52660:51539,7855:47471,30762:24890,61559:37405,9654,14354,17386,34570,46213,48343,49123,49308,55625"` (Kabala Clan Relic, Rakiata's Lesson, Goddess of Justice Life, Venom Draught of Stone, the three resistance tattoos, then the fixed rewards; Seven Pillars not set).
Since 21 Dec 2026 he runs Constricting Command (Surrounded with four fewer enemies; PoB counts Surrounded as on), so skills cost Mana unless a support such as Atalui's Bloodletting moves the cost to Life. Last smart refresh (21 Dec, level 95, PoB 4ca8cb2): sheet 4,640,289, boss DPS 3,146,775, EHP 11,763, physical max hit 3,241.
His PoB file: `~/Documents/Path of Building (PoE2)/Builds/Unnamed build.xml` (stage it when no newer code was pasted; if it is newer than `code_at`, tell him to paste a new code).
