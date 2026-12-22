# analysis.detail schema (what the dashboard page reads)

All strings are plain text. The page escapes them. Trade urls are only shown when they start with `https://www.pathofexile.com/trade2/search/`.

Character doc (`data/users/<user id>/dashboard/characters/<id>`):
- `analysis.status`: `requested` | `done`; `analysis.done_at`, `engine`, `budget_used`, `headline`, `findings[]` (short strings), `detail` (below).

`detail`:
- `built_at`, `basis` (one sentence on the setup the numbers use).
- `summary[]`: 3 to 5 sentences. First is the headline, the page shows it large.
- `kpis`: sheet_dps, sustainable_dps, inflation_pct, life, es, ehp, evade, deflect, armour, evasion, phys_reduction, move_pct, attacks_per_s, crit_chance, crit_multi, spirit_total, spirit_reserved, spirit_unreserved, mana_regen, mana_cost_per_s, points_allocated, points_expected.
- `defence[]`: `{type, max_hit}` for Physical, Fire, Cold, Lightning, Chaos. The shortest is drawn red.
- `ladder[]`: `{step, label, cost, dps, ehp, note}`; step 0 is the sheet, 1 the sustainable number, then each stacked upgrade in the order measured.
- `checks[]`: `{check, area, value, target, unit, status: ok|warn|bad|info, note}`. Attribute checks also carry `weapon_set` (the tightest set) and `per_set: [{set, have, need}]`.
- `risks[]`: `{severity: critical|high|medium|info, title, summary, mitigation}`.
- `skills[]`: `{skill, kind, supports (comma list), spirit_cost, spirit_now, spirit_rec, verdict: Keep|Use|Option|Drop|Off, note, buff_off}`. A buff the player switched off on the Skills tab (the doc's `buffs_off`) has `verdict: Off`, `spirit_now: 0`; the page also applies the doc's current `buffs_off` live, so a toggle shows before the next analysis. `analysis.buffs_off` records what the analysis assumed. `spirit_now` is what runs today, `spirit_rec` after your additions; the meters sum them against `kpis.spirit_total`.
- `supports[]`: `{name, contribution_pct, note}` for the main skill.
- `upgrades[]`: ranked, `{rank, upgrade, slot, cost: Free|Points|Gear|Spirit|Keep|Skip|Done, gain_dps, gain_ehp, evidence, do_now (bool), detail, why, tradeoff, fits: map|boss|both, links: [{label, url}]}`. `why` and `tradeoff` show as labelled lines under the detail; `fits: boss` is flagged when the character's focus is mapping. `do_now` rows feed the Overview "Do next" cards (first three).
- `tree`: `{rows: [{label, points, note}], weapon_sets}`; `passives_defence[]` and `passives_damage[]`: `{name, points, stats, gain, gold}`.
- `tree_nodes[]`: allocated passive ids from the PoB `<Spec nodes>`; the Passives tab draws the whole tree with these lit.
- `tree_sets`: optional `{set1, set2, set3}` lists of node ids from `<WeaponSet1..3 nodes>`; the map colours those nodes by weapon set instead of as core.
- `coverage[]`: `{area: Gear|Charms and flasks|Skills, slot, item, verdict: Upgrade|Option|Keep|Empty|Drop, note, rank}`. One entry per equipped slot and skill group; the page lists them under the upgrades as "Everything that was checked", linking `rank` to its upgrade row.
- `conditions[]`: written by `conditions.py`, never by hand. `{var, value, label, state: on | sometimes | mapping | auto, why, by: [what makes it], assumed (switched on by the analysis), off_by_player}`. The Config tab shows them with a switch and takes the numbers from `whatif`.
- `whatif`: written by `whatif.py`, never by hand. `base {dps, ehp, phys_max_hit}` (the sheet with the analysed config), `config_used` (that config_json, whole), `unset {var: value}` (what an option goes back to when its override is removed), `toggles[] {var, value, label, dps, ehp, phys_max_hit, gains: {rank: [dps_pct, ehp_pct]}}`, `flat[]` (options that move nothing), `pairs[] [i, j, dps, ehp, phys]` (toggle indexes, and how far the two together land from their product), `presets[] {name, note, set, dps, ehp, phys_max_hit, gains}` (`set` = only the change on top of `config_used`), `gains_base`. The page multiplies these for whatever config is on screen: one or two changes are PoB's own numbers, more are an estimate marked ≈ (tested 23 Dec 2026 on the Duelist: within 0.3% for two changes, 1.6% for four). The boss figures use the same maths with a Pinnacle boss and no Banner.
- `config_base` on the character document (not in the analysis) is the page's own copy of the analysed config, kept at the first change. Leave it alone.
- `live`: written by `live.py`, never by hand; `v` 1. Changes are `[dps, ehp, phys]` in hundredths of a percent on the boss setup: `stats {key: [[amount, dps, ehp, phys], ...]}`, `weapons {slot: {phys, aps, crit}}`, `items {slot: {name, base, type, lines, runes, arm, eva, es, wpn, x}}` (`x` = what losing a line costs), `ups {rank: {r, slot | gem | add, drop | situ}}`, `gems {skill, now, r: {support: [per socket]}, none, fam, lin}`, `add {node: r}`, `drop {node: r}` (with everything hanging off it), `buffs {name: {on, r, spirit}}`, `situ[]`, `res`, `spirit`, `points`. Tested 23 Dec 2026 on the Duelist: pasted items within 0.8% DPS and 2% EHP, passives within 0.4% DPS and 1.4% EHP.
