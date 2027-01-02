#!/usr/bin/env python3
"""test_crit.py: Critical Hit Chance and Critical Damage Bonus on a weapon count by its base chance and by each other (the owner's order, 2 Jan 2027). About a minute.

  python3 -X utf8 local/tools/known/test_crit.py [--show]

Made-up weapons through the real crafting page: how wanted the two mods are on this very weapon, what it is worth, and what the page says on a base that cannot crit.
Needs what test_weapons.py needs. Works on a copy."""
import os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
CC, CD, ST = ['CriticalStrikeChanceIncrease', 1], ['CriticalStrikeMultiplier', 1], ['Dexterity', 5]
# the points of one mod on a weapon with these beside it; the worth of the whole
JS = """async ([slug, base, want, L]) => { const E = __T.E; await __T.ensureGroup(slug); const g = E.G[slug]; if (!g.bases.get(base)) throw new Error('no base ' + base);
  const mod = ([fam, t, at]) => { let m = null; for (const id of E.resolveTarget(slug, fam, t).ids) for (const y of g.byId.get(id) || []) if (y.tier === t) m = y; return at == null ? { m } : { m, at }; };
  const st = { slug, base: g.bases.get(base), ilvl: 82, rarity: 'rare', mods: L.map(mod) }; return [want ? __T.modValue(st, mod(want).m).k : 0, __T.rawWorth(st), window.gearBase(base)[2]]; }"""
ADVICE = """() => { const C = document.querySelector('#craft .cr'), out = []; for (const q of ['#triage', '#verdict', '#results', '#reroll', '#ideas', '#finish', '#targets']) { const e = C.querySelector(q); if (!e) continue; const c = e.cloneNode(true);
  c.querySelectorAll('select, option, textarea, .slot-note').forEach(x => x.remove()); out.push(c.innerHTML.replace(/<[^>]*>/g, ' ')); } return out.join(' ').replace(/\\s+/g, ' '); }"""
bad = 0; show = '--show' in sys.argv
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + str(more)[:600] if more != '' and (show or not ok) else ''), flush=True)
tmp = tempfile.mkdtemp(prefix='crit-'); subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), REPO, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    k = lambda slug, base, want, L: pg.evaluate(JS, [slug, base, want, L]); S, Q, D, N = ('Spears', 'Striking Spear'), ('Quarterstaves', 'Razor Quarterstaff'), ('Daggers', None), ('Quarterstaves', 'Dreaming Quarterstaff')
    dag = pg.evaluate("async () => { await __T.ensureGroup('Daggers'); return [...__T.E.G.Daggers.bases.values()].map(b => b.n).find(n => (window.gearBase(n) || [])[2] === 1500); }"); D = ('Daggers', dag)
    low = pg.evaluate("async () => { await __T.ensureGroup('Spears'); return [...__T.E.G.Spears.bases.values()].map(b => b.n).find(n => (window.gearBase(n) || [])[2] === 500 && __T.E.baseInfo('Spears', n).tier === 1); }"); S = ('Spears', low)
    for w, n in ((CC, 'Critical Hit Chance'), (CD, 'Critical Damage Bonus')):
        o = CD if w is CC else CC; a = [k(*x, w, [w]) for x in (S, Q, D)]; p = [k(*x, w, [CC, CD]) for x in (S, Q, D)]; A, P = [x[0] for x in a], [x[0] for x in p]
        say([x[2] for x in a] == [500, 1000, 1500] and A[0] < A[1] < A[2], n + ': more on a base with a higher chance (5, 10, 15%)', A)
        say(P[0] > A[0] and P[1] > A[1] and P[2] >= A[2], n + ': lifted by the other', (A, P)); say(max(P) <= A[0] * 1.2 + 1e-6, n + ': never more than 1.2 times', P)
        t = [k(*S, w, [w, o[:1] + [5]])[0], k(*S, w, [w, [o[0], 1, 0]])[0], k(*S, w, [w, [o[0], 1, 1]])[0]]; say(A[0] < t[0] < t[1] < t[2], n + ': the better the other rolled, the more', t)
        z = k(*N, w, [CC, CD]); say(z[2] == 0 and z[0] == 0, n + ': nothing on a base that cannot crit', z)
    LV = [pg.evaluate("async () => { await __T.ensureGroup('Quarterstaves'); return __T.E.familyList('Quarterstaves', 82).find(f => /to Level of all Melee Skills/i.test(f.tiers[0].txt)).fam; }"), 1]
    say(k(*Q, LV, [LV])[0] == k(*Q, LV, [LV, CC, CD])[0] > 0, 'another mod stays where it is')
    say(k(*S, CC, [CC])[0] and abs(k(*S, CC, [CC])[0] / 6.25 - 0.73) < 0.06, 'alone on a 5% base it counts as before', k(*S, CC, [CC]))
    say(k(*N, None, [LV, CC, CD])[1] == k(*N, None, [LV, ST, ['Intelligence', 5]])[1] > 0, 'two crit lines add nothing to the worth of a weapon that cannot crit')
    # its own crit line may be named, as the one to roll away; the page: a good quarterstaff with room, on a base that cannot crit and on one that can
    for base, can in ((N[1], False), (Q[1], True)):
        t = '\n'.join(['Item Class: Quarterstaves', 'Rarity: Rare', 'Known Crit', base, '--------', 'Item Level: 82', '--------', '165% increased Physical Damage', 'Adds 45 to 72 Physical Damage', '+24% to Critical Damage Bonus'])
        pg.evaluate("async t => { await document.querySelector('#craft .cr').__crClip(t, () => {}); }", t); pg.wait_for_timeout(2500); s = pg.evaluate(ADVICE).replace('+24% to Critical Damage Bonus', 'its own line'); hits = [s[max(0, m.start() - 60):m.end() + 40] for m in re.finditer(r'Critical (Hit Chance|Damage Bonus)', s)]
        why = pg.evaluate("[...document.querySelectorAll('#craft .cr .slot-note')].map(x => x.textContent).join(' ')"); say(('no Critical Hit Chance' in why) != can, base + (': its crit line counts' if can else ': the page says why its crit line does not count'), why[:300])
        if can: say(bool(hits), base + ': crit is still suggested', len(s))
        else: say(not hits and len(s) > 300, base + ': no crit is suggested', ' ... '.join(hits[:4]))
    say(not pg.errs, 'no script error', pg.errs[:2])
print('%d wrong' % bad if bad else 'every check holds'); sys.exit(1 if bad else 0)
