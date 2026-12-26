#!/usr/bin/env python3
"""shocked.py --build build.xml --group N: the share of a boss fight the main skill keeps the boss Shocked, as a number from 0 to 1.

Run with poe2brain's own Python. Path of Building says how likely each hit is to Shock a boss; hitting only half of the time is assumed.
stack_plan.py weighs what an upgrade does to Shock with the same sum, so what a row promises is what the next analysis shows."""
import argparse, os, re
def share(chance, speed, dur):
    return 1 - (1 - min(1.0, max(0.0, chance) / 100)) ** max(1.0, max(.1, speed) * (dur or 8) * .5)
if __name__ == '__main__':
    os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
    ap = argparse.ArgumentParser(); ap.add_argument('--build', required=True); ap.add_argument('--group', type=int, required=True); a = ap.parse_args()
    from poe2brain.mcp.common import get_build_service
    x = re.sub(r'<Input name="(enemyIsBoss|conditionEnemyShocked)"[^>]*/>', '', open(a.build, encoding='utf-8').read())
    x = re.sub(r'(<ConfigSet [^>]*[^/]>)', lambda m: m.group(1) + '<Input name="enemyIsBoss" string="Pinnacle"/>', x)
    call = get_build_service().bridge.call; call('load_build_xml', {'slot': 'shocked', 'xml': x, 'name': 'shocked', 'skillGroup': a.group}); o = {}
    for k in ('ShockChance', 'ShockDuration', 'Speed'):
        for y in call('calc_breakdown', {'slot': 'shocked', 'query': k, 'limit': 1, 'skillGroup': a.group}).get('matchedOutputs') or []: o[y['key']] = y['value']
    print('%.3f' % share(float(o.get('ShockChance') or 0), float(o.get('Speed') or 1), float(o.get('ShockDuration') or 8)))
