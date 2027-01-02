#!/usr/bin/env python3
"""live_fold.py <dashboard dir> <pics_data.js> <out dir> [the live dashboard's own address]
The address goes into the chats that Analyse and New character open. It is private, so it is given here and is in no file of this repository.
Makes the live dashboard's copy of the page. The live dashboard does not load page files that were added after it was
first set up (a new pics.js gave "pic is not defined" on 22 Dec 2026), so the picture files are folded into files it
already loads: pics_data.js at the end of asc_art.js, pics.js at the top of main.js, craft_data.js at the top of more.js (which loads before craft_engine.js), quick.js and guide.js at the end of strats.js (more.js has no room for them), pics.css at the end of page.css,
font.css and look.css at the end of strats.css (which has room, and loads last), and their tags are taken out of index.html. The Windows app keeps loading them as separate files.
Publish every file in <out dir>; each must stay under 256 KB as stored."""
import json, os, re, shutil, subprocess, sys
if len(sys.argv) not in (4, 5): sys.exit(__doc__)
src, data, out = sys.argv[1:4]; link = sys.argv[4] if len(sys.argv) > 4 else ''
if link and not re.fullmatch(r'https://claude\.ai/[\w/-]+', link): sys.exit('that is not an address of a dashboard: ' + link)
if not link: print('NO ADDRESS given: on these files the chats that Analyse opens do not say which dashboard is meant. Do not publish them')
os.makedirs(out, exist_ok=True)
for f in os.listdir(src):
    if f not in ('pics.js', 'pics.css', 'font.css', 'look.css', 'craft_data.js', 'quick.js', 'guide.js', 'high.js', 'level.js'): shutil.copy(os.path.join(src, f), os.path.join(out, f))
rd = lambda p: open(p, encoding='utf-8').read()
def wr(name, text): open(os.path.join(out, name), 'w', encoding='utf-8').write(text)
wr('asc_art.js', rd(os.path.join(src, 'asc_art.js')) + '\n;\n/* ===== pics_data.js (folded in by live_fold.py) ===== */\n' + re.sub(r'\nwindow\.DASH_LINK = [^\n]*;\n', '', rd(data)) + ('\nwindow.DASH_LINK = %s;\n' % json.dumps(link) if link else ''))   # with the picture links, which are not compared with main either (the verify skill)
pj = rd(os.path.join(src, 'pics.js'))   # main.js is close to the 256 KB cap: pics.js goes in without its comment lines and indents
if not any(l.count('`') % 2 for l in pj.split('\n')): pj = '\n'.join(l.lstrip() for l in pj.split('\n') if l.strip() and not l.lstrip().startswith('//'))
ters = os.environ.get('TERSER') or shutil.which('terser')   # the same whitespace-only squeeze build.py gives main.js
# names inside its functions are shortened too (27 Dec 2026: main.js was 254 bytes over). Top-level names stay, since main.js calls them.
if ters: pj = subprocess.run([ters, os.path.join(src, 'pics.js'), '--no-compress', '--mangle', '-f', 'beautify=false,comments=false,max_line_len=500'], capture_output=True, text=True, check=True).stdout
# pics.js has to stay on top of main.js: folded into asc_art.js instead (27 Dec 2026) the live page came up blank, since the live
# dashboard runs asc_art.js in a scope of its own. When main.js is over the cap, move code from src/ into dashboard/live.js.
def short(name):   # main.js, more.js and craft_app.js the same way (27 Dec 2026: main.js had 895 bytes left). The Windows app keeps the long names
    p = os.path.join(src, name)
    return subprocess.run([ters, p, '--no-compress', '--mangle', '-f', 'beautify=false,comments=false,max_line_len=500'], capture_output=True, text=True, encoding='utf-8', check=True).stdout if ters else rd(p)
wr('main.js', '/* ===== pics.js (folded in by live_fold.py) ===== */\n' + pj + '\n;\n/* ===== main ===== */\n' + short('main.js'))
wr('more.js', '/* ===== craft_data.js (folded in by live_fold.py) ===== */\n' + short('craft_data.js') + '\n;\n/* ===== more ===== */\n' + short('more.js'))   # craft_data.js short too since 2 Jan 2027: it went over
wr('craft_app.js', short('craft_app.js'))   # 29 Dec 2026: it had 1 KB left
m = re.search(r'window\.LEVEL_DATA = (\{.*\});\n', rd(os.path.join(src, 'level.js'))); LD = json.loads(m[1])   # the ready plans are too big for a page file: documents of their own, data/team/level/plans, plans_2 .. (src/level.js, team). The live page takes only addresses with an even number of parts
docs = [{'plans': [], 'texts': LD.pop('texts')}]
for p in LD.pop('plans'):
    if len(json.dumps(docs[-1], ensure_ascii=False).encode()) + len(json.dumps(p, ensure_ascii=False).encode()) > 230000: docs.append({'plans': []})
    docs[-1]['plans'].append(p)
for i, d in enumerate(docs): json.dump(d, open(os.path.join(out, 'level_plans%s.json' % ('_%d' % (i + 1) if i else '')), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('publish to data/team/level/plans%s:' % ('_%d' % (i + 1) if i else ''), len(d['plans']), 'plans')
LD['live'] = len(docs); s = rd(os.path.join(src, 'level.js')).replace(m[0], 'window.LEVEL_DATA = ' + json.dumps(LD, ensure_ascii=False, separators=(',', ':')) + ';\n')
tmp = os.path.join(out, 'level.tmp.js'); wr('level.tmp.js', s)
if ters: s = subprocess.run([ters, tmp, '--no-compress', '--mangle', '-f', 'beautify=false,comments=false,max_line_len=500'], capture_output=True, text=True, encoding='utf-8', check=True).stdout
os.remove(tmp)
wr('craft_engine.js', short('craft_engine.js') + '\n;\n/* ===== level.js (folded in by live_fold.py) ===== */\n' + s)   # the same day, with Void Flux: it went over
wr('strats.js', short('strats.js') + '\n;\n/* ===== quick.js (folded in by live_fold.py) ===== */\n' + short('quick.js') + '\n;\n/* ===== guide.js (folded in by live_fold.py) ===== */\n' + short('guide.js'))   # short since 31 Dec 2026: the lead, the build planner and the jump box are in guide.js; strats.js itself since 1 Jan 2027
wr('strats_maps.js', short('strats_maps.js') + '\n;\n/* ===== high.js (folded in by live_fold.py) ===== */\n' + short('high.js'))   # short since 31 Dec 2026: 600 bytes were left. The crafting page asks for it once it is drawn
# the loading screen (local/boot.html): its styles in the first sheet, its shapes before the page. Without its script: that carries on from the app's first screen, and here there is none
boot = rd(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'boot.html')).split('-->', 1)[1]; boot_css, boot_div = boot.split('<!--split-->')
boot_css = re.sub(r'</?style>', '', boot_css).strip(); boot_div = re.sub(r'<script>.*?</script>', '', boot_div, flags=re.S).strip()
wr('page.css', rd(os.path.join(src, 'page.css')) + '\n/* ===== pics.css (folded in by live_fold.py) ===== */\n' + rd(os.path.join(src, 'pics.css')) + '\n/* ===== boot.html (folded in by live_fold.py) ===== */\n' + boot_css + '\n')
wr('strats.css', rd(os.path.join(src, 'strats.css')) + '\n' + rd(os.path.join(src, 'font.css')) + '\n/* ===== look.css (folded in by live_fold.py) ===== */\n' + re.sub(r'[ \t]*/\*.*?\*/', '', rd(os.path.join(src, 'look.css')), flags=re.S))   # look.css without its notes since 1 Jan 2027: 3 KB were left
h = rd(os.path.join(src, 'index.html'))
h = re.sub(r'<script src="(?:pics(_data)?|craft_data|quick|guide|high|level)\.js"></script>\n?', '', h); h = re.sub(r'<link rel="stylesheet" href="(?:pics|font|look)\.css">\n?', '', h)
if h.count('<div class="pg">') != 1: raise SystemExit('index.html changed: could not place the loading screen')
h = h.replace('<div class="pg">', boot_div + '\n<div class="pg">')
wr('index.html', h)
for f in ('asc_art.js', 'main.js', 'more.js', 'craft_app.js', 'craft_engine.js', 'strats.js', 'strats_maps.js', 'page.css', 'strats.css', 'index.html'):
    n = len(json.dumps({'text': rd(os.path.join(out, f))}).encode())
    print(f, n, 'OVER the 256 KB cap' if n > 262144 else 'ok')
