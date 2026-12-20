#!/usr/bin/env python3
"""Condense run_modules.sh outputs into the dashboard's analysis.extra object. usage: extras_summary.py <dir> <out.json> [--skip-int]"""
import json, sys, os
D, OUT = sys.argv[1], sys.argv[2]; skip_int = '--skip-int' in sys.argv
def L(n):
    try: return json.load(open(os.path.join(D, n + '.json')))
    except Exception: return None
def pct(a, b): return round((a / b - 1) * 100, 1) if a and b else None
x = {}
ac = L('auditcard')
if ac:
    x['sustainable'] = {'sheet_dps': round(ac['raw_dps']), 'sus_dps': round(ac['baseline_dps']), 'inflation_pct': ac.get('dps_inflation_pct'),
                        'sheet_ehp': None, 'sus_ehp': round(ac['baseline_ehp']), 'pinnacle_ready': ac.get('pinnacle_ready')}
    x['estimates'] = [{'slot': u['slot'], 'title': u.get('title_en'), 'current': u.get('current_item_en'), 'cost_div': u.get('estimated_cost_divine'),
                       'dps_pct': pct(u.get('dps_after'), u.get('dps_before')), 'ehp_pct': pct(u.get('ehp_after'), u.get('ehp_before'))} for u in ac.get('top_upgrades', [])]
    x['warnings'] = [w for w in ac.get('warnings', []) if not w.startswith('skill_group_mismatch') and not w.startswith('Passive skill points allocated')]
bosses = []
for n in ('boss_arbiter', 'boss_xesht'):
    b = L(n)
    if not b: continue
    hb = b.get('hc_slam_benchmark') or {}; fx = hb.get('fix') or {}
    bosses.append({'boss': b['boss'], 'sus_dps': round(b.get('sustainable_pinnacle_dps') or 0), 'max_hits': b.get('max_hits'),
                   'slam_type': hb.get('damage_type'), 'slam_target': hb.get('target'), 'meets': hb.get('meets_target'),
                   'fix': ('%s (%s points): %s to %s' % (fx['notable'], fx['points'], int(fx['before']), int(fx['after']))) if fx else ''})
x['bosses'] = bosses
opt = []
for n, goal in (('optimize_dps', 'Damage'), ('optimize_ehp', 'Survival')):
    o = L(n)
    if not o: continue
    b, a = o['before'], o['after']; ch = []
    for c in o.get('changes', []):
        st, cg = c['stage'], c['change']
        if st == 'supports': ch.append('Supports: ' + ', '.join(cg.get('links', [])[1:]))
        elif st == 'gem_levels': ch.append('%s to level %s' % (cg.get('name'), cg.get('level')))
        elif st == 'respec': ch.append('Passives: take %s, drop %s (%s gold)' % (cg.get('added'), cg.get('removed'), cg.get('respec_gold')))
        else: ch.append(st + ': ' + json.dumps(cg)[:140])
    opt.append({'goal': goal, 'dps_pct': pct(a['CombinedDPS'], b['CombinedDPS']), 'ehp_pct': pct(a['TotalEHP'], b['TotalEHP']), 'changes': ch})
x['optimize'] = opt
r = L('runes')
x['runes'] = [{'slot': q['equipment_slot'], 'item': q.get('item_name'), 'augment': q['augment_name'], 'count': q.get('sockets_allocated'), 'effect': q.get('effect_summary'), 'purpose': q.get('purpose')} for q in (r or {}).get('recommendations', [])]
ab = L('ablate_all')
x['contributions'] = [{'kind': e['kind'], 'label': e['label'], 'dps_pct': e.get('dps_delta_pct'), 'ehp_pct': e.get('ehp_delta_pct')} for e in (ab or {}).get('entries', [])[:15]]
fg = L('fixgaps')
steps = [s['action'] for s in (fg or {}).get('steps', [])]
if skip_int: steps = [s for s in steps if 'Intelligence' not in s]
x['gaps'] = steps
h = L('hcaudit')
x['risks'] = [{'severity': q['severity'], 'title': q['title'], 'summary': q['summary'], 'mitigation': q.get('mitigation', '')} for q in (h or {}).get('rip_risks', [])]
x['modules'] = ['audit-card (offline, budget targets)', 'boss-check: Arbiter of Ash, Xesht', 'optimize dps/ehp (4 points)', 'runes (offline prices)', 'ablate (top contributions)', 'fix-gaps', 'hc-audit', 'what-if (config toggles)']
json.dump(x, open(OUT, 'w'), indent=1)
print({k: (len(v) if isinstance(v, list) else 1) for k, v in x.items()})
