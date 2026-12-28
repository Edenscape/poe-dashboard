#!/usr/bin/env python3
"""engine.py [--work DIR] [--use POE2BRAIN_DIR] [--gamedata]
Gets the analysis engine ready with one command, and is quick when it already is. Windows, macOS and Linux.
 - Already set up: pulls poe2brain and moves Path of Building only if a newer dev commit exists (seconds).
 - Not set up: clones and installs poe2brain into <work>/poe2brain (uv and git needed), builds the PoB runtime
   straight at PoB's latest dev commit, and fetches PoB's tree for tree checks, at the same time.
   Linux uses scripts/bootstrap_pob2_git.sh (only git can download there); Windows and macOS use poe2brain's own
   `poe2 bootstrap pob2`, which needs no compiler.
 - --use DIR: use a poe2brain the player already has, as it is. Nothing in that folder is changed or updated.
 - poe2brain's game data is not rebuilt (PoB measures, names come from PoB's tree). --gamedata rebuilds it in the
   background, about 10 minutes, after a big game patch or when trade stat lookups fail.
Default <work>: /home/claude/work in the cloud, ~/poe2-analysis on a PC. Logs: <work>/engine_*.log.
Prints one JSON line: poe2 (the executable), tree, poe2brain version, pob commit, did, failed, seconds."""
import argparse, json, os, platform, re, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()
CLOUD = platform.system() == 'Linux' and os.path.isdir('/home/claude')
ap = argparse.ArgumentParser(); ap.add_argument('--work', default='/home/claude/work' if CLOUD else os.path.join(os.path.expanduser('~'), 'poe2-analysis'))
ap.add_argument('--use'); ap.add_argument('--gamedata', action='store_true'); A = ap.parse_args()
W = os.path.abspath(A.work); os.makedirs(W, exist_ok=True)
PB = os.path.abspath(A.use) if A.use else os.path.join(W, 'poe2brain'); POB = os.path.join(W, 'pob')
MAN = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'manifest.json')
PINS = [os.path.join('src', 'poe2brain', 'config.py'), os.path.join('src', 'poe2brain', 'cli', '_fast_common.py')]
did, failed = [], []
def run(cmd, log, cwd=None, env=None):
    with open(os.path.join(W, log), 'a', encoding='utf-8') as f:
        f.write('\n$ ' + ' '.join(cmd) + '\n'); f.flush()
        return subprocess.run(cmd, cwd=cwd, env=env, stdout=f, stderr=subprocess.STDOUT).returncode == 0
def need(tool):
    if not shutil.which(tool): failed.append('%s is not installed' % tool); return False
    return True
def manifest_commit():
    try: return json.load(open(MAN, encoding='utf-8')).get('pob2_commit', '')
    except Exception: return ''
head = subprocess.run(['git', 'ls-remote', 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git', 'refs/heads/dev'],
                      capture_output=True, text=True).stdout.split('\t')[0].strip() if shutil.which('git') else ''
def poe2brain():
    if A.use: return os.path.exists(exe(PB)) or failed.append('no poe2 in ' + PB)
    if not (need('git') and need('uv')): return
    if os.path.exists(exe(PB)):
        run(['git', 'checkout', '-q', '--'] + PINS, 'engine_pb.log', cwd=PB)
        ok = run(['git', 'pull', '-q', '--ff-only'], 'engine_pb.log', cwd=PB)
    else:
        did.append('installed poe2brain')
        ok = run(['git', 'clone', '-q', '--depth', '1', 'https://github.com/lifan-builds/poe2brain.git', PB], 'engine_pb.log') \
             and run(['uv', 'venv', '-q', '.venv', '--python', '3.13'], 'engine_pb.log', cwd=PB)
    py = os.path.join(PB, '.venv', 'Scripts', 'python.exe') if os.name == 'nt' else os.path.join(PB, '.venv', 'bin', 'python')
    if not (ok and run(['uv', 'pip', 'install', '-q', '--python', py, '-e', '.'], 'engine_pb.log', cwd=PB)): failed.append('poe2brain')
def runtime_linux():
    if not head or manifest_commit() == head: return
    did.append('pob runtime'); env = dict(os.environ, POE2BRAIN_POB2_REF=head, POE2BRAIN_DIR=PB)
    if not run(['bash', os.path.join(HERE, 'bootstrap_pob2_git.sh')], 'engine_pob.log', env=env): failed.append('pob runtime')
def newest(names):
    """the newest tree folder of src/TreeData: 1_0 today, whatever a later league's is called"""
    return max((n for n in names if re.fullmatch(r'\d+_\d+', n)), key=lambda n: [int(x) for x in n.split('_')], default='1_0')
def folder():
    r = subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD', 'src/TreeData/'], cwd=POB, capture_output=True, text=True) if os.path.isdir(os.path.join(POB, '.git')) else None
    return newest([l.rsplit('/', 1)[-1] for l in r.stdout.split()] if r else [])
def tree():
    if not need('git'): return
    if os.path.isdir(os.path.join(POB, '.git')):
        run(['git', 'pull', '-q', '--ff-only'], 'engine_tree.log', cwd=POB); f = folder()
        if not os.path.exists(os.path.join(POB, 'src', 'TreeData', f, 'tree.json')):   # a new league's tree: a sparse copy only has the folder it was told about
            did.append('tree ' + f)
            if not run(['git', 'sparse-checkout', 'set', 'src/TreeData/' + f], 'engine_tree.log', cwd=POB): failed.append('tree')
        return
    did.append('tree')
    if not (run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git', POB], 'engine_tree.log')
            and run(['git', 'sparse-checkout', 'set', 'src/TreeData/' + folder()], 'engine_tree.log', cwd=POB)): failed.append('tree')
with ThreadPoolExecutor(3) as ex:
    jobs = [ex.submit(poe2brain), ex.submit(tree)] + ([ex.submit(runtime_linux)] if platform.system() == 'Linux' and not A.use else [])
    [j.result() for j in jobs]
P = exe(PB)
if not A.use and head and os.path.exists(P):
    for f in PINS:  # poe2brain must point at the PoB commit that is built, or it fetches its own
        p = os.path.join(PB, f); s = open(p, encoding='utf-8').read()
        m = re.search(r'POB2_PINNED_COMMIT:\s*str\s*=\s*"([0-9a-f]+)"', open(os.path.join(PB, PINS[0]), encoding='utf-8').read())
        if m and m.group(1) != head: open(p, 'w', encoding='utf-8', newline='').write(s.replace(m.group(1), head))
    if platform.system() != 'Linux' and manifest_commit() != head:
        did.append('pob runtime')
        if not run([P, 'bootstrap', 'pob2', '--json', '--full'], 'engine_pob.log', env=dict(os.environ, POE2BRAIN_POB2_REF=head)): failed.append('pob runtime')
elif A.use and os.path.exists(P) and not manifest_commit():
    did.append('pob runtime')
    if not run([P, 'bootstrap', 'pob2', '--json', '--full'], 'engine_pob.log'): failed.append('pob runtime')
if A.gamedata and os.path.exists(P):
    did.append('game data in the background'); py = os.path.join(os.path.dirname(P), 'python')
    subprocess.Popen([py, os.path.join('scripts', 'sync_gamedata.py'), '--out', os.path.join('data', 'poe2.sqlite')], cwd=PB,
                     stdout=open(os.path.join(W, 'engine_gamedata.log'), 'w'), stderr=subprocess.STDOUT)
v = subprocess.run([P, '--version'], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout.split() if os.path.exists(P) else []
print(json.dumps({'poe2': P, 'tree': os.path.join(POB, 'src', 'TreeData', folder(), 'tree.json'), 'work': W,
                  'poe2brain': v[1] if len(v) > 1 else '', 'pob': manifest_commit()[:10], 'did': ', '.join(did),
                  'failed': ', '.join(failed), 'seconds': round(time.time() - T0)}))
sys.exit(1 if failed else 0)
