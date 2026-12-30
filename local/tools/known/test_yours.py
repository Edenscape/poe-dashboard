#!/usr/bin/env python3
"""test_yours.py: the line in the box over the game on the player's own gear (yoursOf in local/app.js), on the invented sample build saved as a real
character. Items are "copied" as in the app's own tests (POE2_DASHBOARD_CLIP) and the box's text is read back. About a minute.

  python3 -X utf8 local/tools/known/test_yours.py [--show] [--real --merge FILE]

Path of Building is not needed: its answer is made up for each item. --real measures for real and only prints what the box said. It needs a finished
analysis: live_run.py on local/data/sample.json with --id tester, its run folder reachable as ~/poe2-analysis/runs/tester, and --merge <out>/merge.json.
Needs Go, Node and terser, Python with playwright and Chromium. Works on a copy."""
import argparse, json, os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--real', action='store_true'); A.add_argument('--merge'); A = A.parse_args()
def item(cls, base, name, *mods, lv=60, req='', props=()): return '\n'.join(['Item Class: ' + cls, 'Rarity: Rare', name, base, '--------'] + ([*props, '--------'] if props else []) + ['Requires: Level %d%s' % (lv, req), '--------', 'Item Level: 82', '--------', *mods]) + '\n'
OWN = ('+92 to maximum Life', '+124 to maximum Mana', '24% increased Lightning Damage', '+28% to Fire Resistance', '11% increased Cast Speed')
GOOD = ('+110 to maximum Life', '+140 to maximum Mana', '30% increased Lightning Damage', '+40% to Lightning Resistance', '20% increased Cast Speed', '+40 to Intelligence')
ring = lambda n, *m, **k: item('Rings', 'Sapphire Ring', n, *m, **k)
M = lambda d, e, breaks=(): {'dps': d, 'ehp': e, 'phys': e, 'breaks': list(breaks)}
# name, the item, what Path of Building "says" of every slot (None: it cannot), what the line has to hold ('' for no line), what it may never hold
CASES = [
    ('a clearly better ring, measured so', ring('Apt Loop', *GOOD), M(9.1, 7.3), 'Better than your Ring .*\\+9\\.1% boss DPS, \\+7\\.3% EHP.*Measured', ''),
    ('a better ring that cannot be measured', ring('Bold Loop', '+140 to maximum Life', '+140 to maximum Mana', '30% increased Lightning Damage', '+40% to Lightning Resistance', '20% increased Cast Speed', '+30% to Fire Resistance', '+26% to Cold Resistance (implicit)'), None, 'May be better than your Ring .*Estimate\\.', 'Measured'),
    ('the estimate was too kind', ring('Cold Loop', *GOOD), M(-4, -2), 'Not better than your Ring .*Measured', ''),
    ('about the same once measured', ring('Dim Loop', *GOOD), M(.3, .2), 'About the same as your Ring .*Measured', ''),
    ('a catch only Path of Building sees', ring('Elm Loop', *GOOD), M(20, 3, ['dex']), 'Stronger than your Ring .*with a catch.*Dexterity', ''),
    ('more of one for less of the other', ring('Fell Loop', *GOOD), M(12, -5), 'A trade-off with your Ring', ''),
    ('a lot of one for a little of the other', ring('Full Loop', *GOOD), M(14.1, -.8), 'Better than your Ring', ''),
    ('you are too low for it', ring('Grim Loop', *GOOD, lv=90), M(15, 9), 'with a catch.*from level 90', ''),
    ('junk', ring('Hale Loop', '+11 to maximum Mana', '6% increased Rarity of Items found'), M(50, 50), '', ''),
    ('the very ring you wear', item('Rings', 'Sapphire Ring', 'Dire Loop', '+26% to Cold Resistance (implicit)', '--------', *OWN), M(0, 0), '', ''),
    ('boots with more life and no movement speed', item('Boots', 'Sandsworn Sandals', 'Iron Pace', '+125 to maximum Life', '+37 to maximum Energy Shield', '+34% to Cold Resistance', '+33% to Fire Resistance', props=('Energy Shield: 120',)), M(0, 6), '', ''),
    ('a slot with nothing in it to compare', item('Quivers', 'Broadhead Quiver', 'Jag Bolt', '30% increased Attack Speed'), M(50, 50), '', ''),
    ('not identified', 'Item Class: Rings\nRarity: Rare\nSapphire Ring\n--------\nItem Level: 82\n--------\n+30% to Cold Resistance (implicit)\n--------\nUnidentified\n', M(50, 50), '', ''),
]
import re
bad = 0; tmp = tempfile.mkdtemp(prefix='yours-'); srv = None
def say(name, why, extra=''):
    global bad; bad += bool(why); print(('WRONG ' if why else 'ok    ') + name + (': ' + '; '.join(why) if why else ''), flush=True)
    if (why or A.show) and extra: print('        ' + extra, flush=True)
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(REPO, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL); do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    clip = os.path.join(tmp, 'clip'); open(clip, 'w').write(''); home = os.path.join(tmp, 'home'); os.makedirs(home)
    env = dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o'), POE2_DASHBOARD_CLIP=clip)
    srv = subprocess.Popen([exe, '--serve'], env=env, stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    doc = json.load(open(os.path.join(REPO, 'local', 'data', 'sample.json'), encoding='utf-8')); doc.update(sample=False, name='Tester')
    if A.merge: doc.update(json.load(open(A.merge, encoding='utf-8')))
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'copied item' in m.text else None)
        pg.add_init_script("Document.prototype.hasFocus = () => false; localStorage.setItem('poe2app.clip', localStorage.getItem('poe2app.clip') || JSON.stringify({ on: true, over: true }));")   # the game has the keyboard
        pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort()); ans = {'v': None, 'asked': 0, 'key': '', 'slots': []}
        def api(r):
            if r.request.method == 'POST': j = r.request.post_data_json; ans.update(asked=ans['asked'] + 1, key=j['key'], slots=j['slots']); r.fulfill(json={'ok': True}); return
            r.fulfill(json={'can': ans['v'] is not None, 'state': 'ready' if ans['key'] else 'none', 'key': ans['key'], 'slots': {s: ans['v'] for s in ans['slots']}})
        if not A.real: pg.route('**/api/item*', api)
        def boxes(): return [dict(zip(('kind', 'title', 'step', 'add', 'text', 'pics', 'yours', 'gain', 'tone', 'late'), l.split(' | '))) for l in open(clip + '.toast', encoding='utf-8').read().splitlines()] if os.path.exists(clip + '.toast') else []
        def copy(text, more=1.6, most=40):
            """copies an item; every box shown for it, once craft or vendor is there and nothing more has come for a while"""
            n0 = len(boxes()); open(clip, 'w', encoding='utf-8').write(text); t0 = time.time(); last, at = n0, t0
            while time.time() - t0 < most:
                pg.wait_for_timeout(100); L = boxes()
                if len(L) != last: last, at = len(L), time.time()
                if len(L) > n0 and any(x['kind'] != 'wait' for x in L[n0:]) and time.time() - at > more: break
            return boxes()[n0:]
        pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(4000)
        note = lambda: pg.evaluate("(document.querySelector('.cr .clip-mine') || {}).textContent || ''")
        L = copy(CASES[0][1]); say('no character: craft or vendor only, and the page says what is missing', [w for w, x in (('no box', not L), ('a line on gear', any(y['yours'] for y in L)), ('the page says "%s"' % note(), 'Run the deep analysis' not in note())) if x], str(L))
        pg.evaluate("async d => { const db = await claude.use('db'); await db.doc('data/users/me/dashboard/characters/tester').set(d); await db.doc('data/users/me/dashboard/characters/sample').set(Object.assign({}, d, { sample: true, name: 'Sample' })); }", doc); pg.wait_for_timeout(1500)
        say('the page names whose gear it is', [] if note() == 'Compare it with what Tester wears' else [note()])
        calls = {}
        for name, text, v, want, never in CASES:
            ans.update(v=v, asked=0, key='', slots=[]); L = copy(text, 14 if A.real else 1.6, 60); last = L[-1] if L else {}; line = (last.get('yours', '') + ' / ' + last.get('gain', '')) if last.get('yours') else ''; why = []; calls[name] = last.get('title')
            if A.real: say(name, ['no box'] if not L else [], ' >> '.join('%s%s [%s]' % ('late ' if x['late'] == 'true' else '', x['title'], x['yours'] + ' ' + x['gain']) for x in L)); continue
            if not L: why.append('no box')
            if want and not re.search(want, line): why.append('it says "%s"' % line)
            if not want and any(x['yours'] for x in L): why.append('it says "%s", and there is nothing to say' % line)
            if never and re.search(never, line): why.append('it may not say ' + never)
            if name in ('junk', 'not identified') and ans['asked']: why.append('Path of Building was started for nothing')
            if any(x['yours'].startswith('Better') and 'stimate' in x['gain'] for x in L): why.append('an estimate is said as a fact')
            if any(x['late'] == 'false' for x in L[1:]) and [x['late'] for x in L].count('false') > 2: why.append('the box came up more than twice')
            if errs: why.append('script error: ' + errs[0]); errs.clear()
            say(name, why, ' >> '.join('%s [%s]' % (x['title'], x['yours'] + ' ' + x['gain']) for x in L))
        if not A.real:
            ans.update(v=M(9, 7), asked=0, key='', slots=[]); pg.evaluate("document.querySelector('.cr .clip-mine input').click()"); L = copy(ring('Kind Loop', *GOOD)); say('switched off: nothing said, nothing measured', [w for w, x in (('a line', any(y['yours'] for y in L)), ('measured', ans['asked'])) if x], str(L))
            t = [x['title'].split(':')[0] for x in L if x['kind'] != 'wait'][-1:]; say('craft or vendor is the same with it off', [] if t and t[0] == (calls[CASES[0][0]] or '').split(':')[0] else ['%s and %s' % (t, calls[CASES[0][0]])])
            pg.evaluate("document.querySelector('.cr .clip-mine input').click()")
            pg.evaluate("openChar('sample')"); pg.wait_for_timeout(1200); L = copy(ring('Lone Loop', *GOOD)); say('the sample is on the screen: nothing is held against it, and it stays open', [w for w, x in (('a line', any(y['yours'] for y in L)), ('another one was opened', pg.evaluate('activeChar()') != 'sample')) if x], str(L))
            pg.evaluate("showView('craft')"); L = copy(ring('Moss Loop', *GOOD)); say('back on Crafting: the analysed one again', [] if L and L[-1]['yours'] else ['no line'], str(L))
            # two at once: the answer to the first never shows under the second
            ans.update(v=M(9, 7), asked=0, key='', slots=[]); n0 = len(boxes()); open(clip, 'w').write(ring('Nigh Loop', *GOOD)); pg.wait_for_timeout(450); L = copy(CASES[7][1].replace('Hale', 'Oak')); say('a second copy right after: no line of the first one on it', ['a line on junk'] if any(x['yours'] for x in L if 'Oak' in x['title']) else [], str(L))
        b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'the line on your own gear holds'); sys.exit(bool(bad))
