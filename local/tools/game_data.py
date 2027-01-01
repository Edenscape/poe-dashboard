#!/usr/bin/env python3
"""game_data.py [--check] [--from DIR with mods.json and base_items.json]
Brings the crafting data (local/data/cr_g_*.json, cr_index.json) and the item card's tier labels (modtiers.json) up to the game's
current patch, from RePoE's export of the game files. Run it after every patch, then implicits.py, weights.py and trade_ids.py.
  - every ordinary and desecrated mod: its rolls, level, name and which bases it can roll on; mods the data was missing are added
  - the Bloodforged suffixes (Bloodmarks) with the Bloodvial that gives each, into cr_index.json as "blood"
  - the corruption enchantments and what an Orb of Sacrifice makes of each, into cr_index.json as "corrupt"
  - the mods on which a catalyst's list and the game's own tags differ, into cr_index.json as "odd"
  - released bases the data was missing, and essences whose mod is known here (ESSENCES)
  - the Liquid Emotions, which do for a rare jewel what a Perfect Essence does for gear (EMOTIONS)
--check changes nothing and exits 1 when something is out of date."""
import collections, glob, json, os, re, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = os.path.join(ROOT, 'local', 'data'); SITE = 'https://repoe-fork.github.io/poe2/'
CHECK = '--check' in sys.argv; SRC = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else None
def get(n, js=True):
    if SRC and js: return json.load(open(os.path.join(SRC, n + '.json'), encoding='utf-8'))
    with urllib.request.urlopen(urllib.request.Request(SITE + n + ('.min.json' if js else '.txt'), headers={'User-Agent': 'poe-dashboard'}), timeout=180) as r: t = r.read().decode('utf-8'); return json.loads(t) if js else t.strip()
M, B = get('mods'), get('base_items')
try: VER = get('version', False)
except OSError: VER = ''
clean = lambda t: re.sub(r'\[(?:[^\]|]*\|)?([^\]]*)\]', r'\1', re.sub(r'<[^>]*>', '', t or ''))
nums = lambda t: re.findall(r'\d+(?:\.\d+)?', t)
FILES = {f: json.load(open(f, encoding='utf-8')) for f in sorted(glob.glob(os.path.join(D, 'cr_g_*.json')))}
I = json.load(open(os.path.join(D, 'cr_index.json'), encoding='utf-8')); T = json.load(open(os.path.join(D, 'modtiers.json'), encoding='utf-8'))
BOSS = {'kurgal_mod': 'kurgal', 'ulaman_mod': 'ulaman', 'amanamu_mod': 'amanamu'}
# a lich mod is his whose name it carries ("Amanamu's", "of Amanamu"), which is what the omen goes by. Its spawn tag names another one on some mace, dagger, talisman and wand mods (31 Dec 2026)
LICH = lambda q: next((v for v in BOSS.values() if v in (q.get('name') or '').lower()), None)
# the vials' pools carry their castle's tag; what each vial can be used on
VIALS = {'conquerors_karui_mod': 'Bloodvial of Komaki', 'conquerors_ezomyte_mod': 'Bloodvial of Eldra', 'conquerors_maraketh_mod': 'Bloodvial of Rithva', 'conquerors_vampire_mod': 'Bloodvial of Sevira'}
# essences added since the bundled database was made: name -> [mod, the item types it works on]. Patch 1.0.1, from their own item text:
# the Sanguar works on a rare Caster Weapon, the Bloodbound on a rare Martial Weapon.
ESSENCES = {'Essence of the Sanguar': ['EssenceVampireCorruptedBloodWithEmpoweredSpells1', lambda s: s in ('Wands', 'Staves')],
            'Bloodbound Essence': ['EssenceVampireCorruptedBloodWithCriticalHits1', lambda s: 'weapon' in tags[s]]}
# Which mod each Liquid Emotion guarantees is in no game file we read: from vaal.tools, poe2db and dadsofexile, which agree (30 Dec 2026). Most are ordinary jewel mods. A plain name stands for
# Jewel<name>, and JewelRadius<name> for its Ancient one on a Time-Lost jewel; a tuple is one at random. A Diamond has only what those sites list: one guide says that it takes any of the three.
GEM = ('Ruby', 'Sapphire', 'Emerald', 'Diamond'); BOTH = ('CraftedJewelSuffixEffect', 'CraftedJewelPrefixEffect')
EMOTIONS = {'Diluted Liquid Ire': ['Armour', 'EnergyShield', 'Evasion'], 'Diluted Liquid Guilt': ['FireDamage', 'ColdDamage', 'LightningDamage'], 'Diluted Liquid Greed': ['PhysicalDamage', 'ChaosDamage', 'ElementalDamage'],
            'Liquid Paranoia': ['AttackDamage', 'CastSpeed', 'AttackSpeed'], 'Liquid Envy': ['LifeCost', 'SpellDamage', 'CooldownSpeed'], 'Liquid Disgust': ['LifeRegeneration', 'ManaonKill', 'LifeonKill'],
            'Liquid Despair': ['RageonHit', 'IncreasedDuration', 'AilmentEffect'], 'Concentrated Liquid Fear': ['CriticalDamage'] * 3, 'Concentrated Liquid Suffering': ['MaximumRage', 'AreaofEffect', 'MovementSpeed']}
EMO = {e: {j: 'Jewel' + x for j, x in zip(GEM, L)} for e, L in EMOTIONS.items()}; EMO.update({'Ancient ' + e: {'Time-Lost_' + j: 'JewelRadius' + x for j, x in zip(GEM, L)} for e, L in EMOTIONS.items()})
# a Diamond takes any one of the three (the wiki, and one of those sites; 31 Dec 2026)
ANY3 = lambda L, pre: (pre + L[0]) if len(set(L)) == 1 else tuple(pre + x for x in L)
for e, L in EMOTIONS.items(): EMO[e]['Diamond'] = ANY3(L, 'Jewel'); EMO['Ancient ' + e]['Time-Lost_Diamond'] = ANY3(L, 'JewelRadius')
EMO['Concentrated Liquid Isolation'] = dict(zip(GEM, ['JewelMaximumFireResistance', 'JewelMaximumColdResistance', 'JewelMaximumLightningResistance', 'CraftedJewelMaximumChaosResistance']))
EMO['Potent Liquid Melancholy'] = dict(zip(GEM, ['CraftedJewelDebilitateOnHitWhileEmeraldSapphireSocketed', 'CraftedJewelExposureOnHitWhileRubyEmeraldSocketed', 'CraftedJewelBlindOnHitWhileRubySapphireSocketed']))
EMO['Potent Liquid Melancholy']['Diamond'] = tuple(EMO['Potent Liquid Melancholy'].values())
EMO['Potent Liquid Ferocity'] = {j: BOTH for j in GEM}
EMO['Ancient Concentrated Liquid Isolation'] = {'Time-Lost_' + j: x for j, x in zip(GEM, ['JewelRadiusIncLightningColdToFire', 'JewelRadiusIncLightningFireToCold', 'JewelRadiusIncColdFreToLightning'])}; EMO['Ancient Concentrated Liquid Isolation']['Time-Lost_Diamond'] = tuple(EMO['Ancient Concentrated Liquid Isolation'].values())
EMO['Ancient Potent Liquid Melancholy'] = {'Time-Lost_' + j: 'JewelRadiusLargeSize' for j in GEM}
EMO['Ancient Potent Liquid Ferocity'] = {'Time-Lost_' + j: 'CraftedJewelRadius%sResistance' % x for j, x in zip(GEM, ['Fire', 'Cold', 'Lightning', 'Chaos'])}
# Potent Liquid Contempt gives one more prefix or suffix, fractured: read on a pasted jewel, not planned with
MORE = ('CraftedJewelAdditionalSuffixAllowed', 'CraftedJewelAdditionalPrefixAllowed')
log = collections.Counter(); say = []

# a missing base goes where the bases of its item class (and, for armour, its attributes) already are; "Cruel" ones are left over from an old campaign
AT = lambda tg: next((t[:-7] for t in tg if re.fullmatch(r'(str|dex|int)(_(str|dex|int))*_armour', t)), '')
by_name = {b['name']: b for b in B.values()}; HOME = {}
for x in I['bases']:
    q = by_name.get(x['n'])
    if q and x['mp'] == 3 and x['ms'] == 3: HOME.setdefault((q['item_class'], AT(x['tags'])), x)
known = {x['n'] for x in I['bases']}
for k, b in B.items():
    n = b['name']
    if n in known or b.get('release_state') != 'released' or 'Cruel' in k or not re.search(r'/(Rings|Amulets|Belts|Armours|Weapons|Quivers|Jewels)/', k) or re.search(r'^\[|^Random |Fishing', n): continue
    known.add(n); like = HOME.get((b['item_class'], AT(b['tags'])))
    if not like: say.append('NOT ADDED base ' + n); continue
    I['bases'].append({'n': n, 'c': like['c'], 's': like['s'], 'dl': b.get('drop_level') or 1, 'mp': 3, 'ms': 3, 'tags': b['tags']}); log['bases added'] += 1; say.append('base ' + n + ' -> ' + like['s'])
REAL = {b['name'] for b in B.values() if b.get('release_state') == 'released'}
bt, tags = collections.defaultdict(list), collections.defaultdict(set)
for b in I['bases']:
    tags[b['s']] |= set(b['tags'])
    if b['n'] in REAL and not {'not_for_sale', 'demigods'} & set(b['tags']): bt[b['s']].append(set(b['tags']) | {'default'})
def rolls(sw, tg):
    for w in sw:
        if w['tag'] in tg: return w['weight'] > 0
    return False
def row(i, q, p, w):
    sw = [[x['tag'], x['weight']] for x in q['spawn_weights']]
    return {'id': i, 'n': q.get('name') or '', 'p': p, 'fam': q['groups'][0] if q['groups'] else i, 'fams': q['groups'] or [i], 'side': q['generation_type'], 'tier': 1, 'lvl': q['required_level'], 'w': w, 'sw': sw, 'adds': q.get('adds_tags') or [],
            'txt': clean(q['text']).replace('\n', '; ') if p != 'perfect_essence' else clean(q['text']), 'boss': LICH(q), 'stats': [{'id': x['id'], 'min': x['min'], 'max': x['max']} for x in q.get('stats') or []]}
touched = collections.defaultdict(set); moved = {}
for f, F in FILES.items():
    for s, g in F.items():
        jewel = bool(re.search('Ruby|Emerald|Sapphire|Diamond', s)); have = {(m['p'], m['id']): m for m in g['mods']}
        for m in g['mods']:
            q = M.get(m['id'])
            if not q or not q.get('text'): continue
            t = clean(q['text'])
            if sorted(nums(t)) != sorted(nums(m['txt'])):
                moved[m['id']] = (m['txt'], t, m['lvl']); m['txt'] = t.replace('\n', '; '); m['stats'] = [{'id': x['id'], 'min': x['min'], 'max': x['max']} for x in q.get('stats') or []]; log['rolls changed'] += 1; touched[f].add(s)
            if m['p'] in ('normal', 'desecrated') and m['lvl'] != q['required_level']: m['lvl'] = q['required_level']; log['levels changed'] += 1; touched[f].add(s)
            # the mod's own name ("Reaver's", "of the Titan"): a detailed copy (Ctrl+Alt+C) prints it over the mod's lines, so the page can
            # read the mod by name and need not tell a hybrid from two single mods by their numbers (27 Dec 2026)
            if m['p'] == 'desecrated' and m.get('boss') != LICH(q): m['boss'] = LICH(q); log['liches set right'] += 1; touched[f].add(s)
            if q.get('name') and m.get('n') != q['name']: m['n'] = q['name']; log['names set'] += 1; touched[f].add(s)
        if jewel:   # the emotions' own mods, and an ordinary one that this kind of jewel does not roll
            for mid in sorted({x for e in EMO.values() if s in e for x in (e[s] if isinstance(e[s], tuple) else (e[s],))} | set(MORE)):
                if not any(m['id'] == mid for m in g['mods']) and mid in M: g['mods'].append(row(mid, M[mid], 'perfect_essence', 1000)); touched[f].add(s); log['emotion mods added'] += 1
        if not bt[s]: continue
        dw = collections.Counter(m['w'] for m in g['mods'] if m['p'] == 'desecrated').most_common(1); dw = dw[0][0] if dw else 2500
        grown = set()
        for i, q in M.items():
            if q['generation_type'] not in ('prefix', 'suffix') or not q.get('text'): continue
            p = 'desecrated' if q['domain'] == 'desecrated' and not jewel else 'normal' if q['domain'] == ('misc' if jewel else 'item') else None
            if not p or (p, i) in have or not any(rolls(q['spawn_weights'], t) for t in bt[s]): continue
            r = row(i, q, p, dw if p == 'desecrated' else 1000); g['mods'].append(r); grown.add((p, r['fam'], r['side'])); log['%s mods added' % p] += 1; touched[f].add(s); say.append('%s mod for %s: %s' % (p, s, r['txt']))
        for e, (mid, ok) in ESSENCES.items():
            if ok(s) and ('perfect_essence', mid) not in have: g['mods'].append(row(mid, M[mid], 'perfect_essence', 1000)); touched[f].add(s); log['essence mods added'] += 1
        for p, fam, sd in grown:   # tier 1 is the highest level in the family
            L = sorted((m for m in g['mods'] if m['p'] == p and m['fam'] == fam and m['side'] == sd), key=lambda m: -m['lvl'])
            for k, m in enumerate(L): m['tier'] = k + 1
like = next(o for o in I['operators'] if o['kind'] == 'perfect_essence_or_alloy' and 'Essence' in o['name'])
for e, (mid, ok) in ESSENCES.items():
    if any(o['name'] == e for o in I['operators']): continue
    o = dict(like, id=re.sub(r'\W+', '_', e.lower()), name=e, forced={s: mid for F in FILES.values() for s in F if ok(s) and bt[s]}, desc='Removes a random modifier and adds a guaranteed one'); I['operators'].append(o); log['essences added'] += 1
for e, F in EMO.items():
    q = by_name.get(e); bad = [x for v in F.values() for x in (v if isinstance(v, tuple) else (v,)) if x not in M]
    if not q or bad: say.append('NOT ADDED ' + e + (': no mod ' + ', '.join(bad) if bad else ': not in the game')); continue
    o = dict(like, id=re.sub(r'\W+', '_', e.lower()), name=e, cat='emotion', forced={s: v[0] if isinstance(v, tuple) else v for s, v in F.items()}, desc=clean(q['properties']['description']).replace('\r', '').replace('\n', ' '))
    if any(isinstance(v, tuple) for v in F.values()): o['choices'] = {s: list(v) for s, v in F.items() if isinstance(v, tuple)}
    x = next((k for k, y in enumerate(I['operators']) if y['name'] == e), None)
    if x is None: I['operators'].append(o); log['emotions added'] += 1
    elif I['operators'][x] != o: I['operators'][x] = o; log['emotions changed'] += 1
blood = []
for i, q in M.items():
    if q['domain'] != 'conquerors' or q['generation_type'] != 'suffix' or not q.get('text') or not any(w['weight'] for w in q['spawn_weights']): continue
    v = [VIALS[t] for t in q['implicit_tags'] if t in VIALS]
    if v: blood.append({'id': i, 'fams': q['groups'] or [i], 'lvl': q['required_level'], 'sw': [[w['tag'], w['weight']] for w in q['spawn_weights']], 'txt': clean(q['text']), 'vials': v})
blood.sort(key=lambda x: x['id'])
if I.get('blood') != blood: log['Bloodforged suffixes'] = len(blood); I['blood'] = blood
# corruption enchantments: [[where it rolls, the first that fits decides, ! for never], its words, the words after an Orb of Sacrifice (None: it has no better one), its group]. The better one has the same name with Upgrade in it
corrupt = [[[('' if w['weight'] else '!') + w['tag'] for w in q['spawn_weights'] if w['weight'] or w['tag'] != 'default'], clean(q['text']).replace('\n', '; '), clean(up['text']).replace('\n', '; ') if up else None, (q['groups'] or [i])[0]]
           for i, q in sorted(M.items()) if q['generation_type'] == 'corrupted' and q['domain'] in ('item', 'misc') and q.get('text') and any(w['weight'] for w in q['spawn_weights']) for up in [M.get(i.replace('Corruption', 'CorruptionUpgrade', 1))]]
if I.get('corrupt') != corrupt: log['corruption enchantments'] = len(corrupt); I['corrupt'] = corrupt
# catalysts: the engine lists which kinds of mod each one lifts (CATALYSTS), and a kind can hold mods of more than one sort. These are the mods where that list and the game's own tag differ,
# above all the desecrated and essence ones nobody had listed (1 Jan 2027: a ring with two Lightning mods was told to take Tul's). "+4 to Level" mods have a rule of their own there.
CATTAG = {'Flesh Catalyst': 'life', 'Neural Catalyst': 'mana', 'Carapace Catalyst': 'defences', 'Adaptive Catalyst': 'attribute', 'Reaver Catalyst': 'attack', 'Sibilant Catalyst': 'caster', 'Skittering Catalyst': 'speed',
          'Necrotic Catalyst': 'minion', "Xoph's Catalyst": 'fire', "Tul's Catalyst": 'cold', "Esh's Catalyst": 'lightning', "Uul-Netol's Catalyst": 'physical', "Chayula's Catalyst": 'chaos'}
_e = open(os.path.join(ROOT, 'dashboard', 'craft_engine.js'), encoding='utf-8').read(); CATS = json.JSONDecoder().raw_decode(_e[_e.index('const CATALYSTS = ') + len('const CATALYSTS = '):])[0]
odd = {}
for g, L in CATS.items():
    for c, fams in L.items():
        tg = CATTAG.get(c.replace('Refined ', ''))
        if not tg: say.append('NO TAG KNOWN for ' + c); continue
        ids = {m['id'] for F in FILES.values() for s_, q in F.items() for m in q['mods'] if (bool(re.search('Ruby|Emerald|Sapphire|Diamond', s_)) if g == 'jewel' else s_ in ('Rings', 'Amulets')) and m['id'] in M
               and m['fam'] != 'IncreaseSocketedGemLevel' and (tg in (M[m['id']].get('implicit_tags') or [])) != (m['fam'] in fams)}
        if ids: odd[c] = sorted(ids)
if I.get('odd') != odd: log['mods a catalyst lifts'] = sum(map(len, odd.values())); I['odd'] = odd
ver = VER or I['meta'].get('patch')
# tier labels: new rolls, and mods they never had. mods: [side, pool, [lines], [[level, where it rolls, lo, hi, ...], ...]]
tmpl = lambda t: [re.sub(r'\s+', ' ', re.sub(r'[+-]?\(([\d.]+)-([\d.]+)\)|[+-]?\d+(?:\.\d+)?', '#', x)).strip() for x in t.split('\n')]
vals = lambda t: [float(n) if '.' in n else int(n) for a in re.finditer(r'\(([\d.]+)-([\d.]+)\)|(\d+(?:\.\d+)?)', t) for n in ((a[1], a[2]) if a[1] else (a[3], a[3]))]
for i, (old, now, lv) in moved.items():
    for x in T['mods']:
        if x[1] == '' and x[2] == tmpl(now):
            for t in x[3]:
                if t[0] == lv and t[2:] == vals(old): t[2:] = vals(now); log['tier labels changed'] += 1
def prof(sw):
    if sw not in T['prof']: T['prof'].append(sw)
    return T['prof'].index(sw)
def label(q, pool):
    sd = 0 if q['generation_type'] == 'prefix' else 1; t = clean(q['text']); sw = [[w['tag'], w['weight']] for w in q['spawn_weights']]; r = [q['required_level'], prof(sw)] + vals(t)
    x = next((x for x in T['mods'] if x[0] == sd and x[1] == pool and x[2] == tmpl(t)), None)
    if not x: x = [sd, pool, tmpl(t), []]; T['mods'].append(x)
    if not any(y[0] == r[0] and y[2:] == r[2:] for y in x[3]): x[3].append(r); x[3].sort(key=lambda y: y[0]); log['tier labels added'] += 1
for b in blood: label(M[b['id']], 'b')
for i in ('PuppetMasterChance1', 'PuppetMasterChance2'):
    if i in M: label(M[i], '')
print('game version', ver, dict(log)); [print('  ', x) for x in say[:200]]
if CHECK: sys.exit(1 if log else 0)
I['meta']['patch'] = '.'.join(ver.split('.')[:3]); I['meta']['client_version'] = ver
for f, F in FILES.items():
    if touched[f]: json.dump(F, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('wrote', os.path.basename(f), sorted(touched[f]))
for n, o in (('cr_index', I), ('modtiers', T)): json.dump(o, open(os.path.join(D, n + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
