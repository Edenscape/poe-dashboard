#!/usr/bin/env python3
"""top_builds.py <what read_top_builds.js gave, as json> <PathOfBuilding-PoE2 folder> <day it was read, 2026-12-26> <tree.json>
Writes local/data/top_builds.json, what high-level players use, for analysis/scripts/autoplan.py to compare a build with.
One entry per "Ascendancy|Main skill", and "Ascendancy|*" for a main skill that has none of its own. Notables read earlier are kept.
`main`: percent of all those characters with each notable in their main tree, `main_n` how many that is (the heatmap; no weapon sets)."""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(ROOT, 'analysis', 'scripts'))
import agree, gaps
raw, pob, day = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2], sys.argv[3]; LEAGUE = json.load(open(os.path.join(ROOT, 'local', 'data', 'cr_prices.json'), encoding='utf-8'))['league']; SLUG = re.sub(r'[^a-z0-9]', '', LEAGUE.lower())
if raw.pop('league', SLUG) != SLUG: sys.exit('that read is not of %s, the league cr_prices.json names: read its page, or run prices.py first' % LEAGUE)
data = os.path.join(pob, 'src', 'Data')
SLOT = {'amulet': 'Amulet', 'belt': 'Belt', 'body': 'Body Armour', 'boots': 'Boots', 'gloves': 'Gloves', 'helmet': 'Helmet', 'ring': 'Ring', 'jewel': 'Jewel', 'flask': 'Flask', 'incursionlimb': 'Body part', 'quiver': 'Off hand', 'focus': 'Off hand', 'buckler': 'Off hand', 'targe': 'Off hand', 'towershield': 'Off hand', 'crestshield': 'Off hand', 'coin': 'Coin', 'traptool': 'Off hand', 'soulcore': '', 'tincture': '', 'fishing': ''}
CHARM = {l.strip() for f in ('flask.lua',) for b in re.findall(r'\[\[\s*(.*?)\]\]', open(os.path.join(data, 'Uniques', f), encoding='utf-8').read(), re.S) if 'Charm' in b.split('\n')[1] for l in [b.split('\n')[0]]}
UNI = {}
for f in glob.glob(os.path.join(data, 'Uniques', '*.lua')):
    k = os.path.basename(f)[:-4]
    for b in re.findall(r'\[\[\s*(.*?)\]\]', open(f, encoding='utf-8').read(), re.S):
        n = b.split('\n')[0].strip(); UNI.setdefault(n, 'Charm' if n in CHARM else SLOT.get(k, 'Weapon'))
RARE = {'Ring', 'Gloves', 'Boots', 'Amulet', 'Helmet', 'Body Armour', 'Belt', 'Jewel'}; GEMS = gaps.gem_list(data)
tree = json.load(open(sys.argv[4], encoding='utf-8'))['nodes']; tree = {k: n for k, n in tree.items() if isinstance(n, dict)}
UNI.update({n: 'Jewel' for n in ('Heart of the Well', 'Megalomaniac', 'From Nothing', 'Prism of Belief', 'Against the Darkness', 'Flesh Crucible')}); UNI.update({'Grip of Kulemak': 'Ring', 'Loreweave': 'Body Armour'})   # Path of Building makes these from a list, so they are in no file
KEY = {' '.join(n['name'].split()) for n in tree.values() if n.get('isKeystone')}
OPT = {o.get('name') for n in tree.values() for o in (n.get('options').values() if isinstance(n.get('options'), dict) else n.get('options') or []) if isinstance(o, dict)}; ASC = {' '.join((n.get('name') or '').split()) for n in tree.values() if n.get('ascendancyName')} | OPT
old = json.load(open(os.path.join(ROOT, 'local', 'data', 'top_builds.json'), encoding='utf-8')); was_league, old = old['league'], old['builds']; out, odd, bare = {}, set(), []
top = lambda d, lo: {k: round(v) for k, v in sorted(d.items(), key=lambda t: -t[1]) if v >= lo}
for k, r in raw.items():
    asc, sk = (k.split('|') + ['*'])[:2]; q = lambda t: r.get(t) or {}; link = next((v for t, v in r.items() if t.endswith('Linked Gems')), {}); key = '%s|%s' % (asc, sk)
    e = {'at': day, 'n': r['n'], 'min_level': 96, 'url': 'https://poe.ninja/poe2/builds/%s?class=%s%s&min-level=96' % (SLUG, asc.replace(' ', '+'), '' if sk == '*' else '&skills=' + sk.replace(' ', '+')), 'uniques': {}, 'rare': {}}
    for n, p in q('Items').items():
        if n.startswith(('Rare ', 'Magic ', 'Normal ')):
            if n.startswith('Rare ') and n[5:] in RARE: e['rare'][n[5:]] = round(p)
        elif n in UNI:
            if UNI[n] and p >= 5: e['uniques'].setdefault(UNI[n], {})[n] = round(p)
        else: odd.add(n)
    sup = lambda n: GEMS.get(n, {}).get('support')
    e.update(skills=top({n: p for n, p in q('Main Skills').items() if n != sk}, 15), supports=top(link, 10), other_supports=top({n: p for n, p in q('All Skills').items() if sup(n) and p - link.get(n, 0) >= 40}, 40),
             spirit=top(q('Spirit Skills'), 10), ascendancy=top({n: p for n, p in q('Passives').items() if n not in KEY}, 10), keystones=top({n: p for n, p in q('Passives').items() if n in KEY}, 10), anoints=top(q('Anointed Passives'), 5), weapons=top(q('Weapon Configuration'), 10))
    odd |= {n for n in e['ascendancy'] if n not in ASC}; odd |= {n for n in e['supports'] if n not in GEMS}
    if r.get('tree'): e.update(main={i: round(p) for i, p in sorted(r['tree']['c'].items(), key=lambda t: -t[1]) if p >= agree.MAIN and (tree.get(i) or {}).get('isNotable') and not tree[i].get('ascendancyName') and not tree[i].get('isKeystone')}, main_n=r['tree']['n'])
    elif sk != '*': bare.append(key)
    was = old.get(key) or {}
    for t in ('notables', 'notables_n', 'notables_at', 'notables_all'):
        if t in was: e[t] = was[t]
    if 'notables' in was: e['notables_league'] = was.get('notables_league') or was_league   # trees read in an earlier league stay marked as that league's (agree.now)
    out[key] = {t: v for t, v in e.items() if v}
gone = [k for k in old if k not in out and '|*' not in k]
if was_league == LEAGUE: out.update({k: old[k] for k in gone})   # under the reader's cut now, but still this league's: kept as it was, with its own date
json.dump({'about': "What high-level players of one ascendancy and main skill use (| * : any main skill), read from poe.ninja's builds page. Percent of characters. The analysis compares a build with it (autoplan.py, top_check). Refresh: analysis/references/top-trees.md.", 'league': LEAGUE, 'builds': dict(sorted(out.items()))},
          open(os.path.join(ROOT, 'local', 'data', 'top_builds.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
if gone and was_league == LEAGUE: print('kept from the last read (put these in window.__MORE and run read_top_builds.js again to read them too):', json.dumps(gone))
print(len(out), 'builds,', sum(k.endswith('|*') for k in out), 'ascendancies,', sum('main' in e for e in out.values()), 'with main trees; without:', bare, '; not recognised:', sorted(odd)[:60])
