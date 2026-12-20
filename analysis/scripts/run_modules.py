#!/usr/bin/env python3
"""run_modules.py <poe2brain_dir_or_poe2> <build.xml from prep_build.py> <out_dir> <skill_group> [budget_div] [weight slots...]
Every poe2brain module the analysis uses, each on its own fresh load (see fresh.py), one JSON per module, then
digest.py writes <out_dir>/digest.txt: the one file to read. About 4 minutes; run it in the background.
Every equipped slot is covered by default (weapons of every set, armour, jewellery, belt, charms, flasks): each gets
its lines scored, the uniques that fit it ranked, and (for gear with stat lines) stat weights. Every active skill group
gets its supports ranked, not just the main skill. Pass slot names only to narrow a rerun.
Set NO_RUNES=1 when prep_build.py removed socketed-rune lines: the rune solver then sees empty sockets and its
picks (and the optimiser's rune stage) are wrong. Works on Windows, macOS and Linux."""
import json, os, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe, fresh, load_path
if len(sys.argv) < 5: sys.exit(__doc__)
P, X, O, G = exe(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
B = sys.argv[5] if len(sys.argv) > 5 else '100'
import html, re
XT = open(X, encoding='utf-8', errors='replace').read()
_active = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % ((re.search(r'<Items [^>]*activeItemSet="(\d+)"', XT) or [None, '1'])[1]), XT, re.S)
_sl = [(re.search(r'itemId="(\d+)"', m.group(0)), re.search(r'name="([^"]*)"', m.group(0))) for m in re.finditer(r'<Slot [^>]*>', _active.group(1) if _active else XT)]
EQUIPPED = [html.unescape(n.group(1)) for i, n in _sl if i and n and i.group(1) != '0']  # attribute order varies (charms and flasks put active= first)
EQUIPPED = list(dict.fromkeys(e for e in EQUIPPED if not re.match(r'(Arm|Leg) \d', e)))  # body-part augment slots carry no item choice
SLOTS = sys.argv[6:] or EQUIPPED
NO_WEIGHTS = re.compile(r'^(Charm|Flask|Prospero)')  # stat weights are empty there; their lines and the uniques that fit are scored instead
# skill groups with an active gem, for per-group support ranking (1-based, as PoB counts them in the active skill set)
_ss = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', XT); _ss = _ss.group(1) if _ss else '1'
_body = re.search(r'<SkillSet [^>]*id="%s"[^>]*>(.*?)</SkillSet>' % _ss, XT, re.S)
GROUPS = []
for i, m in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', _body.group(1) if _body else XT, re.S)):
    names = re.findall(r'nameSpec="([^"]*)"', m.group(2))
    if names and names[0] and 'enabled="false"' not in m.group(1).split('includeInFullDPS')[0] and 'source="' not in m.group(1):
        GROUPS.append((i + 1, html.unescape(names[0])))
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
def sk(s): return re.sub(r'[^A-Za-z0-9]+', '_', s).strip('_')
for s in SLOTS:
    if not NO_WEIGHTS.match(s):
        for o in ('dps', 'ehp'):
            r('w_%s_%s' % (sk(s), o), 300, 'pob', 'weights', '--equip-slot', s, '--objective', o, '--slot', 'SLOT', '--json')
    # every unique that fits the slot, measured in place of what is there (delta has DPS, EHP and resistances)
    r('u_%s' % sk(s), 300, 'pob', 'eval-item', '--rank-uniques', s, '--limit', '60', '--slot', 'SLOT', '--json')
for gi, gname in GROUPS:
    # every group, the main skill's too: legal swaps (--best-swap replaces the weakest support, not a 7th socket), and a long
    # list so lineage.py can find the Lineage supports that fit the budget (a run takes seconds; --top only trims the output)
    r('sup_g%d' % gi, 300, 'pob', 'supports', '--group', str(gi), '--top', '80', '--best-swap', '--slot', 'SLOT', '--json', '--full')
open(os.path.join(O, 'coverage_input.json'), 'w', encoding='utf-8').write(json.dumps({'slots': SLOTS, 'groups': GROUPS}))
d = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'digest.py'), O, X], capture_output=True, text=True, encoding='utf-8', errors='replace')
open(os.path.join(O, 'digest.txt'), 'w', encoding='utf-8').write(d.stdout)
print('done: read ' + os.path.join(O, 'digest.txt') if d.returncode == 0 else 'digest failed: ' + d.stderr[-500:])
