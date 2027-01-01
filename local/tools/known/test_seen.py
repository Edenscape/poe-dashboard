#!/usr/bin/env python3
"""test_seen.py: what the app says it saw work (local/seen.js), in its real page: a ring is crafted by copying it, as in the game, another drop comes in between and the app is closed and opened
again; then its list under Settings is read and copied. About a minute.

  python3 -X utf8 local/tools/known/test_seen.py [--shots FOLDER]

Needs Go, Node and terser, Python with playwright and Chromium. Works on a copy. What each part counts as: test_seen.js. What Windows says of the box: TestRealToast and TestRealBoxKey in app/."""
import argparse, json, os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); A = argparse.ArgumentParser(); A.add_argument('--shots'); A = A.parse_args()
DROPS = "const D = require(process.argv[1]); console.log(JSON.stringify(Object.fromEntries(D.map((d, i) => [d.name, d.text.map(l => l === '%NAME%' ? 'Known Drop ' + String.fromCharCode(65 + Math.floor(i / 26), 97 + i % 26) : l).join('\\n')]))))"
bad = 0; tmp = tempfile.mkdtemp(prefix='seen-'); srv = None
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + ('' if ok else ': ' + str(more)[:900]), flush=True)
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(REPO, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL); do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    T = json.loads(subprocess.run(['node', '-e', DROPS, os.path.join(HERE, 'drops.js')], capture_output=True, text=True, check=True).stdout); by = lambda w: next(t for n, t in T.items() if n.startswith(w))
    clip = os.path.join(tmp, 'clip'); open(clip, 'w').write(''); env = dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o'), POE2_DASHBOARD_CLIP=clip)
    srv = subprocess.Popen([exe, '--serve'], env=env, stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    boxes = lambda: open(clip + '.toast', encoding='utf-8').read().splitlines() if os.path.exists(clip + '.toast') else []
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport=dict(width=1400, height=950), permissions=['clipboard-read', 'clipboard-write']); errs = []
        ctx.add_init_script("Document.prototype.hasFocus = () => false; localStorage.setItem('poe2app.clip', JSON.stringify({ on: true, over: true })); "); ctx.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        def opened():   # a window of its own: what belongs to one run of the app starts afresh, what is saved stays
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(5000); return pg
        state = lambda pg: pg.evaluate('SEEN.state()'); n = lambda pg, k: (state(pg)['ok'].get(k) or {}).get('n', 0)
        def copy(pg, text, most=60):
            """an item copied in the game, until its answer is in the box and nothing more comes"""
            k = len(boxes()); open(clip, 'w', encoding='utf-8').write(text); t0 = at = time.time(); last = k
            while time.time() - t0 < most:
                pg.wait_for_timeout(100); L = boxes()
                if len(L) != last: last, at = len(L), time.time()
                if any(not x.startswith('wait') for x in L[k:]) and time.time() - at > 1.5: break
            return [x for x in boxes()[k:] if not x.startswith('wait')]
        pg = opened(); say(pg.evaluate("document.getElementById('sec-seen').hidden"), 'nothing seen: no section')
        # the step the box named, with mods nobody wants, a prefix and a suffix in turn: two of them when its omen adds two
        JUNK = ['+130 to maximum Mana', '+9 to Dexterity', '+41 to Evasion Rating', '+21 to Strength']; grow = lambda item, box: item + ''.join('\n' + m for m in [m for m in JUNK if m not in item][:2 if 'Greater Exaltation' in box else 1])
        ring = by('ring: high life and Fire'); other = ring.replace(ring.splitlines()[2], 'Known Other Ring')
        r = copy(pg, ring)[-1]; a = grow(ring, r); r = copy(pg, a)[-1]; say(n(pg, 'follow') == 1 and n(pg, 'steps') == 1 and n(pg, 'box') == 2 and not n(pg, 'between'), 'a step taken, seen from the copy after it', (r, state(pg)))
        r = copy(pg, other)[-1]; c = grow(other, r); r = copy(pg, c)[-1]; copy(pg, by('ring: low mana')); copy(pg, grow(c, r)); say(n(pg, 'between') == 1 and n(pg, 'follow') == 3 and not n(pg, 'reopen'), 'another drop, then the craft goes on', (r, state(pg)))
        r = copy(pg, a)[-1]; pg.reload(); pg.wait_for_timeout(4000); run = pg.evaluate('APP_RUN'); pg.close(); pg = opened(); say(pg.evaluate('APP_RUN') > run, 'closed and opened is another run')
        copy(pg, grow(a, r)); say(n(pg, 'reopen') == 1, 'the craft goes on after the app was closed', (r, state(pg)))
        say(pg.evaluate("document.querySelectorAll('#crafts-view .cl-row').length") == 2, 'Your crafts has both', pg.evaluate("document.querySelector('#crafts-view').textContent"))
        say(n(pg, 'same') > 0 and not state(pg)['bad'], 'the box and the page agree, and nothing is called a fault', state(pg)['bad'])
        # something that went wrong, and its place in the list
        pg.evaluate("setTimeout(() => { throw new Error('made up by the test'); })"); pg.wait_for_timeout(300); errs[:] = [e for e in errs if 'made up' not in e]
        L = [x['id'] for x in state(pg)['bad']]; say(L == ['script'], 'an error in the page is noted', L)
        pg.evaluate("document.querySelector('[data-go=settings]').click()"); pg.wait_for_timeout(600); head = pg.text_content('#sec-seen summary'); say(not pg.evaluate("document.getElementById('sec-seen').hidden || document.getElementById('sec-seen').open") and 'to look at' in head, 'one closed section in Settings', head)
        for _ in range(3): pg.keyboard.press('Escape'); pg.wait_for_timeout(200)   # What's new, when there is something new
        pg.click('#sec-seen summary'); pg.wait_for_timeout(400); body = pg.text_content('#sec-seen'); say('Copy the list' in body and 'undefined' not in body and 'NaN' not in body, 'it opens', body)
        pg.click('#sec-seen button'); pg.wait_for_timeout(200); t = pg.evaluate('navigator.clipboard.readText()'); say(all(w in t for w in ('POSSIBLE FAULTS', 'SEEN TO WORK', 'NOT SEEN YET', '- between:', 'made up by the test')) and 'undefined' not in t, 'the copied list', t)
        if A.shots:
            os.makedirs(A.shots, exist_ok=True); open(os.path.join(A.shots, 'list.txt'), 'w', encoding='utf-8').write(t)
            for look in ('dark', 'light'):
                pg.emulate_media(color_scheme=look)
                for w, h in ((1536, 730), (390, 844), (920, 950)): pg.set_viewport_size(dict(width=w, height=h)); pg.wait_for_timeout(400); pg.evaluate("document.getElementById('sec-seen').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(A.shots, '%s-%d.png' % (look, w)))
        say(not errs, 'no script error', errs); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d checks are wrong' % bad if bad else 'every check holds'); sys.exit(bool(bad))
