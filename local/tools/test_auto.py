#!/usr/bin/env python3
"""test_auto.py <app built with a console, run as --serve> [request.json]
Runs a whole deep analysis the way the page's "Run the deep analysis" button does, with no Claude, and checks the result."""
import http.cookiejar, json, os, subprocess, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
env = dict(os.environ, POE2_DASHBOARD_HOME=os.path.abspath('test-auto'), POE2_DASHBOARD_OPENED=os.path.abspath('opened-auto.txt'))
app = subprocess.Popen([sys.argv[1], '--serve'], env=env, stdout=subprocess.PIPE, text=True)
url = app.stdout.readline().strip(); base = url.split('/start')[0]
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())); web.open(url).read()
def api(path, body=None):
    r = urllib.request.Request(base + '/api/' + path, data=json.dumps(body).encode() if body is not None else None, headers={'Content-Type': 'application/json', 'Origin': base})
    return json.loads(web.open(r, timeout=60).read())
R = json.load(open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'test_request.json'), encoding='utf-8')); R.update(by='app'); R['budget_div'] = R.get('budget_div') or 50
t = time.time(); seen = None; row = {}
print('started', api('deep', {'id': R['id'], 'name': R.get('name') or 'x', 'request': R}))
while time.time() - t < 2400:
    time.sleep(4); row = next((x for x in api('deep')['analyses'] if x['id'] == R['id']), {}); p, a = row.get('progress') or {}, row.get('ahead') or {}
    now = (p.get('stage'), a.get('stage'), a.get('state'))
    if now != seen: print('%4ds %s eta %s' % (time.time() - t, now, row.get('eta')), flush=True); seen = now
    if row.get('result') == 'ready' or a.get('state') == 'failed': break
work = api('setup')['work']; ok = row.get('result') == 'ready'
if ok:
    r = api('deep/result?id=' + R['id']); d = r['analysis']['detail']; s = json.dumps({k: v for k, v in r['analysis'].items() if k != 'plan'})
    assert r['kind'] == 'poe2-dashboard-analysis' and r['analysis']['by'] == 'app' and r['analysis']['status'] == 'done' and d['summary'] and d['live'] and d['whatif'], 'the result is not complete'
    assert not any(x in s for x in ('{dps}', '{ehp}', '{sus}', '__delete__')), 'a number was left out'
    assert not os.path.exists('opened-auto.txt'), 'it opened something'
    print('%ds: %s' % (time.time() - t, r['analysis']['headline']))
    for f in r['analysis']['findings']: print('  *', f)
    for u in d['upgrades']: print('  %2d %-7s %-60s %7s %7s  %s' % (u['rank'], u['cost'], u['upgrade'][:60], u['gain_dps'], u['gain_ehp'], 'trade' if u.get('links') else ''))
    api('deep/done', {'id': R['id']})
else: print(open(os.path.join(work, 'analyses', R['id'], 'ahead.log'), encoding='utf-8', errors='replace').read()[-4000:]); print(row)
f = os.path.join(os.path.expanduser('~'), 'poe2-analysis', 'runs', R['id'], 'timing.log')
print(open(f, encoding='utf-8', errors='replace').read()[-1800:] if os.path.exists(f) else ''); app.kill(); sys.exit(not ok)
