#!/usr/bin/env python3
"""test_saving.py: nothing the player saved is lost, and a save that failed says so, through the real page of the app (src/settings.js, local/runtime.js, app/server.go). About two minutes.

  python3 -X utf8 local/tools/known/test_saving.py

Every case was a fault found by the review of 1 Jan 2027: a second device's ticks written over, "Done" over a save that was refused, a restore that failed without a word, a damaged
character file that vanished, an analysis that went on for a deleted character, and crafts that were in no backup. Since 3 Jan 2027 also what is typed on Strats. Needs what test_advice.py needs. Works on a copy."""
import json, os, shutil, subprocess, sys, tempfile, urllib.parse
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..', '..'); bad = 0
def say(ok, what, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + what + (': ' + str(more)[:500] if not ok else ''), flush=True)
SET, CHARS = 'data/users/me/settings', 'data/users/me/dashboard/characters/'
tmp = tempfile.mkdtemp(prefix='saving-'); srv = None
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(REPO, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    home = os.path.join(tmp, 'h'); env = dict(os.environ, POE2_DASHBOARD_HOME=home, POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o'))
    def serve():
        global srv
        if srv: srv.kill(); srv.wait()
        srv = subprocess.Popen([exe, '--serve'], env=env, stdout=subprocess.PIPE, text=True); return srv.stdout.readline().strip()
    url = serve(); doc = json.load(open(os.path.join(REPO, 'local', 'data', 'sample.json'), encoding='utf-8')); doc.update(sample=False, name='Tester')
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=900)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        def opened(u=None): pg.goto(u or url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000)
        put = lambda path, d: pg.evaluate("async ([p, d]) => { await (await claude.use('db')).doc(p).set(d); }", [path, d])
        disk = lambda path=SET: (pg.evaluate("fetch('/api/store').then(r => r.json())") or {}).get(path)
        refuse = lambda on: pg.evaluate("on => { window.__f = window.__f || window.fetch; window.fetch = on ? (u, o) => (String(u) === '/api/store' && o && o.method === 'POST' && (on === true || o.body.includes(on)) ? Promise.resolve(new Response('{\"error\":\"disk full\"}', { status: 400 })) : window.__f(u, o)) : window.__f; }", on)
        toast = lambda: pg.evaluate("toastMsg"); ticks = lambda s: sorted(k for k, v in ((((s or {}).get('chars') or {}).get('tester') or {}).get('done') or {}).items() if v)
        opened(); put(CHARS + 'tester', doc); pg.wait_for_timeout(800); pg.evaluate("openChar('tester'); selectTab('upgrades')"); pg.wait_for_timeout(2500)
        ups = pg.evaluate("rowsOf('c_upgrades').slice(0, 4).map(doneKey)"); tick = "n => setDone(rowsOf('c_upgrades')[n], true)"
        # ---- two devices
        pg.evaluate(tick, 0); pg.evaluate("async ([p, k]) => { const d = (await claude.use('db')).doc(p), v = (await d.get()).data; v.chars.tester.done[k] = 'x'; v.chars.other = { max_spirit: 120 }; await d.set(v); }", [SET, ups[1]]); pg.wait_for_timeout(500)
        say(pg.evaluate("isDone(rowsOf('c_upgrades')[1])"), 'a tick made on another device shows here, after one made here')
        pg.evaluate(tick, 2); s = disk(); say(ticks(s) == sorted(ups[:3]) and s['chars'].get('other') == {'max_spirit': 120}, 'the next tick here keeps the ones made there', s)
        pg.evaluate("setDone(rowsOf('c_upgrades')[1], false)"); say(ticks(disk()) == sorted([ups[0], ups[2]]), 'a tick taken back is gone, the others stay', disk())
        say(not pg.evaluate("isDone(rowsOf('c_upgrades')[1])") and pg.evaluate("!Object.values(doneMap()).includes(null)"), 'nor is it ticked on the page'); pg.evaluate("saveChar({ done: null }, 'nobody')"); opened(); pg.evaluate("openChar('tester'); selectTab('upgrades')"); pg.wait_for_timeout(2500); say(not pg.evaluate("isDone(rowsOf('c_upgrades')[1])") and pg.evaluate("isDone(rowsOf('c_upgrades')[0])"), 'also after opening it again')
        pg.evaluate("Promise.all([setDone(rowsOf('c_upgrades')[1], true), setDone(rowsOf('c_upgrades')[3], true), saveSettings({ large: true })])"); s = disk(); say(ticks(s) == sorted(ups) and s.get('large') is True, 'three saves at once all arrive', s)
        # ---- done, taken back and done again, one right after the other (2 Jan 2027: the page went on showing it as not done)
        pg.evaluate("setDone(rowsOf('c_upgrades')[2], false)"); [(pg.evaluate("on => setDone(rowsOf('c_upgrades')[2], on)", x), pg.wait_for_timeout(250)) for x in (True, False, True)]; say(pg.evaluate("isDone(rowsOf('c_upgrades')[2])") and ups[2] in ticks(disk()), 'a tick taken back and made again stands, on the page too')
        # ---- settings that could not be read are not written over
        pg.evaluate("async () => { const o = dash.data; dash.data = (id) => (id === 'settings' ? { status: 'error', data: [], message: 'no', columns: [] } : o(id)); try { await saveSettings({ listing: 'online' }); } finally { dash.data = o; } }"); s = disk()
        say(ticks(s) == sorted(ups) and s.get('listing') == 'online', 'a setting changed while the settings could not be read keeps the rest', s)
        # ---- a save that is refused
        pg.evaluate("setDone(rowsOf('c_upgrades')[0], false)"); refuse(True); pg.evaluate("setDone(rowsOf('c_upgrades')[0], true)"); pg.wait_for_timeout(300)
        say('Not saved' in toast() and not pg.evaluate("isDone(rowsOf('c_upgrades')[0])"), 'a tick that could not be saved says so, and is not ticked', toast())
        pg.evaluate("toast(''); toggleGot(rowsOf('c_upgrades')[0])"); pg.wait_for_timeout(300); say('Not saved' in toast(), 'the same for Done on Upgrades', toast())
        say(pg.evaluate("document.querySelector('#set-listing').value = 'any'; document.querySelector('#set-listing').dispatchEvent(new Event('change')); new Promise(r => setTimeout(() => r(setMsg), 300))").startswith('Not saved'), 'and on Settings'); refuse(False)
        # ---- levelling plans, also on two devices
        refuse(False); opened(); plan = pg.evaluate("Object.assign({}, LEVEL_DATA.plans[0], { act: 1, done: {} })")
        put('data/users/me/level_plans', {'plans': {'a': plan}}); opened(); pg.evaluate("showView('level')"); pg.wait_for_timeout(1500)
        pg.evaluate("async ([p, P]) => { const d = (await claude.use('db')).doc(p), v = (await d.get()).data; v.plans.b = P; await d.set(v); }", ['data/users/me/level_plans', plan])
        pg.evaluate("levelPlans.show('a')"); pg.wait_for_timeout(800); pg.evaluate("[...document.querySelectorAll('#view-level button')].find(b => /^Act 1 done$/.test(b.textContent)).click()"); pg.wait_for_timeout(500); v = disk('data/users/me/level_plans')['plans']
        say(sorted(v) == ['a', 'b'] and v['a']['act'] == 2, 'a levelling plan made on another device stays', {k: x.get('act') for k, x in v.items()})
        opened(); pg.evaluate("showView('level')"); pg.wait_for_timeout(1200); pg.evaluate("levelPlans.show('b')"); pg.wait_for_timeout(800); pg.evaluate("[...document.querySelectorAll('#view-level button')].find(b => b.textContent === 'Remove this plan').click()"); pg.wait_for_timeout(600); opened(); pg.evaluate("showView('level')"); pg.wait_for_timeout(1200)
        say(pg.evaluate("Object.keys(levelPlans.doc.plans)") == ['a'], 'a plan that was removed stays away', pg.evaluate("Object.keys(levelPlans.doc.plans)"))
        # ---- a backup holds the crafts, and a restore that fails says what did
        pg.evaluate("localStorage.setItem('poe2craft.v1', JSON.stringify({ book: [{ s: 'Rings', d: 3, at: 1 }] })); selectTab && showView('settings')"); pg.wait_for_timeout(1500)
        pg.evaluate("window.__b = null; localSave = (n, d) => { window.__b = d; }"); press = lambda t: pg.evaluate("t => [...document.querySelectorAll('button')].find(b => b.textContent === t).click()", t)
        press('Save a backup'); pg.wait_for_timeout(500); B = pg.evaluate("window.__b"); say(bool(B) and (B.get('craft') or {}).get('poe2craft.v1', '').find('Rings') > 0, 'a backup holds the crafts and the sale prices', list((B or {}).keys()))
        pick = "b => { pickFile = async () => new File([JSON.stringify(b)], 'b.json'); }"; msg = "document.querySelector('[aria-live=polite]') && [...document.querySelectorAll('p[aria-live=polite]')].map(e => e.textContent).join(' ')"
        pg.evaluate(pick, B); refuse('characters%stester' % '/'); press('Restore a backup'); pg.wait_for_timeout(700); t = pg.evaluate(msg); say('disk full' in t and 'Tester' in t, 'a restore that fails says which character, and why', t); refuse(False)
        pg.evaluate("localStorage.removeItem('poe2craft.v1')"); pg.evaluate(pick, B); press('Restore a backup'); pg.wait_for_timeout(4000)
        say('Rings' in (pg.evaluate("localStorage.getItem('poe2craft.v1')") or ''), 'a restore brings the crafts back'); say('Restored' in (pg.evaluate("document.body.textContent") or ''), 'and says so')
        # ---- what was typed on Strats goes with a backup (3 Jan 2027), and comes back while Strats, which holds it in memory, is open
        KEYS = ['strats-maps', 'strats-genesis', 'strats-pace', 'strats-temple', 'strats-faction', 'strats-first']; strats = lambda: pg.evaluate("K => Object.fromEntries(K.map(k => [k, localStorage.getItem(k)]))", KEYS)
        def typed(pace, n, pts):   # by hand, on the pages themselves: the nth board, faction, tick, goal and Atlas option
            pg.evaluate("showView('strats'); StratsKit.tab('maps')"); pg.fill('#fm-pace', pace); pg.press('#fm-pace', 'Tab')
            pg.evaluate("StratsKit.tab('temple')"); pg.locator('[data-draw=strat_temple] .st-goals button').nth(n).click(); pg.evaluate("StratsKit.tab('league')"); pg.locator('[data-draw=strat_league] .st-goals button').nth(n).click(); pg.locator('[data-draw=strat_league] .lg-c input').nth(n).click()
            pg.evaluate("StratsKit.tab('genesis')"); pg.locator('[data-draw=strat_genesis] .st-goals button').nth(n).click(); pg.evaluate("v => { const r = document.querySelector('[data-draw=strat_genesis] .st-pts input'); r.value = v; r.dispatchEvent(new Event('input')); }", pts)
            pg.evaluate("StratsKit.tab('choices')"); pg.evaluate("n => document.querySelectorAll('[data-draw=strat_choices] .st-card')[n].querySelector('button[aria-pressed]').click()", n); pg.wait_for_timeout(300)
        def saved():
            pg.evaluate("showView('settings')"); pg.wait_for_timeout(800); pg.evaluate("window.__b = null; localSave = (n, d) => { window.__b = d; }"); press('Save a backup'); pg.wait_for_timeout(500); return json.loads(json.dumps(pg.evaluate("window.__b")))
        def restored(b):   # the page opens again when something went into the storage
            pg.evaluate("showView('settings')"); pg.wait_for_function("[...document.querySelectorAll('button')].some(b => b.textContent === 'Restore a backup')"); pg.evaluate(pick, b); pg.evaluate("LOCAL_STATE.backupMsg = ''"); press('Restore a backup'); pg.wait_for_timeout(700); pg.wait_for_function("document.readyState === 'complete' && window.StratsKit && LOCAL_STATE.backupMsg"); pg.wait_for_timeout(400); return pg.evaluate("LOCAL_STATE.backupMsg")
        opened(); typed('4.5', 1, 5); A = strats(); say(all(A.values()), 'everything typed on Strats is kept in the window', A); B = saved(); say((B.get('strats') or {}) == A, 'a backup holds what was typed on Strats', B.get('strats'))
        typed('9', 2, 8); C = strats(); say(all(A[k] != C[k] for k in KEYS), 'then all of it is changed', C); t = restored(B); say(strats() == A, 'a restore brings all of it back', strats()); say('Restored' in t and 'Damaged' not in t, 'and says so', t)
        pg.evaluate("showView('strats'); StratsKit.tab('maps')"); pg.wait_for_timeout(500); v = pg.input_value('#fm-pace'); pg.evaluate("StratsKit.tab('temple')"); pg.wait_for_timeout(500); say(v == '4.5' and pg.evaluate("document.querySelectorAll('[data-draw=strat_temple] .st-goals button')[1].getAttribute('aria-pressed')") == 'true', 'the pages show it', v); pg.evaluate("StratsKit.open('ritual'); StratsKit.tab('choices')"); say(json.loads(strats()['strats-maps'])['mine'] == json.loads(A['strats-maps'])['mine'], 'and using them afterwards keeps it', strats())
        pg.evaluate("K => K.forEach(k => localStorage.removeItem(k))", KEYS); opened(); restored(B); say(strats() == A, 'also on a PC where nothing was typed yet', strats())
        # a backup from before, with and without crafts
        typed('9', 2, 8); C = strats(); old = {k: v for k, v in B.items() if k != 'strats'}; t = restored(old); say(strats() == C and 'Restored' in t, 'an older backup restores and leaves Strats alone', [t, strats()])
        t = restored({k: v for k, v in old.items() if k != 'craft'}); say(strats() == C and 'Restored' in t, 'one from before the crafts too', [t, strats()])
        t = restored({**B, 'strats': {'strats-pace': '7'}}); say(strats() == {**C, 'strats-pace': '7'}, 'an entry that the backup does not have stays as it is', strats())
        # damaged: that entry stays as it is now and is named, the others come back, and the pages open
        C = strats()
        for k, name, wrong in [('strats-maps', 'Atlas', ['{"goal":"rit', '[1]', '{"goal":3}', '{"goal":"ritual","mine":[1]}', '{"goal":"ritual","mine":{"1":"x"}}', 'null']), ('strats-genesis', 'Genesis', ['{"g":', '{"g":"x","pts":"no"}', '{"g":"x","pts":{"cur":"a"}}', '7']), ('strats-pace', 'minutes', ['abc', '900', '', 4.5, None]), ('strats-temple', 'Temple', ['<b>', '', 3]), ('strats-faction', 'faction', ['{}', None]), ('strats-first', 'League', ['{"a":1}', '5', '["x"]', '[1'])]:
            for w in wrong:
                pg.evaluate("o => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v))", C); errs.clear(); t = restored({**B, 'strats': {**A, k: w}}); now = strats()
                say(now == {**A, k: C[k]} and 'Damaged' in t and name in t and 'Restored' in t, 'damaged %s (%s): named and left alone, the rest is back' % (k, w), [t, now])
            pg.evaluate("showView('strats')"); [(pg.evaluate("k => StratsKit.tab(k)", x), pg.wait_for_timeout(200)) for x in ('maps', 'temple', 'league', 'genesis', 'choices')]; say(not errs and pg.locator('[data-draw=strat_league] .lg-c').count() == 6, 'and Strats opens', errs)
        pg.evaluate("o => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v))", C)
        for w in ('x', [1], 5, None): t = restored({**B, 'strats': w}); say(strats() == C and 'Restored' in t, 'Strats in the backup is not a list of entries (%r): the rest is restored' % (w,), [t, strats()])
        restored({**B, 'strats': {'strats-pace': '6', 'pd.lastChar': 'evil', 'strats-nav': 'x'}}); say(strats()['strats-pace'] == '6' and pg.evaluate("localStorage.getItem('pd.lastChar')") != 'evil' and pg.evaluate("localStorage.getItem('strats-nav')") != 'x', 'nothing else in the file gets into the storage')
        # ---- a character that was deleted
        pg.evaluate("window.__d = []; const f = window.fetch; window.fetch = (u, o) => { if (String(u).endsWith('/api/deep') && !(o && o.method)) return Promise.resolve(new Response(JSON.stringify({ analyses: [{ id: 'gone', result: 'none', ahead: { state: 'running', stage: 'x' }, progress: { stage: 'x' } }] }))); if (String(u).endsWith('/api/deep/done')) window.__d.push(JSON.parse(o.body).id); return f(u, o); }"); pg.wait_for_timeout(5000)
        say('gone' in pg.evaluate("window.__d"), 'an analysis of a deleted character is stopped', pg.evaluate("window.__d"))
        late = pg.evaluate("async p => { try { await (await claude.use('db')).doc(p).update({ analysis: { status: 'running' } }); return 'saved'; } catch (e) { return e.message; } }", CHARS + 'gone'); say(late != 'saved' and disk(CHARS + 'gone') is None, 'and a late word from it does not bring the character back', late)
        # ---- one broken entry in the crafting memory
        pg.evaluate("localStorage.setItem('poe2craft.v1', JSON.stringify({ targets: [null], drops: [null], goal: 'exact' }))"); opened(); errs.clear(); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(2000)
        r = pg.evaluate("t => Promise.race([document.querySelector('#craft .cr').__crClip(t, () => {}), new Promise(r => setTimeout(() => r(null), 20000))])", 'Item Class: Rings\nRarity: Rare\nKnown Ring\nIron Ring\n--------\nItem Level: 82\n--------\n+20 to maximum Mana\n+6 to Strength'); say(bool(r) and 'Vendor' in r.get('title', ''), 'a broken entry in the crafting memory does not stop the crafting page', [r, errs])
        # ---- a damaged character file
        f = os.path.join(next(d for d, _, F in os.walk(home) if any('tester' in x for x in F)), urllib.parse.quote_plus(CHARS + 'tester') + '.json'); raw = open(f, encoding='utf-8').read(); open(f, 'w', encoding='utf-8').write(raw[:len(raw) // 2]); url = serve(); opened(url)
        t = pg.evaluate("document.getElementById('view-home').textContent"); say('could not be read' in t and '.damaged' in t, 'a damaged character is named on Home, with its file', t[:300]); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'every check holds'); sys.exit(bool(bad))
