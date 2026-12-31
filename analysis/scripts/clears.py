#!/usr/bin/env python3
"""clears.py: what clears a map besides one use of the main skill, for the mapping score (mapping.py). rotation.py asks it while it has
Path of Building open, and puts the answer in rotation.json as `clears`; assemble.py hands it to mapping.py.

{others[{group, skill, share, pack, per_s, hit}], kills[{name, how, extra, needs?}], minions{skill, count, radius, proj, chain}?}
  others   other damage skills with two or more supports, at most three: how much of the main skill's damage each does (share), and what one
           use reaches. A skill with a cooldown over a second is left out: nobody clears with it.
  kills    explosions and Heralds. extra: how many more enemies each kill takes with it, an estimate: chance x share of a monster's life it
           deals (all of it at most) x NEAR enemies standing around. needs: what the build lacks for it, and then it is not counted.
  minions  a build whose main skill is a minion: Path of Building gives the player's figures only, so these come from the minion's own data."""
import glob, html, json, os, re

NEAR = 6      # enemies close enough to one that dies for an explosion to reach them: our own estimate, a normal pack is 6 to 15
WORD = {'a tenth': .1, 'a quarter': .25, 'half': .5, 'all': 1}

def worn(x):
    """[(item name, line)] of everything equipped, jewels in the tree included"""
    items = {i: html.unescape(t) for i, t in re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else '1'), x, re.S)
    ids = re.findall(r'<Slot [^>]*itemId="(\d+)"', s[1] if s else x) + re.findall(r'<Socket [^>]*itemId="(\d+)"', x); out = []
    for i in dict.fromkeys(ids):
        L = [re.sub(r'\{[^}]*\}', '', l).strip() for l in re.sub(r'<ModRange[^>]*/>', '', items.get(i, '')).split('\n')]; L = [l for l in L if l]
        body = [l for l in L if not l.startswith('Rarity')]
        out += [(body[0], l) for l in body[1:]]
    return out

def taken(x, tree):
    """[(passive name, line)] of the passives taken"""
    try: n = json.load(open(tree, encoding='utf-8'))['nodes']
    except Exception: return []
    m = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x); out = []
    for i in (m[1] if m else '').split(','):
        for s in (n.get(i) or {}).get('stats') or []: out.append((n[i].get('name') or '', re.sub(r'\s*\n\s*', ' ', str(s))))
    return out

NEEDS = ((r'^cursed ', 'curse', 'a curse'), (r'^burning ', 'ignite', 'Ignite'), (r'^shocked ', 'shock', 'Shock'), (r'^bleeding ', 'bleed', 'Bleeding'), (r'blood ground', 'blood ground', 'Blood Ground'),
         (r'fungal ground', 'fungal ground', 'Fungal Ground'), (r'empowered attacks', 'warcry', 'a warcry'), (r'melee totems', 'totem', 'a melee totem'), (r'^abyssal wasting', 'abyssal wasting', 'Abyssal Wasting'), (r'critical kill', 'crit', 'Critical Hits'))
def explosions(lines, has, crit=0):
    """lines: [(source, line)]. has: what the build does, of the second words above"""
    out = []
    for name, l in lines:
        t = l.lower()
        if 'explode' not in t or not re.search(r'enem|targets', t) or re.search(r'^minions explode|warcries explode corpses|zombie', t): continue
        c = re.search(r'(\d+(?:\.\d+)?)% chance', t); a = re.search(r'dealing (a tenth|a quarter|half|(\d+(?:\.\d+)?)%)|for (\d+(?:\.\d+)?)% of their', t)
        if not a or re.search(r'per impale', t): continue
        ch = float(c[1]) / 100 if c else 1; am = float(a[2] or a[3]) / 100 if a[2] or a[3] else WORD[a[1]]
        need = next(((k, w) for rx, k, w in NEEDS if re.search(rx, t)), None)
        if need and need[0] == 'crit': ch *= min(1, (crit or 0) / 100)
        o = {'name': name, 'extra': round(ch * min(1, am) * NEAR, 2), 'how': '%s chance to explode for %d%% of the life of what you killed' % ('%d%%' % round(ch * 100) if ch >= .01 else 'under 1%', round(am * 100))}
        if need and need[0] not in has and need[0] != 'crit': o['needs'] = need[1]
        out.append(o)
    best = {}
    for o in out:   # the same line on two items is one chance each; a passive read twice is one
        k = (o['name'], o['how']); best.setdefault(k, o)
    return list(best.values())

HERALD = {'Herald of Ice': ('freeze', 'Frozen enemies'), 'Herald of Thunder': ('shock', 'Shock'), 'Herald of Blood': ('bleed', 'Bleeding')}
def herald(name, hit, life, has, attack):
    """a Herald that explodes on a kill. hit: Path of Building's average damage of it. None for one whose damage it does not give"""
    if name not in HERALD or not hit: return None
    k, w = HERALD[name]; o = {'name': name, 'extra': round(min(1, hit / life) * NEAR, 2), 'how': 'its blast deals %d%% of a normal monster\u2019s life to what stands around a kill' % round(min(1, hit / life) * 100)}
    if not attack: o['needs'] = 'an attack as the main skill'
    elif k not in has: o['needs'] = w
    return o

def blast(x, name):
    """the build with a Herald's explosion picked as the part to work out, not its buff"""
    e = name.replace(' of ', 'Of ').replace(' ', '') + 'Player'; pick = '<StatSetIndex grantedEffect="%s" index="2"/><StatSetCalcsIndex grantedEffect="%s" index="2"/>' % (e, e)
    return re.sub(r'<Gem ([^>]*nameSpec="%s"[^>]*?)(?:/>|>.*?</Gem>)' % name, lambda m: '<Gem %s>%s</Gem>' % (m[1], pick), x, flags=re.S)
def minions(gem, x, group, src):
    """what one attack of a minion covers, and how many of them there are"""
    try:
        for f in glob.glob(os.path.join(src, 'Data', 'Skills', '*.lua')):
            t = open(f, encoding='utf-8', errors='replace').read(); m = re.search(r'name = "%s(?: Minion)?",\n(?:(?!\n\}).)*?minionList = \{\s*"(\w+)"' % re.escape(gem), t, re.S)
            if m: break
        else: return None
        M = open(os.path.join(src, 'Data', 'Minions.lua'), encoding='utf-8', errors='replace').read(); b = M[M.index('minions["%s"]' % m[1]):]; b = b[:b.index('\n}\n')]
        L = re.findall(r'"(\w+)"', re.search(r'skillList = \{(.*?)\}', b, re.S)[1])
        g = re.search(r'<Gem [^>]*nameSpec="%s"[^>]*>' % re.escape(html.escape(gem, quote=True).replace('&#x27;', '&apos;')), group); at = dict(re.findall(r'(\w+)="([^"]*)"', g[0])) if g else {}
        s = L[min(len(L), max(1, int(at.get('skillMinionSkill') or 1))) - 1]; D = open(os.path.join(src, 'Data', 'Skills', 'minion.lua'), encoding='utf-8', errors='replace').read()
        i = D.find('skills["%s"]' % s); d = D[i:D.find('\nskills["', i + 9)] if i >= 0 else ''; c = lambda k: next((float(v) for v in re.findall(r'\{ "%s", (-?[\d.]+) \}' % k, d)), 0)
        chain = 0
        st = re.search(r'\bstats = \{(.*?)\}', d, re.S); names = re.findall(r'"([^"]+)"', st[1]) if st else []
        if 'number_of_chains' in names:
            row = re.search(r'\[1\] = \{ ([^=}]*?), statInterpolation', d); v = [float(q) for q in row[1].split(',')] if row else []; k = names.index('number_of_chains'); chain = v[k] if k < len(v) else 0
        return {'skill': gem, 'count': max(1, int(float(at.get('count') or 1))), 'radius': round(c('active_skill_base_area_of_effect_radius') / 10, 1), 'proj': int(max(1, c('base_number_of_projectiles') + c('number_of_additional_projectiles'))), 'chain': int(chain)}
    except Exception: return None

def look(outs, g):
    """what one use of a skill group reaches, and what it does. outs(group, queries) gives Path of Building's outputs"""
    o = outs(g, ['AreaOfEffect', 'Count', 'ChainMax', 'AverageDamage', 'Speed', 'Cooldown']); f = lambda k: float(o.get(k) or 0)
    return {'pack': {'area': f('AreaOfEffectMod') if f('AreaOfEffectRadiusMetres') else 0, 'proj': f('ProjectileCount'), 'chain': f('ChainMax'), 'pierce': f('PierceCount'), 'fork': f('ForkCountMax'), 'radius': round(f('AreaOfEffectRadiusMetres'), 2)},
            'per_s': round(f('Speed'), 2), 'hit': round(f('AverageDamage')), 'cooldown': f('Cooldown')}

def build(x, main, G, GR, cond, outs=None, ranked=None, tree=None, src='', life=24852):
    """G: rotation.gems(), GR: its groups with `act` and `sup`"""
    mg = next((g for g in GR if g['i'] == int(main)), None); out = {'others': [], 'kills': []}
    if not mg: return out
    ty = lambda g: set().union(*(G[n]['types'] for n in g['act'])) if g['act'] else set()
    mt = ty(mg); every = set().union(*(ty(g) for g in GR)); up = {c['var'] for c in cond or [] if c.get('state') in ('on', 'sometimes', 'auto', 'mapping') and not c.get('off_by_player')}
    has = {k for k, v in {'curse': 'AppliesCurse' in every, 'ignite': 'Fire' in mt or 'conditionEnemyIgnited' in up, 'shock': 'Lightning' in mt or 'conditionEnemyShocked' in up, 'freeze': 'Cold' in mt or 'conditionEnemyFrozen' in up,
                          'bleed': 'conditionEnemyBleeding' in up, 'warcry': 'Warcry' in every, 'totem': any('SummonsTotem' in ty(g) and ty(g) & {'Melee', 'Slam'} for g in GR)}.items() if v}
    crit = 0
    if outs:
        try: crit = float(outs(int(main), ['CritChance']).get('CritChance') or 0)
        except Exception: pass
    out['kills'] = explosions(worn(x) + (taken(x, tree) if tree else []), has, crit)
    for g in GR:
        for n in g['act']:
            if not n.startswith('Herald of ') or any(k['name'] == n for k in out['kills']): continue
            try: h = herald(n, float(outs(g['i'], ['AverageDamage'], blast(x, n)).get('AverageDamage') or 0), life, has, 'Attack' in mt) if outs and n in HERALD else None
            except Exception: h = None
            out['kills'].append(h or {'name': n, 'extra': 0, 'how': '', 'needs': ''})   # named, not counted: nothing says how much it does
    if mt & {'Minion', 'CreatesMinion'}:
        B = re.findall(r'<Skill [^>]*?(?<!/)>.*?</Skill>', x, re.S); m = minions(mg['act'][0], x, B[int(main) - 1] if int(main) <= len(B) else '', src)
        if m: out['minions'] = m
    R = {int(r['group']): r for r in ranked or [] if r.get('dps')}; md = (R.get(int(main)) or {}).get('dps')
    if outs and md:
        for i, r in sorted(R.items(), key=lambda a: -a[1]['dps']):
            g = next((q for q in GR if q['i'] == i), None)
            if i == int(main) or not g or (r.get('supports') or 0) < 2 or len(out['others']) >= 3 or ty(g) & {'Minion', 'CreatesMinion'}: continue
            try: o = look(outs, i)
            except Exception: continue
            if o.pop('cooldown') > 1: continue
            out['others'].append(dict(o, group=i, skill=r['skill'], share=round(r['dps'] / md, 3)))
    return out
