"""assemble.py: build the dashboard's analysis document from run_modules.sh outputs, stack_plan.py's measurements and
the plan's prose, so only the judgement (which changes, and the words) is written by hand.

usage: assemble.py --mods <run_modules out_dir> --plan plan.json --measured measured.json --poe2 <poe2> \
                   [--whatif whatif.json] [--budget 100] [--code-file code.txt] [--prev-analysis prev.json] --out doc.json

plan.json adds to stack_plan.py's keys:
 "coverage": [ {"area": "Gear|Charms and flasks|Skills", "slot": "Belt | Charm 1 | War Banner", "item": "what is there now",
                "verdict": "Upgrade|Option|Keep|Empty|Drop", "note": "why, in a sentence (uniques considered, trigger, trade-off)", "rank": <upgrade row rank or null>}, ...],
 "rows": [ {"key": "<a step or alone key, for measured gains>", "upgrade": "...", "slot": "Gloves", "cost": "Free|Points|Gear|Keep|Skip|Cheap",
            "do_now": true, "detail": "prose; {dps} {ehp} {sus} {prev_sus} are filled from the measurement",
            "why": "why this pick for this build, beyond the number (what it fixes, why it beats the alternatives)",
            "tradeoff": "what it costs or gives up, and when not to take it (mapping vs bosses, defence vs damage)",
            "fits": "map|boss|both",                         # who it helps: the page flags boss-only picks for mappers
            "ladder": "+ Gloves: 16% attack speed",          # steps only: the plan line on the Upgrades tab
            "cap": 20,                                         # gear: budget share in div (a cap, never a price)
            "links": [{"label": "16%+ attack speed, +2 melee, 100+ life", "cat": "gloves",
                       "stats": ["#% increased Attack Speed >= 16", "# to Level of all Melee Skills >= 2", "# to maximum Life >= 100"]}],
            "gain_dps": "+1.0%", "gain_ehp": "..." }     # only for rows with no key (not measured)
 ],
 "text": {"headline": "...", "summary": ["..."], "findings": ["..."]},   # tokens: {sheet} {sus} {infl} {ehp} {phys} {ele} {chaos}
                                                                       # {top_sus} {top_pct} {top_ehp_pct} {cap_total}
 "notes": {"skills": {"Herald of Ice": "..."}, "supports": {"Heightened Charges": "..."}, "checks": {"Strength": "..."}},
 "basis_extra": "anything prep_build.py changed that the reader should know"
Writes {"analysis": {...}} ready for db_write_files merge (status done, hashes, progress removed).
"""
import argparse, datetime, json, os, re, subprocess, sys
ap = argparse.ArgumentParser()
for k in ('--mods', '--plan', '--measured', '--poe2', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--live'); ap.add_argument('--rotation'); ap.add_argument('--conditions'); ap.add_argument('--whatif'); ap.add_argument('--budget', type=float, default=100); ap.add_argument('--code-file'); ap.add_argument('--prev-code-file', help='the code the previous analysis measured (analysis.code_analysed before this run)'); ap.add_argument('--config-json', default='{}')
ap.add_argument('--buffs-off', default='', help='Spirit buffs the player marked off, comma separated (the doc\'s buffs_off)')
ap.add_argument('--tree-marks', default='{}', help='passives the player marked on the tree (treepath.mark): {"have", "gone"} as saved, {"add", "drop"} what that changed in the code')
ap.add_argument('--engine', default='poe2brain 0.10.0 with Path of Building 2 (01b8050), offline (no live trade prices)')
a = ap.parse_args(); a.buffs_off = [b.strip() for b in a.buffs_off.split(',') if b.strip()]; here = os.path.dirname(os.path.abspath(__file__))
def J(n):
    try: return json.load(open(os.path.join(a.mods, n + '.json')))
    except Exception: return None
L, A, H, S, SU = J('load'), J('audit'), J('hcaudit'), J('spirit'), J('supports')
X = open(os.path.join(a.mods, 'build_used.xml')).read() if os.path.exists(os.path.join(a.mods, 'build_used.xml')) else None
ND = {u['name']: u for u in (J('nodes_dps') or {}).get('upgrades', [])}
NE = {u['name']: u for u in (J('nodes_ehp') or {}).get('upgrades', [])}
P, M = json.load(open(a.plan)), json.load(open(a.measured))
SOLO = P.get('trade') == 'none'   # nothing is bought: the caps only ordered the plan and no row shows one
if SOLO:
    for r_ in P['rows']: r_.pop('cap', None); r_.pop('links', None)
f = lambda v: '-' if v is None else format(int(round(v)), ',')
sp = lambda v: '\u2014' if v is None else ('+' if v > 0.04 else '\u2212' if v < -0.04 else '') + '%.1f%%' % abs(v)
pc = lambda n, d: (n / d - 1) * 100

B = M['base']; sus, ehp = B['sus'], B['ehp']; sheet = A['raw_stats']['effective_dps']; mh = H['max_hits']
steps = {s['key']: s for s in M['steps'] if 'error' not in s}; alone = {s['key']: s for s in M['alone'] if 'error' not in s}
order = [s['key'] for s in M['steps'] if 'error' not in s]; top = steps[order[-1]] if order else B
in_plan = {s['key'] for s in P.get('steps', [])}
cap_total = sum(r.get('cap', 0) for r in P['rows'] if r.get('key') in in_plan)   # what the plan itself may cost: other gear rows are alternatives to it
TOK = dict(sheet=f(sheet), sus=f(sus), infl='%+.1f%%' % A['dps_inflation_pct'], ehp=f(ehp), phys=f(mh['physical']), ele=f(min(mh['fire'], mh['cold'], mh['lightning'])),
           chaos=f(mh['chaos']), top_sus=f(top['sus']), top_pct=sp(pc(top['sus'], sus)), top_ehp_pct=sp(pc(top['ehp'], ehp)), cap_total='%g' % cap_total)
fill = lambda t, extra={}: t.format(**{**TOK, **extra})

def links(r):
    out = []
    for l in r.get('links', []):
        if l.get('url'): out.append(dict({'label': l['label'], 'url': l['url']}, **({'tier': l['tier']} if l.get('tier') else {}))); continue   # already made and checked (autoplan.py)
        cmd = [sys.executable, '-X', 'utf8', os.path.join(here, 'trade_links.py'), '--poe2', os.path.dirname(os.path.dirname(os.path.dirname(a.poe2))), '--cat', l['cat'], '--cap', str(r.get('cap', a.budget))]
        for s in l['stats']: cmd += ['-s', s]
        u = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace').stdout.strip()
        if not u.startswith('https://www.pathofexile.com/trade2/'): sys.exit('trade link failed for %s' % l['label'])
        out.append({'label': l['label'], 'url': u})
    return out

rows, ladder = [], [
    {'step': 0, 'label': 'Sheet as saved', 'cost': 'Saved', 'dps': round(sheet), 'ehp': round(ehp),
     'note': 'Counts ' + ', '.join('%s (%+.1f%%)' % (x['flag'], x['dps_inflation_pct']) for x in [y for y in A['stripped_flags'] if y.get('dps_inflation_pct') is not None][:4]) + '. A Pinnacle fight does not hold them all.'},
    {'step': 1, 'label': 'What a Pinnacle fight gives', 'cost': 'Sustainable', 'dps': round(sus), 'ehp': round(ehp), 'note': 'The same build with those assumptions removed. Every step below is stacked on this number, in this order.'}]
for i, r in enumerate(P['rows'], 1):
    m = steps.get(r.get('key')) or alone.get(r.get('key'))
    row = {k: r[k] for k in ('upgrade', 'slot', 'cost') if k in r}; row.update(rank=i, do_now=bool(r.get('do_now')), evidence=r.get('evidence') or ('PoB-measured, sustainable setup' + (', stacked in plan order' if r.get('key') in steps else '') + (', price unchecked' if r.get('cost') == 'Gear' and not SOLO else '')))
    if m and not r.get('own_gain'):   # own_gain: passives for a weapon set the main skill does not use, so its numbers say nothing
        prev = B
        if r['key'] in steps: k = order.index(r['key']); prev = steps[order[k - 1]] if k else B
        row['gain_dps'], row['gain_ehp'] = sp(m['dps_pct']), sp(m['ehp_pct'])
        ex = dict(dps=row['gain_dps'], ehp=row['gain_ehp'], sus=f(m['sus']), prev_sus=f(prev['sus']))
        if m.get('breaks'): row['detail_warn'] = 'Breaks: ' + ', '.join(m['breaks'])
    else:
        row['gain_dps'], row['gain_ehp'] = r.get('gain_dps', '\u2014'), r.get('gain_ehp', '\u2014'); ex = {}
    row['detail'] = fill(r.get('detail', ''), ex)
    # the reasoning the player asked for (20 Dec 2026): why this pick for this build, what it costs or gives up, and
    # whether it helps mapping, bosses or both. Required on every row that is not Done or Keep.
    for k in ('why', 'tradeoff', 'get'):
        if r.get(k): row[k] = fill(r[k], ex)
    if r.get('fits') in ('map', 'boss', 'both'): row['fits'] = r['fits']
    if not r.get('after') and r.get('needs'): r['after'] = sorted(n for n, q in enumerate(P['rows'], 1) if q.get('key') in r['needs'] and q is not r)   # a plan written by Claude names the keys
    if r.get('after'): row['needs'] = [n for n in r['after'] if isinstance(n, int)]   # the ranks of the steps to do first
    if r.get('clash'): row['clash'] = r['clash']   # 'top': top players do not back it; 'pob': they take it and Path of Building sees no gain (agree.py)
    if r.get('unsure'): row['unsure'] = fill(r['unsure'], ex)   # one sentence: what makes it unsure (agree.doubt)
    if r.get('alone'): row['alone'] = True   # a notable on Path of Building's word alone: nobody has read top players' trees for this build
    if r.get('unread'): row['unread'] = r['unread']   # {'take', 'drop': [[passive, [lines]]]}: what Path of Building cannot read of the passives it moves (unread.py)
    if r.get('thin'): row['thin'] = r['thin']   # too few top players' trees were read to say whether they back it: how many. 'main': only main trees were counted, and few have it there
    if r.get('back'): row['back'] = r['back']   # what earlier advice it undoes (followed.py)
    if r.get('range'): row['range'] = r['range']   # a gear step measured with several whole items: the least and the best of them as multiples of the row's own result (autoplan.whole_words)
    if r.get('links'): row['links'] = links(r)
    # where the points come from (ALWAYS, owner 21 Dec 2026): stack_plan.py's record of what pays for the change. The
    # dashboard draws "nodes" on the Recommended tree and shows "pay" on the row.
    pt = (M.get('points') or {}).get(r.get('key'))
    if pt:
        row['nodes'] = {'add': pt['alloc'], 'drop': pt['dealloc']}
        if r.get('temp'): row['nodes']['temp'] = r['temp']   # taken on the way to a locked passive and refunded once it is open
        bits = []
        if pt.get('set'): row['nodes']['set'] = pt['set']
        if pt.get('from_set'): bits.append('%d open point%s in weapon set %d' % (pt['from_set'], '' if pt['from_set'] == 1 else 's', pt['set'])); row['nodes']['from_set'] = pt['from_set']
        if pt.get('dealloc'): bits.append('dropping ' + ', '.join(pt.get('drop_names') or map(str, pt['dealloc'])))
        if pt.get('from_levels'): bits.append('%d point%s from levelling (level %s)' % (pt['from_levels'], '' if pt['from_levels'] == 1 else 's', '%s to %s' % tuple(pt['levels']) if pt['levels'][0] != pt['levels'][1] else pt['levels'][0])); row['nodes']['from_levels'] = pt['from_levels']
        if pt.get('from_free'): bits.append('%d point%s you said are free' % (pt['from_free'], '' if pt['from_free'] == 1 else 's'))
        row['pay'] = 'Paid for by ' + ' and '.join(bits) + '.'
        if pt.get('opens'): row['pay'] += ' It also opens ' + ' and '.join('%d point%s in weapon set %s' % (v, '' if v == 1 else 's', n) for n, v in sorted(pt['opens'].items())) + '.'
        if pt.get('move'):  # weapon-set nodes the change moves to the main tree (stack_plan.py counts each as a main-tree point)
            row['nodes']['move'] = pt['move']
            sets = sorted(set(pt['move'].values()))
            row['pay'] += ' It also moves %s from %s to the main tree, which %s back.' % (', '.join(pt.get('move_names') or pt['move'].keys()), ' and '.join('weapon set ' + k[3:] for k in sets), 'gives that weapon set a point' if len(sets) == 1 else 'gives those weapon sets their points')
    elif r.get('cost') == 'Points' and r.get('cost') not in ('Skip', 'Done', 'Keep'):
        sys.exit('row %d (%s) is a passive change with no measured alloc in the plan: every passive suggestion names its nodes and what pays for them' % (i, r.get('upgrade')))
    rows.append(row)
    if r.get('key') in steps:
        s = steps[r['key']]
        ladder.append({'step': len(ladder), 'label': r.get('ladder') or '+ ' + r['upgrade'], 'cost': ('%g div cap' % r['cap']) if r.get('cost') == 'Gear' and r.get('cap') else r['cost'],
                       'dps': s['sus'], 'ehp': s['ehp'], 'note': '%s this step (%s DPS), %s on the sheet.' % (sp(s['dps_pct']), f(s['sus']), f(s['sheet']))})

# Damage, Balanced and Survival: the same rows in three measured orders (plans.py)
PLANS = M.get('plans')
if PLANS:
    def pstep(s):
        r = P['rows'][s['rank'] - 1]; sl = r.get('slot') or ''
        lab = r.get('ladder') or '+ ' + ('' if r['cost'] in ('Points', 'Free', 'Gems') or r['upgrade'].lower().startswith(sl.lower()) else sl + ': ') + r['upgrade'].split(', ')[0]
        return dict({k: s[k] for k in ('rank', 'dps', 'ehp', 'sus', 'ehp_n')}, label=lab, cost=('%g div cap' % r['cap']) if r['cost'] in ('Gear', 'Cheap') and r.get('cap') else r['cost'])
    PLANS = dict(PLANS, **({'budget': 0} if SOLO else {}), list=[dict(p, **({'cost': 0} if SOLO else {}), steps=[pstep(s) for s in p['steps']]) for p in PLANS['list']])

N = P.get('notes', {})
ov = lambda k: L[k + '_resist_overcap'] if k + '_resist_overcap' in L else 0
checks = []
for k in ('fire', 'cold', 'lightning'):
    v, o = L[k + '_resist'], ov(k); checks.append({'check': k.capitalize() + ' resistance', 'area': 'Resists', 'value': v, 'target': 75, 'unit': '%', 'over_cap': o if v >= 75 else 0, 'status': 'ok' if v >= 75 and o >= 10 else 'warn', 'note': ('Capped, %d over the cap.' % o) if v >= 75 else '%d short of the cap.' % (75 - v)})
checks.append({'check': 'Chaos resistance', 'area': 'Resists', 'value': L['chaos_resist'], 'target': 75, 'unit': '%', 'status': 'ok' if L['chaos_resist'] >= 75 else 'warn', 'note': 'Chaos max hit %s.' % f(mh['chaos'])})
# Attributes per weapon set (weapon_sets.py): PoB adds every gem's requirement to the set it measures, also gems used
# only in another set, so a set-3 warcry reads as an unmet requirement on set 1. Each set is judged on its own.
WS = {}
if X:
    _ws = os.path.join(a.mods, 'weapon_sets.json')
    _cmd = [sys.executable, '-X', 'utf8', os.path.join(here, 'weapon_sets.py'), '--poe2', a.poe2, '--xml', os.path.join(a.mods, 'build_used.xml'), '--out', _ws]
    if a.buffs_off and os.path.exists(os.path.join(a.mods, 'build_all_on.xml')): _cmd += ['--all-on-xml', os.path.join(a.mods, 'build_all_on.xml'), '--buffs-off', ','.join(a.buffs_off)]
    subprocess.run(_cmd, capture_output=True)
    try: WS = json.load(open(_ws))
    except Exception: WS = {}
SETS = WS.get('sets') or []
attr_ok = True
for k, nm in (('str', 'Strength'), ('dex', 'Dexterity'), ('int', 'Intelligence')):
    if SETS:
        need = [x for x in SETS if (x[k][1] or 0) > 0]
        bind = min(need, key=lambda x: x[k][0] - x[k][1]) if need else SETS[0]
        h, q = bind[k]
        per = '; '.join('set %d: %d of %d%s' % (x['set'], x[k][0], x[k][1], (' (' + ', '.join(x['only']) + ')') if x['only'] and x is bind else '') for x in SETS)
        note = (('%d short in weapon set %d. ' % (q - h, bind['set'])) if h < q else ('%d spare in weapon set %d, the tightest. ' % (h - q, bind['set']))) + 'Each set only needs its own: ' + per + '.'
        checks.append({'check': nm, 'area': 'Attributes', 'value': h, 'target': q, 'unit': '', 'weapon_set': bind['set'], 'per_set': [{'set': x['set'], 'have': x[k][0], 'need': x[k][1]} for x in SETS],
                       'status': 'bad' if h < q else 'warn' if h - q <= 5 else 'ok', 'note': note})
    else:
        h, q = L[k + '_total'], L['req_' + k]
        checks.append({'check': nm, 'area': 'Attributes', 'value': h, 'target': q, 'unit': '', 'status': 'bad' if h < q else 'warn' if h - q <= 5 else 'ok', 'note': ('%d short.' % (q - h)) if h < q else '%d spare.' % (h - q)})
    attr_ok = attr_ok and checks[-1]['status'] != 'bad'
checks.append({'check': 'Spirit used', 'area': 'Resources', 'value': L['spirit_reserved'], 'target': L['spirit_total'], 'unit': '', 'status': 'ok' if L['spirit_reserved'] <= L['spirit_total'] else 'bad', 'note': ', '.join('%s %s' % (b['label'], b['total_reserved']) for b in S['spirit_breakdown']) + '.'})
if not L.get('mana_sustainable', True):
    checks.append({'check': 'Mana per second, regen against cost', 'area': 'Resources', 'value': round(L['mana_regen'], 1), 'target': round(L['mana_per_second_cost'], 1), 'unit': '/s', 'status': 'warn', 'note': 'The main skill costs %s Mana a use at %.2f uses a second.' % (f(L['mana_cost']), L['attack_cast_speed'])})
checks.append({'check': 'Largest physical hit survived', 'area': 'Defence', 'value': mh['physical'], 'target': 6000, 'unit': '', 'status': 'warn' if mh['physical'] < 6000 else 'ok', 'note': 'The audit warns below 6,000; its hardcore slam benchmark is 12,000.'})
# poe2brain's point audit compares PoB's count with level - 1 + 24 and calls any gap "missing campaign points". PoB's
# count drops nodes it cannot path to (dropped_nodes.py), so the gap is not evidence of missing books: never write it.
m = None
A['warnings'] = [w for w in A['warnings'] if not w.startswith('Passive skill points allocated')]
_tm = json.loads(a.tree_marks or '{}')
pts = P.get('points')  # {"in_code": n, "dropped": ["name", ...]} from dropped_nodes.py, written into plan.json
if pts:
    checks.append({'check': 'Passive points used', 'area': 'Passives', 'value': pts['in_code'], 'target': None, 'unit': '', 'status': 'info',
                   'note': ('The points in your code, with the passives you marked on the tree.' if _tm.get('add') or _tm.get('drop') else 'All the points in your code.') + (' PoB cannot path to %s, so it drops them on load; their effects are added back as custom modifiers.' % ', '.join(pts['dropped']) if pts.get('dropped') else '')})
for q in A.get('unselected_quest_rewards') or []: checks.append({'check': 'Quest reward: ' + q['source'], 'area': 'Quests', 'value': None, 'target': None, 'unit': '', 'status': 'warn', 'note': q.get('reward', '')})
checks.append({'check': 'Maximum life', 'area': 'Resources', 'value': L['life'], 'target': None, 'unit': '', 'status': 'info', 'note': 'Plus %s Energy Shield.' % f(L['energy_shield'])})
for c in checks:
    if c['check'] in N.get('checks', {}): c['note'] = N['checks'][c['check']]

rk = {'critical': 0, 'high': 1, 'medium': 2, 'info': 3}
clip = lambda t, n: (lambda s: s if len(s) <= n else s[:n].rsplit(' ', 1)[0].rstrip(' ,;:.') + '\u2026')(' '.join(str(t).split()))
GENERIC = re.compile(r'Item Rarity|Charm Slots|Bonded Runes|Sekhemas|Corrupted Blood 2x|Unmodeled PoB2 mechanic|Inactive Bonded|Thin Elemental Resist Overcap', re.I)  # not about this build
risks = [{'severity': r['severity'], 'title': r['title'], 'summary': clip(r['summary'], 260), 'mitigation': clip(r.get('mitigation', ''), 200)} for r in sorted(H['rip_risks'], key=lambda r: rk.get(r['severity'], 9)) if not GENERIC.search(r['title'])]
if SETS and attr_ok: risks = [r for r in risks if not r['title'].startswith('Unmet Attribute Requirements')]

vs = {x['skill_name']: round(x['value_score']) for x in S['selected_skills']}
selg = {x.get('group_index') for x in S['selected_skills'] if x.get('group_index') is not None}
skills = [{'skill': L['main_skill'], 'kind': 'Main attack', 'supports': ', '.join(x['name'] for x in SU['current_support_impacts']), 'spirit_cost': None, 'spirit_now': 0, 'spirit_rec': 0, 'verdict': 'Keep',
           'note': N.get('skills', {}).get(L['main_skill']) or 'Supports by share of damage: ' + ', '.join('%s %.1f%%' % (x['name'], x['dps_contribution_pct']) for x in SU['current_support_impacts']) + '.'}]
for b in S['spirit_breakdown']:
    # by group, not by name: the same buff can be there twice (a Cast on Critical gem beside the one an amulet grants for no Spirit), and keeping
    # both by name had the kept buffs cost more Spirit than there is (27 Dec 2026: 280 of 202)
    keep_ = (b.get('group_index') in selg) if selg and b.get('group_index') is not None else b['label'] in vs
    why_ = next((x for x in S.get('dropped_skills') or [] if x.get('group_index') == b.get('group_index')), None) if not keep_ else None
    twin_ = why_ and next((x for x in S['selected_skills'] if x['skill_name'] == b['label'] and x.get('item_granted')), None)
    skills.append({'skill': b['label'], 'kind': 'Spirit buff', 'supports': '', 'spirit_cost': b['total_reserved'], 'spirit_now': b['total_reserved'], 'spirit_rec': b['total_reserved'] if keep_ else 0,
                   'verdict': 'Keep' if keep_ else 'Drop', 'note': N.get('skills', {}).get(b['label']) or ('Costs %s%s. Optimiser value %s.' % (b['flat_reserved'], (' plus %s for its supports' % b['support_flat_reserved']) if b.get('support_flat_reserved') else '', vs.get(b['label'], '-') if keep_ else round((why_ or {}).get('value_score') or 0) or '-'))
                   + (' Your %s already grants this one for no Spirit, and the game runs only one of them: take this gem out, or move its supports across.' % (twin_.get('source_item_name') or 'gear').split(',')[0] if twin_ else ' It does not fit beside the others, which are worth more for their Spirit.' if why_ else '')})
# the spirit module can mark a running buff Drop even when every buff fits: if the total covers them all, keep them all
_buffs = [r for r in skills if r['kind'] == 'Spirit buff']
if _buffs and L.get('spirit_total') and L['spirit_total'] >= sum(r['spirit_now'] or 0 for r in _buffs):
    for r in _buffs: r['verdict'], r['spirit_rec'] = 'Keep', r['spirit_now']
for name in a.buffs_off:  # switched off on the dashboard: prep_build.py measured without them
    if name in {r['skill'] for r in skills}: continue
    cost = WS.get('buff_costs', {}).get(name)
    skills.append({'skill': name, 'kind': 'Spirit buff', 'supports': '', 'spirit_cost': cost, 'spirit_now': 0, 'spirit_rec': 0, 'verdict': 'Off', 'buff_off': True,
                   'note': N.get('skills', {}).get(name) or ('You have it switched off, so every number here is without it.' + (' It costs %s Spirit.' % cost if cost else ''))})
nb = S.get('next_breakpoint') or {}
if nb.get('target_skill') and nb['target_skill'] not in {r['skill'] for r in skills}: skills.append({'skill': nb['target_skill'], 'kind': 'Spirit buff, not in your file', 'supports': '', 'spirit_cost': nb.get('target_skill_cost'), 'spirit_now': 0, 'spirit_rec': 0, 'verdict': 'Option', 'note': N.get('skills', {}).get(nb['target_skill']) or 'Needs %s more Spirit. %s' % (nb.get('additional_spirit_needed'), (nb.get('ways_to_gain') or [''])[0])})
supports = [{'name': x['name'], 'contribution_pct': round(x['dps_contribution_pct'], 1), 'note': N.get('supports', {}).get(x['name']) or (('Without it DPS falls %.1f%%.' % abs(x['dps_loss_pct'])) if x['dps_contribution_pct'] else 'PoB shows no change from removing it.')} for x in SU['current_support_impacts']]

_top = P.get('top_shares') or {}   # the share of top players that takes each notable, when their trees were read for this build
def tops(n):
    if not _top.get('by'): return ''
    p = _top['by'].get(' '.join(n.split()))
    if _top.get('main') and (p or 0) < 35: return '. %s of top players have it in their main tree (weapon sets not counted)' % ('%d%%' % p if p else 'Fewer than 5%')
    if _top.get('both') and (p or 0) < 35: p = None   # the main trees' share is not the whole of it
    return '. Taken by %s of top players' % ('%d%%' % p if p else 'fewer than 35%')
def plist(D, key):
    out = []
    for n, u in list(D.items())[:8]:
        al = alone.get(n.lower().replace(' ', '_')) or alone.get(n)
        g = ('%s %s (sustainable)' % (sp(al['dps_pct'] if key == 'dps' else al['ehp_pct']), 'DPS' if key == 'dps' else 'EHP')) if al else '%s per point on the sheet' % sp(u['per_point_pct'])
        out.append({'name': n, 'points': u['path_dist'], 'stats': '; '.join(u['stats'][:3]) + tops(n), 'gain': g, 'gold': u.get('respec_gold_if_swapped')})
    return out
tree = {'rows': [{'label': 'Notables taken', 'points': len(L['notables']), 'note': ', '.join(L['notables'])}, {'label': 'Ascendancy notables', 'points': len(L['ascendancy_notables']), 'note': ', '.join(L['ascendancy_notables'])}]}
if pts: tree['rows'].insert(0, {'label': 'Points allocated', 'points': pts['in_code'], 'note': ('In your code, with the passives you marked on the tree.' if _tm.get('add') or _tm.get('drop') else 'In your code.') + (' PoB drops %s on load; their effects are counted as custom modifiers.' % ', '.join(pts['dropped']) if pts.get('dropped') else '')})

subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'extras_summary.py'), a.mods, os.path.join(a.mods, 'extra.json')], check=True)
EX = json.load(open(os.path.join(a.mods, 'extra.json')))
if SETS and attr_ok: EX['warnings'] = [w for w in EX.get('warnings') or [] if not re.search(r'Unmet Attribute|FAILS attribute', w)]   # each weapon set has what it needs: poe2brain sets one set's attributes against another's gem
if not os.path.exists(os.path.join(a.mods, 'runes.json')):  # runes not run (socketed runes were stripped): drop rune stages too
    EX['runes'] = []
EX['contributions'] = [c for c in EX.get('contributions', []) if c.get('kind') != 'node']

K = {'sheet_dps': round(sheet, 1), 'sustainable_dps': round(sus, 1), 'inflation_pct': round(A['dps_inflation_pct'], 1), 'life': L['life'], 'es': L['energy_shield'], 'ehp': round(ehp, 1),
     'evade': L['evade_chance'], 'deflect': L['deflect_chance'], 'armour': L['armour'], 'evasion': L['evasion'], 'phys_reduction': L['physical_damage_reduction'],
     'move_pct': round((L['movement_speed_mod'] - 1) * 100, 1), 'attacks_per_s': round(L['attack_cast_speed'], 2), 'crit_chance': round(L['crit_chance'], 1), 'crit_multi': L['crit_multiplier'],
     'spirit_total': L['spirit_total'], 'spirit_reserved': L['spirit_reserved'], 'spirit_unreserved': L['spirit_unreserved'], 'mana_regen': round(L['mana_regen'], 1), 'mana_cost_per_s': round(L['mana_per_second_cost'], 1)}
if pts: K['points_allocated'] = pts['in_code']  # never points_expected: a ceiling read as a target makes a 'missing' claim
T = P.get('text', {})
now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
detail = {'built_at': now, 'basis': 'Sustainable Pinnacle setup unless a row says otherwise. Plan steps are stacked in the order shown. ' + ('Nothing is bought: gear is found or crafted.' if SOLO else 'Trade links carry a divine cap, not a price.') + (' ' + P['basis_extra'] if P.get('basis_extra') else ''),
          'summary': [fill(s) for s in T.get('summary', [])], 'kpis': K, 'defence': [{'type': t.capitalize(), 'max_hit': mh[t]} for t in ('physical', 'fire', 'cold', 'lightning', 'chaos')],
          'ladder': ladder, **({'plans': PLANS} if PLANS else {}), 'checks': checks, 'risks': risks, 'skills': skills, 'supports': supports, 'upgrades': rows, 'tree': tree,
          'passives_defence': plist(NE, 'ehp'), 'passives_damage': plist(ND, 'dps'), 'extra': EX}
if X: detail['tree_nodes'] = [int(i) for i in re.search(r'<Spec [^>]*nodes="([^"]*)"', X).group(1).split(',') if i]
# Everything checked (asked 20 Dec 2026): every equipped slot (charms and flasks too) and every skill group gets a verdict.
COV = []
for c in P.get('coverage') or []:
    COV.append({'area': c.get('area', ''), 'slot': c.get('slot', ''), 'item': c.get('item', ''), 'verdict': c.get('verdict', 'Keep'),
                'note': fill(c.get('note', ''), {}), 'rank': c.get('rank')})
_cin = os.path.join(a.mods, 'coverage_input.json')
if os.path.exists(_cin):
    _ci = json.load(open(_cin)); _have = {c['slot'] for c in COV}
    _miss = [s_ for s_ in _ci.get('slots', []) if s_ not in _have] + [g[1] for g in _ci.get('groups', []) if g[1] not in _have]
    if _miss: print('WARNING coverage has no verdict for: ' + ', '.join(_miss), file=sys.stderr)
detail['coverage'] = COV
if P.get('young'): detail['young'] = True   # still in the campaign: no mapping score and no Waystone search
if P.get('checked'): detail['checked'] = P['checked']   # every area, with what was found or that it was not checked (autoplan.py)
if P.get('squire'): detail['squire'] = P['squire']   # a Knight's Squire: what he uses, and whether the build is made around him (squire.py)
if P.get('top_players'): detail['top_players'] = P['top_players']
if a.whatif: detail['whatif'] = json.load(open(a.whatif, encoding='utf-8'))
if a.rotation and os.path.exists(a.rotation): detail['rotation'] = json.load(open(a.rotation, encoding='utf-8'))  # rotation.py: the order to press the skills, and how often each condition is up
if a.conditions: detail['conditions'] = json.load(open(a.conditions, encoding='utf-8'))  # conditions.py: which combat conditions the build makes
if a.live: detail['live'] = json.load(open(a.live, encoding='utf-8'))  # live.py: what each part is worth on its own
if not P.get('young'):   # both are about maps, which a character in the campaign has not seen
  try:   # mapping.py: a mapping score from what was measured above. It never stops the analysis
      import mapping; clears_ = (detail.get('rotation') or {}).pop('clears', None); detail['mapping'] = mapping.build(M.get('base'), detail.get('whatif'), detail.get('conditions'), detail.get('kpis'), detail.get('defence'), X, L.get('main_skill'), clears=clears_)
  except Exception as e: print('WARNING no mapping score: %r' % e, file=sys.stderr)
  try:   # waystone.py: the Waystone modifiers that are dangerous for this build, and a search for them. It never stops the analysis
      import waystone; detail['waystones'] = waystone.build(detail, M.get('base'), X)
  except Exception as e: print('WARNING no Waystone search: %r' % e, file=sys.stderr)
if a.live:  # shock is not in the live engine's numbers: a row that keeps a boss shocked longer gets its own part of that here too
    was, own_ = 0.0, {k: (s.get('shocked') or [0, 0, 0])[2] for k, s in alone.items()}
    for k in order: sh_ = (steps[k].get('shocked') or [0, 0, was])[2]; own_[k] = ((1 + sh_ / 100) / (1 + was / 100) - 1) * 100; was = sh_
    for i, r in enumerate(P['rows'], 1):
        u, f_ = (detail['live'].get('ups') or {}).get(str(i)), own_.get(r.get('key')) or 0
        if u and u.get('r') and abs(f_) >= .2: u['r'][0] = round(((1 + u['r'][0] / 1e4) * (1 + f_ / 100) - 1) * 1e4)
if a.live:  # with: a step worth something else once the step before it is in (a belt after the boots that cover its resistance)
    rk = {r.get('key'): str(i) for i, r in enumerate(P.get('rows') or [], 1)}; was, wk = B, None
    for k in order:
        s, u = steps[k], (detail['live'].get('ups') or {}).get(rk.get(k))
        if u and rk.get(wk):
            w = [round((s[x] / was[x] - 1) * 1e4) if s.get(x) and was.get(x) else 0 for x in ('sus', 'ehp', 'phys')]
            if max(abs(w[0] - u['r'][0]), abs(w[1] - u['r'][1])) > 200: u['with'] = [int(rk[wk])] + w
        was, wk = s, k
try:   # sway.py: a condition near the bar now says the boss DPS it stands for, from the what-ifs above (autoplan.py wrote the sentence before they were measured)
    import sway; _full = sway.bars(detail.get('conditions'), whatif=detail.get('whatif'), now=(detail.get('kpis') or {}).get('sustainable_dps')); _at = [i for i, f_ in enumerate(T.get('findings') or []) if str(f_).startswith('A condition counts in the boss numbers from ')]
    if _full and _at: T['findings'][_at[0]] = _full
except Exception as e: print('WARNING no boss DPS for the conditions near the bar: %r' % e, file=sys.stderr)
def fnv(s):
    h = 0x811c9dc5; b = s.encode('utf-16-le')
    for i in range(0, len(b), 2): h ^= b[i] | (b[i + 1] << 8); h = (h * 16777619) & 0xffffffff
    return '%08x' % h
if (a.config_json or '').startswith('@'): a.config_json = open(a.config_json[1:], encoding='utf-8').read()   # @file
cfg = json.loads(a.config_json or '{}')
if _tm.get('add') or _tm.get('drop'): detail['tree_marked'] = {'add': _tm.get('add') or [], 'drop': _tm.get('drop') or {}}   # what the marks changed: the page takes it back when they go
an = {'status': 'done', 'done_at': now, 'engine': a.engine, 'budget_used': 'none, as you do not trade' if SOLO else '%g divine, from the dashboard budget setting' % a.budget, 'trade': 'none' if SOLO else 'yes',
      'config_hash': fnv(json.dumps(sorted(cfg.items()), separators=(',', ':'))), 'headline': fill(T.get('headline', '')), 'findings': [fill(s) for s in T.get('findings', [])],
      'detail': detail, 'tree_marks': json.dumps({'have': _tm.get('have') or {}, 'gone': _tm.get('gone') or [], 'attr': _tm.get('attr') or {}}) if _tm else '', 'buffs_off': sorted(a.buffs_off), 'progress': {'__delete__': True}}
if P.get('safety') in ('glass', 'even', 'tank'): an['safety'] = P['safety']   # what defence was worth in the choosing: the player's setting (knobs.SAFE). The page says when it has moved since
if P.get('focus') in ('map', 'boss', 'both'): an['focus'] = P['focus']
if isinstance(P.get('followed'), list): an['followed'] = P['followed']   # advice the player took (followed.py): the next analysis does not undo it for a small gain
if a.code_file:
    _code = open(a.code_file).read()
    an['code_hash'] = fnv(_code)
    an['code_analysed'] = _code  # the dashboard diffs it against the next code and the next analysis ("What changed")
an['prev_code'] = {'__delete__': True}  # only the code just analysed is kept: older ones filled a document that may hold 256 KiB
json.dump({'analysis': an}, open(a.out, 'w'), ensure_ascii=False)
_open = [r for r in rows if r.get('cost') not in ('Done', 'Keep', 'Skip')]
_gear = [r for r in _open if r.get('cost') == 'Gear']; _cheap = {r.get('slot') for r in _open if r.get('cost') == 'Cheap'}
if len(_open) < 12: print('NOTE only %d open rows (aim for 12 to 18): look again at charms, flasks, belt, jewels, runes, gems and passives, or say in the summary that little is left' % len(_open), file=sys.stderr)
if [r for r in _gear if r.get('slot') not in _cheap]: print('NOTE no cheaper version for: ' + ', '.join(str(r.get('slot')) for r in _gear if r.get('slot') not in _cheap), file=sys.stderr)
print('%d bytes; %d rows, %d ladder steps, %d checks' % (len(json.dumps(an)), len(rows), len(ladder), len(checks)))
for r in rows: print(' %2d %-48s %-6s %8s %8s%s' % (r['rank'], r['upgrade'][:48], r['cost'], r['gain_dps'], r['gain_ehp'], '  ' + r['detail_warn'] if r.get('detail_warn') else ''))
