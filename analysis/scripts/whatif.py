#!/usr/bin/env python3
"""Pre-measure config toggles and presets for the dashboard's Config tab (instant what-ifs).

The build must already be loaded into --slot with the analysed config applied (config_used).
For every PoB config option that applies to the build, flip it alone with `poe2 pob what-if --config`
(a preview, the slot is not changed), keep the ones that move DPS or EHP by --min-pct or more, then
re-measure each listed upgrade under each kept toggle and under each preset.

usage: whatif.py --poe2 <poe2brain_dir> --slot main --build build.xml --configopts configopts.json \
         --used used.json --upgrades upgrades.json --presets presets.json --out whatif.json
  used.json      {var: value}  config the analysed numbers use, on top of the build file
  upgrades.json  [{rank, item: {slot, text}} | {rank, nodes: {alloc: [...], dealloc: [...]}}]
  presets.json   [{name, note, set: {var: value}}]   changes on top of config_used
Values in the output follow the dashboard's rule: a value equal to the build file's (or PoB's default)
is not an override, so it is recorded as null for a toggle and left out of a preset's config.
"""
import argparse, json, re, subprocess, sys, html
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe

ap = argparse.ArgumentParser()
for a in ('poe2', 'slot', 'build', 'configopts', 'used', 'upgrades', 'presets', 'out'):
    ap.add_argument('--' + a, required=a not in ('upgrades', 'presets'))
ap.add_argument('--min-pct', type=float, default=0.5)
A = ap.parse_args()
POE2 = exe(A.poe2)
opts = json.load(open(A.configopts))['rows']
byvar = {o['var']: o for o in opts}
used = json.load(open(A.used))
ups = json.load(open(A.upgrades)) if A.upgrades else []
presets = json.load(open(A.presets)) if A.presets else []
xml = open(A.build, encoding='utf8').read()

# the build file's own config and gem names, read as the dashboard reads them
cs = re.search(r'<ConfigSet[^>]*>(.*?)</ConfigSet>', xml, re.S)
filecfg = {}
for m in re.finditer(r'<Input ([^>]*)/>', cs.group(1) if cs else ''):
    at = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
    n = html.unescape(at.get('name', ''))
    if not n or n.startswith('quest'): continue
    if 'boolean' in at: filecfg[n] = at['boolean'] == 'true'
    elif 'number' in at: v = float(at['number']); filecfg[n] = int(v) if v.is_integer() else v
    elif 'string' in at: filecfg[n] = html.unescape(at['string'])
gems = {html.unescape(g).lower() for g in re.findall(r'nameSpec="([^"]+)"', xml)}

def default(o):
    if o['type'] == 'check': return o.get('default') is True
    if o['type'] == 'list':
        ch = json.loads(o.get('choices') or '[]'); i = (o.get('default_index') or 1) - 1
        return ch[i]['val'] if i < len(ch) else (ch[0]['val'] if ch else '')
    return o.get('default')
def file_or_default(v):
    return filecfg[v] if v in filecfg else (default(byvar[v]) if v in byvar else None)
def current(v):
    return used[v] if v in used else file_or_default(v)
def shown(o):
    if not o.get('shown_if'): return True
    for c in o['shown_if'].split('; '):
        k, vals = c.split(':', 1); vals = vals.split('|')
        if k == 'ifOption' and any(current(x) for x in vals): continue
        if k == 'ifSkill' and any(x.lower() in gems for x in vals): continue
        return False
    return True
def canon(v, val):
    fv = file_or_default(v)
    o = byvar.get(v)
    if val == fv or (val in ('', None) and fv is None) or (o and o['type'] == 'check' and val is False and fv is None): return None
    return val

def cfgargs(cfg):
    out = []
    for k, v in cfg.items():
        if v is None: continue
        out += ['--config', '%s=%s' % (k, ('true' if v else 'false') if isinstance(v, bool) else v)]
    return out
def run(extra):
    r = subprocess.run([POE2, 'pob', 'what-if', '--slot', A.slot, '--json', '--full'] + extra, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=280)
    try: d = json.loads(r.stdout)
    except Exception: return None
    s = d.get('after_stats') or {}
    if not s.get('effective_dps') and not s.get('total_ehp'): return None
    return {'dps': s.get('effective_dps') or 0.0, 'ehp': s.get('total_ehp') or 0.0, 'phys': s.get('phys_max_hit')}
def upargs(u):
    if 'item' in u: return ['--equip-slot', u['item']['slot'], '--item-text', u['item']['text']]
    n = u['nodes']; out = []
    for i in n.get('alloc', []): out += ['--alloc-node', str(i)]
    for i in n.get('dealloc', []): out += ['--dealloc-node', str(i)]
    return out
def gains(cfg_extra, ref):
    g = {}
    for u in ups:
        r = run(cfgargs(cfg_extra) + upargs(u))
        if r and ref['dps'] and ref['ehp']:
            g[str(u['rank'])] = [round((r['dps'] / ref['dps'] - 1) * 100, 1), round((r['ehp'] / ref['ehp'] - 1) * 100, 1)]
    return g

base = run([])
if not base: sys.exit('the build slot did not evaluate')
out = {'base': {'dps': round(base['dps']), 'ehp': round(base['ehp']), 'phys_max_hit': base['phys']},
       'config_used': {k: v for k, v in ((k, canon(k, v)) for k, v in used.items()) if v is not None},
       'gains_base': gains({}, base), 'toggles': [], 'presets': [], 'tested': 0}

def tries(o):
    cur = current(o['var'])
    if o['type'] == 'check': return [not bool(cur)]
    if o['type'] == 'list':
        return [c['val'] for c in json.loads(o.get('choices') or '[]') if c['val'] != cur][:4]
    if isinstance(cur, (int, float)) and cur: return [0]
    ph = o.get('placeholder')
    return [int(ph) if ph and float(ph).is_integer() else (ph or 1)]

for o in opts:
    if not (o['var'] in filecfg or o['var'] in used or shown(o)): continue
    for val in tries(o):
        out['tested'] += 1
        r = run(cfgargs({o['var']: val}))
        if not r: continue
        dp = (r['dps'] / base['dps'] - 1) * 100 if base['dps'] else 0
        ep = (r['ehp'] / base['ehp'] - 1) * 100 if base['ehp'] else 0
        if abs(dp) < A.min_pct and abs(ep) < A.min_pct: continue
        lab = o['label'].rstrip(':?')
        vtxt = ('on' if val else 'off') if isinstance(val, bool) else str(val)
        out['toggles'].append({'var': o['var'], 'value': canon(o['var'], val), 'label': lab + ': ' + vtxt,
                               'dps': round(r['dps']), 'ehp': round(r['ehp']), 'phys_max_hit': r['phys'],
                               'gains': gains({o['var']: val}, r)})

for p in presets:
    full = dict(used); full.update(p['set'])
    r = run(cfgargs(p['set']))
    if not r: continue
    cfg = {k: v for k, v in ((k, canon(k, v)) for k, v in full.items()) if v is not None}
    out['presets'].append({'name': p['name'], 'note': p.get('note', ''), 'config': cfg, 'dps': round(r['dps']), 'ehp': round(r['ehp']),
                           'phys_max_hit': r['phys'], 'gains': gains(p['set'], r)})
json.dump(out, open(A.out, 'w'), indent=1)
print(json.dumps({'tested': out['tested'], 'kept': len(out['toggles']), 'presets': len(out['presets'])}))
