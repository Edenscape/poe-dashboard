#!/usr/bin/env python3
"""Pre-measure config toggles and presets for the dashboard's Config tab (instant what-ifs).

The build must already be loaded into --slot with the analysed config applied (config_used).
For every PoB config option (all of them: the page lets the player change any), flip it alone with `poe2 pob what-if --config`
(a preview, the slot is not changed), keep the ones that move DPS or EHP by --min-pct or more, then
re-measure each listed upgrade under each kept toggle and under each preset.

usage: whatif.py --poe2 <poe2brain_dir> --slot main --build build.xml --configopts configopts.json \
         --config-json '<config_json>' --code-file code.txt --upgrades upgrades.json --presets presets.json --out whatif.json
  --config-json  the character's config_json, exactly as analysed (already written into build.xml by prep_build.py)
  --code-file    the character's code: what each option falls back to when its override is removed
  upgrades.json  [{rank, item: {slot, text}} | {rank, nodes: {alloc: [...], dealloc: [...], mods: [...], spot: "Ring 1"}}]
  presets.json   [{name, note, set: {var: value}}]   changes on top of config_used
The page works out live figures from this file as soon as a toggle is pressed (23 Dec 2026):
  config_used  the analysed config_json in full: the page compares the settings on screen with it
  unset        {var: value} what each of those options goes back to when the override is removed
  toggles      one entry per option value that moves DPS or EHP; number options at several values, so the page can fill in between
  quest: 1     on a toggle: a campaign quest reward, measured on its own only (not in the pairs)
  flat         options that were tested and move nothing
               An option that only counts while another one is on (shown_if ifOption) is also tried with that one on; if it then
               moves something it is kept as a toggle with the base numbers, and its pair with the other option carries the effect.
  pairs        [i, j, dps, ehp, phys]: how far two toggles together land from their product (1 = no interaction), left out within 0.2%
  presets      `set` is the change on top of the analysed config, never a whole config
Every run is about 60 ms, so the pairs cost well under a minute.
"""
import argparse, base64, json, re, subprocess, sys, html, zlib
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe

ap = argparse.ArgumentParser()
for a in ('poe2', 'slot', 'build', 'configopts', 'used', 'upgrades', 'presets', 'out', 'config-json', 'code-file'):
    ap.add_argument('--' + a, required=a not in ('upgrades', 'presets', 'used', 'config-json', 'code-file'))
ap.add_argument('--no-pairs', action='store_true')
ap.add_argument('--min-pct', type=float, default=0.2)
A = ap.parse_args()
POE2 = exe(A.poe2)
opts = json.load(open(A.configopts, encoding='utf-8'))['rows']
byvar = {o['var']: o for o in opts}
used = json.load(open(A.used)) if A.used else {}
ups = json.load(open(A.upgrades)) if A.upgrades else []
presets = json.load(open(A.presets)) if A.presets else []
xml = open(A.build, encoding='utf8').read()

# the build file's own config and gem names, read as the dashboard reads them
def read_cfg(x):
    cs = re.search(r'<ConfigSet[^>]*>(.*?)</ConfigSet>', x, re.S); c = {}
    for m in re.finditer(r'<Input ([^>]*)/>', cs.group(1) if cs else ''):
        at = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        n = html.unescape(at.get('name', ''))
        if not n or n.startswith('quest'): continue
        if 'boolean' in at: c[n] = at['boolean'] == 'true'
        elif 'number' in at: v = float(at['number']); c[n] = int(v) if v.is_integer() else v
        elif 'string' in at: c[n] = html.unescape(at['string'])
    return c
filecfg = read_cfg(xml)
if (A.config_json or '').startswith('@'): A.config_json = open(A.config_json[1:], encoding='utf-8').read()   # @file
analysed = json.loads(A.config_json) if A.config_json else None
codecfg = filecfg; codexml = xml
if A.code_file:
    _c = open(A.code_file, encoding='utf-8').read().strip().replace('-', '+').replace('_', '/')
    codexml = zlib.decompress(base64.b64decode(_c + '=' * (-len(_c) % 4))).decode('utf-8', 'replace'); codecfg = read_cfg(codexml)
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
    if n.get('mods'): out += ['--edit-slot', n['spot']] + sum((['--add-mod', l] for l in n['mods']), [])   # what Path of Building does not count of them (treepath.py), on a worn item instead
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
       'gains_base': gains({}, base), 'toggles': [], 'presets': [], 'tested': 0}

def tries(o):
    cur = current(o['var'])
    if o['type'] == 'check': return [not bool(cur)]
    if o['type'] == 'list':
        return [c['val'] for c in json.loads(o.get('choices') or '[]') if c['val'] != cur]
    if isinstance(cur, (int, float)) and cur: return [0, round(cur / 2)]
    return [1, 10]
def more(o, done):  # a number option that moves something: more values, so the page can fill in between them
    cur = current(o['var'])
    if o['type'] in ('check', 'list'): return []
    pts = [round(cur * f) for f in (.05, .1, .15, .2, .25, .4, .6, .75, .9, 1.5, 2)] if isinstance(cur, (int, float)) and cur else [2, 3, 5, 20, 50, 100]
    return [p for p in dict.fromkeys(pts) if p not in done and p != cur]

def measure(o, val, always=False):
    out['tested'] += 1
    r = run(cfgargs({o['var']: val}))
    if not r: return None
    dp = (r['dps'] / base['dps'] - 1) * 100 if base['dps'] else 0
    ep = (r['ehp'] / base['ehp'] - 1) * 100 if base['ehp'] else 0
    moved = abs(dp) >= A.min_pct or abs(ep) >= A.min_pct
    if not moved and not always: return False
    lab = o['label'].rstrip(':?')
    vtxt = ('on' if val else 'off') if isinstance(val, bool) else str(val)
    out['toggles'].append({'var': o['var'], 'value': val, 'label': lab + ': ' + vtxt, 'dps': round(r['dps']), 'ehp': round(r['ehp']), 'phys_max_hit': r['phys'],
                           'gains': {} if always else gains({o['var']: val}, r)})  # in-between values use the nearest value's gains
    return True

def dormant(o, vals):
    kept = False
    for c in (o.get('shown_if') or '').split('; '):
        if not c.startswith('ifOption:'): continue
        for par in c.split(':', 1)[1].split('|'):
            if par not in byvar or current(par) or byvar[par]['type'] != 'check': continue
            q = run(cfgargs({par: True}))
            for v in vals:
                r = run(cfgargs({par: True, o['var']: v})) if q else None
                if r and any(abs(r[k] / q[k] - 1) * 100 >= A.min_pct for k in ('dps', 'ehp') if q[k]):
                    out['toggles'].append({'var': o['var'], 'value': v, 'label': o['label'].rstrip(':?') + ': ' + (('on' if v else 'off') if isinstance(v, bool) else str(v)),
                                           'dps': round(base['dps']), 'ehp': round(base['ehp']), 'phys_max_hit': base['phys'], 'gains': {}}); kept = True
    return kept

flat = []
for o in opts:
    if o['var'].startswith('quest'): continue
    first = tries(o); num = o['type'] not in ('check', 'list')
    n0 = len(out['toggles']); res = [measure(o, v) for v in first]
    if len(out['toggles']) == n0:
        if any(x is False for x in res) and dormant(o, first): continue
        if any(x is False for x in res): flat.append(o['var'])
        continue
    if o['type'] == 'list':  # a list that moves something keeps every choice, or the page would call the others not measured
        have = {t['value'] for t in out['toggles'][n0:]}
        for v in [v for v in first if v not in have]: measure(o, v, always=True)
    if num:  # keep every point of a number option that moves something, also the ones that land on the base
        have = {t['value'] for t in out['toggles'][n0:]}
        for v in [v for v in first if v not in have] + more(o, first): measure(o, v, always=True)

# campaign quest rewards. Newer exports hold them as passives on the tree and PoB then ignores the quest options, so they are
# measured by taking the passive off and adding the other choice's lines; older builds use the quest options themselves.
# Same list as QUEST_RAW in the page: option name, passive on the tree, reward (a list = a choice).
QUESTS = [
 ("Act 1ClearfellBeira", 34570, "+10% to Cold Resistance"), ("Act 1FreythornKing In The Mists", 14354, "+30 to Spirit"),
 ("Act 1Ogham ManorCandlemass", 17386, "+20 to maximum Life"),
 ("Act 2Valley of the TitansMedallion", 22820, ["30% increased Charm Charges Gained\n\t+1 Charm Slot", "30% increased Charm Effect Duration\n\t+1 Charm Slot"]),
 ("Act 2Spires of DesharSisters of Garukhan Shrine", 49308, "+10% to Lightning Resistance"), ("Act 3Azak BogIgnagduk", 46213, "+30 to Spirit"),
 ("Act 3Venom CryptsVenom Draught", 52660, ["25% increased Stun Threshold", "30% increased Elemental Ailment Threshold", "25% increased Mana Regeneration Rate"]),
 ("Act 3Jiquani's MachinariumBlackjaw", 49123, "+10% to Fire Resistance"), ("Act 4Eye of HinekoraSilent Hall", 9654, "5% increased Maximum Mana"),
 ("Act 4Eye of HinekoraTribal Medicine", 61963, ["30% increased Global Armour, Evasion and Energy Shield", "+15% of Armour also applies to Elemental Damage\n\tGain Deflection Rating equal to 12% of Evasion Rating\n\t12% faster start of Energy Shield Recharge"]),
 ("Act 4Halls Of The DeadTawhoa's Test", 30762, ["+5 to Dexterity", "+5% to Lightning Resistance"]), ("Act 4Halls Of The DeadTasalio's Test", 61559, ["+5 to Intelligence", "+5% to Cold Resistance"]),
 ("Act 4Halls Of The DeadNgamahu's Test", 7855, ["+5 to Strength", "+5% to Fire Resistance"]),
 ("Act 4Abandoned PrisonGoddess of Justice", 64768, ["30% increased Life Recovery from Flasks", "30% increased Mana Recovery from Flasks"]),
 ("Interlude 2Khari CrossingMolten Shrine", 48343, "5% increased maximum Life"),
 ("Interlude 2QimahSeven Pillars", None, ["+5% to all Elemental Resistances", "3% increased Movement Speed", "15% increased Global Armour, Evasion and Energy Shield", "20% increased Presence Area Of Effect", "12% increased Cooldown Recovery Rate", "+5 to all Attributes",
   "5% increased Experience Gain\n\t-5% to all Elemental Resistances\n\t3% reduced Movement Speed\n\t15% reduced Global Armour, Evasion and Energy Shield\n\t20% reduced Presence Area Of Effect\n\t12% reduced Cooldown Recovery Rate\n\t5% reduced Attributes"]),
 ("Interlude 3Kriar VillageLythara", 55625, "+40 to Spirit")]
_sp = re.search(r'<Spec [^>]*? nodes="([^"]*)"', xml); onTree = set(_sp.group(1).split(',')) if _sp else set()
treeQ = any(str(n) in onTree for _, n, _r in QUESTS if n)
HOST = next((s for s in ('Amulet', 'Belt', 'Ring 1', 'Ring 2') if re.search(r'name="%s"[^>]*itemId="[1-9]|itemId="[1-9][^>]*name="%s"' % (s, s), xml)), None)
for name, node, rew in QUESTS:
    var = 'quest' + name; vals = ['None'] + rew if isinstance(rew, list) else [False, True]
    for v in vals:
        if treeQ:
            ex = ['--dealloc-node', str(node)] if node and str(node) in onTree else []
            lines = [l.strip() for l in (v if isinstance(v, str) else rew if v else '').split('\n')] if v not in ('None', False) else []
            if lines and HOST: ex += ['--edit-slot', HOST] + sum((['--add-mod', l] for l in lines), [])
            elif lines: continue
        else: ex = cfgargs({var: v})
        r = run(ex) if ex else base; out['tested'] += 1
        if not r: continue
        cl = lambda k, bk: base[k] if base[k] and abs(r[k] / base[k] - 1) < 1e-4 else r[k]
        out['toggles'].append({'var': var, 'value': v, 'quest': 1, 'label': name + ': ' + (('on' if v else 'off') if isinstance(v, bool) else re.sub(r'\s*\n\s*', ', ', v)),
                               'dps': round(cl('dps', 'dps')), 'ehp': round(cl('ehp', 'ehp')), 'phys_max_hit': cl('phys', 'phys'), 'gains': {}})
out['flat'] = flat
conf = analysed if analysed is not None else used
out['config_used'] = conf
keys = set(conf) | {t['var'] for t in out['toggles']} | set(flat)
def unset(v):
    return codecfg[v] if v in codecfg else (default(byvar[v]) if v in byvar else None)
out['unset'] = {v: unset(v) for v in sorted(keys) if not v.startswith('quest') and unset(v) not in (None, False, '')}
for name, node, rew in QUESTS:  # a cleared quest choice goes back to what the code says, or to nothing taken
    if isinstance(rew, list):
        m = next((i for i in re.findall(r'<Input [^>]*?/>', codexml) if html.unescape(i).find('name="quest' + name + '"') >= 0), '')
        s = re.search(r' string="([^"]*)"', m); out['unset']['quest' + name] = html.unescape(s.group(1)) if s else 'None'

# two toggles at once: how far each pair lands from the product of its parts. Number options pair at their first value only.
if not A.no_pairs:
    T = out['toggles']; seen = set(); pick = []
    for i, t in enumerate(T):
        num = not isinstance(t['value'], (bool, str))
        if t.get('quest') or num and t['var'] in seen: continue
        seen.add(t['var']); pick.append(i)
    out['pairs'] = []; npairs = 0
    rr = lambda x, b: x / b if b else 1
    for a_, i in enumerate(pick):
        for j in pick[a_ + 1:]:
            if T[i]['var'] == T[j]['var']: continue
            r = run(cfgargs({T[i]['var']: T[i]['value'], T[j]['var']: T[j]['value']})); npairs += 1
            if not r: continue
            x = []
            for k, bk in (('dps', 'dps'), ('ehp', 'ehp'), ('phys', 'phys_max_hit')):
                b = out['base'][bk] or 0; m = rr(T[i][bk] or 0, b) * rr(T[j][bk] or 0, b)
                x.append(round(rr(r[k] or 0, b) / m, 4) if b and m else 1)
            if any(abs(v - 1) > 0.002 for v in x): out['pairs'].append([i, j] + x)
    out['pairs_tested'] = npairs

for p in presets:
    r = run(cfgargs(p['set']))
    if not r: continue
    out['presets'].append({'name': p['name'], 'note': p.get('note', ''), 'set': p['set'], 'dps': round(r['dps']), 'ehp': round(r['ehp']),
                           'phys_max_hit': r['phys'], 'gains': gains(p['set'], r)})
json.dump(out, open(A.out, 'w', encoding='utf-8'), separators=(',', ':'))
print(json.dumps({'options': len(opts), 'not_measured': [o['var'] for o in opts if not o['var'].startswith('quest') and o['var'] not in {t['var'] for t in out['toggles']} | set(flat)], 'tested': out['tested'], 'kept': len(out['toggles']), 'presets': len(out['presets']), 'pairs': len(out.get('pairs', [])), 'pairs_tested': out.get('pairs_tested', 0)}))
