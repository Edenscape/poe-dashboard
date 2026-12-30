#!/usr/bin/env python3
"""steps.py [--fix] [--list]: every gap on the page is one of a few steps, 4 8 12 16 24 32 48 64 (31 Dec 2026, the owner's choice: the 8-point grid, with 4 and 12 for what stands close together).

Reads margin, padding and gap in the stylesheets and prints each px that is not a step. --fix writes the nearest one, a tie going the way that keeps the page as long as it was (6 up, 10 down).
Left alone: up to 2px (a hairline or a nudge to line text up), over 64px (a place on the page, not a gap), what stands in calc(), max() and the like, and a rule with `/* fit */` in it, which is
measured against something else (an arrow in a field, a menu's height). In a new rule write a step; test_units.py runs this."""
import os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', '..', 'dashboard'); FILES = ['page.css', 'craft.css', 'strats.css', 'pics.css', 'look.css', os.path.join('..', 'local', 'base.css')]
STEPS = [4, 8, 12, 16, 24, 32, 48, 64]; TIE = {6: 8, 10: 8, 14: 16, 20: 24, 28: 24, 40: 48, 56: 48}
def step(v):
    a = abs(v)
    if a <= 2 or a > 64 or a in STEPS: return v
    n = TIE.get(a) or min(STEPS, key=lambda s: (abs(s - a), -s)); return n if v > 0 else -n
PROP = re.compile(r'(?<![\w-])((?:margin|padding)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?|(?:row-|column-|grid-)?gap)(\s*:\s*)([^;{}]+)'); PX = re.compile(r'(?<![\w.#-])(-?\d+(?:\.\d+)?)px')
def flat(v):
    """the parts of a value that are not inside a function"""
    out, d, a = [], 0, 0
    for i, c in enumerate(v):
        if c == '(':
            if d == 0: a_ = i; out.append((a, i))
            d += 1
        elif c == ')': d -= 1; a = i + 1
    out.append((a, len(v))); return out
def run(t, fix, say):
    def rule(m):
        body = m[0]
        if '/* fit */' in body: return body
        def one(p):
            v = p[3]; new = []; at = 0
            for a, b in flat(v):
                new.append(v[at:a]); s = v[a:b]
                def px(q):
                    x = float(q[1]); y = step(x)
                    if y != x: say(p[1], x, y, m[0])
                    return '%gpx' % y if y != x else q[0]
                new.append(PX.sub(px, s)); at = b
            return p[1] + p[2] + ''.join(new)
        return PROP.sub(one, body)
    return re.sub(r'[^{}]*\{[^{}]*\}', rule, t)
def main():
    fix, n, seen = '--fix' in sys.argv, 0, []
    for f in FILES:
        p = os.path.join(D, f); t = open(p, encoding='utf-8').read(); L = []; new = run(t, fix, lambda *a: L.append(a)); n += len(L); seen += [(f,) + x for x in L]
        if fix and new != t: open(p, 'w', encoding='utf-8', newline='\n').write(new)
    if '--list' in sys.argv:
        for f, p, x, y, r in seen: print('%s  %s %g -> %g  %s' % (f, p, x, y, ' '.join(r.split('{')[0].split())[-110:]))
    elif seen and not fix: print('\n'.join('%s: %s %gpx is not a step (%g is)  %s' % (f, p, x, y, ' '.join(r.split('{')[0].split())[-90:]) for f, p, x, y, r in seen[:12]))
    print('%d %s' % (n, 'written' if fix else 'not on a step')); return bool(n) and not fix
if __name__ == '__main__': sys.exit(main())
