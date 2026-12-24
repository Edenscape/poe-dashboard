#!/usr/bin/env python3
"""weights.py [--check]
Sets the crafting advisor's roll weights (WEIGHT_FIX and WEIGHT_GUESS in dashboard/craft_engine.js) from Craft of Exile.
The game does not ship weights, only whether a mod can roll. For every ordinary mod, in this order:
  1. Craft of Exile's weight for that mod on that item type;
  2. where it only has its placeholder (1) or no page for the type: its weight for the same mod on other item types,
     nearest type first;
  3. a flat 1000, listed in WEIGHT_GUESS so the page can say the odds are a guess.
WEIGHT_SIMILAR lists the item types Craft of Exile has no figures for at all. The release build runs this, so every release
carries that day's figures; it stops without writing when an unlikely number of weights moved at once.
--check changes nothing and exits 1 when the engine no longer matches Craft of Exile."""
import collections, email.utils, glob, json, os, re, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHECK = '--check' in sys.argv
ENGINE = os.path.join(ROOT, 'dashboard', 'craft_engine.js')
URL = 'https://www.craftofexile.com/json/poe2/main/poec_data.json'
TYPES = {'Ring': 'Rings', 'Amulet': 'Amulets', 'Belt': 'Belts', 'Quiver': 'Quivers', 'Focus': 'Foci', 'Bow': 'Bows', 'Crossbow': 'Crossbows',
         'Emerald': 'Emerald', 'Ruby': 'Ruby', 'Sapphire': 'Sapphire', 'One Hand Mace': 'One_Hand_Maces', 'Two Hand Mace': 'Two_Hand_Maces',
         'Spear': 'Spears', 'Warstaff': 'Quarterstaves', 'Sceptre': 'Sceptres', 'Talisman': 'Talismans', 'Wand': 'Wands', 'Staff': 'Staves'}
ARMOUR = {'Gloves': 'Gloves', 'Boots': 'Boots', 'Helmet': 'Helmets', 'Body Armour': 'Body_Armours', 'Shield': 'Shields'}
ONE = ['One_Hand_Maces', 'Spears']; TWO = ['Two_Hand_Maces', 'Quarterstaves', 'Talismans']
NEAR = {'One_Hand_Swords': ONE, 'One_Hand_Axes': ONE, 'Claws': ONE[::-1], 'Daggers': ONE[::-1], 'Flails': ONE, 'Two_Hand_Swords': TWO, 'Two_Hand_Axes': TWO}

# Frequency changes from patch notes, applied on top while Craft of Exile's file is older than the patch: (date, item types, mod id pattern, times)
PATCHES = [('2026-12-23', ('Rings', 'Amulets'), r'CastSpeedJewellery\d', 1.25), ('2026-12-23', ('Rings', 'Amulets'), r'LifeRegeneration\d+_*', 0.8),
           ('2026-12-23', ('Rings',), r'(Fire|Cold|Lightning|Chaos)DamagePercent\d', 1.5)]
FROM = [None]   # the day Craft of Exile's file was made
def fetch():
    q = urllib.request.Request(URL, headers={'User-Agent': 'poe2-dashboard'})
    r = urllib.request.urlopen(q, timeout=90); t = r.read().decode('utf-8'); lm = r.headers.get('Last-Modified')
    if lm: FROM[0] = email.utils.parsedate_to_datetime(lm).strftime('%Y-%m-%d')
    return json.loads(t[t.index('{'):t.rindex('}') + 1])

def slug(n):
    m = re.match(r'(.+?) \((.+)\)$', n)
    if n == 'Shield (DEX)': return 'Bucklers'
    if m: return m.group(1) in ARMOUR and ARMOUR[m.group(1)] + '_' + m.group(2).lower().replace('/', '_')
    return TYPES.get(n)

def norm(s):
    s = re.sub(r'\(?[+-]?\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)?\)?', '#', s.replace('+', ''))
    return re.sub(r'[^a-z#%]+', ' ', s.lower()).strip()

d = fetch()
mods = {m['id_modifier']: m for m in d['modifiers']['seq']}
bases = {b['id_base']: b['name_base'] for b in d['bases']['seq']}
coe = collections.defaultdict(dict); clash = set()
for pas in (0, 1):                       # 1: element wands and staves only fill what the plain page lacks
    for mid, tb in d['tiers'].items():
        if mods[mid]['id_mgroup'] != '1': continue
        for b, ts in tb.items():
            n = bases.get(b, ''); e = re.match(r'(Fire|Ice|Lightning|Chaos|Physical) (Wand|Staff)$', n)
            s = TYPES[e.group(2)] if e else slug(n)
            if not s or bool(e) != bool(pas): continue
            for x in ts:
                w = int(x.get('weighting') or 0); k = (norm(mods[mid]['name_modifier']), int(x['ilvl']), mods[mid]['affix'])
                if w <= 1: continue
                if not pas and coe[s].get(k, w) != w: clash.add((s, k))
                coe[s].setdefault(k, w)

G = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'local', 'data', 'cr_g_*.json'))): G.update(json.load(open(f, encoding='utf-8')))
have = {(s, m['id']): m for s, g in G.items() for m in g['mods'] if m['p'] == 'normal'}
key = {k: (norm(m['txt']), m['lvl'], m['side']) for k, m in have.items()}
own = {k: coe[k[0]][q] for k, q in key.items() if q in coe.get(k[0], {})}
by_id = collections.defaultdict(dict); by_text = collections.defaultdict(dict)
for (s, i), w in own.items(): by_id[i][s] = w
for s, t in coe.items():
    for q, w in t.items(): by_text[q][s] = w

def near(s, votes):
    if not votes: return None
    for n in NEAR.get(s, []):
        if n in votes: return votes[n]
    kind = s.replace('_str_dex_int', ''); same = {k: v for k, v in votes.items() if k.startswith(kind + '_')}
    return collections.Counter((same or votes).values()).most_common(1)[0][0]

final, src, guess = {}, collections.Counter(), collections.defaultdict(list)
for k, m in have.items():
    s, i = k
    if k in own: final[k] = own[k]; src['its own item type'] += 1; continue
    w = near(s, by_id.get(i)); why = 'same mod, other item type'
    if w is None and not s.startswith('Time'): w = near(s, by_text.get(key[k])); why = 'same wording and level, other item type'
    if w is None: w = 1000; why = 'guess'; guess[s].append(i)
    final[k] = w; src[why] += 1
for day, slugs, pat_, times in PATCHES:
    if FROM[0] and FROM[0] >= day: continue
    for (s, i) in final:
        if s in slugs and re.fullmatch(pat_, i): final[s, i] = round(final[s, i] * times); src['changed by a patch since'] += 1
print('Craft of Exile file from', FROM[0]); print(dict(src)); print('clashes on Craft of Exile:', len(clash)); print('guesses:', {s: len(v) for s, v in guess.items()})
change = {k: w for k, w in final.items() if have[k]['w'] != w}
by = collections.defaultdict(dict)
for (s, i), w in change.items(): by[i][s] = w
where = collections.Counter(i for _, i in have)
fix = {'all': {}}
for i, x in sorted(by.items()):
    if len(set(x.values())) == 1 and len(x) == where[i]: fix['all'][i] = next(iter(x.values()))
    else:
        for s, w in sorted(x.items()): fix.setdefault(s, {})[i] = w
whole = {s: 1 if len(v) == sum(1 for a, _ in have if a == s) else sorted(v) for s, v in sorted(guess.items())}
dump = lambda o: json.dumps(o, separators=(',', ':'), sort_keys=True)
none = sorted({s for s, _ in have} - {s for s, _ in own} - {s for s, v in whole.items() if v == 1})
want = f'  const WEIGHT_FIX = {dump(fix)};\n  const WEIGHT_GUESS = {dump(whole)};\n  const WEIGHT_SIMILAR = {dump(none)};\n'
text = open(ENGINE, encoding='utf-8').read(); pat = r'  const WEIGHT_FIX = \{.*\};\n(?:  const WEIGHT_GUESS = \{.*\};\n)?(?:  const WEIGHT_SIMILAR = \[.*\];\n)?'
assert len(re.findall(pat, text)) == 1
now = re.search(pat, text).group(0)
old = json.loads(re.search(r'WEIGHT_FIX = (\{.*\});', now).group(1))
used = lambda s, i: old.get(s, {}).get(i, old['all'].get(i, have[s, i]['w']))
moved = sum(1 for (s, i), w in final.items() if used(s, i) != w)
print(moved, 'weights moved since the last run')
print(len(change), 'weights differ from the bundled table;', len(want), 'characters')
if now == want: print('OK: the engine matches Craft of Exile'); sys.exit(0)
if CHECK: print('OUT OF DATE: run local/tools/weights.py and publish'); sys.exit(1)
if moved > len(final) // 4 and '--force' not in sys.argv: print('STOP: too many moved at once; check the source, then use --force'); sys.exit(1)
open(ENGINE, 'w', encoding='utf-8').write(re.sub(pat, lambda m: want, text)); print('written to dashboard/craft_engine.js')
