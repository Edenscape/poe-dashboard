#!/usr/bin/env python3
"""test_pace.py: currency per hour at the player's own minutes a map, through the real Strats pages. About a minute.

  python3 -X utf8 local/tools/known/test_pace.py [--show] [--shots FOLDER] [--repo FOLDER]

Held to: with nothing typed every figure is the reported one; typed, only a farm whose income follows the maps run is scaled, by the known sum (divines a
map times maps an hour), the others say as reported and why; it is kept over a reload, a wrong entry changes nothing, and emptying it brings the page back.
The figures are made up here. Needs what test_advice.py needs. Works on a copy."""
import argparse, json, os, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--shots', default=''); A.add_argument('--repo', default=os.path.join(HERE, '..', '..', '..')); A = A.parse_args()
bad = 0
def say(ok, what, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + what + (': ' + str(more)[:600] if more != '' and (A.show or not ok) else ''), flush=True)
F = {k: dict(lo=a, mid=m, hi=b, n=2, note='', r=[['A run', 'v'], ['Another run', 'f']]) for k, (a, m, b) in dict(ritual=(20, 40, 48), breach=(3, 25, 52), abyss=(3, 20, 27), boss=(3, 30, 45), exped=(5, 10, 48), essence=(5, 9, 9), cleansed=(34, 34, 34),
     trial=(16, 21, 23), genesis=(13, 25, 52), grand=(25, 39, 53), farm=(30, 35, 40), rush=(5, 10, 13)).items()}
MAP = dict(ritual=[2, 5, 4, 2, 2], breach=[.3, 3.9, 2.8, 2, 3], abyss=[.3, 3.3, 2.4, 2, 2], essence=[.05, .09, .07, 2, 2], cleansed=[1.7, 1.7, 1.7, 1, 1], genesis=[1.3, 3.9, 2.8, 2, 3], grand=[2.7, 5.6, 4.2, 2, 2])
tmp = tempfile.mkdtemp(prefix='pace-'); srv = None
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(A.repo, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); cp = os.path.join(src, 'local', 'data', 'cr_prices.json'); px = json.load(open(cp, encoding='utf-8'))
    px['earn'] = dict(px['earn'], farms=F, map=MAP); json.dump(px, open(cp, 'w', encoding='utf-8'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        def page(w=1400, h=950, look='dark', ctx=None):
            c = ctx or b.new_context(viewport=dict(width=w, height=h), color_scheme=look); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
            pg.goto(url); pg.wait_for_selector('[data-go=strats]', state='attached'); pg.wait_for_timeout(3000); strats(pg); return pg
        def strats(pg): pg.evaluate("document.querySelector('[data-go=strats]').click()"); pg.wait_for_timeout(500); back = pg.locator('.fm-back'); back.count() and back.first.click(); pg.wait_for_timeout(300)
        LIST = "() => Object.fromEntries([...document.querySelectorAll('.fm-r')].map(r => [r.dataset.farm, r.querySelector('.fm-v').innerText.replace(/\\s+/g, ' ').trim()]))"
        order = lambda pg: pg.evaluate("[...document.querySelectorAll('.fm-g')[0].querySelectorAll('.fm-r')].map(r => r.dataset.farm)")
        def put(pg, v): pg.fill('#fm-pace', v); pg.press('#fm-pace', 'Enter'); pg.wait_for_timeout(300)
        note = lambda pg: pg.inner_text('#fm-pace-say')
        def shot(pg, n): A.shots and pg.screenshot(path=os.path.join(A.shots, n + '.png'))
        c0 = b.new_context(); pg = c0.new_page(); pg.goto(url); pg.wait_for_timeout(2500); pg.evaluate("saveSettings({ tour: { home: 1, char: 1 } })"); pg.wait_for_timeout(500); c0.close()   # the tour of a first visit walks to another page
        pg = page(); L0 = pg.evaluate(LIST); O0 = order(pg); shot(pg, 'empty')
        say(L0['ritual'] == '20 to 48' and L0['cleansed'] == 'about 34' and L0['boss'] == '3 to 45' and not any('reported' in v for v in L0.values()), 'nothing typed: the figures as reported', L0)
        heads = pg.evaluate("[...document.querySelectorAll('.fm-g h2')].map(x => x.textContent)"); say(heads[:2] == ['In mapsDivines an hour', 'Outside maps'], 'and the headings as they were', heads)
        put(pg, '6'); L = pg.evaluate(LIST); shot(pg, 'typed')
        say(L['ritual'] == '20 to 50' and L['breach'] == '3 to 39' and L['grand'] == '27 to 56' and L['cleansed'] == 'about 17' and L['essence'] == 'about 1', '6 minutes a map: what a map made, ten times', L)
        say(L['boss'] == '3 to 45 as reported' and L['exped'] == '5 to 48 as reported' and L['temple'] == L0['temple'] and L['trial'] == L0['trial'], 'bosses, a farm whose reports give no pace, the Temple and the Trial are not scaled, and say so', L)
        say(order(pg)[:3] == ['grand', 'ritual', 'boss'] and order(pg) != O0, 'the order follows the figures shown', (O0, order(pg)))
        about = pg.evaluate("document.querySelector('[data-s=own]').textContent"); say('estimate' in about and 'Bosses and Citadels: it follows the bosses' in about and 'Expedition: too few' in about, 'About these figures says what is an estimate and what is not scaled', about)
        say('10 maps an hour' in note(pg), 'the field says how many maps an hour that is', note(pg))
        for wrong in ('0', 'abc', '-5', '90', '1e1'):
            put(pg, wrong); say(pg.evaluate(LIST) == L and 'from 1 to 60' in note(pg), 'a wrong entry (%s) changes nothing and says so' % wrong, note(pg))
        pg.evaluate("StratsKit.open('breach')"); pg.wait_for_timeout(300); h = pg.inner_text('.fm-he'); say('3 to 39' in h and 'at your pace, estimated' in h, 'the farm\'s own page has the same figure', h); shot(pg, 'farm')
        t = pg.evaluate("document.querySelector('#strat-maps [data-s=earn]').textContent"); say('0.3 to 3.9 div a map in the 2 of 3 reports that give their pace, times your 10 maps an hour' in t and 'A run' in t, 'Who made what shows the sum and the reports as given', t)
        pg.evaluate("StratsKit.open('breach'); document.querySelectorAll('.fm-seg button')[1].click()"); pg.wait_for_timeout(300); g = pg.evaluate("document.querySelector('#strat-genesis [data-s=earn]').textContent"); say('At your pace, an hour13 to 39' in g, 'so does its second part', g)
        pg.evaluate("StratsKit.open('boss')"); pg.wait_for_timeout(300); h = pg.inner_text('.fm-he'); t = pg.evaluate("document.querySelector('#strat-maps [data-s=earn]').textContent"); say('3 to 45' in h and 'reported an hour' in h and 'not at your pace' in t, 'bosses: as reported, and why', (h, t))
        pg.evaluate("StratsKit.open('temple')"); pg.wait_for_timeout(300); t = pg.evaluate("document.querySelector('#strat-temple [data-s=earn]').textContent"); say('Reported, an hour' in t and 'temple runs, not maps' in t, 'the Temple: as reported, and why', t)
        pg.evaluate("showView('home')"); pg.wait_for_timeout(400); home = lambda: pg.evaluate("document.querySelector('[data-draw=desk_farm]').innerText"); say('27 to 56 div an hour at your pace' in home(), 'Home names the same farm and figure', home())
        pg = page(ctx=pg.context); say(pg.input_value('#fm-pace') == '6' and pg.evaluate(LIST) == L, 'opened again: it is kept', pg.input_value('#fm-pace'))
        put(pg, '7,5'); say(pg.input_value('#fm-pace') == '7.5' and '8 maps an hour' in note(pg) and pg.evaluate(LIST)['ritual'] == '16 to 40', 'a comma is read as a point', pg.evaluate(LIST))
        put(pg, '60'); say(pg.evaluate(LIST)['essence'] == 'under 1', 'next to nothing is under 1, not 0', pg.evaluate(LIST)['essence'])
        pg.fill('#fm-pace', '12'); pg.wait_for_timeout(1000); say(pg.evaluate(LIST)['ritual'] == '10 to 25', 'it follows the typing, with no Enter', pg.evaluate(LIST)['ritual'])
        put(pg, ''); say(pg.evaluate(LIST) == L0 and order(pg) == O0 and pg.evaluate("localStorage.getItem('strats-pace')") is None and pg.evaluate("document.querySelector('[data-s=own]').hidden"), 'emptied: the page is as it was', pg.evaluate(LIST))
        pg = page(ctx=pg.context); say(pg.evaluate(LIST) == L0, 'and stays so', pg.evaluate(LIST))
        # prices from before the sums a map were in them: the page's own stand in
        del px['earn']['map']; c2 = b.new_context(viewport=dict(width=393, height=852), color_scheme='light', has_touch=True, device_scale_factor=2)
        c2.route('**/raw.githubusercontent.com/**cr_prices.json*', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(dict(px, fetchedAt='2099-01-01T00:00:00Z'))))
        pg = c2.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.goto(url); pg.wait_for_selector('[data-go=strats]', state='attached'); pg.wait_for_timeout(3000); strats(pg); put(pg, '6'); L = pg.evaluate(LIST); shot(pg, 'phone')
        say(L['cleansed'] == 'about 17' and L['ritual'] not in (L0['ritual'], ''), 'prices with no sums a map yet: it still works', L); w = pg.evaluate("document.documentElement.scrollWidth"); say(w <= 393, 'a phone: nothing off the side', w)
        if A.shots:
            pg.evaluate("StratsKit.open('breach')"); pg.wait_for_timeout(400); shot(pg, 'phone-farm')
            for n, w, h, look in (('light', 1400, 950, 'light'), ('laptop', 1536, 730, 'dark'), ('wide', 1920, 950, 'dark'), ('window', 1000, 800, 'dark')): pg = page(w, h, look); put(pg, '6'); shot(pg, n)
            pg.evaluate("showView('home')"); pg.wait_for_timeout(500); shot(pg, 'home')
        say(not errs, 'no script error', errs); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'every check holds'); sys.exit(bool(bad))
