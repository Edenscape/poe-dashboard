#!/usr/bin/env python3
"""engine.py [--work DIR] [--use POE2BRAIN_DIR] [--gamedata]
Gets the analysis engine ready with one command, and is quick when it already is. Windows, macOS and Linux.
 - Which versions: the ones the analysis was last tested on, in references/engine.json, not whatever came out today. A newer copy of that
   file on GitHub counts first, so a patch reaches players without a new app. POE2_PINS=kit reads only the file beside this script
   (testing a move), POE2_PINS=newest takes the newest of both. local/tools/pin.py moves the file.
 - Already set up on those versions: nothing is downloaded (seconds, also with no connection).
 - Cannot be updated (GitHub away, a download that breaks): the copy that is here is used as it was, and `kept` says so. Only a part that is
   not here at all is `failed`.
 - Not set up: clones and installs poe2brain into <work>/poe2brain (uv and git needed), builds the PoB runtime
   straight at that PoB commit, and fetches PoB's tree for tree checks, at the same time.
   Linux uses scripts/bootstrap_pob2_git.sh (only git can download there); Windows and macOS use poe2brain's own
   `poe2 bootstrap pob2`, which needs no compiler.
 - --use DIR: use a poe2brain the player already has, as it is. Nothing in that folder is changed or updated.
 - poe2brain's game data is not rebuilt (PoB measures, names come from PoB's tree). --gamedata rebuilds it in the
   background, about 10 minutes, after a big game patch or when trade stat lookups fail.
Default <work>: /home/claude/work in the cloud, ~/poe2-analysis on a PC. Logs: <work>/engine_*.log.
Prints one JSON line: poe2 (the executable), tree, poe2brain version, pob commit, did, kept, failed, seconds. <work>/engine.json holds the same."""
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
did, failed, kept = [], [], []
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
POBGIT, BRAINGIT = 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git', 'https://github.com/lifan-builds/poe2brain.git'
def pins(t):
    """the two versions a pin file names, or None when it is not one"""
    try: d = json.loads(t); d = (d.get('reads') or {}).get('2') or d; v = (d['poe2brain'], d['pob'])   # 2: what these scripts can read. Copies released before it take the ones on top
    except Exception: return None
    return v if all(isinstance(x, str) and re.fullmatch(r'[0-9a-f]{40}', x) for x in v) else None
def wanted():
    how = os.environ.get('POE2_PINS') or ''
    if how == 'newest':
        r = [subprocess.run(['git', 'ls-remote'] + x, capture_output=True, text=True).stdout.split('\t')[0].strip() for x in ([BRAINGIT, 'HEAD'], [POBGIT, 'refs/heads/dev'])] if shutil.which('git') else ['', '']
        if all(r): return tuple(r)
    mine = pins(open(os.path.join(HERE, '..', 'references', 'engine.json'), encoding='utf-8').read())
    if how: return mine
    try:
        import urllib.request
        return pins(urllib.request.urlopen('https://raw.githubusercontent.com/Edenscape/poe-dashboard/main/analysis/references/engine.json', timeout=8).read().decode()) or mine
    except Exception: return mine
BRAIN, head = wanted()
def at(d):   # the commit a folder is on
    r = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=d, capture_output=True, text=True) if os.path.isdir(os.path.join(d, '.git')) and shutil.which('git') else None
    return r.stdout.strip() if r else ''
def go(d, c, log, *more):   # put a clone on a commit
    return run(['git', 'fetch', '-q', '--depth', '1', *more, 'origin', c], log, cwd=d) and run(['git', 'checkout', '-q', '-f', '--detach', c], log, cwd=d)
def works(): return os.path.exists(exe(PB)) and subprocess.run([exe(PB), '--version'], capture_output=True).returncode == 0
def poe2brain():
    if A.use: return os.path.exists(exe(PB)) or failed.append('no poe2 in ' + PB)
    if not (need('git') and need('uv')): return
    log = 'engine_pb.log'; venv = os.path.join(PB, '.venv'); mark = os.path.join(venv, 'installed.txt')   # which commit the packages were installed for
    py = os.path.join(venv, 'Scripts', 'python.exe') if os.name == 'nt' else os.path.join(venv, 'bin', 'python')
    def install():
        if not run(['uv', 'pip', 'install', '-q', '--python', py, '-e', '.'], log, cwd=PB): return False
        open(mark, 'w').write(BRAIN); return True
    was = at(PB)
    if was and os.path.exists(exe(PB)):
        if was == BRAIN and os.path.exists(mark) and open(mark).read() == BRAIN and works(): return
        run(['git', 'checkout', '-q', '--'] + PINS, log, cwd=PB)
        if (was == BRAIN or go(PB, BRAIN, log)) and install() and works():
            if was != BRAIN: did.append('moved poe2brain')
            return
        if at(PB) != was: run(['git', 'checkout', '-q', '-f', '--detach', was], log, cwd=PB)
        if was == BRAIN and works(): return   # the right version, only its packages could not be looked at again
        (kept if works() else failed).append('poe2brain'); return
    did.append('installed poe2brain')   # a first install that broke off starts again
    if os.name == 'nt':
        for d, _, fs in os.walk(PB):
            for f in fs: os.chmod(os.path.join(d, f), 0o666)   # Git's own files are read-only, and Windows then refuses to delete them
    shutil.rmtree(PB, ignore_errors=True)
    if not (run(['git', 'clone', '-q', '--depth', '1', BRAINGIT, PB], log) and (at(PB) == BRAIN or go(PB, BRAIN, log))
            and run(['uv', 'venv', '-q', '.venv', '--python', '3.13'], log, cwd=PB) and install()): failed.append('poe2brain')
def missed(): (kept if manifest_commit() else failed).append('Path of Building')   # it could not be moved: the one that is here will do
def runtime_linux():
    if manifest_commit() == head: return
    did.append('pob runtime'); env = dict(os.environ, POE2BRAIN_POB2_REF=head, POE2BRAIN_DIR=PB)
    if not run(['bash', os.path.join(HERE, 'bootstrap_pob2_git.sh')], 'engine_pob.log', env=env): missed()
def newest(names):
    """the newest tree folder of src/TreeData: 1_0 today, whatever a later league's is called"""
    return max((n for n in names if re.fullmatch(r'\d+_\d+', n)), key=lambda n: [int(x) for x in n.split('_')], default='1_0')
def folder():
    r = subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD', 'src/TreeData/'], cwd=POB, capture_output=True, text=True) if os.path.isdir(os.path.join(POB, '.git')) else None
    return newest([l.rsplit('/', 1)[-1] for l in r.stdout.split()] if r else [])
def tree():
    if not need('git'): return
    log = 'engine_tree.log'; new = not os.path.isdir(os.path.join(POB, '.git')); have = lambda: os.path.exists(os.path.join(POB, 'src', 'TreeData', folder(), 'tree.json')); was = at(POB)
    if was == head and have(): return
    did.append('tree')
    if new and not run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', POBGIT, POB], log): failed.append('tree'); return
    if (at(POB) == head or go(POB, head, log, '--filter=blob:none')) and run(['git', 'sparse-checkout', 'set', 'src/TreeData/' + folder()], log, cwd=POB) and have(): return   # a sparse copy only has the folder it was told about
    if was and at(POB) != was: run(['git', 'checkout', '-q', '-f', '--detach', was], log, cwd=POB)
    (kept if have() else failed).append('tree')
with ThreadPoolExecutor(3) as ex:
    jobs = [ex.submit(poe2brain), ex.submit(tree)] + ([ex.submit(runtime_linux)] if platform.system() == 'Linux' and not A.use else [])
    [j.result() for j in jobs]
P = exe(PB)
def point(c):   # poe2brain must point at the PoB commit that is built, or it fetches its own
    m = re.search(r'POB2_PINNED_COMMIT:\s*str\s*=\s*"([0-9a-f]+)"', open(os.path.join(PB, PINS[0]), encoding='utf-8').read())
    if not c or not m or m.group(1) == c: return
    for p in (os.path.join(PB, f) for f in PINS):
        s = open(p, encoding='utf-8').read(); open(p, 'w', encoding='utf-8', newline='').write(s.replace(m.group(1), c))
if not A.use and os.path.exists(P):
    point(head)
    if platform.system() != 'Linux' and manifest_commit() != head:
        did.append('pob runtime')
        if not run([P, 'bootstrap', 'pob2', '--json', '--full'], 'engine_pob.log', env=dict(os.environ, POE2BRAIN_POB2_REF=head)): missed()
    point(manifest_commit())
elif A.use and os.path.exists(P) and not manifest_commit():
    did.append('pob runtime')
    if not run([P, 'bootstrap', 'pob2', '--json', '--full'], 'engine_pob.log'): failed.append('pob runtime')
if A.gamedata and os.path.exists(P):
    did.append('game data in the background'); py = os.path.join(os.path.dirname(P), 'python')
    subprocess.Popen([py, os.path.join('scripts', 'sync_gamedata.py'), '--out', os.path.join('data', 'poe2.sqlite')], cwd=PB,
                     stdout=open(os.path.join(W, 'engine_gamedata.log'), 'w'), stderr=subprocess.STDOUT)
v = subprocess.run([P, '--version'], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout.split() if os.path.exists(P) else []
OUT = json.dumps({'poe2': P, 'tree': os.path.join(POB, 'src', 'TreeData', folder(), 'tree.json'), 'work': W,
                  'poe2brain': v[1] if len(v) > 1 else '', 'pob': manifest_commit()[:10], 'did': ', '.join(did),
                  'kept': ', '.join(kept), 'failed': ', '.join(failed), 'seconds': round(time.time() - T0)})
open(os.path.join(W, 'engine.json'), 'w', encoding='utf-8').write(OUT); print(OUT)
sys.exit(1 if failed else 0)
