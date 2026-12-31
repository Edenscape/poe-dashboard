#!/usr/bin/env python3
"""build.py: joins src/*.js, in load order, into dashboard/main.js, the one script the page loads.
The page runs some drawings as soon as they are registered, so the code must run as one script: split across
several <script> tags, a function in a later file is not yet defined when an earlier file needs it."""
import os
ORDER = ['core', 'characters', 'settings', 'tree', 'character', 'whatif', 'plan', 'qol', 'extras', 'back']
# more.js loads after main.js and only registers its own drawings, calling main.js's functions (main.js never calls into it)
# setup.js moved there on 27 Dec 2026, when main.js had 11 KB left of the 256 KB a stored file may have.
# The live dashboard runs each file in a scope of its own: main.js CANNOT read a variable that a more.js part declares (it did, in ownerView,
# and the owner's main character vanished from the live dashboard). What main.js needs from a more.js part goes on window (setupShare in setup.js).
# The page test does not catch this: a browser loading the files as plain scripts shares their variables.
BUNDLES = [('main.js', ORDER), ('more.js', ['setup', 'more', 'terms', 'refresh', 'treemap']),
           ('guide.js', ['guide', 'record', 'learn', 'gear', 'upgrades', 'overview', 'lead', 'desk', 'build', 'skills', 'motion', 'frost', 'planner', 'jump', 'early'])]   # after more.js: folded into strats.js on the live dashboard, where more.js has no room for it
# The marks of the rules that made a piece of advice (29 Dec 2026): a chat changes them without thinking of it, so the build writes them. rulesv.py for the
# analysis, RULES in craft_engine.js for the crafting odds. The date is the day the mark last changed
def rule_marks():
  import datetime, re, sys
  sys.path.insert(0, os.path.join(here, 'analysis', 'scripts')); sys.dont_write_bytecode = True; import rulesv
  day = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'); f = os.path.join(here, 'analysis', 'scripts', 'rulesv.py'); g = os.path.join(here, 'dashboard', 'craft_engine.js')
  t = open(f, encoding='utf-8').read(); n = rulesv.now()
  if rulesv.RULES['id'] != n: open(f, 'w', encoding='utf-8', newline='\n').write(re.sub(r"(?m)^RULES = .*$", "RULES = {'id': '%s', 'v': '%s'}" % (n, day), t)); print('analysis rules', n)
  t = open(g, encoding='utf-8').read(); line = re.search(r"(?m)^  const RULES = '(\w*)';.*$", t); n = rulesv.of([t.replace(line.group(0), '')])
  if line.group(1) != n: open(g, 'w', encoding='utf-8', newline='\n').write(t.replace(line.group(0), line.group(0).replace("'" + line.group(1) + "'", "'" + n + "'"))); print('crafting rules', n)
LIMIT, WARN = 262144, 245000   # a stored file's limit, and where to say that room is running out
here = os.path.dirname(os.path.abspath(__file__))
rule_marks()
def type_scale(css):
  """Every text size from 10 to 18px becomes a step of one scale, `var(--fs-13, 13px)`, and every bigger one a heading, `var(--fs-h2, 24px)`.
  pics.css gives them their values in one place: three text sizes and three headings, plus one for the headline number. Corners likewise come
  in two sizes, 8px for small parts and 12px for anything you can open; pills and circles are left alone, and so are marks of 4px or less.
  Runs on every build and leaves sizes that are already steps alone, so new styles can go on being written as plain px."""
  import re
  head = lambda n: 'h3' if n < 23 else 'h2' if n < 29 else 'h1' if n < 45 else 'hero'
  step = lambda m: m.group(1) + ('var(--fs-%s, %spx)' % (m.group(2).replace('.5', 'h'), m.group(2)) if 10 <= float(m.group(2)) <= 18 and re.fullmatch(r'\d+(\.5)?', m.group(2)) else 'var(--fs-%s, %spx)' % (head(float(m.group(2))), m.group(2)) if float(m.group(2)) > 18 else m.group(2) + 'px')
  css = re.sub(r'(border-radius:\s*)(\d+(?:\.\d+)?)px(?=\s*[;}!])', lambda m: m.group(0) if float(m.group(2)) <= 4 or float(m.group(2)) > 40 else m.group(1) + ('8px' if float(m.group(2)) < 9 else '12px'), css)
  css = re.sub(r'(font-size:\s*)(\d+(?:\.\d+)?)px', step, css)
  return re.sub(r'(font:\s*(?:(?:normal|italic|bold|\d{3})\s+)*)(\d+(?:\.\d+)?)px', step, css)
# a colour written by hand gets its light partner first (local/tools/light.py)
import sys, json as _json0
sys.path.insert(0, os.path.join(here, 'local', 'tools')); sys.dont_write_bytecode = True; import light
light.run()
for _css in ('page.css', 'craft.css', 'strats.css', 'pics.css', 'look.css'):
  _p = os.path.join(here, 'dashboard', _css); _old = open(_p, encoding='utf-8').read(); _new = type_scale(_old)
  if _new != _old: open(_p, 'w', encoding='utf-8').write(_new); print('dashboard/' + _css, 'text sizes put on the scale')
# high.js: the high-end items (local/data/high.json, made by local/tools/high.js) and the code that shows them
_h = open(os.path.join(here, 'src', 'high.js'), encoding='utf-8').read(); _d = open(os.path.join(here, 'local', 'data', 'high.json'), encoding='utf-8').read()
open(os.path.join(here, 'dashboard', 'high.js'), 'w', encoding='utf-8').write('/* ===== local/data/high.json and src/high.js ===== */\nwindow.HIGH_DATA = ' + _d.strip() + ';\n' + '\n'.join(l.lstrip() for l in _h.split('\n') if not l.lstrip().startswith('//')))
# level.js: the levelling plans that are ready, the skills the form offers (local/data/level_plans.json, made by local/tools/level_plans.py) and the page itself
_h = open(os.path.join(here, 'src', 'level.js'), encoding='utf-8').read(); _d = open(os.path.join(here, 'local', 'data', 'level_plans.json'), encoding='utf-8').read()
open(os.path.join(here, 'dashboard', 'level.js'), 'w', encoding='utf-8').write('/* ===== local/data/level_plans.json and src/level.js ===== */\nwindow.LEVEL_DATA = ' + _d.strip() + ';\n' + '\n'.join(l.lstrip() for l in _h.split('\n') if not l.lstrip().startswith('//')))
# the passives Path of Building cannot read (analysis/references/unread.json, local/tools/unread.py): for each its lines by their place in the tree data, 0 when it is all of them
_u = _json0.load(open(os.path.join(here, 'analysis', 'references', 'unread.json'), encoding='utf-8'))['nodes']; UNREAD = {}
for _r in _json0.load(open(os.path.join(here, 'local', 'data', 'treemap.json'), encoding='utf-8'))['rows']:
  _l = _u.get(str(_r['id'])); _e = [x.strip() for x in str(_r.get('effect') or '').split(' / ')]
  if _l: _i = [k for k, x in enumerate(_e) if x in _l]; UNREAD[str(_r['id'])] = 0 if len(_i) == len(_e) or not _i else _i
for _name, _order in BUNDLES:
  out = '\n'.join('/* ===== src/%s.js ===== */\n' % n + open(os.path.join(here, 'src', n + '.js'), encoding='utf-8').read() for n in _order)
  # The dashboard stores the page's files as documents of at most 256 KB, so main.js is written compact: whole-line //
  # comments and leading indentation are dropped (src/ keeps them). Safe while no template literal spans lines.
  if _name == 'main.js': out = 'window.CLASS_NODES = ' + _json0.dumps(open(os.path.join(here, 'local', 'data', 'class_nodes.txt'), encoding='utf-8').read().strip(), ensure_ascii=False).replace('\\t', '|').replace('\\n', '~') + ';\n' + out   # local/tools/build_ids.py
  if _name == 'guide.js': out = 'window.UNREAD = ' + _json0.dumps(UNREAD, separators=(',', ':')) + ';\n' + out
  if any(l.count('`') % 2 for l in out.split('\n')): raise SystemExit('a template literal spans lines: compacting would change it')
  out = '\n'.join(l.lstrip() for l in out.split('\n') if not l.lstrip().startswith('//'))
  dst = os.path.join(here, 'dashboard', _name)
  open(dst, 'w', encoding='utf-8').write(out)
  # Still too big for one stored document? Strip whitespace and comments with terser (no compression, no renaming, so the
  # code is unchanged). Install it once with: npm install terser@5 (any folder; set TERSER to its path if not on PATH).
  import shutil, subprocess, json as _json
  if len(_json.dumps({'text': out}, ensure_ascii=False).encode()) > 250000:
      ters = os.environ.get('TERSER') or shutil.which('terser')
      if not ters: raise SystemExit('main.js is over the 256 KB document limit: install terser (npm install -g terser@5) and build again')
      subprocess.run([ters, dst, '--no-compress', '--no-mangle', '-f', 'beautify=false,comments=false,max_line_len=500', '-o', dst], check=True)
  _n = len(_json.dumps({'text': open(dst, encoding='utf-8').read()}, ensure_ascii=False).encode())   # what the live dashboard stores: the file as JSON text
  print('dashboard/%s %d bytes stored, %d free%s' % (_name, _n, LIMIT - _n, '' if _n < WARN else ': RUNNING OUT OF ROOM, move a part that nothing in main.js calls into more.js'))
  if _n > LIMIT: raise SystemExit('dashboard/%s is over the 256 KB a stored file may have' % _name)
  # a comment put before the end of a line of code broke guide.js on the live page (30 Dec 2026): nothing had read the file before it went out
  if shutil.which('node') and subprocess.run(['node', '--check', dst]).returncode: raise SystemExit('dashboard/%s does not read as a script: see the lines above' % _name)

# The crafting page is written in src/craft_app.js. dashboard/craft_app.js leaves out comments and spacing. No renaming, so an error in the
# app still names the function it came from.
import shutil, subprocess, json as _json
_t = os.environ.get('TERSER') or shutil.which('terser')
if not _t: raise SystemExit('dashboard/craft_app.js is made from src/craft_app.js: install terser (npm install -g terser@5) and build again')
_d = os.path.join(here, 'dashboard', 'craft_app.js')
subprocess.run([_t, os.path.join(here, 'src', 'craft_app.js'), '--no-compress', '--no-mangle', '-f', 'beautify=false,comments=false,max_line_len=500', '-o', _d], check=True)
_b = open(_d, encoding='utf-8').read(); open(_d, 'w', encoding='utf-8', newline='\n').write('/* Made by build.py from src/craft_app.js: edit that file, not this one. */\n' + _b)
# The live dashboard stores it with short names inside its functions (live_fold.py), so that is what has to fit. The app has no limit and keeps the long ones.
_s = subprocess.run([_t, _d, '--no-compress', '--mangle', '-f', 'beautify=false,comments=false,max_line_len=500'], capture_output=True, text=True, encoding='utf-8', check=True).stdout
_n = len(_json.dumps({'text': _s}, ensure_ascii=False).encode()); print('dashboard/craft_app.js %d bytes stored, %d free%s' % (_n, LIMIT - _n, '' if _n < WARN else ': RUNNING OUT OF ROOM'))
if _n > LIMIT: raise SystemExit('dashboard/craft_app.js is over the 256 KB a stored file may have')
