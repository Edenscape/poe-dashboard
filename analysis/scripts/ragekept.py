#!/usr/bin/env python3
"""ragekept.py --build build.xml --group N [--tree tree.json]: does this build make as much Rage on a boss as its main skill spends?

Run with poe2brain's own Python, for a Rage row of conditions.json with `spent_by` (Rageforged, Furious Slam ...). The sums are rotation.py's (rage): one hit
every half a second can give Rage, and how often the skill is used decides what it costs. Spending it is fine while more comes in: Rage then stays near its
maximum. Prints one JSON line {"made", "spent", "by"} a second, or {} when it cannot be worked out."""
import argparse, json, os, re
def named(lines, tree):
    """the lines of a passive an item allocates (an anoint), which stand only as its name on the item"""
    try: N = {n.get('name'): n.get('stats') or [] for n in json.load(open(tree, encoding='utf-8'))['nodes'].values()}
    except Exception: return []
    return [(m[1], str(s)) for _, l in lines for m in [re.match(r'Allocates (.+?)(?: \(enchant\))?$', l)] if m for s in N.get(m[1], [])]
def work(x, group, G, ask, lines, most=30):
    import rotation as R
    GR = R.groups(x)
    for g in GR:
        g['act'] = [m['name'] for m in g['gems'] if m['name'] in G and not G[m['name']]['sup']]; g['sup'] = [m['name'] for m in g['gems'] if m['name'] in G and G[m['name']]['sup']]; g['lv'] = {m['name']: m['level'] for m in g['gems']}
    GR = [g for g in GR if g['act']]; mg = next((g for g in GR if g['i'] == int(group)), None)
    o = ask(mg['i'], ['Speed', 'AverageBurstHits', 'RageRegenRecovery']) if mg else {}
    if not o.get('Speed'): return {}
    r = R.rage(mg, GR, G, o, lines, most); return {'made': round(r['made'], 1), 'spent': round(r['spent'], 1), 'by': r['by']}
if __name__ == '__main__':
    os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
    ap = argparse.ArgumentParser(); ap.add_argument('--build', required=True); ap.add_argument('--group', type=int, required=True); ap.add_argument('--tree'); a = ap.parse_args()
    import clears, rotation
    from poe2brain.mcp.common import get_build_service
    x = open(a.build, encoding='utf-8').read(); call = get_build_service().bridge.call; src = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src')
    def ask(g, keys):
        try: call('load_build_xml', {'slot': 'ragekept', 'xml': x, 'name': 'ragekept', 'skillGroup': g})
        except Exception: return {}
        return {y['key']: y['value'] for k in keys for y in call('calc_breakdown', {'slot': 'ragekept', 'query': k, 'limit': 12, 'skillGroup': g}).get('matchedOutputs') or [] if y['key'] == k}
    W = clears.worn(x) + (clears.taken(x, a.tree) if a.tree else [])
    print(json.dumps(work(x, a.group, rotation.gems(src), ask, W + (named(W, a.tree) if a.tree else []))))
