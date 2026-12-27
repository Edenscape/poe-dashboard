#!/usr/bin/env python3
"""banner.py --build build.xml --group N [--tree tree.json]: can this build keep its Banner planted through a boss fight?

Run with poe2brain's own Python, after the rest of the config is final: the attack rate decides it. The sums are rotation.py's (Glory from attack
hits on a boss, hitting half of the time, against how long the Banner lasts). Path of Building's option plants every Banner of the build at once,
while the game holds one (limit), so a build with more Banners than it can place is not counted: {"many": n}. With room for all, the slowest
decides. Prints one JSON line {"share", "fill", "lasts", "by"}, or {} when it cannot be worked out."""
import argparse, json, os, re
def limit(lines):
    """how many Banners can stand at once. lines: [(item or passive, line)]"""
    return 1 + sum(int(m[1]) for _, l in lines for m in [re.search(r'\+(\d+) to maximum number of placed Banners', l, re.I)] if m) + (2 if any(n == 'Whoever Pays Best' for n, _ in lines) else 0)   # the Tactician's passive lifts it for the game's three
def work(x, group, G, ask, lines):
    import rotation as R
    GR = R.groups(x); out = []
    for g in GR:
        g['act'] = [m['name'] for m in g['gems'] if m['name'] in G and not G[m['name']]['sup']]; g['sup'] = [m['name'] for m in g['gems'] if m['name'] in G and G[m['name']]['sup']]
    mg = next((g for g in GR if g['i'] == int(group) and g['act']), None)
    if not mg: return {}
    speed = float(ask(mg['i'], ['Speed']).get('Speed') or 0); seen = set(); short = False
    for g in GR:
        if not g['act'] or g['act'][0] in seen or 'Banner' not in set().union(*(G[n]['types'] for n in g['act'])): continue
        seen.add(g['act'][0]); gl = R.glory(g, G, mg, speed, lines); d = float(ask(g['i'], ['Duration']).get('Duration') or 0) or next((d for d in (R.lasts(G[n]) for n in g['act']) if d), 0)
        if not gl or not gl[1] or not d: short = True; continue
        out.append({'share': round(d / gl[1], 3), 'fill': round(gl[1], 1), 'lasts': round(d, 1), 'by': [g['act'][0]] + [s for s in g['sup'] if G[s]['const'].get('support_glory_required_+%_final', 0) < 0]})
    if len(seen) > limit(lines): return {'many': len(seen)}
    if short: return {}
    return min(out, key=lambda o: o['share']) if out else {}
if __name__ == '__main__':
    os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
    ap = argparse.ArgumentParser(); ap.add_argument('--build', required=True); ap.add_argument('--group', type=int, required=True); ap.add_argument('--tree'); a = ap.parse_args()
    import clears, rotation
    x = open(a.build, encoding='utf-8').read()
    if not re.search(r'nameSpec="[^"]*Banner"', x): print('{}'); raise SystemExit
    from poe2brain.mcp.common import get_build_service
    call = get_build_service().bridge.call; src = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src')
    x = re.sub(r'<Input name="bannerPlanted"[^>]*/>', '', x)   # it may not lean on its own bonus
    def ask(g, keys):
        try: call('load_build_xml', {'slot': 'banner', 'xml': x, 'name': 'banner', 'skillGroup': g})
        except Exception: return {}
        return {y['key']: y['value'] for k in keys for y in call('calc_breakdown', {'slot': 'banner', 'query': k, 'limit': 12, 'skillGroup': g}).get('matchedOutputs') or []}
    print(json.dumps(work(x, a.group, rotation.gems(src), ask, clears.worn(x) + (clears.taken(x, a.tree) if a.tree else []))))
