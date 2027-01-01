#!/usr/bin/env python3
"""window_test.py: the app in its own window, gone through the way a player would (docs/app.md, The window, tried by GitHub).

  python -X utf8 local/tools/window_test.py <Exile-Desk.exe> --out shots              every page, sizes, Back, light and dark, closing, backup. About 10 minutes
  python -X utf8 local/tools/window_test.py <Exile-Desk.exe> --out shots --analyse    one analysis pressed in the window, a step of its plan taken, and the next. About 20 minutes

Windows, as administrator, and a PC with nothing of a player on it: GitHub's (release.yml). It is the file people download, unchanged: the window is reached through WebView2's debugging port, which a
policy in this machine's registry opens for the time of the test. Needs playwright (no browser of its own) and pillow. Characters are made up (local/data/sample.json).
Elsewhere, to work on this script: <the app built for this system> opens without a window in a test browser. What only the window has is then left out and named as SKIP."""
import argparse, base64, contextlib, ctypes, json, os, re, shutil, subprocess, sys, tempfile, time, traceback, urllib.parse, urllib.request, zlib
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..'); WIN = os.name == 'nt'
A = argparse.ArgumentParser(); A.add_argument('exe'); A.add_argument('--out', default='shots'); A.add_argument('--analyse', action='store_true'); A.add_argument('--sizes', default='full,two-thirds,smallest'); A.add_argument('--port', type=int, default=9333); A = A.parse_args()
os.makedirs(A.out, exist_ok=True); EXE = os.path.abspath(A.exe); TMP = tempfile.mkdtemp(prefix='window-', dir=os.environ.get('RUNNER_TEMP')); bad = []; held = 0; skipped = []
SIZES = {'full': None, 'two-thirds': (2 / 3, 1), 'smallest': (0, 0)}   # of the screen: two thirds is how the owner has it beside the game, the smallest is what the app allows (900 x 600)

def say(ok, what, more=''):
    global held
    if ok: held += 1; print('ok    ' + what, flush=True); return True
    bad.append(what); print('WRONG ' + what + (': ' + str(more)[:2000] if more not in ('', None) else ''), flush=True)
    if os.environ.get('GITHUB_ACTIONS'): print('::error title=The window::' + (what + ': ' + str(more)[:400]).replace('%', '%25').replace('\n', ' '), flush=True)
    return False
def skip(what): skipped.append(what); print('SKIP  ' + what, flush=True)
def until(f, secs=15, every=.25):   # the first answer that counts as true, or the last one
    t = time.time(); v = f()
    while not v and time.time() - t < secs: time.sleep(every); v = f()
    return v

# ---------- the window ----------
if WIN:
    import winreg; from ctypes import wintypes; from PIL import Image, ImageGrab
    U = ctypes.WinDLL('user32', use_last_error=True); ctypes.WinDLL('shcore').SetProcessDpiAwareness(2); U.SendMessageTimeoutW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPCWSTR, wintypes.UINT, wintypes.UINT, ctypes.c_void_p]
    POLICY = r'SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'; THEME = r'Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'; EACH = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def debug(on):   # not the app's own variable: the app sets that one itself
        if on:
            with winreg.CreateKeyEx(winreg.HKEY_LOCAL_MACHINE, POLICY, 0, winreg.KEY_SET_VALUE) as k: winreg.SetValueEx(k, os.path.basename(EXE), 0, winreg.REG_SZ, '--remote-debugging-port=%d' % A.port)
        else:
            with contextlib.suppress(OSError), winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, POLICY, 0, winreg.KEY_SET_VALUE) as k: winreg.DeleteValue(k, os.path.basename(EXE))
    def windows_light(on):   # Settings > Personalisation > Colours, apps
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, THEME, 0, winreg.KEY_SET_VALUE) as k: winreg.SetValueEx(k, 'AppsUseLightTheme', 0, winreg.REG_DWORD, int(on))
        U.SendMessageTimeoutW(0xFFFF, 0x1A, 0, 'ImmersiveColorSet', 2, 3000, None)
    def window_of(pid):
        got = []
        def one(h, _):
            p = wintypes.DWORD(); U.GetWindowThreadProcessId(h, ctypes.byref(p))
            if p.value == pid and U.IsWindowVisible(h) and U.GetWindowTextLengthW(h): got.append(h)
            return True
        U.EnumWindows(EACH(one), 0); return got[0] if got else None
    def box_of(h): r = wintypes.RECT(); U.GetWindowRect(h, ctypes.byref(r)); return r.left, r.top, r.right, r.bottom
    def frame_of(h): r = wintypes.RECT(); D = ctypes.WinDLL('dwmapi').DwmGetWindowAttribute(wintypes.HWND(h), 9, ctypes.byref(r), ctypes.sizeof(r)); return box_of(h) if D else (r.left, r.top, r.right, r.bottom)   # without the few clear pixels Windows keeps around a window: what is behind would be in the picture
    def on_screen(h):   # the part of the screen the window has: the picture is what a player sees, its frame and whatever lies over it too
        l, t, r, b = frame_of(h); W, H = U.GetSystemMetrics(0), U.GetSystemMetrics(1); return ImageGrab.grab((max(l, 0), max(t, 0), min(r, W), min(b, H)))
    def clipboard(): return subprocess.run(['powershell', '-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw'], capture_output=True).stdout.decode('utf-8', 'replace')
light_of = lambda c: (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255

class App:
    """The app on a home folder of its own. Opened and closed as a player does; `pg` is the page inside the window."""
    def __init__(self, P, home): self.P = P; self.home = os.path.join(TMP, home); self.errs = []; self.missing = {}; self.b = None; self.size = 'full'; self.scheme = 'light'
    def open(self, watch=None):
        env = dict(os.environ, POE2_DASHBOARD_HOME=self.home, POE2_DASHBOARD_OPENED=os.path.join(TMP, 'opened.txt'))
        if WIN:
            self.p = subprocess.Popen([EXE], env=env); self.h = None
            if watch is not None:   # what the window shows from its first moment on
                end = time.time() + 12
                while time.time() < end and not (watch and self.h and time.time() > end - 4):
                    self.h = self.h or window_of(self.p.pid)
                    if self.h: watch.append(on_screen(self.h))
                    time.sleep(.03)
            self.h = until(lambda: window_of(self.p.pid), 60); self.h or ImageGrab.grab().save(os.path.join(A.out, 'no-window.png')); assert self.h, 'the window did not open (the app ended: %s)' % self.p.poll()
            def there():
                try: return any(x['type'] == 'page' and x['url'].startswith('http://127.0.0.1') for x in json.loads(urllib.request.urlopen('http://127.0.0.1:%d/json' % A.port, timeout=3).read()))
                except OSError: return False
            assert until(there, 60), 'the page in the window cannot be reached'
            def here():   # it may still be on its way from the empty page to the app's
                for p in [p for c in self.b.contexts for p in c.pages]:
                    with contextlib.suppress(Exception):
                        if 'http://127.0.0.1' in p.evaluate('location.href'): return p
            self.b = self.P.chromium.connect_over_cdp('http://127.0.0.1:%d' % A.port); self.pg = until(here, 20); assert self.pg, 'the page in the window was not found'; U.SetForegroundWindow(self.h); self.pg.emulate_media(color_scheme='null', reduced_motion='null', forced_colors='null', contrast='null')   # as Windows has it: playwright holds every page it finds on light
        else:
            self.p = subprocess.Popen([EXE, '--serve'], env=env, stdout=subprocess.PIPE, text=True); url = self.p.stdout.readline().strip()
            self.b = self.P.chromium.launch_persistent_context(os.path.join(self.home, 'browser'), viewport=dict(width=1904, height=993), color_scheme=self.scheme, accept_downloads=True); self.b.grant_permissions(['clipboard-read', 'clipboard-write']); self.pg = self.b.pages[0]; self.pg.goto(url)
        pg = self.pg; pg.set_default_timeout(10000); pg.on('pageerror', lambda e: self.errs.append('script error: ' + str(e)[:300])); pg.on('console', lambda m: self.errs.append('console: ' + m.text[:300]) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.on('response', lambda r: self.missing.update({r.url[:200]: r.status}) if r.status >= 400 else None); pg.on('requestfailed', lambda r: self.missing.update({r.url[:200]: r.failure}) if 'ABORTED' not in str(r.failure) else None)
        pg.wait_for_selector('.dk-c, #home-welcome:not(.nj-off) #fs-code', state='attached', timeout=60000); pg.wait_for_timeout(2500); self.toured = bool(pg.locator('#fs-code').locator('visible=true').count() and until(lambda: pg.locator('.tour-skip').count(), 8)); self.toured and self.shot('first-tour'); self.clear(); return self
    def close(self):
        """The cross at the top right. True when the app went away by itself."""
        self.pg.wait_for_timeout(700)
        if not WIN: self.b.close(); self.p.kill(); self.p.wait(); return True
        self.b.close(); U.PostMessageW(self.h, 0x10, 0, 0)
        try: self.p.wait(20); ok = True
        except subprocess.TimeoutExpired: self.p.kill(); ok = False
        time.sleep(2); return ok   # Edge's own processes let go of the folder a moment later
    def clear(self):   # what comes up by itself on a first visit, left the way a player would
        for s in ('#wn-ok', '.tour-skip'):
            with contextlib.suppress(Exception):
                if self.pg.locator(s).first.is_visible(): self.pg.locator(s).first.click(timeout=3000); self.pg.wait_for_timeout(500)
    def resize(self, size):
        self.size = size; f = SIZES[size]
        if WIN:
            U.ShowWindow(self.h, 9 if f else 3)
            if f: r = wintypes.RECT(); U.SystemParametersInfoW(0x30, 0, ctypes.byref(r), 0); U.SetWindowPos(self.h, 0, 0, 0, int(r.right * f[0]), int(r.bottom * f[1]), 0x40)
            U.SetForegroundWindow(self.h)
        else: self.pg.set_viewport_size({'full': dict(width=1904, height=993), 'two-thirds': dict(width=1264, height=993), 'smallest': dict(width=884, height=561)}[size])
        self.pg.wait_for_timeout(900)
    def shot(self, name):
        f = os.path.join(A.out, name + '.png')
        if WIN: on_screen(self.h).save(f)
        else: self.pg.screenshot(path=f)
    def title(self): n = U.GetWindowTextLengthW(self.h) + 1; s = ctypes.create_unicode_buffer(n); U.GetWindowTextW(self.h, s, n); return s.value
    def bar(self): m = on_screen(self.h); return round(light_of(m.getpixel((m.width // 2, 12))[:3]), 2)   # the title bar, between the name and the buttons
    # ---- the page
    def js(self, s, *a): return self.pg.evaluate(s, *a)
    def wait(self, ms): self.pg.wait_for_timeout(ms)
    def at(self): return self.js("[VIEW, VIEW === 'char' ? document.querySelector('#view-char').dataset.at : '', VIEW === 'char' ? charKey() : ''].filter(Boolean).join(' ')")
    def text(self, sel): return self.js("s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); return e ? e.innerText.trim() : ''; }", sel)
    def press(self, sel, ms=700):
        """A real press with the mouse: it waits until the thing can be seen, stands still and nothing lies over it."""
        self.pg.locator(sel).locator('visible=true').first.click(); self.wait(ms)
    def menu(self, k): self.press('.gn-b[data-go="%s"], .gn-b[data-desk="%s"]' % (k, k), 900); self.clear()
    def store(self): return self.js("fetch('/api/store').then(r => r.json())")

# ---------- what is wrong with a page, whatever page it is ----------
BAD = [(r'\bNaN\b', 'NaN'), (r'\bundefined\b', 'undefined'), (r'\[object Object\]', '[object Object]'), (r'\{(?:dps|ehp|sus|prev_sus|sheet|phys|top_\w+|cap_total)\}', 'a number that was never filled in'), (r'\bInfinity\b', 'Infinity')]
LOOK = """() => { const o = [], W = document.documentElement.clientWidth, H = innerHeight, V = document.querySelector('.nj-view.on'), roll = bkRoll(), still = roll.scrollTop < 2, seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }), cls = (e) => String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0], nm = (e) => (e.innerText || e.getAttribute('aria-label') || e.id || cls(e)).trim().replace(/\\s+/g, ' ').slice(0, 40);
  const fixed = (e) => { while (e && e.nodeType === 1) { if (/fixed|sticky/.test(getComputedStyle(e).position)) return true; e = e.parentElement; } return false; };
  if (document.documentElement.scrollWidth > W + 1) o.push('cut off: the page is ' + document.documentElement.scrollWidth + ' wide in a window of ' + W);
  for (const e of V.querySelectorAll('*')) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()), ctl = /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(e.tagName); if (!own && !ctl || !seen(e)) continue; { const q = e.getBoundingClientRect(); if (getComputedStyle(e).position === 'absolute' && q.width < 3) continue; }   // for screen readers
    let r = e.getBoundingClientRect(); if (own) { const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect(); } if (r.width < 2 || r.height < 2) continue;
    // past the right edge of the window, or of a box that hides what does not fit and cannot be scrolled
    let p = e, lost = '', free = false; while (p && p !== document.body) { const s = getComputedStyle(p), q = p.getBoundingClientRect(); if (/auto|scroll/.test(s.overflowX) || s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && /hidden|clip/.test(s.overflowY)) { free = true; break; }
      if (q.width > 4 && /hidden|clip/.test(s.overflowX) && p !== e && (r.left >= q.right || r.right <= q.left)) { free = true; break; }   // wholly out of sight on purpose: a drawer, a word for screen readers
      if (q.width > 4 && /hidden|clip/.test(s.overflowX) && r.right > q.right + 2 && r.left < q.right) lost = Math.round(r.right - q.right) + 'px past ' + p.tagName.toLowerCase() + '.' + cls(p); p = p.parentElement; }
    if (!free && !lost && r.right > W + 2 && r.left < W + 400) lost = Math.round(r.right - W) + 'px past the window'; if (!free && lost) o.push('cut off: "' + nm(e) + '" ' + lost);
  }
  for (const b of document.querySelectorAll('.nj-view.on button, .nj-view.on input, .nj-view.on select, .nj-view.on summary, .nj-view.on a[href], #gn button')) {   // a button that something else lies over cannot be pressed
    if (!seen(b) || getComputedStyle(b).pointerEvents === 'none') continue; let r = b.getClientRects()[0]; if (!r) continue;
    const w = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (w) { const g = document.createRange(); g.selectNodeContents(w); const q = g.getClientRects()[0]; if (q && q.width > 2) r = q; } if (r.width < 6 || r.height < 6) continue;   // a button squeezed to nothing still shows its words
    for (const y of [r.top + 3, r.top + r.height / 2, r.bottom - 3]) { const x = r.left + r.width / 2; if (x < 1 || y < 1 || x > W - 1 || y > H - 1) continue;
      let p = b.parentElement, out = false; while (p && p !== document.body) { const s = getComputedStyle(p), q = p.getBoundingClientRect(); if (/auto|scroll|hidden|clip/.test(s.overflow) && (x < q.left || x > q.right || y < q.top || y > q.bottom)) { out = true; break; } p = p.parentElement; } if (out) continue;
      const t = document.elementFromPoint(x, y); if (!t || t === b || b.contains(t) || t.contains(b) || (t.closest('label') && t.closest('label').control === b) || (b.closest('label') && b.closest('label').contains(t)) || (fixed(t) && !fixed(b) && !(still && V.contains(t)))) continue;
      o.push('covered: "' + nm(b) + '" by ' + t.tagName.toLowerCase() + '.' + cls(t)); break; } }
  { const T = []; for (const e of V.querySelectorAll('*')) { if (e.closest('svg') || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !seen(e) || getComputedStyle(e).position === 'absolute' && e.getBoundingClientRect().width < 3) continue;   // words over other words: the letters, not the room a font keeps above and under them
      for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 3 && r.top > 0 && r.bottom < H && r.right <= W) T.push([e, { left: r.left, right: r.right, top: r.top + r.height * .22, bottom: r.bottom - r.height * .22 }, fixed(e)]); } }
    const B = [...V.querySelectorAll('button, .nj-btn, .pg-btn, input, select')].filter(b => seen(b) && !b.closest('svg') && b.type !== 'range').map(b => [b, b.getBoundingClientRect(), fixed(b)]);
    for (const [e, p, x] of T) for (const [b, q, y] of B) if (x === y && !b.contains(e) && !e.contains(b) && !(e.closest('label') && e.closest('label').control === b) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) { const t = document.elementFromPoint((p.left + p.right) / 2, (p.top + p.bottom) / 2); if (t && V.contains(t) && fixed(t) === x) o.push('words over a button: "' + nm(e) + '" on "' + nm(b) + '"'); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const [a, p, x] = T[i], [b, q, y] = T[j]; if (a === b || x !== y || Math.min(p.right, q.right) - Math.max(p.left, q.left) < 4 || Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) < 3) continue; const c = (r) => document.elementFromPoint((Math.max(p.left, q.left) + Math.min(p.right, q.right)) / 2, (r.top + r.bottom) / 2); if (!V.contains(c(p)) || fixed(c(p)) !== x) continue; o.push('words over words: "' + nm(a) + '" and "' + nm(b) + '"'); } }
  { const t = V.id === 'view-char' && document.querySelector('.nj-tab.on'); if (t && still && t.innerText.trim().length < 30) o.push('empty: nothing beside the column'); }
  for (const e of V.querySelectorAll('[data-draw]')) if (seen(e) && e.textContent.trim() === '\\u2014') o.push('empty: ' + e.dataset.draw + ' was never drawn');
  for (const i of V.querySelectorAll('img')) if (seen(i) && i.complete && !i.naturalWidth) o.push('a picture is missing: ' + i.src.slice(-90));
  for (const b of V.querySelectorAll('button, a')) { const r = b.getBoundingClientRect(); if (r.width && seen(b) && !b.textContent.trim() && !b.getAttribute('aria-label') && !b.title && !b.querySelector('[aria-label],img[alt]')) o.push('a button with no name: ' + b.outerHTML.slice(0, 90)); }
  return [...new Set(o)]; }"""
# words that can hardly be made out: under 3 to 1 against what is behind them. Only where that is a plain colour: over a picture it is looked at
PALE = """() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), C = new Map(), rgba = (s) => { if (!C.has(s)) { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = s; c.fillRect(0, 0, 1, 1); C.set(s, [...c.getImageData(0, 0, 1, 1).data]); } return C.get(s); }, lum = (v) => { const [r, g, b] = v.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, mix = (a, b) => [0, 1, 2].map(i => a[i] * a[3] / 255 + b[i] * (1 - a[3] / 255)), o = [];
  for (const e of document.querySelectorAll('.nj-view.on *, #gn *')) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest(':disabled, [aria-disabled=true], svg, canvas')) continue;
    const L = []; let p = e, base = null, op = 1; while (p && p.nodeType === 1) { const s = getComputedStyle(p); op *= Number(s.opacity); if (s.backgroundImage !== 'none' || s.backgroundClip === 'text') { base = null; break; } const g = rgba(s.backgroundColor); if (g[3] === 255) { base = g; break; } if (g[3]) L.push(g); p = p.parentElement; } if (!base || op < .99) continue;
    let bg = base.slice(0, 3); L.reverse().forEach(g => { bg = mix(g, bg); }); const f = lum(mix(rgba(getComputedStyle(e).color), bg)), b = lum(bg), k = (Math.max(f, b) + .05) / (Math.min(f, b) + .05); if (k < 3) o.push('hard to read: "' + e.textContent.trim().slice(0, 30) + '" ' + k.toFixed(1) + ' to 1'); }
  return [...new Set(o)].slice(0, 8); }"""
pages = {}   # the pages seen, and what is wrong with each
def see(a, name, n=3, opened=True):
    """One page: a picture of it, of what is further down, and everything above looked for at each height, closed sections shut and open."""
    a.wait(500); key = '%s-%s' % (a.size, name); W = set(); t = a.js("document.querySelector('.nj-view.on').innerText"); a.js("bkRoll().scrollTop = 0"); a.wait(200)
    if len(t.strip()) < 40: W.add('empty: there is next to nothing on it')
    def down(tag, n):
        for i in range(30):
            W.update(tag + x for x in a.js(LOOK))
            if i < n: a.shot(key + (tag and '-open') + ('-%d' % (i + 1) if i else ''))
            if not a.js("() => { const r = bkRoll(), y = r.scrollTop; r.scrollTop = y + r.clientHeight - 90; return r.scrollTop > y + 4; }"): break
            a.wait(250)
        a.js("bkRoll().scrollTop = 0")
    down('', n); W.update(a.js(PALE))
    for rx, w in BAD: m = re.search(rx, t); m and W.add('%s near "%s"' % (w, t[max(0, m.start() - 40):m.end() + 30].replace('\n', ' ')))
    if opened and a.js("() => { const d = [...document.querySelectorAll('.nj-view.on details:not([open]):not(.nj-more)')].filter(x => x.checkVisibility()); d.forEach(x => { x.open = true; x.dataset.wt = 1; }); return d.length; }"):
        a.wait(400); down('opened up, ', 1); t = a.js("document.querySelector('.nj-view.on').innerText"); W.update('opened up, ' + w for rx, w in BAD if re.search(rx, t)); W.update('opened up, ' + x for x in a.js(PALE)); a.js("document.querySelectorAll('details[data-wt]').forEach(x => { x.open = false; delete x.dataset.wt; })"); a.wait(200)
    if a.errs: W.update(a.errs); a.errs.clear()
    pages[key] = sorted(W); say(not W, 'page ' + key, ' / '.join(sorted(W)[:12])); return t

@contextlib.contextmanager
def part(a, what):   # one part that breaks off is a fault, and the others still run
    print('\n== ' + what, flush=True); t = time.time()
    try: yield
    except Exception as e:
        where = [x for x in traceback.extract_tb(e.__traceback__) if x.filename == __file__][-1].lineno; say(False, what + ': it broke off at line %d' % where, str(e)[:700])
        with contextlib.suppress(Exception): a.shot('BROKE-' + re.sub(r'\W+', '-', what))
        with contextlib.suppress(Exception): a.pg.keyboard.press('Escape')
    print('   %d s' % (time.time() - t), flush=True)

# ---------- made-up characters ----------
SAMPLE = json.load(open(os.path.join(REPO, 'local', 'data', 'sample.json'), encoding='utf-8')); CHARS = 'data/users/me/dashboard/characters/'; CODE = SAMPLE['code']
ITEM = '\n'.join(['Item Class: Rings', 'Rarity: Rare', 'Test Loop', 'Iron Ring', '--------', 'Item Level: 82', '--------', 'Adds 1 to 4 Physical Damage to Attacks (implicit)', '--------', '+115 to maximum Life', '+40% to Cold Resistance'])
def made_up(i, name, **k): d = json.loads(json.dumps(SAMPLE)); d.pop('sample'); d.update(name=name, **k); return {CHARS + i: d}
def backup_open(a): a.js("document.querySelector('details:has([data-draw=app_panel])').open = true"); a.wait(300)
def pick(a, sel, doc, name='backup.json'):   # a file chosen in the window Windows opens for it
    f = doc if isinstance(doc, str) else os.path.join(TMP, name)
    if doc is not f: json.dump(doc, open(f, 'w', encoding='utf-8'))
    backup_open(a)
    with a.pg.expect_file_chooser() as c: a.pg.locator(sel).first.click()
    c.value.set_files(f)
like = lambda x: re.sub(r'[^a-z0-9+%]+', ' ', re.sub(r'\(.*?\)', '', x.lower())).strip()
def one_step(a, cid, tree):
    """The next step as Home, Build, Upgrades and Tree name it. tree: it is a passive, so Tree has to name it too."""
    a.menu('home'); a.js("([c]) => { HOME_AT = c; homeDraw(); }", [cid]); a.wait(400); S = {'Home': a.text('#home-hero .dk-l li:first-child .dk-w > b')}; a.menu('build'); S['Build'] = a.text('[data-draw=bd_step] .upc-t > b') or a.text('[data-draw=bd_step] .un-t')
    a.press('.nj-tabbtn[data-tab=upgrades]'); S['Upgrades'] = a.text('.ul-r.on .ul-w > b'); S['beside the list'] = a.text('[data-draw=up_side] .upc-t > b')
    if tree: a.menu('tree'); S['Tree'] = a.js("(() => { const e = document.querySelector('.bs[data-side=tree] .tm-lead'); return e ? e.innerText.replace(/^Do this next\\s*/i, '').trim().split('\\n')[0] : ''; })()"); a.shot('same-step-tree')
    f = like(S['Home']); say(f and all(like(x) and (like(x) in f or f in like(x)) for x in S.values()), 'the next step is the same on ' + ', '.join(k for k in S if k != 'beside the list') + ': ' + S['Home'], S); return S['Home']

def goes(a, size):
    """Every page there is, by the menu, the tabs and the buttons on them."""
    a.resize(size); a.menu('home'); see(a, 'home'); a.menu('settings'); see(a, 'settings'); a.menu('strats')
    for k in a.js("[...document.querySelectorAll('[data-strat][role=tab]')].filter(x => x.getClientRects().length).map(x => x.dataset.strat)"): a.press('[role=tab][data-strat="%s"]' % k); see(a, 'strats-' + k, 2)
    for cid in ('tester', 'added'):
        a.menu('home'); card = '.dk-c[data-char="%s"]' % cid
        if a.js("homeHero()") != cid: a.press(card)
        say(a.js("homeHero()") == cid and a.at() == 'home', '%s: the first press on the card of %s puts it on top' % (size, cid), a.at()); a.press(card, 1500); a.clear(); say(a.at() == ('basic' if cid == 'added' else 'char overview ' + cid), '%s: the second opens it on Build' % size, a.at())
        if cid == 'added': see(a, 'not-analysed'); continue
        for t in ('overview', 'upgrades', 'try'): a.press('.nj-tabbtn[data-tab=%s]' % t); say(a.at() == 'char %s %s' % (t, cid), '%s: %s of %s opens' % (size, t, cid), a.at()); see(a, '%s-%s' % (cid, t))
        for t in ('skills', 'tree'): a.menu(t); say(a.at() == 'char %s %s' % (t, cid), '%s: %s of %s opens from the menu' % (size, t, cid), a.at()); see(a, '%s-%s' % (cid, t))
        a.press('.nj-tabbtn[data-tab=try]' if a.js("!!document.querySelector('.nj-tabbtn[data-tab=try]').getClientRects().length") else '.gn-b[data-desk=build]')
        if 'try' not in a.at(): a.press('.nj-tabbtn[data-tab=try]')
        for k in ('item', 'ups', 'tree', 'buffs', 'gems'): a.press('[data-try="%s"]' % k, 400); say(len(a.text('#sec-try-' + k)) > 10, '%s: Try, %s has something in it' % (size, k))
        a.js("selectTab('charset')"); see(a, cid + '-settings', 1)
    a.menu('craft'); a.pg.wait_for_selector('#item-text'); see(a, 'craft')
    for k in ('high', 'shop', 'sort', 'filter'): a.press('#btn-' + k, 1500); see(a, 'craft-' + k, 2); a.press('#nav-back'); say(a.at() == 'craft' and a.js("k => document.querySelector('#p-' + k).hidden", k), '%s: Back leaves %s' % (size, k), a.at())
    a.pg.fill('#item-text', ITEM); answered(a); see(a, 'craft-item'); a.menu('home'); a.press('.dk-new'); see(a, 'new', 1); a.press('#add-level', 1500); see(a, 'level', 1); a.press('#view-level .lv-pick', 1500); see(a, 'level-plan', 2)
def answered(a): a.pg.wait_for_function("!/^(|Working.*)$/.test((document.querySelector('#craft .cr #triage h3') || {}).textContent || '') && !document.querySelector('#craft .cr #btn-plan').disabled", timeout=90000); a.wait(600)

def window_part(P):
    a = App(P, 'pc').open()
    with part(a, 'The first start, with nothing saved'):
        if WIN: say(a.title() == 'Exile Desk', 'the window is called Exile Desk', a.title())
        say(a.js("!!window.LOCAL_VERSION"), 'it is the app\'s own page'); say(a.toured, 'Show me around comes up by itself the first time'); see(a, 'first-start', 1); a.pg.fill('#fs-code', CODE); a.press('.fs-b form .nj-btn', 1500)
        if a.pg.locator('#up-name').is_visible() or until(lambda: a.pg.locator('#up-name').is_visible(), 20): a.pg.fill('#up-name', 'Added By Hand'); a.press('#up-save', 1500)
        said = until(lambda: [k for k, d in a.store().items() if k.startswith(CHARS) and d.get('name') == 'Added By Hand'], 20); say(said, 'a pasted code becomes a character'); a.shot('first-character'); a.menu('settings'); a.menu('home'); say(a.pg.locator('.dk-c[data-char]').locator('visible=true').count() == 1, 'and Home shows its card')
    with part(a, 'A backup brings in characters'):   # the one just added gets a name of its own here, so that every run has the same ids
        docs = dict(made_up('tester', 'Tester'), **made_up('second', 'Second One')); own = next(d for k, d in a.store().items() if k.startswith(CHARS) and d.get('name') == 'Added By Hand'); docs[CHARS + 'added'] = own
        a.menu('settings'); pick(a, 'button:text-is("Restore a backup")', {'kind': 'poe2-dashboard-backup', 'format': 1, 'docs': docs}); say(until(lambda: 'Restored 3' in a.js("document.body.textContent"), 10), 'it says what was restored'); a.js("fetch('/api/store').then(r => r.json()).then(async s => { const db = await claude.use('db'); for (const k of Object.keys(s)) if (k.startsWith('%s') && !/(tester|second|added)$/.test(k)) await db.doc(k).delete(); })" % CHARS); a.wait(800)
        a.menu('home'); n = a.js("[...document.querySelectorAll('.dk-c[data-char]')].map(x => x.dataset.char).sort().join()"); say(n == 'added,second,tester', 'and each has a card on Home', n)
    for size in A.sizes.split(','):
        with part(a, 'Every page, ' + size): goes(a, size)
    if WIN and a.size == 'smallest': l, t, r, b = box_of(a.h); say(880 <= r - l <= 940 and 580 <= b - t <= 660, 'the window gets no smaller than 900 by 600', (r - l, b - t))
    a.resize('full')
    with part(a, 'One next step'):
        one_step(a, 'tester', False); a.press('.nj-tabbtn[data-tab=upgrades]') if 'upgrades' not in a.at() else None; was = a.text('.ul-r.on .ul-w > b'); plan = a.js("(() => { const u = planPicked(planUnit()); return [u.dps_pct, u.ehp_pct]; })()"); a.press('[data-draw=up_side] .nj-donebtn'); now = a.text('.ul-r.on .ul-w > b'); say(now and like(now) != like(was), 'Done on the step at the top brings the next one', (was, now))
        a.press('.nj-toast button'); say(like(a.text('.ul-r.on .ul-w > b')) == like(was), 'Undo brings the first back', a.text('.ul-r.on .ul-w > b')); a.press('[data-draw=up_side] .nj-donebtn'); say(a.js("(() => { const u = planPicked(planUnit()); return [u.dps_pct, u.ehp_pct]; })()") == plan, 'what the whole plan comes to has not moved', plan)
        one_step(a, 'tester', True)   # the first step is a passive now
    with part(a, 'Presses on a character'):
        a.menu('build'); T = a.js("[...document.querySelectorAll('.bs[data-side=overview] .nj-tile')].filter(x => x.getClientRects().length).length"); ok = 0; odd = []; nums = 0
        for i in range(T):
            t = a.pg.locator('.bs[data-side=overview] .nj-tile').locator('visible=true').nth(i); t.click(); a.wait(250); ok += len(a.text('[data-draw=bd_item]')) > 10; n = re.match(r'\d+', t.inner_text().strip()); w = a.text('[data-draw=bd_step] .un-h')
            if n: nums += 1; name = a.js("n => { const s = planPicked(planUnit()).steps[n - 1], u = rowsOf('c_upgrades').find(x => Number(x.rank) === Number(s.rank)); return window.bdName(u); }", int(n[0])); (re.search(r'step %s\b' % n[0], w, re.I) and like(name) in like(a.text('[data-draw=bd_step] .upc-t > b'))) or odd.append((n[0], w, name, a.text('[data-draw=bd_step] .upc-t > b')))
        say(nums > 2 and not odd, 'the number on a square is the step that stands beside it (%d)' % nums, odd)
        say(T > 8 and ok == T, 'every piece of gear on Build shows its card', '%d of %d' % (ok, T)); a.shot('full-build-item'); a.menu('tree'); before = a.js("JSON.stringify([TM.view, document.querySelector('.tm-box canvas') && document.querySelector('.tm-box canvas').toDataURL().length])"); a.press('.tm-change', 1800)
        say(a.js("JSON.stringify([TM.view, document.querySelector('.tm-box canvas') && document.querySelector('.tm-box canvas').toDataURL().length])") != before, 'a change pressed on Tree moves the map'); a.shot('full-tree-change')
        a.menu('home'); a.pg.keyboard.press('Control+k'); a.wait(1500); a.pg.keyboard.type('All Natur', delay=20); a.wait(700); a.shot('full-search'); a.pg.keyboard.press('Enter'); a.wait(1500); say(a.at() == 'char tree tester', 'Ctrl+K and part of a passive goes to it on Tree', a.at())
        a.menu('build'); a.pg.locator('.nj-namepick').locator('visible=true').first.select_option('second'); a.wait(1200); say(a.at().endswith(' second'), 'the name at the top switches character', a.at())
    with part(a, 'Back'):
        a.menu('home'); a.press('.dk-c[data-char=tester]'); a.at() == 'home' and a.press('.dk-c[data-char=tester]', 1500); a.press('.nj-tabbtn[data-tab=upgrades]'); a.js("bkRoll().scrollTop = 400"); a.wait(400); y = a.js("bkRoll().scrollTop"); a.menu('tree'); a.menu('craft'); a.press('#btn-high', 1500); trail = []
        for _ in range(5): a.press('#nav-back', 1100); trail.append(a.at()); trail[-1] == 'char upgrades tester' and say(y > 100 and abs(a.js("bkRoll().scrollTop") - y) < 6, 'Back finds the page at the height it was left', (y, a.js("bkRoll().scrollTop")))
        say(trail == ['craft', 'char tree tester', 'char upgrades tester', 'char overview tester', 'home'], 'Back goes the way you came, and ends on Home', trail); say(not a.pg.locator('#nav-back').is_visible(), 'there is no Back on Home')
    with part(a, 'Light and dark'):
        bg = lambda: a.js("(() => { const c = document.createElement('canvas').getContext('2d'); let e = document.querySelector('.pg'), g; do { c.clearRect(0, 0, 1, 1); c.fillStyle = getComputedStyle(e).backgroundColor; c.fillRect(0, 0, 1, 1); g = c.getImageData(0, 0, 1, 1).data; e = e.parentElement; } while (e && !g[3]); return (0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]) / 255; })()")
        for light in (False, True):   # Windows itself is turned, with the app open
            if WIN: windows_light(light)
            else: a.pg.emulate_media(color_scheme='light' if light else 'dark')
            a.wait(2500); g = bg(); say(g > .8 if light else g < .2, 'the page turns %s with Windows' % ('light' if light else 'dark'), g)
            if WIN: say(a.bar() > .8 if light else a.bar() < .3, 'and its title bar', a.bar())
        a.menu('settings'); a.press('label[data-sw=look]:has(input[value=dark])', 1500); say(bg() < .2, 'Dark in Settings turns the page dark on a light Windows', bg())
        if WIN: say(a.bar() < .3, 'and its title bar', a.bar())
        for k in ('home', 'build', 'skills', 'tree', 'craft', 'strats', 'settings'): a.menu(k); see(a, 'dark-' + k, 1, False)
        for c in ('gold', 'crimson'):
            a.menu('settings'); a.press('label[data-sw=%s]:has(input[name=set-theme])' % c, 900)
            for k in ('home', 'build', 'skills', 'tree', 'craft', 'strats', 'settings') if c == 'gold' else ('home', 'build'): a.menu(k); see(a, c + '-' + k, 1, False)
    drawn = lambda: a.js("[...document.querySelectorAll('.nj-tab[data-tab=overview] details.nj-log')].filter(x => x.getClientRects().length).every(x => x.open)")
    with part(a, 'What a player leaves behind'):   # one of everything that is saved, each by pressing it
        a.menu('home'); a.js("HOME_AT = 'second'; homeDraw()"); a.press('.dk-pen'); a.pg.fill('.nj-renamein', 'Renamed One'); a.press('.nj-renamecard button[type=submit]', 1200); say('Renamed One' in a.text('#home-hero h1'), 'a character is renamed with the pencil', a.text('#home-hero h1'))
        a.press('.dk-c[data-char=tester]'); a.press('.dk-c[data-char=tester]', 1500); a.press('.ov-all[data-all=overview]'); say(drawn(), 'Open everything opens all of Build'); a.press('.nj-tabbtn[data-tab=upgrades]'); a.press('#sec-budget > summary'); p = a.pg.locator('[data-draw=buys] .by-p input').first; p.fill('0.31'); p.press('Enter'); a.wait(800)
        a.menu('strats'); a.press('[role=tab][data-strat=maps]'); a.js("StratsKit.open(StratsKit.farms[0].id)"); a.wait(900); a.press('.st-all'); say(a.js("[...document.querySelectorAll('#view-strats details.nj-log')].filter(x => x.getClientRects().length).every(x => x.open)"), 'and on a farm'); a.menu('settings'); a.pg.fill('#bud-in', '25'); a.press('#bud-save')
        a.menu('home'); a.pg.fill('#desk-drop textarea', ITEM); a.pg.press('#desk-drop textarea', 'Enter'); a.wait(800); answered(a); say(a.at() == 'craft' and len(a.text('#triage h3')) > 2, 'a drop pasted on Home gets its answer on Craft', a.text('#triage')); a.shot('full-craft-drop')
        a.press('.copy-plan', 500); c = clipboard() if WIN else a.js("navigator.clipboard.readText()"); m = re.search(r'Next step: (?:.*?: )?(?:Use )?([\w\' ]+)', c); say(m and like(m[1].strip()[:12]) in like(a.text('#results')), 'Copy on a plan puts its next step on the clipboard', c[:300]); a.press('.trk-start', 1200); say(a.pg.locator('#trk-stop').is_visible(), 'a craft is followed')
    def kept(): return {'characters': {k: v for k, v in a.store().items()}, 'craft': a.js("localStorage.getItem('poe2craft.v1')"), 'look': a.js("[document.documentElement.dataset.look, getComputedStyle(document.querySelector('.pg')).getPropertyValue('--accent') || ''].join()")}
    def there(what):   # the same things, looked for on the page
        a.menu('home'); a.js("HOME_AT = 'tester'; homeDraw()"); H = a.text('#home-cards') or a.js("document.querySelector('#view-home').innerText"); say(all(x in H for x in ('Renamed One', 'Tester', 'Added By Hand')), what + ': every character is there, and the new name', H); say(a.text('#home-hero .dk-l li:first-child .dk-w > b').startswith('Enhanced Barrier'), what + ': the step that was done stays done', a.text('#home-hero'))
        a.press('.dk-c[data-char=tester]', 1500); a.clear(); a.press('.nj-tabbtn[data-tab=upgrades]', 1200); a.js("document.querySelector('#sec-budget').open = true"); a.wait(600); v = a.js("[...document.querySelectorAll('[data-draw=buys] .by-p input')].map(x => x.value).join()"); say('0.31' in v, what + ': the price typed under Best buys', v)
        a.menu('settings'); say(a.pg.input_value('#bud-in') == '25', what + ': the budget', a.pg.input_value('#bud-in')); say(a.js("document.querySelector('input[name=set-look]:checked').value + document.querySelector('input[name=set-theme]:checked').value") == 'darkcrimson', what + ': dark, and the colour'); a.menu('craft'); a.pg.wait_for_selector('#item-text'); answered(a); say('Test Loop' in a.pg.input_value('#item-text') and a.pg.locator('#trk-stop').is_visible(), what + ': the craft goes on', a.pg.input_value('#item-text')[:80])
    with part(a, 'Closed and opened again'):
        was = kept(); say(a.close(), 'the cross closes the app'); frames = []; a.open(frames if WIN else None); now = kept(); say(now['craft'] == was['craft'] and now['look'] == was['look'], 'the look and the crafts are as they were', (was['look'], now['look'])); gone = [k for k, d in was['characters'].items() if k.startswith(CHARS) and json.dumps(d, sort_keys=True) != json.dumps(now['characters'].get(k), sort_keys=True)]; say(len(was['characters']) > 4 and not gone, 'every character is the same to the letter', gone)
        if WIN:   # dark on a light Windows: one pale picture is a flash
            pale = [i for i, m in enumerate(frames) if sum(light_of(m.getpixel((m.width * x // 6, m.height * y // 6))[:3]) > .7 for x in range(1, 6) for y in range(1, 6)) > 12]; say(len(frames) > 10 and not pale, 'no pale flash while it opens (%d pictures)' % len(frames), pale); [frames[i].save(os.path.join(A.out, 'flash-%d.png' % i)) for i in pale[:3]]
        there('opened again'); a.menu('home'); a.press('.dk-c[data-char=tester]', 800); a.at() == 'home' and a.press('.dk-c[data-char=tester]', 1500); a.press('.nj-tabbtn[data-tab=overview]') if 'overview' not in a.at() else None; say(drawn(), 'Build is still open all the way'); a.menu('strats'); say(a.js("[...document.querySelectorAll('#view-strats details.nj-log')].filter(x => x.getClientRects().length).every(x => x.open)"), 'and so is the farm')
    f = ''
    with part(a, 'A backup, on to another PC'):
        a.menu('settings'); dl = os.path.join(os.path.expanduser('~'), 'Downloads'); new = lambda: [os.path.join(dl, x) for x in (os.listdir(dl) if os.path.isdir(dl) else []) if x.startswith('exile-desk-backup') and x.endswith('.json') and os.path.getmtime(os.path.join(dl, x)) > t - 2]; t = time.time(); got = []; a.pg.on('download', lambda d: got.append(d)); backup_open(a); a.press('button:text-is("Save a backup")', 2500); F = until(new, 8)
        if F: f = F[0]
        elif got: f = os.path.join(TMP, 'saved.json'); got[0].save_as(f)
        say(f, 'Save a backup writes a file' + (' in Downloads' if F else '')); B = json.load(open(f, encoding='utf-8')); was = kept(); say(a.close(), 'closed again'); a = App(P, 'another-pc').open(); say(a.pg.locator('#fs-code').is_visible(), 'the other PC starts empty')
        a.menu('settings'); pick(a, 'button:text-is("Restore a backup")', f); a.wait(5000); a.clear(); now = kept(); lost = [k for k in B['docs'] if k.startswith(CHARS) and {x: y for x, y in was['characters'][k].items() if not x.startswith('__')} != {x: y for x, y in (now['characters'].get(k) or {}).items() if not x.startswith('__')}]; say(len([k for k in B['docs'] if k.startswith(CHARS)]) == 3 and not lost, 'every character came over whole', lost); there('on the other PC')
        a.menu('settings'); a.press('button:text-is("Open the sample character")', 2000); a.clear(); say(a.at() == 'char overview sample', 'the sample character opens', a.at()); a.menu('home'); n = a.js("document.querySelectorAll('.dk-c[data-char]').length"); say(n == 4, 'beside the other three', n); a.shot('full-with-sample')
        a.menu('settings'); t = time.time(); got.clear(); f2 = ''; a.pg.on('download', lambda d: got.append(d)); backup_open(a); a.press('button:text-is("Save a backup")', 2500); F = until(new, 8); f2 = F[-1] if F else os.path.join(TMP, 'saved2.json'); F or got[0].save_as(f2); a.js("sampleGone()"); a.wait(1500); say(CHARS + 'sample' not in a.store(), 'the sample is removed'); a.menu('settings'); pick(a, 'button:text-is("Restore a backup")', f2); a.wait(5000); say(CHARS + 'sample' in a.store() and len([k for k in a.store() if k.startswith(CHARS)]) == 4, 'and a backup with it in brings back all four')
    with part(a, 'Errors'): say(not a.errs, 'no script error anywhere', a.errs)
    own = {u: s for u, s in a.missing.items() if '127.0.0.1' in u}; say(not own, 'nothing of the app\'s own is missing', own); far = {u: s for u, s in a.missing.items() if u not in own}; print('      from other sites, not loaded: %s' % (far or 'nothing')); a.close()

# ---------- an analysis, pressed in the window ----------
def decode(c): return zlib.decompress(base64.urlsafe_b64decode(c + '=' * (-len(c) % 4))).decode('utf-8')
def encode(x): return base64.urlsafe_b64encode(zlib.compress(x.encode('utf-8'), 9)).decode()
def analyse(a, n):
    t = time.time(); seen = None; old = a.store()[CHARS + 'tester'].get('analysis', {}).get('done_at') if n > 1 else None
    a.pg.locator('button:text-is("Run the deep analysis"), button:text-is("Run it again")').locator('visible=true').first.click(); a.wait(3000); a.shot('analysis-%d-started' % n)
    while time.time() - t < 2700:
        d = a.store()[CHARS + 'tester'].get('analysis') or {}
        if d.get('status') == 'done' and not d.get('basic') and d.get('done_at') != old: break
        now = a.js("(document.querySelector('.nj-prog, .rn-t, [data-draw=an_run]') || {}).innerText || ''").split('\n')[0][:90]
        if now != seen: print('      %4d s %s' % (time.time() - t, now), flush=True); seen = now
        if time.time() - t > 120 and not os.path.exists(os.path.join(A.out, 'analysis-%d-running.png' % n)): a.shot('analysis-%d-running' % n)
        time.sleep(5)
    else: say(False, 'analysis %d finishes' % n, a.js("document.querySelector('.nj-view.on').innerText")[:600]); return None
    say(True, 'analysis %d finishes, after %d s' % (n, time.time() - t)); a.wait(2500); a.clear(); return d
def analyse_part(P):
    r = None; a = App(P, 'pc'); d = os.path.join(a.home, 'appdata', 'characters'); os.makedirs(d); doc = made_up('tester', 'Tester')[CHARS + 'tester']; doc.pop('analysis'); json.dump(dict(doc, __updated='2026-12-01T00:00:00.000Z'), open(os.path.join(d, urllib.parse.quote_plus(CHARS + 'tester') + '.json'), 'w', encoding='utf-8')); a.open()
    with part(a, 'An analysis'):
        a.js("saveSettings({ tour: { home: 1, char: 1 } })"); a.wait(500); a.menu('settings'); a.pg.fill('#bud-in', '50'); a.press('#bud-save'); a.menu('home'); a.press('.dk-c[data-char=tester]', 1500); a.at() == 'home' and a.press('.dk-c[data-char=tester]', 1500); a.shot('analysis-0-before')
        if not a.pg.locator('button:text-is("Run the deep analysis")').locator('visible=true').count(): a.press('#char-analyse, #b-analyse, button:text-is("Analyse")', 4000)
        r = analyse(a, 1)
        if not r: return
        say(a.pg.locator('.dn-card').count() == 1, 'it says that the analysis is done'); one_step(a, 'tester', False); say(not a.pg.locator('.dn-card').count(), 'and is out of the way once the page is used')
        for k in ('home', 'build', 'skills', 'tree'): a.menu(k); see(a, 'analysed-' + k, 2)
    if not r: a.close(); return
    with part(a, 'The plan after you follow it'):   # a passive step of the plan is taken, in the build code itself
        U = {u['rank']: u for u in r['detail']['upgrades']}; P3 = r['detail']['plans']; steps = next(p for p in P3['list'] if p['id'] == P3['default'])['steps']; u = next(U[s['rank']] for s in steps if (U[s['rank']].get('nodes') or {}).get('add') and not U[s['rank']]['nodes'].get('from_levels')); N = u['nodes']; x = decode(CODE)
        specs = re.findall(r'<Spec\b[^>]*\bnodes="([^"]*)"', x); ids = lambda L: [str(i['id'] if isinstance(i, dict) else i) for i in L or []]; take, drop = ids(N['add']), ids(N.get('drop')); have = max(specs, key=len).split(','); new = [i for i in have if i not in drop] + [i for i in take if i not in have]; say(len(new) != len(have) or set(new) != set(have), 'the step to take: %s, %d passives in, %d out' % (u['upgrade'], len(take), len(drop)))
        y = encode(x.replace('nodes="%s"' % ','.join(have), 'nodes="%s"' % ','.join(new))); a.menu('build'); a.press('#char-more > summary'); a.press('#code-open'); a.pg.fill('#code-in', y); a.press('#code-save', 6000); a.shot('analysis-2-new-code'); say(not a.pg.locator('#sec-code').is_visible() and 'Claude chat' not in a.js("document.querySelector('.nj-view.on').innerText"), 'the new code is taken, its box closes, and no word of a chat'); r2 = analyse(a, 2)
        if not r2: return
        one_step(a, 'tester', False); a.press('.nj-tabbtn[data-tab=upgrades]') if 'upgrades' not in a.at() else None; M = (r2['detail'].get('moved') or {}).get('old') or []; name = re.sub(r' \(.*', '', u['upgrade']); print('      ' + json.dumps([[m.get('n'), m.get('state'), m.get('why')] for m in M], ensure_ascii=False)[:3000])
        say(a.pg.locator('.mv-d').count() and 'What became of the last plan' in a.js("document.querySelector('.mv-d').textContent"), 'Upgrades says what became of the last plan'); a.js("(() => { const e = document.querySelector('.mv-d'); let p = e; while (p) { if (p.tagName === 'DETAILS') p.open = true; p = p.parentElement; } e.scrollIntoView(); })()"); a.wait(600); a.shot('analysis-2-last-plan')
        say(any(m['state'] == 'done' and name in m['n'] for m in M), 'with the step that was taken as done: ' + name, [(m.get('n'), m.get('state')) for m in M]); no = [m['n'] for m in M if m['state'] == 'gone' and not m.get('why')]; say(not no, 'and a reason for each one dropped (%d)' % sum(m['state'] == 'gone' for m in M), no); say(name not in [re.sub(r' \(.*', '', q['upgrade']) for q in r2['detail']['upgrades']], 'and it is not asked for again')
        for k in ('home', 'build', 'tree'): a.menu(k); see(a, 'followed-' + k, 1)
    a.close()

t0 = time.time()
if not WIN: skip('the window itself: its title, frame, title bar, smallest size, colour while it opens, and Windows turning light')
try:
    if WIN: debug(True); windows_light(True)
    with sync_playwright() as P: (analyse_part if A.analyse else window_part)(P)
except Exception: say(False, 'the test broke off', traceback.format_exc()[-1500:])
finally:
    if WIN: debug(False)
    shutil.rmtree(TMP, ignore_errors=True)
json.dump(pages, open(os.path.join(A.out, 'pages.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print('\n%d held, %d are wrong%s, %d pages, in %d minutes' % (held, len(bad), ': ' + '; '.join(bad) if bad else '', len(pages), round((time.time() - t0) / 60))); sys.exit(bool(bad))
