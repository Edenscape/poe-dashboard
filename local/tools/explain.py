#!/usr/bin/env python3
"""explain.py --db <poe2brain>/data/poe2.sqlite [--out local/data/explain.json]
What things are, for the page's hover explanations: the game's own words for gems, keywords, runes, orbs and omens, big passives,
atlas passives and uniques, from poe2brain's database (GPL-3.0). {x: {name in lower case: [name, kind, text]}}.
After a new patch: run it, upload the file to the live dashboard and put its address in the datasets/explain document."""
import argparse, json, os, re, sqlite3
ap = argparse.ArgumentParser(); ap.add_argument('--db', required=True)
ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'explain.json')); a = ap.parse_args()
c = sqlite3.connect(a.db); X = {}
J = lambda s: json.loads(s) if s else None
def clean(t):
    t = re.sub(r'\[([^\]|]*\|)?([^\]]*)\]', r'\2', str(t or '')); t = re.sub(r'<[^>]*>|\{\d*\}', '', t).replace('\r', '')
    return re.sub(r'\n{2,}', '\n', re.sub(r'[ \t]+', ' ', t)).strip()
def clip(t, n=420):   # whole sentences only
    if len(t) <= n: return t
    cut = t[:n]; k = max(cut.rfind('. '), cut.rfind('.\n')); return cut[:k + 1] if k > 60 else cut[:cut.rfind(' ')] + '\u2026'
def add(name, kind, text):
    name = clean(name); text = clip(clean(text))
    if name and text and name.lower() not in X and not re.search(r'dnt|unused|^test$|placeholder', name, re.I): X[name.lower()] = [name, kind, text]
KIND = {'support': 'Support gem', 'lineage_support': 'Lineage support gem', 'spirit': 'Spirit gem', 'active': 'Skill gem', 'meta': 'Meta gem'}
for n, k, d in c.execute('select name, gem_kind, description from gems where is_live_poe2 = 1'): add(n, KIND.get(k, 'Skill gem'), d)
for n, k, d in c.execute('select name, category, description from crafting_levers'): add(n, 'Omen' if n.startswith('Omen') else 'Essence' if 'Essence' in n else 'Currency', (d or '').replace('\n', ' ') if n.startswith('Omen') else d)
for n, k, d, s, b in c.execute('select name, augment_type, description, slot_effects_json, bonded_effects_json from augments where is_live_poe2 = 1'):
    add(n, k or 'Rune', '\n'.join('%s: %s' % (w, ', '.join(v)) for w, v in (J(s) or {}).items() if v) or d)
for n, d in c.execute('select term, definition_clean from keywords'): add(n, 'Game term', d)
for n, ks, s, asc in c.execute('select name, is_keystone, stats_json, ascendancy_name from passive_nodes where is_notable = 1 or is_keystone = 1'):
    add(n, (asc + ' passive') if asc else 'Keystone passive' if ks else 'Notable passive', '\n'.join(J(s) or []))
for n, ks, s in c.execute('select name, is_keystone, stats_json from atlas_nodes where is_notable = 1 or is_keystone = 1'): add(n, 'Atlas passive', '\n'.join(J(s) or []))
for n, b, i, e in c.execute('select name, base_type, implicits_json, explicits_json from uniques where is_live_poe2 = 1'): add(n, 'Unique ' + (b or 'item'), '\n'.join((J(i) or []) + (J(e) or [])))
json.dump({'x': X}, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True); print(len(X), 'explained,', os.path.getsize(a.out), 'bytes')
