#!/usr/bin/env python3
"""Measure one candidate gear swap in Path of Building through poe2brain.

Takes the item the character wears in a slot, replaces one or more lines of text, and asks
`poe2 pob eval-item` what that does to DPS and EHP. The replaced lines should be mods that do
little (see eval-item --gear-score: removal_delta of 0). Never replace an implicit, a fractured
or corrupted line, or the Spirit / attribute / resistance lines the build needs.

usage: measure_swap.py --xml build.xml --poe2 <poe2brain_dir> --slot "Amulet" --tag amu3 \
         --replace "18% increased maximum Energy Shield=>+3 to Level of all Melee Skills" [--replace ...] [--out dir]
Prints one JSON object (sheet numbers, for screening). Loads its own fresh copy of the build unless --build-slot is given.
Measure the swaps you keep with stack_plan.py, which gives sustainable numbers in plan order.
"""
import argparse, html, json, os, re, subprocess, sys
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe, load_path, tmp

ap = argparse.ArgumentParser()
ap.add_argument('--xml', required=True); ap.add_argument('--poe2', required=True)
ap.add_argument('--slot', required=True); ap.add_argument('--tag', required=True)
ap.add_argument('--replace', action='append', default=[]); ap.add_argument('--out', default='.')
ap.add_argument('--build-slot', default=None)
ap.add_argument('--skill-group', default='')
a = ap.parse_args()

xml = open(a.xml, encoding='utf8').read()
items = dict(re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', xml, re.S))
slot_ids = {}
for tag in re.findall(r'<Slot [^>]*/>', xml):
    n = re.search(r'name="([^"]*)"', tag); i = re.search(r'itemId="(\d+)"', tag)
    if n and i and html.unescape(n.group(1)) not in slot_ids: slot_ids[html.unescape(n.group(1))] = i.group(1)
item_id = slot_ids.get(a.slot)
if not item_id or item_id == '0' or item_id not in items:
    sys.exit('no item in slot %r' % a.slot)
text = html.unescape(items[item_id])
text = re.sub(r'\s*<ModRange[^>]*/>', '', text)
text = '\n'.join(l.rstrip() for l in text.splitlines() if l.strip() and not re.match(r'(Prefix|Suffix|Base ID|Rare Name Word IDs|UniqueID): ', l.strip()))
for r in a.replace:
    old, new = r.split('=>', 1)
    if old not in text:
        sys.exit('line not found on the item: %r' % old)
    text = text.replace(old, new, 1)
os.makedirs(a.out, exist_ok=True)
path = os.path.join(a.out, 'cand_%s.txt' % a.tag)
open(path, 'w').write(text)
if not a.build_slot:  # a fresh load per measurement: poe2brain shares state between loads of identical XML
    import time; a.build_slot = 'ms' + str(time.time_ns())[-9:]
    subprocess.run([sys.executable, '-X', 'utf8', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fresh.py'), exe(a.poe2), a.xml, a.build_slot] + ([a.skill_group] if a.skill_group else []), check=True)
r = subprocess.run([exe(a.poe2), 'pob', 'eval-item', '--equip-slot', a.slot, '--file', path, '--slot', a.build_slot, '--json', '--full'],
                   capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=240)
o = json.loads(r.stdout)
keep = ['full_dps_before', 'full_dps_after', 'full_dps_pct', 'total_ehp_before', 'total_ehp_after', 'total_ehp_pct', 'breaks_spirit',
        'breaks_attrs', 'uncaps_resists', 'resist_deltas', 'phys_max_hit_delta', 'elemental_max_hit_delta', 'chaos_max_hit_delta', 'warnings']
print(json.dumps(dict({k: o.get(k) for k in keep}, slot=a.slot, tag=a.tag, file=path), indent=1))
