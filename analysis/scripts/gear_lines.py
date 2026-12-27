#!/usr/bin/env python3
"""gear_lines.py: what each line on the worn gear is worth, or (--touch) a quick stir of a loaded build for the stability check.

usage: <poe2brain python> gear_lines.py --slot <slot the build is loaded in> [--touch] [--jewel-seconds 40]
Prints poe2brain's own gear score (`poe2 pob eval-item --gear-score`), asked for in parts. In one go it has two minutes for everything,
and a line on a jewel in the tree takes one to two seconds, because the whole tree is worked out again: with twelve jewels it
ran out of time and gave nothing at all, gear included (27 Dec 2026). Here the gear comes first, then the jewels one by one until
--jewel-seconds is used up; `not_scored` names the jewels left out.
--touch swaps every worn item once for itself without one of its lines, and up to three jewels in the tree. An item that adds itself
again each time the build is worked out shows up in the audit after it (prep_build.py). Seconds, where the gear score took up to two minutes."""
import argparse, json, os, re, sys, time
os.environ.setdefault('POE2BRAIN_NO_UPDATE_CHECK', '1'); os.environ.setdefault('POE2BRAIN_NO_AUTO_UPDATE', '1'); os.environ.setdefault('POE2BRAIN_POB_AUTO_DAEMON', '1')
IN_TREE = re.compile(r'^Jewel \d+$')
def split(slots):
    """(worn gear, jewels in the tree)"""
    return [s for s in slots if not IN_TREE.match(s)], [s for s in slots if IN_TREE.match(s)]
def touches(jobs, jewels=3):
    """one swap for each worn item, and for a few of the jewels in the tree: [(slot, item text)]"""
    first = {}
    for slot, text in jobs: first.setdefault(slot, text)
    gear, tree = split(first)
    return [(s, first[s]) for s in gear + tree[:jewels]]

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--slot', required=True); ap.add_argument('--touch', action='store_true'); ap.add_argument('--jewel-seconds', type=float, default=40)
    ap.add_argument('--json', action='store_true'); ap.add_argument('--full', action='store_true')   # as poe2 is called
    a = ap.parse_args()
    from poe2brain.mcp.common import get_build_service
    from poe2brain.pob import gear_score as G
    svc = get_build_service(); gear = svc.inspect_build(a.slot, include_item_raw=True)['items']
    if a.touch:
        jobs = [(it['slot'], removed) for it in gear for _, removed, _ in G._item_lines(it)[1]]
        did = [svc.bridge.call('diff_items_batch', {'slot': a.slot, 'items': [{'targetSlot': s, 'itemText': t}], 'fields': G._FIELDS})['results'][0].get('ok') for s, t in touches(jobs)]
        print(json.dumps({'touched': sum(map(bool, did)), 'of': len(did)})); sys.exit(0 if any(did) or not did else 1)
    worn, tree = split([it['slot'] for it in gear]); inspect = svc.inspect_build
    def score(slots):   # poe2brain's own scoring, shown only these items
        svc.inspect_build = lambda *x, **k: {'items': [it for it in gear if it['slot'] in slots]}
        try: return G.execute_gear_score(svc, slot=a.slot)
        finally: svc.inspect_build = inspect
    out = score(worn); left = []; end = time.time() + a.jewel_seconds
    for s in tree:
        if time.time() > end: left.append(s); continue
        try: r = score([s])
        except Exception: left.append(s); continue
        out['items'] += r['items']; out['evaluations'] += r['evaluations']; out['skipped_by_limit'] += r['skipped_by_limit']
    if left: out['not_scored'] = left
    print(json.dumps(out, ensure_ascii=False, default=str))
