#!/usr/bin/env python3
"""gems.py --db <poe2brain>/data/poe2.sqlite [--out local/data/gems.json]
A small gem table for the dashboard's in-page analysis, from poe2brain's database (GPL-3.0, see ATTRIBUTION in poe2brain):
  {name: {k: active|support|..., buff: bool, minion: bool, sp: [Spirit cost at gem level 1, 2, ...] or absent, tags: [...]}}
Only what the page needs to list Spirit costs and tell buffs from damage skills."""
import argparse, json, os, sqlite3

ap = argparse.ArgumentParser()
ap.add_argument('--db', required=True)
ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'gems.json'))
a = ap.parse_args()
c = sqlite3.connect(a.db)
out = {}
for name, kind, tags, tier in c.execute('select name, gem_kind, tags_json, support_tier from gems where is_live_poe2 = 1'):
    t = json.loads(tags or '[]')
    out[name] = {'k': kind or '', 'tags': [x for x in t if x in ('aura', 'buff', 'herald', 'minion', 'persistent', 'spell', 'attack', 'melee', 'projectile', 'curse', 'mark', 'warcry', 'banner', 'meta', 'lineage')]}
    if tier is not None: out[name]['tier'] = tier
for name, l1, l20, types, scaling in c.execute('select name, spirit_res_l1, spirit_res_l20, skill_types_json, level_scaling_json from skill_mechanics'):
    ty = set(json.loads(types or '[]'))
    sp = []
    try:
        for row in json.loads(scaling or '[]'):
            if 'spirit_cost' in row: sp.append(row['spirit_cost'])
    except ValueError: sp = []
    if not sp and (l1 or l20): sp = [l1 or l20]
    if not sp or not any(sp): continue
    g = out.setdefault(name, {'k': 'active', 'tags': []})
    # one cost per level is wasteful when they are all the same
    g['sp'] = sp if len(set(sp)) > 1 else sp[:1]
    g['buff'] = bool(ty & {'Buff', 'Aura', 'Herald', 'Persistent', 'OngoingSkill'}) and 'Minion' not in ty
    g['minion'] = 'Minion' in ty or 'CreatesMinion' in ty
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'gems,', sum(1 for g in out.values() if 'sp' in g), 'with a Spirit cost')
