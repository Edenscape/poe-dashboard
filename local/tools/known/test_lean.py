#!/usr/bin/env python3
"""test_lean.py: Deflection and "Armour also applies to Elemental Damage" count by how much Evasion or Armour the item itself has (the owner's choice, 2 Jan 2027), and less damage from Deflected Hits by its Evasion and its own Deflection. About a minute.

  python3 -X utf8 local/tools/known/test_lean.py [--show]

On the real page: the score by itself, what an item is worth, and the page for a strong and a weak item. Another mod (Fire Resistance) has to stay where it is.
Prices are the copy in prices.json. Needs what test_advice.py needs. Works on a copy."""
import argparse, json, os, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..', '..'); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A = A.parse_args()
DEF, ARM, FIRE, PRE = 'Gain Deflection Rating equal to (24-26)% of Evasion Rating', '+(44-50)% of Armour also applies to Elemental Damage', '+(41-45)% to Fire Resistance', 'Prevent +(3-5)% of Damage from Deflected Hits'
SCORE = """([slug, base, mods, txt, w]) => { const K = window.PoE2CraftData, E = window.__E; return K.leanKit(n => window.gearBase(n), () => E.filterBases())({ slug, base: { n: base }, mods: mods.map(t => ({ m: { txt: t } })) }, txt, w); }"""
bad = 0; tmp = tempfile.mkdtemp(prefix='lean-'); srv = None
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + str(more)[:500] if more != '' and (A.show or not ok) else ''), flush=True)
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(REPO, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1000)
        load = lambda *f: json.load(open(os.path.join(src, 'local', 'data', *f), encoding='utf-8')); pg.evaluate('([d, p]) => { window.__E = PoE2Craft.createEngine(d, p); }', [load('cr_index.json'), load('cr_prices.json')])
        sc = lambda slug, base, mods, txt, w=0.77: round(pg.evaluate(SCORE, [slug, base, mods, txt, w]), 3)
        big = '(101-110)% increased Evasion Rating'; E = [sc('Body_Armours_dex', 'Corsair Coat', [big, '+(200-220) to Evasion Rating'], DEF), sc('Body_Armours_dex', 'Corsair Coat', [], DEF), sc('Body_Armours_str_dex', 'Thane Mail', ['(101-110)% increased Armour and Evasion'], DEF), sc('Body_Armours_str_dex', 'Thane Mail', [], DEF)]
        say(E[0] > E[1] == 0.77 and E[1] - 0.02 < E[2] < E[0] and E[3] < 0.68, 'Deflection: strong evasion, a bare evasion base, a good hybrid, a bare hybrid', E)
        R = [sc('Gloves_str', 'Massive Mitts', ['(101-110)% increased Armour'], ARM, 0.46), sc('Gloves_str', 'Massive Mitts', [], ARM, 0.46), sc('Gloves_str_dex', 'Blacksteel Gauntlets', [], ARM, 0.46)]
        say(R[0] > R[1] >= 0.46 and R[2] == 0.4, 'armour to elemental: strong armour, a bare base, and a hybrid stays just good', R)
        say(sc('Body_Armours_str_dex', 'Thane Mail', ['(101-110)% increased Armour'], DEF) == E[3], 'more Armour does nothing for Deflection')
        say(sc('Body_Armours_dex', 'Corsair Coat', [big], FIRE) == 0.77 and sc('Body_Armours_dex', 'Corsair Coat', [big], DEF, 0.2) == 0.2 and sc('Body_Armours_dex', 'No Such Coat', [big], DEF) == 0.77, 'other mods, filler and unknown bases stay as they were')
        say(sc('Bucklers', 'Desert Buckler', [], DEF, 0.5) >= 0.5 > sc('Shields_str_dex', 'Golden Targe', [], DEF, 0.5), 'a buckler is held against bucklers')
        # less damage from Deflected Hits: by the item's Evasion and by its own Gain Deflection
        P = lambda slug, base, mods, w=0.45: sc(slug, base, mods, PRE, w); dx, sd = ('Body_Armours_dex', 'Corsair Coat'), ('Body_Armours_str_dex', 'Thane Mail'); low = 'Gain Deflection Rating equal to (8-11)% of Evasion Rating'
        D = [P(*dx, [big, '+(200-220) to Evasion Rating', DEF]), P(*dx, [big, '+(200-220) to Evasion Rating']), P(*dx, [DEF]), P(*dx, []), P(*sd, [DEF]), P(*sd, [])]
        say(D[0] > D[1] > D[2] == 0.45 > D[3] >= 0.4 and D[2] > D[4] and D[5] == 0.4, 'less from Deflected Hits: strong evasion with and without Deflection, a bare base with and without, a hybrid with and without', D)
        say(P(*dx, [big]) < P(*dx, [big, low]) < P(*dx, [big, DEF]), 'a low Deflection line lifts it less than a top one')
        say(P('Body_Armours_dex', 'No Such Coat', [big, DEF]) == 0.45 and P(*sd, ['(101-110)% increased Armour', DEF]) == D[4] and sc(*dx, [big, PRE], DEF) == sc(*dx, [big], DEF), 'an unknown base stays as it was, Armour does nothing for it, and Gain Deflection is not moved by it')
        h = lambda: P('Body_Armours_dex', 'Hardleather Coat', ['+(200-220) to Evasion Rating', '(60-70)% increased Evasion Rating']); own = h(); pg.evaluate("() => { const B = window.PoE2CraftData.BASE_IMPLICITS; for (const k in B) if (/^Gain Deflection/.test(k)) { window.__k = [k, B[k]]; delete B[k]; } }"); bare = h(); pg.evaluate("() => { const [k, v] = window.__k; window.PoE2CraftData.BASE_IMPLICITS[k] = v; }")
        say(own > bare, "the Deflection on a Hardleather Coat's own base counts", [own, bare])
        # what an item is worth: the same lines, one with the mod and one with Fire Resistance, on a strong and on a weak item
        W = lambda base, lines: pg.evaluate("async ([b, l]) => (await crWorth(b, l))[0]", [base, lines]); life, d = '+120 to maximum Life', 'Gain Deflection Rating equal to 25% of Evasion Rating'; inc = {'Corsair Coat': '105% increased Evasion Rating', 'Thane Mail': '30% increased Armour and Evasion'}
        V = {n: [W(n, [l, life, x]) for x in (d, '+43% to Fire Resistance')] for n, l in inc.items()}; gain = {n: v[0] / v[1] for n, v in V.items()}
        say(gain['Corsair Coat'] > 1.1 and gain['Thane Mail'] < 1, 'Deflection is worth more than Fire Resistance on strong evasion, and less on a weak hybrid', [V, gain])
        pre = 'Prevent +4% of Damage from Deflected Hits'; V2 = {k: [W(b, L + [x]) for x in (pre, '+43% to Fire Resistance')] for k, (b, L) in dict(strong=('Corsair Coat', [inc['Corsair Coat'], life, d]), plain=('Corsair Coat', [inc['Corsair Coat'], life]), weak=('Thane Mail', [inc['Thane Mail'], life])).items()}; g2 = {k: v[0] / v[1] for k, v in V2.items()}
        say(g2['strong'] > g2['plain'] > g2['weak'], 'less from Deflected Hits beside Fire Resistance: most on strong evasion with Deflection, least on a weak hybrid', [V2, g2])
        for base, cls, lines in (('Corsair Coat', 'Body Armours', [inc['Corsair Coat'], life, d]), ('Thane Mail', 'Body Armours', [inc['Thane Mail'], life, d]), ('Massive Mitts', 'Gloves', ['105% increased Armour', '+47% of Armour also applies to Elemental Damage']), ('Corsair Coat', 'Body Armours', [inc['Corsair Coat'], life, d, pre])):
            t = '\n'.join(['Item Class: ' + cls, 'Rarity: Rare', 'Known Lean', base, '--------', 'Item Level: 82', '--------'] + lines); pg.evaluate("async t => { await document.querySelector('#craft .cr').__crClip(t, () => {}); }", t); pg.wait_for_timeout(2500)
            s = pg.evaluate("document.querySelector('#craft .cr').innerText"); say('Not counted as good here' not in s and 'NaN' not in s and 'undefined' not in s and len(s) > 300, 'the page opens on ' + base, s[:400])
        say(not errs, 'no script errors', errs); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d wrong' % bad if bad else 'all hold'); sys.exit(bool(bad))
