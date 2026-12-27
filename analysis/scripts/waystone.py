#!/usr/bin/env python3
"""waystone.py: which Waystone modifiers are dangerous for this build, and a search to paste into the game that lights them up.
From figures the analysis already has. No Path of Building run.

assemble.py calls build() and writes the answer to detail.waystones. By hand:
  waystone.py --doc doc.json [--measured measured.json] [--build build.xml] [--out waystones.json]

A build with nothing to avoid gets an empty list and no search. Waystone modifiers only.

What counts as dangerous (our own choice: change it here, and the known answers in test_units.py with it). "Hits" are a
normal monster's base hit at area level 79, as in mapping.py; THIN is 12 of them:
  extra Fire, Cold, Lightning   that resistance is under its cap, or that type's biggest hit survived is under THIN
  extra Chaos                   Chaos Resistance is below zero, or the biggest Chaos hit survived is under THIN
  penetration, lower maximum    the weakest elemental hit survived is under THIN (going over the cap does not help against these)
  Elemental Weakness            a resistance is under its cap or less than SPARE over it, unless the weakest elemental hit is 3 x THIN or more
  more damage, crits, speed     the weakest hit survived that is not Chaos is under THIN
  less recovery                 ENERGY of the pool or more is Energy Shield, or the gear leeches or recoups
  fewer flask charges           Mana runs out without the flask (Path of Building's own answer)
Slower, never dangerous: these are listed and left out of the search until the player ticks them.
  curses do less                the build casts a curse
  crits do less                 CRIT% critical hit chance or more
  slower cooldowns              a skill of the rotation waits on a cooldown

The search: one short piece of each modifier's wording that no other Waystone line has (token()), joined with | inside
quotes. The game cuts a search off at LIMIT characters; the pieces are checked against every modifier in WAY, which must stay the
same list as WAY in dashboard/strats_maps.js (test_units.py compares them).

detail.waystones: {v, limit, avoid[{name, text, tok, why}], slow[{name, text, tok, why}], regex}
  regex is the search for avoid, missing when avoid is empty. The page builds the search again from tok when a row is ticked.
"""
import argparse, html, json, os, re
import mapping

LIMIT = 250     # the game's search box (guides checked 27 Dec 2026; it was 50 in early access)
THIN, SPARE, ENERGY, CRIT = 12, 15, .4, 40
# name, what it does: the game's own wording at the top tier (dashboard/strats_maps.js, WAY)
WAY = [
 ("Infernal", "Monsters deal (20–24)% of Damage as Extra Fire"), ("Frostbitten", "Monsters deal (20–24)% of Damage as Extra Cold"),
 ("Thunderous", "Monsters deal (20–24)% of Damage as Extra Lightning"), ("Painful", "(20–24)% increased Monster Damage"),
 ("Fleeting", "Monsters have (10–15)% increased Attack, Cast and Movement Speed"),
 ("Destructive", "Monsters have (260–300)% increased Critical Hit Chance; Monsters have +(26–30)% Critical Damage Bonus"),
 ("Tough", "(26–30)% more Monster Life"), ("of the Prism", "+(35–40)% Monster Elemental Resistances"), ("of Enduring", "Monsters are Armoured"),
 ("of Evasion", "Monsters are Evasive"), ("of Buffering", "Monsters gain (12–25)% of maximum Life as Extra maximum Energy Shield"),
 ("Venomous", "Monsters have (34–40)% chance to Poison on Hit"), ("Puncturing", "Monsters have (20–25)% chance to inflict Bleeding on Hit"),
 ("of the Unwavering", "Monsters have (70–79)% increased Stun Threshold; Monsters have (70–79)% increased Ailment Threshold"),
 ("Shattering", "Monsters Break Armour equal to (30–45)% of Physical Damage dealt"), ("Precise", "Monsters have (40–50)% increased Accuracy Rating"),
 ("Profane", "Monsters deal (20–24)% of Damage as Extra Chaos"), ("Impacting", "Monsters have (100–110)% increased Stun Buildup"),
 ("of Overpowering", "Monster have (120–130)% increased Elemental Ailment Application"), ("of Enfeebling", "Players are periodically Cursed with Enfeeble"),
 ("of Slowing", "Players are periodically Cursed with Temporal Chains"), ("of Erosion", "Players are periodically Cursed with Elemental Weakness"),
 ("of Flames", "Area has patches of Ignited Ground"), ("of Sleet", "Area has patches of Chilled Ground"), ("of Shocking", "Area has patches of Shocked Ground"),
 ("Penetrating", "Monster Damage Penetrates (14–16)% Elemental Resistances"), ("of Exposure", "-(10–8)% maximum Player Resistances"),
 ("of Drought", "Players gain (35–30)% reduced Flask Charges"), ("of Smothering", "Players have (40–36)% less Recovery Rate of Life and Energy Shield"),
 ("of Fatigue", "Players have (30–25)% less Cooldown Recovery Rate"), ("of Obstruction", "Monsters take (26–30)% reduced Extra Damage from Critical Hits"),
 ("of Hexwarding", "(50–40)% less effect of Curses on Monsters"),
]
# what else a Waystone can say: a piece of a modifier must not be found in these either
OTHER = ('waystone tier area level revives available item rarity monster pack size increased magic monsters increased rare monsters monster effectiveness '
         'waystone drop chance increased quantity of waystones found in map corrupted unidentified mirrored can be used in a map device allowing you to enter a map '
         'players in area are delirious area contains additional number of monster packs increased gold found in this area increased experience gain '
         'increased rarity of items found in this area place in a map device to open a portal to a map')
CURSES = {'Temporal Chains', 'Enfeeble', 'Despair', 'Flammability', 'Hypothermia', 'Conductivity', 'Elemental Weakness', 'Vulnerability'}
MIN = 5   # a shorter word could turn up in a rare Waystone's name

def parts(text):
    """the wording between the numbers, in small letters: a search piece cannot run across a number or onto the next line"""
    return [p.strip() for p in re.split(r'[^a-z ,]+', re.sub(r'\([^)]*\)', '#', text.lower())) if p.strip()]

def token(name):
    """the shortest run of whole words in this modifier's wording that no other modifier and no other Waystone line has.
    Whole words, because a piece cut out of the middle of two words can turn up in wording this list does not know"""
    mine = next(t for n, t in WAY if n == name); rest = ' # '.join(' # '.join(parts(t)) for n, t in WAY if n != name) + ' # ' + OTHER
    best = None
    for p in parts(mine):
        w = p.replace(',', ' ,').split()
        for i in range(len(w)):
            for j in range(i + 1, len(w) + 1):
                if ',' in w[i:j]: break
                s = ' '.join(w[i:j])
                if len(s) >= MIN and s not in rest and (best is None or len(s) < len(best)): best = s
    if not best: raise ValueError('no search piece for ' + name)
    return best

def search(toks):
    """the search to paste, or None when there is nothing to look for or it would not fit"""
    s = '"' + '|'.join(toks) + '"'
    return s if toks and len(s) <= LIMIT else None

def num(v): return '{:,}'.format(round(v))

def plain(text):
    """the wording with its range written out, smaller number first: (40–36)% is 36 to 40%, -(10–8)% is -8 to -10%"""
    def rng(m):
        lo, hi = sorted((int(m.group(2)), int(m.group(3)))); sign = m.group(1)
        return '%s%d to %s%d' % (sign, lo, sign if sign == '-' else '', hi)
    return re.sub(r'([-+]?)\((\d+)–(\d+)\)', rng, text).replace('; ', '. ')

def build(detail, base=None, xml=None, monster=None):
    detail, base = detail or {}, base or {}; _, hit = monster or mapping.table()
    K = detail.get('kpis') or {}; mh = {str(d.get('type', '')).lower(): d['max_hit'] for d in detail.get('defence') or [] if isinstance(d.get('max_hit'), (int, float)) and d['max_hit'] > 0}
    res = {}
    for c in detail.get('checks') or []:
        m = re.match(r'(Fire|Cold|Lightning|Chaos) resistance$', str(c.get('check', '')))
        if m and isinstance(c.get('value'), (int, float)): res[m.group(1).lower()] = (c['value'], c.get('over_cap') or 0)
    thin = lambda t: t in mh and mh[t] < THIN * hit
    low = lambda types: min(((mh[t], t) for t in types if t in mh), default=None)
    A, S = [], []
    def add(L, name, why): L.append({'name': name, 'text': plain(next(t for n, t in WAY if n == name)), 'tok': token(name), 'why': why})
    for el, name in (('fire', 'Infernal'), ('cold', 'Frostbitten'), ('lightning', 'Thunderous')):
        E = el.capitalize()
        if el in res and res[el][0] < 75: add(A, name, '%s Resistance is %d%%, under its 75%% cap.' % (E, res[el][0]))
        elif thin(el): add(A, name, 'The biggest %s hit you survive is %s.' % (E, num(mh[el])))
    if 'chaos' in res and res['chaos'][0] < 0: add(A, 'Profane', 'Chaos Resistance is %d%%.' % res['chaos'][0])
    elif thin('chaos'): add(A, 'Profane', 'The biggest Chaos hit you survive is %s.' % num(mh['chaos']))
    e = low(('fire', 'cold', 'lightning'))
    if e and e[0] < THIN * hit:
        w = 'The biggest %s hit you survive is %s, and going over the cap does not help against this.' % (e[1].capitalize(), num(e[0]))
        add(A, 'Penetrating', w); add(A, 'of Exposure', w)
    short = sorted((v[0] - 75 + v[1] if v[0] >= 75 else v[0] - 75, k) for k, v in res.items() if k != 'chaos')
    if short and short[0][0] < SPARE and not (e and e[0] >= 3 * THIN * hit):
        s, k = short[0]
        add(A, 'of Erosion', '%s Resistance is %s, and the curse lowers all three.' % (k.capitalize(), 'under its cap' if s < 0 else 'at its cap with nothing spare' if s == 0 else 'only %d%% over its cap' % s))
    a = low(('physical', 'fire', 'cold', 'lightning'))
    if a and a[0] < THIN * hit:
        w = 'The biggest %s hit you survive is %s.' % (a[1].capitalize(), num(a[0]))
        add(A, 'Painful', w); add(A, 'Destructive', w + ' A critical hit is bigger still.'); add(A, 'Fleeting', w + ' Faster monsters land more of them.')
    life, es = K.get('life') or 0, K.get('es') or 0
    lines = [html.unescape(l) for b in re.findall(r'<Item [^>]*>(.*?)</Item>', xml or '', re.S) for l in b.split('\n')]
    rec = next((w for w, rx in (('leech', r'\bLeech'), ('recoup', r'\bRecoup')) if any(re.search(rx, l) and re.search(r'Life|Energy Shield', l) for l in lines)), None)
    if life + es > 0 and es / (life + es) >= ENERGY: add(A, 'of Smothering', '%d%% of your pool is Energy Shield, which would come back slower.' % round(es / (life + es) * 100))
    elif rec: add(A, 'of Smothering', 'Your gear gets Life back by %s, which would give less.' % rec)
    m = base.get('mana')
    if m and len(m) > 2 and m[2] is False: add(A, 'of Drought', 'Your Mana runs out without the flask.')
    gems = {html.unescape(n) for h, b in re.findall(r'(<Skill [^>]*?(?<!/)>)(.*?)</Skill>', xml or '', re.S) if 'enabled="false"' not in h
            for g in re.findall(r'<Gem [^>]*>', b) if 'enabled="false"' not in g for n in re.findall(r'nameSpec="([^"]*)"', g)}
    cur = sorted(gems & CURSES)
    if cur: add(S, 'of Hexwarding', 'You curse with %s.' % ' and '.join(cur))
    if (K.get('crit_chance') or 0) >= CRIT: add(S, 'of Obstruction', 'You crit %d%% of the time.' % round(K['crit_chance']))
    cd = [o.get('skill') for o in (detail.get('rotation') or {}).get('order') or [] if o.get('every_s') and o.get('skill')]
    if cd: add(S, 'of Fatigue', '%s wait%s on a cooldown.' % (' and '.join(cd[:2]) + (' and more' if len(cd) > 2 else ''), 's' if len(cd) == 1 else ''))
    out = {'v': 1, 'limit': LIMIT, 'avoid': A, 'slow': S}
    r = search([x['tok'] for x in A])
    if r: out['regex'] = r
    return out

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    for k in ('doc', 'measured', 'build', 'out'): ap.add_argument('--' + k, required=k == 'doc')
    a = ap.parse_args(); rd = lambda p, d: json.load(open(p, encoding='utf-8')) if p and os.path.exists(p) else d
    D = rd(a.doc, {}); det = (D.get('analysis') or {}).get('detail') or D.get('detail') or D
    o = build(det, rd(a.measured, {}).get('base'), open(a.build, encoding='utf-8', errors='replace').read() if a.build else None)
    if a.out: json.dump(o, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(o, ensure_ascii=False, indent=1))
