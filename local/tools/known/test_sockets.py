#!/usr/bin/env python3
"""test_sockets.py: "increased effect of Socketed Augment Items" is never suggested on an item that can only have one socket (the owner's rule, 2 Jan 2027). About two minutes.

  python3 -X utf8 local/tools/known/test_sockets.py [--show] [--repo FOLDER]

The whole crafting page is read, closed sections too, and the High-end list. An item that came with two sockets still gets it: a rule that hid it everywhere would pass the rest.
Prices are the copy in prices.json. Needs what test_advice.py needs. Works on a copy."""
import argparse, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--repo', default=os.path.join(HERE, '..', '..', '..')); A = A.parse_args()
BOOTS = ['30% increased Movement Speed', '85% increased Energy Shield', '+60 to maximum Energy Shield', '+120 to maximum Life', '+6 to Strength', '+40% to Fire Resistance']
GLOVES = ['80% increased Energy Shield', '+48 to maximum Energy Shield', '+120 to maximum Life', '+6 to Strength', '+40% to Fire Resistance', '+7% to Cold Resistance']
SPEAR = ['26% increased Attack Speed', '160% increased Physical Damage', 'Adds 24 to 40 Physical Damage', '+30% to Critical Damage Bonus', '+6 to Strength', '+320 to Accuracy Rating']
WANTED = '60% increased effect of Socketed Augment Items'
CASES = [   # name, item class, base, sockets in its text, lines, may it be suggested
    ('full boots, sockets not said', 'Boots', 'Sekhema Sandals', '', BOOTS, False),
    ('full boots, one socket', 'Boots', 'Sekhema Sandals', 'S', BOOTS, False),
    ('boots with two lines, one socket', 'Boots', 'Sekhema Sandals', 'S', BOOTS[:2], False),
    ('full gloves, one socket', 'Gloves', 'Sirenscale Gloves', 'S', GLOVES, False),
    ('gloves that have it, one socket', 'Gloves', 'Sirenscale Gloves', 'S', GLOVES[:3] + [WANTED], False),
    ('gloves that have it, two sockets', 'Gloves', 'Sirenscale Gloves', 'S S', GLOVES[:3] + [WANTED], True),
    ('full spear, one socket', 'Spears', 'Striking Spear', 'S', SPEAR, False),
    ('full spear, two sockets', 'Spears', 'Striking Spear', 'S S', SPEAR, True)]
SAID = re.compile(r'Essence of Horror|Sovereign Alloy|effect of Socketed', re.I)
READ = """() => { const C = document.querySelector('#craft .cr'), out = [];   // what is advice: not the lines of the item itself, the price table, or the list a goal is picked from by hand
  for (const q of ['#triage', '#verdict', '#results', '#reroll', '#ideas', '#finish', '#targets', '#p-triage', '#p-reroll', '#p-ideas', '#p-plan', '#p-finish']) { const e = C.querySelector(q); if (!e) continue; const c = e.cloneNode(true);
    c.querySelectorAll('select, option, textarea, .slot-note').forEach(x => x.remove()); out.push(c.innerHTML.replace(/<[^>]*>/g, ' ')); } return out.join(' ').replace(/\\s+/g, ' '); }"""
bad = 0; tmp = tempfile.mkdtemp(prefix='sockets-'); srv = None
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + more if more and (A.show or not ok) else ''), flush=True)
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(A.repo, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        for name, cls, base, sock, lines, may in CASES:
            pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1000)
            t = '\n'.join(['Item Class: ' + cls, 'Rarity: Rare', 'Known Socket', base, '--------'] + (['Sockets: ' + sock, '--------'] if sock else []) + ['Item Level: 82', '--------'] + lines)
            pg.evaluate("async t => { await document.querySelector('#craft .cr').__crClip(t, () => {}); }", t); pg.wait_for_timeout(1500); s = pg.evaluate(READ); hits = [s[max(0, m.start() - 60):m.end() + 60] for m in SAID.finditer(s)]
            # the mod already on the item may be named as a line; putting it on may not
            if not may and WANTED in lines: hits = [h for h in hits if re.search('Essence of Horror|Sovereign Alloy', h)]
            why = pg.evaluate("[...document.querySelectorAll('#craft .cr .slot-note')].map(x => x.textContent).join(' ')")
            if WANTED in lines: say(('can only have one socket' in why) != may, name + (': it counts as good' if may else ': the page says why it does not count'), why[:200])
            if WANTED not in lines or not may: say(bool(hits) == may and len(s) > 300, name + (': still suggested' if may else ': not suggested'), ' ... '.join(hits[:3]) or 'nowhere on the page (%d letters read)' % len(s))
        bad_sets = pg.evaluate("window.craftHigh.sets.filter(x => /^(Gloves|Boots|Helmets|Shields|Spears|Foci|Sceptres|Wands|One_Hand)/.test(x.slug) && /effect of Socketed/i.test(x.text.join())).map(x => x.slug)")
        beside = pg.evaluate("['Gloves_int', 'Boots_int', 'Spears', 'Sceptres'].filter(s => ['IncreasedMana', 'MovementVelocity', 'IncreasedAttackSpeed', 'IncreasedAccuracy', 'ItemFoundRarityIncrease', 'AllDamage', 'LocalRunicWardPercent'].some(f => window.craftHigh.goes(s, [f]).some(x => x.fam === 'SoulCore')))")
        say(not bad_sets, 'High-end: no set for a one-socket item has it', ', '.join(bad_sets)); say(not beside, 'Goes well with these: not on a one-socket item', ', '.join(beside)); say(not errs, 'no script error', '; '.join(errs[:2])); b.close()
finally:
    if srv: srv.terminate()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d wrong' % bad if bad else 'every check holds'); sys.exit(1 if bad else 0)
