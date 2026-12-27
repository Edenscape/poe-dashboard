#!/usr/bin/env python3
"""Build a trade2 search link with poe2brain's trade module, capped in divine.
usage: trade_links.py --poe2 <dir> --cat amulet --cap 40 -s "# to Level of all Melee Skills >= 3" -s "# to maximum Life >= 60"
A search that weighs the whole item: -w "<stat text or trade id>:<worth of one point>" (repeat) with --min-weight <sum to beat>.
Stat text must match the trade module exactly: find it with `poe2 trade link --search-stats "<words>"`.
Categories used so far: amulet, ring, belt, gloves, boots, helmet. The link is stateless (the workspace cannot reach
the trade site), so it carries a price cap and filters, not a price."""
import argparse, json, re, subprocess
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe
ap = argparse.ArgumentParser()
ap.add_argument('--poe2', required=True); ap.add_argument('--cat', required=True); ap.add_argument('--cap', required=True)
ap.add_argument('-s', action='append', default=[]); ap.add_argument('-w', action='append', default=[]); ap.add_argument('--min-weight')
a = ap.parse_args()
cmd = [exe(a.poe2), 'trade', 'link', '-c', a.cat, '--securable', '--max-price', a.cap, '--currency', 'divine', '--json', '--full']
for s in a.s: cmd += ['-s', s]
for w in a.w: cmd += ['-w', w]
if a.w and a.min_weight: cmd += ['--min-weight', a.min_weight, '--rarity', 'nonunique']
r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
d = json.loads(r.stdout)
if not d.get('trade_url'): raise SystemExit(d.get('error') or r.stdout[:300])
# poe2brain reads these two gear stats as their map twins (same words in its data); no gear carries the map one
url = d['trade_url']
if not re.search('map|waystone|tablet', a.cat, re.I):
    for wrong, right in (('stat_2306002879', 'stat_3917489142'), ('stat_57434274', 'stat_3666934677')): url = url.replace(wrong, right)
print(url)
