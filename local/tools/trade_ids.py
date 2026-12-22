#!/usr/bin/env python3
"""trade_ids.py --ee2 <poe2brain>/data/ee2 [--out local/data/cr_trade.json]
The crafting page's trade filters: one entry for every mod it can plan, "<explicit|desecrated>|<text, numbers as #>|<the mod's game stat ids>" ->
[[trade stat ids]] per line of the mod. Matching goes by the game's stat id first, because the same
words can be several trade stats: "#% increased Rarity of Items found" is a gear stat and a map stat, "# to Armour" a local and a global one.
More than one id on a line means the trade site has twins with the same words; the page then asks for any one of them."""
import argparse, collections, glob, json, os, re
ap = argparse.ArgumentParser(); ap.add_argument('--ee2', required=True); ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'cr_trade.json'))
a = ap.parse_args(); DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
NUM = r'\([+-]?\d+(?:\.\d+)?-[+-]?\d+(?:\.\d+)?\)|[+-]?\d+(?:\.\d+)?'
raw = lambda t: re.sub(NUM, '#', str(t).lower())
def norm(t):
    t = raw(t).replace('+#', '#').replace('-#', '#'); t = re.sub(r'\s*\(local\)$', '', t).replace('\n', ' ')
    t = re.sub(r'\ban additional\b', '# additional', t); t = re.sub(r'\breduced\b', 'increased', t); t = re.sub(r'\bless\b', 'more', t)
    return re.sub(r'\s+', ' ', re.sub(r's\b', '', t)).strip()
official, texts = collections.defaultdict(lambda: collections.defaultdict(list)), {}
for kind, L in json.load(open(os.path.join(a.ee2, 'trade2_official_stats.json'), encoding='utf-8')).items():
    if isinstance(L, list):
        for e in L:
            texts[e['id']] = e['text']
            if e['id'] not in official[kind][norm(e['text'])]: official[kind][norm(e['text'])].append(e['id'])
game = collections.defaultdict(set)   # the game's stat id -> trade stat numbers
for l in open(os.path.join(a.ee2, 'ee2_stats.ndjson'), encoding='utf-8'):
    s = json.loads(l); ids = (s.get('trade') or {}).get('ids') or {}
    if s.get('id'): game[s['id']] |= {i.split('.', 1)[1] for v in ids.values() for i in v}
out, lost, twins, n = {}, {}, {}, 0
for f in sorted(glob.glob(os.path.join(DATA, 'cr_g_*.json'))):
    for slug, g in json.load(open(f, encoding='utf-8')).items():
        for m in g['mods']:
            if m['p'] not in ('normal', 'desecrated'): continue
            kind = 'explicit' if m['p'] == 'normal' else 'desecrated'; stats = [s['id'] for s in m.get('stats') or []]; key = f"{kind}|{raw(m['txt'])}|{','.join(stats)}"
            if key in out: continue
            parts, at = [], 0
            for c in [x for x in re.split(r'\s*;\s*|\n', m['txt']) if x.strip()]:
                cnt = max(1, len(re.findall(NUM, c))); idx = list(range(at, min(at + cnt, len(stats)))); at += cnt
                ids = official[kind].get(norm(c)) or []
                num = lambda i: i.split('.', 1)[1]
                own = [i for i in ids if any(num(i) in game.get(s, ()) for s in ([stats[k] for k in idx] or stats))]
                if len(own) >= 1: ids = own
                if len(ids) > 1:
                    loc = any(s.startswith('local_') for s in ([stats[k] for k in idx] or stats)); same = [i for i in ids if ('(Local)' in texts[i]) == loc]
                    if same and any('(Local)' in texts[i] for i in ids): ids = same
                gear = [i for i in ids if not re.search(r'\bin (your )?maps?\b|this area', texts[i], re.I)]; ids = gear or ids
                if not ids: lost[norm(c)] = f"{slug} {m['p']} {c}"
                if len(ids) > 1: twins[norm(c)] = [texts[i] + ' ' + i for i in ids]
                parts.append([ids])
            out[key] = parts; n += 1
json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(n, 'mods,', os.path.getsize(a.out) // 1024, 'KB; lines with no trade stat:', len(lost)); [print('  -', v) for v in lost.values()]; print('twins:', len(twins)); [print('  =', k, v) for k, v in twins.items()]
