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
- `checks[]`: `{check, area, value, target, unit, status: ok|warn|info, note}`.
- `risks[]`: `{severity: critical|high|medium|info, title, summary, mitigation}`.
- `skills[]`: `{skill, kind, supports (comma list), spirit_cost, spirit_now, spirit_rec, verdict: Keep|Use|Option|Drop, note}`. `spirit_now` is what runs today, `spirit_rec` after your additions; the meters sum them against `kpis.spirit_total`.
- `supports[]`: `{name, contribution_pct, note}` for the main skill.
- `upgrades[]`: ranked, `{rank, upgrade, slot, cost: Free|Points|Gear|Spirit|Keep|Skip|Done, gain_dps, gain_ehp, evidence, do_now (bool), detail, links: [{label, url}]}`. `do_now` rows feed the Overview "Do next" cards (first three).
- `tree`: `{rows: [{label, points, note}], weapon_sets}`; `passives_defence[]` and `passives_damage[]`: `{name, points, stats, gain, gold}`.
- `tree_nodes[]`: allocated passive ids from the PoB `<Spec nodes>`; the Passives tab draws the whole tree with these lit.
- `tree_sets`: optional `{set1, set2, set3}` lists of node ids from `<WeaponSet1..3 nodes>`; the map colours those nodes by weapon set instead of as core.
