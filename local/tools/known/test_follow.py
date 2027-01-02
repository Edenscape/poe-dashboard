#!/usr/bin/env python3
"""test_follow.py: a followed goal goes on at once after each copy, on the real page (TRK.from.smart in src/craft_app.js). About a minute.

  python3 -X utf8 local/tools/known/test_follow.py [--show]

A ring with two mods picked by hand, followed copy by copy. Held to: the plan that adapts is the one followed, the next step comes without working the plan out again, the box and the page agree, the page opened again
says the same step, and Stop lists the other ways to make it again. Needs what test_costs.py needs. Works on a copy."""
import os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
bad = 0; show = '--show' in sys.argv
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + str(more)[:900] if show or not ok else ''), flush=True)
item = lambda L: '\n'.join(['Item Class: Rings', 'Rarity: Rare', 'Known Follow', 'Sapphire Ring', '--------', 'Item Level: 82', '--------'] + L)
tmp = tempfile.mkdtemp(prefix='follow-'); repo = os.path.join(tmp, 'repo'); shutil.copytree(REPO, repo, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(repo, 'local', 'data', 'cr_prices.json')); tmp = os.path.join(tmp, 'page')
subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), repo, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    clip = lambda t: pg.evaluate("async t => { const t0 = performance.now(), r = await document.querySelector('#craft .cr').__crClip(t, () => {}) || {}; r.ms = Math.round(performance.now() - t0); r.head = document.querySelector('#craft .cr #triage h3').textContent; r.routes = (document.querySelector('#plan-note').textContent.match(/^(\\d+) routes/) || [])[1]; return r; }", t)
    idle = lambda: pg.wait_for_function("!document.querySelector('#craft .cr #btn-plan').disabled", timeout=90000)
    base = ['+110 to maximum Life', '+20 to maximum Mana', '+12% to Fire Resistance', '+9 to Dexterity']
    clip(item(base)); pg.wait_for_selector('#ideas [data-idpick]', state='attached', timeout=60000); pg.evaluate("document.querySelector('#ideas [data-idpick]').click()"); pg.wait_for_timeout(1200); idle()
    pg.evaluate("document.querySelector('#results .trk-start').click()"); pg.wait_for_timeout(300); routes = lambda: int(re.match(r'(\d+) routes|$', pg.evaluate("document.querySelector('#plan-note').textContent"))[1] or 0); say(routes() > 50, 'the first plan looks at every way', routes())
    last = None
    for k, L in enumerate((base + ['+15 to Strength'], base + ['+15 to Strength', '+30 to Accuracy Rating'], base[:1] + base[2:] + ['+15 to Strength', '+30 to Accuracy Rating'])):
        last = r = clip(item(L)); over = 'Start again' in r.get('title', '')
        say(r['routes'] == '1' and r['ms'] < 2500, 'step %d: only the followed plan, and at once' % (k + 1), {x: r.get(x) for x in ('ms', 'routes', 'title', 'step', 'odds', 'head')})
        say(('Start again' in r['head']) == over and ('Keep going' in r['head'] or over or 'more to finish' in r['head']), 'the page agrees with the box', [r['head'], r.get('title')])
    pg.wait_for_timeout(600); again = clip(item(L)); say(again.get('step') == last.get('step'), 'the same copy again says the same', [again.get('step'), last.get('step')])
    pg.reload(); pg.wait_for_timeout(3000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_timeout(2500); idle(); r = clip(item(L)); say(r.get('step') == last.get('step') and r.get('title') == last.get('title'), 'opened again it goes on with the same step', [r.get('title'), r.get('step'), last.get('title'), last.get('step')])
    pg.evaluate("document.querySelector('#trk-stop').click()"); pg.wait_for_timeout(300); idle(); pg.wait_for_timeout(300); idle(); say(routes() > 50, 'Stop looks at the other ways again', routes())
    say(not pg.errs, 'no script errors', pg.errs)
print('%d wrong' % bad if bad else 'all hold'); sys.exit(bool(bad))
