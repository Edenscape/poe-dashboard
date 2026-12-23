#!/usr/bin/env python3
"""test_ahead.py <app built with a console, run as --serve>
Presses "Run the deep analysis" the way the page does, on a small made-up build, with nothing installed but Git and uv, and waits
until the app has measured it by itself. Prints how long each part took. The Windows check on GitHub runs this."""
import http.cookiejar, json, os, subprocess, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
env = dict(os.environ, POE2_DASHBOARD_HOME=os.path.abspath('test-home'), POE2_DASHBOARD_OPENED=os.path.abspath('opened.txt'))
app = subprocess.Popen([sys.argv[1], '--serve'], env=env, stdout=subprocess.PIPE, text=True)
url = app.stdout.readline().strip(); base = url.split('/start')[0]; print('app at', base)
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())); web.open(url).read()
def api(path, body=None):
    r = urllib.request.Request(base + '/api/' + path, data=json.dumps(body).encode() if body is not None else None, headers={'Content-Type': 'application/json', 'Origin': base})
    return json.loads(web.open(r, timeout=60).read())
R = json.load(open(os.path.join(HERE, 'test_request.json'), encoding='utf-8')); t = time.time(); seen = None
if os.name == 'nt':   # a Path of Building save where Path of Building puts it
    import base64, urllib.parse, zlib
    d = os.path.join(os.path.expanduser('~'), 'Documents', 'Path of Building (PoE2)', 'Builds', 'Test'); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'My warrior.xml'), 'w', encoding='utf-8').write(zlib.decompress(base64.urlsafe_b64decode(R['code'])).decode())
    p = api('pob'); print('saves', p); assert p['found'] and p['builds'][0]['file'] == 'Test/My warrior.xml'
    assert 'PathOfBuilding2' in api('pob/build?file=' + urllib.parse.quote(p['builds'][0]['file']))['xml']
print('setup', api('setup'))
try: print('started', {k: v for k, v in api('deep', {'id': R['id'], 'name': R['name'], 'request': R}).items() if k in ('ahead', 'opened')})
except Exception as e: print('no answer (Windows may be asking what to open claude:// links with):', e)
a = {}
while time.time() - t < 1500:
    time.sleep(5); L = [x for x in api('deep')['analyses'] if x['id'] == R['id']]; a = (L[0].get('ahead') if L else None) or {}
    now = (a.get('state'), a.get('stage'))
    if now != seen: print('%4ds %s' % (time.time() - t, a), flush=True); seen = now
    if a.get('state') in ('ready', 'failed'): break
work = api('setup')['work']
for f in ('ahead.json', 'ahead.log'): print('---', f); print(open(os.path.join(work, 'analyses', R['id'], f), encoding='utf-8', errors='replace').read()[-2500:])
run = os.path.join(os.path.expanduser('~'), 'poe2-analysis', 'runs', R['id'])   # then the head start: the what-ifs measured while Claude plans
while a.get('state') == 'ready' and os.path.exists(os.path.join(run, 'behind')) and time.time() - t < 2100: time.sleep(3)
for f in ('behind.log', 'timing.log'):
    try: print('---', f); print(open(os.path.join(run, f), encoding='utf-8', errors='replace').read()[-3500:])
    except OSError as e: print(e); a = {} if f == 'timing.log' else a
print('main skill', (json.load(open(os.path.join(work, 'analyses', R['id'], 'ahead.json'), encoding='utf-8'))).get('main_skill_pick'))
print('setup', api('setup').get('tools')); app.kill()
if a.get('state') != 'ready':
    h = os.path.join(os.path.expanduser('~'), 'poe2-analysis')
    for f in os.listdir(h) if os.path.isdir(h) else []:
        if f.endswith('.log'): print('---', f); print(open(os.path.join(h, f), encoding='utf-8', errors='replace').read()[-3000:])
    sys.exit(1)
