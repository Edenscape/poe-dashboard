#!/usr/bin/env python3
"""Condense run_modules.sh outputs into the dashboard's analysis.extra object. usage: extras_summary.py <dir> <out.json> [--skip-int]"""
import json, sys, os
D, OUT = sys.argv[1], sys.argv[2]; skip_int = '--skip-int' in sys.argv
def L(n):
    try: return json.load(open(os.path.join(D, n + '.json')))
    except Exception: return None
def pct(a, b): return round((a / b - 1) * 100, 1) if a and b else None
x = {}
A = L('audit')  # the audit card is no longer run (21 Dec 2026): the boss baseline comes from the audit itself
GENERIC = __import__('re').compile(r'Item Rarity|Charm Slots|Bonded Runes|Sekhemas|Corrupted Blood 2x|Unmodeled PoB2 mechanic|Inactive Bonded|Thin Elemental Resist Overcap', 2)
if A:
    s = A['sustainable_pinnacle_stats']
    x['sustainable'] = {'sheet_dps': round(A['raw_stats']['effective_dps']), 'sus_dps': round(s['effective_dps']), 'inflation_pct': A.get('dps_inflation_pct'),
                        'sheet_ehp': None, 'sus_ehp': round(s['total_ehp']), 'pinnacle_ready': A.get('pinnacle_ready')}
    x['warnings'] = [w for w in A.get('warnings', []) if not w.startswith('skill_group_mismatch') and not w.startswith('Passive skill points allocated') and not GENERIC.search(w)]
bosses = []
for n in ('boss_arbiter', 'boss_xesht'):
    b = L(n)
    if not b: continue
    hb = b.get('hc_slam_benchmark') or {}; fx = hb.get('fix') or {}
    bosses.append({'boss': b['boss'], 'sus_dps': round(b.get('sustainable_pinnacle_dps') or 0), 'max_hits': b.get('max_hits'),
                   'slam_type': hb.get('damage_type'), 'slam_target': hb.get('target'), 'meets': hb.get('meets_target'),
                   'fix': ('%s (%s points): %s to %s' % (fx['notable'], fx['points'], int(fx['before']), int(fx['after']))) if fx else ''})
x['bosses'] = bosses
r = L('runes')
x['runes'] = [{'slot': q['equipment_slot'], 'item': q.get('item_name'), 'augment': q['augment_name'], 'count': q.get('sockets_allocated'), 'effect': q.get('effect_summary'), 'purpose': q.get('purpose')} for q in (r or {}).get('recommendations', [])]
ab = L('ablate_all')
x['contributions'] = [{'kind': e['kind'], 'label': e['label'], 'dps_pct': e.get('dps_delta_pct'), 'ehp_pct': e.get('ehp_delta_pct')} for e in (ab or {}).get('entries', [])[:15]]
h = L('hcaudit')
x['risks'] = [{'severity': q['severity'], 'title': q['title'], 'summary': q['summary'], 'mitigation': q.get('mitigation', '')} for q in (h or {}).get('rip_risks', []) if not GENERIC.search(q['title'])]
x['modules'] = ['audit', 'boss-check: Arbiter of Ash, Xesht', 'runes (offline prices)', 'ablate (top contributions)', 'hc-audit', 'what-if (config toggles)']
json.dump(x, open(OUT, 'w'), indent=1)
print({k: (len(v) if isinstance(v, list) else 1) for k, v in x.items()})
