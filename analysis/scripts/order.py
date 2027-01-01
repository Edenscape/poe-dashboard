#!/usr/bin/env python3
"""order.py: puts a build's skill groups in the order Path of Building gives them.

usage: <poe2brain python> order.py --code-file code.txt --out ordered.txt
Prints one JSON line {moved, from, left, seconds}; `--out` is written only when `moved` is true.

Path of Building numbers the groups anew while it loads a build: a skill that the weapon gives as well (Spear Throw) is merged, or taken out and
put back at the end, and every group behind it gets another number. All the scripts read the build file by Path of Building's number, so the file
has to be in its order before anything asks for a group (2 Jan 2027: 4 of 42 public builds: three with a spear in both weapon sets, one whose gloves give a skill).
Each group of the player's carries a mark through Path of Building, so a group is known by itself and not by its name: two Spear Throws are two groups.
The player's own text is kept (Path of Building writes other names for some supports). A group it made itself is taken from its export.
`from`: for each new place, the place in the code (0: made by Path of Building). `left` says why nothing was changed though the order differs."""
import argparse, base64, json, os, re, sys, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gaps
MARK = 'order-mark-'
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
def enc(x): return base64.b64encode(zlib.compress(x.encode('utf-8'))).decode().replace('+', '-').replace('/', '_')
def attr(a, k, v):
    """the attributes of a tag with one of them set, or taken out (None)"""
    a = re.sub(r'\s*\b%s="[^"]*"' % k, '', a); return a if v is None else '%s %s="%s"' % (a, k, v)
def marked(x):
    """the build with a mark on every group of the player's own. Not on the ones something grants: a name on those changes what Path of Building does with them"""
    for i, a, b, s, e in reversed(gaps.skill_groups(x)):
        if 'source="' not in a: x = x[:s] + '<Skill %s>%s</Skill>' % (attr(a, 'label', MARK + str(i)), b) + x[e:]
    return x
def gems(b): return re.findall(r'<Gem (?:[^>]*/>|[^>]*>.*?</Gem>)', b, re.S)
at_ = lambda a, k: gaps.attr('<a %s>' % a, k)
def who(a, b): return at_(a, 'source'), at_(a, 'slot'), gaps.attr(gaps.gem(b), 'skillId')
def places(x, y):
    """for each group of Path of Building's export y, its number in the marked file x (0: Path of Building made it). A granted group is known by what grants it"""
    have = {}; out = []
    for i, a, b, *_ in gaps.skill_groups(x):
        if 'source="' in a: have.setdefault(who(a, b), []).append(i)
    for _, a, b, *_ in gaps.skill_groups(y):
        m = re.search(r'\blabel="%s(\d+)"' % MARK, a); k = have.get(who(a, b)) or []; out.append(int(m[1]) if m else k.pop(0) if k else 0)
    return out
def moved(x, at):
    """is a group of the player's own, or a granted one with gems put in it, at another number than in the file, or gone?"""
    return any(('source="' not in a or len(gems(b)) > 1) and (i > len(at) or at[i - 1] != i) for i, a, b, *_ in gaps.skill_groups(x))
def seen(y): return [who(a, b) + tuple(at_(a, 'set%d' % n) for n in (1, 2, 3)) + (at_(a, 'enabled'), {'nil': '1', '': '1'}.get(at_(a, 'mainActiveSkill'), at_(a, 'mainActiveSkill')), tuple(gaps.attr(g, 'skillId') for g in gems(b))) for _, a, b, *_ in gaps.skill_groups(y)]
def put(x, y, at):
    """the build x with its groups in the order of the export y"""
    G = gaps.skill_groups(x); own = {i: (a, b) for i, a, b, *_ in G}; new = []
    for (_, a, b, *_), i in zip(gaps.skill_groups(y), at):
        if i and 'source="' in a and 'source="' not in own[i][0]:   # the player's copy of a granted skill: it took the granted one's weapon set, and any support of a copy that was merged into it
            a_, b_ = own[i]
            for k in ('set1', 'set2', 'set3'):
                if at_(a, k): a_ = attr(a_, k, at_(a, k))
            a, b = a_, b_ + ''.join(gems(b)[len(gems(b_)):])
        elif i: a, b = own[i]
        new.append('<Skill %s>%s</Skill>' % (a, b))
    main = re.search(r'<Build [^>]*mainSocketGroup="(\d+)"', x); main = int(main[1]) if main else 0
    now = at.index(main) + 1 if main and main in at else int((re.search(r'<Build [^>]*mainSocketGroup="(\d+)"', y) or [0, main])[1])
    x = x[:G[0][3]] + '\n'.join(new) + x[G[-1][4]:]
    return re.sub(r'(<Build [^>]*mainSocketGroup=")\d+"', lambda m: '%s%d"' % (m[1], now), x, count=1)
def work(x, export):
    """(the build in Path of Building's order or None, what was found). export(xml) loads a build and gives Path of Building's own text of it.
    The new file only counts when Path of Building reads the very same groups from it, each at its number in the file"""
    if not gaps.skill_groups(x): return None, {'moved': False}
    y = export(marked(x)); at = places(x, y)
    if not moved(x, at): return None, {'moved': False}
    z = put(x, y, at); w = export(marked(z))
    if moved(z, places(z, w)): return None, {'moved': False, 'from': at, 'left': 'the new order does not hold either'}
    if seen(w) != seen(y): return None, {'moved': False, 'from': at, 'left': 'Path of Building reads another build from the new order'}
    return z, {'moved': True, 'from': at}
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--code-file', required=True); ap.add_argument('--out', required=True); A = ap.parse_args(); t = time.time()
    os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1'); os.environ.pop('POE2BRAIN_POB_SOCKET', None)
    from poe2brain.mcp.common import get_build_service
    svc = get_build_service(); n = []
    def export(x):
        sl = 'order%d_%d' % (os.getpid(), len(n)); n.append(sl); svc.bridge.call('load_build_xml', {'slot': sl, 'xml': x, 'name': sl}); return svc.bridge.call('export_build_xml', {'slot': sl})['xml']
    z, say = work(dec(open(A.code_file, encoding='utf-8').read()), export)
    if z: open(A.out, 'w', encoding='utf-8', newline='').write(enc(z))
    print(json.dumps(dict(say, seconds=round(time.time() - t, 1))))
if __name__ == '__main__': main()
