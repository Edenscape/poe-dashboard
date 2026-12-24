#!/usr/bin/env python3
"""build.py: joins src/*.js, in load order, into dashboard/main.js, the one script the page loads.
The page runs some drawings as soon as they are registered, so the code must run as one script: split across
several <script> tags, a function in a later file is not yet defined when an earlier file needs it."""
import os
ORDER = ['core', 'characters', 'settings', 'tree', 'character', 'whatif', 'plan', 'setup', 'qol', 'extras']
# more.js loads after main.js and only registers its own drawings, calling main.js's functions (main.js never calls into it)
BUNDLES = [('main.js', ORDER), ('more.js', ['more', 'refresh', 'treemap'])]
here = os.path.dirname(os.path.abspath(__file__))
for _name, _order in BUNDLES:
  out = '\n'.join('/* ===== src/%s.js ===== */\n' % n + open(os.path.join(here, 'src', n + '.js'), encoding='utf-8').read() for n in _order)
  # The dashboard stores the page's files as documents of at most 256 KB, so main.js is written compact: whole-line //
  # comments and leading indentation are dropped (src/ keeps them). Safe while no template literal spans lines.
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
  print('dashboard/' + _name, len(out))
