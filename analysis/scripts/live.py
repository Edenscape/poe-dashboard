#!/usr/bin/env python3
"""live.py --poe2 <poe2> --xml <build.xml from prep_build.py> --tree <tree.json> --group <main skill group> --plan plan.json
           --out live.json [--reach 6] [--level-cap 100] [--no-gems] [--no-nodes]
Measures what each part of the build is worth on its own, on the boss setup (Pinnacle boss, Banner planted only when the build holds it, everything
else as configured), so the page can move the figures without a new analysis (23 Dec 2026):
  stats   what more or less of a gear stat does, at several amounts: the page adds up a pasted item and compares it with the one worn
  weapons the same for a weapon's own damage, attack speed and crit
  items   the item worn in each slot, as the page reads it
  ups     each upgrade row with a measurable change (rank: [dps, ehp, phys])
  gems    every legal support in every socket of the main skill
  add     each reachable passive within --reach points; drop: each passive you have, with everything that hangs off it
  buffs   each Spirit buff switched off (or back on when it was measured off)
  situ    things PoB cannot switch on by itself: charms while they last, and the plan's own `situ` entries
          (plan.json: "situ": [{"id", "name", "mods": ["Gain 22% of Damage as Extra Physical Damage"], "note"}]; a plan row
          with "live": {"situ": "<id>"} is the same switch as that entry)
Every change is stored as [dps, ehp, phys] in hundredths of a percent. About 3 minutes. Works on any OS."""
import argparse, html, json, os, re, subprocess, sys, time, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe, fresh, tmp
ap = argparse.ArgumentParser()
for k in ('--poe2', '--xml', '--tree', '--group', '--plan', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--reach', type=int, default=6); ap.add_argument('--level-cap', type=int, default=100)
ap.add_argument('--no-gems', action='store_true'); ap.add_argument('--no-nodes', action='store_true'); ap.add_argument('--no-buffs', action='store_true')
A = ap.parse_args(); P = exe(A.poe2); SL = 'live'; T0 = time.time(); took = {}
x = open(A.xml, encoding='utf-8', errors='replace').read()
def put(name, attr):
    global x
    tag = '<Input name="%s" %s/>' % (name, attr); x2, n = re.subn(r'<Input [^>]*name="%s"[^>]*/>' % name, tag, x)
    if not n: x2 = re.sub(r'(<ConfigSet [^>]*>)', lambda m: m.group(1) + tag, x, count=1)
    x = x2
put('enemyIsBoss', 'string="Pinnacle"')
if 'bannerPlanted' not in os.environ.get('POE2BRAIN_AUDIT_KEEP', '').split(','): put('bannerPlanted', 'boolean="false"')   # kept when the build holds it all fight (banner.py)
bx = tmp('live_boss.xml'); open(bx, 'w', encoding='utf-8', newline='\n').write(x)
if fresh(P, bx, SL, A.group): sys.exit('the build did not load')

def run(extra, timeout=120):
    r = subprocess.run([P, 'pob', 'what-if', '--slot', SL, '--json', '--full'] + extra, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout)
    try: return json.loads(r.stdout).get('after_stats')
    except Exception: return None
B = run([])
if not B: sys.exit('the build slot did not evaluate')
KEY = ('effective_dps', 'total_ehp', 'phys_max_hit')
def rel(s): return [round(((s.get(k) or 0) / B[k] - 1) * 10000) if B.get(k) else 0 for k in KEY] if s else None
def lap(name):
    took[name] = round(time.time() - T0 - sum(took.values()), 1)

plan = json.load(open(A.plan, encoding='utf-8')); lvl = int(B['level'])
out = {'v': 1, 'base': {'dps': round(B['effective_dps']), 'ehp': round(B['total_ehp']), 'phys': round(B['phys_max_hit'])}, 'level': lvl, 'points': max(0, A.level_cap - lvl),
       'res': {k: B[k + '_resist'] + (B.get(k + '_resist_overcap') or 0) - (B.get('missing_%s_resist' % k) or 0) * 0 for k in ('fire', 'cold', 'lightning')}, 'spirit': [B['spirit_reserved'], B['spirit_total']],
       'life': B['life']}
out['res']['chaos'] = B['chaos_resist']

# ---- items worn
act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); act = act.group(1) if act else '1'
iset = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % act, x, re.S)
worn = {}
for t in re.findall(r'<Slot [^>]*>', iset.group(1) if iset else x):
    n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
    if n and i and i.group(1) != '0': worn[html.unescape(n.group(1))] = i.group(1)
raw = {m.group(1): html.unescape(m.group(2)) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
BASES = {}
pob = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data', 'Bases')
for f in glob.glob(os.path.join(pob, '*.lua')):
    for m in re.finditer(r'itemBases\["([^"]+)"\] = \{(.*?)\n\}', open(f, encoding='utf-8', errors='replace').read(), re.S):
        w = re.search(r'\n\tweapon = \{([^}]*)\}', m.group(2)); ty = re.search(r'\n\ttype = "([^"]+)"', m.group(2)); nm = re.search(r'\n\tname = "([^"]+)"', m.group(2))
        BASES[nm.group(1) if nm else m.group(1)] = {'type': ty.group(1) if ty else '', 'w': {a: float(b) for a, b in re.findall(r'(\w+) = ([\d.]+)', w.group(1))} if w else None}
SKIP = re.compile(r'^(Rarity|Unique ID|UniqueID|Item Level|LevelReq|Quality|Implicits|Sockets|Rune|Prefix|Suffix|Crafted|Selected Variant|Has Alt Variant|Variant|League|Source|Requires|Limited to|Radius|Catalyst|CatalystQuality|Item Class|Armour|Evasion|Energy Shield|Runic Ward|Charm Slots|Spirit|Corrupted|Mirrored|Sanctified)\b(?!.*(increased|to |chance))', re.I)
def item(iid):
    t = re.sub(r'<ModRange[^>]*/>', '', raw[iid]); ls = [l.strip() for l in t.split('\n') if l.strip()]
    rar = (re.search(r'Rarity: (\w+)', t) or [0, ''])[1]; body = [l for l in ls if not l.startswith('Rarity')]
    name, base = body[0], (body[1] if len(body) > 1 and rar in ('RARE', 'UNIQUE') else body[0])
    b = next((k for k in sorted(BASES, key=len, reverse=True) if k == base or (rar == 'MAGIC' and k in name)), None)
    num = lambda k: float((re.search(r'^%s: ([\d.]+)' % k, t, re.M) or [0, 0])[1])
    q = num('Quality'); lines, runes = [], []
    for l in body[1 if base == name else 2:]:
        if SKIP.match(l) or l in ('Corrupted', 'Mirrored', 'Sanctified'): continue
        tags = re.findall(r'\{([^}]*)\}', l); rng = re.search(r'\{range:([\d.]+)\}', l); s = re.sub(r'\{[^}]*\}', '', l).strip()
        if rng:
            q_ = float(rng.group(1)); s = re.sub(r'\((-?[\d.]+)-(-?[\d.]+)\)', lambda g: ('%g' % round(float(g.group(1)) + (float(g.group(2)) - float(g.group(1))) * q_, 0 if '.' not in g.group(0) else 2)), s)
        (runes if any('rune' in a for a in tags) else lines).append(s)
    d = {'name': name, 'base': b or base, 'type': BASES.get(b, {}).get('type', ''), 'lines': lines}
    if runes: d['runes'] = runes
    for k, nm in (('Armour', 'arm'), ('Evasion', 'eva'), ('Energy Shield', 'es')):
        if num(k): d[nm] = num(k)
    w = BASES.get(b, {}).get('w')
    if w:
        al = lines + runes; g = lambda p: sum(float(m.group(1)) for l in al for m in [re.match(p, l)] if m)
        fl = [sum(float(m.group(j)) for l in al for m in [re.match(r'Adds ([\d.]+) to ([\d.]+) Physical Damage$', l)] if m) for j in (1, 2)]
        inc = g(r'([\d.]+)% increased Physical Damage$')
        av = (w.get('PhysicalMin', 0) + w.get('PhysicalMax', 0) + sum(fl)) / 2 * (1 + inc / 100) * (1 + q / 100)
        d['wpn'] = {'phys': round(av, 1), 'aps': round(w.get('AttackRateBase', 1) * (1 + g(r'([\d.]+)% increased Attack Speed$') / 100), 3), 'crit': round((w.get('CritChanceBase', 0) + g(r'\+([\d.]+)% to Critical Hit Chance$')) * (1 + g(r'([\d.]+)% increased Critical Hit Chance$') / 100), 2)}
    return d
out['items'] = {s: item(i) for s, i in worn.items() if i in raw and not re.match(r'(Arm|Leg) \d', s)}

# ---- what each line on the worn gear loses when it goes (the page uses it for lines it has no stat for: anoints, Surrounded and the like)
for s, d in out['items'].items():
    if s not in ('Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'): continue
    ex = {}
    for l in d['lines']:
        r = subprocess.run([P, 'pob', 'what-if', '--slot', SL, '--json', '--full', '--edit-slot', s, '--remove-mod', l], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
        try: v = rel(json.loads(r.stdout).get('after_stats'))
        except Exception: v = None
        if v and any(v): ex[l] = v
    if ex: d['x'] = ex
lap('worn lines')

# ---- gear stats: measured on a ring (or any worn rare), at a few amounts each way. key: (line, amounts, line for less of it)
spot = next((s for s in ('Ring 1', 'Ring 2', 'Amulet', 'Belt', 'Boots', 'Gloves') if s in out['items']), None)
def edit(a, b):
    """one line of an item for another, as a what-if: '' takes it out, and a new text may hold more than one line (whole.py)"""
    c = lambda t: re.sub(r'\{[^}]*\}', '', t).strip()
    return [] if a.startswith('Implicits:') else (['--remove-mod', c(a)] if c(a) else []) + sum((['--add-mod', c(l)] for l in b.split('\n') if c(l)), [])
def addm(slot, lines): return run(['--edit-slot', slot] + sum((['--add-mod', l] for l in lines), []))
PM = lambda t: (lambda v: ('+' if v >= 0 else '') + '%g' % v + t)
INC = lambda t: (lambda v: '%g%% %s %s' % (abs(v), 'increased' if v >= 0 else 'reduced', t))
FLAT = lambda t: (lambda v: 'Adds %g to %g %s Damage to Attacks' % (round(v * .7), round(v * 1.3), t) if v > 0 else None)
GAIN = lambda t: (lambda v: 'Gain %g%% of Damage as Extra %s Damage' % (v, t) if v > 0 else None)
STATS = {
 'fire': (PM('% to Fire Resistance'), (-60, -30, -15, 15, 30)), 'cold': (PM('% to Cold Resistance'), (-60, -30, -15, 15, 30)), 'lightning': (PM('% to Lightning Resistance'), (-60, -30, -15, 15, 30)),
 'chaos': (PM('% to Chaos Resistance'), (-45, -20, 15, 30, 60)), 'life': (PM(' to maximum Life'), (-250, -100, 60, 150, 250)), 'lifep': (INC('maximum Life'), (-8, 4, 10)),
 'mana': (PM(' to maximum Mana'), (-150, 150)), 'es': (PM(' to maximum Energy Shield'), (50, 150, 400)), 'esp': (INC('maximum Energy Shield'), (20, 60)),
 'arm': (PM(' to Armour'), (-1200, -500, -150, 150, 500, 1200)), 'armp': (INC('Armour'), (-30, 20, 60)), 'eva': (PM(' to Evasion Rating'), (-300, 150, 500, 1200)), 'evap': (INC('Evasion Rating'), (20, 60)),
 'str': (PM(' to Strength'), (-30, 30)), 'dex': (PM(' to Dexterity'), (-30, 30)), 'int': (PM(' to Intelligence'), (-30, 30)), 'spirit': (PM(' to Spirit'), (-10, 20)),
 'as': (INC('Attack Speed'), (-15, -6, 6, 15, 28)), 'ss': (INC('Skill Speed'), (-6, 6, 15)), 'phys': (FLAT('Physical'), (8, 20, 40)), 'pfire': (FLAT('Fire'), (15, 40)), 'pcold': (FLAT('Cold'), (15, 40)), 'plight': (FLAT('Lightning'), (20, 50)), 'pchaos': (FLAT('Chaos'), (10, 25)),
 'atk': (INC('Attack Damage'), (-20, 20, 60)), 'physp': (INC('Physical Damage'), (-20, 20, 60)), 'dmg': (INC('Damage'), (20, 60)), 'melee': (INC('Melee Damage'), (20, 60)), 'eleatk': (INC('Elemental Damage with Attacks'), (20, 60)),
 'surr': (INC('Attack Damage while Surrounded'), (-86, -40, 40, 86)), 'crit': (INC('Critical Hit Chance'), (15, 40, 80)), 'critd': (INC('Critical Damage Bonus'), (15, 40)), 'critd2': (PM('% to Critical Damage Bonus'), (15, 40)), 'acc': (PM(' to Accuracy Rating'), (-300, 200, 600)), 'accp': (INC('Accuracy Rating'), (10, 30)),
 'mlvl': (PM(' to Level of all Melee Skills'), (-3, -2, -1, 1, 2, 3)), 'alvl': (PM(' to Level of all Attack Skills'), (-3, -2, -1, 1, 2, 3)), 'slvl': (PM(' to Level of all Skills'), (-1, 1, 2)), 'plvl': (PM(' to Level of all Physical Skill Gems'), (1, 2)), 'stlvl': (PM(' to Level of all Strike Skill Gems'), (-1, 1, 2)),
 'splvl': (PM(' to Level of all Spell Skills'), (-1, 1, 2, 3)), 'prlvl': (PM(' to Level of all Projectile Skills'), (-1, 1, 2, 3)), 'minlvl': (PM(' to Level of all Minion Skills'), (-1, 1, 2, 3)),
 'cs': (INC('Cast Speed'), (-15, -6, 6, 15, 28)), 'spell': (INC('Spell Damage'), (-20, 20, 60)),
 'gphys': (GAIN('Physical'), (5, 15, 30)), 'gfire': (GAIN('Fire'), (5, 15, 30)), 'gcold': (GAIN('Cold'), (5, 15, 30)), 'glight': (GAIN('Lightning'), (5, 15, 30)), 'gchaos': (GAIN('Chaos'), (5, 13, 30)),
 'armele': (PM('% of Armour also applies to Elemental Damage'), (-26, 15, 40)), 'mom': (lambda v: '%g%% of Damage is taken from Mana before Life' % v if v > 0 else None, (8, 16)), 'rage': (PM(' to Maximum Rage'), (-4, 4, 8)), 'maxres': (PM('% to all Maximum Elemental Resistances'), (-1, 1, 2)), 'maxchaos': (PM('% to Maximum Chaos Resistance'), (1, 3)),
}
out['stats'] = {}; one = {}
if spot:
    for k, (line, pts) in STATS.items():
        r = []
        for v in pts:
            l = line(v); s = rel(addm(spot, [l])) if l else None
            if s and any(s): r.append([v] + s)
        one[k] = line(1) or line(10)
        if r: out['stats'][k] = r
    # ---- caps (27 Dec 2026): a stat that stops helping past some amount (Accuracy once every hit lands, crit chance at 100%).
    # caps[k] = {need: the least amount tried that gets all of the gain, r: that gain, top: the most that was tried}; need 0 = there
    # already. One fixed set of amounts each, all asked in the same pass (par_run.py answers a pass in parallel, and an amount
    # chosen from the last answer would cost a pass of its own). No entry when it is still gaining at the top amount: no cap in reach.
    out['caps'] = {}
    def cap(k, amounts):
        line = STATS[k][0]; R = [(v, rel(addm(spot, [line(v)]))) for v in amounts]
        R = [(v, r) for v, r in R if r]
        if len(R) < len(amounts) or R[-1][1][0] <= 0: return   # not all measured, or it does nothing for this build
        full = R[-1][1]
        if full[0] - R[-2][1][0] >= 5: return                  # 0.05% more from the last step up: still growing
        need = next(v for v, r in R if full[0] - r[0] < 5)
        out['caps'][k] = {'need': need, 'r': full, 'top': amounts[-1]}
    cap('acc', (50, 100, 150, 200, 300, 400, 500, 700, 1000, 1500, 2000, 3000, 4000))
    cap('crit', (20, 40, 60, 80, 100, 150, 200, 300, 400, 600, 900))
    # at 100% already: say so. (Accuracy has no such line: the engine's numbers here do not include the chance to hit, and a spell never misses.)
    if 'crit' not in out['caps'] and (B.get('crit_chance') or 0) >= 100: out['caps']['crit'] = {'need': 0, 'r': [0, 0, 0], 'top': 0}
lap('stats')
# ---- a weapon's own numbers, for the weapons of the main weapon set
out['weapons'] = {}
for s in ('Weapon 1', 'Weapon 2'):
    d = out['items'].get(s)
    if not d or 'wpn' not in d: continue
    w = d['wpn']; b = BASES[d['base']]['w']; q = 1.0 + float((re.search(r'^Quality: (\d+)', raw[worn[s]], re.M) or [0, 0])[1]) / 100
    inc = 1 + sum(float(m.group(1)) for l in d['lines'] + d.get('runes', []) for m in [re.match(r'([\d.]+)% increased Physical Damage$', l)] if m) / 100
    C = {'phys': [], 'aps': [], 'crit': []}
    for f in (10, 25, 50):  # flat damage on the weapon itself
        r = rel(addm(s, ['Adds %d to %d Physical Damage' % (f, f)]))
        if r: C['phys'].append([round(w['phys'] + f * inc * q, 1)] + r)
    for f in (30, 70, 100):
        r = rel(addm(s, ['%d%% reduced Physical Damage' % f]))
        if r: C['phys'].append([round(w['phys'] / inc * (inc - f / 100), 1)] + r)
    ai = w['aps'] / b.get('AttackRateBase', 1)
    for f in (-10, 10, 25):
        r = rel(addm(s, ['%d%% %s Attack Speed' % (abs(f), 'increased' if f > 0 else 'reduced')]))
        if r: C['aps'].append([round(b.get('AttackRateBase', 1) * (ai + f / 100), 3)] + r)
    for f in (2, 4):
        r = rel(addm(s, ['+%d%% to Critical Hit Chance' % f]))
        if r: C['crit'].append([round(w['crit'] + f, 2)] + r)
    out['weapons'][s] = {k: sorted(v) for k, v in C.items()}
lap('weapons')

# ---- situational switches
out['situ'] = []
for s in ('Charm 1', 'Charm 2', 'Charm 3', 'Flask 1', 'Flask 2'):
    d = out['items'].get(s)
    if not d or not spot: continue
    m = [re.sub(r',? ?during (its |the )?effect$', '', l, flags=re.I) for l in d['lines'] if re.search(r'during (its |the )?effect$', l, re.I)]
    r = rel(addm(spot, m)) if m else None
    if r and any(r): out['situ'].append({'id': s.lower().replace(' ', ''), 'name': d['name'], 'sub': s + ' while active', 'r': r})
for e in plan.get('situ') or []:
    r = rel(addm(spot, e['mods'])) if spot else None
    if r and any(r): out['situ'].append({'id': e['id'], 'name': e['name'], 'sub': e.get('note', ''), 'r': r})

# ---- supports, ranked in each socket of the main skill
grp = None; sk = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', x); body = re.search(r'<SkillSet [^>]*id="%s"[^>]*>(.*?)</SkillSet>' % (sk.group(1) if sk else '1'), x, re.S)
G = [m.group(0) for m in re.finditer(r'<Skill [^>]*?(?:/>|>.*?</Skill>)', body.group(1) if body else x, re.S)]
gems = [html.unescape(n) for n in re.findall(r'<Gem [^>]*nameSpec="([^"]*)"', G[int(A.group) - 1])]
out['gems'] = {'skill': gems[0], 'now': gems[1:], 'r': {}, 'fam': {}, 'lin': [], 'none': []}
if not A.no_gems:
    for i, g in enumerate(gems[1:], 1):
        r = subprocess.run([P, 'pob', 'supports', '--slot', SL, '--group', A.group, '--replace-slot', str(i), '--top', '500', '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
        try: d = json.loads(r.stdout)
        except Exception: out['gems']['none'].append(None); continue
        vals = []
        for c in d.get('candidates') or []:
            if c['name'] in gems: continue
            v = round((c['dps_after'] / c['dps_before'] - 1) * 10000) if c.get('dps_before') else 0; vals.append(v)
            row = out['gems']['r'].setdefault(c['name'], [None] * (len(gems) - 1)); row[i - 1] = v
            if c.get('gem_family') and c['gem_family'] != c['name']: out['gems']['fam'][c['name']] = c['gem_family']
            if c.get('is_lineage') and c['name'] not in out['gems']['lin']: out['gems']['lin'].append(c['name'])
        out['gems']['none'].append(max(set(vals), key=vals.count) if vals else None)  # what an empty socket (or a support PoB cannot score) gives
lap('gems')

# ---- upgrade rows
from treepath import Tree, beyond as _beyond, lines_for, main_skill, skill_text
TP = Tree(A.tree); TEXT = skill_text(main_skill(x, A.group)); beyond = lambda add, drop: _beyond(TP, x, TEXT, add, drop)   # what Path of Building does not count of a passive change
ent = {e['key']: e for k in ('steps', 'alone') for e in plan.get(k) or []}; out['ups'] = {}
for rk, row in enumerate(plan.get('rows') or [], 1):
    if row.get('cost') in ('Keep', 'Done'): continue
    e = ent.get(row.get('key')); u = None
    if (row.get('live') or {}).get('situ'):
        s = next((s for s in out['situ'] if s['id'] == row['live']['situ']), None)
        if s: u = {'situ': s['id'], 'r': s['r']}
    elif e and any(e.get(k) for k in ('jewel', 'skill', 'skill_off', 'other_gem', 'sub', 'lines')): pass   # the page keeps the figure it was measured with
    elif e and e.get('gem_swap') and not e.get('alloc'):
        o, n = e['gem_swap']; v = (out['gems']['r'].get(n) or [None] * 9)[gems.index(o) - 1] if o in gems else None
        if v is not None: u = {'gem': [gems.index(o) - 1, n], 'r': [v, 0, 0]}
    elif e and e.get('slot'):
        r = rel(run(['--equip-slot', e['slot'], '--item-text', e['item']] if e.get('item') else ['--edit-slot', e['slot']] + sum((edit(a, b) for a, b in e.get('replace') or []), []))); u = r and {'slot': e['slot'], 'r': r}
    elif e and e.get('alloc') and not e.get('other_set'):   # passives of a weapon set the main skill does not use change nothing here
        more = beyond(e['alloc'], e.get('dealloc'))
        r = rel(run(sum((['--dealloc-node', str(n)] for n in e.get('dealloc') or []), []) + sum((['--alloc-node', str(n)] for n in e['alloc']), []) + (['--edit-slot', spot] + sum((['--add-mod', l] for l in more), []) if more and spot else [])
                    + (['--gem-edit', json.dumps({'skill_group': int(A.group), 'gem': e['gem_swap'][0], 'op': 'replace_support', 'support': e['gem_swap'][1]})] if e.get('gem_swap') else []))); u = r and dict({'add': e['alloc'], 'drop': e.get('dealloc') or [], 'r': r}, **({'gem': [gems.index(e['gem_swap'][0]) - 1, e['gem_swap'][1]]} if e.get('gem_swap') and e['gem_swap'][0] in gems else {}))
    if u: out['ups'][str(rk)] = u
lap('ups')

# ---- buffs
out['buffs'] = {}
if not A.no_buffs:
    spc = re.compile(r'%s' % '|'.join(re.escape(b) for b in ('',)))
    sp = subprocess.run([P, 'pob', 'spirit', '--slot', SL, '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
    try: sb = {b['label']: b['total_reserved'] for b in json.loads(sp.stdout).get('spirit_breakdown', [])}
    except Exception: sb = {}
    for i, g in enumerate(G, 1):
        n = re.search(r'nameSpec="([^"]*)"', g); n = html.unescape(n.group(1)) if n else ''
        off = 'enabled="false"' in g.split('>')[0]
        if not n or (n not in sb and not off): continue
        r = run(['--gem-edit', json.dumps({'skill_group': i, 'gem': n, 'op': 'set', 'enabled': off})])
        if r: out['buffs'][n] = {'on': not off, 'r': rel(r), 'spirit': sb.get(n) or abs((r.get('spirit_reserved') or 0) - B['spirit_reserved'])}
lap('buffs')

# ---- passives
if not A.no_nodes and spot:
    T = json.load(open(A.tree, encoding='utf-8')); T = T.get('nodes', T)
    ids = lambda s: {int(i) for i in s.split(',') if i}
    have = ids(re.search(r'<Spec [^>]*? nodes="([^"]*)"', x).group(1)); ws = set()
    for s in re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', x): ws |= ids(s)
    nd = {int(k): v for k, v in T.items() if isinstance(v, dict) and str(k).isdigit() and not v.get('ascendancyName')}; adj = {}
    for k, v in nd.items():
        for c in v.get('connections', []):
            if c['id'] in nd: adj.setdefault(k, set()).add(c['id']); adj.setdefault(c['id'], set()).add(k)
    core = {n for n in have - ws if n in nd}
    dist = {n: 0 for n in core if adj.get(n)}; q = list(dist)
    for n in q:
        if dist[n] >= A.reach: continue
        for m in adj.get(n, ()):
            if m not in dist and 'classesStart' not in nd[m] and TP.open(m, have): dist[m] = dist[n] + 1; q.append(m)
    seen = {}; out['add'] = {}; out['reach'] = A.reach
    for n in TP.lock:   # locked passives and what opens them are measured too, wherever a short enough way leads there
        u = None if n in have or nd.get(n) is None else TP.unlock(core, n)
        for i in (u['keep'] if u and len(u['keep']) <= 12 else []): dist.setdefault(i, A.reach)
    for n in sorted(dist, key=dist.get):
        if not dist[n] or n in ws: continue
        st = lines_for(nd[n].get('stats'), TEXT)
        if not st: continue
        k = '\n'.join(sorted(st))
        if k not in seen: seen[k] = rel(addm(spot, st))
        if seen[k] and any(seen[k]): out['add'][n] = seen[k]
    lap('passives to take')
    out['drop'] = {}
    for n in sorted(core):
        if not adj.get(n) or 'classesStart' in nd[n]: continue
        r = rel(run(['--dealloc-node', str(n)]))
        if r: out['drop'][n] = r
    lap('passives to drop'); out['unique'] = len(seen)
out['took'] = took
json.dump(out, open(A.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({'seconds': round(time.time() - T0), 'took': took, 'stats': len(out['stats']), 'gems': len(out['gems']['r']), 'ups': len(out['ups']), 'buffs': len(out['buffs']), 'situ': len(out['situ']), 'add': len(out.get('add', {})), 'drop': len(out.get('drop', {})), 'bytes': os.path.getsize(A.out)}))
