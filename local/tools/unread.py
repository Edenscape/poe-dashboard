#!/usr/bin/env python3
"""unread.py [--check]: the passives Path of Building cannot read, into analysis/references/unread.json (analysis/scripts/unread.py says how it is asked).

The page shows them on every suggestion, also of an older analysis (build.py puts them in dashboard/guide.js), and the analysis falls back on the file where it cannot ask.
Run it after pin.py has moved Path of Building and engine.py has installed it. --check: only says whether the file was made with the pinned version."""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..', 'analysis'); F = os.path.join(R, 'references', 'unread.json'); PIN = (lambda d: (d.get('reads') or {}).get('2') or d)(json.load(open(os.path.join(R, 'references', 'engine.json'), encoding='utf-8')))['pob']
def main():
    if '--check' in sys.argv:
        got = json.load(open(F, encoding='utf-8'))['pob'] if os.path.exists(F) else ''; print('unread.json: ' + ('made with the pinned Path of Building' if got == PIN else 'made with %s, and %s is pinned: run engine.py, then local/tools/unread.py' % (got[:10] or 'nothing', PIN[:10]))); return got != PIN
    sys.path.insert(0, os.path.join(R, 'scripts')); sys.dont_write_bytecode = True; import unread
    c = unread.commit()
    if c != PIN: sys.exit('the Path of Building installed here is %s, and %s is pinned: run analysis/scripts/engine.py first' % (c[:10] or 'none', PIN[:10]))
    tree = next(json.load(open(os.path.join(w, 'engine.json'), encoding='utf-8'))['tree'] for w in (os.environ.get('POE2_WORK') or '/home/claude/work', os.path.join(os.path.expanduser('~'), 'poe2-analysis')) if os.path.exists(os.path.join(w, 'engine.json')))
    T = unread.table(json.load(open(tree, encoding='utf-8')))
    if len(T) < 50: sys.exit('only %d passives came back: the reader did not run' % len(T))
    open(F, 'w', encoding='utf-8', newline='\n').write(json.dumps({'about': 'Lines of the passive tree Path of Building cannot read, by passive. Made by local/tools/unread.py.', 'pob': c, 'tree': os.path.basename(os.path.dirname(tree)), 'nodes': {str(k): T[k] for k in sorted(T)}}, ensure_ascii=False, separators=(',', ':')).replace('],"', '],\n"') + '\n')
    print('%d passives with a line Path of Building %s cannot read' % (len(T), c[:10]))
if __name__ == '__main__': sys.exit(main())
