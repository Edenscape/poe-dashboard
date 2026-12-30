"""levelslim.py: a levelling plan (levelplan.py) as the page keeps it (src/level.js): without what the page has itself (what a passive does, which are taken).
levelslim.py <plan.json> <out.json> does it to a plan that was written with --out."""
import json, re, sys
one = lambda t: re.split(r'(?<=[.!]) ', re.sub(r'\[(?:[^\]|]*\|)?([^\]]*)\]', r'\1', t or '').replace('\n', ' ').strip())[0][:170]
def slim(P):
    acts = []; P.setdefault('first', 1)
    for a in P['acts']:
        r = {k: a[k] for k in ('act', 'boss', 'lvl', 'points', 'gem', 'cut', 'sockets', 'spirit', 'skill', 'until', 'stay', 'guide', 'alts', 'small', 'weapon', 'dps', 'ehp') if a.get(k) not in (None, [], False)}
        r['supports'] = [dict(name=s['name'], gain=s['gain'], top=s['top'], text=one(s.get('text'))) for s in a['supports']]
        r['buffs'] = [dict(name=b['name'], spirit=b['spirit'], dps=b['dps'], ehp=b['ehp'], top=b['top'], text=one(b.get('text'))) for b in a['buffs']]
        r['also'] = a['also']; r['tree'] = [dict({k: s[k] for k in ('name', 'id', 'ids', 'dps', 'ehp', 'top')}, **({'idle': True} if s.get('idle') else {})) for s in a['tree']]
        r['ascend'] = [dict({k: s[k] for k in ('name', 'id', 'ids', 'dps', 'ehp', 'top')}, text=(s.get('text') or '').replace('\n', '. ')[:260]) for s in a['ascend']]; acts.append(r)
    return dict({k: P[k] for k in ('v', 'pv', 'patch', 'asc', 'cls', 'skill', 'weapon', 'attr', 'made', 'goal', 'league', 'first', 'start', 'have') if k in P}, acts=acts)
if __name__ == '__main__': json.dump(slim(json.load(open(sys.argv[1], encoding='utf-8'))), open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
