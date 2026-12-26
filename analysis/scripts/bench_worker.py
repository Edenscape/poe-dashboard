#!/usr/bin/env python3
"""bench_worker.py: one Path of Building process that stays open and measures builds for bench.py.

usage: <poe2brain python> bench_worker.py [--group 7]
stdin: one JSON line per build {"i", "xml": path, "kind": "audit" | "load", "keep": [flags], "group": 7}; stdout: {"i", "r": {...}} or {"i", "err"}.
A new engine per measurement costs about 5 seconds; this one starts once. Each build gets its own slot and a unique comment
line, and the slot is dropped afterwards, so no measurement shares state with another. poe2brain's "what if your Vaal limbs
are lost" simulation is skipped: it doubles the time and changes no number used here."""
import argparse, json, os, random, re, sys, time
os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1'); os.environ.pop('POE2BRAIN_POB_SOCKET', None)
ap = argparse.ArgumentParser(); ap.add_argument('--group', type=int); a = ap.parse_args()
OUT = sys.stdout; sys.stdout = sys.stderr   # nothing else may write to the answer stream
from poe2brain.mcp.common import get_build_service
from poe2brain.pob import audit as A
svc = get_build_service(); real = getattr(A, '_simulate_vaal_limb_death_loss', None)
def blank(service, *x, **k):   # what the real one returns when it cannot measure
    call = service.bridge.call
    def refuse(*x, **k): raise ValueError('skipped')
    service.bridge.call = refuse
    try: return real(service, *x, **k)
    finally: service.bridge.call = call
if real: A._simulate_vaal_limb_death_loss = blank
for n, line in enumerate(sys.stdin):
    q = json.loads(line); sl = 'bw%d_%d' % (os.getpid(), n); grp = int(q.get('group') or a.group or 0) or None   # the main skill's group: each question may name its own
    try:
        t = open(q['xml'], encoding='utf-8', errors='replace').read().split('\n')
        x = '\n'.join(t[:1] + ['<!-- %d%d -->' % (time.time_ns(), random.randrange(1 << 30))] + t[1:])
        if q['kind'] == 'load':
            L = svc.load_build(x, slot=sl, skill_group=grp); r = {'dps': L.combined_dps, 'ehp': L.total_ehp}
        else:
            p = {'slot': sl, 'xml': x, 'name': sl}
            if grp: p['skillGroup'] = grp
            svc.bridge.call('load_build_xml', p)
            au = svc.audit_build(slot=sl, keep=q.get('keep') or None); w, s = au.raw_stats, au.sustainable_pinnacle_stats; g = lambda k: getattr(w, k)
            r = {'sheet': round(w.effective_dps), 'sus': round(s.effective_dps), 'ehp': round(s.total_ehp), 'phys': getattr(s, 'phys_max_hit', None),
                 'life': g('life'), 'es': g('energy_shield'), 'attrs': {k: [g(k + '_total'), g('req_' + k)] for k in ('str', 'dex', 'int')},
                 'res': {k: g(k + '_resist') for k in ('fire', 'cold', 'lightning', 'chaos')}, 'spirit': [g('spirit_reserved'), g('spirit_total')],
                 'sus_exact': s.effective_dps, 'ehp_exact': s.total_ehp}
            if q.get('shock'):   # on a boss: [shock chance per hit %, hits a second, shock effect, seconds it lasts]
                try:
                    b = re.sub(r'<Input name="enemyIsBoss"[^>]*/>', '', x); b = re.sub(r'(<ConfigSet [^>]*[^/]>)', lambda m: m.group(1) + '<Input name="enemyIsBoss" string="Pinnacle"/>', b)
                    svc.bridge.call('load_build_xml', dict(p, slot=sl + 'b', xml=b, name=sl + 'b')); o = {}
                    for k in ('ShockChance', 'ShockDuration', 'ShockEffectMod', 'Speed'):
                        for y in svc.bridge.call('calc_breakdown', dict({'slot': sl + 'b', 'query': k, 'limit': 1}, **({'skillGroup': grp} if grp else {}))).get('matchedOutputs') or []: o[y['key']] = y['value']
                    r['shock'] = [round(float(o.get(k) or d), 3) for k, d in (('ShockChance', 0), ('Speed', 1), ('ShockEffectMod', 1), ('ShockDuration', 8))]
                except Exception: pass
                try: svc.delete_slot(sl + 'b')
                except Exception: pass
        ans = {'i': q['i'], 'r': r}
    except Exception as e: ans = {'i': q['i'], 'err': repr(e)[:400]}
    try: svc.delete_slot(sl)
    except Exception: pass
    OUT.write(json.dumps(ans) + '\n'); OUT.flush()
