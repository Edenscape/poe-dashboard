#!/usr/bin/env python3
"""test_advice.py: known drops through the real crafting page, each held to the call it should get (drops.js). About two minutes.

  python3 -X utf8 local/tools/known/test_advice.py [--today] [--show] [--only WORD] [--repo FOLDER]

Prices are the copy in prices.json, so a wrong call comes from a change to the rules and not from tonight's prices. --today uses the current
ones instead: a call that only fails there is a close one that the market moved. Needs Go, Node and terser, Python with playwright and Chromium.
Works on a copy; nothing in the repository is changed."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); A = argparse.ArgumentParser(); A.add_argument('--today', action='store_true'); A.add_argument('--show', action='store_true'); A.add_argument('--only', default=''); A.add_argument('--repo', default=os.path.join(HERE, '..', '..', '..')); A = A.parse_args()
JS = """const D = require(process.argv[1]), C = require(process.argv[2]), f = require('fs'), J = n => JSON.parse(f.readFileSync(process.argv[3] + '/local/data/' + n + '.json', 'utf8')), T = {};
for (const b of C.createEngine(J('cr_index'), J('cr_prices')).filterBases()) T[b.slug] = b; const rx = r => r ? r.source : null;
console.log(JSON.stringify(D.map((d, i) => ({ name: d.name, call: d.call, never: rx(d.never), says: rx(d.says), notpage: rx(d.notpage), good: rx(d.good), step: rx(d.step), then: d.then, same: d.same, first: d.first && d.first.join('\\n'), text: d.text.map(l => l === '%NAME%' ? 'Known Drop ' + String.fromCharCode(65 + Math.floor(i / 26), 97 + i % 26) : l.replace(/^(@@?)(\\w+)$/, (_, a, s) => T[s][a === '@' ? 't1' : 't2'][0])).join('\\n') }))))"""
def kind(title):   # the first words of the answer, as one of the calls in drops.js
    t = title.split(':')[0].lower()
    return next((k for w, k in (('gamble', 'Gamble'), ('long shot', 'Gamble'), ('maybe', 'Gamble'), ('worth a look', 'Gamble'), ('then sell', 'Sell'), ('check price', 'Sell'), ('sell', 'Sell'), ('vendor', 'Vendor'), ('blank', 'Blank'), ('worth it', 'Craft'), ('craft', 'Craft')) if w in t), title or 'no answer')
bad = 0; tmp = tempfile.mkdtemp(prefix='advice-'); srv = None
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(A.repo, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web'))
    if not A.today: shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    drops = json.loads(subprocess.run(['node', '-e', JS, os.path.join(HERE, 'drops.js'), os.path.join(src, 'dashboard', 'craft_engine.js'), src], capture_output=True, text=True, check=True).stdout)
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())   # the app would read tonight's prices over the ones it was built with
        def opened(): pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1500)
        def says(t): return pg.evaluate("async t => { await document.querySelector('#craft .cr').__crClip(t, () => {}); return ['#triage h3', '#verdict'].map(q => (document.querySelector('#craft .cr ' + q) || {}).textContent || '').join(': '); }", t)
        opened(); same = {}
        for d in drops:
            if A.only.lower() not in d['name'].lower(): continue
            r = pg.evaluate("async t => { let s = null; const a = await document.querySelector('#craft .cr').__crClip(t, x => { s = x; }); return Object.assign({ first: (s && s.kind !== 'wait' && s.title) || '', head: (document.querySelector('#craft .cr #triage h3') || {}).textContent || '', lead: (document.querySelector('#craft .cr #results .top1 .plan-t') || {}).textContent || '' }, a || s || {}); }", d['text']); k = kind(r.get('title', '')); page = pg.evaluate("['#triage','#verdict','#reroll .tri-head'].map(q => (document.querySelector('#craft .cr ' + q) || {}).textContent || '').join(' ')"); all_ = ' '.join([str(r.get(x) or '') for x in ('title', 'step', 'add', 'odds', 'text')] + (r.get('goal') or [])); why = []
            if k not in d['call']: why.append('says %s, and it should say %s' % (k, ' or '.join(d['call'])))
            if d['never'] and re.search(d['never'], all_): why.append('it may not mention ' + d['never'])
            # the box over the game and the page are one answer: the same call, never taken back once shown, and no "Do this" under a Vendor
            if kind(r.get('head', '').replace('Check its', 'Check').replace('Look up its', 'Check').replace('Craft it to sell', 'Craft')) != k: why.append('the page says "%s" and the box says "%s"' % (r.get('head'), r.get('title')))
            if r.get('first') and kind(r['first']) != k: why.append('the box first said "%s", then "%s"' % (r['first'], r.get('title')))
            if k in ('Vendor', 'Sell') and r.get('lead') == 'Do this' and 'Fill' not in r.get('title', ''): why.append('it says %s over a plan headed "Do this"' % k)
            if d['notpage'] and re.search(d['notpage'], page): why.append('the page may not mention ' + d['notpage'])
            if d['good'] and not re.search(d['good'], str(r.get('good') or '')): why.append('its good mods read "%s"' % r.get('good'))
            # a goal of any good mod is met by the step that lands one, so it is never less likely than that step
            m1, m2 = re.search(r'([\d.]+)% to hit', r.get('odds') or ''), re.search(r'or similar \(([\d.]+)%\)', str(r.get('goal') or ''))
            if m1 and m2 and float(m2[1]) < float(m1[1]): why.append('the goal (%s%%) is less likely than its first step (%s%%)' % (m2[1], m1[1]))
            if 'Putrefaction' in all_ + page: why.append('it recommends Omen of Putrefaction')
            if 'good mod' in all_: why.append('the box says good mod and does not name it')
            if d['says'] and not re.search(d['says'], all_): why.append('it does not mention ' + d['says'].replace('\\', ''))
            if d.get('then'):   # the step is taken, and what it did was certain: the plan goes on
                if not re.search(d['step'], r.get('step') or ''): why.append('its first step is %s, not %s' % (r.get('step'), d['step']))
                L = d['text'].replace('Rarity: Magic\n', 'Rarity: Rare\nKnown Step\n') + '\n' + d['then']
                n = pg.evaluate("async t => { const a = await document.querySelector('#craft .cr').__crClip(t, () => {}); return Object.assign({ head: (document.querySelector('#craft .cr #triage h3') || {}).textContent || '' }, a || {}); }", L)
                if kind(n.get('title', '')) != 'Craft' or n.get('head') != 'Keep going': why.append('after that step it says "%s" (the page: "%s")' % (n.get('title'), n.get('head')))
            if d.get('same'):
                m = re.search(r'([\d.]+)% chance', page); same.setdefault(d['same'], []).append((k, float(m.group(1)) if m else 0)); L = same[d['same']]
                if len({x[0] for x in L}) > 1 or max(x[1] for x in L) - min(x[1] for x in L) > 3: why.append('these are worth the same, and they read ' + ', '.join('%s %g%%' % x for x in L))
            if d.get('first'):   # on a fresh page each: alone, and with the other item copied before it
                opened(); alone = says(d['text']); opened(); says(d['first']); after = says(d['text'])
                if alone != after: why.append('alone it says "%s", after another item "%s"' % (alone[:150], after[:150]))
            if errs: why.append('script error: ' + errs[0]); errs.clear()
            bad += bool(why); print(('WRONG ' if why else 'ok    ') + d['name'] + (': ' + '; '.join(why) if why else ''), flush=True)
            if A.show or why: print('        ' + all_[:330], flush=True)
        # crafts follow themselves (1 Jan 2027): any other drop gets its full answer, and a copy of a crafted item goes on with its own craft, also after the app was closed.
        # And a step costs the same in the box as on the page, in the same currency
        by = lambda w: next(d['text'] for d in drops if d['name'].startswith(w)); clip = "async t => await document.querySelector('#craft .cr').__crClip(t, () => {}) || {}"
        if not A.only or A.only.lower() in 'while following':
            why = []; say = lambda t: pg.evaluate(clip, t); head = lambda: pg.evaluate("document.querySelector('#craft .cr #triage h3').textContent"); wait = lambda: pg.wait_for_function("!/^(|Working.*)$/.test((document.querySelector('#craft .cr #triage h3') || {}).textContent || '') && !document.querySelector('#craft .cr #btn-plan').disabled", timeout=60000)
            opened(); r = say(by('boots, best base')); page = pg.evaluate("document.querySelector('#craft .cr #results .top1 .moves').textContent"); m = re.search(r'to hit \u00b7 ([\d.]+ \w+)', r.get('odds', ''))
            if not m or m.group(1) not in page: why.append('the box says the step costs %s, the page "%s"' % (m and m.group(1), page[-40:].strip()))
            ring = by('ring: high life and Fire'); one = ring + '\n+130 to maximum Mana'; two = one + '\n+9 to Dexterity'
            say(ring); first = say(one)
            if 'step 2' not in first.get('title', '') or head() != 'Keep going': why.append('the first step is not followed: "%s"' % first.get('title'))
            for w in ('magic boots: a high', 'ring: low mana', 'ring: one good mod', 'white ring, high level'):   # the calls of drops.js, as on a page with no craft
                r = pg.evaluate("async t => { let s = null; const a = await document.querySelector('#craft .cr').__crClip(t, x => { s = x; }); return a || s || {}; }", by(w))
                k = next(d['call'] for d in drops if d['name'].startswith(w))
                if kind(r.get('title', '')) not in k or 'step' in r.get('title', ''): why.append('beside a craft it says "%s" of %s, not %s' % (r.get('title'), w, ' or '.join(k)))
            r = say(one)
            if (r.get('title'), r.get('step')) != (first.get('title'), first.get('step')): why.append('back on the craft it says "%s", not "%s"' % (r.get('title'), first.get('title')))
            pg.wait_for_timeout(600); opened(); wait()
            if head() != 'Keep going': why.append('opened again the craft reads "%s"' % head())
            say(by('ring: one good mod')); pg.wait_for_timeout(600); opened(); wait(); r = say(two)
            if 'step 3' not in r.get('title', ''): why.append('the next step after the app was closed reads "%s"' % r.get('title'))
            pg.evaluate("document.querySelector('#craft .cr #trk-stop').click()"); say(by('ring: one good mod')); r = say(two)
            if 'step' in r.get('title', ''): why.append('a stopped craft came back: "%s"' % r.get('title'))
            # copies one right after the other: the newest has the page and its own answer, and a craft's step is taken whatever comes after it
            fast = "async ([L, g]) => { const f = document.querySelector('#craft .cr').__crClip, P = []; for (const t of L) { P.push(f(t, () => {})); await new Promise(r => setTimeout(r, g)); } return (await Promise.all(P)).map(a => (a || {}).title || ''); }"; gamble = by('ring: one good mod'); boots = by('boots, best base')
            for gap in (150, 1000):
                for L in ([gamble, boots], [gamble, two], [two, gamble]):
                    say(ring); say(one); r = pg.evaluate(fast, [L, gap]); nm = [t.split('\n')[2] for t in L]
                    if pg.input_value('#item-text').strip() != L[-1].strip() or nm[-1] not in r[-1]: why.append('%s copied %d ms after %s: the box says "%s"' % (nm[1], gap, nm[0], r[-1]))
                    if two in L and 'step' not in r[L.index(two)]: why.append('a craft\'s step was lost beside a quick copy: "%s"' % r[L.index(two)])
                    if pg.evaluate("!document.querySelector('#craft .cr #trk-stop').offsetParent"): say(two)
                    pg.evaluate("document.querySelector('#craft .cr #trk-stop').click()")
            # a goal picked by hand stays on the page, also when two drops come one right after the other
            pg.evaluate("document.querySelector('#craft .cr #btn-high').click()"); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('#craft .cr [data-hiplan]').click()"); pg.wait_for_timeout(1500); wait(); pg.evaluate("document.querySelector('#craft .cr .trk-start').click()"); mine = pg.input_value('#item-text')
            pg.evaluate("async ([a, b]) => { const f = document.querySelector('#craft .cr').__crClip, p = f(a, () => {}); await new Promise(r => setTimeout(r, 300)); await f(b, () => {}); await p; }", [by('boots, best base'), by('ring: one good mod')]); pg.wait_for_timeout(500); wait()
            if pg.input_value('#item-text').strip() != mine.strip(): why.append('a drop took the place of the goal')
            if errs: why.append('script error: ' + errs[0]); errs.clear()
            bad += bool(why); print(('WRONG ' if why else 'ok    ') + 'crafts that follow themselves' + (': ' + '; '.join(why) if why else ''), flush=True)
        b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d calls are wrong' % bad if bad else 'every known drop gets the right call'); sys.exit(bool(bad))
