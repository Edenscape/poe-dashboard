#!/usr/bin/env python3
"""run_modules.py <poe2brain_dir_or_poe2> <build.xml from prep_build.py> <out_dir> <skill_group> [budget_div] [weight slots...]
Every poe2brain module the analysis uses, each on its own fresh load (see fresh.py), one JSON per module, then
digest.py writes <out_dir>/digest.txt: the one file to read. About 4 minutes; run it in the background.
Weight slots default to every gear slot; pass only the slots that have a replaceable line to save time.
Set NO_RUNES=1 when prep_build.py removed socketed-rune lines: the rune solver then sees empty sockets and its
picks (and the optimiser's rune stage) are wrong. Works on Windows, macOS and Linux."""
import os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe, fresh, load_path
if len(sys.argv) < 5: sys.exit(__doc__)
P, X, O, G = exe(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
B = sys.argv[5] if len(sys.argv) > 5 else '100'
SLOTS = sys.argv[6:] or ['Weapon 1', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt']
os.makedirs(O, exist_ok=True); pid = os.getpid(); n = [0]
def r(name, to, *args):
    n[0] += 1; sl = 'm%d_%d' % (pid, n[0]); fresh(P, X, sl, G)
    try:
        p = subprocess.run([P] + [a.replace('SLOT', sl) for a in args] + (['--full'] if '--json' in args else []), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=to)
        open(os.path.join(O, name + '.json'), 'w', encoding='utf-8').write(p.stdout)
        open(os.path.join(O, name + '.err'), 'w', encoding='utf-8').write(p.stderr)
        if p.returncode: print('FAILED: ' + name, flush=True)
    except subprocess.TimeoutExpired:
        print('FAILED (timeout): ' + name, flush=True)
fresh(P, X, 'm%d_0' % pid, G); shutil.copy(load_path('m%d_0' % pid), os.path.join(O, 'load.json'))
r('audit', 300, 'pob', 'audit', '--slot', 'SLOT', '--json')
r('spirit', 300, 'pob', 'spirit', '--slot', 'SLOT', '--json')
r('nodes_dps', 300, 'pob', 'nodes', '--mode', 'perPoint', '--stat', 'FullDPS', '--top', '10', '--slot', 'SLOT', '--json')
r('nodes_ehp', 300, 'pob', 'nodes', '--mode', 'perPoint', '--stat', 'TotalEHP', '--top', '10', '--slot', 'SLOT', '--json')
r('supports', 300, 'pob', 'supports', '--slot', 'SLOT', '--json')
r('hcaudit', 300, 'pob', 'hc-audit', '--slot', 'SLOT', '--json')
r('fixgaps', 300, 'pob', 'fix-gaps', '--slot', 'SLOT', '--json')
r('gearscore', 600, 'pob', 'eval-item', '--gear-score', '--slot', 'SLOT', '--json')
r('respec_dps', 300, 'pob', 'respec', '--points', '4', '--stat', 'CombinedDPS', '--cap-resists', '--slot', 'SLOT', '--json')
r('boss_arbiter', 300, 'pob', 'boss-check', 'Arbiter of Ash', '--slot', 'SLOT', '--json')
r('boss_xesht', 300, 'pob', 'boss-check', 'Xesht', '--slot', 'SLOT', '--json')
r('optimize_dps', 600, 'pob', 'optimize', '--slot', 'SLOT', '--goal', 'dps', '--points', '4', '--json')
r('optimize_ehp', 600, 'pob', 'optimize', '--slot', 'SLOT', '--goal', 'ehp', '--points', '4', '--json')
if os.environ.get('NO_RUNES', '0') != '1':
    r('runes', 300, 'pob', 'runes', '--slot', 'SLOT', '--objective', 'balanced', '--offline-prices', '--json')
r('ablate_all', 600, 'pob', 'ablate', '--slot', 'SLOT', '--kind', 'all', '--top', '15', '--json')
r('auditcard', 300, 'audit-card', '--slot', 'SLOT', '--budget', B + 'div', '--offline', '--json')
for s in SLOTS:
    for o in ('dps', 'ehp'):
        r('w_%s_%s' % (s.replace(' ', '_'), o), 300, 'pob', 'weights', '--equip-slot', s, '--objective', o, '--slot', 'SLOT', '--json')
d = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'digest.py'), O, X], capture_output=True, text=True, encoding='utf-8', errors='replace')
open(os.path.join(O, 'digest.txt'), 'w', encoding='utf-8').write(d.stdout)
print('done: read ' + os.path.join(O, 'digest.txt') if d.returncode == 0 else 'digest failed: ' + d.stderr[-500:])
