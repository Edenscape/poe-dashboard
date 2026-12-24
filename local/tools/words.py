#!/usr/bin/env python3
"""words.py DIR NEW_TREE OLD_TREE [--check]
Bring the hover explanations (explain.json) and the gem table (gems.json) up to the live patch, when poe2brain's database is older.
DIR holds RePoE's skills.json, skill_gems.json, keywords.json and augments.json (https://repoe-fork.github.io/poe2/, a direct game export);
the trees are src/TreeData/<version>/tree.json at two Path of Building commits. Uniques are not covered: RePoE has no unique stats."""
import json, re, sys
from pathlib import Path
import difflib, collections
D = Path(sys.argv[1]); DATA = Path(__file__).resolve().parents[1] / 'data'; check = '--check' in sys.argv
R = lambda f: json.load(open(D / f, encoding='utf-8'))
S, G, K = R('skills.json'), R('skill_gems.json'), R('keywords.json')
E = json.load(open(DATA / 'explain.json', encoding='utf-8')); X = E['x']; gems = json.load(open(DATA / 'gems.json', encoding='utf-8'))
def clean(t):
    t = re.sub(r'\[([^\]|]*\|)?([^\]]*)\]', r'\2', str(t or '')); t = re.sub(r'<[^>]*>|\{\d*\}', '', t).replace('\r', '')
    return re.sub(r'\n{2,}', '\n', re.sub(r'[ \t]+', ' ', t)).strip()
def clip(t, n=420):
    if len(t) <= n: return t
    cut = t[:n]; k = max(cut.rfind('. '), cut.rfind('.\n')); return cut[:k + 1] if k > 60 else cut[:cut.rfind(' ')] + '\u2026'
norm = lambda t: re.sub(r'\W+', '', t).lower()
log = []; cands = collections.defaultdict(list)   # several things can share a name: the one closest to what is there is the same thing
def put(*a): cands[clean(a[0]).lower()].append(a)
def settle():
    for k, L in cands.items():
        o = X.get(k); sim = lambda a: difflib.SequenceMatcher(None, o[2], clip(clean(a[2])), autojunk=False).ratio()
        if o: L = [a for a in L if o[1] in a[1]]; L.sort(key=sim, reverse=True)
        if L and (not o or sim(L[0]) > 0.45 or 'passive' in o[1]): put1(*L[0])
        elif L: log.append(('left as is', L[0][0], o[2][:80], '|', clean(L[0][2])[:80]))
def put1(name, kinds, text, kind):
    text = clip(clean(text)); name = clean(name); k = name.lower()
    if not name or not text or re.search(r'dnt|unused|placeholder|coming soon', name, re.I): return
    old = X.get(k)
    if old and old[1] not in kinds: return
    if not old: X[k] = [name, kind, text]; log.append(('new', name, text))
    elif norm(old[2]) != norm(text): log.append(('was', name, old[2], '=>', text)); old[2] = text
GK = ('Skill gem', 'Support gem', 'Lineage support gem', 'Spirit gem', 'Meta gem'); seen = set()
for g in G.values():
    b = g['base_item']; n = b['display_name']
    if b['release_state'] != 'released' or n in seen: continue
    seen.add(n); sk = S.get((g.get('grants_skills') or [''])[0], {}); sup = g['gem_type'] == 'support'
    text = g.get('support_text') if sup else (sk.get('active_skill') or {}).get('description')
    if n.lower() not in X and not g.get('crafting_types'): continue
    put(n, GK, text, 'Lineage support gem' if g.get('is_lineage') else 'Support gem' if sup else 'Skill gem')
    if n not in gems and g.get('crafting_types') and n != 'Coming Soon':
        gems[n] = {'k': 'support' if sup else 'active', 'tags': [t for t in g['tags'] if t in ('aura', 'buff', 'herald', 'minion', 'persistent', 'spell', 'attack', 'melee', 'projectile', 'curse', 'mark', 'warcry', 'banner', 'meta', 'lineage')], 'tier': {'II': 2, 'III': 3}.get(n.split()[-1], 1)}; log.append(('gem table', n, gems[n]))
    lv = sk.get('per_level') or {}; sp = [((lv.get(str(i)) or {}).get('reservations') or {}).get('spirit') for i in range(1, 41)]
    if any(sp): log.append(('spirit', n, gems.get(n, {}).get('sp', [])[:3], '=>', sp[:3])) if (gems.get(n, {}).get('sp') or [None])[0] != sp[0] else None
for k in K.values():
    if k['term'] and k['definition'] and clean(k['term']).lower() in X: put(k['term'], ('Game term',), k['definition'], 'Game term')
new, old = (json.load(open(p, encoding='utf-8'))['nodes'] for p in sys.argv[2:4])
for i, n in new.items():
    o = old.get(i)
    if not (n.get('isNotable') or n.get('isKeystone')) or not n.get('stats') or (o and o.get('stats') == n['stats'] and o['name'] == n['name']): continue
    a = n.get('ascendancyName'); put(n['name'], ('Notable passive', 'Keystone passive', (a or '') + ' passive'), '\n'.join(n['stats']), (a + ' passive') if a else 'Keystone passive' if n.get('isKeystone') else 'Notable passive')
settle(); cands.clear()
names = {n['name'].lower() for n in new.values()}
for i, n in old.items():
    if i not in new and n['name'].lower() not in names and X.get(n['name'].lower(), ['', ''])[1].endswith('passive'): log.append(('gone', n['name'])); del X[n['name'].lower()]
for l in log: print(*l, sep=' | ')
if not check:
    json.dump(E, open(DATA / 'explain.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    json.dump(gems, open(DATA / 'gems.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
