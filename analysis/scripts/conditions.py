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
A setting the player set is never changed. One an earlier analysis switched on and the player switched off again stays off. One an earlier analysis
switched on and the build does not hold is taken out of the config again (`removed`).
A Rage row with `spent_by` is only settled by ragekept.py, which asks Path of Building how much is made against how much is spent (ahead.py).
--pick is for main_skill.py: charges that hang on luck still count, so that the skill is chosen for what it does when it is used.
Run it twice: before measuring (--config-out gives the config to analyse) and after whatif.py (--whatif drops what moves nothing).
"""
import argparse, glob, html, json, os, re
ap = argparse.ArgumentParser()
for a in ('build', 'tree', 'group', 'configopts', 'config-json', 'whatif', 'prev', 'pob', 'config-out', 'out'):
    ap.add_argument('--' + a, required=a in ('build', 'tree', 'group', 'configopts', 'config-json', 'out'))
ap.add_argument('--pick', action='store_true')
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
ARMS = set()   # the names of what is held
for m in re.finditer(r'<Item [^>]*id="(\d+)"[^>]*>(.*?)</Item>', x, re.S):
    if m[1] not in worn: continue
    L = [html.unescape(re.sub(r'\{[^}]*\}', '', l)).strip() for l in m[2].split('\n') if l.strip()]
    L = [l for l in L if not re.match(r'(Unique ID|Item Level|LevelReq|Rarity|Bonded)', l)]
    if 'Weapon' in worn[m[1]]: ARMS.add(L[0])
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
 ('conditionInStealth', True, 'sometimes', r'\b(enters?|entering|grants? you) stealth\b|(behind \w+|you|disappear|vanish)[^.]* in stealth\b|as (being used|attacking) from stealth', r'(when|while|if|after) (you )?(enter|in|are in|entering) stealth', 'Only the attacks you make from Stealth are Ambushes, so not every hit on a boss is one'),
 ('conditionKilledRecently', True, 'mapping', r"if you've killed recently", None, 'It needs a kill in the last few seconds'),
 ('multiplierKilledRecently', 10, 'mapping', r'per enemy killed recently', None, 'It grows with each enemy killed'),
]
W = json.load(open(A.whatif, encoding='utf-8')) if A.whatif else None
moves = {t['var'] for t in W['toggles'] if not t.get('quest') and (abs(t['dps'] / W['base']['dps'] - 1) >= .002 or abs(t['ehp'] / W['base']['ehp'] - 1) >= .002)} if W else None
out = []; OUT_ = set()   # OUT_: what an earlier analysis switched on and this one does not
def add(var, val, state, why, by):
    was = var in cfg; lab = (opts.get(var) or {}).get('label', var).rstrip(':?')
    gone = any(p['var'] == var and p.get('assumed') for p in prev) and not was  # switched on by an earlier analysis, off again by the player
    r = {'var': var, 'value': cfg[var] if was and cfg[var] not in (False, None, '', 0) else val, 'label': lab, 'state': state, 'why': why, 'by': by}
    if any(p['var'] == var and p.get('assumed') for p in prev) and was:
        if state in ('on', 'auto'): r['assumed'] = True
        else: OUT_.add(var); r['value'] = val if val is not None else r['value']   # it came back as if the player had set it, so a correction never reached a character analysed before (2 Jan 2027). Shock, Exposure and a Banner are measured again by ahead.py
    if state == 'on' and not was and not gone and val is not None: r['assumed'] = True
    if gone: r['off_by_player'] = True
    if var in EXPOSED and state == 'sometimes' and stays: r['lasting'] = stays
    if moves is not None and var not in moves and state != 'auto': return
    out.append(r)
def spends(t, kind):
    """does this skill or support use up that kind of charge for more damage? Not one that only skips a cooldown with it"""
    return any(re.search(r'(consum|expend|spend)[^.]*\b%s\b[^.]*charge' % kind, l, re.I) and not re.search(r'cooldown can be bypassed|supports? (any )?skills? that|prevents? it|(gain|grants?)( you)? an? (frenzy|power|endurance) charge', l, re.I) for l in (t or '').split('.'))
KIND = r'(?:an? |\d+ )?%s charge'
def makes(line, k):
    """the sentences of a line that make this kind of charge. Not one that adds to a charge you gain, gives it to allies, counts or uses up the ones you have, or forbids them (2 Jan 2027: all of those counted as a source)"""
    K = KIND % k
    return [t for t in re.split(r'(?<=\.)\s', line or '') if re.search(GIVE + k + ' charge', t, re.I) and not re.search(r'additional %s charge|(would|cannot) (gain|generate) %s|(maximum|maximum number of|instead of|per|for each|consumed?|expend|expending|lose) %s|%s charge was|charges instead of|charges? to [^.]*\ballies|in the past|recently' % (k, K, K, k), t, re.I)]
def charges(k):
    """[(source, sentence)] of what makes this kind of charge. Resonance turns each kind into another, and a rune or a unique can give yours away"""
    if any(re.search(r'cannot gain %s charges|if you would gain an? %s charge, allies' % (k, k), l, re.I) for _, l in src): return []
    of = next((m[1].lower() for _, l in src for m in [re.search(r'gain %s charges instead of (\w+) charges' % k, l, re.I)] if m), None)
    if not of and any(re.search(r'instead of %s charges' % k, l, re.I) for _, l in src): return []
    return [(n, t) for n, l in src for t in makes(l, of or k)]
# what a boss may not allow, or allows now and then: a Stun, a Freeze and the like get harder each time, there may be no corpse, and a Block, a hit on you or Low Life is not yours to time
SHAKY = (('a Heavy Stun', r'heavy stun|primed for'), ('a Stun', r'\bstun'), ('a Freeze, Electrocute or Pin, which get harder each time', r'\bfreeze|\belectrocute|\bpin\b'), ('a corpse', r'\bcorpse'), ('a Block', r'\bblock'), ('an enemy hitting you', r'when hit\b|take a critical|destroyed by an enemy'),
         ('Low Life', r'low life'), ('a flask or charm', r'\bon use$'), ('Sprinting', r'\bsprinting'))
def shaky(t): return next((w for w, p in SHAKY if re.search(p, t, re.I)), '')
def steady(lines):
    """do these sentences make charges reliably in a boss fight? Not what a boss may not allow (SHAKY), nor a chance: Path of Building counts every use of the skill with all its charges,
    and one that uses them up needs a sure one for each use, while 25% on hit gives one every fourth. Only chances that add up to SURE count as a source"""
    L = [t for t in lines if not shaky(t)]
    return any(not re.search(r'\bchance\b', t, re.I) for t in L) or sum(int(m[1]) for t in L for m in [re.search(r'(\d+)% chance', t, re.I)] if m) >= SURE
SURE = 100
def hang(lines):
    L = [w for w in (shaky(t) for t in lines) if w]; n = sum(int(m[1]) for t in lines if not shaky(t) for m in [re.search(r'(\d+)% chance', t, re.I)] if m)
    return L[0] if L else 'a chance of %d%%' % n if n else 'a chance'
spent = []
EXPOSED = ('conditionEnemyFireExposure', 'conditionEnemyColdExposure', 'conditionEnemyLightningExposure')
stays = next((n for n, _ in find('exposure you inflict does not expire')), '')   # Aspect of the Sisters
for var, val, state, pat, no, why in RULES:
    kind_ = re.match(r'use(Frenzy|Power|Endurance)Charges$', var)
    hit = charges(kind_[1].lower()) if kind_ else find(pat, no)
    if not hit: continue
    boss = [h for h in hit if not re.search(r'\bkill|\bcull|dismember|shades die' if kind_ else r'\bkill', h[1], re.I)]
    st = state if boss or state == 'mapping' else 'mapping'
    if st == 'mapping' and state != 'mapping': why += ', but only when you kill something'
    by = list(dict.fromkeys(n for n, _ in (boss or hit)))[:3]
    if kind_:   # a skill that spends charges is played with them: for any such skill, not only Eviscerate (27 Dec 2026: Falling Thunder read 180 thousand in place of 5 million)
        eats = [n for n, t in [(mainname, main)] + [(n, gem.get(n) or '') for n in sorted(own - {mainname})] if spends(t, kind_[1])]
        if var == 'useFrenzyCharges' and re.search('consumes your frenzy charges to teleport', main, re.I): st, why = 'on', mainname + ' spends Frenzy Charges, so it only strikes when you have them'
        elif eats and st == 'sometimes' and not A.pick and not steady([l for _, l in boss]): why = '%s spends %s Charges, but yours hang on %s, so a boss fight does not give you one for every use' % (eats[0], kind_[1], hang([l for _, l in boss]))
        elif eats and st == 'sometimes': st, why = 'on', '%s spends %s Charges, and your build makes them in a boss fight' % (eats[0], kind_[1])
        elif eats and st == 'mapping': why = '%s spends %s Charges, but yours only come from kills' % (eats[0], kind_[1])
    if var in EXPOSED and st == 'sometimes' and stays:   # ahead.py counts it once it has measured that the hits keep a boss Shocked
        why = 'It applies Exposure, and %s keeps it from running out while the boss has an Elemental Ailment. How long your hits keep one on a boss is not certain' % stays
    if var == 'multiplierRage' and st == 'on':
        # hits by the main skill fill it, so it is counted at its maximum (ahead.py asks Path of Building for the exact one). A warcry, or Rage from a support on some other skill, does not keep it up by itself.
        # Path of Building counts 0 unless a number is set, and that used to be left to the player (26 Dec 2026)
        axe = any(re.search(r'\baxes?\b', l, re.I) for i, l in src if i in ARMS)
        sure = [(n, l) for n, l in hit if re.search(r'\brage on (melee )?(axe )?hit', l, re.I) and not re.search(r'\bkill|when hit by|would gain rage', l, re.I) and not (n in other and n not in own) and (axe or not re.search('axe hit', l, re.I))]
        kind = types.get(mainname) or set()   # melee hits fill it for a melee skill only, and hits for an attack: a bow with such gloves was counted at full Rage (1 Jan 2027). A skill Path of Building has no kind for stays as it was
        if kind: sure = [(n, l) for n, l in sure if ('Melee' in kind if re.search(r'melee', l, re.I) else 'Attack' in kind)]
        sure = [n for n, _ in sure]
        gone_ = next((n for n, l in src if re.search(r'lose all rage|consume all your current rage|spends all rage|remove all rage', l, re.I) and (n in own or not re.search('^supports', l, re.I))), '')   # Hateforge, Blood Rage, Lunar Blessing, Prototype Seventeen
        uses = [n for n, l in src if (n in own and re.search(r'\b(spend|spends|consumes) rage\b', l, re.I)) or re.search(r'skills have \+\d+ to rage cost', l, re.I)]
        if sure and gone_: st, val, why = 'sometimes', 30, '%s uses up all your Rage, so it is not full for a whole boss fight' % gone_; by = list(dict.fromkeys(sure))[:3]
        elif sure and re.search('prolonged by spending rage', main, re.I): st, val, why = 'sometimes', 30, '%s spends Rage while you channel it, and you gain none meanwhile' % mainname; by = list(dict.fromkeys(sure))[:3]
        elif sure:
            val = 30 + sum(int(m[1]) for _, l in src for m in [re.search(r'^\+(\d+) to Maximum Rage$', l, re.I)] if m); by = list(dict.fromkeys(sure))[:3]; spent = list(dict.fromkeys(uses))[:3]
        else: st, val, why = 'sometimes', 30, 'You gain Rage, but not from the hits of your main skill'
    add(var, val, st, why, by)
    if var == 'multiplierRage' and st == 'on' and spent and out and out[-1]['var'] == var: out[-1]['spent_by'] = spent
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
if moves is None: OUT_ |= {p['var'] for p in prev if p.get('assumed') and p['var'] in cfg} - {r['var'] for r in out}   # and what nothing in the build makes any more
new = {k: v for k, v in cfg.items() if k not in OUT_}
for r in out:
    if r['state'] == 'on' and r.get('assumed') and r['var'] not in new: new[r['var']] = r['value']
if A.config_out: json.dump(new, open(A.config_out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({'states': {s: [r['var'] for r in out if r['state'] == s] for s in rank}, 'added': [k for k in new if k not in cfg], 'removed': sorted(OUT_ & set(cfg)),
                  'unmatched': sorted((moves or set()) - {r['var'] for r in out})}, indent=0))
