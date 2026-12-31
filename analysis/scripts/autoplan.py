#!/usr/bin/env python3
"""autoplan.py: the deep analysis without Claude. Runs after ahead.py's measuring, on the same files.

  autoplan.py --ahead <analyses/<id>/ahead.json> --request <analyses/<id>/request.json> --out <analyses/<id>>
              [--plan-only [--plan-to <file>]]   only the choosing. With --plan-to the plan goes to that file and what the choosing
                                                 writes on the way goes beside it: the run folder keeps the analysis's own plan.json,
                                                 sway.json and timing.log (weights.py: the choosing again with other weights)

It picks candidates from what the modules measured, measures every one of them on the boss setup (stack_plan.py), keeps the ones
that gain, stacks the best into a plan, and writes the rows from fixed wording. Then the same scripts as always make the result:
measure_all.py, assemble.py, postfix.py, finish.py. No number here is made up: a gain is always Path of Building's.

Charms and flasks are judged too, but only do something while they last: what one does then is said in words, never added to the numbers.

What it cannot do, and says so: judge how a build plays, read what top players take, or know when a bonus Path of Building counts
is not there in a real fight. Such picks are shown as options with that warning, never as part of the plan.

Rules of the player (SKILL.md) kept here: every passive says what pays for it; overcapped resistance is never waste; Spirit,
attribute, movement speed and needed resistance lines are never replaced; a line that Path of Building scores at nothing is
called that, not useless; gear caps are shares of the budget, never prices."""
import argparse, atexit, collections, glob, html, json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.dirname(HERE); sys.path.insert(0, HERE)
if os.path.join(HERE, 'quick') not in os.environ.get('PYTHONPATH', ''): os.environ['PYTHONPATH'] = os.pathsep.join(p for p in (os.path.join(HERE, 'quick'), os.environ.get('PYTHONPATH')) if p)   # every poe2brain process this starts opens Path of Building the quick way (quick/sitecustomize.py)
import treepath, unread
import timelog, wsets
import agree, gaps, defence, followed, knobs, plans, sway
import whole as pieces   # 'whole' is a function of this file
ap = argparse.ArgumentParser()
for k in ('--ahead', '--request', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--plan-only', action='store_true'); ap.add_argument('--plan-to')
A = ap.parse_args(); T0 = time.time(); ASKED = open(A.request, 'rb').read()
def load(p, d=None):
    try: return json.load(open(p, encoding='utf-8-sig'))
    except Exception: return d
H, R = load(A.ahead), load(A.request)
D, M, XML, TREE, P2 = H['dir'], H['mods'], H['build'], H['tree'], H['poe2']; G = int(H['skill_group'])
J = lambda n: load(os.path.join(M, n + '.json')) or {}
CFG = load(H['config'], {}) or {}; COND = load((H.get('conditions') or {}).get('file', ''), []) or []
OUTD = os.path.dirname(os.path.abspath(A.plan_to)) if A.plan_to else D   # where the choosing writes its own files
LOG = (lambda *a, **k: None) if A.plan_to else timelog.log
SOLO = R.get('trade') == 'none'   # no trade (solo self-found): nothing is bought, so BUD only says how rare a thing may be and no row carries a price or a search
BUD = knobs.FIND if SOLO else float(R.get('budget_div') or 0); FOCUS = R.get('focus') if R.get('focus') in ('map', 'boss', 'both') else 'both'
SAFE = knobs.safe(R.get('safety'))   # the player's own setting: glass cannon, balanced or tank
WD, WE, WM, WC = knobs.focus(FOCUS, SAFE)   # our own choice (what defence is worth times the player's setting), kept in knobs.py: what defence, movement speed while mapping (a boss fight does not reward it) and the rough clear figure (stack_plan.clear: area, projectiles, chains; low, because it is an estimate) count against boss DPS. sway.py says how far the plan moves when they do
X = open(XML, encoding='utf-8', errors='replace').read(); TR = treepath.as_class((load(TREE) or {}).get('nodes', {}), (re.search(r'<Build [^>]*className="([^"]*)"', X) or [None, ''])[1])
POB = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data')
rd = lambda p: open(p, encoding='utf-8', errors='replace').read()
load_, SG, GS = J('load'), J('sup_g%d' % G) or J('supports'), J('gearscore'); AU = J('audit'); HC = J('hcaudit')
SHEET = load_.get('effective_dps') or AU['raw_stats']['effective_dps'] or 1; EHP = load_.get('total_ehp') or 1
LEVEL = int(load_.get('level') or 0); LV = knobs.points_ahead(LEVEL); YOUNG = knobs.young(LEVEL)
# what the player took of earlier advice (followed.py). A step that would undo some of it has to gain knobs.BACK, unless the character has levelled or the plan is for something else now
try:
    PV = R.get('previous') or {}; NOWC = rd(H['code_file']); WASC = rd(H['prev_code_file']) if H.get('prev_code_file') else ''
    FOL = followed.ledger(PV, WASC, NOWC); LV0 = followed.level(WASC); FREE = followed.why_free(PV, LV0, followed.level(NOWC), (H.get('last_skill') or '', H.get('main_skill') or ''), FOCUS, SAFE) if FOL else ''
except Exception as e: FOL, FREE = [], ''; print('followed: %s: %s' % (type(e).__name__, e), flush=True)
MINE = {i for x in FOL for i in x.get('add') or []}   # passives taken on earlier advice: the last ones to pay for anything
undo = lambda k, e=None: followed.undoes(FOL, e or E[k], META[k]) if FOL else []
weak = lambda k, v, e=None: not FREE and v < knobs.BACK and bool(undo(k, e))   # it goes back on advice that was followed, for too little

EARLY = dict((load(os.path.join(A.out, 'progress.json')) or {}).get('early') or {})   # from ahead.py; the plan joins it once it is chosen
def stage(name, step):
    p = os.path.join(A.out, 'progress.json')
    json.dump({'stage': name, 'step': step, 'steps': 4, 'by': 'app', 'started_at': R.get('requested_at') or '', 'updated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), **({'early': EARLY} if EARLY else {})}, open(p + '.part', 'w', encoding='utf-8'), ensure_ascii=False)
    for i in range(20):
        try: os.replace(p + '.part', p); return
        except PermissionError: time.sleep(0.05)
stage('Choosing upgrades', 3)
# the engines that measure stay open for the whole analysis and start now, while the candidates are still being picked (bench.py)
POOL = subprocess.Popen([sys.executable, '-X', 'utf8', os.path.join(HERE, 'bench.py'), '--serve', P2, '--warm', XML, '--group', str(G)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                        text=True, encoding='utf-8', **({'creationflags': 0x08000000} if os.name == 'nt' else {}))
atexit.register(POOL.stdin.close)   # that ends it, and so does this process ending in any other way

# ---------- what the boss setup keeps: conditions the player set, or that the build makes by itself ----------
stripped = [f['flag'] for f in AU.get('stripped_flags') or []]
own = {c['var'] for c in COND if c.get('state') == 'on'} | {k for k, v in CFG.items() if v}
KEEP = [f for f in stripped if f in own and not re.match(r'enemyIsBoss|banner|enemyDistance|conditionEnemy', f)]
if any(c.get('var') == 'conditionEnemyShocked' and c.get('state') == 'on' for c in COND) and CFG.get('conditionEnemyShocked'): KEEP.append('conditionEnemyShocked')   # ahead.py measured that the hits keep it up
EXPO = [c for c in COND if re.match(r'conditionEnemy(Fire|Cold|Lightning)Exposure$', c.get('var') or '')]
KEEP += [c['var'] for c in EXPO if c.get('state') == 'on' and CFG.get(c['var'])]   # Exposure that does not run out on a Shocked boss (ahead.py)
if any(c.get('var') == 'bannerPlanted' and c.get('state') == 'on' for c in COND) and CFG.get('bannerPlanted'): KEEP.append('bannerPlanted')   # banner.py: its Glory fills as fast as it runs out
if 'multiplierRage' in CFG and 'multiplierRage' not in KEEP: KEEP.append('multiplierRage')
if re.search(r'<CustomModifierBlock[^>]*>\s*[^\s<]', X): KEEP.append('customMods')
ROOTS = {n: c.get('label') or c['var'] for c in COND if c.get('state') in ('on', 'auto') for n in c.get('by') or []}   # what makes the conditions these numbers count: never swapped out, as Path of Building would go on counting the condition
ENV = dict(os.environ, POE2_MEMO=D, **({'RAGE_FULL': '1'} if any(c.get('var') == 'multiplierRage' and c.get('state') == 'on' and c.get('max') and float(c.get('value') or 0) >= c['max'] for c in COND) else {})); AT_ONCE = 0
try: b_ = POOL.stdout.readline().strip(); AT_ONCE = json.loads(b_)['n']; ENV['BENCH_POOL'] = b_
except (ValueError, KeyError): pass   # each batch starts its own, as before
if KEEP: ENV['POE2BRAIN_AUDIT_KEEP'] = ','.join(KEEP)
# a build that applies Exposure and keeps a boss Shocked, without the passive that stops Exposure running out: a change that takes it is measured with Exposure up (stack_plan.py)
LASTS = [int(i) for i, n in TR.items() if any(re.search(r'exposure you inflict does not expire', str(l), re.I) for l in n.get('stats') or [])]
if LASTS and 'conditionEnemyShocked' in KEEP and any(c.get('state') == 'sometimes' and not c.get('off_by_player') for c in EXPO): ENV['POE2_LASTING'] = json.dumps({'ids': LASTS, 'vars': [c['var'] for c in EXPO if c.get('state') == 'sometimes' and not c.get('off_by_player')]})

# ---------- the game's mods: which side, which tiers, on which bases ----------
NUM = r'[+-]?\(?-?\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?\))?'
norm = lambda t: re.sub(r'\s+', ' ', re.sub(NUM, '#', re.sub(r'\{[^}]*\}', '', t).replace(' (Local)', ''))).replace('+#', '#').strip().lower()
MODS = {}
for line in rd(os.path.join(POB, 'ModItem.lua')).splitlines():
    m = re.search(r'\["(\w+)"\] = \{ type = "(Prefix|Suffix)", affix = "[^"]*", "([^"]+)", statOrder.*?level = (\d+), group = "([^"]*)".*?weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}(?:, modTags = \{([^}]*)\})?', line)
    if not m: continue   # one-line mods only
    ks = [k.strip().strip('"') for k in m.group(6).split(',') if k.strip()]; vs = [v.strip() for v in m.group(7).split(',') if v.strip()]
    fam = 'skill level' if 'to Level of all' in m.group(3) else m.group(5)   # the game keeps every "+ to Level of all ... Skills" in one group: one per item
    MODS.setdefault(norm(m.group(3)), []).append({'side': m.group(2), 'text': m.group(3), 'lvl': int(m.group(4)), 'fam': fam, 'on': list(zip(ks, vs)), 'tags': ','.join(re.findall(r'"([^"]+)"', m.group(8) or ''))})
BASES = {}
for f in glob.glob(os.path.join(POB, 'Bases', '*.lua')):
    for m in re.finditer(r'itemBases\["[^"]+"\] = \{\s*name = "([^"]+)",\s*type = "([^"]+)",(.*?)\n\}', rd(f), re.S):
        t = re.search(r'tags = \{([^}]*)\}', m.group(3)); q = re.search(r'req = \{[^}]*level = (\d+)', m.group(3)); BASES.setdefault(m.group(1), {'type': m.group(2), 'req': int(q.group(1)) if q else 0, 'tags': set(re.findall(r'(\w+) = true', t.group(1))) if t else set()})
TOP = min(82, int((LEVEL or 100) / .8))   # what this character can wear: a mod asks for about 80% of its level
def tiers(n, tags, ilvl=None):
    out = []
    for m in MODS.get(n, []):
        if m['lvl'] > (ilvl or TOP): continue
        w = next((v for k, v in m['on'] if k in tags), '0')   # the first tag that matches decides, as in the game
        if w != '0': out.append(m)
    return sorted(out, key=lambda m: -m['lvl'])
def mid(text, at=0.5):
    """a real roll of that tier, as text"""
    def one(m):
        a, b = float(m.group(2)), float(m.group(3)); v = a + (b - a) * at; dec = max(len(x.split('.')[1]) if '.' in x else 0 for x in (m.group(2), m.group(3)))
        return (m.group(1) or '') + (('%.' + str(dec) + 'f') % v)
    return re.sub(r'(\+)?\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)', one, text)
nums = lambda t: [float(v) for v in re.findall(r'\d+(?:\.\d+)?', t)]
avg = lambda t: (sum(nums(t)) / len(nums(t))) if nums(t) else 1.0   # "Adds 10 to 20" counts as 15, as the weights do

# ---------- items ----------
bodies = {m.group(1): m.group(2) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', X, re.S)}
act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', X); iset = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act.group(1) if act else '1'), X, re.S)
ITEMS = {}
for tag in re.findall(r'<Slot [^>]*>', iset.group(1) if iset else X):
    n, i = re.search(r'name="([^"]*)"', tag), re.search(r'itemId="(\d+)"', tag)
    if not (n and i) or i.group(1) not in bodies: continue
    raw = [l.strip() for l in bodies[i.group(1)].split('\n') if l.strip() and not l.strip().startswith('<')]
    ri = next((k for k, l in enumerate(raw) if l.startswith('Rarity:')), None)
    if ri is None: continue
    rar = raw[ri].split(':', 1)[1].strip().upper(); name = html.unescape(raw[ri + 1]) if ri + 1 < len(raw) else '?'; base = html.unescape(raw[ri + 2]) if rar in ('RARE', 'UNIQUE') and ri + 2 < len(raw) else name
    b = BASES.get(base) or next((v for k, v in BASES.items() if k in base), None) or {'type': '', 'tags': set()}
    ITEMS[html.unescape(n.group(1))] = {'rarity': rar, 'name': name, 'base': base, 'type': b['type'], 'tags': b['tags'] | {'default'}, 'corrupted': 'Corrupted' in raw, 'lines': raw}
CAT = {'One Hand Sword': 'weapon.onesword', 'Two Hand Sword': 'weapon.twosword', 'One Hand Axe': 'weapon.oneaxe', 'Two Hand Axe': 'weapon.twoaxe', 'One Hand Mace': 'weapon.onemace', 'Two Hand Mace': 'weapon.twomace',
       'Warstaff': 'weapon.warstaff', 'Quarterstaff': 'weapon.warstaff', 'Staff': 'weapon.staff', 'Wand': 'weapon.wand', 'Sceptre': 'weapon.sceptre', 'Bow': 'weapon.bow', 'Crossbow': 'weapon.crossbow', 'Spear': 'weapon.spear',
       'Flail': 'weapon.flail', 'Dagger': 'weapon.dagger', 'Claw': 'weapon.claw', 'Talisman': 'weapon.talisman', 'Shield': 'armour.shield', 'Buckler': 'armour.buckler', 'Focus': 'armour.focus', 'Quiver': 'armour.quiver'}
SCAT = {'Helmet': 'helmet', 'Gloves': 'gloves', 'Boots': 'boots', 'Amulet': 'amulet', 'Belt': 'belt', 'Ring 1': 'ring', 'Ring 2': 'ring', 'Ring 3': 'ring', 'Body Armour': 'armour.chest'}
cat = lambda s: SCAT.get(s) or CAT.get((ITEMS.get(s) or {}).get('type', ''))
WORN = [s for s in ITEMS if re.match(r'(Weapon [12]|Helmet|Body Armour|Gloves|Boots|Amulet|Ring \d|Belt)$', s)]
KEEPLINE = re.compile(r'\bspirit\b|charm slot|attributes|strength|dexterity|intelligence|movement speed|allocates|level of all', re.I)
try: ODDS = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'references', 'mod_odds.json'), encoding='utf-8'))   # local/tools/mod_odds.js
except Exception: ODDS = {}
MINION = load_.get('effective_dps_source') == 'minion'   # the damage comes from minions: their lines are the ones that count
NEVER = re.compile(r'before life|recouped|light radius|requirement|surrounded|totem' + ('' if MINION else '|minion|allies'), re.I)

def gear_line(slot, text):
    """the line as it stands in the build file, for a gearscore line; None when it cannot be found once"""
    n = norm(text); hit = []
    for l in ITEMS[slot]['lines']:
        t = re.sub(r'\{[^}]*\}', '', l)
        if norm(html.unescape(t)) == n: hit.append(t)
    return html.unescape(hit[0]) if len(hit) == 1 and not re.search(r"['\"]", html.unescape(hit[0])) else None

GEMTIER, UNCUT = {}, {1: 1, 2: 16, 3: 33, 4: 45, 5: 55}   # support -> the Uncut Support Gem level it is cut from; that level -> the area level it drops from (RePoE base_items, 28 Dec 2026)
for q in re.finditer(r'name = "([^"]+)",(.*?)naturalMaxLevel', rd(os.path.join(POB, 'Gems.lua')), re.S):
    t_ = re.search(r'Tier = (\d+)', q.group(2))
    if t_ and 'support = true' in q.group(2): GEMTIER[q.group(1)] = int(t_.group(1))
TOOEARLY = {'anoint': 'anoint', 'catalyst': 'catalysts', 'corr': 'corruption', 'gem21': 'gems', 'gemq': 'gems', 'limb': 'body'}   # kind -> its area of the checklist: a character in the campaign changes gear too often for these
steps_all, META = [], {}   # every candidate and what is known about it
def add(key, entry, **meta):
    if key in META: return
    if YOUNG and meta.get('kind') in TOOEARLY: return
    if SOLO:   # only sold ready made, or a matter of luck: the second kind is shown, and never a step of the plan
        if meta.get('kind') in ('corr', 'gem21'): return
        if YOUNG and meta.get('kind') == 'gem' and UNCUT.get(GEMTIER.get(meta.get('name')), 0) > LEVEL + 3: meta['flags'] = list(meta.get('flags') or []) + ['later']
        if meta.get('kind') == 'unique' or meta.get('kind') in ('gem', 'osup', 'util') and meta.get('price'): meta['flags'] = list(meta.get('flags') or []) + ['must drop']
    steps_all.append(dict(entry, key=key)); META[key] = dict(meta, key=key)

COVER = {}   # slot -> suffixes that could make room for a resistance
SEARCH = {}   # slot -> what a search that weighs the whole piece needs: every stat's worth to this build, and the piece's own lines
WHOLE = {}   # slot -> the whole rares made for it (whole.py) and what is known about them: {'best': {grade: piece}, 'tank': {...}}
def whole_pieces(slot, it, SW, odds, both):
    """up to three whole rares for the slot by the plan's weights, and two by EHP alone where that makes other pieces. Queued to be measured"""
    I = ITEMS[slot]; P = pieces.parts(I['lines']); L = [l for l in it['lines'] or [] if l['group'] not in ('implicit', 'rune', 'enchant')]
    if not P: return None
    raw = {}   # the build file's line for each line the gear score knows
    for l in I['lines'][P[0]:P[1]]:
        t = norm(html.unescape(pieces.text(l))); g = next((x for x in L if norm(x['text']) == t and id(x) not in {id(v) for v in raw.values()}), None)
        if g: raw[l] = g
    side = lambda n: next((m['side'] for m in MODS.get(n, [])), None); fams = lambda n, t: {m['fam'] for m in MODS.get(n, [])} | ({'skill level'} if 'to Level of all' in t else set())
    floor_ = gaps.res_floor([(l['text'], l.get('requirements')) for l in L]); allres = any('all Elemental' in l['text'] and 'Resist' in l['text'] for l in L)
    def must(l):
        t = l['text']; el = re.search(r'to (Fire|Cold|Lightning|Chaos) Resistance$', t)
        if re.search(r'Resistances?$', t): return bool(floor_) if 'all Elemental' in t else bool(el and floor_.get(el[1].lower())) or allres and bool(el)
        return bool(KEEPLINE.search(t) or l.get('must_not_remove') or re.search(r'mana', t, re.I) and not load_.get('mana_sustainable', True))
    stay = [(r, l) for r, l in raw.items() if must(l)]
    if len(stay) > 6 or not L or len(raw) < len([l for l in L]): return None   # a line of yours that cannot be found in the build file: the old way
    roll = ODDS.get(I['type']) or {}   # only mods with an ordinary roll: a line that takes a desecrated or an essence mod is not on what you find for sale by the dozen
    pool = [{'n': n, 'label': re.sub(r'^\+#', '#', re.sub(NUM, '#', next((m['text'] for m in tiers(n, I['tags'])), n))), 'side': side(n), 'tiers': tiers(n, I['tags']), 'd': w['d'], 'e': w['e']} for n, w in SW.items() if tiers(n, I['tags']) and (not roll or roll.get(n))]
    out = {}; seen = set()
    arms = I['type'].lower() in gaps.MARTIAL | {'wand', 'staff', 'sceptre'}   # nobody buys a weapon for its EHP
    for kind, per, grades in (('best', both, ('cheap', 'fair', 'good')), ('tank', lambda w: w['e'], () if arms else ('fair', 'good'))):
        for g in grades:
            if g == 'good' and (SOLO or YOUNG): continue   # found or crafted, a good tier is more likely than a very good one
            keep = {}
            for r, l in stay:
                t = l['text']; el = re.search(r'to (Fire|Cold|Lightning|Chaos) Resistance$', t); n = norm(t)
                keep[r] = pieces.res_line(html.unescape(pieces.text(r)), floor_.get(el[1].lower(), 0), tiers(n, I['tags']), knobs.WHOLE[g]['tier']) if el and not allres else \
                    re.sub(r'\d+', lambda m: str(max(1, int(m[0]) - 1)), t, count=1) if g == 'cheap' and 'to Level of all' in t else html.unescape(pieces.text(r))
            new = pieces.pick([{'n': norm(l['text']), 'side': side(norm(l['text'])), 'fams': fams(norm(l['text']), l['text'])} for _, l in stay], [dict(p, w=per(p)) for p in pool], g, odds)
            if not new: continue
            pairs = pieces.build(I['lines'], keep, [(p['text'], p['tag']) for p in new]); sig = tuple(sorted(norm(p['text']) + p['text'] for p in new))
            if not pairs or (g, sig) in seen: continue
            seen.add((g, sig)); k = '%s_w_%s_%s' % (slot.replace(' ', '_').lower(), kind, g); now = {norm(p['text']) for p in new} | {norm(l['text']) for _, l in stay}
            out.setdefault(kind, {})[g] = {'key': k, 'new': new, 'keep': [l['text'] if keep[r] == html.unescape(pieces.text(r)) else keep[r] for r, l in stay], 'lost': [l for l in L if norm(l['text']) not in now], 'pairs': pairs}
            add(k, {'slot': slot, 'replace': pairs}, kind='whole', slot=slot, tier=kind, grade=g)
    return out or None
def gear():
    for it in GS.get('items') or []:
        slot = it['equipment_slot']
        if slot not in WORN or ITEMS[slot]['rarity'] != 'RARE': continue
        tags = ITEMS[slot]['tags']; lines = []; here = set(); fams = set()
        PER = {norm(w['stat_label']): (w.get('dps_per_unit') or 0) / SHEET * 100 for w in (J('w_%s_dps' % slot.replace(' ', '_')).get('weights') or [])} if MINION else {}
        for l in it['lines'] or []:
            if l['group'] in ('implicit', 'rune', 'enchant'): continue
            here.add(norm(l['text'])); fams.update({m['fam'] for m in MODS.get(norm(l['text']), [])} | ({'skill level'} if 'to Level of all' in l['text'] else set()))
            d = l.get('removal_delta') or {}; dps, ehp = -(d.get('CombinedDPS') or 0) / SHEET * 100, -(d.get('TotalEHP') or 0) / EHP * 100
            miss = any(v for k, v in d.items() if k.startswith('Missing')); raw = gear_line(slot, l['text']); side = next((m['side'] for m in MODS.get(norm(l['text']), [])), None)
            if MINION and re.search(r'minion|allies|companion', l['text'], re.I):   # the line-by-line test reads your own damage, so it calls these free: their weight does not. What minions gain in Life or resistances has no number, so it stays
                if not PER.get(norm(l['text'])): continue
                dps = max(dps, PER[norm(l['text'])] * avg(l['text']))
            if KEEPLINE.search(l['text']) or miss or l.get('must_not_remove') or not raw or not side: continue
            if re.search(r'mana', l['text'], re.I) and not load_.get('mana_sustainable', True): continue
            lines.append({'text': l['text'], 'raw': raw, 'side': side, 'loss': WD * dps + WE * ehp, 'dps': dps, 'ehp': ehp, 'group': l['group']})
        lines.sort(key=lambda l: l['loss'])
        stem = slot.replace(' ', '_'); W = {}
        for o in ('dps', 'ehp'):
            for w in (J('w_%s_%s' % (stem, o)).get('weights') or []):
                n = norm(w['stat_label'])
                if n in here or NEVER.search(w['stat_label']) or w.get('roll_max') is None: continue
                ts = tiers(n, tags)
                if not ts or ts[0]['fam'] in fams: continue
                e = W.setdefault(n, {'label': w['stat_label'], 'tiers': ts, 'side': ts[0]['side'], 'd': 0, 'e': 0})
                e['d'] = max(e['d'], (w.get('dps_per_unit') or 0) / SHEET * 100); e['e'] = max(e['e'], (w.get('ehp_per_unit') or 0) / EHP * 100)
        SW = {}
        for o in ('dps', 'ehp'):
            for w in (J('w_%s_%s' % (stem, o)).get('weights') or []):
                if not str(w.get('stat_id') or '').startswith('explicit.') or NEVER.search(w['stat_label']): continue
                e = SW.setdefault(norm(w['stat_label']), {'id': w['stat_id'], 'd': 0, 'e': 0, 'max': None})
                e['d'] = max(e['d'], (w.get('dps_per_unit') or 0) / SHEET * 100); e['e'] = max(e['e'], (w.get('ehp_per_unit') or 0) / EHP * 100)
                if w.get('roll_max'): e['max'] = max(e['max'] or 0, abs(w['roll_max']))
        SEARCH[slot] = {'w': SW, 'lines': [l for l in it['lines'] or [] if l['group'] not in ('implicit', 'rune', 'enchant')]}
        odds = lambda n: (ODDS.get(ITEMS[slot]['type']) or {}).get(n) or 0
        def variant(kind, per, tier, at, most):
            """replace the weakest line of each side with the stat that side gains most from"""
            rep, used = [], set()
            for side in ('Prefix', 'Suffix'):
                L = [l for l in lines if l['side'] == side]
                if not L: continue
                cand = []
                for n, w in W.items():
                    if w['side'] != side or n in used: continue
                    t = w['tiers'][min(tier, len(w['tiers']) - 1)]; new = mid(t['text'], at); g = per(w) * avg(new)
                    cand.append((g, new, w, t, n))
                if not cand: continue
                # a rarer mod is not a better one: of those that gain about as much as the top one, take the one that turns up most
                top = max(cand, key=lambda c: c[0]); best = max((c for c in cand if c is top or c[0] >= max(.85 * top[0], L[0]['loss'] + 0.81)), key=lambda c: (odds(c[4]), c[0]))
                if odds(best[4]) < 1.5 * odds(top[4]) or not odds(best[4]): best = top
                over = {'label': top[2]['label'], 'times': odds(best[4]) / odds(top[4]) if odds(top[4]) else 0} if best is not top else None   # 0: it has no ordinary roll (desecrated, essence)
                if best[0] > L[0]['loss'] + 0.8: rep.append((best[0] - L[0]['loss'], L[0], best + (over,))); used.add(best[4])
            rep = sorted(rep, key=lambda r: -r[0])[:most]
            if rep: add('%s_%s' % (stem.lower(), kind), {'slot': slot, 'replace': [[l['raw'], b[1]] for _, l, b in rep]}, kind='gear', slot=slot, tier=kind, parts=[{'old': l['text'], 'group': l['group'], 'new': b[1], 'label': b[2]['label'], 'over': b[5]} for _, l, b in rep])
        both = lambda w: WD * w['d'] + WE * w['e']
        reach = 2 if SOLO else 1   # found or crafted, a good tier is more likely than a very good one
        COVER.setdefault(slot, {'room': lines[-1] if lines and ITEMS[slot]['rarity'] == 'RARE' and not ITEMS[slot]['corrupted'] and sum(next((m['side'] for m in MODS.get(norm(l['text']), [])), '') == 'Suffix' for l in SEARCH[slot]['lines']) < 3 else None, 'free': [l for l in lines if l['side'] == 'Suffix' and l['loss'] < 2], 'tags': tags, 'here': here})
        WH = whole_pieces(slot, it, SW, odds, both)
        if WH:   # whole items take the place of the line swaps (28 Dec 2026: a swap keeps your four best lines, which no item for sale does)
            WHOLE[slot] = WH; continue
        variant('best', both, reach, .5, 2); variant('cheap', both, 3, .5, 1); variant('tank', lambda w: w['e'], reach, .5, 2)
gear()

# ---------- slots with nothing in them, or a white or blue item: any fair rare is a big step ----------
def empties():
    res = {k: (load_.get(k + '_resist') if load_.get(k + '_resist') is not None else 75) for k in ('fire', 'cold', 'lightning', 'chaos')}
    worn = ITEMS.get('Body Armour') or next((ITEMS[s] for s in ('Helmet', 'Gloves', 'Boots') if s in ITEMS), None)
    attr = next((t for t in (worn or {'tags': ()})['tags'] if re.match(r'(str|dex|int)(_|$)', t) and t.endswith('armour')), 'str_armour')
    for slot, typ in (('Body Armour', 'Body Armour'), ('Helmet', 'Helmet'), ('Gloves', 'Gloves'), ('Boots', 'Boots'), ('Belt', 'Belt'), ('Ring 1', 'Ring'), ('Ring 2', 'Ring'), ('Amulet', 'Amulet')):
        old = ITEMS.get(slot)
        if old and (old['rarity'] not in ('NORMAL', 'MAGIC') or old['name'] in ROOTS): continue
        arm = typ in ('Body Armour', 'Helmet', 'Gloves', 'Boots')
        ok = [(b['req'], n) for n, b in BASES.items() if b['type'] == typ and b['req'] <= (LEVEL or 100) and 'not_for_sale' not in b['tags'] and 'runeforged' not in b['tags'] and not n.startswith('Runeforged') and (not arm or attr in b['tags'])]
        if not ok: continue
        base = max(ok)[1] if arm else min(ok)[1]; tags = BASES[base]['tags'] | {'default'}; lines = []
        def take(n, tier=2):
            ts = tiers(n, tags)
            if ts: lines.append(mid(ts[min(tier, len(ts) - 1)]['text'])); return nums(lines[-1])[0]
            return 0
        if slot == 'Boots': take('#% increased movement speed')
        take('# to maximum life')
        for el in sorted(res, key=lambda k: res[k] + (20 if k == 'chaos' else 0))[:3]:
            if res[el] < 75: res[el] += take('#% to ' + el + ' resistance')
        if len(lines) < 2: continue
        add('new_' + slot.replace(' ', '_').lower(), {'slot': slot, 'item': 'Rarity: RARE\nNew %s\n%s\nItem Level: %d\nImplicits: 0\n%s' % (typ, base, TOP, '\n'.join(lines))}, kind='gear', tier='new', slot=slot, base=base, lines=lines, had=old and old['name'], parts=[])
empties()

# ---------- uniques, with real prices ----------
UP = {}
for u in (lambda v: v if isinstance(v, list) else v.get('rows', []))(load(H.get('uniq_prices') or os.path.join(KIT, 'uniq_prices.json'), [])): UP.setdefault(u['name'], u)
UTEXT = {}
for f in glob.glob(os.path.join(POB, 'Uniques', '*.lua')):
    for m in re.finditer(r'\[\[\n(.*?)\n\]\]', rd(f), re.S): UTEXT.setdefault(m.group(1).split('\n')[0].strip(), m.group(1))
def ureq(t):   # the level a unique asks for: its own line, or its base's
    q = re.search(r'(?:Requires Level|LevelReq:?) (\d+)', t); L = t.split('\n') + ['', '']
    return max(int(q.group(1)) if q else 0, (BASES.get(L[1].strip()) or {}).get('req') or 0)
if LEVEL: UTEXT = {n: t for n, t in UTEXT.items() if ureq(t) <= LEVEL}   # one you cannot wear yet is no upgrade
def uniques():
    found = []
    for f in glob.glob(os.path.join(M, 'u_*.json')):
        U = load(f) or {}; slot = U.get('equipment_slot')
        if slot not in WORN: continue
        if ITEMS[slot]['name'] in ROOTS: continue
        rk = U.get('ranked') or []
        vs = [json.dumps(x.get('attribute_violations') or {}, sort_keys=True) for x in rk]; now = json.loads(max(set(vs), key=vs.count)) if vs else {}   # what most of them share is how the build stands today
        for x in rk:
            d = x['delta']; dps, ehp = (d.get('CombinedDPS') or 0) / SHEET * 100, (d.get('TotalEHP') or 0) / EHP * 100; pr = (UP.get(x['name']) or {}).get('div')
            if x['name'] == ITEMS[slot]['name'] or x['name'] not in UTEXT or pr is None or pr > BUD * .6: continue
            if any(v > now.get(k, 0) + 1 for k, v in (x.get('attribute_violations') or {}).items()): continue
            if WD * dps + WE * max(ehp, -12) < 3: continue   # a lost resistance can be covered elsewhere, so the survival loss is judged later
            found.append((WD * dps + WE * max(ehp, -25), slot, x, pr))
    per = {}
    for v, slot, x, pr in sorted(found, key=lambda t: -t[0]):
        if per.get(slot, 0) >= 2 or len(per) and sum(per.values()) >= 10: continue
        per[slot] = per.get(slot, 0) + 1
        add('uniq_%s_%s' % (slot.replace(' ', '_').lower(), re.sub(r'\W+', '_', x['name'].lower())), {'slot': slot, 'item': 'Rarity: UNIQUE\n' + UTEXT[x['name']]}, kind='unique', slot=slot, name=x['name'], base=x['base_type'], price=pr,
            res={k[:-6]: v for k, v in x['delta'].items() if re.match(r'(Fire|Cold|Lightning|Chaos)Resist$', k) and v})
uniques()

# ---------- what top players of the same ascendancy and skill use: tried here whatever the searches think of it ----------
TOPF = load(H.get('top_builds') or os.path.join(KIT, 'top_builds.json'), {}) or {}; TOPD = TOPF.get('builds') or {}
LEAGUE = (load(H.get('cur_prices') or os.path.join(KIT, 'cr_prices.json'), {}) or {}).get('league') or ''
ASCN = load_.get('ascendancy_name') or (re.search(r'ascendClassName="([^"]*)"', X) or ['', ''])[1]; TOPS = re.sub(r' Minion$', '', load_.get('main_skill') or ''); TOPB = TOPD.get('%s|%s' % (ASCN, TOPS)) or {}; TOPANY = not TOPB
if TOPANY: TOPB = {k: v for k, v in (TOPD.get(ASCN + '|*') or {}).items() if k not in ('skills', 'supports', 'other_supports', 'anoints', 'weapons')}   # none for this skill: what the whole ascendancy uses, without what goes with a skill
if TOPANY and TOPB.get('uniques'): TOPB['uniques'] = {k: v for k, v in TOPB['uniques'].items() if k not in ('Weapon', 'Off hand')}
# Passives read on demand for this one build (top_counts.py: the top 30 of this ascendancy and main skill, read from poe.ninja through a browser).
# poe.ninja allows about 100 such reads an hour, so they are read for the build being analysed, never for every build. They stand in where the
# app's own file has none for this skill.
TC = load(os.path.join(D, 'top_counts.json'), {}) or {}
if TOPB and TC.get('notables') and TC.get('ascendancy') == ASCN and TC.get('skill') == TOPS and (TOPANY or not TOPB.get('notables')):
    TOPB = dict(TOPB, notables=TC['notables'], notables_n=TC.get('n'), notables_at=TC.get('at'), notables_all=TC.get('all'), notables_league=TC.get('league') or LEAGUE)
if YOUNG: TOPB, TOPANY = {}, False   # the players counted there finished the campaign long ago
TOPS_ = {'notables': TOPB.get('notables'), 'keystones': TOPB.get('keystones'), 'ascendancy': TOPB.get('ascendancy'), 'n': TOPB.get('notables_n'), 'all': TOPB.get('notables_all'), 'main': TOPB.get('main'), 'main_n': TOPB.get('main_n'), 'of': ASCN if TOPANY else ('%s %s' % (ASCN, TOPS)).strip(), 'any': TOPANY}
TOPS_, OLDTOP = agree.now(TOPS_, TOPF.get('league'), TOPB.get('notables_league') or TOPF.get('league'), LEAGUE)   # last league's players are only good for ideas to measure
if not TOPB: OLDTOP = ''
def popular_uniques():
    for sl, L in (TOPB.get('uniques') or {}).items():
        for slot in [s for s in WORN if re.sub(r' \d$', '', s) == sl and s in ('Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1')]:
            for n, p in L.items():
                pr = (UP.get(n) or {}).get('div')
                if p < 15 or ITEMS[slot]['name'] == n or ITEMS[slot]['name'] in ROOTS or n not in UTEXT or pr is None or pr > BUD * .6: continue
                add('uniq_%s_%s' % (slot.replace(' ', '_').lower(), re.sub(r'\W+', '_', n.lower())), {'slot': slot, 'item': 'Rarity: UNIQUE\n' + UTEXT[n]}, kind='unique', slot=slot, name=n, base=(UTEXT[n].split('\n') + ['', ''])[1], price=pr, res={}, top=p)
popular_uniques()
LINEAGE_ = {u['name']: u['div'] for u in (load(H.get('lineage_prices') or os.path.join(KIT, 'lineage_prices.json'), []) or []) if isinstance(u, dict) and u.get('div') is not None}

# ---------- support gems ----------
def gems():
    cur = SG.get('current_support_impacts') or []
    if not cur: return
    free = len(cur) < (SG.get('max_support_sockets') or 5) and not SG.get('supports_full'); dry = load_.get('mana_sustainable', True)
    weak = min([c for c in cur if c['name'] not in ROOTS] or cur, key=lambda c: c.get('dps_contribution_pct') or 0)['name']; names = {c['name'] for c in cur}
    fam = lambda n: re.sub(r' (I|II|III|IV)$', '', n)
    want, seen = [], set()
    for c in sorted((c for c in SG.get('candidates') or [] if not c.get('is_lineage')), key=lambda c: -(c.get('dps_pct') or 0)):
        n = c['name']
        if (c.get('replaces_gem') or weak) in ROOTS or n in names or fam(n) in seen or fam(n) in {fam(x) for x in names if x != (c.get('replaces_gem') or weak)} or (dry and c.get('mana_sustainable_after') is False) or c.get('spirit_overflow') or (c.get('dps_pct') or 0) <= 0.3: continue
        seen.add(fam(n)); want.append((n, c.get('replaces_gem') if c.get('replaces_gem') in names else weak))
        if len(want) >= 8: break
    for n, p in (TOPB.get('supports') or {}).items():   # most top players use it and you do not
        if p >= 40 and n not in names and n not in [w for w, _ in want] and weak not in ROOTS and LINEAGE_.get(n, 0) <= BUD * .6: want.append((n, weak))
    if want:
        r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'gemxml.py')] + [n for n, _ in want], capture_output=True, text=True, encoding='utf-8', errors='replace')
        try: xm = json.loads(r.stdout[r.stdout.index('{'):])
        except ValueError: xm = {}
        for n, old in want:
            if xm.get(n) and free: add('gem_' + re.sub(r'\W+', '_', n.lower()), {'gem_add': n, 'gem_xml': xm[n]}, kind='gem', name=n, old='', price=0, flags=[], does='')
            elif xm.get(n): add('gem_' + re.sub(r'\W+', '_', n.lower()), {'gem_swap': [old, n], 'gem_xml': xm[n]}, kind='gem', name=n, old=old, price=0, flags=[], does='')
    k = 0
    for c in (J('lineage').get('picks') or []):
        if c.get('group') != G or not c.get('gem_xml') or c['replaces'] not in names or c['replaces'] in ROOTS or c['gem'] in names: continue
        fl = ' '.join(c.get('flags') or [])
        if re.search(r'mana cost|already socketed', fl) or c['div'] > BUD * .6: continue
        add('lin_' + re.sub(r'\W+', '_', c['gem'].lower()), {'gem_swap': [c['replaces'], c['gem']], 'gem_xml': c['gem_xml']}, kind='gem', lineage=True, name=c['gem'], old=c['replaces'], price=c['div'], flags=['conditional'] if 'conditional' in fl else [], does=c.get('does') or '', link=c.get('link'))
        k += 1
        if k >= 10: break
gems()

# ---------- passives: what to take, and which leaves of the tree could pay for it ----------
spec = [int(i) for i in (re.search(r'<Spec [^>]*? nodes="([^"]*)"', X) or re.search(r'()', '')).group(1).split(',') if i]
wset = {int(i) for ids in re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', X) for i in ids.split(',') if i}
main = set(spec) - wset; TP = treepath.Tree(TR); ADJ = TP.adj; TEXT = treepath.skill_text(treepath.main_skill(X, G)); LOCKCAP = 12
node = lambda i: TR.get(str(i)) or {}
nname = lambda i: ' '.join((node(i).get('name') or str(i)).split())
# passives with a line Path of Building cannot read (unread.py): it measures them as less than they are, so they look cheap to give up. {id: [lines]}
UNREAD = {i: [l for l in L if not treepath.readable(l, TEXT)] for i, L in unread.table(TR).items()}; UNREAD = {i: L for i, L in UNREAD.items() if L}
# what such a passive is taken to be worth on top of its measured loss when something has to be given up, in the plan's sum. Our own choice: a notable about what a fair one gives
hidden_worth = lambda ids: sum(3 if node(i).get('isNotable') or node(i).get('isKeystone') else .5 for i in ids if i in UNREAD)
UNSEEN = re.compile(r'movement speed|area of effect|recover|stun|duration|decay', re.I)   # read, but in neither boss DPS nor EHP. Decay is what other skills feed on, such as Soul Extraction beside Essence Drain
MINLIFE = re.compile(r'^(?:minions?|companions?)\b.*(maximum life|resistance|regenerate|recover)', re.I)   # how long your minions live: Path of Building has no number for it, and a plan for a minion build paid with it (31 Dec 2026)
keepable = lambda ids: (sum(3 if node(i).get('isNotable') else 1 for i in ids if any(MINLIFE.search(str(t)) or ONEEACH and re.search(r'reservation efficiency|\bspirit\b', str(t), re.I) for t in node(i).get('stats') or [])) if MINION else 0) + (4 if any(re.search(r'charm slot', str(t), re.I) for i in ids for t in node(i).get('stats') or []) and any(s.startswith('Charm') for s in ITEMS) else 0) + (1.5 if any(UNSEEN.search(str(t)) for i in ids for t in node(i).get('stats') or []) else 0) + hidden_worth(ids)
def unread_of(ids): return [[nname(i), UNREAD[i]] for i in dict.fromkeys(ids or []) if i in UNREAD]
def unread_say(ids, lead):
    """which lines are missing from a figure, by name: 'Path of Building cannot read "..." on Infusion Duration, so ...'"""
    L = unread_of(ids); w = lambda n, t: '%s (\u201c%s\u201d)' % (n, '; '.join(' '.join(x.split()) for x in t[:2]).rstrip('.'))
    return ' Path of Building cannot read %s%s, %s.' % (' and '.join(w(n, t) for n, t in L[:2]), ' and %d more' % (len(L) - 2) if len(L) > 2 else '', lead) if L else ''
GONE = 'so that loss is not in the numbers: read it before you give it up'; GOT = 'so what that gives is not in the numbers'
# what top players say about a passive (agree.py). Only the notable or keystone a change is about is judged, not what lies on the way to it
def listed(i):
    n = node(i); return ('ascendancy', nname(i), nname(i)) if n.get('ascendancyName') else ('keystones', nname(i), nname(i)) if n.get('isKeystone') else ('notables', i, nname(i)) if n.get('isNotable') else None
def topsay(k, drop=None):
    m = META[k]
    if m['kind'] == 'asc': return agree.judge(TOPS_, [('ascendancy', m['name'], m['name'])], [('ascendancy', m['old'], m['old'])] if m.get('old') else [])
    if m['kind'] not in ('passive', 'respec', 'ujewel', 'jewel'): return agree.judge(TOPS_, [], [])
    goal = m['ids'] if m['kind'] == 'respec' else [] if 'jewel' in m['kind'] else [i for i in m['ids'] if i == m.get('node') or nname(i) == ' '.join(m['name'].split())][-1:]
    return agree.judge(TOPS_, [x for x in map(listed, goal) if x], [x for x in map(listed, m.get('drop') or [] if drop is None else drop) if x])
disagree = lambda k, drop=None: topsay(k, drop)['state'] == 'clash'
liked = lambda ids: any(x and (agree.share(TOPS_, x[0], x[1]) or 0) >= agree.MOST for x in map(listed, ids))   # most top players take one of these: it pays for something else only when nothing better can
# what makes or keeps a resource these numbers count as up: Path of Building would go on counting it after the passive is gone
EXPOLINE = r'exposure[^;]*does not expire|(apply|applies|inflict)[^;]*exposure'
FEEDS = [re.compile(t, re.I) for f, t in (('multiplierRage', r'gain \d+ rage|rage (on|when|per second)|rage decay|loss of rage|lose rage'), ('useFrenzyCharges', r'(gain|generate|chance)[^;]*frenzy charge|frenzy charge duration'), ('usePowerCharges', r'(gain|generate|chance)[^;]*power charge|power charge duration'),
         ('useEnduranceCharges', r'(gain|generate|chance)[^;]*endurance charge|endurance charge duration'), ('conditionEnemyShocked', r'extra lightning damage|shock|elemental ailment|non-damaging ailments'), ('conditionEnemyFireExposure', EXPOLINE), ('conditionEnemyColdExposure', EXPOLINE), ('conditionEnemyLightningExposure', EXPOLINE), ('conditionSurrounded', r'(count|considered)[^;]*surrounded|require[^;]*surrounded')) if f in KEEP or CFG.get(f)]
feeds = lambda i: any(rx.search(' '.join(str(t).split())) for rx in FEEDS for t in node(i).get('stats') or [])
plain = lambda i: not (nname(i) in ROOTS or feeds(i) or node(i).get('ascendancyName') or node(i).get('isFreeAllocate') or node(i).get('isJewelSocket') or node(i).get('classesStart') or node(i).get('isAscendancyStart') or node(i).get('isKeystone'))
def reach(path):
    p = set(path); t = {n for q in p for n in ADJ.get(q, ()) if n in set(spec) and n not in p}
    return not t or bool(t & main)
def passives():
    seen = set()
    for f, k, top in (('nodes_dps', 'dps', 6), ('nodes_ehp', 'ehp', 5)):
        c = 0
        for u in J(f).get('upgrades') or []:
            ids = u.get('path_node_ids') or []
            if not ids or not reach(ids) or u['name'] in seen or len(ids) > 7 or c >= top or any(not TP.open(i, set(spec)) for i in ids): continue   # never through a passive that is still locked
            seen.add(u['name']); c += 1
            META['node_' + str(u['node_id'])] = dict(key='node_' + str(u['node_id']), kind='passive', name=u['name'], ids=ids, stats=u['stats'], side=k)
passives()
LOCKED = []   # keys of the locked passives, best version still to be picked
def locked():
    """what poe2brain's search never offers: passives that open once others are taken (the small ones on the way in can go afterwards),
    and notables whose line Path of Building cannot read for this skill"""
    now = set(spec); mine = {n for m in META.values() if m['kind'] == 'passive' for n in m['ids']}
    for i in sorted(TP.lock):
        if i in now or node(i).get('ascendancyName'): continue
        u = TP.unlock(main, i) if not TP.open(i, now) else None; ids = u['keep'] if u else TP.path(main, i, extra={i}) if TP.open(i, now) else None
        if not ids or len(ids) > LOCKCAP or not node(i).get('isNotable') or not reach(ids): continue
        nd = [n for n in (u['needs'] if u else []) + [i] if n in ids]; k = 'lock_%d' % i; LOCKED.append(k)
        META[k] = dict(key=k, kind='passive', name=nname(i), ids=ids, temp=(u or {}).get('temp') or [], needs=[n for n in nd if n != i], node=i, side='dps',
                       stats=[s for n in nd for s in node(n).get('stats') or []])
    for i in sorted(TP.n):
        s = node(i).get('stats') or []
        if i in now or i in mine or i in TP.lock or not node(i).get('isNotable') or node(i).get('ascendancyName') or not any(treepath.readable(l, TEXT) for x_ in s for l in str(x_).split('\n')): continue
        ids = TP.path(main, i)
        if ids and len(ids) <= 7 and reach(ids): META['node_%d' % i] = dict(key='node_%d' % i, kind='passive', name=nname(i), ids=ids, stats=s, side='dps')
locked()
KEYS = []
def keystones():
    """keystones change how a build works, so no search by gain per point offers them. Each one within reach is measured like a notable"""
    now = set(spec)
    for i in sorted(TP.n):
        if not node(i).get('isKeystone') or i in now or node(i).get('ascendancyName'): continue
        ids = TP.path(main, i)
        if ids and len(ids) <= 7 and reach(ids): KEYS.append(nname(i)); META['node_%d' % i] = dict(key='node_%d' % i, kind='passive', name=nname(i), ids=ids, stats=node(i).get('stats') or [], side='dps', keystone=True)
keystones()
def popular():
    """the notables most top players take and you do not, where the way to them is short enough"""
    for n, p in agree.shares(TOPB).items():
        i = int(n)
        if p < agree.FEW or i in set(spec) or 'node_%d' % i in META or not node(i).get('isNotable'): continue
        ids = TP.path(main, i)
        if ids and len(ids) <= 7 and reach(ids): META['node_%d' % i] = dict(key='node_%d' % i, kind='passive', name=nname(i), ids=ids, stats=node(i).get('stats') or [], side='dps', top=p)
popular()
def wide():
    """while mapping: notables that widen the main skill. A search by boss DPS never offers them"""
    if not WC: return
    pk = (VAL.get('base') or {}).get('pack') or {}; now, L = set(spec), []
    ask = [w for w, on in ((r'area of effect(?! of curses)', pk.get('area')), (r'additional projectile|projectiles? (?:pierce|have .*pierce)|fork', pk.get('proj')), (r'chain an additional|chain .*additional time', pk.get('proj') or pk.get('chain'))) if on]
    if not ask: return
    for i in sorted(TP.n):
        s = ' '.join(map(str, node(i).get('stats') or []))
        if i in now or 'node_%d' % i in META or not node(i).get('isNotable') or node(i).get('ascendancyName') or not re.search('|'.join(ask), s, re.I) or re.search(r'reduced area of effect|less area', s, re.I): continue
        ids = TP.path(main, i)
        if ids and len(ids) <= 6 and reach(ids): L.append((len(ids), i, ids))
    for _, i, ids in sorted(L)[:6]: META['node_%d' % i] = dict(key='node_%d' % i, kind='passive', name=nname(i), ids=ids, stats=node(i).get('stats') or [], side='dps', wide=True)
def leaves():
    """chains at the tree's ends, up to 4 nodes, that can go without cutting anything off"""
    out = []; deg = lambda i, gone: len([n for n in ADJ.get(i, ()) if n in main and n not in gone])
    for i in sorted(main):
        if not plain(i) or deg(i, ()) != 1 or i not in ADJ: continue
        chain, gone, cur = [i], {i}, i
        while len(chain) < 4:
            nx = [n for n in ADJ.get(cur, ()) if n in main and n not in gone]
            if len(nx) != 1 or not plain(nx[0]) or deg(nx[0], gone) != 1: break
            cur = nx[0]; chain.append(cur); gone.add(cur)
        out.append(chain)
    # and the ones inside a loop: small passives the tree holds together without, such as an old way in to a locked passive
    st = TP.start(set(spec)); ws_ = [main | {int(i) for i in ids.split(',') if i} for ids in re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', X)] or [main]; full = [TP.reach(w, st) for w in ws_]; loops = []
    for i in sorted(main):
        if plain(i) and not node(i).get('isNotable') and deg(i, ()) > 1 and all(TP.reach(w - {i}, st) >= f - {i} for w, f in zip(ws_, full)): loops.append([i])
    return out[:16] + loops[:8]
PN = [m for m in META.values() if m['kind'] == 'passive']
def swaps():
    """Brutality halves elemental damage, so a passive that adds some is measured with it swapped too"""
    cur = [c['name'] for c in SG.get('current_support_impacts') or []]; old = next((c for c in cur if re.search(r'Brutality', c)), None)
    M_ = [m for m in PN if re.search(r'Extra (Fire|Cold|Lightning) Damage|Elemental Damage', ' '.join(treepath.lines_for(m['stats'], TEXT)))]
    if not old or old in ROOTS or not M_: return []
    names = [n for n in ['Heightened Charges'] * bool(re.search(r'Charge', TEXT)) + ['Rapid Attacks II', 'Elemental Armament II'] if n not in cur and not any(c.split(' ')[0] == n.split(' ')[0] for c in cur)]
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'gemxml.py')] + names, capture_output=True, text=True, encoding='utf-8', errors='replace')
    try: xm = json.loads(r.stdout[r.stdout.index('{'):])
    except ValueError: return []
    return [(m, old, n, xm[n]) for m in M_ for n in names if xm.get(n)]
NEEDPAY = [m for m in PN if len(m['ids']) > LV]
CH = leaves() if PN else []
for m in PN:
    if len(m['ids']) <= LV: steps_all.append({'key': m['key'], 'alloc': m['ids'], 'points_from': 'levels'})
ALT = {}
for m, old_, new_, xml_ in swaps():   # measured beside the plain version; the better one stays
    k = m['key'] + '+' + re.sub(r'\W+', '_', new_.lower()); META[k] = dict(m, key=k, swap=[old_, new_], xml=xml_); ALT.setdefault(m['key'], []).append(k); PN.append(META[k])
    if len(m['ids']) <= LV: steps_all.append({'key': k, 'alloc': m['ids'], 'points_from': 'levels', 'gem_swap': [old_, new_], 'gem_xml': xml_})
    else: NEEDPAY.append(META[k])
for n, ch in enumerate(CH): steps_all.append({'key': 'drop_%d' % n, 'dealloc': ch}); META['drop_%d' % n] = dict(key='drop_%d' % n, kind='drop', ids=ch)
rs = J('respec_dps').get('improved') or {}
ST0 = wsets.State(X, wsets.Tree(TR, X))
def over(c): return ST0.apply(c)[0].pool() - ST0.pool()   # points a change costs, as the game counts them (wsets.py)
if rs.get('added') and rs.get('removed') and len(rs['added']) <= len(rs['removed']) and not any(feeds(i) for i in rs['removed']) and over({'alloc': rs['added'], 'dealloc': rs['removed']}) <= 0: add('respec', {'alloc': rs['added'], 'dealloc': rs['removed']}, kind='respec', ids=rs['added'], drop=rs['removed'], name=', '.join(dict.fromkeys(map(nname, rs['added']))))

# ---------- weapon sets: passives that only work while one set is out ----------
# Points used are the main tree plus the largest set, so a set with fewer passives has points open. The main skill's set competes
# with everything else and is stacked into the plan. The other sets are used for a moment (a warcry, a parry), so theirs are shown
# as rows of their own and never counted in the plan's numbers.
SETS = wsets.group_sets(X); MS = wsets.active_set(X, G); SETNUMS = [n for n in range(1, ST0.count + 1)] if any(ST0.ws.values()) else []
SKIN = lambda n: [g['gem'] for g in SETS.values() if g['on'] and not g['sourced'] and g['gem'] and n in g['sets']]   # skills used in that set
RAW = {}   # weapon set -> {passive id: [damage %, EHP %, emotions, name, stats]}, every notable by itself
def ranked(n, xml, grp):
    """{passive id: what each notable alone is worth while weapon set n is out}: one quick run for damage and one for EHP"""
    slot = 'wsr%d_%s' % (n, str(time.time_ns())[-6:]); out = {}
    if subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'fresh.py'), P2, xml, slot, str(grp)], capture_output=True).returncode: return out
    for st, w in (('FullDPS', WD), ('TotalEHP', WE)):
        q = subprocess.run([P2, 'pob', 'nodes', '--slot', slot, '--mode', 'anoint', '--stat', st, '--top', '400', '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
        try: L = json.loads(q.stdout).get('upgrades') or []
        except ValueError: L = []
        for u in L: RAW.setdefault(n, {}).setdefault(int(u['node_id']), [0, 0, u.get('anoint_emotions') or [], u.get('name') or '', u.get('stats') or []])[0 if st == 'FullDPS' else 1] = u.get('single_node_pct') or 0
        for u in L: out[int(u['node_id'])] = out.get(int(u['node_id']), 0) + w * (u.get('single_node_pct') or 0)
    return out
def small(near, most=8):
    """the single passives one step away, one of each kind, those most like what the player already takes first"""
    mine = [t for i in ST0.core | ST0.ws[MS] for t in node(i).get('stats') or []]; like = {}
    for t in mine: like[norm(t)] = like.get(norm(t), 0) + 1
    seen, out = set(), []
    for path, i in near:
        t = tuple(sorted(map(norm, node(i).get('stats') or [])))
        if len(path) > 1 or not t or t in seen or node(i).get('isAttribute'): continue
        seen.add(t); out.append((-max(like.get(x, 0) for x in t), path, i))
    return [(p, i) for _, p, i in sorted(out, key=lambda q: q[0])][:most]
SETCAND, SETNEAR = [], {}
def setcands():
    if MS not in SETNUMS or ST0.used(MS) == 0 and ST0.room(MS) == 0: return
    near = SETNEAR[MS] = ST0.near(MS, 6); worth = ranked(MS, XML, G); room = ST0.room(MS); L = []
    for path, i in near:
        if node(i).get('isNotable') and worth.get(i, 0) > 1 and nname(i) not in ROOTS: L.append((worth[i] / max(1, len(path) - room), path, i))
    pick = [(p, i) for _, p, i in sorted(L, key=lambda q: -q[0])[:6]] + (small(near) if room else [])
    for path, i in pick:
        k = 'set%d_%d' % (MS, i)
        if k not in META: META[k] = dict(key=k, kind='passive', name=nname(i), ids=path, stats=node(i).get('stats') or [], side='set', set=MS, node=i); SETCAND.append(META[k])
    for m in SETCAND:
        if len(m['ids']) <= room: steps_all.append({'key': m['key'], 'set': MS, 'alloc': m['ids']})
    if any(len(m['ids']) > room for m in SETCAND):
        ends_ = [ch[:next((j for j, i in enumerate(ch) if not plain(i)), len(ch))] for ch in ST0.ends(MS)]
        for n, ch in enumerate(c for c in ends_ if c): steps_all.append({'key': 'drop_s%d' % n, 'dealloc': ch}); META['drop_s%d' % n] = dict(key='drop_s%d' % n, kind='drop', ids=ch, set=MS)
        if not CH:   # nothing on the main tree was tried as payment yet
            for n, ch in enumerate(leaves()): steps_all.append({'key': 'drop_%d' % n, 'dealloc': ch}); META['drop_%d' % n] = dict(key='drop_%d' % n, kind='drop', ids=ch)
setcands()

# ---------- anoints: a notable on the amulet, for three emotions and no points ----------
# The passive searches above rank by gain per point walked, so a strong notable far away never shows there. Fervour was missed that way (26 Dec 2026).
CUR = load(H.get('cur_prices') or os.path.join(KIT, 'cr_prices.json'), {}) or {}; EMO = CUR.get('prices') or {}; DIVEX = CUR.get('divine_ex') or 0
def emo_price(L):
    """what the emotions cost in divines, or None when one has no price"""
    p = [EMO.get(e) for e in L]; return round(sum(p) / DIVEX, 2) if L and DIVEX and all(v is not None for v in p) else None
def anoints():
    it = ITEMS.get('Amulet')
    if not it: return
    if MS not in RAW: ranked(MS, XML, G)
    was = next((m[1].strip() for l in it['lines'] for m in [re.search(r'Allocates ([^{}<]+)$', html.unescape(l))] if m), None)
    if was and was in ROOTS: return   # it makes a condition these numbers count
    last = next((html.unescape(l) for l in reversed(it['lines']) if re.search(r'\d', l) and not re.match(r'[A-Z][A-Za-z ]+: ', l)), None)
    have = set(spec); C = []
    for i, (d, e, em, name, stats) in RAW.get(MS, {}).items():
        p = emo_price(em)
        if i in have or name == was or p is None or p > max(1, BUD * .3) or d < -5 or e < -10: continue
        C.append((WD * d + WE * e, d, e, p, em, name, stats, i))
    pick = [max(C, key=k, default=None) for k in (lambda c: c[0], lambda c: c[1], lambda c: c[2])] + sorted(C, reverse=True)[:4] + sorted((c for c in C if c[3] <= 1), reverse=True)[:3]
    for c in pick:
        if not c or c[0] < 1 or not (was or last): continue
        _, d, e, p, em, name, stats, i = c
        add('anoint_%d' % i, {'slot': 'Amulet', 'replace': [['Allocates ' + was, 'Allocates ' + name] if was else [last, last + '\nAllocates ' + name]]}, kind='anoint', name=name, old=was or '', price=p, emo=em, stats=stats)
anoints()

# ---------- charms and flasks ----------
# They only do something while they last, so what one gives is measured as if it were up and always said that way: it never counts
# toward the plan's numbers. What Path of Building cannot score (an ailment stopped, life recovered) is judged from the game's own data.
FL = {}
for m in re.finditer(r'name = "([^"]+)",\s*type = "(Charm|Flask)",(.*?)\n\}', rd(os.path.join(POB, 'Bases', 'flask.lua')) if os.path.exists(os.path.join(POB, 'Bases', 'flask.lua')) else '', re.S):
    b = m.group(3); n_ = lambda k: float((re.search(r'\b%s = ([\d.]+)' % k, b) or (0, 0))[1])
    FL[m.group(1)] = {'type': m.group(2), 'when': (re.search(r'implicit = "Used when ([^"]*)"', b) or ('', ''))[1], 'buff': (re.search(r'buff = \{ "([^"]*)"', b) or ('', ''))[1], 'life': n_('life'), 'mana': n_('mana'), 'secs': n_('duration'), 'use': n_('chargesUsed'), 'max': n_('chargesMax'), 'req': n_('level')}
GUARD = sorted(((int(l), t) for t, l in re.findall(r'"(Also grants \([\d-]+\) Guard)".*?level = (\d+)', rd(os.path.join(POB, 'ModCharm.lua')) if os.path.exists(os.path.join(POB, 'ModCharm.lua')) else '')), reverse=True)
fbase = lambda it: max((n for n in FL if n in it['base'] or n in it['name']), key=len, default=None)
UPS, FSEEN = {}, {}   # worn slot -> the key it was measured under while up; slot -> what is known about it
CHARM_FOR = [('Thawing Charm', 'Freeze', 'froze', 'A Freeze leaves you standing still in front of whatever froze you'), ('Stone Charm', 'Stun', 'stun', 'A Stun stops you mid-fight, often just before the next hit'),
             ('Silver Charm', 'Slows', 'slow', 'Slows are common in maps and in boss fights'), ('Staunching Charm', 'Bleeding', 'bleed', 'Bleeding keeps hurting while you move'), ('Grounding Charm', 'Shock', 'shock', 'Shock makes every hit on you bigger')]
def immune(what):
    """what on the build already stops it for good (not a charm), or ''"""
    rx = re.compile({'Freeze': r'(immune to freeze|cannot be frozen)', 'Stun': r'cannot be (light )?stunned', 'Slows': r'unaffected by slows', 'Bleeding': r'(immune to bleeding|bleeding cannot be inflicted on you)', 'Shock': r'(immune to shock|cannot be shocked)', 'Ignite': r'(immune to ignite|cannot be ignited)', 'Poison': r'(immune to poison|cannot be poisoned)'}.get(what, r'$^') + r'(?! (while|if|when|during|for|unless))', re.I)
    for sl, it in ITEMS.items():
        if not re.match(r'(Charm|Flask)', sl) and any(rx.search(re.sub(r'\{[^}]*\}', '', l)) for l in it['lines']): return it['name']
    return next((nname(i) for i in main if any(rx.search(t) for t in node(i).get('stats') or [])), '')
def rolled(l):
    """the number on a worn line: Path of Building writes the range and where in it the roll sits"""
    at_ = re.search(r'\{range:([\d.]+)\}', l); t = re.sub(r'\{[^}]*\}', '', l); return (nums(mid(t, float(at_.group(1)) if at_ else .5)) or [0])[0]
def charm_slots():
    b = ITEMS.get('Belt'); n = 0
    if b:
        m = re.search(r'Has (\d) Charm Slots?', '\n'.join(b['lines'])) or re.search(r'^Charm Slots: (\d)', '\n'.join(b['lines']), re.M); n = int(m.group(1)) if m else 1
        if '+1 Charm Slot' in html.unescape(X): n += 1
    return min(3, max([n] + [int(s[-1]) for s in ITEMS if re.match(r'Charm [1-3]$', s)]))
def guard(top=1):
    L = [t for l, t in GUARD if l <= TOP]; return mid(L[min(top, len(L) - 1)]) if L else None
def charms():
    host = next((s for s in ('Ring 1', 'Ring 2', 'Amulet', 'Belt', 'Boots', 'Gloves', 'Helmet', 'Body Armour') if s in ITEMS and ITEMS[s]['rarity'] in ('RARE', 'MAGIC')), None)
    last = next((html.unescape(l) for l in reversed(ITEMS[host]['lines']) if re.search(r'\d', l) and not re.match(r'[A-Z][A-Za-z ]+: ', l)), None) if host else None
    during = lambda L: [re.sub(r'^Grants (?=Onslaught)', '', re.sub(r',? ?during (its |the )?effect$', '', re.sub(r'\{[^}]*\}', '', l), flags=re.I)).strip() for l in L if re.search(r'during (its |the )?effect$', l, re.I)]
    def up(key, mods):   # the effect as a stat on an item that is worn: Path of Building's own switch for charms does nothing in this engine
        if last and mods: add(key, {'slot': host, 'replace': [[last, last + '\n' + '\n'.join(mods)]]}, kind='up'); return key
    worn = {s: ITEMS[s] for s in ITEMS if re.match(r'(Charm [1-3]|Flask [12])$', s)}
    for s, it in worn.items():
        b = fbase(it); f = FL.get(b)
        if not f: continue
        mods = during(html.unescape(l) for l in it['lines']) + ([f['buff']] if 'Resistance' in f['buff'] else [])
        g = next((rolled(l) for l in it['lines'] if re.search(r'Also grants .*Guard', l)), 0); FSEEN[s] = {'base': b, 'f': f, 'guard': g, 'plain': it['rarity'] == 'NORMAL'}
        UPS[s] = up('up_' + s.replace(' ', '').lower(), mods)
    n = charm_slots(); have = {FSEEN[s]['base'] for s in FSEEN}; open_ = ['Charm %d' % i for i in range(1, n + 1) if 'Charm %d' % i not in worn]; rows_ = 0
    dead = [(s, w, immune(w)) for s in FSEEN for b, w, *_ in CHARM_FOR + [('Dousing Charm', 'Ignite'), ('Antidote Charm', 'Poison')] if FSEEN[s]['base'] == b and ITEMS[s]['rarity'] != 'UNIQUE' and immune(w)]
    for s, w, by in dead: FSEEN[s]['dead'] = (w, by)
    # a slot with nothing in it, or a charm for something that cannot happen to you: the most useful trigger you do not cover yet
    for s in open_ + [d[0] for d in dead]:
        pick = next((c for c in CHARM_FOR if c[0] not in have and FL.get(c[0]) and FL[c[0]]['req'] <= (LEVEL or 100) and not immune(c[1])), None)
        if not pick or rows_ >= 2: break
        have.add(pick[0]); rows_ += 1; g = guard(); f = FL[pick[0]]
        add('util_' + s.replace(' ', '').lower(), {'slot': s, 'item': 'Rarity: MAGIC\n%s\nImplicits: 1\nUsed when %s%s' % (pick[0], f['when'], '\n' + g if g else '')}, kind='util', slot=s, name=pick[0], what=pick[1], text=pick[3], guard=g, f=f, had=ITEMS[s]['name'] if s in worn else '', dead=FSEEN.get(s, {}).get('dead'))
    # flasks: the best base the level allows, or one where there is none
    for kind, sl in (('life', 'Flask 1'), ('mana', 'Flask 2')):
        if kind == 'life' and (load_.get('life') or 2) <= 1: continue   # Chaos Inoculation: there is no Life to recover, and a better life flask was advice (31 Dec 2026)
        mine = [s for s in FSEEN if FSEEN[s]['f'][kind]]; best = max((b for b, f in FL.items() if f['type'] == 'Flask' and f[kind] and f['req'] <= (LEVEL or 100) and b.endswith('Flask') and kind.title() in b), key=lambda b: FL[b][kind], default=None)
        if not best: continue
        s = mine[0] if mine else sl
        if mine and (ITEMS[s]['rarity'] == 'UNIQUE' or FSEEN[s]['f'][kind] >= .85 * FL[best][kind]): FSEEN[s]['top'] = FSEEN[s]['base'] == best; continue
        if not mine and (sl in worn or kind == 'mana' and load_.get('mana_sustainable') is not False): continue   # a mana flask is only advice when Mana runs dry
        add('util_' + kind, {'slot': s, 'item': 'Rarity: MAGIC\n%s' % best}, kind='util', slot=s, name=best, flask=kind, f=FL[best], was=FSEEN[s] if mine else None, had=ITEMS[s]['name'] if mine else '')
    # unique charms with an effect Path of Building can score while it is up
    for name, t in UTEXT.items():
        L = t.split('\n'); b = L[1].strip() if len(L) > 1 else ''; pr = (UP.get(name) or {}).get('div')
        if FL.get(b, {}).get('type') != 'Charm' or pr is None or not BUD or pr > BUD * .3 or FL[b]['req'] > (LEVEL or 100) or any(i['name'] == name for i in worn.values()): continue
        k = up('up_' + re.sub(r'\W+', '_', name.lower()), during(l for l in L if not re.match(r'\{variant', l)))
        if not k: continue
        same = next((s for s in FSEEN if FSEEN[s]['base'] == b and ITEMS[s]['rarity'] != 'UNIQUE'), None)   # the same base keeps the trigger you already rely on
        s = same or (open_[-1] if open_ else None)
        if s: add('charm_' + re.sub(r'\W+', '_', name.lower()), {'slot': s, 'item': 'Rarity: UNIQUE\n' + t}, kind='util', slot=s, name=name, price=pr, f=FL[b], up=k, had=ITEMS[s]['name'] if s in worn else '')
charms()

# ---------- measure every candidate on the boss setup ----------
def measure(plan, out, xml=None):
    pj, mj = os.path.join(OUTD, out + '_plan.json'), os.path.join(OUTD, out + '.json'); json.dump(plan, open(pj, 'w', encoding='utf-8'), ensure_ascii=False)
    r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'stack_plan.py'), '--poe2', P2, '--xml', xml or XML, '--plan', pj, '--out', mj, '--tree', TREE], capture_output=True, text=True, encoding='utf-8', errors='replace', env=ENV)
    if r.returncode: sys.exit('measuring the choices failed: ' + (r.stdout[-300:] + r.stderr[-900:]))
    return load(mj)
# ---------- what the list used to leave out: runes, jewels, Spirit buffs, the other skills, choices, quality (gaps.py) ----------
CHECK = {}   # area -> [state, note]: found (there is a row), none (checked, nothing better), skipped (not checked). The page shows them all
def checked(area, state, note): CHECK[area] = [state, note]
GEMDB = gaps.gem_list(POB); SALE = load(os.path.join(KIT, 'gems_db.json'), {}) or {}; GROUPS = gaps.skill_groups(X); PRICE = lambda n: round(EMO[n] / DIVEX, 3) if EMO.get(n) is not None and DIVEX else None
MG = next((g for g in GROUPS if g[0] == G), None); MGEM = gaps.main_gem(MG[1], MG[2]) if MG else ''; WTYPE = next((ITEMS[s]['type'] for s in ('Weapon 1', 'Weapon 2') if s in ITEMS and ITEMS[s]['type']), '')
WORDS = ' '.join([TEXT, WTYPE, load_.get('main_skill') or ''] + [ITEMS[s]['type'] for s in ('Weapon 1', 'Weapon 2') if s in ITEMS] + [n + ' ' + (GEMDB.get(n) or {}).get('tags', '') for g in GROUPS for n in [gaps.attr(t, 'nameSpec') for t in re.findall(r'<Gem [^>]*>', g[2])]]).lower()
JMODS = [m for m in gaps.jewel_mods(POB) if all(gaps.about(l, WORDS) and not gaps.DULL.search(l) for l in m['lines'])]; RUNES = gaps.runes(POB); VAL = {}
def rune_pool(slot):
    it = ITEMS[slot]; return [r for t in gaps.rune_types(it['type']) for r in RUNES.get(t, []) if r['level'] <= (LEVEL or 100) and (r['unique'] or it['rarity'] != 'UNIQUE') and (r['corrupted'] or not it['corrupted'])]
RSLOTS = {s: gaps.worn_runes(ITEMS[s], [r for t in gaps.rune_types(ITEMS[s]['type']) for r in RUNES.get(t, [])]) for s in WORN if gaps.sockets(ITEMS[s])}
def body_of(slot):   # the item as it stands in the build file, for a change to its text
    i = next((re.search(r'itemId="(\d+)"', t)[1] for t in re.findall(r'<Slot [^>]*>', iset.group(1) if iset else X) if html.unescape((re.search(r'name="([^"]*)"', t) or ['', ''])[1]) == slot and re.search(r'itemId="(\d+)"', t)), None)
    m = re.search(r'<Item id="%s"[^>]*>.*?</Item>' % i, X, re.S) if i else None; return m and m.group(0)
def runed(slot, rs):
    """the change to the build file that puts these runes in the item, everything else left as it is"""
    b = body_of(slot); it = ITEMS[slot]; rs = [gaps.stronger(r, gaps.augment(it)) for r in rs]; old = gaps.rune_lines(it); new = ['{enchant}{rune}' + html.escape(l, quote=False) for l in gaps.total(rs, 'lines')] + ['{enchant}{rune}Bonded: ' + html.escape(l, quote=False) for l in gaps.total(rs, 'bonded')]
    im = re.search(r'\n\s*Implicits: (\d+)', b or ''); n = b
    if not im: return None
    for l in old: n = n.replace('\n' + re.search(r'\n([ \t]*)' + re.escape(l), n)[1] + l, '', 1) if re.search(r'\n([ \t]*)' + re.escape(l), n) else n
    if '{rune}' in n: return None
    n = re.sub(r'\n[ \t]*Rune: [^\n]*', '', n)   # Path of Building would build the runes from these names again (an empty socket says "Rune: None") and drop the new lines
    n = re.sub(r'\s*<ModRange [^>]*/>', '', n)   # they go by line number, which this moves; every line says its own roll as well
    return [[b, n.replace(im.group(0), re.sub(r'\d+$', str(int(im.group(1)) - len(old) + len(new)), im.group(0)) + ''.join('\n' + l for l in new), 1)]]
JSOCK = {int(n): i for i, n in re.findall(r'<Socket [^>]*itemId="(\d+)"[^>]*nodeId="(\d+)"', X)}
CORR = gaps.corruptions(POB); LIMBS = gaps.limbs(POB); HEART = gaps.heart_mods(POB); AFF = gaps.affinities(POB); PSD = "Pale Sovereign's Demand"
MNAME = gaps.attr(MGEM, 'nameSpec'); useful = lambda l: gaps.about(l, WORDS) and not gaps.DULL.search(l)
SWAPS = [s for s in ITEMS if s.startswith('Weapon') and s not in WORN]; set_of = lambda s: 2 if s.endswith('Swap') else int((re.search(r'Set (\d)', s) or [0, 1])[1])   # the weapons of the other sets
OWNAFF = [m[1] for i in JSOCK.values() for m in re.finditer(r'Grants ((?:Lesser|Moderate|Greater) \w+ Affinity)', bodies.get(i) or '')]
def more_questions(ask, line, lv, have):
    """corruptions, body parts, unique jewels, skills beside and in place of the main one, and the weapons of the other sets"""
    for s in WORN:
        if ITEMS[s]['corrupted']: continue
        for c in CORR:
            if not gaps.can_have(c, ITEMS[s]['tags']) or not useful(c['lines'][0]) or 'Spirit' in c['lines'][0]: continue
            if gaps.is_local(c, ITEMS[s]['tags']):
                t = gaps.with_enchant(body_of(s), [gaps.mid(l) for l in c['lines']])
                if t: ask.append({'key': 'cl_%s_%s' % (s, c['id']), 'sub': t})
            else: line(c['lines'])
    for l in LIMBS:
        if useful(l['line']): line([l['line']])
    for h in HEART:
        if useful(h['lines'][0]): line(h['lines'])
    if MNAME: line(['+2 to Level of all %s Skills' % MNAME])
    own = next((bodies[i] for i in JSOCK.values() if PSD in html.unescape(bodies.get(i) or '')), None)
    if own:   # one Lesser, one Moderate and one Greater: each swapped for the others of its kind
        for n, L in AFF.items():
            k = n.split()[0]; old = next((o for o in OWNAFF if o.startswith(k)), None)
            if old and n not in OWNAFF and any(useful(l) for l in L[:3]): ask.append({'key': 'aff_' + n, 'sub': [[own, own.replace('Grants ' + old, 'Grants ' + n, 1)]]})
    for n in gaps.helpers(GEMDB, SALE, have, WTYPE, treepath.skill_text): ask.append({'key': 'sk_' + n, 'skill': '<Skill enabled="true" includeInFullDPS="nil" label="" mainActiveSkill="1" mainActiveSkillCalcs="1">%s</Skill>' % gaps.gem_xml(n, GEMDB[n], min(20, lv))})
    A = {}
    for k, d in TOPD.items():
        if k.startswith(ASCN + '|') and k != '%s|%s' % (ASCN, MNAME): A[k.split('|')[1]] = d.get('n') or 0
    for n in sorted(A, key=lambda n: -A[n])[:6]:
        if MGEM and n in GEMDB and not GEMDB[n]['support'] and (not GEMDB[n]['weapons'] or 'Any' in GEMDB[n]['weapons'] or WTYPE in GEMDB[n]['weapons']): ask.append({'key': 'alt_' + n, 'sub': [[MGEM, gaps.as_main(MGEM, n, GEMDB[n])]]})
    for n in sorted({set_of(s) for s in SWAPS} - {MS or 1}):
        ask.append({'key': 'ws_%d' % n, 'wset': n})
        for s in [s for s in SWAPS if set_of(s) == n and gaps.sockets(ITEMS[s]) and not gaps.rune_lines(ITEMS[s])][:1]:
            for r in rune_pool(s):
                if PRICE(r['name']) is None or PRICE(r['name']) > max(.5, BUD * .05) or not all(useful(l) for l in r['lines']): continue
                c = runed(s, [r])
                if c: ask.append({'key': 'wr_%s_%s' % (s, r['name']), 'wset': n, 'sub': c})
def gap_round():
    """the small questions: what one line, one rune taken out, one buff or one support is worth here"""
    ask, seen = [], {}
    def line(L):
        k = tuple(gaps.mid(l) for l in L)
        if k not in seen: seen[k] = 'v%d' % len(seen); ask.append({'key': seen[k], 'lines': list(k)})
        return seen[k]
    for m in JMODS: m['ask'] = line(m['lines'])
    for s, w in RSLOTS.items():
        if w is None: continue
        same = {}
        for r in rune_pool(s):   # of runes that differ only in how strong they are, the strongest
            k = (r['local'], tuple(gaps.shape(l) for l in r['lines'])); q = same.get(k)
            if PRICE(r['name']) is None or PRICE(r['name']) > max(.5, BUD * .15) or not all(gaps.about(l, WORDS) and not gaps.DULL.search(l) for l in r['lines']) or r['local'] and not gaps.LOCAL.search(' '.join(r['lines'])): continue
            if q is None or sum(map(sum, map(gaps.nums, r['lines']))) > sum(map(sum, map(gaps.nums, q['lines']))): same[k] = r
        META.setdefault('_runes', {})[s] = list(same.values())
        for r in same.values():
            if not r['local']: line(r['lines'])
        c = runed(s, w)   # the same runes put back by this script: has to measure like the build itself, or the item is left alone
        if c: ask.append({'key': 'same_' + s, 'sub': c})
        for n in range(len(w)):
            c = runed(s, w[:n] + w[n + 1:])
            if c: ask.append({'key': 'ro_%s_%d' % (s, n), 'sub': c})
        for r in same.values():
            if r['local'] and len(w) < gaps.sockets(ITEMS[s]) or r['local'] and w:
                c = runed(s, (w if len(w) < gaps.sockets(ITEMS[s]) else w[:-1]) + [r])
                if c: ask.append({'key': 'rl_%s_%s' % (s, r['name']), 'sub': c})
    lv = int(gaps.attr(MGEM, 'level') or 20); have = {gaps.attr(gaps.gem(g[2]), 'nameSpec') for g in GROUPS}
    for n in gaps.buffs(GEMDB, SALE, have, WTYPE): ask.append({'key': 'buff_' + n, 'skill': '<Skill enabled="true" includeInFullDPS="nil" label="" mainActiveSkill="1" mainActiveSkillCalcs="1">%s</Skill>' % gaps.gem_xml(n, GEMDB[n], min(20, lv))})
    own = [(g[0], gaps.attr(gaps.gem(g[2]), 'nameSpec'), g) for g in GROUPS if g[0] != G and 'source=' not in g[1] and 'enabled="false"' not in g[1] and (SALE.get(gaps.attr(gaps.gem(g[2]), 'nameSpec')) or {}).get('k') == 'spirit']
    for _, n, _g in own: ask.append({'key': 'off_' + n, 'skill_off': n})
    # a support that helps you wherever it sits: tried on one Spirit buff, the one with a socket free
    host = min(own, key=lambda o: len(re.findall(r'<Gem ', o[2][2])), default=None)
    if host:
        on = re.findall(r'<Gem ', host[2][2]); names = {gaps.attr(t, 'nameSpec') for g in GROUPS for t in re.findall(r'<Gem [^>]*>', g[2])}; C = {}
        for c in (J('sup_g%d' % host[0]).get('candidates') or []):
            n = c['name']; fam = c.get('gem_family') or n
            if n in names or n not in GEMDB or c.get('is_lineage') and ((LINP.get(n) is None) or LINP[n] > max(.5, BUD * .2)): continue
            if fam not in C or (c.get('support_tier') or 0) > (C[fam].get('support_tier') or 0): C[fam] = c
        last = [gaps.attr(t, 'nameSpec') for t in re.findall(r'<Gem [^>]*>', host[2][2])]
        for c in C.values():
            g = gaps.gem_xml(c['name'], GEMDB[c['name']], 1); ask.append({'key': 'bs_' + c['name'], 'other_gem': dict({'group': host[0]}, **({'add': g} if len(on) < 6 else {'swap': [last[-1], g]}))})
    META['_host'] = host; META['_own'] = own
    more_questions(ask, line, lv, have)
    r = measure({'skill_group': G, 'steps': [], 'alone': ask}, 'auto_gap'); VAL['base'] = r['base']; VAL['E'] = {a['key']: a for a in ask}; VAL['seen'] = seen
    VAL.update({q['key']: q for q in r['alone'] if 'error' not in q})
worth = lambda k: (WD * (VAL[k].get('dps_pct') or 0) + WE * (VAL[k].get('ehp_pct') or 0)) if k in VAL else 0
LINP = LINEAGE_
def gap_runes():
    for s in RSLOTS:
        q = VAL.get('same_' + s)
        if RSLOTS[s] and (not q or abs(q.get('dps_pct') or 0) > .1 or abs(q.get('ehp_pct') or 0) > .1): RSLOTS[s] = None
    n = tried = 0; bad = [s for s, w in RSLOTS.items() if w is None]; empty = []
    for s, w in RSLOTS.items():
        if w is None: continue
        free = gaps.sockets(ITEMS[s]) - len(w); C = []; empty += [s] * free
        out = [(0, None)] if free else [(worth('ro_%s_%d' % (s, i)), i) for i in range(len(w)) if 'ro_%s_%d' % (s, i) in VAL]
        if not out or ITEMS[s]['name'] in ROOTS and not free: continue
        for r in META['_runes'][s]:
            tried += 1
            if r['limit'] and any(q['name'] == r['name'] for v_ in RSLOTS.values() for q in v_ or []): continue   # you can only wear one of these
            loss, i = max(out, key=lambda t: t[0])
            if r['local']:
                k = 'rl_%s_%s' % (s, r['name']); v = worth(k) if k in VAL else 0; i = None if free else len(w) - 1
            else: v = worth(VAL['seen'].get(tuple(gaps.mid(l) for l in r['lines']))) + loss
            if v >= .8 and not (i is not None and w[i]['name'] == r['name']): C.append((v, r, i))
        for v, r, i in sorted(C, key=lambda t: -t[0])[:2]:
            c = runed(s, w + [r] if i is None else w[:i] + w[i + 1:] + [r])
            if c: add('rune_%s_%s' % (s.replace(' ', '_').lower(), re.sub(r'\W+', '_', r['name'].lower())), {'slot': s, 'sub': c}, kind='rune', slot=s, name=r['name'], old='' if i is None else w[i]['name'], lines=r['lines'], lost=[] if i is None else w[i]['lines'], price=PRICE(r['name']), flags=['charm slot'] if i is not None and any('Charm Slot' in l for l in w[i]['lines']) and any(q.startswith('Charm') for q in ITEMS) else []); n += 1
    t = '%d runes and soul cores were tried on your %d item%s with sockets. Ones that only help while mapping, or that Path of Building cannot score, were left out.' % (tried, len(RSLOTS) - len(bad), '' if len(RSLOTS) - len(bad) == 1 else 's')
    checked('runes', 'none' if RSLOTS else 'skipped', (t if RSLOTS else 'Nothing you wear has a rune socket in your build code.') + (' The runes in your %s could not be read, so those were not checked.' % ' and '.join(bad) if bad else ''))
    if bad and len(bad) == len(RSLOTS): CHECK['runes'][0] = 'skipped'
def gap_jewels():
    best = gaps.best_jewel(JMODS, lambda m: worth(m['ask'])); mine = [i for i in main if node(i).get('isJewelSocket')]; full = {n for n, i in JSOCK.items() if i != '0'}
    if not best or best[0] < .8: checked('jewels', 'none', '%d jewel mods were tried. No rare jewel would add 1%% or more.' % len(JMODS)); return
    text = gaps.jewel_text(best[1], best[2]); L = [gaps.mid(l) for m in best[2] for l in m['lines']]; base = dict(kind='jewel', name='%s jewel' % best[1], base=best[1], lines=L)
    for n in [i for i in mine if i not in full][:1]: add('jewel_%d' % n, {'jewel': {'node': n, 'text': text}, 'only': 'jewel_%d' % n}, ids=[], had='', **base)
    for n in [i for i in mine if i in full][:3]:
        t = bodies.get(JSOCK[n]) or ''; rar = (re.search(r'Rarity: (\w+)', t) or ['', ''])[1]; nm = html.unescape([l.strip() for l in t.split('\n') if l.strip()][1:2][0]) if len([l for l in t.split('\n') if l.strip()]) > 1 else 'your jewel'
        if nm in ROOTS: continue
        add('jewel_%d' % n, {'jewel': {'node': n, 'text': text}, 'only': 'jewel_%d' % n}, ids=[], had=nm, unique=rar == 'UNIQUE', **base)
    near = sorted((p for p in (TP.path(main, i) for i in TP.n if node(i).get('isJewelSocket') and i not in set(spec) and not node(i).get('ascendancyName')) if p and len(p) <= 6 and reach(p)), key=len)[:2]
    for p in near:
        k = 'jewel_%d' % p[-1]; e = {'jewel': {'node': p[-1], 'text': text}, 'alloc': p, 'only': k}; META[k] = dict(base, key=k, ids=p, had='', extra=e)
        if len(p) <= LV: steps_all.append(dict(e, key=k, points_from='levels'))
        else: NEEDPAY.append(META[k])
    checked('jewels', 'none', '%d jewel mods were tried, and the best four put together on a%s %s, in your sockets and in the nearest %d you do not have.' % (len(JMODS), 'n' * (best[1][:1] in 'AEIO'), best[1], len(near)))
SHORTS = 15   # Spirit a player can still find on an amulet, a jewel or a passive
# The code's buffs added up, from the Spirit module: Path of Building's own figure can read far too low on a build with two weapon sets
# (27 Dec 2026: 30 in use where the buffs came to 330 of 202), and a buff was then added to a build that had none to spare.
SPM = J('spirit'); SP_SUM = sum(x.get('total_reserved') or 0 for x in SPM.get('spirit_breakdown') or []); SP_CAP = SPM.get('capacity') or 0; SP_OVER = bool(SP_CAP) and SP_SUM > SP_CAP
# an import from the game knows which minions you have and not how many: one of each is counted, and the Spirit of the rest reads as free (31 Dec 2026: 300 of 479 on a build that surely uses it)
ONEEACH = MINION and max(0, SP_CAP - SP_SUM) >= 30 and (lambda L: bool(L) and all(gaps.attr(t, 'count') in ('', '1') for t in L))([t for g in GROUPS for t in re.findall(r'<Gem [^>]*>', g[2]) if 'skillMinion=' in t])
def gap_buffs():
    b = VAL['base']['spirit']; free = b[1] - b[0] if not SP_OVER else min(b[1] - b[0], SPM.get('unreserved_after') or 0); free = min(free, 0) if ONEEACH else free; own = [n for _, n, _g in META['_own']]; T = sorted((k for k in VAL if k.startswith('buff_') and worth(k) >= 1), key=lambda k: -worth(k)); n = 0; near = []
    if any(o.endswith(' Banner') for o in own):   # Path of Building plants every Banner at once, the game one: a second is worth nothing (27 Dec 2026)
        import banner, clears
        if sum(1 for o in own if o.endswith(' Banner')) >= banner.limit(clears.worn(X) + clears.taken(X, TREE)): T = [k for k in T if not k.endswith(' Banner')]
    for k in T[:6]:
        name = k[5:]; cost = VAL[k]['spirit'][0] - b[0]; e = {'skill': VAL['E'][k]['skill'], 'only': 'spirit'}
        if SP_OVER or free < 0: near.append((max(1, SP_SUM - SP_CAP if SP_OVER else -free), name, worth(k))); continue   # the code already holds more buffs than fit: what one more costs cannot be read, and none can be added (27 Dec 2026: one was, as a step of the plan)
        if cost <= max(0, free): add('buff_' + re.sub(r'\W+', '_', name.lower()), e, kind='buff', name=name, old='', cost=cost); n += 1; continue
        near.append((cost - free, name, worth(k)))
        if cost - free <= SHORTS: add('buff_%s_soon' % re.sub(r'\W+', '_', name.lower()), e, kind='buff', name=name, old='', cost=cost, short=cost - max(0, free), flags=['short of Spirit']); n += 1
        for o in sorted((o for o in own if o not in ROOTS and 'off_' + o in VAL and free + b[0] - VAL['off_' + o]['spirit'][0] >= cost), key=lambda o: -worth('off_' + o))[:1]:
            if worth(k) + worth('off_' + o) >= 1: add('buff_%s_for_%s' % tuple(re.sub(r'\W+', '_', q.lower()) for q in (name, o)), dict(e, skill_off=o), kind='buff', name=name, old=o, cost=cost, flags=['blind'] if abs(worth('off_' + o)) < .3 else []); n += 1   # Path of Building sees no change without it, which mostly means it cannot score it
    tried = sum(1 for k in VAL if k.startswith('buff_')); near.sort()
    checked('buffs', 'none', ('%d buffs were tried. Your code counts one of each minion, so how much Spirit is free is not known and none was counted on.' % tried if ONEEACH else '%d buffs were tried. You have %d of %d Spirit free.' % (tried, max(0, free), b[1])) + (' %s would add about %.0f%% but needs %d more Spirit than you have free.' % (near[0][1], near[0][2], near[0][0]) if near and not ONEEACH else ''))
def gap_others():
    host = META['_host']; b = VAL['base']['spirit']; free = 0 if ONEEACH else max(0, b[1] - b[0]); T = sorted((k for k in VAL if k.startswith('bs_') and worth(k) >= .8), key=lambda k: -worth(k)); short = []
    for k in T:
        cost = VAL[k]['spirit'][0] - b[0]
        if cost > free: short.append((k[3:], worth(k), cost - free)); continue
        if sum(1 for m in META.values() if isinstance(m, dict) and m.get('kind') == 'osup') < 3: add('osup_' + re.sub(r'\W+', '_', k[3:].lower()), dict({q: v for q, v in VAL['E'][k].items() if q != 'key'}, only='osup'), kind='osup', name=k[3:], host=host[1], swap=(VAL['E'][k]['other_gem'].get('swap') or [''])[0], cost=cost, price=LINP.get(k[3:]) or 0)
    tried = sum(1 for k in VAL if k.startswith('bs_')); rest = [gaps.attr(gaps.gem(g[2]), 'nameSpec') for g in GROUPS if 'source=' not in g[1] and g[0] != G and (not host or g[0] not in [o[0] for o in META['_own']])]
    checked('others', 'none' if tried else 'skipped', ('%d supports were tried on your Spirit buffs for what they do for your main skill.' % tried if tried else 'You have no Spirit buff to put one on.') + (' %s would help but needs %d more Spirit.' % (short[0][0], short[0][2]) if short else '')
            + (' The supports on %s only change that skill, so they were not tried.' % ' and '.join(rest[:3]) if rest else ''))
def lv_(l): return worth(VAL['seen'].get(tuple(gaps.mid(x) for x in l)))
def socket_for():
    """where a new jewel goes: an empty socket you have, or the nearest one with the passives on the way"""
    full = {n for n, i in JSOCK.items() if i != '0'}; free = [i for i in main if node(i).get('isJewelSocket') and i not in full]
    if free: return free[0], []
    near = sorted((p for p in (TP.path(main, i) for i in TP.n if node(i).get('isJewelSocket') and i not in set(spec) and not node(i).get('ascendancyName')) if p and len(p) <= 6 and reach(p)), key=len)
    return (near[0][-1], near[0]) if near else (None, [])
def gap_unique_jewels():
    n, path = socket_for(); worn = {html.unescape([l.strip() for l in b.split('\n') if l.strip()][1]) for i in JSOCK.values() for b in [bodies.get(i)] if b and len([l for l in b.split('\n') if l.strip()]) > 1}; C = []; said = []
    best = sorted((h for h in HEART if useful(h['lines'][0]) and lv_(h['lines']) > .3), key=lambda h: -lv_(h['lines']))[:2]
    if len(best) == 2: C.append(('Heart of the Well', 'Diamond', [l for h in best for l in h['lines']], sum(lv_(h['lines']) for h in best), 'It has four random mods, and these two are the best for you.'))
    pl = '+2 to Level of all %s Skills' % MNAME
    if MNAME and lv_([pl]) >= .8: C.append(('Prism of Belief', 'Diamond', [pl], lv_([pl]), 'It gives +1 to +3 to one random skill. Look for yours.'))
    an = sorted(((WD * d_ + WE * e_, nm) for i, (d_, e_, em, nm, st_) in (RAW.get(MS) or {}).items() if em and i not in set(spec) and nm not in ROOTS), reverse=True)[:2]
    if len(an) == 2 and an[0][0] + an[1][0] >= .8: C.append(('Megalomaniac', 'Diamond', ['Allocates ' + an[0][1], 'Allocates ' + an[1][1]], an[0][0] + an[1][0], 'It gives two or three random notables without the way to them.'))
    for nm, base, L, v, why in sorted(C, key=lambda c: -c[3]):
        pr = (UP.get(nm) or {}).get('div')
        if nm in worn: said.append(nm + ' is on your build'); continue
        if n is None or pr is not None and pr > BUD * .6: said.append('%s is over what one item may cost of your budget' % nm if n else 'no socket is near enough'); continue
        k = 'uj_' + re.sub(r'\W+', '_', nm.lower()); e = {'jewel': {'node': n, 'text': gaps.unique_jewel(nm, base, [gaps.mid(l) for l in L] + (['Corrupted'] if nm != 'Heart of the Well' else []))}, 'only': 'jewel_%d' % n}; m = dict(kind='ujewel', name=nm, base=base, lines=[gaps.mid(l) for l in L], ids=path, why=why, price=pr, flags=['random mods'])
        if path: e['alloc'] = path
        if not path: add(k, e, **m)
        elif len(path) <= LV: META[k] = dict(m, key=k); steps_all.append(dict(e, key=k, points_from='levels'))
        else: META[k] = dict(m, key=k, extra={q: v_ for q, v_ in e.items() if q != 'alloc'}); NEEDPAY.append(META[k])
    A = sorted((k for k in VAL if k.startswith('aff_') and worth(k) >= .8), key=lambda k: -worth(k))
    for k in A[:1]:
        new = k[4:]; old = next(o for o in OWNAFF if o.startswith(new.split()[0])); add('uj_affinity', dict({q: v_ for q, v_ in VAL['E'][k].items() if q != 'key'}), kind='ujewel', name=PSD, base='Diamond', lines=['Grants ' + new], old=old, ids=[], why='', price=(UP.get(PSD) or {}).get('div'), flags=['random mods'])
    t = sum(1 for k in VAL if k.startswith('aff_'))
    checked('unique_jewels', 'none', 'Heart of the Well, Prism of Belief and Megalomaniac were tried with the lines that suit you%s.%s From Nothing, Against the Darkness and Timeless Jewels depend on the passives around the socket, so they were not.' % (', and %d other affinities in your %s' % (t, PSD) if t else '', ' ' + '; '.join(said).capitalize() + '.' if said else ''))
slot_word = lambda s: {'weapon 1': 'main weapon', 'weapon 2': 'other weapon', 'ring 1': 'first ring', 'ring 2': 'second ring'}.get(s.lower(), s.lower())
def gap_corruption():
    """what a Vaal Orb can add to what you wear: worth buying with it already there, never worth betting an item you need"""
    C = []; n = 0; near = sorted((k for k in VAL if k.startswith('buff_') and worth(k) >= 1), key=lambda k: -worth(k)); b = VAL['base']['spirit']; free = b[1] - b[0]; odds = {}
    for s in WORN:
        if ITEMS[s]['corrupted']: continue
        P = [c for c in CORR if gaps.can_have(c, ITEMS[s]['tags'])]; good = 0
        for c in P:
            n += 1; local = gaps.is_local(c, ITEMS[s]['tags']); v = worth('cl_%s_%s' % (s, c['id'])) if local else lv_(c['lines']); buff = None
            if 'to Spirit' in c['lines'][0]:
                got = gaps.nums(gaps.mid(c['lines'][0]))[0]; buff = next((k for k in near if VAL[k]['spirit'][0] - b[0] > free and VAL[k]['spirit'][0] - b[0] - free <= got), None); v = worth(buff) if buff else 0
            if v >= .8: good += 1; C.append((v, s, c, buff))
        odds[s] = (good, len(P))
    done = set()
    for v, s, c, buff in sorted(C, key=lambda t: -t[0]):
        if s in done or len(done) == 3 or ITEMS[s]['name'] in ROOTS and ITEMS[s]['rarity'] != 'UNIQUE': continue
        L = [gaps.mid(l) for l in c['lines']]; t = gaps.with_enchant(body_of(s), L)
        if not t or s.startswith('Ring') and any(d_.startswith('Ring') and META['corr_' + d_.replace(' ', '_').lower()]['lines'] == L for d_ in done): continue   # one next ring is enough
        done.add(s); add('corr_' + s.replace(' ', '_').lower(), dict({'sub': t}, **({'skill': VAL['E'][buff]['skill']} if buff else {})), kind='corr', slot=s, name=ITEMS[s]['name'], rarity=ITEMS[s]['rarity'], lines=L, buff=buff and buff[5:], odds=odds[s], price=(UP.get(ITEMS[s]['name']) or {}).get('div'), flags=['bought corrupted'])
    top_ = sorted(odds.items(), key=lambda t: -t[1][0])[:2]
    checked('corruption', 'none' if odds else 'skipped', ('%d enchantments a Vaal Orb can add to what you wear were weighed. Do not bet an item you need: about one time in four it adds one, and only %s would help you.' % (n, ' and '.join('%d of %d on your %s' % (g, t_, slot_word(s)) for s, (g, t_) in top_))) if odds else 'Everything you wear is corrupted already.')
def gap_limbs():
    have_ = [(s, ITEMS[s]['name']) for s in ITEMS if re.match(r'(Arm|Leg) \d$', s)]
    for kind in ('Arm', 'Leg'):
        n = sum(1 for s, _ in have_ if s.startswith(kind)); L = sorted((l for l in LIMBS if l['kind'] == kind and useful(l['line']) and lv_([l['line']]) >= .8), key=lambda l: -lv_([l['line']]))
        if n >= 2 or not L: continue
        l = L[0]; add('limb_' + kind.lower(), {'lines': [gaps.mid(l['line'])], 'only': 'limb_' + kind}, kind='limb', name=l['name'], lines=[gaps.mid(l['line'])], part=kind.lower(), n=n, flags=['from the Temple'])
    checked('body', 'none', 'All %d arms and legs from the Vaal Temple were weighed. You have %s. You lose them when you die.' % (len(LIMBS), ' and '.join(n.replace('Sprinters', "Sprinter's") for _, n in have_) if have_ else 'none on'))
def gap_skills():
    T = sorted((k for k in VAL if k.startswith('sk_') and worth(k) >= 1.5 and not VAL[k].get('breaks')), key=lambda k: -worth(k)); kinds_ = set()
    for k in T:
        g = GEMDB[k[3:]]['tags'].lower(); fam = next((w for w in ('curse', 'mark', 'warcry') if w in g or k.lower().endswith(' ' + w)), k)
        if fam in kinds_ or len(kinds_) == 2: continue
        same = [q[3:] for q in T if q != k and fam in ('curse', 'mark') and (fam in GEMDB[q[3:]]['tags'].lower() or q.lower().endswith(' ' + fam)) and abs(worth(q) - worth(k)) < .5]   # the gain is for having one on the enemy, whichever it is
        kinds_.add(fam); add('skill_' + re.sub(r'\W+', '_', k[3:].lower()), {'skill': VAL['E'][k]['skill'], 'only': 'skill_' + fam}, kind='skill', same=same[:3], name=k[3:], fam=fam if fam != k else '', flags=['another button'])
    A = [(100 * (VAL[k]['sus'] / VAL['base']['sus'] - 1), k[4:]) for k in VAL if k.startswith('alt_') and VAL['base']['sus']]; A.sort(reverse=True); globals()['ALTSK'] = A; t = sum(1 for k in VAL if k.startswith('sk_'))
    checked('skills', 'none', '%d curses, marks, warcries and other helping skills were tried beside %s.' % (t, MNAME or 'your main skill') + (' As your main skill, with the same supports and gear: %s. Another skill plays differently and wants other supports, so take these as a rough guide.' % ', '.join('%s %+.0f%%' % (n, p) for p, n in A[:4] if p > -80) if A and A[0][0] > -80 else ' None of the other main skills popular with your ascendancy (%s) came near it with your supports and gear.' % ', '.join(n for _, n in A[:5]) if A else ''))
def gap_swap():
    if not SWAPS: checked('swap', 'none', 'You use one set of weapons.'); return
    out = []
    for n in sorted({set_of(s) for s in SWAPS} - {MS or 1}):
        w = [s for s in SWAPS if set_of(s) == n]; names_ = ' and '.join(dict.fromkeys(ITEMS[s]['name'] for s in w)); q = VAL.get('ws_%d' % n)
        if not w or not q: continue
        d_ = 100 * (q['sus'] / VAL['base']['sus'] - 1) if VAL['base']['sus'] else 0; t = '%s (set %d)' % (names_, n)
        t += ': %s does the same there, so it is not used in that set' % MNAME if abs(d_) < .05 else ': %s does %.0f%% %s with it than with your main weapons' % (MNAME, abs(d_), 'more damage' if d_ > 0 else 'less damage')
        R_ = sorted(((WD * 100 * (VAL[k]['sus'] / q['sus'] - 1) + WE * 100 * (VAL[k]['ehp'] / q['ehp'] - 1), k) for k in VAL if k.startswith('wr_') and k.split('_')[1] in w and q['sus'] and q['ehp']), reverse=True); empty = [s for s in w if gaps.sockets(ITEMS[s]) and not gaps.rune_lines(ITEMS[s])]
        if empty: t += '. %d empty rune socket%s%s' % (len(empty), '' if len(empty) == 1 else 's', '' if R_ and R_[0][0] >= .5 else ', and no rune that fits does anything measurable there')
        if empty and R_ and R_[0][0] >= .5:
            s, r = R_[0][1].split('_')[1:3]; rr = next(x for x in rune_pool(s) if x['name'] == r); t += ': %s does most' % r
            add('swaprune_%d' % n, {q_: v_ for q_, v_ in VAL['E'][R_[0][1]].items() if q_ not in ('key', 'wset')}, kind='swaprune', slot=s, wset=n, name=r, item=ITEMS[s]['name'], lines=rr['lines'], price=PRICE(r) or 0, pct=[round(100 * (VAL[R_[0][1]]['sus'] / q['sus'] - 1), 1), round(100 * (VAL[R_[0][1]]['ehp'] / q['ehp'] - 1), 1)], n=len(empty), flags=['another weapon set'])
        out.append(t)
    checked('swap', 'none' if out else 'skipped', '. '.join(out) + '.' if out else 'The weapons of your other sets could not be measured.')
# Worth that depends on how far away the enemy stands (Point Blank against Far Shot): Path of Building measures at one distance, a fight is not
# fought at one. Never a step of the plan: an option that says so (27 Dec 2026: Point Blank was the second free step of a bow build).
FAR = re.compile(r'distance travelled|with distance|close range|further away|farther away|metres of their movement|Point Blank|Far Shot', re.I)
def gap_choices():
    n = 0; skip = []
    for i, e, stats, name, old, lost in gaps.choices(TP.n, X, set(spec)):
        if not e or e.get('set') and e['set'] != MS: skip.append(old); continue
        if old in ROOTS or any(rx.search(' '.join(str(t).split())) for rx in FEEDS for t in lost): skip.append(old); continue
        add('asc_%s_%s' % (i, re.sub(r'\W+', '_', name.lower())), dict(e, only='asc_%s' % i), kind='asc', name=name, old=old, stats=stats, lost=lost, ids=e.get('alloc') or [], drop=e.get('dealloc') or [], nodes=bool(e.get('alloc')), flags=['distance'] if any(FAR.search(' '.join(str(t).split())) for t in list(stats) + list(lost)) else []); n += 1
    skip = list(dict.fromkeys(skip)); checked('ascendancy', 'none' if n else 'skipped', ('%d other picks were tried.' % n if n else 'Your ascendancy has no pick that can be swapped on its own. Moving its points around is not checked.') + (' Not tried, because they give you a skill, these numbers count on them, or they are for another weapon set: %s.' % ', '.join(skip[:4]) if skip else ''))
def gap_quality():
    low = []
    for s in WORN:
        it = ITEMS[s]; q = next((l for l in it['lines'] if re.match(r'Quality: \d', l)), None)
        if not gaps.rune_types(it['type']): continue
        if (int(gaps.nums(q)[0]) if q else 0) >= 20: continue
        low.append(s); b = body_of(s); lv = re.search(r'\n\s*Item Level: \d+', b or '')
        if it['corrupted'] or not b or not (q or lv): continue
        add('quality_' + s.replace(' ', '_').lower(), {'slot': s, 'sub': [[b, b.replace(q, 'Quality: 20', 1) if q else b.replace(lv.group(0), lv.group(0) + '\nQuality: 20', 1)]]}, kind='quality', slot=s, name=it['name'], had=int(gaps.nums(q)[0]) if q else 0, weapon=s.startswith('Weapon'))
    checked('quality', 'none', 'Your weapons and armour are at 20% quality.' if not low else 'Under 20%% quality: %s.' % ', '.join(low))
    n = 0
    for s in [s for s in WORN if re.match(r'Ring|Amulet', s)]:
        for name, rep in gaps.catalysts(ITEMS[s]):
            p = PRICE(name + ' Catalyst')
            if p is None or p * 10 > max(1, BUD * .1): continue
            add('cat_%s_%s' % (s.replace(' ', '_').lower(), re.sub(r'\W+', '_', name.lower())), {'slot': s, 'replace': [[html.unescape(a), b] for a, b in rep]}, kind='catalyst', slot=s, name=name, price=round(p * 10, 2)); n += 1
    checked('catalysts', 'none', '%d catalysts were tried on your rings and amulet.' % n if n else 'Your rings and amulet have their quality already, or cannot take any.')
    lvl, q = int(gaps.attr(MGEM, 'level') or 0), int(gaps.attr(MGEM, 'quality') or 0); low = []
    for g in GROUPS:
        t = gaps.gem(g[2]); nm = gaps.attr(t, 'nameSpec')
        if 'source=' in g[1] or not nm or 'enabled="false"' in g[1]: continue
        if int(gaps.attr(t, 'quality') or 0) < 20 or int(gaps.attr(t, 'level') or 0) < min(20, lvl): low.append('%s (level %s, %s%%)' % (nm, gaps.attr(t, 'level'), gaps.attr(t, 'quality')))
        if int(gaps.attr(t, 'quality') or 0) < 20: add('gemq_%d' % g[0], {'sub': [[t, re.sub(r'\bquality="\d+"', 'quality="20"', t)]], 'only': 'gemq_%d' % g[0]}, kind='gemq', name=nm, had=int(gaps.attr(t, 'quality') or 0))
    if lvl == 20 and gaps.attr(MGEM, 'corruptLevel') in ('', '0'): add('gem21', {'sub': [[MGEM, re.sub(r'\blevel="20"', 'level="21"', MGEM)]], 'only': 'gem21'}, kind='gem21', name=gaps.attr(MGEM, 'nameSpec'))
    checked('gems', 'none', ('Below level 20 or 20% quality: ' + ', '.join(low[:4]) + '.') if low else 'All your skill gems are at full level and quality.')
t_ = time.time()
asked = False
for f_ in (gap_round, gap_runes, gap_jewels, gap_buffs, gap_others, gap_unique_jewels, gap_corruption, gap_limbs, gap_skills, gap_swap, gap_choices, gap_quality):   # one that stops does not take the others with it: its area stays marked as not checked
    if f_ not in (gap_round, gap_choices, gap_quality) and not asked: continue
    try: f_(); asked = asked or f_ is gap_round
    except SystemExit as e: print('gaps, %s: %s' % (f_.__name__, str(e)[:300]), flush=True)
    except Exception as e: print('gaps, %s: %s: %s' % (f_.__name__, type(e).__name__, e), flush=True)
for k in ('_runes', '_host', '_own'): META.pop(k, None)
LOG(D, 'gaps', time.time() - t_, '%d small questions' % max(0, len(VAL) - 3))

try: wide()
except Exception as e: print('wide: %s: %s' % (type(e).__name__, e), flush=True)
for k_ in [k for k in META if META[k].get('wide')]:
    if len(META[k_]['ids']) <= LV: steps_all.append({'key': k_, 'alloc': META[k_]['ids'], 'points_from': 'levels'})
    else: NEEDPAY.append(META[k_])
Q = measure({'skill_group': G, 'steps': [], 'alone': steps_all}, 'auto1'); BASE = Q['base']; E = {s['key']: s for s in steps_all}
RES = {r['key']: r for r in Q['alone'] if 'error' not in r}
DEFP = lambda r: r['def_pct'] if r.get('def_pct') is not None else (r.get('ehp_pct') or 0)   # defence as the plan weighs it (defence.py): EHP, the weakest hit, the chaos hit, thresholds and recovery. EHP alone for a row that has nothing else
score = lambda r: WD * (r.get('dps_pct') or 0) + WE * DEFP(r) + WM * (r.get('move_d') or 0) + WC * (r.get('clear_d') or 0)
GRADE = {'cheap': 'a cheap one', 'fair': 'a fair one', 'good': 'a strong one'}; NOWHOLE = {}   # slot -> what the whole rares measured where none of them beats the worn one
def wholes():
    """the gear steps from the whole rares: each is the fair one, or the strong one where only that beats what you wear, with the others as the range"""
    for slot, W in WHOLE.items():
        stem = slot.replace(' ', '_').lower(); per = {}
        for kind in ('best', 'tank'):
            G_ = {g: dict(p, r=RES[p['key']]) for g, p in (W.get(kind) or {}).items() if p['key'] in RES and not RES[p['key']].get('breaks')}
            up = [g for g in ('cheap', 'fair', 'good') if g in G_ and score(G_[g]['r']) >= 1]; main = next((g for g in ('fair', 'good', 'cheap') if g in up), None)
            if not main:
                if G_ and kind == 'best': NOWHOLE[slot] = max(G_, key=lambda g: score(G_[g]['r'])), G_
                continue
            per[kind] = main; rows_ = [(kind, main)] + ([('cheap', 'cheap')] if kind == 'best' and main == 'fair' and 'cheap' in up else [])
            for tier, g in rows_:
                p = G_[g]; had = {norm(l['text']) for l in SEARCH[slot]['lines']}; fresh = [n for n in p['new'] if norm(n['text']) not in had] or p['new']; lost = sorted(p['lost'], key=lambda l: ((l['removal_delta'] or {}).get('CombinedDPS') or 0) / SHEET * WD + ((l['removal_delta'] or {}).get('TotalEHP') or 0) / EHP * WE)
                k = '%s_%s' % (stem, tier); head = fresh[:1 if tier == 'cheap' else 2]; swap = [{'old': l['text'], 'new': ''} for l in SEARCH[slot]['lines']]
                for q in swap: q['new'] = next((t for t in [n['text'] for n in p['new']] + p['keep'] if norm(t) == norm(q['old'])), '')
                META[k] = dict(key=k, kind='gear', slot=slot, tier=tier, parts=[{'old': lost[i]['text'] if i < len(lost) else '', 'group': lost[i]['group'] if i < len(lost) else '', 'new': n['text'], 'label': n['label'], 'over': n['over'] if n['over'] and norm(n['over']['label']) not in {norm(q['text']) for q in p['new']} else None} for i, n in enumerate(head)], swap_all=swap,
                               whole={'main': g, 'up': up, 'new': [n['text'] for n in p['new']], 'keep': p['keep'], 'lost': [l['text'] for l in lost], 'grades': {x: {'dps': q['r'].get('dps_pct') or 0, 'ehp': q['r'].get('ehp_pct') or 0, 'score': score(q['r']), 'lines': [n['text'] for n in q['new']] + q['keep']} for x, q in G_.items()}})
                E[k] = {'key': k, 'slot': slot, 'replace': p['pairs']}; RES[k] = dict(p['r'], key=k)
    for k in [k for k in RES if META[k]['kind'] == 'whole']: RES.pop(k)
wholes()
# passives that levels cannot pay for: the cheapest leaves pay, and the two are measured together
alldrops = sorted((k for k in RES if k.startswith('drop_')), key=lambda k: (bool(MINE & set(META[k]['ids'])), liked(META[k]['ids']), -(score(RES[k]) - keepable(META[k]['ids'])) / max(1, len(META[k]['ids']))))
drops = [k for k in alldrops if not META[k].get('set')]   # what a weapon set gives up does not pay for the main tree
def pay_set(m, busy=()):
    """what pays for passives in a weapon set: its open points first, then the cheapest ends of that set or of
    the main tree. busy: passives the plan already takes or gives up"""
    c = {'set': m['set'], 'alloc': m['ids']}; gone = []
    for k in [None] + sorted(alldrops, key=lambda k: (bool(MINE & set(META[k]['ids'])), liked(META[k]['ids']), -(score(RES[k]) - keepable(META[k]['ids'])) / max(1, len(META[k]['ids'])))):
        if k:
            if score(RES[k]) < -6: continue
            ids = META[k]['ids']
            if set(ids) & (set(gone) | set(busy)) or any(ADJ.get(i, set()) & set(busy) for i in ids) and busy or any(set(ids) & ADJ.get(i, set()) for i in m['ids']): continue
            for i in ids:
                if over(dict(c, dealloc=gone)) <= 0: break
                gone.append(i)
        new, bad = ST0.apply(dict(c, dealloc=gone))
        if bad: return None
        if over(dict(c, dealloc=gone)) <= 0: return None if ST0.cuts(new) else gone
    return None
def pay(m, taken=()):
    gone, need = [], len(m['ids'])
    for k in drops:
        ids = META[k]['ids']
        if need <= 0: break
        if ST0.cuts(ST0.apply({'alloc': m['ids'], 'dealloc': gone + ids[:need]})[0]): continue   # with the ones already given up it would cut the tree
        if set(ids) & (set(m['ids']) | set(taken)) or any(set(ids) & ADJ.get(i, set()) for i in list(m['ids']) + list(taken)): continue   # never pay with what a new path hangs from
        if score(RES[k]) < -6: continue
        take = ids[:need]; gone += take; need -= len(take)
    return gone if need <= 0 else None
more = []
for m in NEEDPAY:
    gone = pay(m)
    if gone: m['drop'] = gone; more.append(dict(dict(m.get('extra') or {}, key=m['key'], alloc=m['ids'], dealloc=gone), **({'gem_swap': m['swap'], 'gem_xml': m['xml']} if m.get('swap') else {})))
for m in SETCAND:
    if m['key'] in RES: continue
    gone = pay_set(m)
    if gone is not None: m['drop'] = gone; more.append({'key': m['key'], 'set': m['set'], 'alloc': m['ids'], 'dealloc': gone})
if more:
    for r in measure({'skill_group': G, 'steps': [], 'alone': more}, 'auto2')['alone']:
        if 'error' not in r: RES[r['key']] = r
    E.update({e['key']: e for e in more})
def swap_in():
    """The best passives for EHP, paid for by refunds that cost the least EHP. Path levels are few at the end, so only one of them could
    ever be bought with those, and the Balanced and EHP lists had nothing else to offer (26 Dec 2026)."""
    w = lambda r: .3 * (r.get('dps_pct') or 0) + (r.get('ehp_pct') or 0)
    order = sorted((k for k in drops if w(RES[k]) > -6), key=lambda k: (bool(MINE & set(META[k]['ids'])), liked(META[k]['ids']), -(w(RES[k]) - keepable(META[k]['ids'])) / max(1, len(META[k]['ids'])))); busy, out = set(), []
    for m in sorted((m for m in PN if m['key'] in RES and not m.get('drop') and not m.get('set') and not m.get('swap') and (RES[m['key']].get('ehp_pct') or 0) >= 3), key=lambda m: -w(RES[m['key']]))[:4]:
        gone = []
        for k in order:
            ids = META[k]['ids']
            if len(gone) >= len(m['ids']): break
            if set(ids) & (busy | set(gone) | set(m['ids'])) or any(set(ids) & ADJ.get(i, set()) for i in list(m['ids']) + list(busy)): continue
            new = gone + ids[:len(m['ids']) - len(gone)]
            if not ST0.cuts(ST0.apply({'alloc': m['ids'], 'dealloc': sorted(busy & set(sum([META[d]['ids'] for d in drops], []))) + new})[0]): gone = new
        if len(gone) < len(m['ids']): continue
        out.append((m, gone)); busy |= set(gone) | set(m['ids'])
    if not out: return
    for (m, gone), r in zip(out, measure({'skill_group': G, 'steps': [], 'alone': [{'key': m['key'], 'alloc': m['ids'], 'dealloc': g} for m, g in out]}, 'auto_ehp')['alone']):
        if 'error' not in r and not r.get('breaks') and w(r) >= .6 * w(RES[m['key']]): RES[m['key']], E[m['key']] = r, {'key': m['key'], 'alloc': m['ids'], 'dealloc': gone}; m['drop'] = gone
swap_in()
for k, alts in ALT.items():
    L_ = sorted((a for a in [k] + alts if a in RES), key=lambda a: -score(RES[a]))
    for a in L_[1:]: RES.pop(a)
# a strong unique that opens a resistance: cover it on another piece, and measure the two together
miss_of = lambda u: [b.split()[0] for b in RES[u].get('breaks') or [] if b.endswith(' res')]
strong = [u for u in sorted((k for k in RES if META[k]['kind'] == 'unique' and (RES[k].get('dps_pct') or 0) >= 6 and RES[k].get('breaks')), key=lambda k: -RES[k]['dps_pct']) if len(miss_of(u)) == len(RES[u]['breaks']) <= 2][:3]
own_slot = {META[u]['slot'] for u in strong}; CV = []
SHORT = sorted((k for k in ('fire', 'cold', 'lightning') if BASE['res'][k] < 75), key=lambda k: BASE['res'][k])   # not capped today: closing that comes before any other gear, the widest gap first
CHAOS = None; LOWC = BASE['res'].get('chaos', 75) < 75
for el in sorted({e for u in strong for e in miss_of(u)} | set(SHORT) | ({'chaos'} if LOWC else set())):
    n = '#% to ' + el + ' resistance'
    for sl, c in COVER.items():
        ts = tiers(n, c['tags']) if (c['free'] or c['room']) and n not in c['here'] and sl not in own_slot else []
        if not ts: continue
        l, new = c['room'] or c['free'][0], mid(ts[min(1, len(ts) - 1)]['text']); k = 'cover_%s_%s' % (sl.replace(' ', '_').lower(), el)
        E[k] = {'key': k, 'slot': sl, 'replace': [[l['raw'], l['raw'] + '\n' + new if c['room'] else new]]}; CV.append((k, el))   # a suffix still open takes it, and nothing has to go (31 Dec 2026: gear with few lines had none to give up, so a build 99 under every cap got no step for it)
        META[k] = dict(key=k, kind='gear', tier='cover', slot=sl, parts=[{'old': '' if c['room'] else l['text'], 'group': l['group'], 'new': new, 'label': n}])
CR = {r['key']: r for r in (measure({'skill_group': G, 'steps': [], 'alone': [E[k] for k, _ in CV]}, 'auto_cover')['alone'] if CV else []) if 'error' not in r}; used_cover = set()
FIX = []
for el in SHORT:
    o = sorted((k for k, e in CV if e == el and k in CR and META[k]['slot'] not in used_cover), key=lambda k: (bool(undo(k)), -score(CR[k])))
    if o: META[o[0]].update(tier='fix', el=el); RES[o[0]] = CR[o[0]]; FIX.append(o[0]); used_cover.add(META[o[0]]['slot'])
def covers(u):
    out, used = [], set(used_cover)
    for el in miss_of(u):
        o = sorted((k for k, e in CV if e == el and k in CR and META[k]['slot'] not in used and not CR[k].get('breaks')), key=lambda k: (bool(undo(k)), -score(CR[k])))
        if not o: return None
        out.append(o[0]); used.add(META[o[0]]['slot'])
    used_cover.update(used); return out
for u in strong:
    cv = covers(u)
    if not cv: continue
    q = measure({'skill_group': G, 'steps': [E[k] for k in cv + [u]], 'alone': []}, 'auto_' + u)['steps']
    if any('error' in r for r in q) or q[-1].get('breaks'): continue
    RES[u] = dict(q[-1], dps_pct=(q[-1]['sus'] / BASE['sus'] - 1) * 100, ehp_pct=(q[-1]['ehp'] / BASE['ehp'] - 1) * 100, def_pct=defence.pct(q[-1], BASE), move_d=round((q[-1].get('move') or 0) - (BASE.get('move') or 0), 1), clear_d=sum(x.get('clear_d') or 0 for x in q)); META[u]['with'] = cv
    for k, r in zip(cv, q): RES[k] = r; META[k]['cover'] = u
if LOWC:   # chaos has no cap to defend, so it is one row among the others and never ahead of an elemental fix or of the piece a strong unique needs to cover what it takes
    o = sorted((k for k, e in CV if e == 'chaos' and k in CR and META[k]['slot'] not in used_cover and not CR[k].get('breaks') and not weak(k, score(CR[k]))), key=lambda k: -score(CR[k]))
    if o: CHAOS = o[0]; META[CHAOS].update(tier='fixc', el='chaos', cap=max(1, round(BUD * .05))); RES[CHAOS] = CR[CHAOS]; used_cover.add(META[CHAOS]['slot'])
free_set = lambda k: bool(META[k].get('set')) and not META[k].get('drop')   # it fills a point its weapon set has open: any gain is worth it
for k in [k for k in RES if META[k].get('side') == 'set']:   # the same notable for the main tree and for one set, paid for the same way: the better one stays
    twin = next((q for q in RES if META[q]['kind'] == 'passive' and not META[q].get('set') and META[q].get('name') == META[k]['name']), None)
    if twin and bool(META[twin].get('drop')) == bool(META[k].get('drop')): RES.pop(twin if score(RES[k]) >= score(RES[twin]) else k)
# ---------- what must not be swapped out on a measurement alone ----------
def kept_uniques():
    """{slot: why} for each unique you wear that should not be swapped out on a measurement alone: a line Path of Building cannot score, or most top
    players of this build wearing it. A swap for that slot stays an option (27 Dec 2026: a quiver whose main line reads as nothing was swapped for a cheap one)."""
    try: cache = rd(os.path.join(POB, 'ModCache.lua'))
    except OSError: cache = ''
    out = {}
    for s_, it in ITEMS.items():
        if it['rarity'] != 'UNIQUE' or s_ not in WORN: continue
        blind = [l for l in (re.sub(r'\{[^}]*\}', '', html.unescape(l)).strip() for l in it['lines'][3:]) if l and '(' not in l and ('c["%s"]={nil,' % l.replace('\\', '\\\\').replace('"', '\\"')) in cache]
        top = max([p for g, L in (TOPB.get('uniques') or {}).items() for n, p in L.items() if n == it['name']] or [0])
        if blind or top >= 25:
            out[s_] = ' and '.join(([('Path of Building cannot score "%s"' % blind[0])] if blind else []) + (['%d%% of top players of this build wear it' % top] if top >= 25 else []))
    return out
KEPT = kept_uniques()
for k_ in list(META):   # how many minions there are is not in the code, so what more Spirit for each of them would cost cannot be read
    if ONEEACH and META[k_]['kind'] in ('passive', 'anoint', 'respec') and any(re.search(r'reduced (?:spirit )?reservation efficiency', str(t), re.I) for t in META[k_].get('stats') or []): META[k_]['flags'] = list(META[k_].get('flags') or []) + ['minion spirit']
for k_ in list(META):
    if META[k_]['kind'] in ('unique', 'gear') and META[k_].get('slot') in KEPT: META[k_]['flags'] = list(META[k_].get('flags') or []) + ['kept unique']
# A support Path of Building sees nothing from, which most top players of this skill use: it does something the sheet cannot show. Swapping it out stays
# an option (27 Dec 2026: Ice Bite II, on 92% of top Ice Shot builds, was the first step of the plan to go).
BLINDSUP = {x.get('name') for x in SG.get('current_support_impacts') or [] if abs(x.get('dps_contribution_pct') or 0) < .05}
for k_ in list(META):
    o_ = META[k_].get('old') if META[k_]['kind'] == 'gem' else None
    if o_ and o_ in BLINDSUP and (TOPB.get('supports') or {}).get(o_, 0) >= 50: META[k_]['flags'] = list(META[k_].get('flags') or []) + ['top support']
for k_ in E:   # a notable taken with points and the same one on the amulet count once: plans.clash reads this
    if (META.get(k_) or {}).get('kind') in ('passive', 'anoint'): E[k_]['notable'] = ' '.join(str(META[k_]['name']).split())
# <pick> from here to </pick> is the picking: what is good enough, one piece a slot, the points and the budget there are. sway.py runs these same
# lines again with other weights on what was measured (picked, below), so nothing in between may measure anything it cannot do without
good = FIX + [k for k in RES if META[k]['kind'] not in ('up', 'util') and META[k].get('tier') not in ('cover', 'fix') and not k.startswith('drop_') and score(RES[k]) >= (.2 if free_set(k) else 1) and (RES[k].get('dps_pct') or 0) > -5 and min(RES[k].get('ehp_pct') or 0, DEFP(RES[k])) > -30 and (free_set(k) or max(RES[k].get('dps_pct') or 0, RES[k].get('ehp_pct') or 0, DEFP(RES[k])) >= 1 or WC and (RES[k].get('clear_d') or 0) >= 5)]
HELD = [k for k in good if k not in FIX and weak(k, score(RES[k]))]; good = [k for k in good if k not in HELD]   # going back on advice that was followed takes a big gain
val = lambda k: score(RES[k])
if CHAOS and CHAOS not in good: good.append(CHAOS)
# the cheap version of a piece is only worth a row beside a better one when it still does something for it, and the tank one when it differs
for k in list(good):
    s = META[k].get('slot', '').replace(' ', '_').lower()
    if META[k]['kind'] == 'gear' and META[k]['tier'] == 'cheap' and s + '_best' in good and (val(k) < .35 * val(s + '_best') or E[k]['replace'] == E[s + '_best']['replace']): good.remove(k)   # a mod with one or two tiers gives the same line twice
    if META[k]['kind'] == 'gear' and META[k]['tier'] == 'tank' and s + '_best' in good and (E[k]['replace'] == E[s + '_best']['replace'] or (RES[k]['ehp_pct'] or 0) < (RES[s + '_best']['ehp_pct'] or 0) + 2): good.remove(k)

# ---------- caps: shares of the budget by gain ----------
shut = lambda f: f in CR and bool(META[f].get('el')) and CR[f]['res'][META[f]['el']] >= 75   # a fix that brings the resistance to its cap by itself
def sinks(k):
    """the resistances this lowers while they are under the cap today and no step of the plan closes them: "fix this first" and a step that makes it worse cannot stand in one plan (31 Dec 2026)"""
    r = (RES.get(k) or {}).get('res') or {}; return [e for e in SHORT if e in r and r[e] < BASE['res'][e] - .5 and not any(META[f].get('el') == e and shut(f) for f in FIX)] if META[k]['kind'] in ('gear', 'unique', 'whole') and k not in FIX else []
def thirsty(k):
    """the main skill already runs out of Mana, and this adds much more to what it spends than to what it does: the damage shown would be there for even less of a fight (31 Dec 2026: a plan
    took +60% boss DPS for +79% Mana, one step of it giving up Mana regeneration for +4%)"""
    b, r = BASE.get('mana'), RES.get(k) or {}; m = r.get('mana'); return bool(b and m and not b[2] and b[1] > 0 and (m[1] / b[1] - 1) * 100 > max(0, r.get('dps_pct') or 0) + knobs.THIRST)
SHAKY = lambda k: bool(META[k].get('flags')) or bool((RES.get(k) or {}).get('breaks')) or disagree(k) or thirsty(k) or bool(sinks(k))   # disagree: top players do not back it, so it is shown with both sides and never a step
kinds = lambda *t: sorted((k for k in good if META[k]['kind'] in t), key=lambda k: -val(k))
best_slot = {}
for k in kinds('gear', 'unique'):
    if META[k].get('tier') != 'cheap' and not SHAKY(k): best_slot.setdefault(META[k]['slot'], k)
left = BUD; plan_gem = []
for k in kinds('gem'):
    if not META[k]['old'] and len(SG.get('current_support_impacts') or []) + sum(1 for g in plan_gem if not META[g]['old']) >= 4: continue   # a fifth socket costs real money: an option, not part of the plan
    if SHAKY(k) or META[k]['price'] > left * .5 or any((META[g]['old'] and META[g]['old'] == META[k]['old']) or META[g]['name'] == META[k]['name'] for g in plan_gem) or len(plan_gem) >= 2: continue
    plan_gem.append(k); left -= META[k]['price']
plan_gap, only_ = [], set()
for k in kinds('buff', 'osup', 'asc', 'quality', 'gemq', 'rune', 'catalyst'):   # cheap and known: runes and quality only on items that stay
    o_ = E[k].get('only') or META[k].get('slot')
    if SHAKY(k) or val(k) < 1 or o_ in only_ or META[k].get('slot') in best_slot or (META[k].get('price') or 0) > left * .1 or len(plan_gap) >= 5: continue
    only_.add(o_); plan_gap.append(k); left -= META[k].get('price') or 0
plan_an = [k for k in kinds('anoint') if not SHAKY(k) and META[k]['price'] <= left * .2 and val(k) >= 1][:1]   # one amulet, one anoint
if plan_an: left -= META[plan_an[0]]['price']
picks = sorted(best_slot.values(), key=lambda k: -val(k)); tot = sum(max(1, val(k)) for k in picks if META[k]['kind'] == 'gear') or 1
for k in picks:
    if META[k]['kind'] == 'unique': META[k]['cap'] = max(1, round(META[k]['price'] * 1.5 + .4)); left -= META[k]['cap']
for k in good:
    m = META[k]
    if m['kind'] == 'gear': m['cap'] = max(1, round(max(1, left) * min(.5, max(1, val(k)) / tot))); 
    if m['kind'] == 'gear' and m['tier'] == 'cheap': m['cap'] = max(1, round(m['cap'] / 3))
    if m['kind'] == 'unique' and 'cap' not in m: m['cap'] = max(1, round(m['price'] * 1.5 + .4))

# ---------- the plan: points and gems first, then gear by gain per divine ----------
def holds(ks):
    """True when these passive steps, one after the other, are each paid for and leave nothing cut off (stack_plan.py checks the same)"""
    st = ST0
    for k in ks:
        if META[k]['kind'] not in ('passive', 'respec'): continue
        new, bad = st.apply(E[k])
        if META[k].get('set') and (bad or new.pool() > st.pool()): return False
        st = new
    return not ST0.cuts(st)
def points():
    steps, room, taken, paid = [], LV, set(), set()
    for k in kinds('passive', 'respec'):
        m = META[k]; ids = set(m['ids']); dr = set(m.get('drop') or [])
        if SHAKY(k) or ids & taken or dr & paid or ids & paid or dr & taken or not holds(steps + [k]): continue
        if m.get('swap'):   # it brings its own support swap: a gem step for the same socket gives way when it is worth less
            same_ = [g for g in plan_gem if META[g]['old'] == m['swap'][0] or META[g]['name'] == m['swap'][1]]
            if any(val(g) > val(k) for g in same_): continue
            for g in same_: plan_gem.remove(g)
        if m.get('set') and not dr: pass   # its weapon set has the points
        elif not dr:
            if len(ids) > room: continue
            room -= len(ids)
        elif sum(1 for s in steps if META[s].get('drop')) >= 2 or val(k) < 1.5: continue
        steps.append(k); taken |= ids; paid |= dr
        if sum(1 for s in steps if not free_set(s)) >= 4: break
    return steps, taken, paid
steps, taken, paid = points(); again = []
for k in [k for k in kinds('passive') if k not in steps and not META[k].get('drop') and not META[k].get('set') and val(k) >= 3 and not disagree(k) and not set(META[k]['ids']) & taken][:3]:   # strong, but the levels are used up: respec into it instead
    gone = pay(META[k], taken | paid)
    if gone: again.append((dict({q_: v for q_, v in E[k].items() if q_ != 'points_from'}, dealloc=gone), gone)); paid = paid | set(gone)
for k in [k for k in kinds('passive') if META[k].get('set') and k not in steps and val(k) >= 3 and not disagree(k, []) and not set(META[k]['ids']) & (taken | paid)][:2]:   # the same for a weapon set, when what was to pay for it is used
    gone = pay_set(META[k], taken | paid)
    if gone: again.append((dict(E[k], dealloc=gone), gone)); paid = paid | set(gone)
if again:
    for (e, gone), q in zip(again, measure({'skill_group': G, 'steps': [], 'alone': [e for e, _ in again]}, 'auto_pay')['alone']):
        if 'error' not in q and score(q) >= max(1.5, .5 * val(e['key'])) and not weak(e['key'], score(q), e) and not disagree(e['key'], gone): RES[e['key']], E[e['key']], META[e['key']]['drop'] = q, e, gone
    steps, taken, paid = points()
steps += plan_gem + plan_gap + plan_an + sorted([k for k in picks if BUD and val(k) >= 1][:7 + sum(1 for k in picks if META[k].get('tier') == 'new')], key=lambda k: (META[k]['kind'] != 'unique' or META[k]['cap'] > max(1, BUD * .02), -val(k)))   # a rare's cap is a guess: it must not decide the order
if FIX: steps = [k for k in steps if META[k].get('slot') not in {META[f]['slot'] for f in FIX}]; n_ = sum(1 for k in steps if META[k]['kind'] in ('passive', 'respec', 'gem', 'anoint')); steps[n_:n_] = FIX
for u in [k for k in steps if META[k].get('with')]:   # the covering pieces come first, in place of what the plan had for those slots
    cv = META[u]['with']; at_ = {META[c]['slot'] for c in cv}
    steps = [k for k in steps if META[k].get('slot') not in at_]; i = steps.index(u); steps[i:i] = cv
    for c in cv: META[c]['cap'] = max(1, round(BUD * .05))
for k in [k for k in plan_an if k in steps and any(META[s]['kind'] == 'passive' and E[s].get('notable') == E[k].get('notable') for s in steps)]:   # the points already give that notable: the anoint is for another one (31 Dec 2026)
    n_ = next((a for a in kinds('anoint') if a != k and not SHAKY(a) and META[a]['price'] <= max(1, BUD) * .2 and val(a) >= 1 and not any(E[a].get('notable') == E[s].get('notable') for s in steps)), None); i_ = steps.index(k); steps[i_:i_ + 1] = [n_] if n_ else []
def better(steps):
    """the picking above goes slot by slot and never looks back: a small gain on a new weapon kept out a rune worth twice as much on the old one, and a cheap anoint one that
    does more (31 Dec 2026). So while one idea that is no step is worth at least 1 more than all it would take the place of, it takes their place"""
    held = set(FIX) | {c for k in steps for c in META[k].get('with') or []}; C = lambda k: {'e': E[k], 'slot': E[k].get('slot') or ''}; pay_ = lambda k: META[k].get('cap') or (META[k].get('price') or 0) * 1.3
    lv = lambda k: len(META[k]['ids']) if META[k]['kind'] == 'passive' and E[k].get('points_from') == 'levels' and not META[k].get('set') else 0
    same = lambda a, b: plans.clash(C(a), C(b)) or META[a]['kind'] in ('passive', 'respec') and META[a].get('name') == META[b].get('name') or META[b].get('with') and META[a].get('slot') in {META[c]['slot'] for c in META[b]['with']}
    most = {'gem': .5, 'anoint': .3, 'unique': 1}   # of the budget, on one of them
    new = [k for k in kinds('passive', 'gem', 'buff', 'osup', 'asc', 'quality', 'gemq', 'rune', 'catalyst', 'anoint', 'gear', 'unique') if k not in held and not SHAKY(k) and META[k].get('tier') not in ('cheap', 'cover', 'fix', 'fixc') and not META[k].get('with') and not META[k].get('swap')
           and not (META[k]['kind'] == 'gem' and not META[k]['old']) and not META[k].get('drop') and not (META[k].get('set') and not free_set(k)) and (SOLO or (META[k].get('price') or 0) <= BUD * most.get(META[k]['kind'], .1))]
    for _ in range(12):
        top = None
        for k in new:
            if k in steps or val(k) < 1: continue
            out = [s for s in steps if same(k, s)]
            for s in sorted((s for s in steps if s not in out and lv(s)), key=lambda s: val(s) / lv(s)) if lv(k) else ():   # the levels there are: the passives worth least a point make room
                if lv(k) + sum(lv(q) for q in steps if q not in out) <= LV: break
                out.append(s)
            if held & set(out) or any(META[s].get('swap') for s in out): continue
            now = [s for s in steps if s not in out] + [k]; gain = val(k) - sum(val(s) for s in out)
            if gain < 1 or top and gain <= top[0] or lv(k) and sum(map(lv, now)) > LV or not SOLO and META[k]['kind'] != 'gear' and sum(map(pay_, now)) > max(BUD, sum(map(pay_, steps))): continue
            first = lambda q: META[q]['kind'] in ('gear', 'unique'); i = min([steps.index(s) for s in out] or [len(steps) if first(k) else next((n for n, s in enumerate(steps) if first(s) or s in held), len(steps))]); put = [s for s in steps[:i] if s not in out] + [k] + [s for s in steps[i:] if s not in out]
            if META[k]['kind'] in ('passive', 'respec') and not holds(put): continue
            top = (gain, put)
        if not top: break
        steps = top[1]
    # the points from levels: which passives do most with all of them together, where the best one alone can take the points of two that do more
    has = [k for k in steps if lv(k)]; L = sorted(set(has) | {k for k in new if lv(k) and val(k) >= 1 and not any(same(k, s) for s in steps if s not in has)}, key=lambda k: (-val(k), k))[:12]; sets = [(sum(map(val, has)) + 1, None)]
    def go(i, on, pts, v):
        if on: sets.append((v, on))
        for j in range(i, len(L)):
            if pts + lv(L[j]) <= LV and len(on) < 5 and not any(same(L[j], q) for q in on): go(j + 1, on + [L[j]], pts + lv(L[j]), v + val(L[j]))
    if not held & set(has) and not any(META[k].get('swap') for k in has): go(0, [], 0, 0)
    for v, on in sorted((q for q in sets if q[0] > sets[0][0]), key=lambda q: -q[0])[:4]:
        put = [k for k in steps if k not in has] + on
        if holds(put): return put
    return steps
steps = better(steps)
now_ = [k for k in steps if META[k]['kind'] in ('passive', 'respec') or META[k]['kind'] == 'gem' and not META[k]['price']]; put_ = sorted(now_, key=lambda k: -val(k)) + [k for k in steps if k not in now_]   # what costs nothing: the biggest gain first
if holds(put_): steps = put_
if not YOUNG: steps = [k for k in steps if E[k].get('points_from') != 'levels'] + [k for k in steps if E[k].get('points_from') == 'levels']   # what waits for a level comes last: the first step is one the player can take today. While levelling, points come before anything else does
# </pick>
LOST, OUT = {}, set()   # steps that lost on top of the others, with what they measured there; and what is not to be tried again
def costs(r): return defence.costs(r.get('dps_pct'), r.get('ehp_pct'), WD, WE, WM * (r.get('move_d') or 0) + WC * (r.get('clear_d') or 0))
def instead(k, steps):
    """the next best piece for the slot of a gear step that lost, or None"""
    slot = META[k].get('slot'); tried = OUT | set(steps) | {k}
    if META[k]['kind'] != 'gear' or not BUD or any(META[s]['kind'] in ('gear', 'unique') and META[s].get('slot') == slot for s in steps if s != k): return None
    return next((n for n in kinds('gear') if META[n].get('slot') == slot and n not in tried and not SHAKY(n) and not META[n].get('with') and val(n) >= 1 and not costs(RES[n])), None)
floor = lambda k: knobs.BACK if not FREE and undo(k) else .1 if free_set(k) else .5   # what a step has to gain on top of the others to stay one
def settle(steps):
    """stack them; leave out whatever stops paying, or breaks a cap or requirement, once it is on top of the others"""
    while not holds(steps): steps = [k for k in steps if k != next(q for q in reversed(steps) if META[q]['kind'] in ('passive', 'respec'))]
    while True:   # each round takes a step out, or puts in a piece not tried before: it ends, and what is returned is always what was measured
        r = measure({'skill_group': G, 'steps': [E[k] for k in steps], 'alone': [E[k] for k in good if k not in steps]}, 'auto3')
        keepc = set(FIX) | {c for k in steps for c in META[k].get('with') or []}
        was_ = [r.get('base') or {}] + r['steps'][:-1]; low = {s['key'] for w_, s in zip(was_, r['steps']) if s['key'] not in keepc and 'res' in s and 'res' in w_ and any(s['res'][e] < min(75, w_['res'][e] - .5) for e in SHORT)}   # it undoes what a step before it closed
        bad = [s['key'] for s in r['steps'] if 'error' in s or s.get('breaks') or s['key'] in low or ((score(s) < floor(s['key']) or costs(s)) and s['key'] not in keepc)]
        if not bad: return steps, r
        hit = next(q for q in r['steps'] if q['key'] == bad[0]); at = [b for b in hit.get('breaks') or [] if b in ('str', 'dex', 'int')]
        if at:   # an attribute ran out: the step that took it goes, when it is worth less than the one that needs it
            was, took = BASE, []
            for q in r['steps']:
                if q['key'] == hit['key']: break
                if any(q['attrs'][b][0] < was['attrs'][b][0] for b in at) and val(q['key']) < val(hit['key']): took.append(q['key'])
                was = q
            if took: bad = [min(took, key=val)]
        if bad[0] == hit['key'] and hit['key'] not in low and 'error' not in hit and not hit.get('breaks') and score(hit) >= floor(hit['key']):   # it pays by the plan's own sum and still loses by what the player sees
            LOST[hit['key']] = hit; new = instead(hit['key'], steps); OUT.add(hit['key'])
            if new: steps = [new if k == hit['key'] else k for k in steps]; continue
        q_ = next((q for q in r['steps'] if q['key'] == bad[0]), {}); print('left out %s: %s' % (bad[0], q_.get('error') or q_.get('breaks') or ('lowers a resistance' if bad[0] in low else 'worth %.1f there' % score(q_))), flush=True)
        out = {bad[0]} | set(META[bad[0]].get('with') or []) | {k for k in steps if bad[0] in (META[k].get('with') or [])}
        steps = [k for k in steps if k not in out]
        while not holds(steps): steps = [k for k in steps if k != next(q for q in reversed(steps) if META[q]['kind'] in ('passive', 'respec'))]
steps, FIN = settle(steps)
for _ in range(4):   # damage is not worth dying for: the whole plan may not leave you clearly easier to kill
    end = min(FIN['steps'][-1]['ehp'] / BASE['ehp'], defence.ratio(FIN['steps'][-1], BASE)) * followed.spent(FOL) if FIN['steps'] else 1   # by EHP and by the weakest hit, thresholds and recovery with it: neither may end clearly lower
    if end >= (.88 if FOCUS == 'boss' else .95): break
    worst = min((s for s in FIN['steps'] if DEFP(s) < 0), key=lambda s: (s['dps_pct'] or 0) / -DEFP(s) if (s['dps_pct'] or 0) > 0 else 99, default=None)
    if not worst: break
    print('left out %s: the whole plan costs too much defence with it (%.2f)' % (worst['key'], end), flush=True); gone = {worst['key']} | set(META[worst['key']].get('with') or []); OUT |= gone; steps, FIN = settle([k for k in steps if k not in gone])
def paid_once(steps, fin):
    """an anoint stays on the amulet it was put on: a plan with a new amulet as well has the amulet first, so it is paid for once (31 Dec 2026)"""
    an, am = (next((k for k in steps if META[k]['kind'] in t and META[k].get('slot', 'Amulet') == 'Amulet'), None) for t in (('anoint',), ('gear', 'unique')))
    if not an or not am or steps.index(an) > steps.index(am) or 'replace' not in E[am]: return steps, fin
    e = E[an]
    if not META[an]['old']:   # the anoint is written under a line of the amulet: one that is on the old and the new one
        L = [html.unescape(l) for l in ITEMS['Amulet']['lines']]; N = pieces.apply(L, E[am]['replace']) or []; to = next((l for l in reversed(L) if l in N and re.search(r'\d', l) and not re.match(r'[A-Z][A-Za-z ]+: ', l)), None)
        if not to: return steps, fin
        e = dict(e, replace=[[to, to + '\nAllocates ' + META[an]['name']]])
    new = [k for k in steps if k != an]; new.insert(new.index(am) + 1, an); was, E[an] = E[an], e
    r = measure({'skill_group': G, 'steps': [E[k] for k in new], 'alone': [E[k] for k in good if k not in new]}, 'auto3')
    if any('error' in q or q.get('breaks') or q['key'] == an and score(q) < floor(an) for q in r['steps']): E[an] = was; return steps, measure({'skill_group': G, 'steps': [E[k] for k in steps], 'alone': [E[k] for k in good if k not in steps]}, 'auto3')
    return new, r
steps, FIN = paid_once(steps, FIN)
ST = {s['key']: s for s in FIN['steps'] if 'error' not in s}
PREV = {b['key']: a for a, b in zip([BASE] + FIN['steps'], FIN['steps'])}   # the build as it stood before each step of the plan
# the caps of the plan's own steps add up to the budget, by gain
gs = [k for k in steps if META[k]['kind'] == 'gear' and META[k]['tier'] != 'cover']; fixed = sum(META[k].get('cap') or (round(META[k]['price'] * 1.3 + .4) if META[k].get('price') else 0) for k in steps if k not in gs)
room = max(len(gs), BUD - fixed); w = {k: max(1, score(ST[k]) if k in ST else 1) for k in gs}
for k in gs: META[k]['cap'] = max(1, int(room * w[k] / sum(w.values())))
past = sum(META[k]['cap'] for k in gs) - room
for k in sorted(gs, key=lambda k: -META[k]['cap']):
    if past > 0 and META[k]['cap'] > 1: d_ = min(past, META[k]['cap'] - 1); META[k]['cap'] = int(META[k]['cap'] - d_); past -= d_

# ---------- the rows ----------
def label(line):   # "+117 to maximum Life" -> ("# to maximum Life", 117), as the trade module words it
    v = nums(line); return re.sub(r'^\+#', '#', re.sub(NUM, '#', line)).strip(), (sum(v) / len(v) if v else None)
def keepers(slot, gone, most=2):
    it = next((i for i in GS['items'] if i['equipment_slot'] == slot), None); out = []
    for l in sorted((it or {}).get('lines') or [], key=lambda l: ((l['removal_delta'] or {}).get('CombinedDPS') or 0) / SHEET * WD + ((l['removal_delta'] or {}).get('TotalEHP') or 0) / EHP * WE):
        if l['group'] in ('implicit', 'rune', 'enchant') or l['text'] in gone or not nums(l['text']): continue
        n, v = label(l['text']); out.append((n, v, l['text']))
        if len(out) >= most: break
    return out
def whole_link(m, f):
    '''a search that weighs the whole piece (gaps.whole): the worn one's score is the bar, what must stay is asked for outright'''
    S = SEARCH.get(m['slot']); P = m['parts']
    if not S: return None
    if m.get('whole'): return whole_search(m, f)
    per = (lambda w: w['e']) if m['tier'] == 'tank' else (lambda w: WD * w['d'] + WE * w['e'])
    gone = {p['old'] for p in P}; L = S['lines']
    ws = gaps.whole([(norm(l['text']), avg(l['text'])) for l in L if nums(l['text'])], {n: (w['id'], per(w), w['max']) for n, w in S['w'].items()}, [(norm(p['old']), avg(p['old']), norm(p['new']), avg(p['new'])) for p in P], f)
    if not ws: return None
    keep = ['total %s resistance >= %d' % (el, v) for el, v in gaps.res_floor([(l['text'], l.get('requirements')) for l in L if l['text'] not in gone]).items()]
    keep += [stat(*label(l['text']), f) for l in L if l['text'] not in gone and KEEPLINE.search(l['text']) and not re.search(r'resistance', l['text'], re.I)]
    return {'label': 'Best %s overall for your build' % re.sub(r' \d$', '', m['slot']).lower(), 'cat': cat(m['slot']), 'stats': keep, 'weights': ws['stats'], 'min': ws['min'], 'tier': 'Best overall'}
def whole_search(m, f):
    '''the same for a step measured with whole rares: the search starts at the least piece that beat the worn one, so the row's range and the search speak of the same items'''
    S = SEARCH[m['slot']]; W = m['whole']; L = S['lines']; per = (lambda w: w['e']) if m['tier'] == 'tank' else (lambda w: WD * w['d'] + WE * w['e'])
    of = lambda T: [(norm(t), avg(t)) for t in T if nums(t)]
    ws = gaps.search({n: (w['id'], per(w), w['max']) for n, w in S['w'].items()}, of(l['text'] for l in L), of(W['grades'][W['up'][0]]['lines']), {n for g in W['grades'].values() for n, _ in of(g['lines'])})
    if not ws: return None
    keep = ['total %s resistance >= %d' % (el, v) for el, v in gaps.res_floor([(l['text'], l.get('requirements')) for l in L]).items()] + [stat(*label(t), f) for t in W['keep'] if KEEPLINE.search(t) and not re.search(r'resistance', t, re.I)]
    return {'label': 'Best %s overall for your build' % re.sub(r' \d$', '', m['slot']).lower(), 'cat': cat(m['slot']), 'stats': keep, 'weights': ws['stats'], 'min': ws['min'], 'tier': 'Best overall'}
def stat(n, v, f):
    if v is None: return n   # a line without a number, like an affinity or a notable
    v = max(1, round(v) - (f < .8)) if 'to Level of all' in n else v * f
    return '%s >= %s' % (n, ('%.1f' % v).rstrip('0').rstrip('.') if v < 5 and v % 1 else int(v))
def naming(stats):
    '''what the trade button says: as many whole stats as fit'''
    out = ''
    for x in stats:
        if ' >= ' not in x: out += (', ' if out else '') + re.sub(r'^(Grants|Allocates) ', '', x); continue
        n, v = x.rsplit(' >= ', 1); m = re.match(r'Adds # to # (.*)', n, re.I)
        t = '%s average %s' % (v, m.group(1)) if m else re.sub(r'\+?#', ('' if '%' in n[:4] else '+') + v, n, count=1).replace('increased ', '').replace('maximum ', '').replace(' to ', ' ', 1 if n.startswith('#') and 'Level' not in n else 0)
        if out and len(out) + len(t) > 84: break
        out += (', ' if out else '') + t
    return out
short = lambda t: t.strip()
def rarer(P):   # said on the row when a commoner mod was taken over one that gains about the same
    o = next((p for p in P if p.get('over')), None)
    if not o: return ''
    if not o['over']['times']: return ' %s would gain about the same, but it cannot roll the ordinary way, so it is harder to find and costs more.' % re.sub(r'^\W*#%?\s*(to\s+)?', '', o['over']['label']).replace(' # to #', '').strip().capitalize()
    return ' %s would gain about the same, but it rolls around %s times less often on this item than %s, so it is harder to find and costs more.' % (re.sub(r'^\W*#%?\s*(to\s+)?', '', o['over']['label']).replace(' # to #', '').strip().capitalize(), ('%.1f' % o['over']['times']).replace('.0', ''), re.sub(r'^[+\d.%\s]+(to\s+)?', '', short(o['new'])))
fits = lambda r: 'boss' if FOCUS == 'boss' and max(r.get('ehp_pct') or 0, DEFP(r)) < 1 else 'both'
say = lambda r: ' and '.join(x for x in ('{dps} boss DPS' if abs(r.get('dps_pct') or 0) >= .1 else '', '{ehp} EHP' if abs(r.get('ehp_pct') or 0) >= .1 else '') if x) or 'no measurable change'
money = lambda v: 'less than 0.1' if v < .1 else ('%.1f' % v if v < 10 else '%.0f' % v)
def statline(s):   # lines that only differ in the damage type read as one
    out, el = [], r'Fire|Cold|Lightning|Chaos|Physical'
    for l in (l for x_ in s for l in str(x_).split('\n')):
        q = re.findall(r'\b(%s)\b' % el, l); t = re.sub(r'\b(%s)\b' % el, '\0', l, count=1) if len(q) == 1 else l; o = next((o for o in out if o[0] == t and q), None)
        if o: o[1] += q
        else: out.append([t, q])
    w = lambda q: q[0] if len(q) == 1 else ', '.join(q[:-1]) + ' and ' + q[-1]
    t = '; '.join(a.replace('\0', w(q)) if '\0' in a else a for a, q in out); return t if len(t) <= 330 else t[:330].rsplit('; ', 1)[0]
need = lambda b: (lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1])([{'str': 'Strength', 'dex': 'Dexterity', 'int': 'Intelligence', 'spirit': 'Spirit', 'mana': 'Mana to keep using your main skill'}.get(x, x.replace(' res', ' resistance')) for x in b])
def LOSE_SUP(old):
    """what the support that goes does, in its own words, and whether Path of Building saw it do anything"""
    t = treepath.support_text(old); share = next((x.get('dps_contribution_pct') for x in SG.get('current_support_impacts') or [] if x.get('name') == old), None)
    seen = 'Path of Building shows no change without it, which mostly means it cannot score that, not that it does nothing. ' if share is not None and abs(share) < .05 else ''
    return ('You lose %s: %s %sKeep it if your build leans on that.' % (old, t.rstrip('.') + '.', seen)) if t else ('You lose what %s does. %sCheck the gem\'s text for conditions Path of Building assumes are met.' % (old, seen))
CONDITIONAL = 'Path of Building counts its full bonus, which only works under a condition. Check that your build really meets it in a fight before you buy.'
upsay = lambda k: (lambda r: ' and '.join(x for x in ('%+.0f%% boss DPS' % r['dps_pct'] if (r.get('dps_pct') or 0) >= 1 else '', '%+.0f%% EHP' % r['ehp_pct'] if (r.get('ehp_pct') or 0) >= 1 else '') if x))(RES.get(k) or {})
UTIL = [k for k in RES if META[k]['kind'] == 'util' and (not META[k].get('up') or META[k]['up'] in RES and val(META[k]['up']) >= 3)]
UTIL = sorted((k for k in UTIL if not META[k].get('up')), key=lambda k: k) + sorted((k for k in UTIL if META[k].get('up')), key=lambda k: -val(META[k]['up']))[:1]   # one unique charm at most
_s = set(); UTIL = [k for k in UTIL if not (META[k]['slot'] in _s or _s.add(META[k]['slot']))][:4]
def locked_words(o, m, r):
    """how to take a locked passive: what opens it, what to refund afterwards, and what else belongs in the same change"""
    say_ = lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1]; t = []; q = m.get('temp') or []
    if m.get('needs'):
        t.append('%s stays locked until you have %s.' % (m['name'], say_(list(dict.fromkeys(map(nname, m['needs']))))))
        if q:
            t.append('Take the %d small passives that lead to them as well (%s), then refund those: once it is open, %s is the path.' % (len(q), say_(['%s (%d)' % (n, c) if c > 1 else n for n, c in collections.Counter(map(nname, q)).items()]), m['name']))
            o['temp'] = q; o['tradeoff'] += ' You need %d more point%s for a moment on the way in, so refund that many elsewhere first and put them back after.' % (len(q), '' if len(q) == 1 else 's')
        o['why'] = 'Path of Building\'s own search does not offer passives that have to be unlocked, so this was worked out and measured on its own.'
    if m.get('swap'): t.append('Swap %s for %s in the same go: %s halves elemental damage.' % (m['swap'][0], m['swap'][1], m['swap'][0]))
    h = (RES.get(m['key']) or r).get('shocked')   # its own part, not what the steps before it did
    if h and h[1] - h[0] >= 10: t.append('Your hits would keep a boss shocked about %d%% of the time, against %d%% now, and that part of the gain is an estimate.' % (h[1], h[0]))
    if ENV.get('POE2_LASTING') and set(m.get('ids') or []) & set(LASTS): t.append('%s puts Exposure on the boss, and with this it does not run out while the boss is Shocked, so the gain counts Exposure as up all the time.' % ((next((c for c in EXPO if c.get('by')), {}).get('by') or ['Your build'])[0]))
    if any(treepath.readable(l, TEXT) for s in m.get('stats') or [] for l in str(s).split('\n')): t.append('Path of Building cannot read some of these lines, so their effect was put in by hand to measure it.')
    o['detail'] = (o['detail'] + ' ' + ' '.join(t)).strip()
def util_row(k):
    m = META[k]; f = m['f']; o = {'key': k, 'fits': 'both', 'do_now': False, 'slot': m['slot'], 'cost': 'Cheap', 'cap': 1, 'evidence': 'Measured as if it were up all the time, price from poe.ninja' if m.get('up') else 'From the game\'s own item data, not measured'}; put = (' in place of ' + m['had']) if m.get('had') else ''
    each = 'It lasts %g seconds before any bonus, and a full one has %d use%s before it needs more charges' % (f['secs'], int(f['max'] // f['use']) if f['use'] else 1, '' if f['use'] and f['max'] // f['use'] == 1 else 's')
    if m.get('flask'):
        w = m.get('was'); amount = '%g %s over %g seconds' % (f[m['flask']], m['flask'].title(), f['secs'])
        o.update(upgrade=m['name'] + put, ladder='+ ' + m['name'], detail='It recovers %s%s.' % (amount, ', against %g over %g now' % (w['f'][m['flask']], w['f']['secs']) if w else ''), links=[{'label': m['name'], 'base': m['name'], 'stats': []}],
                 why='It is the best %s flask for your level.%s' % (m['flask'], '' if w else ' There is none in your Path of Building code.' + (' Your main skill uses Mana faster than it comes back.' if m['flask'] == 'mana' else '')), tradeoff='Path of Building does not count flasks, so there is no gain to show. ' + ('Your current one may have better mods: move up when you find one with extra charges or more recovery.' if w else 'If you do use one in game, only the code is missing it.'))
    elif m.get('up'):
        o.update(upgrade=m['name'] + put, ladder='+ ' + m['name'], cap=max(1, round(m['price'] * 1.3 + .4)), cost='Gear', links=[{'label': m['name'], 'unique': m['name'], 'cat': None, 'stats': []}],
                 detail='While it is up: %s. That is not in the gain shown, because it is not up all the time. poe.ninja has it at %s div.' % (upsay(m['up']), money(m['price']) if m['price'] < .1 else 'about ' + money(m['price'])),
                 why='Of the unique charms Path of Building can score, it does the most for your build while it lasts.', tradeoff='It only works when %s. %s.%s' % (f['when'], each, ' You lose the mods on your current one.' if m.get('had') else ''))
    else:
        o.update(upgrade=m['name'] + put, ladder='+ ' + m['name'], detail='It switches on by itself when %s, and stops it%s.' % (f['when'], '. One with a good Guard roll also takes about %d damage for you each time' % nums(m['guard'])[0] if m.get('guard') else ''),
                 links=[{'label': m['name'] + (', %d+ Guard' % (nums(m['guard'])[0] * .8) if m.get('guard') else ''), 'base': m['name'], 'stats': [stat(*label(m['guard']), .8)] if m.get('guard') else []}],
                 why=('You cannot be affected by %s anyway (%s), so %s never fires.' % (m['dead'][0], m['dead'][1], m['had']) if m.get('dead') else 'You have a charm slot with nothing in it.') + ' %s.' % m['text'],
                 tradeoff='%s. Path of Building cannot score this, so there is no gain to show.%s' % (each, '' if m.get('had') else ' If you do wear one in game, only the code is missing it.'))
    rows.append(o)
def gem_text(n):   # what a skill does, in its own first sentence
    t = ' '.join(treepath.skill_text(n).replace('\\n', ' ').split()); one = re.split(r'(?<=[a-z)])\. ', t)[0].rstrip('.'); return one + '.' if 10 < len(one) <= 170 else ''
def ascu(m):
    """the unread lines of an ascendancy pick and of the one it replaces"""
    ids = lambda n: [i for i in map(int, (k for k in TR if str(k).isdigit())) if node(i).get('ascendancyName') and nname(i) == ' '.join(str(n).split())]; return unread_say(ids(m['old']), GONE) + unread_say(ids(m['name']), GOT)
def gap_row(o, m, r, st, brk):
    """the rows of gaps.py's candidates"""
    kd = m['kind']; p = m.get('price') or 0; cost_ = lambda v: '%s div' % money(v) if v >= .1 or not DIVEX else '%s Exalted Orb%s' % ('%.1f' % (v * DIVEX), '' if abs(v * DIVEX - 1) < .05 else 's'); G_ = say(r)
    if kd == 'rune':
        o.update(upgrade=('%s in place of %s' % (m['name'], m['old'])) if m['old'] else '%s in your empty socket' % m['name'], slot=m['slot'], cost='Cheap', cap=max(1, round(p * 1.3 + .4)), do_now=st, ladder='+ %s: %s' % (m['slot'], m['name']),
                 detail='%s: %s. About %s.' % ('; '.join(m['lines']), G_, cost_(p)), why='Of the runes and soul cores that fit your %s, this one does the most for you here.' % m['slot'].lower(),
                 tradeoff=('You lose %s, and the old rune is destroyed.' % '; '.join(m['lost']) if m['old'] else 'Nothing is lost: the socket is empty in your build code.') + ' If you replace the item, the rune goes with it.' + brk)
    elif kd == 'catalyst':
        o.update(upgrade='%s Catalysts on %s' % (m['name'], m['slot'].lower().replace('amulet', 'your amulet').replace('ring', 'ring')), slot=m['slot'], cost='Cheap', cap=max(1, round(p * 1.3 + .4)), do_now=st, ladder='+ %s: %s Catalysts' % (m['slot'], m['name']),
                 detail='20%% quality of this kind: %s. About %s for ten of them.' % (G_, cost_(p)), why='Quality on jewellery makes every mod of one kind stronger, and this kind helps you most.', tradeoff='It replaces any other quality on the item. If you replace the item, the quality goes with it.' + brk)
    elif kd == 'quality':
        o.update(upgrade='Bring %s to 20%% quality' % m['name'], slot=m['slot'], cost='Cheap', cap=1, do_now=st, ladder='+ %s: 20%% quality' % m['slot'], detail='It is at %d%% now. %s.' % (m['had'], G_[0].upper() + G_[1:] if not G_.startswith('{') else G_), why='Quality is the cheapest gain an item can have.', tradeoff="It takes some %s. Nothing else on the item changes." % ("Blacksmith's Whetstones" if m['weapon'] else "Armourer's Scraps"))
    elif kd == 'jewel':
        ids = m.get('ids') or []; dn = ', '.join(dict.fromkeys(map(nname, m.get('drop') or [])))
        o.update(upgrade=('A%s %s with %s' % ('n' * (m['name'][:1] in 'AEIO'), m['name'], ' and '.join(m['lines'][:2]))) + (' in a new socket (%d point%s)' % (len(ids), '' if len(ids) == 1 else 's') if ids else ' in your empty socket' if not m['had'] else ''), slot='Jewel', cost='Gear', cap=max(1, round(BUD * .06)), ladder='+ Jewel: ' + m['lines'][0],
                 detail='Measured with %s: %s. Budget share %g div, a cap and not a price.' % (', '.join(m['lines']), G_, max(1, round(BUD * .06))), why='These are the four mods this build gains most from on one jewel.',
                 tradeoff=('You give up %s for the way to the socket.%s ' % (dn, unread_say(m.get('drop'), GONE)) if dn else 'The way to the socket uses points from levelling. ' if ids else 'It takes the place of %s. ' % m['had'] if m['had'] else '') + 'All four together are rare: two or three of them is a good buy.' + brk,
                 links=[{'label': naming([stat(*label(l), .8) for l in m['lines'][:3]]), 'cat': 'jewel', 'stats': [stat(*label(l), .8) for l in m['lines'][:3]]}])
    elif kd == 'buff' and m.get('short'):
        o.update(upgrade='%s, once you have %d more Spirit' % (m['name'], m['short']), slot='Skill gems', cost='Spirit', do_now=False, ladder='+ ' + m['name'], detail='It takes %d Spirit. %s.' % (m['cost'], G_[0].upper() + G_[1:] if not G_.startswith('{') else G_),
                 why='It is the buff you gain most from, and you are only %d Spirit short.' % m['short'], tradeoff='You cannot use it yet. Spirit can roll on amulets, and some passives and runes give it. Read the gem: some buffs only work under a condition.')
    elif kd == 'buff':
        o.update(upgrade='%s%s' % (m['name'], ' in place of %s' % m['old'] if m['old'] else ''), slot='Skill gems', cost='Spirit', do_now=st, ladder='+ ' + m['name'], detail='It takes %d Spirit. %s.' % (m['cost'], G_[0].upper() + G_[1:] if not G_.startswith('{') else G_),
                 why='You have the Spirit for it.' if not m['old'] else 'It does more for you than %s for the Spirit it takes.' % m['old'], tradeoff=(('Path of Building shows no change without %s, which mostly means it cannot score what it does. Read both before you swap.' if 'blind' in (m.get('flags') or []) else 'You lose %s, and Path of Building may not count everything it does.') % m['old'] if m['old'] else 'It uses Spirit you could want for something else.') + ' Read the gem: some buffs only work under a condition.' + brk)
    elif kd == 'osup':
        o.update(upgrade='%s on %s' % (m['name'], m['host']), slot='Skill gems', cost='Spirit' if not p else 'Gear', do_now=st and not p, ladder='+ ' + m['name'], detail='It works for you whichever skill it sits on%s. %s.%s' % (' and takes %d Spirit' % m['cost'] if m['cost'] > 0 else '', G_[0].upper() + G_[1:] if not G_.startswith('{') else G_, ' About %s.' % cost_(p) if p else ''),
                 why='%s has a socket free.' % m['host'] if not m['swap'] else 'It does more for you than %s there.' % m['swap'], tradeoff=('You lose %s on %s. ' % (m['swap'], m['host']) if m['swap'] else '') + 'It needs the Spirit and a support socket on that gem.' + brk)
        if p: o['cap'] = max(1, round(p * 1.3 + .4))
    elif kd == 'asc':
        o.update(upgrade='%s in place of %s' % (m['name'], m['old']), slot='Passives', cost='Points' if m['nodes'] else 'Free', do_now=st, ladder='+ ' + m['name'], detail='%s. %s.' % ('; '.join(' '.join(str(s).split()) for s in m['stats']).rstrip('.'), G_[0].upper() + G_[1:] if not G_.startswith('{') else G_),
                 why='It is a pick of your ascendancy you can change, and this one measures better.', tradeoff=('You lose: %s.' % '; '.join(' '.join(str(s).split()) for s in m['lost'])[:260]) + ascu(m))
    elif kd == 'ujewel':
        ids = m.get('ids') or []; dn = ', '.join(dict.fromkeys(map(nname, m.get('drop') or []))); L = m['lines']; cap_ = max(1, round((p or .5) * 2 + .4)); sts = [stat(*label(l), .8 if 'to Level' in l else .6) for l in L]
        if m.get('old'): o.update(upgrade="%s with %s in place of %s" % (m['name'], L[0][7:], m['old']), detail='%s. A new one costs about %s, more with the three you want.' % (G_[0].upper() + G_[1:] if not G_.startswith('{') else G_, cost_(p)), why='Of all the affinities of that size, this one does the most for you.', tradeoff='You lose %s. All three together are rare, so take the two that matter most.' % m['old'])
        else: o.update(upgrade='%s with %s%s' % (m['name'], ' and '.join(L), ' in a new socket (%d point%s)' % (len(ids), '' if len(ids) == 1 else 's') if ids else ' in your empty socket'), detail='Measured with just %s: %s. Any %s is about %s; the right one costs more.' % ('that line' if len(L) == 1 else 'those two', G_, m['name'], cost_(p)), why=m['why'],
                       tradeoff=('You give up %s for the way to the socket.%s ' % (dn, unread_say(m.get('drop'), GONE)) if dn else 'The way to the socket uses points from levelling. ' if ids else '') + 'Its lines are random, so check the listing before you buy. You can only wear one.' + (' The plan above already gives you %s, and a notable only counts once: after the plan, look for another in its place and expect less than this.' % ' and '.join(m['twice']) if m.get('twice') else ' If you anoint one of these, look for another in its place.' if m['name'] == 'Megalomaniac' else '')); o['upgrade'] = o['upgrade'].replace('Allocates ', '')
        o.update(slot='Jewel', cost='Gear', cap=cap_, do_now=False, ladder='+ Jewel: ' + m['name'], links=[{'label': naming(sts), 'unique': m['name'], 'cat': None, 'stats': sts}])
    elif kd == 'corr':
        L = m['lines']; uq = m['rarity'] == 'UNIQUE'; cap_ = max(1, round((p or 0) * 2.5 + BUD * .05)); sts = [stat(*label(l), .7) for l in L]
        o.update(upgrade='%s, already corrupted with %s' % (m['name'] if uq else 'Your next %s' % re.sub(r'^(first|second) ', '', slot_word(m['slot'])), ' and '.join(L)), slot=m['slot'], cost='Gear', cap=cap_, do_now=False, ladder='+ %s: corrupted' % m['slot'], detail='%s%s.' % ('It makes room for %s: ' % m['buff'] if m.get('buff') else '', G_ if m.get('buff') or G_.startswith('{') else G_[0].upper() + G_[1:]),
                 why='Only corrupting can add this line, and %d of the %d it can add to your %s would help you.' % (m['odds'] + (slot_word(m['slot']),)), tradeoff=('Buy one that has it. ' if uq else 'It is worth paying extra for when you replace this piece. ') + 'Do not try it on your own: about one time in four a Vaal Orb adds a line, and one time in four it changes the mods. A corrupted item cannot be crafted on any more.' + brk,
                 links=[{'label': naming(sts), 'unique': m['name'], 'cat': None, 'stats': sts, 'corrupted': True}] if uq else [])
    elif kd == 'limb':
        o.update(upgrade='%s in your %s %s slot' % (m['name'].replace('Sprinters', "Sprinter's"), 'second' if m['n'] else 'empty', m['part']), slot='Body part', cost='Cheap', cap=1, do_now=False, ladder='+ ' + m['name'], detail='%s: %s.' % (m['lines'][0], G_), why='That slot is empty in your build code, and this is the best %s for you.' % m['part'], tradeoff='They come from the Vaal Temple, and you lose them when you die.')
    elif kd == 'skill':
        o.update(upgrade='Add %s' % m['name'], slot='Skill gems', cost='Cheap', cap=1, do_now=False, ladder='+ ' + m['name'], detail='Used beside %s: %s, while it is on the boss.' % (MNAME, G_), why=('Your build does more to an enemy that has a %s on it, whichever one it is: %s measured the same, so take the one you like.' % (m['fam'].capitalize(), ' and '.join(m['same'])) if m.get('same') else gem_text(m['name']) or 'It helps your main skill.'), tradeoff='It is one more button to press%s, and it needs a free skill slot and its attributes. Path of Building counts it as always up.' % (', and you can have one %s at a time' % m['fam'] if m['fam'] in ('curse', 'mark') else ''))
    elif kd == 'swaprune':
        o.update(upgrade='%s on %s in weapon set %d' % (m['name'], m['item'], m['wset']), slot='Weapon set %d' % m['wset'], cost='Cheap', cap=max(1, round(p * 1.3 + .4)), do_now=False, ladder='+ Set %d: %s' % (m['wset'], m['name']), detail='%s. While that set is out: %s. About %s.' % ('; '.join(m['lines']), ' and '.join('%+.1f%% %s' % (v, l) for v, l in zip(m['pct'], ('damage', 'EHP')) if abs(v) >= .1), cost_(p)),
                 why='That weapon has an empty rune socket%s.' % ('' if m['n'] == 1 else ', and so has the other one'), tradeoff='It does nothing while your main weapons are out, so it is not in the plan or its numbers.')
    elif kd == 'gemq':
        o.update(upgrade='%s to 20%% quality' % m['name'], slot='Skill gems', cost='Cheap', cap=1, do_now=st, ladder='+ %s quality' % m['name'], detail='It is at %d%% now. %s.' % (m['had'], G_[0].upper() + G_[1:] if not G_.startswith('{') else G_), why="Gem quality is a small, lasting gain.", tradeoff="It takes Gemcutter's Prisms.")
    elif kd == 'gem21':
        o.update(upgrade='A level 21 %s' % m['name'], slot='Skill gems', cost='Gear', cap=max(1, round(BUD * .06)), ladder='+ Level 21 ' + m['name'], detail='%s. Budget share %g div, a cap and not a price.' % (G_[0].upper() + G_[1:] if not G_.startswith('{') else G_, max(1, round(BUD * .06))), why='Level 20 is as far as a gem goes by itself. A corrupted one can be level 21.',
                 tradeoff='Buy one that is already level 21. Corrupting your own can just as well lower it.')
rows = []; main_skill = load_.get('main_skill') or 'Your main skill'
ODD = re.compile(r'\b(cannot|can\'t|instead|is always|are always|always|never|you have no|is (?:zero|0)\b|converted to|count(?:s)? as|only (?:while|if|when)|removes? all|no longer|unaffected|immune|sacrifice|lose all|equal to|at the cost|in place of)\b', re.I)
def whole(L, n):   # as many whole lines as fit: cut inside one, a card read "if Equipped Helmet has hi." (29 Dec 2026)
    out = [str(x).rstrip('.') for x in L]; k = len(out)
    while k > 1 and len('; '.join(out[:k])) > n: k -= 1
    return '; '.join(out[:k]) + ('; and more' if k < len(out) else '')
def pcts(d, e):
    """'+4% boss DPS and -1% EHP', in whole percent from 3 up"""
    w = lambda v: ('%+.0f%%' if abs(v) >= 3 else '%+.1f%%') % v; t = ['%s %s' % (w(v), n) for v, n in ((d, 'boss DPS'), (e, 'EHP')) if abs(v) >= .1]; return ' and '.join(t) or 'no change'
def stacked_range(m, r):
    """{grade: (dps, ehp)} of the pieces measured, on top of what the plan has by then: each one's own gain against the main piece's, carried over"""
    W = m['whole']; b = W['grades'][W['main']]; to = lambda v, a, s: ((1 + v / 100) / max(.05, 1 + a / 100) * (1 + s / 100) - 1) * 100
    return {g: (round(to(q['dps'], b['dps'], r.get('dps_pct') or 0), 1), round(to(q['ehp'], b['ehp'], r.get('ehp_pct') or 0), 1)) for g, q in W['grades'].items()}
def whole_words(o, m, r, brk):
    """the words of a gear step that was measured as a whole item, and the range the page shows"""
    W = m['whole']; R_ = stacked_range(m, r); order_ = [g for g in ('cheap', 'fair', 'good') if g in R_]; others = [g for g in order_ if g != W['main']]
    IL = ITEMS[m['slot']]['lines']; on_ = ['runes'] * any('{rune}' in l for l in IL) + ['anoint'] * any('Allocates ' in l for l in IL)
    lines = lambda g: ', '.join(W['grades'][g]['lines']); bad = [g for g in order_ if g not in W['up'] and order_.index(g) < order_.index(W['main'])]
    if m['tier'] != 'cheap' and len(W['up']) > 1:
        x_, ends = W['grades'][W['main']], (W['grades'][W['up'][0]], W['grades'][W['up'][-1]]); times = lambda n: [round((1 + q[n] / 100) / max(.05, 1 + x_[n] / 100), 4) for q in ends]
        o['range'] = {'dps': times('dps'), 'ehp': times('ehp'), 'from': W['up'][0], 'to': W['up'][-1]}   # as a multiple of what the row itself gives, so it holds in every plan
    o['detail'] = 'Measured as a whole new item in place of yours: %s. That one gives %s.%s Budget share %g div, a cap and not a price.' % (', '.join(W['new'] + W['keep']), say(r), ''.join(' %s%s (%s) %s %s.' % (GRADE[g][0].upper(), GRADE[g][1:], lines(g), 'gives', pcts(*R_[g])) for g in others) if m['tier'] != 'cheap' else '', m['cap'])
    if m['tier'] in ('best', 'tank'):
        o['why'] = ('Yours leaves room: even a cheap one with a few good lines beats it as a whole.' if W['main'] == 'fair' else 'Yours is good, so only a strong one beats it as a whole.' if W['main'] == 'good' else 'Even a cheap one beats yours.') + (' This is the most survival the slot can add.' if m['tier'] == 'tank' else '') + rarer(m['parts'])
        if W['main'] == 'fair' and W['up'][0] == 'fair': o['why'] = 'A fair one beats yours as a whole.' + (' This is the most survival the slot can add.' if m['tier'] == 'tank' else '') + rarer(m['parts'])
    else: o['why'] = 'A cheap one already beats yours, so it is a fair stop on the way to the better one.'
    o['tradeoff'] = ('You lose: %s.' % whole([short(t) for t in W['lost']], 170) if W['lost'] else 'Every kind of line you have is on the new one too, so check that they roll as high as named here.') + (' Do not settle for less: %s measured no better than yours.' % ' and '.join(GRADE[g] for g in bad) if bad else '') + (' The numbers count your %s on the new one.' % ' and '.join(on_) if on_ else '') + (' What a Vaal Orb added to yours is gone.' if any(o_.startswith('Implicits:') for o_, _ in E[m['key']]['replace']) else '') + brk
def row(k):
    m, st = META[k], k in ST; r = ST.get(k) or RES[k]; o = {'key': k, 'fits': fits(r), 'do_now': False}; br = r.get('breaks') or []
    lack = ['%d %s' % (r['attrs'][b][1] - r['attrs'][b][0], need([b])) for b in br if b in (r.get('attrs') or {})]
    brk = (' On its own it leaves you short of %s, so cover that first.' % need(br)) if br and not lack else (' On its own it leaves you %s short%s, so find that first.' % (' and '.join(lack), '' if len(lack) == len(br) else ', and under a resistance cap')) if br else ''
    if m['kind'] in ('passive', 'respec'):
        n = len(m['ids']); dr = m.get('drop') or []; lost = ''.join(' %s: %s.' % (nname(i), whole(node(i).get('stats') or [], 220)) for i in dr if node(i).get('isNotable')); dn = ', '.join(dict.fromkeys(map(nname, dr)))
        o.update(upgrade='%s (%d point%s)' % (m['name'], n, '' if n == 1 else 's') if m['kind'] == 'passive' else 'Respec into ' + m['name'], slot='Passives', cost='Points', do_now=st, ladder='+ ' + m['name'],
                 detail='%s. %s.' % ((statline(m['stats']) if m.get('stats') else 'Moves %d points' % n).rstrip('.'), say(r)[0].upper() + say(r)[1:] if not say(r).startswith('{') else say(r)),
                 why='It widens your main skill, so each use reaches more of a pack. A boss does not notice it.' if m.get('wide') and max(r.get('dps_pct') or 0, r.get('ehp_pct') or 0) < 2 else ('One of the best %s gains per point your tree can still reach.%s' % ('defence' if (r.get('ehp_pct') or 0) > (r.get('dps_pct') or 0) else 'damage' if (r.get('dps_pct') or 0) > 0 or m.get('side') == 'dps' else 'defence', ' It is a keystone: it changes how the build works, not only its numbers.' if m.get('keystone') else '')) if m['kind'] == 'passive' else 'The optimiser found these points do more here than where they are now.',
                 tradeoff=('You give up %s.%s%s' % (dn, lost, unread_say(dr, GONE) or (' %s are in none of these numbers, so look for those before you do.' % ('What your minions have in Life and resistances, and Area and movement,' if MINION and any(MINLIFE.search(str(t)) for i in dr for t in node(i).get('stats') or []) else 'Decay, and what your other skills do with it,' if any('decay' in str(t).lower() for i in dr for t in node(i).get('stats') or []) else 'Area, movement and ailments') if any(UNSEEN.search(str(t)) or MINION and MINLIFE.search(str(t)) for i in dr for t in node(i).get('stats') or []) else ''))) if dr else 'It uses points from levelling, so other passives wait.')
        if m.get('set'):
            w = m['set']; room = ST0.room(w); also = [n for n in (SETS.get(G) or {}).get('sets', []) if n != w and n in SETNUMS]
            o.update(upgrade='%s in weapon set %d (%d point%s)' % (m['name'].strip(), w, n, '' if n == 1 else 's'), ladder='+ %s (weapon set %d)' % (m['name'].strip(), w),
                     why=('Weapon set %d holds fewer passives than your largest set, so it has %d point%s open. Filling %s costs nothing.' % (w, room, '' if room == 1 else 's', 'it' if room == 1 else 'them') if not dr else
                          '%s is used in weapon set %d, so this only has to be there.%s' % (main_skill, w, ' What it gives up on the main tree opens points in your other weapon sets.' if any(i in ST0.core for i in dr) else '')),
                     tradeoff=(o['tradeoff'] + ' ' if dr else '') + 'It only works while weapon set %d is out.' % w + (' %s can also be used from weapon set %s, where these are not active.' % (main_skill, ' and '.join(map(str, also))) if also else ''))
        if m.get('needs') or m.get('temp') or m.get('swap') or (RES.get(k) or {}).get('shocked') or treepath.lines_for(m.get('stats'), TEXT) != [l for s in m.get('stats') or [] for l in str(s).split('\n')]: locked_words(o, m, r)
    elif m['kind'] in ('rune', 'catalyst', 'quality', 'jewel', 'buff', 'osup', 'asc', 'gemq', 'gem21', 'ujewel', 'corr', 'limb', 'skill', 'swaprune'): gap_row(o, m, r, st, brk)
    elif m['kind'] == 'gem' and not m['old']:
        before = [g for g in steps if META[g]['kind'] == 'gem' and not META[g]['old']]; n = 1 + len(SG.get('current_support_impacts') or []) + (before.index(k) if k in before else 0); orb = {3: 'a Lesser Jeweller\'s Orb', 4: 'a Greater Jeweller\'s Orb', 5: 'a Perfect Jeweller\'s Orb'}.get(n)
        o.update(upgrade='Add ' + m['name'], slot=load_.get('main_skill') or 'Main skill', cost='Free' if n < 5 else 'Gear', do_now=st and n < 4, ladder='+ ' + m['name'], detail=say(r) + '.',
                 why='Your main skill has %d support%s and can hold 5.' % (len(SG.get('current_support_impacts') or []), '' if len(SG.get('current_support_impacts') or []) == 1 else 's'), tradeoff=('It needs a free support socket%s. ' % (' (%s if the gem has none left)' % orb if orb else '')) + 'Each support also raises the skill\'s Mana cost.' + brk)
    elif m.get('tier') == 'new':
        L = m['lines']; stats = [stat(*label(l), .7) for l in L]
        els = [x.group(1).lower() for x in (re.search(r'to (\w+) Resistance', l) for l in L) if x]; rest = [l for l in L if not re.search(r'to \w+ Resistance', l)]   # every resistance on it is named, not only the first
        o.update(upgrade='Rare %s with %s' % (re.sub(r' \d$', '', m['slot']).lower(), ' and '.join(rest[:2] + (['%s resistance' % (', '.join(els[:-1]) + ' and ' + els[-1] if len(els) > 1 else els[0])] if els else []))), slot=m['slot'], cost='Gear', cap=m['cap'], ladder='+ %s: %s' % (m['slot'], L[-1]),
                 detail='Measured as a %s with %s: %s. Budget share %g div, a cap and not a price.' % (m['base'], ', '.join(L), say(r), m['cap']), why='You wear %s there, so any fair rare is a big step.' % ('a plain item (%s)' % m['had'] if m.get('had') else 'nothing'),
                 tradeoff=('You lose what %s gives you. ' % m['had'] if m.get('had') else 'Nothing is lost. ') + 'Put resistances first until all three are at 75%.' + brk, links=[{'label': naming(stats), 'cat': cat(m['slot']), 'stats': stats}])
    elif m['kind'] == 'gem':
        o.update(upgrade='%s in place of %s' % (m['name'], m['old']), slot=load_.get('main_skill') or 'Main skill', cost='Free' if not m['price'] else 'Gear', do_now=st and not m['price'], ladder='+ ' + m['name'],
                 detail='%s%s.%s' % ((m['does'].rstrip('.') + '. ') if m.get('does') else '', say(r), (' About %s div on poe.ninja.' % money(m['price'])) if m['price'] else ''),
                 why='%s is the support your main skill loses least without.' % m['old'],
                 tradeoff=(CONDITIONAL if 'conditional' in (m.get('flags') or []) else LOSE_SUP(m['old'])) + brk)
        if m['price']: o['cap'] = max(1, round(m['price'] * 1.3 + .4))
        if m.get('link'): o['_url'] = m['link']
    elif m['kind'] == 'anoint':
        ch = re.search(r'to Maximum (Frenzy|Power|Endurance) Charges', ' '.join(m['stats'])); pr = money(m['price']) if m['price'] < .1 else 'about ' + money(m['price'])
        o.update(upgrade='Anoint your amulet with %s' % m['name'], slot='Amulet', cost='Cheap' if m['price'] < 1 else 'Gear', cap=max(1, round(m['price'] * 1.2 + .4)), ladder='+ Anoint: ' + m['name'],
                 detail='%s. %s. It takes %s, %s div on poe.ninja.' % (statline(m['stats']).rstrip('.'), say(r), ', '.join(m['emo']), pr),
                 why='An anoint gives you a notable without points or pathing%s.' % (', and this one does more for you than %s' % m['old'] if m['old'] else ', and your amulet has none'),
                 tradeoff=(('You lose %s. ' % m['old']) if m['old'] else '') + ('It only helps when you reach the extra %s Charge before you spend them. ' % ch[1] if ch else '') + ('It goes on the new amulet of this plan, so get that one first and pay for the anoint once.' if k in steps and any(META[q]['kind'] in ('gear', 'unique') and META[q].get('slot') == 'Amulet' for q in steps) else 'You pay again if you change amulet later.') + brk)
    elif m['kind'] == 'unique':
        lost = ', '.join('%s %+d%%' % (a.lower(), v) for a, v in (m.get('res') or {}).items())
        odd = [re.sub(r'[{}]', '', re.sub(r'\{[^}]*\}', '', l)).strip() for l in (UTEXT.get(m['name']) or '').split('\n') if ODD.search(l) and not re.match(r'(Rarity|Implicits|Item Level|Quality|Sockets|LevelReq|Requires)', l.strip())]; odd = list({re.sub(r'[\d.]+', '#', l): l for l in odd}.values())[:3]   # lines no number can judge: they change what the build can do (one per line, whatever its roll or variant)
        deeper = ['%s (%d under the cap today)' % (a.lower(), 75 - BASE['res'][a.lower()]) for a, v in (m.get('res') or {}).items() if v < 0 and BASE['res'].get(a.lower(), 75) < 75]
        o.update(upgrade=m['name'], slot=m['slot'], cost='Gear', cap=m['cap'], ladder='+ ' + m['name'], links=[{'label': m['name'], 'unique': m['name'], 'cat': cat(m['slot']), 'stats': []}],
                 detail='%s with middle rolls, in place of %s. poe.ninja has it at %s div.' % (say(r), ITEMS[m['slot']]['name'], money(m['price']) if m['price'] < .1 else 'about ' + money(m['price'])),
                 why='Of the uniques that fit this slot and your budget, it measured among the best on your build.',
                 tradeoff=('It needs %s first, or you drop below a resistance cap. ' % ' and '.join('%s on your %s' % (short(META[c]['parts'][0]['new']), META[c]['slot'].lower()) for c in m['with']) if m.get('with') else '') + ('It changes your resistances (%s).' % lost if lost else 'You lose every mod on the item you wear now.') + (' It changes how the build works: %s.' % '; '.join(odd) if odd else '') + (' That takes from %s, so close %s first.' % (' and '.join(deeper), 'those gaps' if len(deeper) > 1 else 'that gap') if deeper else '') + brk + ' Read its text: some uniques only work with a certain way of playing.')
    else:
        P = m['parts']; ch = ' and '.join('%s instead of %s' % (short(p['new']), short(p['old'])) if p['old'] else '%s in the suffix it has open' % short(p['new']) for p in P); ks = keepers(m['slot'], {p['old'] for p in P}, 2 if m['tier'] != 'cheap' else 1)
        f = .85 if m['tier'] != 'cheap' else .7
        stats = [stat(*label(p['new']), f) for p in P] + [stat(n, v, f) for n, v, _ in ks]
        WH = m.get('whole')
        if WH: stats = ([stat(*label(t), f) for t in WH['new'][:3]] + [stat(*label(t), 1 if 'esistance' in t else f) for t in WH['keep']])[:5]
        fixed = [p for p in P if p['group'] == 'fractured'] or ITEMS[m['slot']]['corrupted']
        o.update(upgrade='%s%s with %s' % ('Cheaper: ' if m['tier'] == 'cheap' else '', m['slot'], ' and '.join(short(p['new']) for p in P)), slot=m['slot'], cost='Cheap' if m['tier'] == 'cheap' else 'Gear', cap=m['cap'],
                 ladder='+ %s: %s' % (m['slot'], short(P[0]['new'])), detail='%s: %s. Budget share %g div, a cap and not a price.%s' % (ch, say(r), m['cap'], ' Your current one cannot be changed there, so this means a new item.' if fixed else ''),
                 why={'best': 'It swaps the line%s that help%s you least on this piece for what helps you most.' % (('s', '') if len(P) > 1 else ('', 's')), 'cheap': 'Most of the idea at an easier roll, for less.', 'tank': 'The most survival this slot can add.', 'fixc': 'Your chaos resistance is %d%%, and 75%% is worth aiming for. Path of Building\'s EHP barely counts it, so it is listed on what it does and not on its gain.' % BASE['res'].get('chaos', 0), 'fix': 'Your %s resistance is %d%% under the cap, which makes every hit of it hurt more. %s' % (m.get('el'), 75 - BASE['res'].get(m.get('el'), 75), 'This closes the gap.' if shut(k) else 'This closes part of the gap.'), 'cover': 'It covers the resistance you lose with %s, which comes next.' % (META[m['cover']]['name'] if m.get('cover') else '')}[m['tier']] + rarer(P),
                 tradeoff=('You lose: %s. Keep your other good lines, above all the resistances.' % '; '.join(short(p['old']) for p in P) if P[0]['old'] else 'Nothing is lost if you add it to yours. On a new piece, keep the lines you have, above all the resistances.') + brk,
                 links=[{'label': naming(stats), 'cat': cat(m['slot']), 'stats': stats, 'tier': 'These lines'}] if cat(m['slot']) else [])
        if WH: whole_words(o, m, r, brk)
        wl = whole_link(m, f) if not SOLO and o['links'] and m['tier'] in ('best', 'cheap', 'tank') else None
        if wl: o['links'].insert(0, wl); o['why'] += (' The first search weighs every stat on a piece by what it does for your build, lists the best first and starts at %s of these, so its pieces need not have these lines.' % GRADE[WH['up'][0]] if WH else ' The first search weighs every stat on a piece by what it does for your build and lists the best first: what it shows beats your %s as a whole, with other lines than these.' % re.sub(r' \d$', '', m['slot']).lower())
        # catalyst quality or a magnitude line makes the worn piece read higher than it rolled, and the search asks for what rolled
        up_ = [(a, b) for a, b, imp_ in gaps.raised(ITEMS[m['slot']]) if not imp_ and a not in {p['old'] for p in P}]
        if up_ and WH: o['tradeoff'] += ' Your %s has quality or a magnitude line that raises its other lines. The numbers count the same quality on the new one, so put a catalyst on it.' % re.sub(r' \d$', '', m['slot']).lower() if any(l.startswith('Catalyst:') for l in ITEMS[m['slot']]['lines']) else ''
        elif up_: o['tradeoff'] += ' Your %s reads higher than it rolled, from its quality or a magnitude line: %s. The search asks for what rolled, so a piece from it gives less than yours does now. Make up the difference on other gear.' % (re.sub(r' \d$', '', m['slot']).lower(), '; '.join('%s (%s rolled)' % (short(b), ' to '.join('%g' % v for v in nums(a))) for a, b in up_))
    if brk and not m.get('short') and brk.strip() not in (o.get('tradeoff') or ''): o['tradeoff'] = ((o.get('tradeoff') or '') + brk).strip()   # whatever kind of row it is, what it leaves you short of is said
    nk = list(m.get('with') or [])   # what has to be done before this step: the pieces that cover what it takes away, and the fix for a resistance it lowers further
    if m['kind'] == 'unique': nk += [f for f in FIX if META[f].get('el') in [a_.lower() for a_, v_ in (m.get('res') or {}).items() if v_ < 0] and f not in nk]
    if nk: o['needs_keys'] = nk
    if WC and abs(r.get('clear_d') or 0) >= 3 and re.search('no measurable change', o.get('detail') or '', re.I): o['detail'] = re.sub('no measurable change', 'Boss damage and EHP stay the same' if 'No measurable' in o['detail'] else 'boss damage and EHP stay the same', o['detail'], flags=re.I)
    if WC and abs(r.get('clear_d') or 0) >= 3: o['tradeoff'] = ((o.get('tradeoff') or '') + ' While mapping: each use reaches roughly %d%% %s of a pack (an estimate from area, projectiles and chaining).' % (abs(r['clear_d']), 'more' if r['clear_d'] > 0 else 'less')).strip()
    if WM and abs(r.get('move_d') or 0) >= 1: o['tradeoff'] = ((o.get('tradeoff') or '') + ' While mapping: %+g%% movement speed, which this plan counts.' % r['move_d']).strip()
    on_ = (PREV.get(k) if k in ST else None) or BASE   # a step of the plan is read against the step before it
    for t_ in defence.moved(r, on_): o['tradeoff'] = ((o.get('tradeoff') or '') + ' ' + t_).strip()   # what EHP does not show, and the plan weighs: the weakest hit, the chaos hit, thresholds, recovery
    b_, n_ = (on_.get('regen') or [0, 0])[1], (r.get('regen') or on_.get('regen') or [0, 0])[1]   # energy shield recharge stops while you are hit, so nothing counts it: a step that moves it says so
    if abs(n_ - b_) >= max(10, .2 * b_): o['tradeoff'] = ((o.get('tradeoff') or '') + ' It also %s %d a second of energy shield recharge, which only runs once you stop being hit and is not counted.' % ('adds' if n_ > b_ else 'costs you', abs(n_ - b_))).strip()
    bm, rm = BASE.get('mana'), r.get('mana'); pm = (PREV.get(k) or {}).get('mana') or bm if k in ST else bm   # for a step of the plan: against the step before it
    if bm and rm and pm and not bm[2] and rm[1] > pm[1] * 1.05 + .5: o['tradeoff'] = ((o.get('tradeoff') or '') + ' Your Mana already runs out in a long fight (%g back a second against %g spent), and this raises what you spend %s%g.' % (bm[0], bm[1], 'from %g to ' % pm[1] if k in ST else 'to ', rm[1])).strip()
    if bm and not bm[2] and m.get('name') == 'Mind Over Matter': o['tradeoff'] = ((o.get('tradeoff') or '') + ' It takes damage from your Mana before your Life, and your Mana already runs out in a long fight, so the EHP shown is only there while the pool is full.').strip()
    bk = undo(k)
    if bk:   # a way back is called one, with what changed or how big it is
        o['back'] = bk[:4]; o['why'] = 'This goes back on advice you followed (%s). %s ' % (', '.join(bk[:3]) + (' and %d more' % (len(bk) - 3) if len(bk) > 3 else ''), FREE or ('It is here because a resistance under its cap comes first.' if m.get('tier') in ('fix', 'cover') else
            'It is suggested again only because the gain is big: worth %.0f%% boss DPS by this plan\'s weights, where %g%% is the least for a way back.' % (score(RES[k]), knobs.BACK))) + (o.get('why') or '')
    goal_ = m['ids'] if m['kind'] == 'respec' else [i for i in m.get('ids') or [] if nname(i) == ' '.join(m['name'].split())][-1:] if m['kind'] == 'passive' else []
    if unread_of(m.get('ids')) or unread_of(m.get('drop')): o['unread'] = {'take': unread_of(m.get('ids')), 'drop': unread_of(m.get('drop'))}
    if unread_of(goal_): o['why'] = ((o.get('why') or '') + unread_say(goal_, GOT)).strip()
    j = topsay(k); PAID = ' after what pays for it' if m.get('drop') and m['kind'] in ('passive', 'respec') else ''
    if j['state'] == 'clash': o['clash'] = 'top'; o['why'] = agree.line(TOPS_, j, both(RES[k]) + PAID) + ' ' + (o.get('why') or '')
    elif j['state'] == 'agree' and k not in AGAINST: o['why'] = ((o.get('why') or '') + ' Top players agree: %s.' % agree.backed(TOPS_, j)).strip()
    if j['thin'] and not j['state']: o['thin'] = TOPS_['n'] if TOPS_['notables'] else 'main'; o['why'] = ((o.get('why') or '') + ' ' + agree.why_thin(TOPS_, j)).strip()
    if k in AGAINST:
        o['clash'] = 'pob'; o['why'] = '%s, but Path of Building measures %s.' % (agree.backed(TOPS_, j), both(RES[k]) + PAID) + (unread_say(goal_, GOT) or ' It may do something Path of Building cannot count, or lean on gear or passives you do not have.')
    rows.append(o)
def both(r):
    """what a change measured, for the sentence that sets it against top players"""
    t = ['%+.1f%% %s' % (r.get(w) or 0, l) for w, l in (('dps_pct', 'boss DPS'), ('ehp_pct', 'EHP')) if abs(r.get(w) or 0) >= .05]; return ' and '.join(t) or 'no change'
# most top players take it, and Path of Building sees no gain: the other kind of disagreement. The three most taken are shown, never as a step
AGAINST = [k for _, k in sorted((-topsay(k)['has'][0][1], k) for k in RES if META[k]['kind'] == 'passive' and k not in good and k not in HELD and k not in steps and score(RES[k]) < 1 and not weak(k, score(RES[k])) and topsay(k)['has'] and topsay(k)['has'][0][1] >= agree.MOST and not topsay(k)['gives'])][:3]
GAPK = ('rune', 'catalyst', 'quality', 'jewel', 'buff', 'osup', 'asc', 'gemq', 'gem21', 'ujewel', 'corr', 'limb', 'skill', 'swaprune')
for k in steps: row(k)
for k in UTIL: util_row(k)   # cheap holes to close (an empty charm slot, a charm that never fires, a weak flask): Path of Building cannot score them, so they sit by rule right after the plan
TAKEN = {META[k]['name'] for k in steps if META[k]['kind'] in ('passive', 'anoint')}   # notables the plan already gives you: having one twice does nothing
twice_ = lambda k: [n for l in META[k].get('lines') or [] for n in [re.sub(r'^Allocates ', '', l)] if n in TAKEN] if META[k]['kind'] == 'ujewel' and META[k]['name'] == 'Megalomaniac' else []
rest = sorted((k for k in good if k not in steps), key=lambda k: -val(k) * (1 - len(twice_(k)) / max(1, len(META[k].get('lines') or [1])))); per = {}; sides = {}; told = {META[k]['name'] for k in steps if META[k]['kind'] == 'passive'}
for k in rest:
    if META[k]['kind'] == 'anoint' and META[k]['name'] in TAKEN: continue
    twice = twice_(k)
    if twice and len(twice) == len(META[k]['lines']): continue
    if twice: META[k]['twice'] = twice
    if META[k]['kind'] == 'passive':   # one row for a notable, also when it was measured for the main tree and for a weapon set
        if META[k]['name'] in told: continue
        s_ = 'top' if disagree(k) else 'ehp' if (RES[k].get('ehp_pct') or 0) > (RES[k].get('dps_pct') or 0) else 'dps'   # enough of each kind for the DPS, Balanced and EHP lists on the page
        if sides.get(s_, 0) >= 4: continue
        told.add(META[k]['name']); sides[s_] = sides.get(s_, 0) + 1; row(k); continue
    gap_ = META[k]['kind'] in ('rune', 'catalyst', 'quality', 'jewel', 'buff', 'osup', 'asc', 'gemq', 'gem21', 'ujewel', 'corr', 'limb', 'skill', 'swaprune')
    g = META[k]['kind'] if gap_ else META[k].get('slot') or META[k]['kind']
    if gap_ and (per.get(g, 0) >= (1 if META[k]['kind'] == 'jewel' else 3) or META[k]['kind'] == 'rune' and any(META[o['key']]['kind'] == 'rune' and META[o['key']]['slot'] == META[k]['slot'] for o in rows)): continue
    if not gap_ and (per.get(g, 0) >= (3 if META[k]['kind'] in ('gem', 'respec') else 2) or sum(1 for o in rows if META[o['key']]['kind'] not in GAPK + ('passive',)) >= 17 + len(UTIL)): continue
    if META[k]['kind'] == 'gem' and (RES[k].get('dps_pct') or 0) > 60: continue   # nothing honest gains that much from one socket
    per[g] = per.get(g, 0) + 1; row(k)
seen_ = set()
for o in list(rows):   # the same thing found by two searches is one row: the first, which is the step when there is one
    if o['upgrade'] in seen_ and o['key'] not in steps: rows.remove(o)
    seen_.add(o['upgrade'])
UJ = max((o for o in rows if META.get(o['key'], {}).get('kind') == 'ujewel' and META[o['key']].get('ids') and not META[o['key']].get('drop') and not META[o['key']].get('twice')), key=lambda o: val(o['key']), default=None)   # a random jewel is never a step, as its price is unknown, but it can be the better use of the same points
for o in rows:
    q = META.get(o['key']) or {}
    if UJ and o['key'] in steps and q.get('kind') == 'passive' and not q.get('drop') and not q.get('set') and len(q.get('ids') or []) >= len(META[UJ['key']]['ids']) and val(UJ['key']) >= 1.5 * val(o['key']): o['tradeoff'] = (o.get('tradeoff') or '') + ' The jewel socket for %s takes the same points and does more, so if you find a good one first, start there.' % META[UJ['key']]['name']
for k in AGAINST:
    if META[k]['name'] not in told: told.add(META[k]['name']); row(k)
for k in [k for k in RES if META[k]['kind'] == 'swaprune']: row(k)   # it changes nothing while the main weapons are out, so it is listed for what it does in its own set

# ---------- the other weapon sets: points they have open, for what each of them is used for ----------
TOPICS = [('Warcr', 'warcries'), ('Empowered', 'empowered attacks'), ('Parr', 'parrying'), ('Banner', 'banners'), ('Mark', 'marks'), ('Curse', 'curses'), ('Totem', 'totems'), ('Offering', 'offerings'), ('Companion', 'companions'), ('Minion', 'minions'), ('Block', 'blocking')]
SETSAY = []
def other_set(n):
    room = ST0.room(n); only = [g for g in SKIN(n) if g not in SKIN(MS)] or SKIN(n)
    if room <= 0 or not only: return
    grp = next(i for i, g in SETS.items() if g['on'] and not g['sourced'] and n in g['sets'] and g['gem'] == only[0]); near = [(p, i) for p, i in ST0.near(n, room) if len(p) <= room]
    text = lambda i: ' '.join(node(i).get('stats') or []); have = ' '.join(text(i) for i in ST0.ws[n]); tp = [(w, say_) for w, say_ in TOPICS if w in have or w in ' '.join(only)]
    base = {'slot': 'Passives', 'cost': 'Points', 'fits': 'both', 'own_gain': True}; where = 'weapon set %d' % n; pts = lambda k: '%d point%s' % (k, '' if k == 1 else 's')
    why = 'Weapon set %d (%s) holds fewer passives than your largest set, so it has %s open. Filling them costs nothing.' % (n, ', '.join(only[:2]), pts(room))
    trade = 'It only works while weapon set %d is out, so it adds nothing to your boss DPS here.' % n
    fit = sorted(((-sum(text(i).count(w) for w, _ in tp), len(p), p, i) for p, i in near if node(i).get('isNotable') and any(w in text(i) for w, _ in tp)), key=lambda q: q[:2])
    if fit:
        _, _, p, i = fit[0]; k = 'set%d_%d' % (n, i); E[k] = {'key': k, 'set': n, 'alloc': p, 'other_set': True}; META[k] = dict(key=k, kind='passive', set=n, ids=p, name=nname(i), flags=['by text']); about = ' and '.join(dict.fromkeys(t for w, t in tp if w in text(i)))
        others = [nname(q[3]) + ' (' + pts(q[1]) + ')' for q in fit[1:4]]
        rows.append(dict(base, key=k, do_now=False, ladder='+ %s (%s)' % (nname(i), where), upgrade='%s in %s (%s)' % (nname(i), where, pts(len(p))), detail='%s.%s' % (statline(node(i)['stats']).rstrip('.'), ' Also in reach: %s.' % ', '.join(others) if others else ''), why=why + ' This one is about %s, which is what that set is for.' % about,
                         tradeoff=trade + ' Path of Building cannot score it, so it was picked by its text.', evidence='Picked by its text for what that weapon set does, not measured'))
    xml = os.path.join(D, 'set%d.xml' % n); open(xml, 'w', encoding='utf-8').write(wsets.show_set(X, n)); worth = ranked(n, xml, grp); ok = {}
    cand = sorted((q for q in near if worth.get(q[1], 0) > .5 and node(q[1]).get('isNotable')), key=lambda q: -worth[q[1]] / len(q[0]))[:4] + small(near, 6)
    ent = [{'key': 'set%d_%d_m' % (n, i), 'set': n, 'alloc': p} for p, i in cand]
    if ent:
        try: ok = {q['key']: q for q in measure({'skill_group': grp, 'steps': [], 'alone': ent}, 'auto_set%d' % n, xml)['alone'] if 'error' not in q}
        except SystemExit as e: print('weapon set %d was not measured: %s' % (n, e), flush=True)
    take, names, extra = [], [], 0   # the best per point first, until the open points are used
    for e in sorted((e for e in ent if (ok.get(e['key'], {}).get('ehp_pct') or 0) >= .3), key=lambda e: -(ok[e['key']]['ehp_pct']) / len(e['alloc'])):
        new = [i for i in e['alloc'] if i not in take]
        if new and len(take) + len(new) <= room: take += new; big_ = node(e['alloc'][-1]).get('isNotable'); names += [nname(e['alloc'][-1])] if big_ else []; extra += not big_
    if take:
        k = 'set%d_ehp' % n; E[k] = {'key': k, 'set': n, 'alloc': take, 'other_set': True}; META[k] = dict(key=k, kind='passive', set=n, ids=take, name=(names or ['small passives'])[0]); q = measure({'skill_group': grp, 'steps': [], 'alone': [{'key': k, 'set': n, 'alloc': take}]}, 'auto_set%d_all' % n, xml)['alone'][0]
        gain = q.get('ehp_pct') or 0
        if gain >= .5:
            rows.append(dict(base, key=k, do_now=True, ladder='+ %s (%s)' % ((names or ['Small passives'])[0], where), upgrade='%s in %s (%s)' % (' and '.join(names + (['%d small passive%s' % (extra, '' if extra == 1 else 's')] if extra else [])), where, pts(len(take))), detail='%+.1f%% EHP while weapon set %d is out: %s.' % (gain, n, whole(list(dict.fromkeys(t for i in take for t in node(i).get('stats') or [])), 260)), why=why + (' This is the measured use of them. %s is the other idea, and nothing could measure that one.' % rows[-1]['upgrade'].split(' in weapon')[0] if fit else ''), tradeoff=trade, evidence='PoB-measured with weapon set %d out' % n))
    if not any(o['key'] == 'set%d_ehp' % n for o in rows): SETSAY.append('Weapon set %d (%s) has %s open: it holds fewer passives than your largest set. Nothing in reach measured better, so pick what helps %s.%s' % (n, ', '.join(only[:2]), pts(room), only[0], ' %s is an idea, marked Unsure.' % nname(fit[0][3]) if fit else ''))
for n in SETNUMS:
    if n != MS: other_set(n)

# trade links: made by poe2brain's trade module, checked here so a stat it does not know is left out instead of stopping the run
def link(l):
    def ask(stats, wt=True):
        wt = wt and l.get('weights')
        c = [P2, 'trade', 'link', '--securable', '--max-price', str(l['cap']), '--currency', 'divine', '--json', '--full'] + (['--unique', l['unique']] if l.get('unique') else ['--base', l['base'], '--rarity', 'magic'] if l.get('base') else ['-c', l['cat']])
        if l.get('corrupted'): c += ['--corrupted', 'yes']
        for s in stats: c += ['-s', s]
        if wt:   # the whole piece, weighed: a sum of what each stat is worth, sorted best first
            for i, w in l['weights']: c += ['-w', '%s:%s' % (i, w)]
            c += ['--min-weight', str(l['min']), '--rarity', 'nonunique']
        r = subprocess.run(c, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
        try: u = json.loads(r.stdout).get('trade_url') or ''
        except Exception: u = ''
        for wrong, right in (('stat_2306002879', 'stat_3917489142'), ('stat_57434274', 'stat_3666934677')): u = u.replace(wrong, right)
        if l.get('corrupted'): u = u.replace('explicit.stat_', 'enchant.stat_')   # what a Vaal Orb adds is an enchantment, with the same number as the mod
        return u if u.startswith('https://www.pathofexile.com/trade2/') else ''
    u = ask(l['stats'])
    if not u and l['stats']:
        ok = [s for s in l['stats'] if ask([s], False)]; u = ask(ok) if ok or l.get('weights') else ''
        if not l.get('weights'): l['label'] = naming(ok)
    if l.get('weights') and '"weight"' not in __import__('urllib.parse').parse.unquote(u): u = ''   # a link that lost its sum is not this search
    return dict({'label': l['label'], 'url': u}, **({'tier': l['tier']} if l.get('tier') else {})) if u else None
def gem_link(m):
    cap = max(round((m.get('price') or 0) * 1.25 + .05, 2), .05)
    try: u = json.loads(subprocess.run([P2, 'trade', 'link', '-c', 'gem', '--base', m['name'], '--securable', '--max-price', str(cap), '--currency', 'divine', '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120).stdout).get('trade_url') or ''
    except Exception: u = ''
    return {'label': '%s, up to %s div' % (m['name'], cap), 'url': u} if u.startswith('https://www.pathofexile.com/trade2/') else None
jobs = [] if SOLO else [(o, dict(l, cap=o.get('cap', BUD or 100))) for o in rows for l in o.get('links') or []]
with ThreadPoolExecutor(4) as ex: got = list(ex.map(lambda t: link(t[1]), jobs))
for o in rows:
    o['links'] = [g for (x, _), g in zip(jobs, got) if x is o and g]
    if o.pop('_url', None) or not o['links']: pass
for o in rows:
    u = not SOLO and (META[o['key']].get('link') or (META[o['key']].get('lineage') and gem_link(META[o['key']])))
    if u: o['links'] = [{'label': META[o['key']]['name'], 'url': u}]
    if not o['links']: o.pop('links')

# ---------- what every slot and skill got ----------
at = {}
for i, o in enumerate(rows, 1): at.setdefault(META[o['key']].get('slot') or ('gem' if META[o['key']]['kind'] == 'gem' else ''), i)
CI = J('coverage_input'); cov = []
def fnote(s):
    """what a worn charm or flask is for, and what it does while it is up"""
    z = FSEEN.get(s)
    if not z: return 'Path of Building does not say what this one does, so it was not judged.'
    f = z['f']; u = upsay(UPS.get(s)) if UPS.get(s) else ''
    if f['type'] == 'Flask': return ('The best base for your level.' if z.get('top') else 'A unique flask: its effect was not measured.' if ITEMS[s]['rarity'] == 'UNIQUE' else 'Close to the best base for your level.') + ' Path of Building does not count what flasks recover.'
    if z.get('dead'): return 'It never fires: you cannot be affected by %s anyway (%s).' % z['dead']
    t = 'It fires when %s.' % f['when']
    if u: t += ' While it is up: %s, which the numbers leave out.' % u
    elif 'Resistance' in f['buff']: t += ' Your resistance is already at its cap, so it only helps when something lowers it.'
    else: t += ' Path of Building cannot score that.'
    return t + (' Each use also gives %d Guard.' % z['guard'] if z['guard'] else '') + (' It has no mods yet: an Orb of Transmutation and an Orb of Augmentation add them.' if z['plain'] else '')
CI['slots'] = (CI.get('slots') or []) + [s for s in ['Charm %d' % i for i in range(1, charm_slots() + 1)] + ['Flask 1', 'Flask 2'] if s not in (CI.get('slots') or [])]
for s in CI.get('slots') or []:
    it = ITEMS.get(s); area = 'Charms and flasks' if re.match(r'Charm|Flask', s) else 'Gear'; nm = it['name'] if it else 'Empty'
    n = at.get(s)
    if n: v, t = ('Upgrade' if rows[n - 1]['key'] in ST else 'Option'), 'See the upgrade list.'
    elif not it: v, t = 'Empty', 'Nothing is in this slot in your Path of Building code.' if area != 'Gear' else 'Nothing is in this slot.'
    elif area != 'Gear': v, t = 'Keep', fnote(s)
    elif s not in WORN: v, t = 'Keep', 'Used by another weapon set. Path of Building measures the main one, so it was not judged.'
    elif it['name'] in ROOTS: v, t = 'Keep', 'It gives you something these numbers count on: %s.' % ROOTS[it['name']].rstrip('?').lower()
    elif it['rarity'] == 'UNIQUE': v, t = 'Keep', 'No unique or rare measured clearly better here for your budget.'
    elif s in NOWHOLE:
        g_, G_ = NOWHOLE[s]; g_ = 'good' if 'good' in G_ else g_; q_ = G_[g_]; v, t = 'Keep', 'Good as it is: %s in its place (%s) gives %s.' % (GRADE[g_], ', '.join([n['text'] for n in q_['new']] + q_['keep']), pcts(q_['r'].get('dps_pct') or 0, q_['r'].get('ehp_pct') or 0))
    elif any(META[k].get('slot') == s for k in good):   # it gains, and the list was full of changes that gain more
        k_ = max((k for k in good if META[k].get('slot') == s), key=val); v, t = 'Option', 'A change here gives %s. Others do more, so it is not in the list: look again once those are done.' % pcts(RES[k_].get('dps_pct') or 0, RES[k_].get('ehp_pct') or 0)
    else: v, t = 'Keep', 'No single change to it measured 1% or more.'
    cov.append({'area': area, 'slot': s, 'item': nm, 'verdict': v, 'note': t, 'rank': n})
for g, nm in CI.get('groups') or []:
    n = at.get('gem') if g == G else None
    cov.append({'area': 'Skills', 'slot': nm, 'item': nm, 'verdict': 'Upgrade' if n and rows[n - 1]['key'] in ST else 'Option' if n else 'Keep', 'note': 'See the upgrade list.' if n else ('No support swap measured 1% or more.' if g == G else 'Only the main skill\'s supports were measured.'), 'rank': n})

# ---------- the checklist: every area of gaps.AREAS, with what was found, or that it was not checked ----------
def fill_checks():
    KD = {'gear': ('gear',), 'uniques': ('unique',), 'runes': ('rune',), 'quality': ('quality',), 'catalysts': ('catalyst',), 'anoint': ('anoint',), 'jewels': ('jewel',), 'supports': ('gem',), 'others': ('osup',), 'buffs': ('buff',), 'gems': ('gemq', 'gem21'), 'ascendancy': ('asc',), 'unique_jewels': ('ujewel',), 'corruption': ('corr',), 'body': ('limb',), 'skills': ('skill',), 'swap': ('swaprune',)}
    tried = lambda *t: sum(1 for k in META if isinstance(META[k], dict) and META[k].get('kind') in t); on = lambda f: [i for i, o in enumerate(rows, 1) if f(META[o['key']], o)]
    checked('gear', 'none' if GS.get('items') else 'skipped', 'Whole rares were made for each slot and measured in place of yours: %d of them.' % tried('whole') if tried('whole') else 'Every mod on your rare gear was weighed against what else could roll there.' if GS.get('items') else 'Path of Building gave no scores for your gear.')
    nu = sum(len((load(f) or {}).get('ranked') or []) for f in glob.glob(os.path.join(M, 'u_*.json'))); checked('uniques', 'none' if nu else 'skipped', '%d uniques were tried in your slots. Ones over 60%% of your budget are left out.' % nu if nu else 'No unique could be tried.')
    checked('anoint', 'none' if RAW else 'skipped', 'Every notable was tried as an anoint.' if RAW and ITEMS.get('Amulet') else 'There is no amulet in your build code.')
    if not ITEMS.get('Amulet'): CHECK['anoint'][0] = 'skipped'
    ns = len(SG.get('candidates') or []); checked('supports', 'none' if ns else 'skipped', '%d supports that fit %s were compared.' % (ns, main_skill) if ns else 'No supports were compared.')
    checked('lineage', 'none' if BUD else 'skipped', 'Lineage supports were priced and compared, up to 60% of your budget.' if BUD else 'They need a budget: say how many divines you have.')
    checked('passives', 'none' if PN else 'skipped', 'The best of the whole tree for damage and for EHP were measured, with what pays for them.')
    checked('locked', 'none', 'Passives that open once others are taken were worked out as well.'); checked('keystones', 'none', ('In reach and measured: %s.' % ', '.join(KEYS[:6])) if KEYS else 'No keystone you do not have is within 7 points.')
    checked('sets', 'none' if SETNUMS else 'none', 'The passives of each weapon set were weighed, and open points looked for.' if SETNUMS else 'You use no weapon set passives.')
    c_ = [c for c in cov if c['area'] == 'Charms and flasks']; ch_, fl_ = (any(c['slot'].startswith(w) for c in c_) for w in ('Charm', 'Flask'))
    checked('charms', 'none' if ch_ else 'skipped', 'Each charm was checked for whether it can fire and what it gives.' if ch_ else 'There is no charm in your build code, so there was nothing to judge.'); checked('flasks', 'none' if fl_ else 'skipped', 'Only the flask base is checked. Path of Building does not count what flasks recover.' if fl_ else 'There is no flask in your build code, so there was nothing to judge.')
    checked('conditions', 'none' if COND or os.path.exists((H.get('conditions') or {}).get('file') or '') else 'skipped', 'What your build keeps up by itself in a boss fight is counted: %s.' % (', '.join(c['label'].replace('Do you use ', '').replace('Is the enemy ', '').rstrip('?') for c in COND if c.get('state') == 'on') or 'nothing right now') if COND else 'Your build has no charges, Rage or other conditions to keep up.' if os.path.exists((H.get('conditions') or {}).get('file') or '') else 'The conditions of your build could not be read.')
    for a_, t in KD.items():
        hit = on(lambda m, o: m['kind'] in t)
        if hit: CHECK.setdefault(a_, ['', ''])[0] = 'found'; CHECK[a_].append(hit)
    for a_, f in (('passives', lambda m, o: m['kind'] in ('passive', 'respec') and not m.get('set') and not m.get('keystone') and not str(m['key']).startswith('lock_')), ('locked', lambda m, o: str(m['key']).startswith('lock_')), ('keystones', lambda m, o: bool(m.get('keystone'))), ('sets', lambda m, o: m['kind'] == 'passive' and bool(m.get('set'))),
                  ('lineage', lambda m, o: bool(m.get('lineage'))), ('charms', lambda m, o: m['kind'] == 'util' and str(m.get('slot')).startswith('Charm')), ('flasks', lambda m, o: m['kind'] == 'util' and str(m.get('slot')).startswith('Flask'))):
        hit = on(f)
        if hit: CHECK[a_][0] = 'found'; CHECK[a_].append(hit)
fill_checks()
if YOUNG:
    for a_ in set(TOOEARLY.values()): CHECK[a_] = ['skipped', 'Not looked at yet: you change gear and gems too often while levelling for this to be worth it.']
def top_check():
    """what most top players of this ascendancy and skill use and this build does not, with what the analysis said about it"""
    asc_, d = ASCN, TOPB
    if YOUNG: checked('top', 'skipped', 'Top players are at the end of the game and you are level %d, so they were not compared.' % LEVEL); return None
    if not d: checked('top', 'skipped', 'There are no figures for %s.' % (asc_ or 'a build without an ascendancy')); return None
    names = {gaps.attr(t, 'nameSpec') for g in GROUPS for t in re.findall(r'<Gem [^>]*>', g[2])}; worn = {it['name'] for it in ITEMS.values()} | {html.unescape([l.strip() for l in b.split('\n') if l.strip()][1]) for b in bodies.values() if len([l for l in b.split('\n') if l.strip()]) > 1}
    have = names | worn | {nname(i) for i in spec} | {html.unescape(m) for m in re.findall(r'Allocates ([^\n<{]+)', X)}
    for i in spec:   # a pick with options goes by the option's name
        o_ = re.search(r'<VariantOverride [^>]*effectId="(\d+)"[^>]*nodeId="%d"' % i, X); have |= {p.get('name') for p in node(i).get('options') or [] if o_ and str(p.get('effectId')) == o_[1]}
    said = lambda n: next((i for i, o in enumerate(rows, 1) if n.lower() in (o['upgrade'] + ' ' + o.get('ladder', '')).lower()), None); sg = {c['name']: c for c in SG.get('candidates') or []}; out = []
    def got(q): t_ = ['%+.1f%% %s' % (q.get(w) or 0, l) for w, l in (('dps_pct', 'boss DPS'), ('ehp_pct', 'EHP')) if abs(q.get(w) or 0) >= .1]; return ' and '.join(t_) or 'no change Path of Building can see'
    def tell(kind, n, pct, note=''): out.append({'kind': kind, 'name': n, 'pct': pct, 'rank': said(n), 'note': note})
    for n, p in (d.get('supports') or {}).items():
        if p >= 40 and n not in names:
            c = sg.get(n); g_ = RES.get('gem_' + re.sub(r'\W+', '_', n.lower())) or RES.get('lin_' + re.sub(r'\W+', '_', n.lower())); tell('Support on ' + main_skill, n, p, 'Measured here: %s in place of %s.' % (got(g_), META[g_['key']].get('old') or 'nothing') if g_ else 'Compared here: it came out weaker than what you have.' if c else 'Path of Building does not offer it for this skill, so it was not measured.')
    for sec, kind, lim in (('skills', 'Skill', 40), ('spirit', 'Spirit buff', 40), ('other_supports', 'Support on another skill', 60)):
        for n, p in (d.get(sec) or {}).items():
            if p < lim or n in names or n in have: continue
            v = VAL.get('buff_' + n) or VAL.get('bs_' + n); tell(kind, n, p, 'Tried here: %s.' % got(v) if v else (gem_text(n) + ' The app cannot measure what it does for you.').strip() if kind != 'Support on another skill' else 'It only changes the skill it sits on, so it was not measured.')
    for sl, L in (d.get('uniques') or {}).items():
        for n, p in L.items():
            pr = (UP.get(n) or {}).get('div')
            if p >= 25 and n not in worn: k = next((k for k in RES if META[k]['kind'] in ('unique', 'ujewel') and META[k]['name'] == n), None); tell('Unique ' + sl.lower(), n, p, ('Measured here: %s. ' % got(RES[k]) if k else 'Not measured. ' if sl in ('Jewel', 'Charm', 'Flask', 'Weapon') else 'Over what one item may cost of your budget, so it was not tried. ' if pr is not None and pr > BUD * .6 else 'Tried, and not among the best here. ') + (('Less than 0.1 div.' if pr < .1 else 'About %s div.' % money(pr)) if pr is not None else ''))
    if (d.get('rare') or {}).get('Jewel', 0) >= 50 and not any('RARE' in (bodies.get(i) or '') for i in JSOCK.values()): out.append({'kind': 'Jewel', 'name': 'A rare jewel', 'pct': d['rare']['Jewel'], 'rank': next((i for i, o in enumerate(rows, 1) if META[o['key']]['kind'] == 'jewel'), None), 'note': CHECK.get('jewels', ['', ''])[1]})
    for sec, kind, lim in (('ascendancy', 'Ascendancy pick', 50), ('keystones', 'Keystone', 40), ('notables', 'Passive', 65)):
        for n, p in (agree.shares(d) if sec == 'notables' else d.get(sec) or {}).items():
            i_ = int(n) if sec == 'notables' else None; nm = nname(i_) if i_ else n
            if p < lim or (i_ in set(spec) if i_ else n in have) or nm in have: continue
            k = next((k for k in RES if META[k].get('name') == nm and META[k]['kind'] in ('passive', 'asc')), None); tell(kind, nm, p, 'Measured here: %s.' % got(RES[k]) if k else 'It is more than 7 points away from your tree, or nothing cheap enough could pay for it.' if sec == 'notables' else 'It was not measured.')
    an = sorted((d.get('anoints') or {}).items(), key=lambda t: -t[1])[:1]; mine = next((m[1].strip() for l in (ITEMS.get('Amulet') or {}).get('lines', []) for m in [re.search(r'Allocates ([^{}<]+)$', html.unescape(l))] if m), None)
    for n, p in an:
        if n != mine and n not in have and p >= 25: k = next((k for k in RES if META[k]['kind'] == 'anoint' and META[k]['name'] == n), None); tell('Anoint', n, p, ('Yours is %s, on %s%% of them.' % (mine, d['anoints'].get(mine, 'under 5')) if mine else 'You have no anoint.') + (' Measured here: %s.' % got(RES[k]) if k else ''))
    for t in out:   # popular and worth nothing in Path of Building: that is a hint about Path of Building, not about the pick
        if not t['rank'] and 'no change Path of Building can see' in t['note']: t['note'] += ' It most likely cannot score this one, so read it yourself.'
    out.sort(key=lambda t: -t['pct']); miss = [t for t in out if not t['rank']]
    checked('top', 'found' if out else 'none', 'Compared with %s %s characters of level %s and up on poe.ninja, %s%s.' % (format(d['n'], ','), asc_ if TOPANY else asc_ + ' ' + TOPS, d['min_level'], d['at'], ', whatever their main skill, as there are no figures for %s' % (TOPS or 'yours') if TOPANY else '') + (' %d thing%s most of them use %s not on your build.' % (len(out), '' if len(out) == 1 else 's', 'is' if len(out) == 1 else 'are') if out else ' You use everything most of them do.'))
    if OLDTOP: CHECK['top'][1] += ' They are from %s, the league before, so read this as a hint.' % OLDTOP
    # passives are only compared when somebody has read them for this build: say which it is
    CHECK['top'][1] += (' Passives: compared with the main trees of %s of them%s.' % (format(d.get('main_n') or 0, ','), ', and the whole trees of %s, read %s' % (d.get('notables_n') or 'some', d.get('notables_at') or 'earlier') if d.get('notables') else '. What they put in a weapon set is not in that count')) if d.get('main') else (' Passives: compared with the trees of %s of them, read %s.' % (d.get('notables_n') or 'some', d.get('notables_at') or 'earlier')) if d.get('notables') else ' Passives were not compared: nobody has read the top trees for this build yet. A second opinion from Claude reads them.'
    return {'n': d['n'], 'at': d['at'], 'min_level': d['min_level'], 'url': d['url'], 'any': TOPANY, 'asc': asc_, 'skill': TOPS, 'list': out, 'unsaid': len(miss), 'passives': bool(d.get('notables') or d.get('main')), **({'old_league': OLDTOP} if OLDTOP else {})}
TOP_ = None
try: TOP_ = top_check()
except Exception as e: print('top players: %s: %s' % (type(e).__name__, e), flush=True)
CHECKED = [dict({'id': a_, 'area': t_, 'state': (CHECK.get(a_) or ['skipped'])[0], 'note': (CHECK.get(a_) or ['', 'The app has no check for this yet, or it stopped early.'])[1]}, **({'ranks': CHECK[a_][2]} if a_ in CHECK and len(CHECK[a_]) > 2 else {})) for a_, t_ in gaps.AREAS]

# ---------- no trade, or still in the campaign: how to get a thing ----------
def essences():
    """{item type: [(name, mod text)]} of the essences that force an ordinary mod"""
    by, out = {}, {}
    for l in rd(os.path.join(POB, 'ModItem.lua')).splitlines():
        q = re.match(r'\s*\["(\w+)"\] = \{ type = "(?:Prefix|Suffix)", affix = "[^"]*", "([^"]+)", statOrder', l)
        if q: by[q.group(1)] = q.group(2)
    for l in rd(os.path.join(POB, 'Essence.lua')).splitlines():
        q = re.search(r'name = "([^"]+)".*?mods = \{(.*)\}', l)
        for typ, mod in re.findall(r'\["([^"]+)"\] = "(\w+)"', q.group(2)) if q and re.match(r'(Lesser |Greater )?Essence of', q.group(1)) else []:
            if mod in by: out.setdefault(typ, []).append((q.group(1), by[mod]))
    return out
try: ESS = essences()
except Exception as e: ESS = {}; print('essences: %s: %s' % (type(e).__name__, e), flush=True)
def getting(o):
    """how to get what a row asks for without buying it, from the game's own tables; '' when the row says enough"""
    m = META[o['key']]; kd = m['kind']
    if not (SOLO or YOUNG): return ''
    if kd == 'gear':
        it = ITEMS.get(m['slot']); typ = BASES.get(m['base'], {}).get('type') if m.get('tier') == 'new' else (it or {}).get('type'); tags = BASES[m['base']]['tags'] | {'default'} if m.get('tier') == 'new' else it['tags']
        want = m['lines'] if m.get('tier') == 'new' else [p['new'] for p in m['parts']]; need_, via = 0, []
        for l in want:
            ts = tiers(norm(l), tags); mine = [t for t in ts if all(a <= v <= b for v, (a, b) in zip(nums(l), rolls(t['text'])))]
            if mine: need_ = max(need_, min(t['lvl'] for t in mine))
            e = sorted((abs(avg(mid(t)) - avg(l)), n) for n, t in ESS.get(typ, []) if norm(t) == norm(l))
            if e and not any(e[0][1] == v[0] for v in via): via.append((e[0][1], re.sub(r'\s+', ' ', re.sub(NUM + r'%? ?(?:to )?', '', l)).strip()))
        s_ = 'Any rare with these lines, or make one from %s%s: ' % ('magic ' + typ.lower() if typ in ('Gloves', 'Boots') else 'a magic ' + typ.lower() if typ else 'a magic one', ' of item level %d or higher' % need_ if need_ > 1 else '')
        s_ += '%s %s makes it rare with %s on it' % ('an' if via[0][0][0] in 'AEIOU' else 'a', *via[0]) if via else 'a Regal Orb makes it rare'
        return s_ + ', then Exalted Orbs fill the rest.' + (' Vendors have new items each time you level up, so look there too.' if YOUNG else '')
    if kd == 'gem' and not m.get('lineage'):
        t = GEMTIER.get(m['name']); return 'It is cut from an Uncut Support Gem%s.' % (' of level %d or higher, which %s from area level %d' % (t, 'drops', UNCUT.get(t, 1)) if t and t > 1 else '')
    if kd == 'unique' and SOLO: return 'Keep it if it drops. Unless it only comes from one boss, an Orb of Chance on a normal %s can become it too, but that mostly destroys the item.' % m['base']
    if kd == 'anoint' and SOLO: return 'The emotions drop in Delirium mirrors.'
    return ''
def rolls(t):
    """[(low, high)] of a mod's text"""
    return [(float(a or c), float(b or c)) for a, b, c in re.findall(r'\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)', t)]
UNPRICED = [(re.compile(a), b) for a, b in (
    (r' Budget share [\d.]+ div, a cap and not a price\.', ''), (r' poe\.ninja has it at (?:about )?[^.]*?[\d.]+ div\.', ''), (r', (?:about |less than )?[\d.]+ div on poe\.ninja\.', '.'), (r'so it is harder to find and costs more', 'so it is harder to find'), (r' About [\d.]+ div on poe\.ninja\.', ''),
    (r' About (?:[\d.]+ (?:div|Exalted Orbs?)) for ten of them\.', ' It takes about ten of them.'), (r' (?:About|Less than|less than) (?:[\d.]+ (?:div|Exalted Orbs?))\.', ''), (r' A new one costs [^.]*(?:\.\d[^.]*)*, more with the three you want\.', ''),
    (r' Any ([^.]+?) is (?:about )?[\d.]+ (?:div|Exalted Orbs?); the right one costs more\.', ''), ('Of the uniques that fit this slot and your budget, it', 'Of the uniques that fit this slot and are common enough to drop, it'),
    ('two or three of them is a good buy', 'two or three of them is a good find'), ('so check the listing before you buy', 'so read the one you find'), ('You pay again if you change amulet later', 'A new amulet needs its own'),
    (r'^Cheaper: ', 'Easier: '), ('at an easier roll, for less', 'at an easier roll'), ('a cheaper ', 'an easier '), ('then gear by gain per divine', 'then gear by gain'), (r', with gear caps adding up to \{cap_total\} div', ''),
    ('Nothing measured clearly better inside your budget', 'Nothing you can find or craft measured clearly better'), (r' Ones over 60% of your budget are left out\.', ' The rarest are left out.'), ('for your budget', 'here'), (' measured clearly better here here', ' measured clearly better here'),
    (r'Lineage supports were priced and compared, up to 60% of your budget\.', 'The more common Lineage supports were compared.'), (r'Over what one item may cost of your budget, so it was not tried\.', 'Too rare to count on, so it was not tried.'), ('is over what one item may cost of your budget', 'is too rare to count on'),
    ('Quality is the cheapest gain an item can have', 'Quality is the easiest gain an item can have'), ('It is worth paying extra for when you replace this piece', 'It is worth having when you replace this piece'), (r'^Buy one', 'Find one'))]
def unpriced(v):
    """the same words without prices, budgets and searches"""
    if isinstance(v, dict): return {k: x if k in ('key', 'links') else unpriced(x) for k, x in v.items()}
    if isinstance(v, list): return [unpriced(x) for x in v]
    if not isinstance(v, str): return v
    for a, b in UNPRICED: v = a.sub(b, v)
    return v

# ---------- the words ----------
risks = [x for x in HC.get('rip_risks') or [] if x['severity'] in ('critical', 'high') and not re.search(r'Item Rarity|Charm Slots|Bonded|Sekhemas|Unmodeled|Unmet Attribute|One-Shot', x['title']) and 'removes 2x Energy Shield' not in str(x.get('summary'))]
prev = (R.get('previous') or {}).get('sus'); main_skill = load_.get('main_skill') or 'Your main skill'
top = FIN['steps'][-1] if FIN['steps'] else BASE; gain = (top['sus'] / BASE['sus'] - 1) * 100 if BASE['sus'] else 0
capped = [k for k in ('fire', 'cold', 'lightning') if BASE['res'][k] < 75]
rows_at = {o.get('key'): i for i, o in enumerate(rows, 1)}
for o in rows:
    nk = o.pop('needs_keys', None)
    if nk and any(k in rows_at for k in nk): o['after'] = sorted(rows_at[k] for k in nk if k in rows_at and rows_at[k] != rows_at.get(o.get('key')))   # ranks; 'needs' (keys) is plans.py's
first = rows[0]['upgrade'] if rows else ''
head = ('%s does {sus} boss DPS with {ehp} EHP. ' % main_skill) + (('The plan adds {top_pct} DPS and {top_ehp_pct} EHP, starting with %s.' % first) if steps else 'Nothing measured clearly better inside your budget.')
summ = ['%s: {sus} boss DPS and {ehp} EHP. The Path of Building sheet reads {sheet}, which counts bonuses a boss fight does not hold.' % main_skill]
if steps: summ.append('The plan has %d steps, what costs nothing first, then gear by gain per divine%s. Together: {top_sus} boss DPS ({top_pct}) and {top_ehp_pct} EHP, with gear caps adding up to {cap_total} div.' % (len(steps), ', and passives that wait for levels last' if not YOUNG and any(E[k].get('points_from') == 'levels' for k in steps) else ''))
DP = defence.parts(BASE); weak_ = DP.get('hit_type')
summ.append(('You die first to %s: the biggest hit of it you survive is %s. ' % (weak_, format(round(DP['hit']), ',')) if weak_ and weak_ != 'physical' else '') + 'Your biggest physical hit survived is {phys}%s.' % (', below the 6,000 worth aiming for' if not YOUNG and (HC.get('max_hits') or {}).get('physical', 9e9) < 6000 else ''))
if capped:
    end = top.get('res') or {}; still = ['%s (%d short)' % (k, 75 - end[k]) for k in capped if k in end and end[k] < 75]; fx = {META[k].get('el'): rows_at.get(k) for k in FIX if rows_at.get(k)}
    summ.append('Fix first: %s resistance is under 75%%.%s%s' % (' and '.join(capped), ''.join(' Step %d %s %s.' % (n, 'closes' if any(META[k].get('el') == el and shut(k) for k in FIX) else 'closes part of', el) for el, n in fx.items() if el) if fx else '',
                (' After the whole plan %s %s still under the cap.' % (' and '.join(still), 'is' if len(still) == 1 else 'are')) if still else (' The whole plan ends with all three at the cap.' if end else '')))
find = []; dr_added = (H.get('dropped') or {}).get('added')
KSAY = [k for k in KEEP if k != 'customMods' and not (k == 'multiplierRage' and MINION)]   # your own Rage does nothing for a minion
PK = H.get('main_skill_pick') or {}; RK = PK.get('ranked') or []; PSEL = next((q for q in RK if q['group'] == PK.get('selected')), None)
if PK.get('held') and PK.get('how') != 'chosen by the player': find.append('Your code has %s with %s selected, which this analysis cannot measure, so all of this is measured for %s. Read the damage part with that in mind; the defence part holds either way.' % (*PK['held'], PK['skill']))
elif RK and PK.get('how') != 'chosen by the player':   # a guess has to say it is one: everything below is measured for this skill
    near_ = [q['skill'] for q in RK if q['group'] != PK['group'] and q['skill'] != PK['skill'] and q['dps'] >= .7 * max(1, RK[0]['dps'])][:2]
    if PSEL and PSEL['group'] != PK['group'] and PSEL['skill'] != PK['skill'] and PSEL['supports'] >= 3:
        find.append('All of this is measured for %s, the skill that does the most damage here. Your code has %s selected%s. If that is the one you play, pick it under Measuring for before you analyse, and the advice will change.' % (PK['skill'], PSEL['skill'], ', which Path of Building cannot put a number on' if not PSEL['dps'] else ', which reads %.0f%% of that' % (100 * PSEL['dps'] / max(1, RK[0]['dps']))))
    elif near_: find.append('All of this is measured for %s, but %s come%s close to it. If you play another one, pick it under Measuring for before you analyse.' % (PK['skill'], ' and '.join(near_), '' if len(near_) > 1 else 's'))
TH = H.get('tree_marks') or {}
if TH.get('add') or TH.get('drop'):
    on_, off_ = TH.get('add') or [], [i for i in TH.get('drop') or {} if int(i) not in (TH.get('add') or [])]; say_n = lambda L, n: '%d passive%s%s' % (n, '' if n == 1 else 's', ' (%s%s)' % (', '.join(L[:4]), ' and more' if len(L) > 4 else '') if L else '')
    find.append('This is measured for the tree you marked, not the one in your build code: ' + ' and '.join(filter(None, ['%s counted as taken' % say_n(TH.get('names') or [], len(on_)) if on_ else '', '%s as not taken' % say_n(TH.get('names_off') or [], len(off_)) if off_ else ''])) + '.' + (' That is %d more than you marked as given up, so the numbers may be a little high if you refunded others to pay for them.' % (len(on_) - len(off_)) if len(on_) > len(off_) else ''))
if dr_added: find.append('Path of Building cannot place some of your passives, so their stats were added back by hand and are counted here.')
if KSAY: find.append('These numbers count %s as up in a boss fight, because %s.' % ((lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1])([{'useFrenzyCharges': 'Frenzy Charges', 'usePowerCharges': 'Power Charges', 'useEnduranceCharges': 'Endurance Charges', 'multiplierRage': 'Rage', 'customMods': 'your custom modifiers', 'conditionSurrounded': 'being Surrounded', 'conditionEnemyShocked': 'Shock', 'bannerPlanted': 'your planted Banner'}.get(k) or next((c['label'] for c in COND if c['var'] == k), k) for k in KSAY if not k.endswith('Exposure')] + ['Exposure'] * any(k.endswith('Exposure') for k in KSAY)), 'you set it or your build makes it'))
bare_ = lambda l: re.sub(r'^(Is|Are|Have|Has|Do you have|Do you use|Did) (the |you |your )?', '', l)   # Path of Building words them as questions
big = sorted(((f.get('dps_inflation_pct') or 0, f['flag']) for f in AU.get('stripped_flags') or [] if f['flag'] not in KEEP and (f.get('dps_inflation_pct') or 0) >= 40), reverse=True)[:2]
off = [bare_(c['label']) for c in COND if c.get('state') == 'sometimes' and c['var'] not in {v for _, v in big}][:4]
if off: find.append('Not counted, as a boss may not allow it: ' + ', '.join(off) + '. Switch them on in the Config tab to see what they add.')
if big:   # one switch that makes most of the damage has to be said out loud: either the player keeps it up, or the sheet is dreaming
    lab_ = lambda v: next((bare_(c['label']) for c in COND if c['var'] == v), (lambda t: t[:1].upper() + t[1:])(re.sub(r'(?<!^)(?=[A-Z])', ' ', re.sub(r'^(condition|multiplier|buff|use)', '', v))))
    find.insert(0, 'Your sheet counts %s, and these boss numbers do not. It makes %s the damage by itself, so if you do keep it up in a boss fight, switch it on in the Config tab and analyse again: the advice may change.' % (' and '.join(lab_(v) for _, v in big), 'about %.1f times' % (1 + big[0][0] / 100)))
if ONEEACH: find.insert(0, 'Your code counts one of each minion, as an import from the game does not know how many you have. So boss DPS here is that of one %s, and %d of your %d Spirit reads as free. Set Count on your minions in Path of Building and export again for the real numbers; what is compared here stands, as every change was measured on the same one.' % (re.sub(r' Minion$', '', load_.get('main_skill') or 'minion'), SP_CAP - SP_SUM, SP_CAP))
if BASE['spirit'][0] > BASE['spirit'][1] or SP_OVER:
    sp_ = SPM; dup_ = [n for n in sp_.get('duplicate_granted_skills') or [] if isinstance(n, str)]
    # the game's export does not say which buffs are running, so a code often holds more than fit. Blaming campaign rewards sent players the wrong way.
    find.append('Your code has buffs for %d Spirit and you have %d. %s' % (max(BASE['spirit'][0], SP_SUM), BASE['spirit'][1],
        ('%s is there twice, as a gem and from an item that grants it for no Spirit: the game runs only one, so the gem is counted as out. ' % ' and '.join(dup_) if dup_ else '')
        + 'The code does not say which ones you run, so the Skills tab shows the set that fits and is worth most. Switch off there what you do not run and analyse again. If you do run them all, tick your campaign rewards in Path of Building.'))
if BASE.get('mana') and (top.get('mana') or [0, 0, True])[1] > BASE['mana'][1] * 1.05 + .5 and not (top.get('mana') or [0, 0, True])[2]: find.append('With the whole plan your main skill spends %g Mana a second and %g comes back%s. Plan a Mana flask, Mana on kill or more regeneration with it.' % (top['mana'][1], top['mana'][0], '' if BASE['mana'][2] else ' (today: %g spent)' % BASE['mana'][1]))
if globals().get('ALTSK') and ALTSK[0][0] >= 25: find.append('With your supports and gear as they are, %s as the main skill reads %+.0f%% boss DPS against %s. It plays differently and wants its own supports, so try it in Path of Building before you change anything.' % (ALTSK[0][1], ALTSK[0][0], main_skill))
if steps and defence.moved(top, BASE): find.append('With the whole plan, beyond the EHP: ' + ' '.join(defence.moved(top, BASE)))
if WM and not YOUNG: find.append('Mapping is judged here on boss DPS, EHP, movement speed and a rough clear estimate from your main skill\'s area, projectiles, chaining and piercing. What happens on a kill, and other skills that clear for you, are not counted, so weigh those yourself.')
if (not BASE['mana'][2] if BASE.get('mana') else load_.get('mana_sustainable') is False) and not any(f.startswith('With the whole plan your main skill spends') for f in find): find.append('Path of Building has your main skill using Mana faster than it comes back, so a long fight may run it dry.')
for x in risks[:3]:
    if 'BOTH Bleeding' in str(x.get('summary')): find.append('Bleeding and Poison go past Energy Shield to your Life, and you have only %s Life to take them%s.' % (format(int(x.get('metric_value') or 0), ','), ''.join(', with ' + q.replace(', no', ' or') + ' on' for q in re.findall(r'\((no [^()]*Charm)\)', str(x.get('summary')))))); continue
    one = re.split(r'(?<=[a-z)])[.:;] ', ' '.join(str(x.get('summary') or x['title']).split()))[0].rstrip('.'); find.append((one if 20 < len(one) <= 200 else x['title']) + '.')
q = (H.get('prep') or {}).get('quest_keys_unread')
if q: find.append('Path of Building could not read %d quest choice%s in your code, so their bonuses are missing here.' % (len(q), '' if len(q) == 1 else 's'))
dr = H.get('dropped') or {}
if dr.get('dropped') and not dr.get('added') and dr.get('note'): find.append('Path of Building drops %d of your passives when it loads the code, so the real numbers are a little higher.' % len(dr.get('dropped') or []))
find += SETSAY
if HELD:
    hn_ = list(dict.fromkeys((META[k].get('name') or 'another ' + (META[k].get('slot') or k).lower()).strip() for k in sorted(HELD, key=lambda k: -val(k)))); un_ = list(dict.fromkeys(n for k in HELD for n in undo(k)))
    find.append('Advice you followed stands: %s. %s would undo some of it for less than %g%% by this plan\'s weights, so %s left out (the most was %.1f%%: %s).' % (', '.join(un_[:3]) + (' and %d more' % (len(un_) - 3) if len(un_) > 3 else ''),
        '1 measured change' if len(HELD) == 1 else '%d measured changes' % len(HELD), knobs.BACK, 'it is' if len(HELD) == 1 else 'they are', max(map(val, HELD)), hn_[0]))
CL = [o for o in rows if o.get('clash')]
if CL:
    cn_ = [META[o['key']]['name'].split(',')[0].strip() for o in CL]
    find.append('Path of Building and top players disagree on %s (%s). Each is shown with both sides, and none is in the plan.' % ('1 passive change' if len(CL) == 1 else '%d passive changes' % len(CL), ', '.join(cn_[:3]) + (' and %d more' % (len(cn_) - 3) if len(cn_) > 3 else '')))
if not YOUNG and not TOPS_['notables'] and not TOPS_['main'] and any(META[k]['kind'] in ('passive', 'respec') and any(node(i).get('isNotable') for i in META[k]['ids']) for k in steps): find.append('Nobody has read the passive trees of this league\'s top %s players yet, so the notables in this plan rest on Path of Building alone.' % ('%s %s' % (ASCN, TOPS)).strip())
if YOUNG: find.insert(0, 'You are level %d, so this plans the next %d levels and not the end of the game. The boss here is a Pinnacle boss of your level, which is tougher than what the campaign sends at you. Paste a new code every 10 levels or so.%s' % (LEVEL, LV, ' Your elemental resistances are read with the %d%% the campaign takes off by about your level, not the 60%% of the endgame.' % -H['penalty'] if H.get('penalty') is not None else ''))
if SOLO: find.insert(0, 'You do not trade, so nothing here has to be bought. The plan is passives, gems, and rare items to find or craft; each says how to get it. Uniques are listed only as good drops to keep.')
# how far the plan moves when our own weights do (sway.py): from what was measured, nothing is measured again. It never stops the analysis
try:
    import copy
    PICK = compile(rd(os.path.abspath(__file__)).split('\n# <pick>', 1)[1].split('\n', 1)[1].split('\n# </pick>', 1)[0], 'autoplan.py picking', 'exec')
    def picked(K, w=None, rec=None):
        """the steps the picking above would send to stacking with other weights: the same lines, on a copy, with measuring switched off"""
        ns = dict(globals()); ns.update(WD=K[0], WE=K[1], WM=K[2], WC=K[3], META=copy.deepcopy(META), RES=dict(RES), E=dict(E), measure=lambda *a, **k: {'alone': [], 'steps': []}, score=lambda r: sway.score(r, BASE, K, w, rec))
        exec(PICK, ns); return list(ns['steps'])
    nm_ = lambda k: re.sub(r'\s*\([^()]*\)\s*$', '', next((o.get('upgrade') for o in rows if o['key'] == k), None) or META.get(k, {}).get('name') or ('%s%s' % ({'tank': 'a tankier ', 'cheap': 'a cheaper ', 'cover': 'a resistance on the ', 'fix': 'a resistance on the '}.get(META[k].get('tier'), 'another '), META[k]['slot'].lower()) if META.get(k, {}).get('slot') else k)); keepc_ = set(FIX) | {c for k in steps for c in META[k].get('with') or []}
    SWAY = sway.check([{'key': k, 'name': nm_(k), 'r': ST[k], 'on': PREV[k], 'bar': None if k in keepc_ else floor(k)} for k in steps if k in ST], (WD, WE, WM, WC), picked, {k: nm_(k) for k in RES})
    why_ = {x['key']: x['why'] for x in SWAY['close'] + SWAY['swaps']}
    for o in rows:
        if o['key'] in why_: o['tradeoff'] = ((o.get('tradeoff') or '') + ' ' + why_[o['key']]).strip()
    for t_ in (sway.finding(SWAY, SAFE), sway.bars(COND)):
        if t_: find.append(t_)
    json.dump(dict(SWAY, focus=FOCUS, safety=SAFE, plan=steps, knobs=knobs.SET), open(os.path.join(OUTD, 'sway.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception as e: print('sway: %s: %s' % (type(e).__name__, e), flush=True)
find.append('The app chose these by measuring them. It does not know how you play%s, so read the trade-offs. Claude can review the result if you want a second opinion.' % ('' if TOP_ else ' or what top players take'))
for o in rows:   # why a measured pick is no step of the plan
    m_ = META.get(o.get('key')) or {}
    if o['key'] in LOST and o['key'] not in steps: o['tradeoff'] = ((o.get('tradeoff') or '') + ' With other upgrades in, it can cost more than it gives (%s there), so take it only for what else it does.' % both(LOST[o['key']])).strip()
    if o['key'] not in steps and o['key'] in RES and sinks(o['key']): o['tradeoff'] = 'Not part of the plan: it takes more off your %s resistance, which is already under the cap and comes first. ' % ' and '.join(sinks(o['key'])) + (o.get('tradeoff') or '')
    if o['key'] not in steps and o['key'] in RES and thirsty(o['key']) and not o.get('clash'): o['tradeoff'] = 'Not part of the plan: your main skill already runs out of Mana, and this adds more to what it spends than to its damage. ' + (o.get('tradeoff') or '')
    if 'minion spirit' in (m_.get('flags') or []): o['tradeoff'] = 'Not part of the plan: it makes every minion take more Spirit, and your code does not say how many you have, so some may no longer fit. ' + (o.get('tradeoff') or '')
    if 'charm slot' in (m_.get('flags') or []): o['tradeoff'] = 'Not part of the plan: with the old rune goes a charm slot, and Path of Building does not count what a charm does. ' + (o.get('tradeoff') or '')
    if 'kept unique' in (m_.get('flags') or []): o['tradeoff'] = 'You wear %s there: %s, so its worth to you is not in these numbers. Not part of the plan: swap it only if you know you do not need it. ' % (ITEMS[m_['slot']]['name'], KEPT[m_['slot']]) + (o.get('tradeoff') or '')
    if 'top support' in (m_.get('flags') or []): o['tradeoff'] = '%d%% of%s top players of this build use %s, and Path of Building cannot see what it does. Not part of the plan: this gain is what the sheet shows, not what you would feel. ' % (TOPB['supports'][m_['old']], ' last league\'s' if OLDTOP else '', m_['old']) + (o.get('tradeoff') or '')
    if 'distance' in (m_.get('flags') or []): o['tradeoff'] = 'This depends on how far you stand from the enemy, and Path of Building measures at one distance (%s). Not part of the plan: choose it by how you fight. ' % ('%g metres' % float(CFG['enemyDistance']) if str(CFG.get('enemyDistance') or '').replace('.', '', 1).isdigit() else 'its default') + (o.get('tradeoff') or '')
for o in rows:   # a step shows what it adds on top of the steps before it and an idea what it gives by itself, so an idea can read higher than the better step in its place (31 Dec 2026)
    k = o.get('key'); m_ = META.get(k) or {}
    if k in steps or k not in RES or m_.get('kind') not in ('gem', 'anoint', 'gear', 'unique', 'rune', 'catalyst', 'buff') or 'Not part of the plan' in (o.get('tradeoff') or ''): continue
    s_ = next((s for s in steps if s in RES and s in ST and s in E and (plans.clash({'e': E[k], 'slot': E[k].get('slot') or ''}, {'e': E[s], 'slot': E[s].get('slot') or ''}) or m_['kind'] == 'gem' and E[k].get('gem_add') and E[s].get('gem_add')) and val(k) > score(ST[s]) and val(s) >= val(k)), None)
    if s_: o['tradeoff'] = ((o.get('tradeoff') or '') + ' The plan has %s there, which by itself gives more: %s. Its own row shows less because it counts on top of the steps before it.' % (next(r_['upgrade'] for r_ in rows if r_.get('key') == s_), both(RES[s_]))).strip()
for o in rows:
    if o.get('clash'): o['tradeoff'] = ('Not part of the plan, because top players do not back it. ' if o['clash'] == 'top' else 'Not part of the plan, because %s. Look at how top players build around it before you decide. ' % ('your build as it stands would lose by it' if min(RES[o['key']].get('dps_pct') or 0, RES[o['key']].get('ehp_pct') or 0) < -5 else 'Path of Building sees no gain in it')) + (o.get('tradeoff') or '')
for o in rows:   # what makes a suggestion unsure (agree.py): shown under the others with the reason. A clash has both sides in Why already
    m_ = META[o['key']]
    if o['key'] in steps or o.get('clash'): t_ = ''
    else: t_ = agree.doubt(m_).replace('ost top players keep', 'ost top players of last league kept' if OLDTOP else 'ost top players keep')
    if t_: o['unsure'] = t_
    if m_['kind'] in ('passive', 'respec') and not YOUNG and not t_ and agree.alone(TOPS_, [x for x in map(listed, m_['ids']) if x], o.get('clash')): o['alone'] = True
UN = [o for o in rows if o.get('unsure')]
if OLDTOP: find.insert(len(find) - 1, 'What top players use is still from %s, the league before. It gave this analysis ideas to measure, but it backs nothing and rules nothing out here.' % OLDTOP)
if UN: find.insert(len(find) - 1, '%s marked Unsure, with the reason (%s). %s under the others and not in the plan.' % ('1 suggestion is' if len(UN) == 1 else '%d suggestions are' % len(UN), ', '.join(o['upgrade'].split(' (')[0] for o in UN[:3]) + (' and %d more' % (len(UN) - 3) if len(UN) > 3 else ''), 'It is' if len(UN) == 1 else 'They are'))   # before the closing line
for o in rows:   # plans.py: what has to be in a plan with it, and what is no part of one (charms and flasks PoB cannot score)
    if META[o['key']].get('with'): o['needs'] = META[o['key']]['with']
    if META[o['key']]['kind'] == 'util' or o.get('clash') or SHAKY(o['key']) and not META[o['key']].get('with'): o['plans'] = False
for o in rows:
    how = getting(o)
    if how: o['get'] = how
    if 'later' in (META[o['key']].get('flags') or []): o['do_now'] = False; o['tradeoff'] = 'Not part of the plan yet: the gem it is cut from drops in later areas. ' + (o.get('tradeoff') or '')
    if 'must drop' in (META[o['key']].get('flags') or []): o['do_now'] = False; o['tradeoff'] = 'Not part of the plan, as you cannot count on finding it. ' + (o.get('tradeoff') or '')
if SOLO: rows, cov, CHECKED, TOP_, head, summ, find = (unpriced(v) for v in (rows, cov, CHECKED, TOP_, head, summ, find))
def mark(f):   # which copy of a data file this is, for moved.py
    try: import zlib; return '%08x' % zlib.crc32(open(f, 'rb').read())
    except OSError: return ''
KEPT_, AGAIN = '', []   # the steps of this plan for the next analysis, and those of the last one measured on the build of now (again.py): it chooses nothing and never stops the analysis
if not A.plan_only:
    try:
        import again, track, types
        mg_ = [gaps.attr(t_, 'nameSpec') for g in GROUPS if g[0] == G for t_ in re.findall(r'<Gem [^>]*>', g[2])]; sk_ = (H.get('last_skill') or '', H.get('main_skill') or '')
        W_ = types.SimpleNamespace(META=META, RES=RES, E=E, BASE=BASE, steps=steps, rows=rows, score=score, measure=measure, G=G, LV=LV, ST0=ST0, pay=pay, pay_set=pay_set, spec=set(spec), nname=nname, xml=X, undone=set(HELD), body=body_of, lines={s_: it['lines'] for s_, it in ITEMS.items()},
            worn={s_: it['name'] for s_, it in ITEMS.items()}, gems=set(mg_), sockets=SG.get('max_support_sockets') or 5, every={gaps.attr(t_, 'nameSpec') for g in GROUPS for t_ in re.findall(r'<Gem [^>]*>', g[2])}, groups={g[0]: gaps.attr(gaps.gem(g[2]), 'nameSpec') for g in GROUPS},
            notable=followed.notable('\n'.join((ITEMS.get('Amulet') or {}).get('lines') or [])), skill=sk_ if all(sk_) and sk_[0].lower() != sk_[1].lower() else None, took={t_['n'] for t_ in (track.match(dict(PV, code_analysed=WASC), NOWC, TR) or {}).get('took') or []} if WASC else set())
        KEPT_ = again.keep(W_); t_ = time.time(); AGAIN = again.check(PV, W_)
        if AGAIN: LOG(D, 'the last plan measured again', time.time() - t_, ', '.join('%d %s' % (sum(r_['state'] == s_ for r_ in AGAIN), s_) for s_ in ('done', 'good', 'gone', 'unknown')))
    except (Exception, SystemExit) as e: print('the last plan: %s: %s' % (type(e).__name__, e), flush=True)
DATA = {'prices': str(CUR.get('fetchedAt') or '')[:10], 'top': str((TOP_ or {}).get('at') or '')[:10], 'odds': mark(os.path.join(os.path.dirname(HERE), 'references', 'mod_odds.json'))}   # what the choosing rests on beside the build
PLAN = {'skill_group': G, 'by': 'app', 'data': DATA, 'trade': 'none' if SOLO else 'yes', 'young': YOUNG, 'budget': 99 if SOLO else BUD, 'safety': SAFE, 'focus': FOCUS, 'goal': 'dps' if FOCUS == 'boss' else 'balanced', 'followed': FOL, 'steps': [E[k] for k in steps], 'alone': [E[o['key']] for o in rows if o['key'] not in steps], 'rows': rows, 'coverage': cov, 'checked': CHECKED, 'top_players': TOP_, 'top_shares': {'main': bool(TOPS_['main'] and not TOPS_['notables']), 'both': bool(TOPS_['main'] and TOPS_['notables']), 'n': TOPS_['main_n'] or TOPS_['n'], 'by': {nname(int(i)): p for i, p in agree.shares(TOPS_).items()}} if TOPS_['notables'] or TOPS_['main'] else None, 'notes': {},
        'kept': KEPT_, 'again': AGAIN, 'text': {'headline': head, 'summary': summ, 'findings': find}, 'basis_extra': 'Chosen by the app\'s own rules, without Claude: %d changes were measured and the ones that gained are listed.' % len(RES)}
if isinstance(dr.get('in_code'), int): PLAN['points'] = {'in_code': dr['in_code'], 'dropped': [n.get('name') for n in dr.get('dropped') or []]}
pf = A.plan_to or os.path.join(D, 'plan.json'); json.dump(PLAN, open(pf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('chose %d steps and %d options from %d measured, %ds' % (len(steps), len(rows) - len(steps), len(RES), time.time() - T0), flush=True)
LOG(D, 'choosing upgrades', time.time() - T0, '%d measured%s' % (len(RES), ', %d at once' % AT_ONCE if AT_ONCE else ''))
if A.plan_only: sys.exit(0)

# ---------- the same measuring and assembling as a Claude run ----------
# the plan is settled and measured from here on: the page can show it while the what-ifs and live figures are still to come (a third of the time)
EARLY.update(skill=main_skill, dps=round(BASE['sus']), ehp=round(BASE['ehp']), plan={'steps': [{'n': o['upgrade'], 'slot': o.get('slot') or '', 'cost': o.get('cost') or '', 'max': META[o['key']].get('cap') if BUD and not SOLO and META[o['key']]['kind'] in ('gear', 'unique') else None, 'dps': round(ST[o['key']].get('dps_pct') or 0, 1), 'ehp': round(ST[o['key']].get('ehp_pct') or 0, 1)} for o in rows if o['key'] in steps and o['key'] in ST],
             'dps': round(gain, 1), 'ehp': round((top['ehp'] / BASE['ehp'] - 1) * 100, 1) if BASE['ehp'] else 0})
stage('Measuring the plan', 3); t = time.time(); FT = time.time() - T0
SPOT = next((s for s in ('Ring 1', 'Ring 2', 'Amulet', 'Belt', 'Boots', 'Gloves') if s in ITEMS), None)
json.dump([dict({k: E[o['key']][k] for k in ('slot', 'replace', 'item', 'alloc', 'dealloc') if k in E[o['key']]}, rank=i, **({'mods': treepath.beyond(TP, X, TEXT, E[o['key']]['alloc'], E[o['key']].get('dealloc')), 'spot': SPOT} if E[o['key']].get('alloc') else {}))
           for i, o in enumerate(rows, 1) if o['key'] in steps and META[o['key']]['kind'] in ('gear', 'unique', 'passive') and not META[o['key']].get('swap')], open(os.path.join(D, 'spec.json'), 'w'))
json.dump([{'name': 'Pinnacle boss', 'note': 'Enemy set to a Pinnacle boss, everything else as analysed', 'set': {'enemyIsBoss': 'Pinnacle'}},
           {'name': 'Nothing assumed', 'note': 'Every bonus a boss fight may not allow switched off', 'set': dict({k: (False if CFG.get(k) is True or k.startswith(('use', 'banner', 'condition')) else None) for k in stripped if k != 'enemyIsBoss'}, enemyIsBoss='Pinnacle')}], open(os.path.join(D, 'presets.json'), 'w'))
opt = os.path.join(KIT, 'configopts.json'); s = lambda n: os.path.join(HERE, n); py = [sys.executable, '-X', 'utf8']
def run(what, c, must=True):
    r = subprocess.run(c, capture_output=True, text=True, encoding='utf-8', errors='replace', env=ENV, cwd=D)
    open(os.path.join(D, 'auto.log'), 'a', encoding='utf-8').write('\n## %s: %s\n%s%s' % (what, r.returncode, r.stdout[-3000:], r.stderr[-3000:]))
    if r.returncode and must: sys.exit('%s failed: %s' % (what, (r.stdout[-300:] + r.stderr[-700:]).strip()))
    return r
run('measuring the plan', py + [s('measure_all.py'), '--poe2', P2, '--xml', XML, '--tree', TREE, '--group', str(G), '--plan', pf, '--out-dir', D, '--config-json', '@' + H['config'], '--code-file', H['code_file'], '--configopts', opt,
    '--spec', os.path.join(D, 'spec.json'), '--presets', os.path.join(D, 'presets.json')] + (['--audit-keep', ','.join(KEEP)] if KEEP else []))
tm = time.time() - t; stage('Writing', 4); t = time.time(); doc = os.path.join(D, 'doc.json'); cur = os.path.join(D, 'current.json')
json.dump({'id': R['id'], 'name': R.get('name'), 'code': R['code'], 'config_json': R.get('config_json'), 'buffs_off': R.get('buffs_off'), 'analysis': R.get('previous') or {}}, open(cur, 'w', encoding='utf-8'))
c = py + [s('assemble.py'), '--mods', M, '--plan', pf, '--measured', os.path.join(D, 'measured.json'), '--poe2', P2, '--budget', '%g' % (BUD or 100), '--code-file', H.get('code_raw') or H['code_file'], '--config-json', rd(H['config']), '--tree-marks', json.dumps(TH), '--buffs-off', ','.join(R.get('buffs_off') or []), '--engine', H.get('engine') or '', '--out', doc]
for f, k in (('whatif.json', '--whatif'), ('live.json', '--live')):
    if os.path.exists(os.path.join(D, f)) and os.path.getmtime(os.path.join(D, f)) > T0: c += [k, os.path.join(D, f)]
if H.get('conditions'): c += ['--conditions', H['conditions']['file']]
rkf = os.path.join(D, 'ranked.json'); json.dump({'ranked': RK}, open(rkf, 'w', encoding='utf-8'))
rot = os.path.join(D, 'rotation.json')   # the order to press the skills and how often each condition is up: it never stops the analysis
ppy = os.path.join(os.path.dirname(P2), 'python.exe' if os.name == 'nt' else 'python')   # poe2brain's own Python, as ahead.py asks Path of Building
if run('rotation', ([ppy, '-X', 'utf8'] if os.path.exists(ppy) else py) + [s('rotation.py'), '--build', XML, '--group', str(G), '--out', rot, '--tree', TREE, '--ranked', rkf] + (['--conditions', H['conditions']['file']] if H.get('conditions') else []), must=False).returncode == 0 and os.path.exists(rot): c += ['--rotation', rot]
if H.get('prev_code_file'): c += ['--prev-code-file', H['prev_code_file']]
run('putting the result together', c)
run('weapon sets', py + [s('postfix.py'), '--doc', doc, '--build', XML, '--tree', TREE, '--current', cur], must=False)
owf = os.path.join(D, 'own.json')   # what the rares taken since the last analysis really give (owned.py), for the track record: it never stops the analysis
if os.path.exists(owf): os.remove(owf)
if H.get('prev_code_file') and (R.get('previous') or {}).get('was'): run('your new rares', py + [s('owned.py'), '--current', cur, '--code-file', H['code_file'], '--prev-code-file', H['prev_code_file'], '--build', XML, '--tree', TREE, '--poe2', P2, '--group', str(G), '--out', owf], must=False)
sec = H.get('seconds') or {}
run('finishing', py + [s('finish.py'), '--doc', doc, '--current', cur, '--mods', M, '--build', XML, '--tree', TREE, '--measured', os.path.join(D, 'measured.json'), '--plan', pf, '--mode', 'full', '--sections', 'all', '--owned', owf] + (['--audit-keep', ','.join(KEEP)] if KEEP else [])
    + ['--stages', json.dumps({'Reading the build': sec.get('Checking the build', 0), 'poe2brain modules': sec.get('Measuring', 0), 'Choosing': round(FT), 'Measuring the plan': round(tm), 'Writing': round(time.time() - t)})] + (['--started', R['requested_at']] if R.get('requested_at') else []))
AN = load(doc)['analysis']
def clean(o):   # merge markers mean something only to a database write
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items() if not (isinstance(v, dict) and v.get('__delete__'))}
    return [clean(v) for v in o] if isinstance(o, list) else o
AN = clean(AN); AN['by'] = 'app'
if AN['detail'].get('ladder') and KEEP:   # say what the boss setup keeps and leaves out, in words
    names = {'useFrenzyCharges': 'Frenzy Charges', 'usePowerCharges': 'Power Charges', 'useEnduranceCharges': 'Endurance Charges', 'multiplierRage': 'Rage', 'enemyIsBoss': 'a weaker enemy', 'bannerPlanted': 'a planted Banner', 'enemyDistance': 'the enemy standing close', 'conditionSurrounded': 'being Surrounded', 'customMods': 'custom modifiers', 'conditionEnemyShocked': 'Shock', 'conditionEnemyFireExposure': 'Fire Exposure', 'conditionEnemyColdExposure': 'Cold Exposure', 'conditionEnemyLightningExposure': 'Lightning Exposure'}
    say_ = lambda f: names.get(f) or next((c['label'] for c in COND if c['var'] == f), None) or f
    cut = [say_(f) for f in stripped if f not in KEEP]
    AN['detail']['ladder'][0]['note'] = 'Path of Building as saved. ' + ('It also counts %s, which a boss fight does not hold.' % ', '.join(cut) if cut else 'Nothing in it is taken away for a boss.')
    if len(AN['detail']['ladder']) > 1: AN['detail']['ladder'][1]['note'] = 'The same build without those, and with %s kept. Every step below is stacked on this number, in this order.' % ', '.join(say_(f) for f in KEEP)
now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()); AN.setdefault('done_at', now); AN['status'] = 'done'
out = os.path.join(A.out, 'result.json')
if not os.path.exists(A.request) or open(A.request, 'rb').read() != ASKED: sys.exit('the request changed while this ran, so its result is not wanted')
json.dump({'kind': 'poe2-dashboard-analysis', 'format': 1, 'id': R['id'], 'name': R.get('name'), 'code': R['code'], 'main_skill': H.get('main_skill'), 'made_at': now, 'config_json': rd(H['config']), 'analysis': AN}, open(out + '.part', 'w', encoding='utf-8'), ensure_ascii=False)
os.replace(out + '.part', out)
json.dump({'env': {k: ENV[k] for k in ('POE2BRAIN_AUDIT_KEEP', 'POE2_LASTING', 'RAGE_FULL') if ENV.get(k)}}, open(os.path.join(D, 'measure.json'), 'w', encoding='utf-8'))   # how the boss setup was measured, so that an item pasted later is measured the same way (measure_item.py)
for f_, n_ in ((A.ahead, 'ahead_kept.json'), (A.request, 'request_kept.json')):   # the app clears its own copies once the result is loaded; weights.py chooses again from these
    try: open(os.path.join(D, n_), 'wb').write(open(f_, 'rb').read())
    except OSError: pass
timelog.log(D, 'result written', time.time() - t)
print('done in %ds: %s' % (time.time() - T0, AN.get('headline')), flush=True)
