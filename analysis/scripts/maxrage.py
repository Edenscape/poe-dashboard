#!/usr/bin/env python3
"""maxrage.py --build build.xml --group N: the most Rage this build can hold, as Path of Building counts it. Prints one number, or nothing.

Run with poe2brain's own Python. Its text does not always say it: a Timeless Jewel can add 3 behind "Grants Moderate Berserk Affinity"."""
import argparse, os, re
os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
ap = argparse.ArgumentParser(); ap.add_argument('--build', required=True); ap.add_argument('--group', type=int, required=True); a = ap.parse_args()
from poe2brain.mcp.common import get_build_service
x = re.sub(r'<Input name="multiplierRage"[^>]*/>', '', open(a.build, encoding='utf-8').read())
x = re.sub(r'(<ConfigSet [^>]*[^/]>)', lambda m: m.group(1) + '<Input name="multiplierRage" number="99"/>', x)
call = get_build_service().bridge.call; call('load_build_xml', {'slot': 'maxrage', 'xml': x, 'name': 'maxrage', 'skillGroup': a.group})
for o in call('calc_breakdown', {'slot': 'maxrage', 'query': 'MaximumRage', 'limit': 1, 'skillGroup': a.group}).get('matchedOutputs') or []:
    if o['key'] == 'MaximumRage' and o['value'] >= 1: print(int(o['value'])); break
