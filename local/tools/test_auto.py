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
R = json.load(open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'test_request.json'), encoding='utf-8')); EXPECT = R.pop('expect', None); R.update(by='app'); R['budget_div'] = R.get('budget_div') or 50
t = time.time(); seen = None; row = {}; early = {}; when = {}
print('started', api('deep', {'id': R['id'], 'name': R.get('name') or 'x', 'request': R}))
while time.time() - t < 2400:
    time.sleep(4); row = next((x for x in api('deep')['analyses'] if x['id'] == R['id']), {}); p, a = row.get('progress') or {}, row.get('ahead') or {}
    if p.get('early'):
        early = p['early']; when.setdefault('numbers', round(time.time() - t))
        if early.get('plan'): when.setdefault('plan', round(time.time() - t))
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
    print('shown early after', when, 's:', json.dumps(early, ensure_ascii=False)[:1500]); json.dump({'early': early, 'result': r, 'when': when}, open('early-auto.json', 'w', encoding='utf-8'), ensure_ascii=False)
    api('deep/done', {'id': R['id']})
    # the checklist: every area is there and says something, whatever the build
    sys.path.insert(0, os.path.join(HERE, '..', '..', 'analysis', 'scripts')); import gaps, re
    C = {c['id']: c for c in d.get('checked') or []}; bad = []
    def must(ok_, what):
        if not ok_: bad.append(what)
    must([a for a, _ in gaps.AREAS] == list(C), 'the checklist has every area'); must(all(c['state'] in ('found', 'none', 'skipped') and c['note'] for c in C.values()), 'every area says what happened')
    KNOWN = set()   # areas the app never checks: none since 26 Dec 2026
    must(not [a for a, c in C.items() if c['state'] == 'skipped' and 'no check for this yet' in c['note']], 'no check stopped early: ' + ', '.join(a for a, c in C.items() if 'no check for this yet' in c['note']))
    names = [u['upgrade'] for u in d['upgrades']]; must(len(set(names)) == len(names), 'no upgrade is listed twice');
    # what the page showed before the end is what the result says (31 Dec 2026)
    E_ = early.get('plan') or {}; pl_ = [u for u in sorted(d['upgrades'], key=lambda u: u['rank']) if 'stacked in plan order' in u['evidence']]
    must([s_['n'] for s_ in E_.get('steps') or []] == [u['upgrade'] for u in pl_], 'the plan shown early is the plan of the result: %s, %s' % ([s_['n'] for s_ in E_.get('steps') or []], [u['upgrade'] for u in pl_]))
    must(abs((early.get('dps') or 0) / d['kpis']['sustainable_dps'] - 1) < .005 and abs((early.get('ehp') or 0) / d['kpis']['ehp'] - 1) < .005, 'the numbers shown early are the ones of the result (%s, %s)' % (early.get('dps'), early.get('ehp')))
    # rules that used to be checked by eye (27 Dec 2026): they hold for any build, so every run looks
    must(all(u.get('evidence') for u in d['upgrades']), 'every row says how it was measured')
    must(R.get('trade') == 'none' or not [u['upgrade'] for u in d['upgrades'] if u['cost'] == 'Gear' and u['upgrade'].startswith('Rare ') and 'price unchecked' not in u['evidence']], "a rare's price is a guess, and its row says so")
    plan_ = [u for u in sorted(d['upgrades'], key=lambda u: u['rank']) if 'stacked in plan order' in u['evidence']]; paid_ = [i for i, u in enumerate(plan_) if u['cost'] == 'Gear']
    must(not [u['upgrade'] for i, u in enumerate(plan_) if paid_ and i > paid_[0] and u['cost'] in ('Free', 'Points') and 'points from levelling' not in (u.get('tradeoff') or '')], 'what costs nothing comes before gear in the plan: ' + ', '.join('%s %s' % (u['rank'], u['cost']) for u in plan_))
    # one analysis, one plan (31 Dec 2026): the headline spoke of one and the page opened on another
    P3_ = d.get('plans') or {}; me_ = next((p for p in P3_.get('list') or [] if p['id'] == P3_.get('default')), None)
    must(not plan_ or me_ and [s_['rank'] for s_ in me_['steps'] if s_['rank'] in {u['rank'] for u in plan_}] == [u['rank'] for u in plan_], 'the plan the page opens on is the one the headline speaks of: %s, %s' % ([s_['rank'] for s_ in (me_ or {}).get('steps', [])], [u['rank'] for u in plan_]))
    run_ = sum(s_.get('spirit_rec') or 0 for s_ in d.get('skills') or [] if s_.get('verdict') in ('Keep', 'Use'))
    must(run_ <= (d['kpis'].get('spirit_total') or 0), 'the buffs it says to run fit your Spirit (%s of %s)' % (run_, d['kpis'].get('spirit_total')))
    must(all(c.get('state') in ('on', 'sometimes', 'mapping', 'auto') and c.get('why') for c in d.get('conditions') or []), 'every condition says whether it counts on a boss, and why')
    must(not [c['var'] for c in d.get('conditions') or [] if c['state'] in ('sometimes', 'mapping') and c.get('assumed')], 'nothing a boss may not allow is switched on by the analysis')
    must(all(t.get('rank') or t.get('note') for t in (d.get('top_players') or {}).get('list', [])), 'everything top players use has a word about it')
    # known answers: every miss a player found becomes a line in the request's "expect" (26 Dec 2026: Rage left at 0, no anoints, a passive he already had)
    X = EXPECT; k = d['kpis']; on = {c['var']: c['value'] for c in d.get('conditions') or [] if c['state'] == 'on'}
    if X:
        must(X['dps'][0] <= k['sustainable_dps'] <= X['dps'][1], 'boss DPS %s is in %s' % (k['sustainable_dps'], X['dps'])); must(X['ehp'][0] <= k['ehp'] <= X['ehp'][1], 'EHP %s is in %s' % (k['ehp'], X['ehp']))
        for v, w in (X.get('conditions') or {}).items(): must(on.get(v) == w, '%s counts as %s, not %s' % (v, w, on.get(v)))
        for v in X.get('off') or []: must(v not in on, v + ' does not count')
        for p in X.get('rows') or []: must(any(re.search(p, n) for n in names), 'the list has ' + p)
        for p in X.get('not_rows') or []: must(not any(re.search(p, n) for n in names), 'the list does not have ' + p)
        for p, w in (X.get('says') or {}).items(): must(any(re.search(p, u['upgrade']) and w in (u.get('tradeoff') or '') for u in d['upgrades']), 'the row of %s says %s' % (p, w))
        for a in X.get('found') or []: must(C.get(a, {}).get('state') == 'found', 'something was found for ' + a)
        for a, w in (X.get('notes') or {}).items(): must(w in C.get(a, {}).get('note', ''), 'the note of %s says %s' % (a, w))
        if X.get('skill'): must((d.get('skills') or [{}])[0].get('skill') == X['skill'], 'the main skill is %s, not %s' % (X['skill'], (d.get('skills') or [{}])[0].get('skill')))
        OK_ = set(X.get('skipped') or [])   # areas a small test build has nothing for (no ascendancy points, no charm slot): named in the request, so one more is still caught
        must(not [a for a, c in C.items() if c['state'] == 'skipped' and a not in KNOWN and a not in OK_], 'every area was checked, but not: ' + ', '.join(a for a, c in C.items() if c['state'] == 'skipped' and a not in OK_))
    print('checks: %d of 26 areas found something, %d nothing better, %d not checked%s' % (*(sum(c['state'] == s for c in C.values()) for s in ('found', 'none', 'skipped')), '' if not X else ', and the known answers were looked for'))
    for b in bad: print('WRONG:', b)
    ok = ok and not bad
else: print(open(os.path.join(work, 'analyses', R['id'], 'ahead.log'), encoding='utf-8', errors='replace').read()[-4000:]); print(row)
f = os.path.join(os.path.expanduser('~'), 'poe2-analysis', 'runs', R['id'], 'timing.log')
print(open(f, encoding='utf-8', errors='replace').read()[-1800:] if os.path.exists(f) else ''); app.kill(); sys.exit(not ok)
