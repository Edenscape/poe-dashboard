#!/usr/bin/env python3
"""test_swords.py: made-up rare swords, amulets and belts through the real crafting page, each held to the owner's rule on bones (nicheLast in src/craft_app.js). About four minutes.

  python3 -X utf8 local/tools/known/test_swords.py [--show] [--only WORD] [--repo FOLDER]

A sword to sell: the first step is never an Ancient bone, Omen of Abyssal Echoes or a lich omen, nor an orb of divines that the bone matches for a few Exalted; neither is the best single reroll; the
dearer ones stay in the list. The same on amulets and belts (3 Jan 2027), but for the amulet that can still get +1 to Level of all Skills: there the omen leads, without Abyssal Echoes. A sword to use: the lich omen leads as before. In the box a goal is never less likely than the step that reaches it. And two lines of armour have two names.
Of the first 30, 27 were wrong before the review of 1 Jan 2027 and 5 after it; the last two came out of the fresh check of 2 Jan 2027. Prices are the copy in prices.json. Needs what test_advice.py needs. Works on a copy."""
import argparse, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--only', default=''); A.add_argument('--repo', default=os.path.join(HERE, '..', '..', '..')); A = A.parse_args()
SWORDS = [   # base, item level, lines
    ('Tyrant Blade', 84, ['Adds 90 to 140 Fire Damage', '174% increased Physical Damage', '60% increased Critical Hit Chance', '+20 to Strength', '+4 to Level of all Melee Skills']),
    ('Messer', 84, ['Adds 65 to 105 Fire Damage', 'Adds 30 to 50 Physical Damage', 'Adds 5 to 180 Lightning Damage']),
    ('Molten Shortsword', 84, ['90% increased Physical Damage', 'Adds 18 to 30 Physical Damage', '60% increased Critical Hit Chance', '+24% to Critical Damage Bonus']),
    ('Khanda', 79, ['Adds 30 to 50 Physical Damage', 'Adds 24 to 40 Physical Damage', '24% increased Attack Speed', '40% increased Critical Hit Chance', '15% increased Light Radius', '+50 to Accuracy Rating']),
    ('Machete', 68, ['140% increased Physical Damage', 'Adds 30 to 50 Physical Damage', '+4 to Level of all Melee Skills']),
    ('Machete', 79, ['140% increased Physical Damage']),
    ('Molten Shortsword', 82, ['Adds 65 to 105 Fire Damage', '160% increased Physical Damage', '15% increased Light Radius', '+50 to Accuracy Rating']),
    ('Ornate Longsword', 82, ['Adds 45 to 72 Physical Damage', '+18% to Critical Damage Bonus', '+4 to Level of all Melee Skills']),
    ('Messer', 82, ['Adds 5 to 180 Lightning Damage', '160% increased Physical Damage']),
    ('Molten Shortsword', 82, ['140% increased Physical Damage', 'Adds 5 to 180 Lightning Damage']),
    ('Messer', 81, ['Adds 65 to 105 Fire Damage', 'Adds 30 to 50 Physical Damage', '+4 to Level of all Melee Skills']),
    ('Molten Shortsword', 82, ['Adds 90 to 140 Fire Damage', 'Adds 58 to 90 Cold Damage']),
    ('Khanda', 79, ['Adds 24 to 40 Physical Damage', 'Adds 24 to 40 Physical Damage', '+24% to Critical Damage Bonus']),
    ('Molten Shortsword', 68, ['Adds 5 to 180 Lightning Damage', '90% increased Elemental Damage with Attacks', '140% increased Physical Damage', '+4 to Level of all Melee Skills', 'Leeches 9% of Physical Damage as Life']),
    ('Messer', 82, ['Adds 30 to 50 Physical Damage', 'Adds 58 to 90 Cold Damage', '40% increased Critical Hit Chance', 'Gain 20 Life per enemy killed']),
    ('Imperial Sword', 75, ['174% increased Physical Damage', '90% increased Elemental Damage with Attacks', '+20 to Strength', '24% increased Attack Speed']),
    ('Ornate Longsword', 82, ['Adds 45 to 72 Physical Damage']),
    ('Messer', 75, ['90% increased Physical Damage', 'Adds 30 to 50 Physical Damage']),
    ('Machete', 81, ['174% increased Physical Damage', 'Adds 58 to 90 Cold Damage', '40% increased Critical Hit Chance']),
    ('Greatsword', 79, ['Adds 45 to 72 Physical Damage', 'Adds 24 to 40 Physical Damage', 'Gain 20 Life per enemy killed', '+3 to Level of all Melee Skills']),
    ('Molten Shortsword', 79, ['140% increased Physical Damage', '90% increased Elemental Damage with Attacks', '+24% to Critical Damage Bonus', '24% increased Attack Speed']),
    ('Greatsword', 79, ['78% increased Physical Damage', '+190 to Accuracy Rating', '174% increased Physical Damage', '27% increased Attack Speed', '60% increased Critical Hit Chance', '+20 to Strength']),
    ('Messer', 84, ['174% increased Physical Damage', 'Adds 30 to 50 Physical Damage', '78% increased Physical Damage', '+190 to Accuracy Rating', 'Gain 20 Life per enemy killed', '+24% to Critical Damage Bonus']),
    ('Greatsword', 82, ['174% increased Physical Damage', '78% increased Physical Damage', '+190 to Accuracy Rating', '+20 to Strength', '+24% to Critical Damage Bonus', '60% increased Critical Hit Chance']),
    ('Khanda', 82, ['78% increased Physical Damage', '+190 to Accuracy Rating', 'Adds 90 to 140 Fire Damage', '174% increased Physical Damage', '+4 to Level of all Melee Skills', '+24% to Critical Damage Bonus']),
    ('Messer', 79, ['Adds 90 to 140 Fire Damage', 'Adds 30 to 50 Physical Damage', 'Gain 20 Life per enemy killed', '+24% to Critical Damage Bonus']),
    ('Imperial Sword', 84, ['174% increased Physical Damage', 'Adds 90 to 140 Fire Damage', '+20 to Strength']),
    ('Molten Shortsword', 82, ['174% increased Physical Damage', '78% increased Physical Damage', '+190 to Accuracy Rating', 'Adds 90 to 140 Fire Damage', '+4 to Level of all Melee Skills', '+20 to Strength']),
    ('Imperial Sword', 82, ['78% increased Physical Damage', '+190 to Accuracy Rating', '174% increased Physical Damage', '27% increased Attack Speed']),
    ('Tyrant Blade', 79, ['Adds 90 to 140 Fire Damage', '+20 to Strength', '+4 to Level of all Melee Skills']),
    # one good mod or none on a low base: by the estimate the plain bone loses a little and the omen gains a little, and the omen led the list again (2 Jan 2027)
    ('Dread Longsword', 78, ['Adds 27 to 54 Physical Damage', '13% increased Critical Hit Chance', '+10 to Maximum Rage']),
    ('Saw Blade', 75, ['Adds 40 to 75 Physical Damage', '91% increased Elemental Damage with Attacks', 'Causes 62% increased Stun Buildup', '23% increased Magnitude of Damaging Ailments you inflict', '+16 to Maximum Rage'])]
LIFE, SPIRIT, ES, CRIT, MELEE, FIRE, COLD, LIGHT = '+145 to maximum Life', '+50 to Spirit', '+80 to maximum Energy Shield', '38% increased Critical Damage Bonus', '+3 to Level of all Melee Skills', '+41% to Fire Resistance', '+41% to Cold Resistance', '+41% to Lightning Resistance'
JEWELS = [   # class, base, item level, lines, and whether the lich omen is right there: only with a suffix free and no levels on it yet
    ('Amulets', 'Stellar Amulet', 82, [LIFE, MELEE], False),
    ('Amulets', 'Stellar Amulet', 82, [LIFE, FIRE, CRIT, COLD], False),
    ('Amulets', 'Stellar Amulet', 82, [SPIRIT, FIRE, CRIT, MELEE], False),
    ('Amulets', 'Stellar Amulet', 82, [SPIRIT, LIFE, ES, MELEE], False),
    ('Amulets', 'Gold Amulet', 82, [SPIRIT, LIFE, FIRE, '+3 to Level of all Spell Skills'], False),
    ('Amulets', 'Gold Amulet', 79, [SPIRIT, LIFE, ES, '+3 to Level of all Projectile Skills', FIRE], False),
    ('Amulets', 'Gold Amulet', 82, [SPIRIT, LIFE, FIRE, CRIT, COLD], False),
    ('Amulets', 'Gold Amulet', 82, [SPIRIT, FIRE, CRIT, COLD], False),
    ('Amulets', 'Gold Amulet', 82, [LIFE, SPIRIT, ES, FIRE, CRIT], True),
    ('Amulets', 'Gold Amulet', 82, [SPIRIT, FIRE], None),   # both sides free: only with the omen for the suffix beside it
    ('Belts', 'Heavy Belt', 82, ['+165 to maximum Life', FIRE, COLD], False),
    ('Belts', 'Heavy Belt', 82, ['+165 to maximum Life', FIRE], False),
    ('Belts', 'Heavy Belt', 82, [FIRE, COLD], False),
    ('Belts', 'Heavy Belt', 82, ['+165 to maximum Life', '+290 to Armour', '30% increased Charm Charges gained', FIRE], False),
    ('Belts', 'Heavy Belt', 75, ['+120 to maximum Life', '+35% to Fire Resistance', '+12 to Strength'], False),
    ('Belts', 'Heavy Belt', 82, ['+165 to maximum Life', '+27% to Chaos Resistance', COLD], False),
    ('Belts', 'Heavy Belt', 82, ['+165 to maximum Life', '+12 to Strength', '+20 to Stun Threshold'], False)]
BONE = re.compile(r'Ancient Collarbone|Omen of (Abyssal Echoes|the (Sovereign|Liege|Blackblooded))')
OTHERS = [   # class, base, item level, lines, and what is asked: weak, a lich omen does not lead; dear, no step of divines leads, as its extra odds are worth less than they cost; lich, the omen still leads, its mod is a good one
    ('Rings', 'Gold Ring', 75, ['Adds 3 to 67 Lightning damage to Attacks', 'Adds 27 to 42 Fire damage to Attacks', 'Adds 13 to 23 Physical Damage to Attacks', 'Gain 3 Mana per enemy killed'], 'weak'),
    ('Rings', 'Gold Ring', 82, ['Adds 27 to 42 Fire damage to Attacks', 'Adds 13 to 23 Physical Damage to Attacks', 'Adds 2 to 55 Lightning damage to Attacks'], 'weak'),
    ('Rings', 'Gold Ring', 75, ['18% increased Rarity of Items found', '20% increased Cast Speed', '13% increased Rarity of Items found'], 'weak'),
    ('Rings', 'Gold Ring', 82, ['Adds 3 to 67 Lightning damage to Attacks', '13% increased Rarity of Items found', '18% increased Rarity of Items found'], 'weak'),
    ('Quivers', 'Visceral Quiver', 75, ['Adds 15 to 23 Cold damage to Attacks', 'Bow Attacks have +34% Surpassing chance to fire an additional Projectile'], 'weak'),
    ('Quivers', 'Visceral Quiver', 79, ['Adds 16 to 28 Physical Damage to Attacks', 'Bow Attacks have +34% Surpassing chance to fire an additional Projectile', 'Adds 17 to 30 Fire damage to Attacks', '+11 to Dexterity', '+13% Surpassing chance to Pierce a target'], 'weak'),
    ('Quivers', 'Visceral Quiver', 79, ['Adds 15 to 23 Cold damage to Attacks', 'Adds 13 to 23 Physical Damage to Attacks', '14% increased Projectile Speed'], 'weak'),
    ('Quivers', 'Visceral Quiver', 79, ['32% increased Critical Hit Chance for Attacks', 'Adds 18 to 29 Cold damage to Attacks'], 'weak'),
    ('Wands', 'Withered Wand', 79, ['23% more Spell Damage', '+40 to maximum Mana', '+4 to Level of all Cold Spell Skills', 'Gain 23% of Damage as Extra Fire Damage', '42% chance when you gain a Power Charge to gain an additional Power Charge', '+7 to Intelligence'], 'weak'),
    ('Staves', 'Chiming Staff', 82, ['+4 to Level of all Lightning Spell Skills', '101% increased Critical Hit Chance for Spells', '46% increased Cast Speed', '95% more Spell Damage'], 'lich'),
    ('Staves', 'Chiming Staff', 75, ['Gain 52% of Damage as Extra Cold Damage', '+4 to Level of all Cold Spell Skills', 'Gain 46% of Damage as Extra Fire Damage', '49% increased Critical Spell Damage Bonus'], 'lich'),
    ('Bows', 'Fanatic Bow', 82, ['Adds 6 to 180 Lightning Damage', '+4 to Level of all Projectile Skills', '163% increased Physical Damage'], 'lich'),
    ('Bows', 'Fanatic Bow', 82, ['+24% to Critical Damage Bonus', 'Adds 8 to 221 Lightning Damage', 'Adds 34 to 57 Physical Damage', 'Adds 76 to 118 Fire Damage'], 'lich'),
    ('Bows', 'Fanatic Bow', 82, ['Bow Attacks have +190% Surpassing chance to fire an additional Projectile', '+4 to Level of all Projectile Skills', '15% increased Attack Speed', 'Adds 8 to 221 Lightning Damage'], 'dear'),
    ('Crossbows', 'Siege Crossbow', 82, ['62% increased Critical Hit Chance', 'Loads 2 additional bolts', 'Adds 135 to 204 Fire Damage'], 'weak'),
    ('Crossbows', 'Siege Crossbow', 79, ['111% increased Elemental Damage with Attacks', 'Loads an additional bolt', '12% increased Cooldown Recovery Rate for Grenade Skills'], 'weak'),
    ('Crossbows', 'Siege Crossbow', 82, ['Loads 2 additional bolts', '111% increased Elemental Damage with Attacks', 'Grenade Skills Fire an additional Projectile'], 'weak'),
    ('Crossbows', 'Siege Crossbow', 79, ['Adds 8 to 189 Lightning Damage', '111% increased Elemental Damage with Attacks', '15% increased Attack Speed', 'Adds 66 to 100 Cold Damage', 'Grenade Skills Fire an additional Projectile'], 'weak'),
    ('Gloves', 'Massive Mitts', 82, ['87% increased Armour', 'Adds 27 to 42 Fire damage to Attacks', '12% increased Attack Speed', '+38% to Cold Resistance', 'Gain 3 Mana per enemy killed'], 'dear'),
    ('Gloves', 'Massive Mitts', 75, ['+38% to Fire Resistance', '87% increased Armour', 'Adds 13 to 23 Physical Damage to Attacks', 'Adds 3 to 67 Lightning damage to Attacks', '+7 to Dexterity'], 'dear'),
    ('Gloves', 'Massive Mitts', 82, ['27% increased Critical Hit Chance', '41% increased Armour', '+46 to maximum Life', '+22% to Chaos Resistance', 'Adds 13 to 23 Physical Damage to Attacks'], 'dear'),
    ('Body Armours', 'Feathered Raiment', 82, ['+59 to Spirit', '41% increased Energy Shield', '+46 to maximum Life', '+43% to Lightning Resistance', '+43% to Fire Resistance'], 'dear'),
    ('Talismans', 'Maji Talisman', 79, ['62% increased Critical Hit Chance', '27% increased Attack Speed', '+3 to Level of all Melee Skills', 'Adds 90 to 135 Cold Damage'], 'weak'),
    ('Talismans', 'Maji Talisman', 82, ['Adds 109 to 166 Fire Damage', '175% increased Physical Damage', '+4 to Level of all Melee Skills', 'Adds 44 to 75 Physical Damage', '+7 to Intelligence'], 'weak'),
    ('Talismans', 'Maji Talisman', 75, ['Adds 66 to 100 Cold Damage', '62% increased Critical Hit Chance', '26% increased bonuses gained from Shapeshifting forms'], 'weak'),
    ('Talismans', 'Maji Talisman', 82, ['77% increased Physical Damage', '+190 to Accuracy Rating', '+21% to Critical Damage Bonus', 'Adds 109 to 166 Fire Damage', 'Gain 5 Life per enemy killed'], 'weak')]
TWO = {'Greatsword', 'Khanda', 'Tyrant Blade', 'Ornate Longsword', 'Dread Longsword', 'Saw Blade'}
DEAR = re.compile(r'Ancient Jawbone|Omen of (Abyssal Echoes|the (Sovereign|Liege|Blackblooded))|Perfect (Exalted|Chaos) Orb'); LICH = re.compile(r'Omen of the (Sovereign|Liege)')
ASK = """async t => { const C = document.querySelector('#craft .cr'), a = await C.__crClip(t, () => {}) || {}, q = s => ((C.querySelector(s) || {}).textContent || '').replace(/\\s+/g, ' ').trim();
  return { title: a.title || '', lead: [a.step, a.add].filter(Boolean).join(' '), odds: a.odds || '', goal: (a.goal || []).join(' '), good: a.good || (a.glance || {}).good || [], first: [...C.querySelectorAll('#results .top1 .mv')].slice(0, 1).map(e => [...e.querySelectorAll('.mv-use, .mv-om b')].map(x => x.textContent).join(' ')).join(''), head: q('#reroll .tri-head'), all: q('#results') + q('#reroll') }; }"""
text = lambda base, lvl, L, cls=None: '\n'.join(['Item Class: ' + (cls or ('Two' if base in TWO else 'One') + ' Hand Swords'), 'Rarity: Rare', 'Known Sword', base, '--------', 'Item Level: %d' % lvl, '--------'] + L)
pct = lambda s: (lambda m: float(m.group(1)) if m else None)(re.search(r'([\d.]+)%', s))
bad = 0; tmp = tempfile.mkdtemp(prefix='swords-'); srv = None
def say(why, name, r=None):
    global bad; bad += bool(why); print(('WRONG ' if why else 'ok    ') + name + (': ' + '; '.join(why) if why else ''), flush=True)
    if r and (A.show or why): print('        %s | %s | %s | %s | %s' % (r['title'], r['lead'], r['odds'], r['goal'], r['head'][:200]), flush=True)
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(A.repo, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1500)
        beside = led = 0
        for base, lvl, L in SWORDS:
            name = 'to sell: %s, %s' % (base, ', '.join(re.sub(r'\n.*', '', x) for x in L))
            if A.only.lower() not in name.lower(): continue
            r = pg.evaluate(ASK, text(base, lvl, L)); why = []
            for what, t in (('the box', r['lead']), ('the page', r['first']), ('the best single reroll', r['head'].split('%')[0])):
                if DEAR.search(t): why.append('%s names %s first' % (what, DEAR.search(t).group(0)))
            hit, goal = pct(r['odds']), pct(r['goal'])
            if hit and goal and goal < hit: why.append('the goal is at %g%% and the step that reaches it at %g%%' % (goal, hit))
            beside += bool(DEAR.search(r['all'])); led += 'Jawbone' in r['lead']; say(why, name, r)
        if not A.only:
            say([] if beside >= 15 and led >= 15 else ['dearer ones are listed on %d and a bone leads on %d' % (beside, led)], 'the plain bone leads and the dearer ones stay in the list')
        # amulets and belts, each with a name of its own: the same name reads as the item coming back after a step
        for i, (cls, base, lvl, L, lich) in enumerate(JEWELS):
            name = 'to sell: %s, %s' % (base, ', '.join(L))
            if A.only.lower() not in name.lower(): continue
            r = pg.evaluate(ASK, text(base, lvl, L, cls).replace('Known Sword', 'Known Jewel ' + chr(65 + i) + 'a')); why = []
            for what, t in (('the box', r['lead']), ('the page', r['first']), ('the best single reroll', r['head'].split('%')[0])):
                if lich is None and 'Sovereign' in t and 'Dextral Necromancy' not in t: why.append('%s names the lich omen without the one for the suffix' % what)
                if lich and ('Omen of the Sovereign' not in t or 'Echoes' in t): why.append('%s does not lead with the plain lich omen: %s' % (what, t))
                if lich is False and BONE.search(t): why.append('%s names %s first' % (what, BONE.search(t).group(0)))
            say(why, name, r)
        # the other kinds (3 Jan 2027), found among 198 made-up rares
        for i, (cls, base, lvl, L, ask) in enumerate(OTHERS):
            name = '%s: %s, %s' % (ask, base, ', '.join(L))
            if A.only.lower() not in name.lower(): continue
            r = pg.evaluate(ASK, text(base, lvl, L, cls).replace('Known Sword', 'Known Other ' + chr(65 + i) + 'a')); why = []; lich = re.compile(r'Omen of the (Sovereign|Liege|Blackblooded)')
            for what, t in (('the box', r['lead']), ('the page', r['first']), ('the best single reroll', r['head'].split('%')[0])):
                if ask == 'weak' and lich.search(t): why.append('%s names %s first' % (what, lich.search(t).group(0)))
                if ask == 'lich' and what == 'the page' and not lich.search(t): why.append('the omen for a good mod no longer leads: ' + t)
            if ask == 'dear' and ' div' in r['odds']: why.append('the first step is ' + r['odds'])
            say(why, name, r)
        # a sword he will use: as before, the omen that makes sure of a mod leads
        for base, lvl, L in [s for s in SWORDS if s[2] in (['Adds 65 to 105 Fire Damage', '160% increased Physical Damage', '15% increased Light Radius', '+50 to Accuracy Rating'], ['Adds 5 to 180 Lightning Damage', '160% increased Physical Damage'])]:
            name = 'to use: ' + base + ', ' + ', '.join(L)
            if A.only.lower() not in name.lower(): continue
            pg.evaluate(ASK, text(base, lvl, L)); pg.evaluate("document.querySelector('#craft .cr [data-use=me]').click()"); pg.wait_for_timeout(700)
            pg.wait_for_function("!/^(|Working.*)$/.test(document.querySelector('#craft .cr #triage h3').textContent) && !document.querySelector('#craft .cr #btn-plan').disabled", timeout=60000)
            t = pg.evaluate("[...document.querySelectorAll('#craft .cr #results .top1 .mv')].slice(0, 1).map(e => e.textContent.replace(/\\s+/g, ' ')).join('')"); say([] if LICH.search(t) else ['the first step is ' + t[:150]], name)
            pg.evaluate("document.querySelector('#craft .cr [data-use=\"\"]').click()"); pg.wait_for_timeout(500)
        if A.only.lower() in 'armour':
            r = pg.evaluate(ASK, text('Warlord Cuirass', 82, ['+300 to Armour', '105% increased Armour', '+180 to maximum Life'], 'Body Armours')); G = [re.sub(r' T\d.*', '', x) for x in r['good']]
            say([] if len(G) > 1 and len(set(G)) == len(G) and sum('Armour' in x for x in G) == 2 else ['the good mods read ' + ', '.join(r['good'])], 'flat and increased armour have a name each', r)
        say(errs, 'no script error'); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'every sword gets the plain bone first'); sys.exit(bool(bad))
