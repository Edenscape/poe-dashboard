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
console.log(JSON.stringify(D.map((d, i) => ({ name: d.name, call: d.call, never: rx(d.never), says: rx(d.says), step: rx(d.step), then: d.then, same: d.same, first: d.first && d.first.join('\\n'), text: d.text.map(l => l === '%NAME%' ? 'Known Drop ' + String.fromCharCode(65 + i) : l.replace(/^(@@?)(\\w+)$/, (_, a, s) => T[s][a === '@' ? 't1' : 't2'][0])).join('\\n') }))))"""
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
            r = pg.evaluate("async t => { let s = null; const a = await document.querySelector('#craft .cr').__crClip(t, x => { s = x; }); return Object.assign({ first: (s && s.kind !== 'wait' && s.title) || '', head: (document.querySelector('#craft .cr #triage h3') || {}).textContent || '', lead: (document.querySelector('#craft .cr #results .top1 .plan-t') || {}).textContent || '' }, a || s || {}); }", d['text']); k = kind(r.get('title', '')); page = pg.evaluate("['#triage','#verdict','#reroll .tri-head'].map(q => (document.querySelector('#craft .cr ' + q) || {}).textContent || '').join(' ')"); all_ = ' '.join(str(r.get(x) or '') for x in ('title', 'step', 'add', 'text')); why = []
            if k not in d['call']: why.append('says %s, and it should say %s' % (k, ' or '.join(d['call'])))
            if d['never'] and re.search(d['never'], all_): why.append('it may not mention ' + d['never'])
            # the box over the game and the page are one answer: the same call, never taken back once shown, and no "Do this" under a Vendor
            if kind(r.get('head', '').replace('Check its', 'Check').replace('Look up its', 'Check').replace('Craft it to sell', 'Craft')) != k: why.append('the page says "%s" and the box says "%s"' % (r.get('head'), r.get('title')))
            if r.get('first') and kind(r['first']) != k: why.append('the box first said "%s", then "%s"' % (r['first'], r.get('title')))
            if k in ('Vendor', 'Sell') and r.get('lead') == 'Do this' and 'Fill' not in r.get('title', ''): why.append('it says %s over a plan headed "Do this"' % k)
            if 'Putrefaction' in all_ + page: why.append('it recommends Omen of Putrefaction')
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
        # while a craft is followed step by step the box only takes a quick look at another drop (1 Jan 2027): it may not call one Vendor that the full plan would
        # craft, nor take a white one of the same base for the next step. And a step costs the same in the box as on the page, in the same currency
        by = lambda w: next(d['text'] for d in drops if d['name'].startswith(w)); clip = "async t => await document.querySelector('#craft .cr').__crClip(t, () => {}) || {}"
        if not A.only or A.only.lower() in 'while following':
            opened(); r = pg.evaluate(clip, by('boots, best base')); why = []; page = pg.evaluate("document.querySelector('#craft .cr #results .top1 .moves').textContent"); m = re.search(r'to hit, ([\d.]+ \w+)', r.get('text', ''))
            if not m or m.group(1) not in page: why.append('the box says the step costs %s, the page "%s"' % (m and m.group(1), page[-40:].strip()))
            pg.evaluate(clip, by('ring: high life and Fire')); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('#craft .cr .trk-start').click()"); pg.wait_for_timeout(500); mine = pg.input_value('#item-text')
            for w in ('magic boots: a high', 'magic ring: high life', 'ring: one good mod'):
                r = pg.evaluate(clip, by(w))
                if kind(r.get('title', '')) == 'Vendor': why.append('while a craft is followed it says "%s" of %s' % (r['title'], w))
            r = pg.evaluate(clip, by('ring: low mana'))
            if kind(r.get('title', '')) != 'Vendor': why.append('while a craft is followed all low rolls is "%s"' % r.get('title'))
            r = pg.evaluate(clip, by('white ring, high level'))
            if pg.input_value('#item-text') != mine: why.append('a white ring took the place of the rare being crafted: "%s"' % r.get('title'))
            bad += bool(why); print(('WRONG ' if why else 'ok    ') + 'another drop while following' + (': ' + '; '.join(why) if why else ''), flush=True)
        b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d calls are wrong' % bad if bad else 'every known drop gets the right call'); sys.exit(bool(bad))
