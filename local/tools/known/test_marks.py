#!/usr/bin/env python3
"""test_marks.py: Bloodmark against Forgemark in the reroll options, through the real crafting page. About a minute.

  python3 -X utf8 local/tools/known/test_marks.py [--show] [--repo FOLDER]

Held to: what top players wear is ticked to start with and has odds, each such mod counts by how many wear it, a tick taken off stays off, and
the two marks name each other. Prices are the copy in prices.json. Needs what test_advice.py needs. Works on a copy."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); A = argparse.ArgumentParser(); A.add_argument('--show', action='store_true'); A.add_argument('--shots', default=''); A.add_argument('--repo', default=os.path.join(HERE, '..', '..', '..')); A = A.parse_args()
def item(cls, base, lines, ilvl=82, name='Known Mark'): return '\n'.join(['Item Class: ' + cls, 'Rarity: Rare', name, base, '--------', 'Item Level: %d' % ilvl, '--------'] + lines)
BOOTS = lambda ilvl=82, last='+13 to Intelligence', name='Known Mark': item('Boots', 'Sandsworn Sandals', ['30% increased Movement Speed', '+145 to maximum Life', '+120 to maximum Mana', '+42% to Fire Resistance', '+43% to Cold Resistance', last], ilvl, name)
AMULET = item('Amulets', 'Gold Amulet', ['+48 to Spirit', '+125 to maximum Life', '+100 to maximum Mana', '+13 to Strength', '+14 to Intelligence', '+42% to Fire Resistance'], name='Known Neck')
bad = 0
def say(ok, what, more=''):
    global bad; bad += not ok; print(('ok    ' if ok else 'WRONG ') + what + (': ' + str(more)[:400] if more != '' and (A.show or not ok) else ''), flush=True)
tmp = tempfile.mkdtemp(prefix='marks-'); srv = None
try:
    src = os.path.join(tmp, 'src'); shutil.copytree(A.repo, src, ignore=shutil.ignore_patterns('.git', 'node_modules', 'web')); shutil.copy(os.path.join(HERE, 'prices.json'), os.path.join(src, 'local', 'data', 'cr_prices.json'))
    exe = os.path.join(tmp, 'dash'); do = lambda c, d=src: subprocess.run(c, cwd=d, check=True, stdout=subprocess.DEVNULL)
    do([sys.executable, 'build.py']); do([sys.executable, 'local/build_download.py']); do(['go', 'build', '-o', exe, '.'], os.path.join(src, 'app'))
    srv = subprocess.Popen([exe, '--serve'], env=dict(os.environ, POE2_DASHBOARD_HOME=os.path.join(tmp, 'h'), POE2_DASHBOARD_OPENED=os.path.join(tmp, 'o')), stdout=subprocess.PIPE, text=True); url = srv.stdout.readline().strip()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport=dict(width=1400, height=950)); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.route('**/raw.githubusercontent.com/**', lambda r: r.abort())
        pg.goto(url); pg.wait_for_selector('[data-go=craft]', state='attached'); pg.wait_for_timeout(2000); pg.evaluate("document.querySelector('[data-go=craft]').click()"); pg.wait_for_selector('#item-text'); pg.wait_for_timeout(1500)
        READ = """() => ({ box: document.querySelector('#rr-sub').textContent, all: document.querySelector('#reroll').textContent, rows: [...document.querySelectorAll('#reroll details.rr')].map(d => ({ name: d.querySelector('b').textContent, vial: d.dataset.vial || '', odds: (d.querySelectorAll('summary .num')[0] || {}).textContent, cost: ([...d.querySelectorAll('summary .num')].pop() || {}).textContent, text: d.textContent, ticks: [...d.querySelectorAll('[data-blood]')].map(i => [i.dataset.blood, i.checked]) })) })"""
        def put(t):
            r = pg.evaluate("t => document.querySelector('#craft .cr').__crClip(t, () => {})", t); pg.wait_for_timeout(700); return dict(pg.evaluate(READ), said=r)
        def tick(id_): pg.evaluate("id => document.querySelector(`#reroll [data-blood=\"${id}\"]`).click()", id_); pg.wait_for_timeout(700); return pg.evaluate(READ)
        row = lambda R, k: next((r for r in R['rows'] if r['name'] == k), None); num = lambda s: float(re.sub(r'[^\d.]', '', s) or 0)
        CHILL, FREEZE, DEC = 'ConquerorsBootsImmuneToChill1', 'ConquerorsBootsImmuneToFreeze1', 'ConquerorsBootsDecompose1'
        R = put(BOOTS()); B, F = row(R, 'Bloodmark'), row(R, 'Forgemark')
        say(B and dict(B['ticks']) == {CHILL: True, FREEZE: True, DEC: False}, 'boots: chill and freeze are ticked, Decompose is not', B and B['ticks'])
        say(B and 55 <= num(B['odds']) <= 100, 'boots: the Bloodmark has odds without a press', B and B['odds'])
        say(len([r for r in R['rows'] if r['name'] == 'Bloodmark']) == 1, 'boots: only the vial for armour', [r['vial'] for r in R['rows']])
        say(B and 'Or a Forgemark:' in B['text'] and F and 'Or a Bloodmark:' in F['text'], 'the two marks name each other', [B and B['text'], F and F['text']])
        say(B and F and ('That is the better pick here' in B['text']) != ('That is the better pick here' in F['text']), 'and agree on which is better')
        say(B and '% of top players' in B['text'], 'it says how many wear one')
        if A.shots: pg.evaluate("document.querySelectorAll('#reroll details.rr').forEach(d => d.open = /mark/.test(d.querySelector('b').textContent)); let e = document.querySelector('#reroll'); while (e) { if (e.tagName === 'DETAILS') e.open = true; e = e.parentElement; }"); pg.locator('#reroll').screenshot(path=os.path.join(A.shots, 'marks.png'))
        tick(FREEZE); R1 = pg.evaluate(READ); w1 = row(R1, 'Bloodmark'); say(num(w1['odds']) < num(B['odds']) and dict(w1['ticks'])[FREEZE] is False, 'a tick taken off lowers the odds', w1['odds'])
        put(AMULET); R2 = put(BOOTS(name='Known Again')); say(dict(row(R2, 'Bloodmark')['ticks'])[FREEZE] is False, 'and stays off on the next pair')
        tick(CHILL); chill_off = pg.evaluate(READ); say(row(chill_off, 'Bloodmark')['odds'] == 'pick', 'with none ticked there are no odds', row(chill_off, 'Bloodmark')['odds'])
        say('few top players' in row(chill_off, 'Forgemark')['text'], 'and the Forgemark names no odds for it', row(chill_off, 'Forgemark')['text'])
        put(item('Boots', 'Sandsworn Sandals', ['20% increased Movement Speed', '+75 to maximum Life', '+120 to maximum Mana', '+13 to Intelligence', '+14 to Strength'], name='Known Middling'))   # cheap enough that no price runs into the cap
        hit = {}
        for one in (CHILL, FREEZE, DEC): x = tick(one); hit[one] = re.search(r'If it hits: worth (.*? (?:div|c|ex))\b', row(x, 'Bloodmark')['text']); hit[one] = hit[one] and hit[one][1]; tick(one)
        say(len(set(hit.values())) >= 2 and all(hit.values()), 'one mod alone: they are not all worth the same', hit)
        tick(CHILL); tick(FREEZE)
        LOW = put(BOOTS(60, name='Known Low')); say(not row(LOW, 'Bloodmark') and 'needs item level 65' in LOW['all'] and row(LOW, 'Forgemark'), 'item level 60: no Bloodmark, and it says why')
        N = put(AMULET); V = [r for r in N['rows'] if r['name'] == 'Bloodmark']; say(len(V) == 2 and all(r['odds'] == 'pick' for r in V) and 'few top players' in (row(N, 'Forgemark') or {}).get('text', ''), 'amulet: nothing ticked, both vials listed, and the Forgemark says so', [(r['vial'], r['odds']) for r in V])
        D = put(BOOTS(last='Immune to Chill (fractured)', name='Known Done')); say(re.match(r'5 of 6|6 of 6', D['box'] or '') or not D['box'], 'boots that have it: it counts as a good mod', D['box']); C2 = put(BOOTS(last='+13 to Intelligence', name='Known Plain'))
        say(bool(D['said']) and bool(C2['said']), 'both get an answer', [D['said'] and D['said'].get('title'), D['said'] and D['said'].get('text'), C2['said'] and C2['said'].get('title'), C2['said'] and C2['said'].get('step'), C2['said'] and C2['said'].get('text')])
        say(not errs, 'no script error', errs); b.close()
finally:
    if srv: srv.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('%d are wrong' % bad if bad else 'every check holds'); sys.exit(bool(bad))
