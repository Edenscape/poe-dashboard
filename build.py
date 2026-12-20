#!/usr/bin/env python3
"""build.py: joins src/*.js, in load order, into dashboard/main.js, the one script the page loads.
The page runs some drawings as soon as they are registered, so the code must run as one script: split across
several <script> tags, a function in a later file is not yet defined when an earlier file needs it."""
import os
ORDER = ['core', 'characters', 'settings', 'tree', 'character', 'whatif', 'plan', 'setup']
here = os.path.dirname(os.path.abspath(__file__))
out = '\n'.join('/* ===== src/%s.js ===== */\n' % n + open(os.path.join(here, 'src', n + '.js'), encoding='utf-8').read() for n in ORDER)
open(os.path.join(here, 'dashboard', 'main.js'), 'w', encoding='utf-8').write(out)
print('dashboard/main.js', len(out))
