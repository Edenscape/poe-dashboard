"""unread.py: which lines of the passive tree Path of Building cannot read, asked of its own reader (modLib.parseMod), 31 Dec 2026.

A passive it cannot read measures as nothing, so it looks cheap to give up and never worth taking: 3 in 10 ordinary notables of patch 1.0 have such a line. A list of
risky words was used before; it missed more than half of them and marked hundreds that read fine. That a line can be read does not prove its effect is in every number.

  reads(line)     True, False, or None when nobody could ask
  table(nodes)    {id: [the lines it cannot read]} for a tree.json
Asked once for each version of Path of Building and kept beside it. Where the reader cannot be started, references/unread.json counts (local/tools/unread.py makes it), as long
as it was made with the version in use; the copy on GitHub after that, as the pinned version moves there first."""
import json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); BESIDE = os.path.join(HERE, '..', 'references', 'unread.json')
ROOT = lambda: os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2')
clean = lambda s: re.sub(r'\[([^\]|]*\|)?([^\]]*)\]', r'\2', str(s))
def commit():
    try: return json.load(open(os.path.join(ROOT(), 'manifest.json'), encoding='utf-8')).get('pob2_commit') or ''
    except (OSError, ValueError): return ''
def python():
    """the Python poe2brain runs in: its helper starts the reader on every system"""
    W = [os.environ.get('POE2_WORK'), '/home/claude/work', os.path.join(os.path.expanduser('~'), 'poe2-analysis')]
    for w in W:
        try: p = os.path.dirname(json.load(open(os.path.join(w, 'engine.json'), encoding='utf-8'))['poe2'])
        except (OSError, ValueError, KeyError, TypeError): continue
        for n in ('python', 'python.exe'):
            if os.path.exists(os.path.join(p, n)): return os.path.join(p, n)
    return ''
_mem, _shut = {}, set()
def _file(c): return os.path.join(ROOT(), 'unread_%s.json' % c[:12])
def ask(lines):
    """{line: read or not}, from the copy kept beside Path of Building, and from its reader for the rest. A line nobody could ask about is left out"""
    c = commit(); lines = sorted({clean(l).replace('\n', ' ').strip() for l in lines} - {''})
    if not c: return {}
    if c not in _mem:
        try: _mem[c] = json.load(open(_file(c), encoding='utf-8'))
        except (OSError, ValueError): _mem[c] = {}
    K = _mem[c]; todo = [l for l in lines if l not in K]; py = '' if not todo or c in _shut else python()
    if py:
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, 'in.json'), os.path.join(d, 'out.json'); json.dump(todo, open(a, 'w', encoding='utf-8'))
            code = 'import json,sys,pathlib\nfrom poe2brain.discovery.mig.pob2_blindspot import run_parse_coverage as r\nr(json.load(open(sys.argv[1], encoding="utf-8")), out_path=pathlib.Path(sys.argv[2]))'
            try:
                subprocess.run([py, '-X', 'utf8', '-c', code, a, b], capture_output=True, timeout=240); got = json.load(open(b, encoding='utf-8'))['lines']
                K.update({l: got[l] == 'ok' for l in todo if l in got}); t = _file(c) + '.%d' % os.getpid(); json.dump(K, open(t, 'w', encoding='utf-8'), ensure_ascii=False); os.replace(t, _file(c))
            except (OSError, ValueError, KeyError, subprocess.SubprocessError): _shut.add(c)
        todo = [l for l in lines if l not in K]
    if todo:
        S = shipped(c)
        if S is not None: K.update({l: l not in S for l in todo})
    return {l: K[l] for l in lines if l in K}
def shipped(c):
    """the lines on the list made for this version, or None when there is none"""
    def get(t):
        d = json.loads(t); return {clean(l).replace('\n', ' ').strip() for L in d['nodes'].values() for l in L} if d.get('pob') == c else None
    try: S = get(open(BESIDE, encoding='utf-8').read())
    except (OSError, ValueError, KeyError): S = None
    if S is None and not os.environ.get('POE2_PINS'):
        try:
            import urllib.request; S = get(urllib.request.urlopen('https://raw.githubusercontent.com/Edenscape/poe-dashboard/main/analysis/references/unread.json', timeout=8).read().decode())
        except Exception: S = None
    return S
def reads(line): return ask([line]).get(clean(line).replace('\n', ' ').strip())
def table(nodes):
    nodes = nodes.get('nodes', nodes); T = {int(k): v for k, v in nodes.items() if isinstance(v, dict) and str(k).isdigit() and v.get('stats')}; one = lambda s: clean(s).replace('\n', ' ').strip()
    A = ask([x for v in T.values() for s in v['stats'] for x in [s] + str(s).split('\n')]); out = {}
    for i, v in T.items():   # a stat over two lines is read as one, or line by line
        bad = [clean(p).strip() for s in v['stats'] if A.get(one(s)) is not True for p in str(s).split('\n') if A.get(one(p)) is False]
        if bad: out[i] = bad
    return out
