#!/usr/bin/env python3
"""modtiers.py "<words of a mod>" [--item ring] [--pob <PathOfBuilding-PoE2 folder>]
Lists the real tiers of a gear mod from PoB's item mod data (text, prefix or suffix, item level, item types), so a plan
row never uses a roll that does not exist. Example: modtiers.py "to Level of all Melee Skills" --item two_hand_weapon"""
import argparse, os, re
ap = argparse.ArgumentParser(); ap.add_argument('words'); ap.add_argument('--item', default=''); ap.add_argument('--pob')
a = ap.parse_args()
pob = a.pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2')
T = open(os.path.join(pob, 'src', 'Data', 'ModItem.lua'), encoding='utf-8', errors='replace').read()
w = a.words.lower()
for line in T.splitlines():
    m = re.search(r'\["(\w+)"\] = \{ type = "(Prefix|Suffix)", affix = "[^"]*", "([^"]+)",.*?level = (\d+).*?weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}', line)
    if not m or w not in m.group(3).lower(): continue
    keys = [k.strip().strip('"') for k in m.group(5).split(',') if k.strip()]; vals = [v.strip() for v in m.group(6).split(',') if v.strip()]
    on = [k for k, v in zip(keys, vals) if v != '0' and k != 'default']
    if a.item and a.item not in on: continue
    print('%-8s ilvl %-3s %-60s on: %s' % (m.group(2), m.group(4), m.group(3), ', '.join(on)))
