#!/usr/bin/env python3
"""test_armour.py: a piece of armour is priced by its whole defence (armourKit in dashboard/craft_data.js, rawWorth in src/craft_app.js). Made-up pieces through the real crafting page, held to what must be true of any of them. About a minute.

  python3 -X utf8 local/tools/known/test_armour.py [--show]

Needs what the stress test needs (Go, Node and terser, Python with playwright and Chromium). Works on a copy."""
import os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
# Mods by what they say: p % alone, f flat alone, h % and flat, l % and Life, L Life, r Fire Resistance; [which, tier, roll from 0 to 1]. base: 'top' the strongest usual tier 1 or 2 base, 'weak' one of level 20 to 40
C = {'perfect': ['p1 1', 'f1 1', 'h1 1'], 'T1': ['p1', 'f1', 'h1'], 'T2': ['p2', 'f2', 'h2'], 'T3': ['p3', 'f3', 'h3'], 'pair': ['p1', 'f1'], '%': ['p1 1'], 'low roll': ['p1 0'], 'flat': ['f1'], 'junk': ['p7', 'f6'],
     '% life': ['p1', 'L1', 'r1'], 'flat % life': ['p1', 'f1', 'L1', 'r1'], 'life': ['L1', 'r1'], 'hybrid life': ['l1', 'L1', 'r1'], 'bare': []}
JS = r"""async ([slug, C]) => { const E = __T.E; await __T.ensureGroup(slug); const g = E.G[slug], sum = b => { const B = window.gearBase(b.n); return B ? B[0] + B[1] + B[2] : 0; }, all = [...g.bases.values()].filter(b => !b.tags.includes('not_for_sale') && !/^Rune/.test(b.n) && sum(b) && b.n !== 'Ornate Ringmail');
  const bases = { top: all.filter(b => E.baseInfo(slug, b.n).tier !== 3).sort((a, b) => sum(b) - sum(a))[0], weak: all.filter(b => (b.dl || 0) >= 20 && (b.dl || 0) <= 40).sort((a, b) => sum(a) - sum(b))[0] }, out = { B: window.gearBase(bases.top.n) };
  const own = /(armour|evasion|energy shield)/i, KIND = { p: t => t.length === 1 && /% increased/.test(t[0]) && own.test(t[0]) && !/recharge/i.test(t[0]), f: t => t.every(x => /^\+.* to (armour|evasion rating|maximum energy shield)$/i.test(x)), h: t => t.length > 1 && t.every(x => own.test(x)) && /% increased/.test(t[0]), l: t => t.length > 1 && own.test(t[0]) && /maximum life/i.test(t[1]), L: t => t.length === 1 && /to maximum life$/i.test(t[0]), r: t => t.length === 1 && /to fire resistance$/i.test(t[0]) };
  const F = E.familyList(slug, 82).filter(f => !f.desecOnly && f.tiers[0].w > 0), lines = x => x.txt.split(/;|\n/).map(s => s.trim());
  for (const k in bases) for (const n in C) { const mods = []; for (const c of C[n]) { const [id, at] = c.split(' '), t = +id.slice(1), f = F.filter(x => KIND[id[0]](lines(x.tiers[0]))).sort((a, b) => b.tiers.length - a.tiers.length)[0]; let m = null; if (f) for (const i of E.resolveTarget(slug, f.fam, t).ids) for (const y of g.byId.get(i) || []) if (y.tier === t) m = y; mods.push(m ? (at == null ? { m } : { m, at: +at }) : null); }
    if (mods.includes(null)) continue; const st = { slug, base: bases[k], ilvl: 82, rarity: 'rare', mods }, A = __T.armourDef(st); out[k + '|' + n] = { v: __T.rawWorth(st), d: A && A.v, r: A && A.r, g: A && A.g, txt: mods.map(x => x.m.txt) }; }
  return out; }"""
import re; tmp = tempfile.mkdtemp(prefix='armour-'); bad = 0
subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), REPO, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    for slug in ('Body_Armours_str', 'Body_Armours_dex', 'Body_Armours_int', 'Body_Armours_str_int', 'Helmets_int', 'Gloves_dex', 'Boots_str_dex', 'Shields_str', 'Bucklers'):
        R = pg.evaluate(JS, [slug, C]); why = []; v = lambda k: R[k]['v'] if k in R else None; B = R['B']; seen = 0
        def more(a, b, what):
            had = v(a) is not None and v(b) is not None
            if had and not v(a) > v(b): why.append('%s: %s is %.3g div and %s is %.3g' % (what, a, v(a), b, v(b)))
            return had
        seen += more('top|flat % life', 'weak|flat % life', 'the same mods on a stronger base must be worth more')
        seen += more('top|perfect', 'top|T1', 'higher rolls must be worth more'); seen += more('top|T1', 'top|T2', 'higher tiers must be worth more'); seen += more('top|T2', 'top|T3', 'higher tiers must be worth more')
        seen += more('top|%', 'top|low roll', 'a higher roll must be worth more'); seen += more('top|pair', 'top|%', 'flat and % multiply'); seen += more('top|flat % life', 'top|% life', 'flat beside % must add')
        seen += more('top|% life', 'top|life', 'a top % line must add to Life and a resistance')
        if slug.startswith('Body'): seen += more('top|% life', 'top|hybrid life', 'a whole % line must beat the small one on a Life mod')   # on gloves the extra Life is wanted more
        if seen < 4: why.append('only %d of the comparisons could be made' % seen)
        if 'top|hybrid life' in R and v('top|hybrid life') < v('top|life'): why.append('Life on a mixed mod must still count: %.3g against %.3g' % (v('top|hybrid life'), v('top|life')))
        if v('top|junk'): why.append('two low lines are worth %.3g div' % v('top|junk'))
        if v('top|bare'): why.append('a piece with no mods is worth %.3g div' % v('top|bare'))
        if not R['top|%']['g'] >= 0.95: why.append('a perfect %% line on the strongest base is %.2f of a unit' % R['top|%']['g'])
        # the arithmetic, by hand from the mods' own text: (base + added) x (1 + increased) x 1.2 quality, each defence by itself
        for i, w in enumerate(('armour', 'evasion', 'energy shield')):
            add = inc = 0
            for l in re.split(r';|\n', '\n'.join(R['top|pair']['txt']).lower()):
                n = [(float(a) + float(b)) / 2 for a, b in re.findall(r'\((\d+)-(\d+)\)', l)]
                if w in l and 'increased' in l: inc += n[0]
                elif w in l: add += n[0]
            hand = (B[i] + add) * (1 + inc / 100) * 1.2
            if abs(hand - R['top|pair']['d'][i]) > 0.5: why.append('%s by hand is %.1f and the page says %.1f' % (w, hand, R['top|pair']['d'][i]))
        bad += bool(why); print(('WRONG ' if why else 'ok    ') + slug + (': ' + '; '.join(why) if why else ''), flush=True)
        if '--show' in sys.argv or why:
            for k, x in R.items():
                if k != 'B': print('        %-18s %8.3f div  %s' % (k, x['v'], '' if not x['d'] else '%s, %d%%, gain %.2f' % ([round(y) for y in x['d']], 100 * x['r'], x['g'])))
    # a base nobody has figures for, and things that are no armour, are priced as before
    N = pg.evaluate("async () => { for (const s of ['Rings', 'Foci', 'Bows']) await __T.ensureGroup(s); const E = __T.E, d = (s, n) => __T.armourDef({ slug: s, base: { n }, ilvl: 82, rarity: 'rare', mods: [] }); return [d('Body_Armours_str', 'No Such Plate'), ...['Rings', 'Foci', 'Bows'].map(s => d(s, [...E.G[s].bases.keys()][0]))]; }")
    if any(x is not None for x in N): bad += 1; print('WRONG an unknown base, a ring, a focus or a bow got a defence: %s' % N)
    # an off-type line does nothing on a base with none of that defence
    O = pg.evaluate("""() => { const E = __T.E, m = t => ({ m: { txt: t, tier: 1, fam: 'x', id: t } }), d = L => __T.armourDef({ slug: 'Body_Armours_str', base: { n: 'Utzaal Cuirass' }, ilvl: 82, rarity: 'rare', mods: L.map(m) }); return [d(['(101-110)% increased Evasion Rating']).g, d([]).g, d(['30% increased Armour and Evasion']).g, d(['(101-110)% increased Global Armour, Evasion and Energy Shield']).g]; }""")
    if not (O[0] == O[1] == O[3] < O[2]): bad += 1; print('WRONG a line for a defence the base does not have: %s' % O)
    if pg.errs: bad += 1; print('WRONG script error: ' + pg.errs[0])
print('%d wrong' % bad if bad else 'every piece is priced by its defence'); sys.exit(bool(bad))
