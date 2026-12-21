"""digest.py <out_dir> [build.xml] [tree.json]: one compact text page with every number the analysis needs, from run_modules.sh's JSON files.
Read this instead of probing the JSON files one by one."""
import json, os, re, sys
KEEP = re.compile(r'Spirit|Movement Speed|to (Strength|Dexterity|Intelligence|all Attributes)', re.I)  # never replace these
META = re.compile(r'(Base ID|UniqueID|Unique ID|Item Level|Quality|Sockets|LevelReq|Implicits|Rarity|Rare Name Word IDs):')
O = sys.argv[1]
# risks that say nothing about this build (game-wide notes, item rarity, charm slot counts): left out of the digest
GENERIC = re.compile(r'Item Rarity|Charm Slots|Bonded Runes|Sekhemas|Corrupted Blood 2x|Unmodeled PoB2 mechanic|Inactive Bonded|Thin Elemental Resist Overcap', re.I)
TREE_MAIN = None  # main-tree nodes (no weapon-set nodes), to drop passive paths that start from a weapon-set node
if len(sys.argv) > 3 and len(sys.argv) > 2:
    try:
        _T = json.load(open(sys.argv[3]))['nodes']; _x = open(sys.argv[2]).read()
        _spec = set((re.search(r'<Spec [^>]*? nodes="([^"]*)"', _x) or re.search('()', '')).group(1).split(','))
        _ws = set(i for g in re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', _x) for i in g.split(','))
        TREE_MAIN = (_spec - _ws, _T)
    except Exception: TREE_MAIN = None
ADJ = None
def reachable(path):
    """True when the path touches a main-tree node (or we cannot tell); False when it only joins weapon-set nodes."""
    global ADJ
    if not TREE_MAIN or not path: return True
    main, T = TREE_MAIN
    if ADJ is None:
        ADJ = {}
        for k, v in T.items():
            for c in v.get('connections') or []:
                j = str(c.get('id') if isinstance(c, dict) else c); ADJ.setdefault(k, set()).add(j); ADJ.setdefault(j, set()).add(k)
    ps = set(map(str, path)); nb = set().union(*[ADJ.get(i, set()) for i in ps]) - ps
    return bool(nb & main) or not nb
UNIQ = set()
if len(sys.argv) > 2:  # names of unique items, whose lines cannot be replaced
    import html as _h
    for body in re.findall(r'<Item id="\d+"[^>]*>(.*?)</Item>', open(sys.argv[2]).read(), re.S):
        ls = [l.strip() for l in _h.unescape(body).split('\n') if l.strip()]
        for i, l in enumerate(ls):
            if l.startswith('Rarity:'):
                if 'UNIQUE' in l.upper() and i + 1 < len(ls): UNIQ.add(ls[i + 1])
                break
def J(n):
    try: return json.load(open(os.path.join(O, n + '.json')))
    except Exception: return None
f = lambda v: '-' if v is None else format(int(round(v)), ',')
out = []
p = out.append
L, A, H, S = J('load'), J('audit'), J('hcaudit'), J('spirit')
if L:
    p('BUILD %s %s L%s, main %s (group %s)' % (L['class_name'], L['ascendancy_name'], L['level'], L['main_skill'], L.get('calculated_skill_group')))
    p('  life %s es %s ehp %s | res F%g C%g L%g Ch%g (overcap %g/%g/%g) | evade %g%% deflect %g%% armour %s phys red %g%%' % (
        f(L['life']), f(L['energy_shield']), f(L['total_ehp']), L['fire_resist'], L['cold_resist'], L['lightning_resist'], L['chaos_resist'],
        L['fire_resist_overcap'], L['cold_resist_overcap'], L['lightning_resist_overcap'], L['evade_chance'], L['deflect_chance'], f(L['armour']), L['physical_damage_reduction']))
    p('  str %s/%s dex %s/%s int %s/%s | spirit %s/%s | mana regen %.1f vs cost %.1f/s (%s per use) | %.2f uses/s crit %.1f%% x%.2f move %+.0f%%' % (
        L['str_total'], L['req_str'], L['dex_total'], L['req_dex'], L['int_total'], L['req_int'], L['spirit_reserved'], L['spirit_total'],
        L['mana_regen'], L['mana_per_second_cost'], f(L['mana_cost']), L['attack_cast_speed'], L['crit_chance'], L['crit_multiplier'], (L['movement_speed_mod'] - 1) * 100))
    p('  notables: ' + ', '.join(L['notables'])); p('  ascendancy: ' + ', '.join(L['ascendancy_notables']))
if A:
    s, r = A['sustainable_pinnacle_stats'], A['raw_stats']
    p('AUDIT sheet %s | sustainable %s (%+.1f%% inflation) | sustainable EHP %s | phys max hit %s' % (f(r['effective_dps']), f(s['effective_dps']), A['dps_inflation_pct'], f(s['total_ehp']), f(s.get('phys_max_hit'))))
    p('  flags: ' + '; '.join('%s %+.1f%%' % (x['flag'], x['dps_inflation_pct']) for x in A['stripped_flags'] if x.get('dps_inflation_pct') is not None))
    p('  attribute margins %s | overcaps %s' % (A.get('attribute_margins'), A.get('resist_overcaps')))
    if A.get('unselected_quest_rewards'): p('  unselected quests: ' + ', '.join(q['source'] for q in A['unselected_quest_rewards']))
    for w in A['warnings']:
        if not GENERIC.search(w): p('  ! ' + w[:220])
if H:
    p('DEFENCE max hits ' + ', '.join('%s %s' % (k, f(v)) for k, v in H['max_hits'].items()))
    for x in H['rip_risks']:
        if not GENERIC.search(x['title']): p('  RISK %s: %s' % (x['severity'], x['title'][:150]))
    for x in H['top_defensive_passives'][:6]: p('  def passive %s (%s pts, %+.1f%% EHP, %s gold): %s' % (x['name'], x['path_dist'], x['ehp_pct'], f(x.get('respec_gold_cost')), '; '.join(x['stats'])[:140]))
if S:
    p('SPIRIT ' + ', '.join('%s %s' % (b['label'], b['total_reserved']) for b in S['spirit_breakdown']) + ' | next: %s' % json.dumps(S.get('next_breakpoint'))[:300])
    p('  value scores: ' + ', '.join('%s %d' % (x['skill_name'], x['value_score']) for x in S['selected_skills']))
SU = J('supports')
if SU:
    p('SUPPORTS (main skill) ' + ', '.join('%s %.1f%%' % (x['name'], x['dps_contribution_pct']) for x in SU['current_support_impacts']))
    p('  baseline in the support run: %s (should equal the sheet; if not, the build is drifting)' % f(SU['current_support_impacts'][0]['dps_before'] if SU['current_support_impacts'] else None))
    p('  NOTE: the swap search is unreliable on drifting builds; measure any gem swap you recommend with stack_plan.py')
for nm in ('nodes_dps', 'nodes_ehp'):
    N = J(nm)
    if N:
        p(nm.upper())
        ok = [u for u in N['upgrades'] if reachable(u.get('path_node_ids'))]
        gone = [u['name'] for u in N['upgrades'] if not reachable(u.get('path_node_ids'))]
        if gone: p('  (left out, path starts from a weapon-set node so PoB drops it on load: %s)' % ', '.join(gone[:6]))
        for u in ok[:8]: p('  %s (%s pts) %+.2f%%/pt, path %s, gold %s: %s' % (u['name'], u['path_dist'], u['per_point_pct'], u.get('path_node_ids'), f(u.get('respec_gold_if_swapped')), '; '.join(u['stats'][:3])[:150]))
R = J('respec_dps')
if R and R.get('improved'):
    g = R['improved']; b = R['before']
    p('RESPEC drop %s add %s (%s points, %s gold): DPS %s -> %s, EHP %s -> %s (sheet; check the tree with treecheck.py)' % (g['removed'], g['added'], g['points'], f(g['respec_gold']), f(b['CombinedDPS']), f(g['after']['CombinedDPS']), f(b['TotalEHP']), f(g['after']['TotalEHP'])))
G = J('gearscore')
if G:
    p('GEAR LINES (removal delta: DPS / EHP; DEAD = no loss either way and replaceable)')
    for it in G['items']:
        uniq = it['name'].split(',')[0].strip() in UNIQ
        p('  [%s] %s%s' % (it['equipment_slot'], it['name'], ' (unique: lines are fixed)' if uniq else ''))
        for m in it['lines'] or []:
            if m['group'] == 'rune': continue  # rune text is aggregated oddly in this view; runes are judged elsewhere
            if META.match(m['text']): continue
            d = m['removal_delta'] or {}; dps, ehp = d.get('CombinedDPS', 0) or 0, d.get('TotalEHP', 0) or 0
            miss = [k[7:-6] for k in d if k.startswith('Missing') and d[k]]
            dead = not uniq and not KEEP.search(m['text']) and not re.match(r'(Charm|Flask|Jewel|Prospero)', it['equipment_slot']) and abs(dps) < 1 and abs(ehp) < 1 and not miss and m['group'] not in ('implicit', 'rune', 'enchant') and not m.get('must_not_remove') and 'fractured' not in m['group']
            p('    %-9s %-52s %8s %7s%s%s' % (m['group'], m['text'][:52], f(dps), f(ehp), ' NEEDED:' + ','.join(miss) if miss else '', '  DEAD' if dead else ''))
for fn in sorted(os.listdir(O)):
    if fn.startswith('w_') and fn.endswith('_dps.json'):
        slot = fn[2:-9]
        for o in ('dps', 'ehp'):
            W = J('w_%s_%s' % (slot, o))
            if not W: continue
            k = 'dps_per_unit' if o == 'dps' else 'ehp_per_unit'
            ws = sorted(W['weights'], key=lambda w: -(w['weight'] or 0))[:4]
            p('WEIGHTS %-11s %s: ' % (slot, o) + '; '.join('%s [%s-%s] w%.1f' % (w['stat_label'][:40], w['roll_min'], w['roll_max'], w['weight'] or 0) for w in ws))
# --- full coverage: every equipped slot, the uniques that fit it, charms and flasks with their triggers, every skill group
CI = J('coverage_input') or {}
ITEMS = {}
if len(sys.argv) > 2:
    import html as _h2
    XT = open(sys.argv[2]).read()
    bodies = {m.group(1): _h2.unescape(m.group(2)) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', XT, re.S)}
    _act = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % ((re.search(r'<Items [^>]*activeItemSet="(\d+)"', XT) or [None, '1'])[1]), XT, re.S)
    for m0 in re.finditer(r'<Slot [^>]*>', _act.group(1) if _act else XT):
        _i, _n = re.search(r'itemId="(\d+)"', m0.group(0)), re.search(r'name="([^"]*)"', m0.group(0))
        if not (_i and _n): continue
        nm, iid = _h2.unescape(_n.group(1)), _i.group(1)
        if iid == '0': ITEMS.setdefault(nm, None); continue
        ls = [l.strip() for l in bodies.get(iid, '').split('\n') if l.strip() and not l.strip().startswith('<')]
        rar = next((l.split(':', 1)[1].strip().title() for l in ls if l.startswith('Rarity:')), '?')
        ri = next((i for i, l in enumerate(ls) if l.startswith('Rarity:')), -1)
        name = ' / '.join(l for l in ls[ri + 1:ri + 3] if not META.match(l)) if ri >= 0 else '?'
        ITEMS[nm] = {'name': name, 'rarity': rar, 'corrupted': any(l == 'Corrupted' for l in ls), 'trigger': next((l for l in ls if l.startswith('Used when')), '')}
if ITEMS:
    p('COVERAGE (every slot must get a verdict in plan.coverage; EMPTY slots are an option too)')
    for nm, it in ITEMS.items():
        if re.match(r'(Arm|Leg) \d', nm): continue
        if it is None:
            # Ring 3, Charm 4-6 and Prospero's Coins exist only when something grants them; PoB lists them regardless
            if re.match(r'(Charm [1-3]|Flask|Ring [12]|Belt|Amulet|Helmet|Gloves|Boots|Body|Weapon 1$)', nm): p('  %-16s EMPTY' % nm)
            continue
        p('  %-16s %s [%s%s]%s' % (nm, it['name'][:60], it['rarity'], ', corrupted' if it['corrupted'] else '', ('  trigger: ' + it['trigger']) if it['trigger'] else ''))
for fn in sorted(os.listdir(O)):
    if not (fn.startswith('u_') and fn.endswith('.json')): continue
    U = J(fn[:-5])
    if not U or not U.get('ranked'): continue
    rk = U['ranked']
    dps = sorted([x for x in rk if (x['delta'].get('CombinedDPS') or 0) > 0], key=lambda x: -x['delta']['CombinedDPS'])[:3]
    ehp = sorted([x for x in rk if (x['delta'].get('TotalEHP') or 0) > 0], key=lambda x: -x['delta']['TotalEHP'])[:3]
    def _u(x):
        d = x['delta']; res = [k[:-6] + ' %+g' % d[k] for k in ('FireResist', 'ColdResist', 'LightningResist', 'ChaosResist') if d.get(k)]
        av = x.get('attribute_violations') or {}
        return '%s (%s) DPS %+s EHP %+s%s%s' % (x['name'], x['base_type'], f(d.get('CombinedDPS')), f(d.get('TotalEHP')), (' res ' + ','.join(res)) if res else '', (' ATTR SHORT ' + json.dumps(av)) if av else '')
    p('UNIQUES %-14s (%d fit; sheet, before prices and conditions) dps: %s | ehp: %s' % (U.get('equipment_slot'), U.get('candidate_count', len(rk)), '; '.join(map(_u, dps)) or 'none gain', '; '.join(map(_u, ehp)) or 'none gain'))
for fn in sorted(os.listdir(O)):
    if not (fn.startswith('sup_g') and fn.endswith('.json')): continue
    SG = J(fn[:-5])
    if not SG: continue
    cur = SG.get('current_support_impacts') or []
    cand = [c for c in (SG.get('candidates') or []) if not c.get('is_lineage') and ((c.get('dps_pct') or 0) > 0.05 or (c.get('ehp_delta') or 0) > 1)][:4]  # Lineage supports: lineage.py, with prices
    p('SKILL GROUP %s %s: supports %s | best legal swaps: %s' % (SG.get('group_index'), SG.get('active_skill_label'), ', '.join('%s %.1f%%' % (c['name'], c.get('dps_contribution_pct') or 0) for c in cur) or 'none',
      '; '.join('%s%s DPS %+.1f%% EHP %+s' % (c['name'], (' for ' + c['replaces_gem']) if c.get('replaces_gem') else '', c.get('dps_pct') or 0, f(c.get('ehp_delta'))) for c in cand) or 'none better'))
for b in ('boss_arbiter', 'boss_xesht'):
    B = J(b)
    if B:
        h = B.get('hc_slam_benchmark') or {}
        p('BOSS %s: %s slam target %s, survived %s, meets %s, fix %s' % (B['boss'], h.get('damage_type'), f(h.get('target')), f(B['max_hits'].get(h.get('damage_type', 'physical'))), h.get('meets_target'), (h.get('fix') or {}).get('notable')))
AB = J('ablate_all')
if AB:
    p('ABLATE (what each piece is worth; node rows that orphan nodes are path cuts, ignore them)')
    for e in AB['entries']:
        if e.get('orphaned_nodes'): continue
        p('  %s %s: DPS %+.1f%% EHP %+.1f%%' % (e['kind'], e['label'], e['dps_delta_pct'] or 0, e['ehp_delta_pct'] or 0))
fails = [fn[:-4] for fn in os.listdir(O) if fn.endswith('.err') and os.path.getsize(os.path.join(O, fn)) > 0 and not os.path.getsize(os.path.join(O, fn[:-4] + '.json'))]
if fails: p('FAILED MODULES: ' + ', '.join(fails))
print('\n'.join(out))
