#!/usr/bin/env python3
"""weapon_sets.py: attributes per weapon set, and the Spirit cost of buffs the player has switched off.

usage: weapon_sets.py --poe2 <poe2> --xml build.xml [--all-on-xml build_all_on.xml --buffs-off "War Banner,Berserk"] --out sets.json

Why: PoB measures one weapon set at a time (the set of the main skill), but it adds the attribute requirement of every
gem in the build, also gems socketed only for another weapon set. A warcry kept in weapon set 3, whose passives give
the Intelligence it needs, then reads as "Intelligence 34 of 80" on set 1. In game each set only has to meet its own
requirements, so this loads the build once per weapon set, with the gems of the other sets switched off and a skill of
that set as the main skill, and reports what that set has and needs.

Buffs off: the dashboard lets the player mark Spirit buffs as off (the game's export cannot say which are on).
prep_build.py switches those groups off before measuring, so the spirit module no longer sees them; their cost comes
from build_all_on.xml (the build before they were switched off).

Output: {"sets": [{"set": 3, "only": ["Ferocious Roar"] (skills used in this set alone), "str": [have, need], "dex": [...], "int": [...]}, ...],
         "buff_costs": {"War Banner": 36}}
Works on Windows, macOS and Linux.
"""
import argparse, json, os, re, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import fresh, exe, load_path, tmp

ap = argparse.ArgumentParser()
ap.add_argument('--poe2', required=True); ap.add_argument('--xml', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--all-on-xml'); ap.add_argument('--buffs-off', default='')
a = ap.parse_args()
x = open(a.xml, encoding='utf-8', errors='replace').read()

def skill_set_body(t):
    """(start, end) of the active SkillSet's contents."""
    m = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', t)
    sid = m.group(1) if m else '1'
    s = re.search(r'<SkillSet [^>]*id="%s"[^>]*>' % sid, t) or re.search(r'<SkillSet[^>]*>', t)
    if not s: return None
    e = t.index('</SkillSet>', s.end())
    return s.end(), e

def groups(t):
    b = skill_set_body(t)
    if not b: return []
    out = []
    for m in re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', t[b[0]:b[1]], re.S):
        at = m.group(1)
        sets = {n: re.search(r'set%d="false"' % n, at) is None for n in (1, 2, 3)}
        names = re.findall(r'nameSpec="([^"]*)"', m.group(2))
        out.append({'start': b[0] + m.start(), 'end': b[0] + m.end(), 'attrs': at, 'sets': sets, 'names': names,
                    'sourced': 'source="' in at, 'enabled': 'enabled="false"' not in at.split('includeInFullDPS')[0]})
    return out

nsets = 3 if '<WeaponSet3' in x else 2 if '<WeaponSet2' in x else 1
G = groups(x)
res = {'sets': [], 'buff_costs': {}}
if nsets > 1:
    for s in range(1, nsets + 1):
        main = next((i for i, g in enumerate(G) if g['sets'][s] and not g['sourced'] and g['enabled'] and g['names']), None)
        if main is None: continue
        # switch off every gem of the groups not used in this set (requirements of their gems would count otherwise)
        t, shift = x, 0
        for g in G:
            if g['sets'][s]: continue
            seg = t[g['start'] + shift:g['end'] + shift]
            new = seg.replace('enabled="true"', 'enabled="false"')
            t = t[:g['start'] + shift] + new + t[g['end'] + shift:]; shift += len(new) - len(seg)
        # make this the active weapon set (PoB measures the active set's tree and weapons)
        t = re.sub(r'(<Items [^>]*?)\s(?:weaponSet|useSecondWeaponSet)="[^"]*"', r'\1', t)
        t = re.sub(r'<Items ', '<Items weaponSet="%d" ' % s, t, count=1)
        t = re.sub(r'(<ItemSet [^>]*?)weaponSet="\d"', r'\g<1>weaponSet="%d"' % s, t)
        f = tmp('wset_%d.xml' % s)
        open(f, 'w', encoding='utf-8').write(t)
        slot = 'wset%d_%s' % (s, str(time.time_ns())[-6:])
        fresh(a.poe2, f, slot, str(main + 1))
        try: L = json.load(open(load_path(slot), encoding='utf-8'))
        except Exception: continue
        only = [g['names'][0] for g in G if g['sets'][s] and sum(g['sets'].values()) == 1 and g['names'] and g['names'][0] and not g['sourced']]
        res['sets'].append({'set': s, 'only': only,
                            'str': [L.get('str_total'), L.get('req_str')], 'dex': [L.get('dex_total'), L.get('req_dex')], 'int': [L.get('int_total'), L.get('req_int')]})

off = [b.strip() for b in a.buffs_off.split(',') if b.strip()]
if off and a.all_on_xml:
    slot = 'buffs_' + str(time.time_ns())[-6:]
    fresh(a.poe2, a.all_on_xml, slot)
    try:
        d = json.loads(subprocess.run([exe(a.poe2), 'pob', 'spirit', '--slot', slot, '--json'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300).stdout)
        for b in d.get('spirit_breakdown', []):
            if b['label'] in off: res['buff_costs'][b['label']] = b['total_reserved']
    except Exception: pass
json.dump(res, open(a.out, 'w', encoding='utf-8'), indent=1)
print(json.dumps(res))
