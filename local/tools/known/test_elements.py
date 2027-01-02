#!/usr/bin/env python3
"""test_elements.py: on a wand or staff, damage of one element beside levels to another element's spells is one good mod, not two (the owner's order, 2 Jan 2027). About a minute.

  python3 -X utf8 local/tools/known/test_elements.py [--show]

Made-up wands and staves through the real crafting page: what counts on this very item, what it is worth, and what the page says and suggests. Needs what test_weapons.py needs. Works on a copy."""
import os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
# L: [words, tier]; gives the points of `want` on an item with L on it, and the worth of the whole
JS = """async ([slug, want, L]) => { const E = __T.E; await __T.ensureGroup(slug); const g = E.G[slug], all = Object.values(g.pools).flat();
  const mod = ([t, tier]) => { const m = all.find(y => y.txt.toLowerCase().includes(t.toLowerCase()) && !/;|\\n/.test(y.txt) && y.tier === tier && y.p !== 'perfect_essence'); if (!m) throw new Error('no mod ' + t + ' T' + tier); return { m }; };
  const st = { slug, base: g.bases.get(slug === 'Wands' ? 'Withered Wand' : 'Ashen Staff'), ilvl: 82, rarity: 'rare', mods: L.map(mod) }; return [want ? +__T.modValue(st, mod(want).m).v.toFixed(3) : 0, __T.rawWorth(st)]; }"""
LV = lambda e, t=1: ['to Level of all %s Spell Skills' % e, t]; DMG, CAST, INT = ['increased Elemental Damage', 1], ['increased Cast Speed', 1], ['to Intelligence', 1]; EX = lambda e: ['Damage as Extra %s Damage' % e, 1]
bad = 0; show = '--show' in sys.argv
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + str(more)[:600] if more != '' and (show or not ok) else ''), flush=True)
tmp = tempfile.mkdtemp(prefix='elem-'); subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), REPO, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    k = lambda want, L, slug='Wands': pg.evaluate(JS, [slug, want, L]); alone = k(DMG, [DMG])[0]
    say(alone > 0, 'Elemental Damage counts by itself', alone)
    for e in ('Fire', 'Cold', 'Lightning'): say(k(DMG, [DMG, LV(e)])[0] == alone and k(LV(e), [DMG, LV(e)])[0] > 0, e + ' levels go with it')
    for e in ('Chaos', 'Physical'):
        lv = k(LV(e), [LV(e)])[0]; say(k(DMG, [DMG, LV(e)])[0] == 0 and k(LV(e), [DMG, LV(e)])[0] == lv > 0, e + ' levels: only the levels count'); say(k(None, [LV(e), DMG, CAST])[1] == k(None, [LV(e), INT, CAST])[1] > 0, e + ' levels: Elemental Damage adds nothing to the worth')
        say(k(DMG, [DMG, LV(e, 4)])[0] == alone and k(LV(e, 4), [DMG, LV(e, 4)])[0] == 0, e + ' levels, a low roll: the damage counts instead')
        say(k(DMG, [LV(e)])[0] == 0 and k(LV(e), [DMG])[0] == 0, e + ': neither is asked for beside the other'); say(k(DMG, [LV(e, 4)])[0] == alone, e + ': a low roll of levels does not stand in the way')
        for x in ('Fire', 'Cold', 'Lightning'):
            for slug in ('Wands', 'Staves'): say(k(EX(x), [EX(x), LV(e)], slug)[0] == k(EX(x), [EX(x)], slug)[0] > 0 and k(LV(e), [EX(x), LV(e)], slug)[0] == k(LV(e), [LV(e)], slug)[0], '%s: Gain as Extra %s goes with %s levels' % (slug, x, e))
    say(k(DMG, [DMG, ['to Level of all Spell Skills', 1]])[0] == alone, 'levels to all spells go with it')
    # the single elements, which the game does not roll now: the rule by itself
    R = pg.evaluate("""() => { const K = window.PoE2CraftData.idleKit({ eng: () => ({ oneSocket: () => false }), dem: () => ({ kind: () => 'caster' }), stats: () => null, val: (st, m) => ({ v: /Level/.test(m.txt) ? 0.85 : 0.5, t: 1 }) });
      const on = (slug, d, l) => { const A = { id: 1, txt: '(105-119)% increased ' + d + ' Damage' }, B = { id: 2, txt: '+4 to Level of all ' + l + ' Spell Skills' }, st = { slug, mods: [{ m: A }, { m: B }] }; return [K.idle(st, A), K.idle(st, B), K.why(st, A)]; };
      return [on('Wands', 'Fire', 'Cold'), on('Staves', 'Chaos', 'Lightning'), on('Wands', 'Fire', 'Fire'), on('Wands', 'Spell Physical', 'Physical'), on('Wands', 'Spell Physical', 'Fire'), on('Foci', 'Fire', 'Cold')]; }""")
    say([r[:2] for r in R] == [[True, False], [True, False], [False, False], [False, False], [True, False], [False, False]] and 'Fire Damage does nothing for Cold spells' in R[0][2], 'one element beside another', R)
    for e, off in (('Chaos', True), ('Fire', False)):
        t = '\n'.join(['Item Class: Wands', 'Rarity: Rare', 'Known Spark', 'Withered Wand', '--------', 'Item Level: 82', '--------', '+4 to Level of all %s Spell Skills' % e, '82% increased Elemental Damage', '29% increased Cast Speed'])
        pg.evaluate("async t => { await document.querySelector('#craft .cr').__crClip(t, () => {}); }", t); pg.wait_for_timeout(3000); s = pg.evaluate("document.querySelector('#craft .cr').textContent"); i = s.find('Elemental Damage does nothing for')
        say((i >= 0) == off and ('Not counted as good here' in s) == off, 'the page, %s levels: %s' % (e, 'says why' if off else 'says nothing'), s[max(0, i - 120):i + 120])
        V = pg.evaluate("__T.S.mods.map(x => +__T.modValue(__T.S, x.m).v.toFixed(2))"); say(V[0] > V[1] and (V[1] == 0) == off and V[2] > 0, 'the page, %s levels: the levels count, Elemental Damage %s' % (e, 'does not' if off else 'too'), V)
        N = pg.evaluate("[...document.querySelectorAll('#craft .cr .slot-note')].map(x => x.textContent).filter(x => /Not counted/.test(x)).join(' ')"); say(('increased Elemental Damage. ' in N) == off and 'Level of all' not in N, 'the page, %s levels: it names the right line' % e, N)
        if show: pg.locator('#craft .cr').screenshot(path='/tmp/elem-%s.png' % e)
    say(not pg.errs, 'no script error', pg.errs[:2])
print('%d wrong' % bad if bad else 'every check holds'); sys.exit(1 if bad else 0)
