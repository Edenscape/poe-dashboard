#!/usr/bin/env python3
"""fresh.py <poe2> <xml> <slot> [skill_group]
Loads a byte-unique copy of the build into its own slot. poe2brain caches builds by content, so a second load of the
same XML shares state with the first, and anything a module changed carries over. One fresh load per measurement keeps
every number independent. <poe2> may be the poe2 executable or a poe2brain folder. The load JSON is written to
<temp>/fresh_<slot>.load.json (temp = the system temp folder, /tmp on Linux). Works on Windows, macOS and Linux."""
import json, os, random, subprocess, sys, tempfile, time
TMP = tempfile.gettempdir()

def exe(p):
    """The poe2 executable, given either it or a poe2brain folder."""
    if os.path.isdir(p):
        for c in (('.venv', 'Scripts', 'poe2.exe'), ('.venv', 'bin', 'poe2')):
            q = os.path.join(p, *c)
            if os.path.exists(q): return q
    return p

def load_path(slot): return os.path.join(TMP, 'fresh_%s.load.json' % slot)
def tmp(name): return os.path.join(TMP, name)

def fresh(poe2, xml, slot, group=None, timeout=300, env=None):
    lines = open(xml, encoding='utf-8', errors='replace').read().split('\n')
    tag = '<!-- %d%d -->' % (time.time_ns(), random.randrange(1 << 30))
    f = tmp('fresh_%s.xml' % slot)
    with open(f, 'w', encoding='utf-8', newline='\n') as o: o.write('\n'.join(lines[:1] + [tag] + lines[1:]))
    cmd = [exe(poe2), 'pob', 'load', f, '--slot', slot] + (['--skill-group', str(group)] if group else []) + ['--json', '--full']
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout, env=env)
    with open(load_path(slot), 'w', encoding='utf-8') as o: o.write(r.stdout)
    return r.returncode

if __name__ == '__main__':
    if len(sys.argv) < 4: sys.exit(__doc__)
    sys.exit(fresh(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None))
