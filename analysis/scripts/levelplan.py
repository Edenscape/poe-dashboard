#!/usr/bin/env python3
"""levelplan.py --asc <ascendancy> --skill <main skill> [--weapon <type>] [--act N --code-file F] [--levels 15,30,...] [--index DIR] --poe2 <poe2> --tree <tree.json> --out <file.json>
A levelling plan for a new character: for each of the six acts the level it assumes, the skill to use, its supports, the Spirit skills, the passives in the order to take them, the
Ascendancy passives and what to look for on gear. Everything is measured in Path of Building on a character of that level in plain gear, against monsters of that level.

  the way there   ACTS: what every act gives (area levels, passive points, Spirit, trials, uncut gem levels), from two sources that agree. The level is the act boss's own area level
  the goal        what top players of the ascendancy take: every one of them this league (top_builds.json: notables, skills, supports); a build that is not in it goes by
                  the few whole trees there are (level_trees.json, poe2brain's build index)
  passives        grown from the class start: at every step the passive cluster with the most gain for each point, among those top players end up with, so little is refunded later
  the skill       the main one from the act its gem can be cut in; until then the closest skill with the same weapon that measures best
  supports        only those whose uncut gem drops by then, added one at a time by what they give
  checked       --top-file: builds of top players the player copied from poe.ninja just now, [{asc, cls, level, nodes, sup}] or, read by Claude in a browser, {n, c: {passive: percent}}. They stand in for every other tree
Going on from a real character (--act and --code-file; --have-file: {nodes, level} in its place): the act starts from the passives in that code and the plan is made again from there.
docs/levelling.md says how it works, what is our own choice and what is not known."""
import argparse, base64, collections, gzip, html, json, os, re, subprocess, sys, threading, time, traceback, urllib.request, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bench
from treepath import Tree, as_class
from levelslim import slim
PV = 4   # raise it when a change makes other plans of the same data: the ready ones are then made again (.github/workflows/level-plans.yml)
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()
ap = argparse.ArgumentParser(); A_ = ap.add_argument
for k in ('--asc', '--skill'): A_(k, required=True)
for k in ('--poe2', '--tree', '--work', '--out', '--state', '--list', '--top-file', '--have-file'): A_(k)
A_('--weapon'); A_('--act', type=int, default=1); A_('--code-file'); A_('--levels'); A_('--index', default=os.path.join(os.path.expanduser('~'), '.cache', 'poe2-levelplan')); A_('--pob'); A_('--top')
A = ap.parse_args()
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()); ST = {'state': 'running', 'stage': 'Getting ready', 'done': 0, 'total': 0, 'started_at': now(), 'pid': os.getpid(), 'asc': A.asc, 'skill': A.skill}; LOCK = threading.Lock()
def tick(**k):
    """--state: {state: running|ready|failed, stage, done, total, at, error, result} for the app, never half written"""
    with LOCK:
        ST.update(k, at=now())
        if A.state:
            t = A.state + '.tmp'; json.dump(ST, open(t, 'w', encoding='utf-8'), ensure_ascii=False)
            for _ in range(20):   # on Windows the app may be reading it just then
                try: os.replace(t, A.state); break
                except PermissionError: time.sleep(0.1)
def beat():
    while ST['state'] == 'running': time.sleep(5); ST['state'] == 'running' and tick()
def failed(kind, e, tb): traceback.print_exception(kind, e, tb); tick(state='failed', error=str(e)[:300] or kind.__name__)
sys.excepthook = failed; tick(); threading.Thread(target=beat, daemon=True).start()
def stop(why): tick(state='failed', error=why); sys.exit(why)
PATCH = ''   # the game patch the tools are from. The page tells by it when a plan is from before a newer one
def patch_of(pob, src=None):
    """what the pin file says of the Path of Building that is installed, here or on main (engine.py reads both). '' when neither names it: a copy that could not be moved"""
    kit = lambda: open(os.path.join(HERE, '..', 'references', 'engine.json'), encoding='utf-8').read()
    main = lambda: urllib.request.urlopen('https://raw.githubusercontent.com/Edenscape/poe-dashboard/main/analysis/references/engine.json', timeout=8).read().decode()
    for f in src or (kit, main):
        try: d = json.loads(f()); d = (d.get('reads') or {}).get('2') or d   # as engine.py
        except Exception: continue
        if pob and d.get('patch') and d['pob'].startswith(pob): return d['patch']
    return ''
if not A.poe2 or not A.tree:
    W = os.path.abspath(A.work or os.path.join(os.path.expanduser('~'), 'poe2-analysis')); tick(stage='Getting the tools ready'); subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'engine.py'), '--work', W], check=True, stdout=subprocess.DEVNULL)
    J = json.load(open(os.path.join(W, 'engine.json'), encoding='utf-8')); A.poe2, A.tree = J['poe2'], J['tree']; PATCH = patch_of(J.get('pob'))
POB = A.pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2')
rd = lambda *p: open(os.path.join(POB, 'src', 'Data', *p), encoding='utf-8', errors='replace').read()
say = lambda *x: print('%4ds' % (time.time() - T0), *x, flush=True)
# act: area level of its boss, weapon set passive points and other passive points, Spirit so far, Ascendancy points so far, sockets for supports (our own reading: a third from act 2, a fourth from act 5)
ACTS = [dict(n=1, boss='Count Geonor', lvl=15, pts=4, spirit=30, asc=0, sock=2), dict(n=2, boss='Jamanra', lvl=31, pts=8, spirit=30, asc=2, sock=3), dict(n=3, boss='Doryani', lvl=45, pts=12, spirit=60, asc=4, sock=3),
        dict(n=4, boss='Tavakai', lvl=53, pts=16, spirit=60, asc=4, sock=3), dict(n=5, boss='Lumerius', lvl=60, pts=20, spirit=100, asc=4, sock=4), dict(n=6, boss='The Beast', lvl=65, pts=24, spirit=100, asc=4, sock=4)]
GEM = [(1, 1), (4, 2), (7, 3), (11, 4), (15, 5), (19, 6), (23, 7), (27, 8), (32, 9), (37, 10), (42, 11), (47, 12), (53, 13), (59, 14), (62, 15)]   # area level: the uncut skill (and Spirit) gem it drops
SUP = [(1, 1), (16, 2), (33, 3), (45, 4), (55, 5)]   # area level: the uncut support gem
upto = lambda T, l: max(v for a, v in T if a <= l)
if A.levels:
    for a, l in zip(ACTS, A.levels.split(',')): a['lvl'] = int(l)
# ----- the game's gems and bases, as Path of Building has them
def gems():
    G = {}
    for gid, b in re.findall(r'\["(Metadata/Items/Gems?/[^"]+)"\] = \{(.*?)\n\t\}', rd('Gems.lua'), re.S):
        f = lambda k, d=None: (re.search(k + r' = "?([^",\n]+)', b) or [0, d])[1]
        if f('name') in G and (G[f('name')]['tier'] or not int(f('Tier') or 0)): continue   # a few names are on two gems: the one that can be cut, not the one a weapon gives
        G[f('name')] = dict(name=f('name'), type=f('gemType'), family=f('gemFamily') or f('name'), tier=int(f('Tier') or 0), eff=f('grantedEffectId'), req={k: int(f('req' + k, 0)) for k in ('Str', 'Dex', 'Int')},
                                     tags=set(re.findall(r'(\w+) = true', (re.search(r'tags = \{(.*?)\}', b, re.S) or [0, ''])[1])))
    E = {}
    for n in ('act_dex', 'act_int', 'act_str', 'other', 'sup_dex', 'sup_int', 'sup_str'):
        for eff, b in re.findall(r'^skills\["([^"]+)"\] = \{(.*?)^\}', rd('Skills', n + '.lua'), re.S | re.M):
            w = re.search(r'weaponTypes = \{(.*?)\}', b, re.S); s = re.search(r'spiritReservationFlat = (\d+)', b); d = re.search(r'description = "([^"]*)"', b)
            E[eff] = dict(weapons=set(re.findall(r'\["([^"]+)"\]', w[1])) if w else set(), spirit=int(s[1]) if s else 0, persistent='SkillType.Persistent' in b, text=d[1] if d else '', need=[int(x) for x in re.findall(r'levelRequirement = (\d+)', b)])
    for g in G.values(): g.update(E.get(g['eff'], dict(weapons=set(), spirit=0, persistent=False, text='', need=[])))
    return G
G = gems()
def bases():
    B = collections.defaultdict(list)
    for f in os.listdir(os.path.join(POB, 'src', 'Data', 'Bases')):
        for b in re.findall(r'^itemBases\["[^"]+"\] = \{(.*?)^\}', rd('Bases', f), re.S | re.M):
            f1 = lambda k: (re.search(r'\b' + k + r' = "?([^",}\n]+)', b) or [0, None])[1]; num = lambda k: float(f1(k) or 0)
            n = f1('name')
            if not n or re.match(r'Rune(forged|mastered) ', n) or 'not_for_sale' in b: continue
            B[f1('type')].append(dict(name=n, lvl=int(num('level')), dps=(num('PhysicalMin') + num('PhysicalMax')) / 2 * num('AttackRateBase'), ar=num('Armour'), ev=num('Evasion'), es=num('EnergyShield'), sub=f1('subType'), imp=f1('implicit')))
    return B
B = bases()
def pick(kind, lvl, key): L = [b for b in B[kind] if b['lvl'] <= lvl]; return max(L, key=lambda b: (key(b), b['lvl'])) if L else None
# ----- who, with what
T = Tree(A.tree); RAW = json.load(open(A.tree, encoding='utf-8')); cid = next(((c['name'], i, k + 1) for i, c in enumerate(RAW['classes']) for k, a in enumerate(c['ascendancies']) if a['name'] == A.asc), None)
if not cid: stop('no ascendancy called ' + A.asc)
CLASS, CID, AID = cid; as_class(T.n, CLASS); START = next(k for k, v in T.n.items() if CLASS in (v.get('classesStart') or [])); MAIN = G.get(A.skill)
if not MAIN or MAIN['type'] == 'Support': stop('no skill gem called ' + A.skill)
ATTR = max(('Str', 'Dex', 'Int'), key=lambda k: MAIN['req'][k]); SPELL = 'spell' in MAIN['tags'] and 'attack' not in MAIN['tags']
TWO = {'Bow', 'Crossbow', 'Quarterstaff', 'Staff', 'Two Hand Mace', 'Two Hand Axe', 'Two Hand Sword', 'Talisman'}
WTYPE = A.weapon or ('Wand' if SPELL else next((w for w in ('Bow', 'Crossbow', 'Spear', 'Quarterstaff', 'Two Hand Mace', 'One Hand Mace', 'Two Hand Sword', 'One Hand Sword', 'Two Hand Axe', 'One Hand Axe', 'Flail', 'Dagger', 'Claw', 'Talisman') if w in MAIN['weapons']), None))
if not WTYPE: stop('which weapon? --weapon, one of ' + ', '.join(sorted(MAIN['weapons'])))
if WTYPE not in B: stop('no weapon type %s in the data: %s' % (WTYPE, ', '.join(sorted(k for k in B if k))))
DEF = {'Str': 'ar', 'Dex': 'ev', 'Int': 'es'}[ATTR]
def item(i, name, base, lines): return '<Item id="%d">\nRarity: RARE\n%s\n%s\nItem Level: 80\nImplicits: 0\n%s\n</Item>' % (i, name, base, '\n'.join(lines))
ARM = {}   # level: the weapon base that does most with the skill of that act (arm)
def gear(l):
    """Plain rares of that level: life and one resistance a piece, a weapon with one good damage line. Our own choice: it only has to be the same for everything compared."""
    life, res, out = round(10 + 0.8 * l), round(6 + 0.35 * l), []; el = ('Fire', 'Cold', 'Lightning'); add = lambda slot, base, L: base and out.append((slot, base['name'], L))
    w = ARM.get(l) or pick(WTYPE, l, lambda b: b['lvl'] if SPELL else b['dps'])
    add('Weapon 1', w, ['%d%% increased Spell Damage' % round(20 + l * 0.8), '%d%% increased Cast Speed' % round(5 + l * 0.12)] if SPELL else ['%d%% increased Physical Damage' % round(30 + l * 1.1), 'Adds %d to %d Physical Damage' % (1 + l // 6, 2 + l // 3)])
    if WTYPE == 'Bow': add('Weapon 2', pick('Quiver', l, lambda b: b['lvl']), ['+%d to maximum Life' % life])
    elif WTYPE not in TWO: add('Weapon 2', pick('Focus' if SPELL else 'Shield', l, lambda b: b[DEF] if not SPELL else b['es']), ['+%d to maximum Life' % life, '+%d%% to %s Resistance' % (res, el[0])])
    for k, (slot, kind) in enumerate((('Helmet', 'Helmet'), ('Body Armour', 'Body Armour'), ('Gloves', 'Gloves'), ('Boots', 'Boots'))): add(slot, pick(kind, l, lambda b: b[DEF] - 0.5 * sum(b[x] for x in ('ar', 'ev', 'es') if x != DEF)), ['+%d to maximum Life' % life, '+%d%% to %s Resistance' % (res, el[k % 3])])
    add('Amulet', dict(name='Amber Amulet' if ATTR == 'Str' else 'Jade Amulet' if ATTR == 'Dex' else 'Lapis Amulet'), ['+%d to %s' % (round(8 + l * 0.3), {'Str': 'Strength', 'Dex': 'Dexterity', 'Int': 'Intelligence'}[ATTR]), '+%d to maximum Mana' % life])
    add('Ring 1', dict(name='Ruby Ring'), ['+%d to maximum Life' % (life // 2), '+%d%% to Cold Resistance' % res]); add('Ring 2', dict(name='Sapphire Ring'), ['+%d to maximum Mana' % life, '+%d%% to Lightning Resistance' % res]); add('Belt', pick('Belt', l, lambda b: b['lvl']), ['+%d to maximum Life' % life, '+%d%% to Fire Resistance' % res])
    return out
esc = lambda t: html.escape(t, quote=True).replace('&#x27;', '&apos;')
def gem(n, l): return '<Gem nameSpec="%s" level="%d" quality="0" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1"/>' % (esc(n), l)
def build(l, nodes, skill, sup=(), buffs=(), glv=None, spirit=0):
    """the character as a Path of Building file"""
    glv = glv or upto(GEM, l); I = gear(l); attr = ','.join(str(n) for n in nodes if T.n[n].get('isAttribute')); asc = any(T.n[n].get('ascendancyName') for n in nodes)
    grp = ''.join('<Skill enabled="true" mainActiveSkill="1">%s</Skill>' % x for x in [gem(skill, glv) + ''.join(gem(s, 1) for s in sup)] + [gem(b, glv) for b in buffs])
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<PathOfBuilding2>\n<Build level="%d" targetVersion="0_1" className="%s" ascendClassName="%s" mainSocketGroup="1" viewMode="IMPORT"></Build>\n<Skills activeSkillSet="1" defaultGemLevel="normalMaximum" defaultGemQuality="0" showSupportGemTypes="ALL"><SkillSet id="1">%s</SkillSet></Skills>\n'
            '<Tree activeSpec="1"><Spec title="Default" treeVersion="%s" ascendClassId="%d" classId="%d" nodes="%s" masteryEffects=""><Overrides><AttributeOverride strNodes="%s" dexNodes="%s" intNodes="%s"/></Overrides></Spec></Tree>\n<Items activeItemSet="1" useSecondWeaponSet="false">%s<ItemSet id="1" title="Default">%s</ItemSet></Items>\n'
            '<Config activeConfigSet="1"><ConfigSet id="1" title="Default"><Input name="enemyLevel" number="%d"/></ConfigSet></Config>\n</PathOfBuilding2>') % (
            l, CLASS, A.asc if asc else 'None', grp, os.path.basename(os.path.dirname(A.tree)), AID if asc else 0, CID, ','.join(map(str, sorted(nodes))), *(attr if k == ATTR else '' for k in ('Str', 'Dex', 'Int')),
            ''.join(item(i + 1, 'Plan %s' % s.replace(' ', ''), b, L + (['+%d to Spirit' % spirit] if spirit and s == 'Amulet' else [])) for i, (s, b, L) in enumerate(I)), ''.join('<Slot name="%s" itemId="%d"/>' % (s, i + 1) for i, (s, _, _) in enumerate(I)), l)
SEEN = {}; POOL = None
def measure(X):
    """[(dps, ehp)] for a list of builds. The same build is not asked for twice"""
    todo = [x for x in dict.fromkeys(X) if x not in SEEN]
    if todo:
        global POOL
        POOL = POOL or bench.Pool(A.poe2, bench.many())
        for i, r, _ in POOL.run([{'x': x, 'kind': 'load'} for x in todo], 1): SEEN[todo[i]] = (float((r or {}).get('dps') or 0), float((r or {}).get('ehp') or 0))
    return [SEEN[x] for x in X]

if A.list:   # the skills the page offers, with the weapons each works with (local/tools/level_plans.py), and nothing else. One Path of Building shows no damage for has nothing to compare: left out
    L = {}
    for n, g in sorted(G.items()):
        cast = 'spell' in g['tags'] and 'attack' not in g['tags']; w = ['Wand', 'Staff', 'Sceptre'] if cast else sorted(g['weapons'] & set(k for k in B if k) - {'Buckler', 'Targe'})
        if g['tier'] and g['type'] in ('Attack', 'Spell') and w and not g['spirit'] and not g['tags'] & {'minion', 'curse', 'mark', 'warcry', 'buff', 'banner', 'aura'} and 'DNT' not in n: L[n] = w
    Q = []
    for n, w in L.items(): SPELL, WTYPE = w[0] == 'Wand', w[-1] if w[-1].startswith('Two') else w[0]; Q.append(build(65, {START}, n))
    none = [n for n, r in zip(list(L), measure(Q)) if r[0] < 0.5]; say(len(L), 'skills, no damage shown for', ', '.join(none)); json.dump({n: w for n, w in L.items() if n not in none}, open(A.list, 'w', encoding='utf-8'), ensure_ascii=False); tick(state='ready'); os._exit(0)
if measure([build(65, {START}, A.skill)])[0][0] < 0.5: stop('Path of Building shows no damage for %s, so there is nothing to compare' % A.skill)

def arm(l, have, skill, sup, buffs, spirit):
    """the weapon base: the four with the most damage a second of their own, each measured with the skill. A slow one can be better for a slam, and a crossbow with few bolts worse for a fast shot"""
    if SPELL: return
    C = sorted((b for b in B[WTYPE] if b['lvl'] <= l), key=lambda b: (-b['dps'], -b['lvl']))[:4]; Q = []
    for b in C: ARM[l] = b; Q.append(build(l, have, skill, sup, buffs, spirit=spirit))
    R = measure(Q); ARM[l] = C[max(range(len(C)), key=lambda i: R[i][0])] if C else None
# ----- what top players of it end up with
REL = 'https://github.com/lifan-builds/poe2brain/releases/download/build-index/'
def index():
    """every build of the ascendancy, of its class, and with its skill, in poe2brain's published index: [(ascendancy, main skill, passives, supports of the main skill)]"""
    os.makedirs(A.index, exist_ok=True); out = []
    def get(n):
        f = os.path.join(A.index, n)
        if not os.path.exists(f) or time.time() - os.path.getmtime(f) > 3 * 86400:
            d = urllib.request.urlopen(urllib.request.Request(REL + n, headers={'User-Agent': 'poe2-dashboard'}), timeout=90).read(); open(f, 'wb').write(d)
        return open(f, 'rb').read()
    try: L = [s for s in json.loads(get('manifest.json'))['slices'] if s['mode'] == 'sc_trade']
    except Exception as e: say('no build index:', repr(e)[:120]); return out
    for s in L:
        for b in json.loads(gzip.decompress(get(s['asset'])))['builds']:
            c = (b.get('pob_code') or '').strip().replace('-', '+').replace('_', '/')
            if not c or b['class_name'] != CLASS and b['ascendancy_name'] != A.asc and b['main_skill'] != A.skill: continue
            x = zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace'); sp = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); S = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S)
            if not S: continue
            ids = {int(n) for n in re.search(r'nodes="([^"]*)"', S[int(sp[1]) - 1 if sp else 0])[1].split(',') if n.isdigit()}
            grp = next((g for g in re.findall(r'<Skill [^>]*>.*?</Skill>', x, re.S) if 'nameSpec="%s"' % esc(b['main_skill']) in g), ''); out.append(dict(asc=b['ascendancy_name'], cls=b['class_name'], skill=b['main_skill'], nodes={n for n in ids if n in T.n}, sup=[html.unescape(n) for n in re.findall(r'nameSpec="([^"]+)"', grp)], league=s['league']))
    return out
big = lambda n: T.n[n].get('isNotable') or T.n[n].get('isKeystone')
def names(w, top):
    """keystones and Ascendancy passives come by name, from this league. Its keystones are read off hundreds of players, so they stand in for those of a few old trees, which other builds of the ascendancy are among"""
    if top.get('keystones'):
        for i, v in T.n.items():
            if v.get('isKeystone'): w.pop(i, None)
    for k, own_ in (('keystones', None), ('ascendancy', A.asc)):
        for i, v in T.n.items():
            if (v.get('isKeystone') if own_ is None else v.get('ascendancyName') == own_ and v.get('isNotable')) and v['name'] in (top.get(k) or {}): w[i] = max(w.get(i, 0), top[k][v['name']] / 100)
def supshare(L):
    n = collections.Counter(G[s]['family'] for b in L for s in set(b['sup']) if s in G and G[s]['type'] == 'Support'); return {k: v / len(L) for k, v in n.items()} if len(L) >= 3 else {}
def lanes(big, path, start):
    """the small passives on the way: nobody counted them, so each gets the share of the notable it first leads to, going from the most taken notable down. {passive: share}"""
    have, w = {start}, dict(big)
    for n, a in sorted(big.items(), key=lambda t: (-t[1], t[0])):
        if a < 0.2: break
        for i in path(have, n) or []: w.setdefault(i, a); have.add(i)
    return w
def every(main, trees, is_big, path, start):
    """the share of ALL top players of this very build with each notable in their main tree (`main` in top_builds.json, this league), 0 to 1. It does not see a weapon set, so where whole trees of this league were read the
    higher of the two counts, and the small passives are theirs"""
    if not trees: return lanes({int(k): p / 100 for k, p in main.items()}, path, start)
    w = {int(k): p / 100 for k, p in trees.items()}
    for k, p in main.items(): w[int(k)] = max(p / 100, w.get(int(k), 0))
    return w if any(not is_big(k) for k in w) else lanes(w, path, start)
def goal():
    """how many of the top players take each passive (0 to 1), whose they are, and the skills and supports they use"""
    I = [] if A.top_file else index(); same = [b for b in I if b['asc'] == A.asc and b['skill'] == A.skill]; asc = [b for b in I if b['asc'] == A.asc]; kin = [b for b in I if b['skill'] == A.skill]; near = [b for b in kin if b['cls'] == CLASS]; L, who = (same, '%s with %s' % (A.asc, A.skill)) if len(same) >= 4 else (asc, A.asc) if len(asc) >= 4 else ([], '')
    w = collections.Counter()
    for b in L:
        for n in b['nodes']: w[n] += 1 / len(L)
    # those who play the skill itself count again: with few of them, the ascendancy's other builds would drown them out
    if L is asc and len(near) >= 2:
        for b in near:
            for n in b['nodes']: w[n] = min(1, w[n] + 0.5 / len(near))
    top = {}; TR = {}
    try:
        J = json.load(open(A.top or next(p for p in (os.path.join(HERE, '..', 'top_builds.json'), os.path.join(HERE, '..', '..', 'local', 'data', 'top_builds.json')) if os.path.exists(p)), encoding='utf-8')); top = J['builds'].get('%s|%s' % (A.asc, A.skill)) or J['builds'].get(A.asc + '|*') or {}; top['league'] = J.get('league')
        for k, v in J['builds'].items():   # the notables of another build of the ascendancy, where nobody read whole trees
            if k.split('|')[0] == A.asc and v.get('notables') and (v.get('notables_league') or J.get('league')) == J.get('league'): TR.setdefault(k, dict(n=v.get('notables_n') or 0, league=J.get('league'), c={i: p for i, p in v['notables'].items() if p >= 35}, big=True))
    except Exception: pass
    if A.top_file: TR = {}
    else:
        try: TR.update({k: v for k, v in json.load(open(os.path.join(HERE, '..', 'references', 'level_trees.json'), encoding='utf-8'))['builds'].items() if k.split('|')[0] == A.asc and v['league'] == top.get('league')})
        except Exception: pass
    if top.get('main') and not A.top_file:   # every top player of this league says more than any few whole trees
        v = TR.get(A.asc + '|' + A.skill) or {}; w.clear(); w.update(every({k: p for k, p in top['main'].items() if int(k) in T.n}, {k: p for k, p in (v.get('c') or {}).items() if int(k) in T.n}, big, T.path, START))
        names(w, top); return w, dict(who='%s with %s' % (A.asc, A.skill), n=top.get('main_n') or 0, league=top.get('league'), **({} if v.get('c') else {'main': True})), supshare(same or kin), top   # main: the shares are of main trees alone, and the page says so
    mine = TR.get(A.asc + '|' + A.skill); mates = [v for v in TR.values() if not v.get('big')] or list(TR.values())
    if mine and mine.get('big'): mine = None   # its own notables: below, as before
    if mine or mates and not (top.get('notables') or same is L and L) and (not L or all(b['league'] != top.get('league') for b in L)):   # whole trees of this league, read in a browser: of this build, else of others of the ascendancy, which say more than last league's
        w.clear(); L2 = [mine] if mine else mates
        for v in L2:
            for k, p in v['c'].items():
                if int(k) in T.n: w[int(k)] += p / 100 / len(L2)
        names(w, top); return w, dict(who='%s with %s' % (A.asc, A.skill) if mine else A.asc, n=sum(v['n'] for v in L2), league=top.get('league')), supshare(same or kin), top
    if A.top_file:   # looked up for this plan
        q = json.load(open(A.top_file, encoding='utf-8')); w.clear(); G_ = []; told = dict(who='%s with %s' % (A.asc, A.skill), league=top.get('league') or '', checked=time.strftime('%Y-%m-%d'))
        if isinstance(q, dict): w.update({int(k): float(v) / 100 for k, v in (q.get('c') or {}).items() if int(k) in T.n}); n = int(q.get('n') or 0)
        else:
            G_ = [b for b in q if b.get('asc') == A.asc]; n = len(G_)
            for b in G_:
                for k in {int(k) for k in b['nodes']} & set(T.n): w[k] += 1 / n
        if n < 3 or not w: stop('%d builds of %s were given: three are needed to say what top players take' % (n, A.asc))
        names(w, top); return w, dict(told, n=n), supshare(G_), top
    if top.get('notables') and (not L or L is not same):   # this league's own trees of this very build say more than last league's of the ascendancy
        w.clear(); L = []
        w.update({int(n): v / 100 for n, v in top['notables'].items() if v >= 35 and n.isdigit() and int(n) in T.n}); who = '%s with %s' % (A.asc, A.skill); names(w, top); return w, dict(who=who, n=top.get('notables_n') or 0, league=top.get('league')), supshare(same or kin), top
    names(w, top); return w, dict(who=who, n=len(L), league=', '.join(sorted({b['league'] for b in L}))), supshare(same or kin), top
WANT, WHO, SUPS, TOP = goal(); SUPS.update({G[n]['family']: v / 100 for n, v in (TOP.get('supports') or {}).items() if n in G}); say('goal:', WHO, len(WANT), 'passives,', len(SUPS), 'supports,', len(TOP.get('skills') or {}), 'skills')
main_tree = lambda n: not T.n[n].get('ascendancyName')
stat = lambda n: ' / '.join(re.sub(r'\[(?:[^\]|]*\|)?([^\]]*)\]', r'\1', s) for s in T.n[n].get('stats') or [])
pct = lambda a, b: 100 * (a / b - 1) if b else 0
WE, WES = 1.0, {1: 0.5, 2: 0.5, 3: 0.75, 4: 0.75}   # what 1% of EHP counts for against 1% of damage: even, as knobs.py has it for a balanced player, but less in the early acts, where killing fast is most of staying alive. Our own choice
def grow(have, points, l, skill, sup, buffs, spirit):
    """spend points from the passives taken: at every step the cluster with the most gain for a point, among what top players end up with. [{name, ids, dps, ehp, top}]"""
    steps = []; mk = lambda nodes: build(l, nodes, skill, sup, buffs, spirit=spirit)
    while points > 0:
        C = []
        near = [n for n in T.n if big(n) and main_tree(n) and n not in have and not T.n[n].get('isJewelSocket')]
        for n in near:
            a = WANT.get(n, 0)
            if a < 0.2 and T.n[n].get('isKeystone') or a < 0.5 and re.search(r'\bdeals? no\b', stat(n), re.I): continue   # a keystone turns a build round, and one that stops a kind of damage can stop the skill's own: only with most top players behind it
            P = T.path(have, n)
            if P and len(P) <= min(points, 9 if a >= 0.2 else 5): C.append((n, P, a))
        C.sort(key=lambda c: -(0.3 + c[2] + sum(WANT.get(i, 0) for i in c[1]) / len(c[1])) / len(c[1])); C = [c for c in C if c[2] >= 0.2][:16] + [c for c in C if c[2] < 0.2][:5 if WANT else 20]   # theirs, and what is close by
        if not C: break
        R = measure([mk(have)] + [mk(have | set(P)) for _, P, _ in C]); d0, e0 = R[0]; best = None
        for (n, P, a), (d, e) in zip(C, R[1:]):
            g, h = pct(d, d0), pct(e, e0); idle = -1 <= g + h < 0.5   # it shows nothing at this level: often a payoff for gear or a charge that comes later. It waits, and a keystone more so
            if g + h < -1: continue   # it costs more than it gives: not yet
            if idle and a < 0.2: continue   # nobody takes it and nothing shows: there is no reason for it. The small ones next to the path are better (30 Dec 2026: Bulwark, Ancestral Bond and a notable that stops damage over time were in plans)
            v = (0.3 if idle and T.n[n].get('isKeystone') else 0.5 if idle else 1) * (max(0, g) + WE * max(0, h) + 0.5) / len(P) * (0.4 + a if WANT else 1) - (3 if min(g, h) < -3 else 0)
            if v > 0 and (best is None or v > best[0]): best = (v, n, P, a, g, h)   # one that costs more than it gives is no way to spend the last points
        if best is None: break
        _, n, P, a, g, h = best; have |= set(P); points -= len(P); steps.append(dict(name=T.n[n]['name'], idle=bool(g + h < 0.5), id=n, ids=P, pts=len(P), dps=round(g, 1), ehp=round(h, 1), top=round(100 * a), text=stat(n)))
    return have, steps, points
def small(have, points, l, skill, sup, buffs, spirit):
    """the last points no cluster fits in: a step towards the next one, one at a time"""
    out = []
    while points > 0:
        C = [n for h in have if main_tree(h) for n in T.adj[h] if n not in have and main_tree(n) and 'classesStart' not in T.n[n] and T.open(n, have) and not big(n) and not T.n[n].get('isJewelSocket')]; C = sorted(set(C), key=lambda n: -WANT.get(n, 0))[:8]
        if not C: break
        R = measure([build(l, have, skill, sup, buffs, spirit=spirit)] + [build(l, have | {n}, skill, sup, buffs, spirit=spirit) for n in C]); k = max(range(len(C)), key=lambda i: (pct(R[i + 1][0], R[0][0]) + WE * pct(R[i + 1][1], R[0][1])) + 3 * WANT.get(C[i], 0)); have |= {C[k]}; points -= 1; out.append(C[k])
    return have, out
KIN = {'attack', 'spell', 'melee', 'projectile', 'area', 'fire', 'cold', 'lightning', 'chaos', 'physical', 'minion', 'totem', 'warcry', 'channelling', 'duration', 'slam', 'strike', 'bow', 'spear', 'crossbow', 'trigger', 'curse', 'mark', 'grenade', 'nova', 'chaining', 'sustained', 'detonator', 'barrageable'}
def supports(l, have, skill, buffs, spirit, n):
    """the supports to use, one at a time by gain. What top players use counts when Path of Building shows nothing: zero there does not prove it does nothing"""
    t = upto(SUP, l); tags = G[skill]['tags']; fam = {}; L = [g for g in G.values() if g['type'] == 'Support' and 0 < g['tier'] <= t and not (g['tags'] & KIN) - tags]
    for g in L:
        if g['family'] not in fam or g['tier'] > fam[g['family']]['tier']: fam[g['family']] = g
    L = list(fam.values()); picked = []; mk = lambda s: build(l, have, skill, s, buffs, spirit=spirit); first = True
    while len(picked) < n:
        R = measure([mk([p['name'] for p in picked])] + [mk([p['name'] for p in picked] + [g['name']]) for g in L]); d0 = R[0][0]; S = sorted(((pct(r[0], d0), g) for r, g in zip(R[1:], L)), key=lambda x: -x[0])
        if first: L = [g for v, g in S[:14] if v > 0] + [g for g in L if SUPS.get(g['family'], 0) >= 0.3 and g not in [x for _, x in S[:14]]]; first = False
        S = [(v + (15 * SUPS.get(g['family'], 0) if v > -8 else 0), v, g) for v, g in S if g in L and g['name'] not in [p['name'] for p in picked]]; S.sort(key=lambda x: -x[0])
        if not S or S[0][0] < 2: break
        _, v, g = S[0]; picked.append(dict(name=g['name'], text=g['text'], gain=round(v, 1), top=round(100 * SUPS.get(g['family'], 0)), cut=g['tier'])); L = [x for x in L if x['family'] != g['family']]
        if not L: break
    return picked
NOT = set()
try: NOT = {n for v in (lambda d: d.values() if isinstance(d, dict) else [d])(json.load(open(os.path.join(HERE, '..', 'references', 'not_main_skills.json'), encoding='utf-8'))) if isinstance(v, (list, dict)) for n in v}   # travel skills and the like: never a build's main one
except Exception: pass
def usable(g, l): return 0 < g['tier'] <= upto(GEM, l) and g['type'] in ('Attack', 'Spell', 'Minion') and not g['persistent'] and (not g['weapons'] or WTYPE in g['weapons'])
# what levelling guides for 1.0 play before the build's own skill, read 30 Dec 2026 (docs/levelling.md). Path of Building cannot see how a skill clears, and they can
GUIDES = {'Warrior': ['Boneshatter', 'Rolling Slam'], 'Ranger': ['Lightning Arrow', 'Poisonburst Arrow'], 'Huntress': ['Lightning Spear'], 'Witch': ['Essence Drain', 'Contagion'], 'Sorceress': ['Ember Fusillade', 'Arc'], 'Mercenary': ['Fragmentation Rounds', 'Permafrost Bolts'], 'Druid': ['Entangle'], 'Duelist': ['Perforate', 'Cyclone']}.get(CLASS, [])
def stand_in(l, have, spirit):
    """the skill until the main one can be cut: the closest in kind, by what it deals. Path of Building knows nothing of how it plays, so the runners-up are named too"""
    m = G[A.skill]['tags'] & KIN; L = []
    for g in G.values():
        if g['name'] == A.skill or g['name'] in NOT or g['tags'] & {'travel', 'movement'} or not usable(g, l) or g['req'][ATTR] < 50 or bool(g['weapons']) != bool(MAIN['weapons']) and not SPELL or ('spell' in g['tags']) != ('spell' in MAIN['tags']) or 'totem' in g['tags'] or g['type'] != MAIN['type']: continue
        L.append((len(m & g['tags']) / max(1, len(m | (g['tags'] & KIN))), g))
    L = [x for i, x in enumerate(sorted(L, key=lambda x: -x[0])) if i < 14 or x[1]['name'] in GUIDES]
    if not L: return None, []
    R = measure([build(l, have, g['name'], spirit=spirit) for _, g in L]); top = max(r[0] for r in R) or 1; S = sorted(((0.6 * r[0] / top + 0.4 * k + (0.15 if g['tags'] & {'area', 'chaining'} else 0) + (0.4 if g['name'] in GUIDES else 0), g, r[0]) for (k, g), r in zip(L, R) if r[0] > 0), key=lambda x: -x[0])
    return (S[0][1]['name'], [x[1]['name'] for x in S[1:3]]) if S else (None, [])
def reserved(l, have, skill, sup, spirit):
    """Spirit skills that fit, but not one that only casts another skill put in it (Cast on Elemental Ailment): what they give, and how many top players of the ascendancy run them"""
    use = dict(TOP.get('skills') or {}, **(TOP.get('spirit') or {})); L = [g for g in G.values() if g['spirit'] and g['persistent'] and 0 < g['tier'] <= upto(GEM, l) and g['spirit'] <= spirit and (not g['weapons'] or WTYPE in g['weapons']) and g['type'] != 'Minion' and 'meta' not in g['tags'] and (g['req'][ATTR] >= 50 or use.get(g['name'], 0) >= 20)]
    R = measure([build(l, have, skill, sup, spirit=spirit)] + [build(l, have, skill, sup, [g['name']], spirit=spirit) for g in L]); d0, e0 = R[0]; S = sorted(((max(-5, pct(d, d0)) + WE * max(-5, pct(e, e0)) + 0.3 * use.get(g['name'], 0), g, pct(d, d0), pct(e, e0)) for g, (d, e) in zip(L, R[1:])), key=lambda x: -x[0]); out, left = [], spirit
    for v, g, d, e in S:
        if v >= 3 and g['spirit'] <= left: out.append(dict(name=g['name'], text=g['text'], spirit=g['spirit'], dps=round(d, 1), ehp=round(e, 1), top=use.get(g['name'], 0))); left -= g['spirit']
    return out
def ascend(have, points, l, skill, sup, buffs, spirit):
    """the Ascendancy passives, two points at a time: most taken by top players first, measured where nobody was read"""
    root = next((k for k, v in T.n.items() if v.get('ascendancyName') == A.asc and v.get('isAscendancyStart')), None); out = []
    if root is None or points < 2: return have, out
    have = have | {root}; mine = [n for n, v in T.n.items() if v.get('ascendancyName') == A.asc and v.get('isNotable')]
    def way(n):
        q = [[k] for k in have if T.n[k].get('ascendancyName')]; seen = {p[0] for p in q}
        for p in q:
            for v in sorted(T.adj[p[-1]]):
                if v in seen or not T.open(v, have): continue
                seen.add(v); q.append(p + [v])
                if v == n: return p[1:] + [v]
    while points >= 1:
        C = [(n, P) for n in mine if n not in have for P in [way(n)] if P and len(P) <= points]
        if not C: break
        R = measure([build(l, have, skill, sup, buffs, spirit=spirit)] + [build(l, have | set(P), skill, sup, buffs, spirit=spirit) for _, P in C]); S = []
        for (n, P), r in zip(C, R[1:]): d, e = pct(r[0], R[0][0]), pct(r[1], R[0][1]); S.append(((100 * WANT.get(n, 0) + 0.5 * (max(0, d) + WE * max(0, e))) / len(P), n, P, d, e))
        _, n, P, d, e = max(S); have |= set(P); points -= len(P); out.append(dict(name=T.n[n]['name'], id=n, ids=P, pts=len(P), dps=round(d, 1), ehp=round(e, 1), top=round(100 * WANT.get(n, 0)), text=stat(n)))
    return have, out
def own():
    """the passives and the level in the player's own code"""
    if A.have_file: h = json.load(open(A.have_file, encoding='utf-8')); return {int(n) for n in h['nodes'] if int(n) in T.n}, int(h['level'])
    c = open(A.code_file, encoding='utf-8').read().strip().replace('-', '+').replace('_', '/'); x = c if c.startswith('<') else zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
    k = re.search(r'<Build [^>]*className="([^"]*)"', x)
    if k and k[1] != CLASS: stop('that build is a %s, and this plan is for a %s' % (k[1], CLASS))
    sp = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); S = re.findall(r'<Spec [^>]*>', x); return {int(n) for n in re.search(r'nodes="([^"]*)"', S[int(sp[1]) - 1 if sp else 0])[1].split(',') if n.isdigit() and int(n) in T.n}, int(re.search(r'<Build [^>]*level="(\d+)"', x)[1])
def plan():
    have, lvl = {START}, 1; asc_done = 0; out = []; sup, buffs, skill = [], [], None
    if A.code_file or A.have_file: have, lvl = own(); have |= {START}; asc_done = sum(1 for n in have if T.n[n].get('ascendancyName') and not T.n[n].get('isAscendancyStart'))
    global WE
    for a in ACTS:
        if a['n'] < A.act: continue
        WE = WES.get(a['n'], 1.0); tick(stage='Act %d' % a['n'], done=a['n'] - A.act, total=7 - A.act)
        l = max(a['lvl'], lvl); spent = sum(1 for n in have if main_tree(n)) - 1; points = l - 1 + a['pts'] - spent; r = dict(act=a['n'], boss=a['boss'], lvl=l, points=l - 1 + a['pts'], gem=upto(GEM, l), cut=upto(SUP, l), sockets=a['sock'], spirit=a['spirit'])
        ready = usable(MAIN, l) or MAIN['tier'] <= upto(GEM, l); alts = []
        if ready: r['skill'] = A.skill
        else:
            s, alts = stand_in(l, have, a['spirit']); r['skill'] = s or A.skill; r['until'] = next((q['n'] for q in ACTS if MAIN['tier'] <= upto(GEM, q['lvl'])), 6)
        r['guide'] = r['skill'] in GUIDES; r['alts'] = alts; changed = skill is not None and skill != r['skill']; was = (skill, sup) if changed else None; last = out[-1] if out and not changed else None; skill = r['skill']
        arm(l, have, skill, [] if changed else sup, buffs, a['spirit'])
        if changed or not sup: sup = [s['name'] for s in supports(l, have, skill, buffs, a['spirit'], a['sock'])]
        have, r['ascend'] = ascend(have, a['asc'] - asc_done, l, skill, sup, buffs, a['spirit']); asc_done += sum(x['pts'] for x in r['ascend'])
        have, r['tree'], left = grow(have, points, l, skill, sup, buffs, a['spirit']); have, r['small'] = small(have, left, l, skill, sup, buffs, a['spirit'])
        r['supports'] = supports(l, have, skill, buffs, a['spirit'], a['sock']); sup = [s['name'] for s in r['supports']]; at = lambda s, b, k=None: measure([build(l, have, k or skill, s, b, spirit=a['spirit'])])[0]
        if last and last['supports']:   # picked one at a time, they can come out worse than those of the act before: then nothing changes
            o = [s['name'] for s in last['supports']]
            if o != sup and len(o) == len(sup) and at(o, buffs)[0] > 1.03 * at(sup, buffs)[0]: r['supports'], sup = last['supports'], o
        r['buffs'] = reserved(l, have, skill, sup, a['spirit']); o, buffs = buffs, [b['name'] for b in r['buffs']]
        if last and last['buffs'] and o != buffs and at(sup, o)[0] > 1.1 * at(sup, buffs)[0]: r['buffs'], buffs = last['buffs'], o
        if was and at(was[1], buffs, was[0])[0] > 1.25 * at(sup, buffs)[0]: r['stay'] = was[0]   # the main skill can be cut, and what came before it still shows more: the page says so
        w = next((g for g in gear(l) if g[0] == 'Weapon 1'), None); r['weapon'] = w and w[1]; r['dps'], r['ehp'] = (round(x) for x in measure([build(l, have, skill, sup, buffs, spirit=a['spirit'])])[0])
        r['also'] = [dict(name=n, top=v) for n, v in sorted((TOP.get('skills') or {}).items(), key=lambda x: -x[1]) if n in G and n != skill and not G[n]['spirit'] and 0 < G[n]['tier'] <= r['gem'] and (not G[n]['weapons'] or WTYPE in G[n]['weapons'])][:3]
        r['nodes'] = sorted(have); out.append(r); say('act %d, level %d: %s [%s] %d DPS, %d EHP; %s' % (r['act'], l, skill, ', '.join(sup), r['dps'], r['ehp'], ' > '.join('%s (%d)' % (s['name'], s['pts']) for s in r['tree'])))
    return out
try: P = plan()
finally:
    if POOL: POOL.close()
RES = (dict(v=1, pv=PV, patch=PATCH, asc=A.asc, cls=CLASS, skill=A.skill, weapon=WTYPE, attr={'Str': 'Strength', 'Dex': 'Dexterity', 'Int': 'Intelligence'}[ATTR], made=time.strftime('%Y-%m-%d'), goal=WHO, league=TOP.get('league'), secs=round(time.time() - T0), measured=len(SEEN), first=A.act, acts=P, **(dict(zip(('have', 'start'), (lambda h, l: (sorted(h), l))(*own()))) if A.code_file or A.have_file else {})))
if A.out: json.dump(RES, open(A.out, 'w', encoding='utf-8'), ensure_ascii=False)
tick(state='ready', result=slim(RES))
say('written:', A.out or A.state, len(SEEN), 'builds measured')
