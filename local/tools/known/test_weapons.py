#!/usr/bin/env python3
"""test_weapons.py: a weapon is priced by its DPS (weaponDps and rawWorth in src/craft_app.js). Made-up weapons through the real
crafting page, held to what must be true of any of them. About two minutes.

  python3 -X utf8 local/tools/known/test_weapons.py [--show]

Needs what the stress test needs (Go, Node and terser, Python with playwright and Chromium). Works on a copy."""
import os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
P, F, H, A = 'LocalPhysicalDamagePercent', 'PhysicalDamage', 'LocalIncreasedPhysicalDamagePercentAndAccuracyRating', 'IncreasedAttackSpeed'
FI, CO, LI, CC, CD, LV = 'FireDamage', 'ColdDamage', 'LightningDamage', 'CriticalStrikeChanceIncrease', 'CriticalStrikeMultiplier', 'IncreaseSocketedGemLevel'
C = {   # [family, tier, roll from 0 to 1 (left out: the middle)]
    'perfect': [[P, 1, 1], [F, 1, 1], [H, 1, 1], [A, 1, 1]], 'full': [[P, 1], [F, 1], [H, 1], [A, 1]], 'full, no speed': [[P, 1], [F, 1], [H, 1]],
    'T2': [[P, 2], [F, 2], [H, 2], [A, 2]], 'T3': [[P, 3], [F, 3], [H, 3], [A, 3]], 'one line': [[P, 1, 1], ['Strength', 1]], 'two lines': [[P, 1], [A, 1]],
    'elemental': [[FI, 1], [CO, 1], [LI, 1], [A, 1]], 'mixed': [[P, 1], [FI, 1], [CO, 1], [A, 1]], 'no damage': [[CC, 1], [CD, 1], [LV, 1]], 'bare': [],
}
# base: 'top' the strongest tier 1 or 2 base, 'weak' the weakest base of level 20 to 40
JS = """async ([slug, C]) => { const E = __T.E; await __T.ensureGroup(slug); const g = E.G[slug], dps = b => { const B = window.gearBase(b.n); return B ? (B[0] + B[1]) / 2 * 1000 / B[3] : 0; }, all = [...g.bases.values()].filter(b => !b.tags.includes('not_for_sale') && !/^Rune/.test(b.n) && dps(b));
  const bases = { top: all.filter(b => E.baseInfo(slug, b.n).tier !== 3).sort((a, b) => dps(b) - dps(a))[0], weak: all.filter(b => (b.dl || 0) >= 20 && (b.dl || 0) <= 40).sort((a, b) => dps(a) - dps(b))[0] }, out = { B: window.gearBase(bases.top.n) };
  for (const k in bases) for (const n in C) { const mods = []; for (const [fam, t, at] of C[n]) { let m = null; for (const id of E.resolveTarget(slug, fam, t).ids) for (const y of g.byId.get(id) || []) if (y.tier === t) m = y; mods.push(m ? (at == null ? { m } : { m, at }) : null); }
    if (mods.includes(null)) continue; const st = { slug, base: bases[k], ilvl: 82, rarity: 'rare', mods }, w = __T.weaponDps(st); out[k + '|' + n] = { v: __T.rawWorth(st), p: w && w.p, e: w && w.e, r: w && w.r, share: w && w.share, txt: mods.map(x => x.m.txt) }; }
  return out; }"""
tmp = tempfile.mkdtemp(prefix='weapons-'); bad = 0
subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), REPO, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    for slug in ('Two_Hand_Maces', 'One_Hand_Maces', 'Bows', 'Crossbows', 'Spears', 'Quarterstaves'):
        R = pg.evaluate(JS, [slug, C]); why = []; v = lambda k: R[k]['v'] if k in R else None; B = R['B']
        def more(a, b, what):
            if v(a) is not None and v(b) is not None and not v(a) > v(b): why.append('%s: %s is %.3g div and %s is %.3g' % (what, a, v(a), b, v(b)))
        more('top|full', 'weak|full', 'the same mods on a stronger base must be worth more')
        more('top|perfect', 'top|full', 'higher rolls must be worth more'); more('top|full', 'top|T2', 'higher tiers must be worth more'); more('top|T2', 'top|T3', 'higher tiers must be worth more')
        more('top|full', 'top|full, no speed', 'attack speed must add'); more('top|T3', 'top|one line', 'four middling lines that multiply must beat one perfect line')
        more('top|T3', 'top|two lines', 'four middling lines must beat two top ones with nothing to multiply'); more('top|elemental', 'top|mixed', 'three elemental lines must beat a mix that is good at neither')
        if abs(R['top|perfect']['r'] - 1) > 0.005: why.append('perfect mods on the strongest base are %.3f of the best, not 1' % R['top|perfect']['r'])
        if not 100 < v('top|perfect') <= 400: why.append('the perfect weapon is %.3g div: the level moved (it was about 325 before DPS pricing)' % v('top|perfect'))
        if 'top|no damage' in R and abs(v('top|no damage') - v('weak|no damage') / 0.6) > 0.01 * v('top|no damage'): why.append('a weapon with no damage line must be priced as before: %.3g against %.3g on a low base' % (v('top|no damage'), v('weak|no damage')))
        if v('top|bare'): why.append('a weapon with no mods is worth %.3g div' % v('top|bare'))
        # the arithmetic, by hand from the mods' own text: (base + added) x (1 + increased) x 1.2 quality x attacks a second
        import re; mid = lambda t: [(float(a) + float(b)) / 2 for a, b in re.findall(r'\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)', t)]
        add = inc = spd = 0
        for t in R['top|full']['txt']:
            for l in re.split(r';|\n', t):
                n = mid(l)
                if 'Adds' in l and 'Physical' in l: add += sum(n) / 2
                elif 'increased Physical Damage' in l: inc += n[0]
                elif 'Attack Speed' in l: spd += n[0]
        hand = ((B[0] + B[1]) / 2 + add) * (1 + inc / 100) * 1.2 * 1000 / B[3] * (1 + spd / 100)
        if abs(hand - R['top|full']['p']) > 0.5: why.append('DPS by hand is %.1f and the page says %.1f' % (hand, R['top|full']['p']))
        bad += bool(why); print(('WRONG ' if why else 'ok    ') + slug + (': ' + '; '.join(why) if why else ''))
        if '--show' in sys.argv or why:
            for k, x in R.items():
                if k != 'B': print('        %-22s %8.2f div  %s' % (k, x['v'], '' if x['p'] is None else '%d + %d DPS, %d%%' % (x['p'], x['e'], 100 * x['share'])))
    if pg.errs: bad += 1; print('WRONG script error: ' + pg.errs[0])
print('%d weapon types are wrong' % bad if bad else 'every weapon is priced by its DPS'); sys.exit(bool(bad))
