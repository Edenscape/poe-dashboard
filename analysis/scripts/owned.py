#!/usr/bin/env python3
"""owned.py: what the rares the player bought or crafted since the last analysis really give, for the track record (track.py).

  owned.py --current <the last analysis, as finish.py reads it> --code-file <now> --prev-code-file <then> --build <build.xml> --tree <tree.json>
           --poe2 <poe2> --group <n> --out own.json

A rare the player chose is never the piece the plan measured, so "promised against got" says nothing about it. What can be compared is the piece
itself: this puts everything worn before back on the build of this run (all the items that changed, not only the rares), then wears each new rare
on that, one at a time. The gear is the old one; the passives, gems and settings are today's, since only the build of this run is at hand.
Writes {slot: {dps, ehp}} in percent, {} when no advice was taken as a rare. One run of stack_plan.py: about 10 seconds, nothing otherwise."""
import argparse, html, json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import followed, measure_item, track
def items(code):
    """{slot: the item's text}, jewels in the tree included (as 'Jewel <node>')"""
    x = track.dec(code); out = followed.raw(code); it = {m[1]: html.unescape(m[2]) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    a = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); S = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S); spec = S[min(len(S), int(a[1]) if a else 1) - 1] if S else ''
    for t in re.findall(r'<Socket [^>]*>', spec):
        n, i = re.search(r'nodeId="(\d+)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in it: out['Jewel ' + n[1]] = it[i[1]]
    return out
def chain(changed, rares, W0, W1, xml, text=lambda t: t):
    """the steps for stack_plan.py: the old gear back on, then each rare put on and taken off again. None for a piece that cannot be put back"""
    tag = lambda s: next((t for t in re.findall(r'<Slot [^>]*/>', xml) if html.unescape((re.search(r'name="([^"]*)"', t) or ['', ''])[1]) == s and 'itemId=' in t), None)
    def wear(key, s, t, bare=None):
        if s.startswith('Jewel '): return {'key': key, 'jewel': {'node': int(s[6:]), 'text': text(t)}} if t else None
        if t: return {'key': key, 'slot': s, 'item': text(t)}
        return {'key': key, 'sub': [[bare, re.sub(r'itemId="\d+"', 'itemId="0"', bare)]]} if bare else None   # nothing was worn there
    out, back = [], {}
    for s in changed:
        if s not in W0 and s in rares and s.startswith('Jewel '): return None   # an empty socket cannot be made again here
        if s not in W0 and s.startswith('Jewel '): continue
        e = wear('old ' + s, s, W0.get(s), tag(s))
        if e: out.append(e); back[s] = e
        elif s in rares: return None
    for s in rares:
        out.append(wear('new ' + s, s, W1[s]))
        if s in W0: out.append(dict(back[s], key='off ' + s))
        elif s != rares[-1]: return None   # it cannot be taken off again, so only the last one may be such a piece
    return out
def main():
    ap = argparse.ArgumentParser()
    for k in ('current', 'code-file', 'prev-code-file', 'build', 'tree', 'poe2', 'group', 'out'): ap.add_argument('--' + k, required=True)
    A = ap.parse_args(); rd = lambda p: open(p, encoding='utf-8', errors='replace').read(); out = {}
    old = json.loads(rd(A.current)).get('analysis') or {}; c0, c1 = rd(A.prev_code_file).strip(), rd(A.code_file).strip()
    m = track.match(dict(old, code_analysed=c0), c1, (json.loads(rd(A.tree)) or {}).get('nodes')); W0, W1 = items(c0), items(c1)
    rares = [t['at'] for t in (m or {}).get('took') or [] if t.get('own') and t['at'] in W1]
    if rares:
        rares.sort(key=lambda s: s not in W0)   # a slot that was empty goes last: nothing can take the piece off it again
        X = rd(A.build); T = measure_item.tags(os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data'))
        def text(t):   # both pieces written the same way: a line's tags count for catalysts and some passives, and a code from the game has none
            t = '\n'.join(l.strip() for l in t.split('\n') if l.strip() and not l.strip().startswith('<')); return t if '{tags:' in t else measure_item.tagged(t, T)
        S = chain(m['slots'], rares, W0, W1, X, text)
        if S:
            D = tempfile.mkdtemp(prefix='owned-'); pf, mf = os.path.join(D, 'plan.json'), os.path.join(D, 'measured.json')
            json.dump({'skill_group': int(A.group), 'steps': S, 'alone': []}, open(pf, 'w', encoding='utf-8'), ensure_ascii=False)
            r = subprocess.run([sys.executable, '-X', 'utf8', os.path.join(HERE, 'stack_plan.py'), '--poe2', A.poe2, '--xml', A.build, '--plan', pf, '--out', mf, '--tree', A.tree], capture_output=True, text=True, encoding='utf-8', errors='replace')
            if r.returncode or not os.path.exists(mf): sys.exit((r.stdout[-300:] + r.stderr[-700:]).strip() or 'nothing was measured')
            for x in json.load(open(mf, encoding='utf-8'))['steps']:
                if x['key'].startswith('new ') and 'error' not in x: out[x['key'][4:]] = {'dps': x['dps_pct'], 'ehp': x['ehp_pct']}
    json.dump(out, open(A.out, 'w', encoding='utf-8')); print(json.dumps(out))
if __name__ == '__main__': main()
