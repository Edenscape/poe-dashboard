#!/usr/bin/env python3
"""test_rough.py: the rough price of a gear step on Upgrades (roughOf in src/guide.js, crWorth in src/craft_app.js), through the real page on the invented
sample build. About a minute.

  python3 -X utf8 local/tools/known/test_rough.py [--show] [--shots FOLDER]

Held to: every step measured as a whole item has one, always as a range; the crafting page says the same of the same item; it neither opens that page nor
saves anything; it changes no order and no total; a price noted there moves it; a price typed takes its place; who does not trade sees none.
Prices are the copy in prices.json. Needs what test_advice.py needs. Works on a copy."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..', '..'); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--shots', default=''); A = A.parse_args()
bad = 0
def say(ok, what, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + what + (': ' + str(more)[:600] if more != '' and (A.show or not ok) else ''), flush=True)
RANGE = re.compile(r'^(under 10 c|over 150 div|about [\d.]+ (c|div)|[\d.]+( c)? to [\d.]+ (c|div))$')
tmp = tempfile.mkdtemp(prefix='rough-'); srv = None
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(REPO, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    doc = json.load(open(os.path.join(REPO, 'local', 'data', 'sample.json'), encoding='utf-8')); doc.update(sample=False, name='Tester')
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1536, height=900)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        def opened():
            pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000)
            pg.evaluate("async d => { const db = await claude.use('db'); await db.doc('data/users/me/dashboard/characters/tester').set(d); }", doc); pg.wait_for_timeout(1000); pg.evaluate("openChar('tester'); selectTab('upgrades')"); pg.wait_for_timeout(5000)
        ROWS = "() => [...document.querySelectorAll('.ul-r')].map(e => [Number(e.dataset.rank) || 0, (e.querySelector('small') || {}).textContent || '', e.querySelector('.ul-c').textContent])"
        ALL = "async () => { const o = {}; for (const d of rowsOf('c_upgrades')) { const P = isGearRow(d) && piecesOf(d); if (!P) continue; const r = await roughOf(d); o[d.rank] = { slot: d.slot, base: await slotBase(d.slot), by: P.by, L: r && r.L, main: r && r.main }; } return o; }"
        PLAN = "() => { const P = budgetPlan(); return [P.pick.map(x => [x.d.rank, x.div]), P.rest.map(x => [x.d.rank, x.div]), P.pick.reduce((s, x) => s + x.div, 0)]; }"
        pg.add_init_script("window.__writes = []; const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { window.__writes.push(k); return _s.call(this, k, v); };")
        opened(); R = pg.evaluate(ALL); rows = pg.evaluate(ROWS)
        say(len(R) >= 6 and all(r['main'] and RANGE.match(r['main']) for r in R.values()), 'every whole item has a range (%d steps)' % len(R), {k: r['main'] for k, r in R.items()})
        say(all(r['L'][i][1][0] <= r['L'][i + 1][1][0] for r in R.values() for i in range(len(r['L']) - 1)), 'a better one is never cheaper', {k: [x[1][0] for x in r['L']] for k, r in R.items()})
        say(all((', estimate ' + R[str(k)]['main'] in t) if str(k) in R else 'estimate' not in t for k, t, _ in rows) and any('estimate' in t for _, t, _ in rows), 'the list says it on those steps and no other', rows)
        say(not pg.evaluate("!!document.querySelector('#craft .cr')") and 'poe2craft.v1' not in pg.evaluate('window.__writes'), 'the crafting page stays shut and nothing of it is saved', pg.evaluate('window.__writes'))
        k4 = next(k for k, r in R.items() if len(r['L']) > 1); pg.evaluate("k => document.querySelector(`.ul-r[data-rank=\"${k}\"]`).click()", k4); pg.wait_for_timeout(600)
        card = pg.evaluate("() => { const c = document.querySelector('#sec-upside .upc') || document.querySelector('.up-first'); return [c.querySelector('.gt-cost').textContent, c.querySelector('.gt-cost').title, (c.querySelector('.rough-l') || {}).textContent]; }")
        say(card[0] == 'Estimate ' + R[k4]['main'] and 'Not a listing' in card[1] and 'estimates and not listings' in (card[2] or '') and ('for any of them' in card[2] or card[2].count(' for a') == len(R[k4]['L'])), 'the card says it is an estimate, and its fold speaks of each grade', card)
        if A.shots: pg.screenshot(path=os.path.join(A.shots, 'rough.png'))
        t = pg.evaluate("k => (aqFollow('how much is it', { d: rowsOf('c_upgrades').find(x => Number(x.rank) === Number(k)) }) || {}).say", k4); say('an estimate and not a listing' in (t or '') and not re.search(r'[.] [a-z]', t), 'the Ask box says it in whole sentences', t)
        before = pg.evaluate(PLAN); pg.evaluate("window.crWorth = null"); say(pg.evaluate(PLAN) == before, 'Best buys has the same order and total without it', before)
        # the same item on the crafting page
        opened(); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1500); off = []
        for k, r in R.items():
            g, (v, lo, hi) = r['L'][-1]; lines = dict(r['by'])[g]; text = '\n'.join(['Rarity: Rare', 'Known Price ' + k, r['base'], '--------', 'Item Level: 82', '--------'] + lines)
            pg.evaluate("t => document.querySelector('#craft .cr').__crClip(t, () => {})", text); pg.wait_for_timeout(900); t = pg.evaluate("document.querySelector('#craft .cr').textContent"); m = 'at least ' + lo
            if v >= 1 and m not in t: off.append((k, m))
        say(not off, 'the crafting page names the same low end for the same item', off)
        # a sale he noted moves it, like every estimate; then a typed price; then no trade
        opened(); k1 = max(R, key=lambda k: R[k]['L'][-1][1][0]); slot = R[k1]['base']
        moved = pg.evaluate("""async ([base, lines]) => { const a = await crWorth(base, lines), S = JSON.parse(localStorage.getItem('poe2craft.v1') || '{}'), lg = dash.data('cr_prices').data.league, slug = /Focus/.test(base) ? 'Foci' : 'Wands';
          const w = [1, 2, 3].map((i) => ({ s: slug, t: [{ fam: 'x' + i, maxTier: 1 }, { fam: 'y', maxTier: 1 }], d: a[0] * 3, raw: a[0], at: Date.now() - i, lg, src: 'sold', name: 'Known ' + i })); localStorage.setItem('poe2craft.v1', JSON.stringify(Object.assign(S, { book: w })));
          const b = await crWorth(base, lines); localStorage.removeItem('poe2craft.v1'); return [a[0], b[0]]; }""", [R[k1]['base'], R[k1]['L'] and dict(R[k1]['by'])[R[k1]['L'][-1][0]]])
        say(moved[1] > moved[0] * 1.3, 'sales noted at three times the estimate lift it', moved)
        pg.evaluate("async k => { const d = rowsOf('c_upgrades').find(x => Number(x.rank) === Number(k)); await (await userDoc('prices')).set({ [buyKey(d)]: 7.5 }); }", k4); pg.wait_for_timeout(1500); pg.evaluate("dash.draw('up_list')"); pg.wait_for_timeout(800); row = next(r for r in pg.evaluate(ROWS) if str(r[0]) == k4)
        say('estimate' not in row[1] and '7.5' in row[2], 'a price typed takes its place', row)
        pg.evaluate("setTrade(true)"); pg.wait_for_timeout(1500); nt = pg.evaluate("noTrade()"); pg.evaluate("dash.draw('up_list')"); pg.wait_for_timeout(800)
        say(nt and not any('estimate' in t for _, t, _ in pg.evaluate(ROWS)), 'who does not trade sees none', [nt, pg.evaluate(ROWS)])
        say(not errs, 'no script error', errs); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'every check holds'); sys.exit(bool(bad))
