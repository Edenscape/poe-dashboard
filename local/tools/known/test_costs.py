#!/usr/bin/env python3
"""test_costs.py: each crafting step says what it costs, and a craft that is over is summed up (steps and ended in src/high.js, trackDraw in src/craft_app.js). About a minute.

  python3 -X utf8 local/tools/known/test_costs.py

One ring followed copy by copy to its end, one stopped halfway and one with an exact goal, on the real page; prices are the copy in prices.json; and the sums by themselves. Needs what the stress test needs. Works on a copy."""
import os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, os.path.join(HERE, '..', 'stress'))
from page import page
bad = 0
def say(ok, name, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + name + (': ' + str(more)[:900] if not ok else ''), flush=True)
item = lambda name, L: '\n'.join(['Item Class: Rings', 'Rarity: Rare', name, 'Sapphire Ring', '--------', 'Item Level: 82', '--------'] + L)
tmp = tempfile.mkdtemp(prefix='costs-'); repo = os.path.join(tmp, 'repo'); shutil.copytree(REPO, repo, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(repo, 'local', 'data', 'cr_prices.json')); tmp = os.path.join(tmp, 'page')
subprocess.run(['bash', os.path.join(HERE, '..', 'stress', 'setup.sh'), repo, tmp], check=True, stdout=subprocess.DEVNULL)
with page(os.path.join(tmp, 'dash')) as pg:
    clip = lambda t: pg.evaluate("async t => { const r = await document.querySelector('#craft .cr').__crClip(t, () => {}); await new Promise(r => setTimeout(r, 500)); return r || {}; }", t)
    track = lambda: pg.evaluate("() => { const p = document.querySelector('#p-track'); return p.hidden ? '' : p.innerText; }"); rows = lambda: pg.evaluate("[...document.querySelectorAll('#trk .trk-cost li .num')].map(x => x.textContent)")
    # the sums by themselves: a free step, one without a price, another item, and a long craft
    S = pg.evaluate("""() => { const o = { esc: x => x, money: x => x + ' ex', like: x => x + ' ex', est: x => 'at least ' + x / 2, pay: (v, f) => ['', v > 0 ? f ? 'likely pays' : 'could go either way' : 'likely a loss'] }, d = h => { const e = document.createElement('div'); e.innerHTML = h; return [...e.querySelectorAll('li, .trk-total, .note')].map(x => x.textContent); }, x = (op, cost, omens) => ({ op, cost, omens: omens || [], what: 'copied the item \u2014 miss' }), C = window.craftLists;
      return { a: d(C.steps([x('Bone', 3, ['Omen A']), x('Reveal', 0), x('New item', 5), x('Odd orb', null)], o, 'Total')), long: d(C.steps(Array(14).fill(0).map((_, i) => x(i % 2 ? 'Chaos Orb' : 'Exalted Orb', 2)), o, 'Total')), e: [[10, 2, 50], [10, 2, 13], [10, 2, 9]].map(([start, spent, now]) => d(C.ended({ log: [x('Bone', spent)], start, spent, exp: 4 }, now, o)).join(' | ')), own: d(C.ended({ log: [x('Bone', 2)], start: 1, spent: 2, exp: 4 }, null, o)).join(' | '),
        log: d(C.crafts([{ id: 'a', name: 'Ring', goal: 'Life', done: true, steps: 1, spent: 2, exp: 400 }], Object.assign({ money: o.money, sgn: o.money, divTxt: o.money, div: 1, n: 9, more: () => '', state: () => '' }, { esc: o.esc }))).join(' | ') }; }""")
    say(S['a'][:4] == ['Bone with Omen AMiss3 ex', 'RevealMissfree', 'Another itemMiss5 ex', 'Odd orbMissno price'] and S['a'][4] == 'Total8 ex + ?' and 'not in the total' in S['a'][5], 'every step has its cost, and one without a price is said', S['a'])
    say(S['long'] == ['Exalted Orb \u00d7 714 ex', 'Chaos Orb \u00d7 714 ex', 'Total28 ex'], 'a long craft is one row an orb', S['long'])
    say('likely paid' in S['e'][0] and 'either way' in S['e'][1] and 'likely a loss' in S['e'][2] and 'at least 25' in S['e'][0] and 'Worth' not in S['own'], 'what came of it, by the low end, and nothing about a sale for an item of your own', [S['e'], S['own']])
    say(all('counting a new item if this one failsabout 4 ex' in x and 'plan expected' not in x for x in S['e'] + [S['own']]), 'the plan\'s figure says that it counts a new item, so it is not read as orbs to spend', [S['e'], S['own']])
    say('the plans expected 400 ex, new items included.' in S['log'] and '(plan: about 400 ex, new items included)' in S['log'], 'and so does Your crafts', S['log'])
    # a craft to its end: four good mods on top of two, so nothing is left to add
    L = ['+110 to maximum Life', '+43% to Fire Resistance']; r = clip(item('Known Cost', L)); m = re.search(r'([\d.]+ \w+)$', r.get('odds') or ''); card = pg.evaluate("(document.querySelector('#results .top1 .mv-c') || {}).innerText || ''")
    say(m and 'This step' in card and m[1] in card, 'the step on the plan says what it costs, as the box does', [r.get('odds'), card])
    for k, l in enumerate(['+22% to Chaos Resistance (desecrated)', '+44% to Cold Resistance', 'Adds 16 to 29 Fire damage to Attacks', 'Adds 1 to 44 Lightning damage to Attacks']):
        L = L + [l]; r = clip(item('Known Cost', L)); t = track(); n = rows()
        say(len(n) == k + 1 and ('Total so far' in t if k < 3 else True), 'after step %d there are %d costs and a total' % (k + 1, k + 1), [n, t[-300:]])
    say('What this craft cost' in t and 'Total' in t and 'so far' not in t and 'Worth now' in t and not pg.evaluate("document.querySelector('#trk-stop').offsetParent"), 'a full item ends it, summed up', t)
    say(re.search(r'Spent .+ in 4 steps\.', r.get('text') or ''), 'and the box says what it came to', r)
    say(not re.search(r'plan expected|average', r.get('text') or ''), 'and holds it to no figure of the plan', r)
    say(pg.evaluate("document.querySelectorAll('#crafts-view .cl-steps li').length") == 4, 'Your crafts keeps the steps')
    clip(item('Known Other', ['+110 to maximum Life', '+43% to Fire Resistance'])); say('craft cost' not in track(), 'another item takes the summary away', track())
    # stopped halfway
    clip(item('Known Other', ['+110 to maximum Life', '+43% to Fire Resistance', '15% increased Mana Regeneration Rate (desecrated)'])); pg.evaluate("document.querySelector('#trk-stop').click()"); t = track(); say('What this craft cost' in t and len(rows()) == 1 and 'counting a new item' not in t, 'Stop sums up what was done, without holding it to the plan', t)
    # a full item that missed: Stop and sell it
    L = ['+110 to maximum Life', '+43% to Fire Resistance']; clip(item('Known Miss', L))
    for l in ('15% increased Mana Regeneration Rate (desecrated)', '+30 to Accuracy Rating', '+44% to Cold Resistance', '+22 to maximum Mana'): L = L + [l]; r = clip(item('Known Miss', L))
    t = track(); say('Stop' in (r.get('title') or '') and 'What this craft cost' in t and 'so far\n' not in t and len(rows()) == 4 and re.search(r'Spent .+ in 4 steps', r.get('text') or ''), 'told to stop, it is summed up too, and in the box', [r.get('title'), r.get('text'), t[-400:]])
    # an exact goal, met
    clip(item('Known Exact', ['+110 to maximum Life', '+43% to Fire Resistance'])); pg.wait_for_selector('#ideas [data-idpick]', state='attached', timeout=60000); pg.evaluate("document.querySelector('#ideas [data-idpick]').click()"); pg.wait_for_timeout(1000)
    pg.wait_for_function("!document.querySelector('#craft .cr #btn-plan').disabled && document.querySelector('#results .trk-start')", timeout=60000); pg.evaluate("document.querySelector('#results .trk-start').click()"); pg.wait_for_timeout(500)
    L = ['+110 to maximum Life', '+43% to Fire Resistance']
    for k in range(3):   # the mod it aims for, at the middle of its range, as the page words it (the first step is often a bone)
        m = re.search(r'Aiming for:\n(.+?)(?: \(T\d|\n| \u00b7)', track())
        if not m: break
        L = L + [re.sub(r'(Cold|Fire|Lightning) or \w+', r'\1', re.sub(r'(\d+)\u2013(\d+)', lambda x: str((int(x[1]) + int(x[2])) // 2), m[1])) + ('' if k else ' (desecrated)')]; r = clip(item('Known Exact', L))
    t = track(); say('Done: ' in t and 'What this craft cost' in t and 'counting a new item if this one fails' in t and len(rows()) == len(L) - 2, 'an exact goal that is met is summed up, beside the plan\'s average', [L, t[:900]])
    say(not pg.errs, 'no script errors', pg.errs)
print('%d wrong' % bad if bad else 'all hold'); sys.exit(bool(bad))
