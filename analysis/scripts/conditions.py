#!/usr/bin/env python3
"""conditions.py: which combat conditions this build makes by itself, so the config starts from the build and not from guesses.

usage: conditions.py --build build.xml --tree tree.json --group <main skill group> --configopts configopts.json --config-json '<config_json>'
                     [--whatif whatif.json] [--prev current_doc.json] [--pob <PathOfBuilding src folder>] [--config-out config.json] --out conditions.json

Reads the worn items, the passives taken and every enabled gem's own text, and matches them with RULES. States:
  on         the build keeps it up in a boss fight by what the main skill does: written into the config before measuring
  sometimes  the build can make it, but it depends on timing or on the boss: left as the player has it, shown both ways
  mapping    needs kills or a crowd: left off for bosses, shown as the mapping figure
  auto       PoB already counts it from the build (the switch changes nothing)
Anything that moves the numbers and matches no rule is printed as `unmatched`: read the build and add a rule or leave it off.
A setting the player set is never changed. One an earlier analysis switched on and the player switched off again stays off.
Run it twice: before measuring (--config-out gives the config to analyse) and after whatif.py (--whatif drops what moves nothing).
"""
import argparse, glob, html, json, os, re
ap = argparse.ArgumentParser()
for a in ('build', 'tree', 'group', 'configopts', 'config-json', 'whatif', 'prev', 'pob', 'config-out', 'out'):
    ap.add_argument('--' + a, required=a in ('build', 'tree', 'group', 'configopts', 'config-json', 'out'))
A = ap.parse_args()
x = open(A.build, encoding='utf-8').read()
if (A.config_json or '').startswith('@'): A.config_json = open(A.config_json[1:], encoding='utf-8').read()   # @file, for shells that mangle quotes
cfg = json.loads(A.config_json or '{}')
pob = A.pob or os.path.expanduser('~/.cache/poe2brain/pob2/PathOfBuilding-PoE2/src')
opts = {o['var']: o for o in json.load(open(A.configopts, encoding='utf-8'))['rows']}
prev = []
if A.prev:
    d = json.loads(open(A.prev, encoding='utf-8').readline() if A.prev.endswith('.txt') else open(A.prev, encoding='utf-8').read()); d = d.get('data', d)
    prev = ((d.get('analysis') or {}).get('detail') or {}).get('conditions') or []

# ---- every line of text in the build, with where it comes from
gem, types = {}, {}   # types: what kind of skill it is, in the game's own words (Melee, Attack, Spell)
for f in glob.glob(os.path.join(pob, 'Data', 'Skills', '*.lua')):
    if os.path.basename(f) in ('spectre.lua', 'minion.lua'): continue
    for b in re.split(r'\nskills\[', open(f, encoding='utf-8', errors='replace').read())[1:]:
        n = re.search(r'name = "([^"]*)"', b); t = re.search(r'description = "((?:[^"\\]|\\.)*)"', b)
        if n and t and n[1] not in gem: gem[n[1]] = t[1]; types[n[1]] = set(re.findall(r'SkillType\.(\w+)\] = true', (re.search(r'skillTypes = \{([^}]*)\}', b) or ['', ''])[1]))
src = []; main = ''; own, other = set(), set()   # own: gems in the main skill's group
names = lambda s: [html.unescape(n) for n in re.findall(r'nameSpec="([^"]+)"', s)]
sk = re.findall(r'(<Skill [^>]*?(?<!/)>)(.*?)</Skill>', x, re.S)
for i, (h, b) in enumerate(sk, 1):
    if 'enabled="false"' in h: continue
    for n in names(b): src.append((n, gem.get(n, '')))
    if i != int(A.group): other.update(names(b))
    if i == int(A.group): own.update(names(b)); main = ' '.join(gem.get(n, '') for n in names(b)[:1]); mainname = (names(b) or ['Your main skill'])[0]
worn = {}
for s in re.findall(r'<Slot [^>]*/>', x):
    a = dict(re.findall(r'(\w+)="([^"]*)"', s))
    if a.get('itemId', '0') != '0': worn[a['itemId']] = a['name']
for i in re.findall(r'<Socket [^>]*itemId="([1-9]\d*)"', x): worn.setdefault(i, 'Jewel')   # jewels in the tree sit in sockets, not in slots
for m in re.finditer(r'<Item [^>]*id="(\d+)"[^>]*>(.*?)</Item>', x, re.S):
    if m[1] not in worn: continue
    L = [html.unescape(re.sub(r'\{[^}]*\}', '', l)).strip() for l in m[2].split('\n') if l.strip()]
    L = [l for l in L if not re.match(r'(Unique ID|Item Level|LevelReq|Rarity|Bonded)', l)]
    for l in L[1:]: src.append((L[0], l))
T = json.load(open(A.tree, encoding='utf-8'))['nodes']; sp = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x)
for n in (sp[1].split(',') if sp else []):
    for l in (T.get(n) or {}).get('stats') or []: src.append((T[n]['name'], l))
def find(pat, no=None):
    return [(n, l) for n, l in src if re.search(pat, l, re.I) and not (no and re.search(no, l, re.I))]

# ---- rules: option, value to use (None = as set), state, what makes it, what does not count, why
GIVE = r'\b(gain|gains|grant|grants|granting|giving|generate|gaining)\b[^.]*'
RULES = [
 ('useFrenzyCharges', True, 'sometimes', GIVE + 'frenzy charge', 'in the past|recently', 'It gives you Frenzy Charges'),
 ('usePowerCharges', True, 'sometimes', GIVE + 'power charge', 'in the past|recently', 'It gives you Power Charges'),
 ('useEnduranceCharges', True, 'sometimes', GIVE + 'endurance charge', 'in the past|recently', 'It gives you Endurance Charges'),
 ('multiplierRage', None, 'on', r'\brage on (melee )?hit|gaining rage|gain \d+ rage', None, 'Hitting keeps your Rage up'),
 ('bannerPlanted', True, 'sometimes', r'place an inspiring banner', None, 'You have to plant it, and stay near it'),
 ('parryActive', True, 'sometimes', r'applies parried|blocking the hit and retaliating', None, 'It only counts while the enemy is Parried, so it depends on your timing'),
 ('conditionEnemyArmourBroken', True, 'sometimes', r'\bbreaks? (\d+% (of )?)?(enem\w+ )?armour|to break armour', r'fully br', 'Fully Broken Armour lasts 15 seconds, but a boss takes several hits to break'),
 ('conditionEnemyIntimidated', True, 'sometimes', r'\bintimidate\b', 'against intimidated', 'It Intimidates enemies'),
 ('conditionEnemyBlinded', True, 'sometimes', r'chance to blind|\bblinds? (enem|target)|to blind enem', 'blinded', 'It Blinds enemies'),
 ('conditionEnemyMaimed', True, 'sometimes', r'\bmaims?\b', 'maimed', 'It Maims enemies'),
 ('conditionEnemyCrushed', True, 'sometimes', r'\bcrush(es)? (enem|target)|chance to crush', 'crushed', 'It Crushes enemies'),
 ('conditionEnemyDebilitated', True, 'sometimes', r'\bdebilitates?\b', 'debilitated', 'It Debilitates enemies'),
 ('conditionEnemyShocked', True, 'sometimes', r'chance to shock|\bshocks? (enem|target)|always shock', 'shocked', 'It Shocks enemies'),
 ('conditionEnemyCriticalWeakness', True, 'sometimes', r'(apply|applies|inflicts?) [^.]*critical weakness', None, 'It applies Critical Weakness'),
 ('conditionEnemyFireExposure', True, 'sometimes', r'(apply|applies|inflicts?|causing them to apply) [^.]*exposure', 'cold|lightning', 'It applies Exposure for a few seconds'),
 ('conditionEnemyColdExposure', True, 'sometimes', r'(apply|applies|inflicts?|causing them to apply) [^.]*exposure', 'fire|lightning', 'It applies Exposure for a few seconds'),
 ('conditionEnemyLightningExposure', True, 'sometimes', r'(apply|applies|inflicts?|causing them to apply) [^.]*exposure', 'fire|cold', 'It applies Exposure for a few seconds'),
 ('buffOnslaught', True, 'sometimes', GIVE + 'onslaught', 'while you have', 'It gives you Onslaught'),
 ('buffAdrenaline', True, 'sometimes', GIVE + r'adrenaline\b', 'while you have', 'It gives you Adrenaline'),
 ('buffUnholyMight', True, 'sometimes', GIVE + 'unholy might', 'while you have', 'It gives you Unholy Might'),
 ('buffChaoticMight', True, 'sometimes', GIVE + 'chaotic might', 'while you have', 'It gives you Chaotic Might'),
 ('multiplierTailwind', 10, 'sometimes', GIVE + 'tailwind', 'while you have', 'It gives you Tailwind'),
 ('conditionKilledRecently', True, 'mapping', r"if you've killed recently", None, 'It needs a kill in the last few seconds'),
 ('multiplierKilledRecently', 10, 'mapping', r'per enemy killed recently', None, 'It grows with each enemy killed'),
]
W = json.load(open(A.whatif, encoding='utf-8')) if A.whatif else None
moves = {t['var'] for t in W['toggles'] if not t.get('quest') and (abs(t['dps'] / W['base']['dps'] - 1) >= .002 or abs(t['ehp'] / W['base']['ehp'] - 1) >= .002)} if W else None
out = []
def add(var, val, state, why, by):
    was = var in cfg; lab = (opts.get(var) or {}).get('label', var).rstrip(':?')
    gone = any(p['var'] == var and p.get('assumed') for p in prev) and not was  # switched on by an earlier analysis, off again by the player
    r = {'var': var, 'value': cfg[var] if was and cfg[var] not in (False, None, '', 0) else val, 'label': lab, 'state': state, 'why': why, 'by': by}
    if any(p['var'] == var and p.get('assumed') for p in prev) and was: r['assumed'] = True
    if state == 'on' and not was and not gone and val is not None: r['assumed'] = True
    if gone: r['off_by_player'] = True
    if var in EXPOSED and state == 'sometimes' and stays: r['lasting'] = stays
    if moves is not None and var not in moves and state != 'auto': return
    out.append(r)
def spends(t, kind):
    """does this skill or support use up that kind of charge for more damage? Not one that only skips a cooldown with it"""
    return any(re.search(r'(consum|expend|spend)[^.]*\b%s\b[^.]*charge' % kind, l, re.I) and not re.search(r'cooldown can be bypassed|supports? (any )?skills? that|prevents? it|(gain|grants?)( you)? an? (frenzy|power|endurance) charge', l, re.I) for l in (t or '').split('.'))
def steady(lines):
    """do these lines make charges often enough to count on in a boss fight? Not a Heavy Stun, which a boss takes now and then, nor a chance under LUCK in all: our own figure, as how often you hit is not known yet"""
    L = [s for l in lines for s in re.split(r'(?<=\.)\s', l) if re.search('charge', s, re.I) and not re.search('heavy stun', s, re.I)]; odds = [re.search(r'(\d+)% chance', l, re.I) for l in L]
    return any(not m for m in odds) or sum(int(m[1]) for m in odds if m) >= LUCK
LUCK = 20
EXPOSED = ('conditionEnemyFireExposure', 'conditionEnemyColdExposure', 'conditionEnemyLightningExposure')
stays = next((n for n, _ in find('exposure you inflict does not expire')), '')   # Aspect of the Sisters
for var, val, state, pat, no, why in RULES:
    hit = find(pat, no)
    if not hit: continue
    boss = [h for h in hit if not re.search(r'\bon kill|\bkill', h[1], re.I)]
    st = state if boss or state == 'mapping' else 'mapping'
    if st == 'mapping' and state != 'mapping': why += ', but only when you kill something'
    by = list(dict.fromkeys(n for n, _ in (boss or hit)))[:3]
    kind_ = re.match(r'use(Frenzy|Power|Endurance)Charges$', var)
    if kind_:   # a skill that spends charges is played with them: for any such skill, not only Eviscerate (27 Dec 2026: Falling Thunder read 180 thousand in place of 5 million)
        eats = [n for n, t in [(mainname, main)] + [(n, gem.get(n) or '') for n in sorted(own - {mainname})] if spends(t, kind_[1])]
        if var == 'useFrenzyCharges' and re.search('consumes your frenzy charges to teleport', main, re.I): st, why = 'on', mainname + ' spends Frenzy Charges, so it only strikes when you have them'
        elif eats and st == 'sometimes' and not steady([l for _, l in boss]): why = '%s spends %s Charges, but yours hang on %s, so how often you have them in a boss fight is not certain' % (eats[0], kind_[1], 'a Heavy Stun' if any(re.search('heavy stun', l, re.I) for _, l in boss) else 'a small chance')
        elif eats and st == 'sometimes': st, why = 'on', '%s spends %s Charges, and your build makes them in a boss fight' % (eats[0], kind_[1])
        elif eats and st == 'mapping': why = '%s spends %s Charges, but yours only come from kills' % (eats[0], kind_[1])
    if var in EXPOSED and st == 'sometimes' and stays:   # ahead.py counts it once it has measured that the hits keep a boss Shocked
        why = 'It applies Exposure, and %s keeps it from running out while the boss has an Elemental Ailment. How long your hits keep one on a boss is not certain' % stays
    if var == 'multiplierRage' and st == 'on':
        # hits by the main skill fill it, so it is counted at its maximum (ahead.py asks Path of Building for the exact one). A warcry, or Rage from a support on some other skill, does not keep it up by itself.
        # Path of Building counts 0 unless a number is set, and that used to be left to the player (26 Dec 2026)
        sure = [n for n, l in hit if re.search(r'\brage on (melee )?hit', l, re.I) and not re.search(r'\bkill|when hit by', l, re.I) and not (n in other and n not in own)]
        kind = types.get(mainname) or set()   # melee hits fill it for a melee skill only, and hits for an attack: a bow with such gloves was counted at full Rage (1 Jan 2027). A skill Path of Building has no kind for stays as it was
        if kind: sure = [n for n, l in hit if n in sure and ('Melee' in kind if re.search(r'melee', l, re.I) else 'Attack' in kind)]
        if sure: val = 30 + sum(int(m[1]) for _, l in src for m in [re.search(r'^\+(\d+) to Maximum Rage$', l, re.I)] if m); by = list(dict.fromkeys(sure))[:3]
        else: st, val, why = 'sometimes', 30, 'You gain Rage, but not from the hits of your main skill'
    add(var, val, st, why, by)
if 'scavengedPlatingStacks' in opts and any(n == 'Scavenged Plating' for n, _ in src) and any(o['var'] == 'conditionEnemyArmourBroken' for o in out):
    add('scavengedPlatingStacks', 10, 'sometimes', 'Fully Breaking a boss\u2019s Armour gives all 10 stacks for 8 seconds', ['Scavenged Plating'])
if re.search(r'\bstrikes?\b|\bslams?\b|melee', main, re.I) and (moves is None or 'enemyDistance' in moves):
    why = mainname + (' teleports you onto the enemy' if 'teleport' in main.lower() else ' is melee') + ', so you hit from about 1 metre'
    add('enemyDistance', 10, 'on', why, [mainname] + [n for n, l in src if 'how close they are' in l][:1])
few = find('fewer enemies to be surrounded'); sur = find('surrounded', 'fewer enemies')
if few: add('conditionSurrounded', True, 'auto', 'PoB already counts you as Surrounded because of this item, so the setting changes nothing', [few[0][0]])
elif sur: add('conditionSurrounded', True, 'mapping', 'It needs several enemies around you', list(dict.fromkeys(n for n, _ in sur))[:3])
rank = {'on': 0, 'auto': 1, 'sometimes': 2, 'mapping': 3}
out.sort(key=lambda r: rank[r['state']])
json.dump(out, open(A.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
new = dict(cfg)
for r in out:
    if r['state'] == 'on' and r.get('assumed') and r['var'] not in new: new[r['var']] = r['value']
if A.config_out: json.dump(new, open(A.config_out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({'states': {s: [r['var'] for r in out if r['state'] == s] for s in rank}, 'added': [k for k in new if k not in cfg],
                  'unmatched': sorted((moves or set()) - {r['var'] for r in out})}, indent=0))
