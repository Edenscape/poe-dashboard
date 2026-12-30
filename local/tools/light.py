#!/usr/bin/env python3
"""light.py: gives every colour written by hand in the stylesheets its light partner (30 Dec 2026). build.py runs it, so a new style is written
as before, in the dark look's colour, and becomes `light-dark(<light>, <dark>)`: the browser takes the first while the page is light.
What it goes by is what the colour is for: a page or panel turns pale, text turns dark until it reads at 4.5:1 on the light panels, a line or a
bar until it stands out at 3:1, a see-through white becomes a see-through ink. A pair that is there is never changed, so a light colour
that looks wrong is put right by hand, in the stylesheet. Same in both: `light-dark(#123, #123)`.
Left alone: masks, swatches (they show a colour, .nj-swdot), dark words (they stand on a bright fill), anything in a url().
`python3 local/tools/light.py` lists what it would change; `--check` fails when something has no pair."""
import math, os, re, sys
HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FILES = ['dashboard/page.css', 'dashboard/craft.css', 'dashboard/strats.css', 'dashboard/pics.css', 'dashboard/look.css', 'local/base.css', 'local/boot.html']
PANEL, INK = (240, 239, 242), (30, 25, 34)   # the darkest light panel words stand on, and the ink see-through whites turn into
COL = re.compile(r'light-dark\((?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*\)|url\((?:"[^"]*"|\'[^\']*\'|[^)]*)\)|#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^()]*\)')

def lab(rgb):
    r, g, b = [(c / 255 / 12.92 if c / 255 <= .04045 else ((c / 255 + .055) / 1.055) ** 2.4) for c in rgb]
    l, m, s = [math.copysign(abs(x) ** (1 / 3), x) for x in (.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b)]
    L, a, b = .2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s
    return L, math.hypot(a, b), math.atan2(b, a)
def rgb(L, C, h):
    while True:   # less colour until it is one a screen can show
        a, b = C * math.cos(h), C * math.sin(h); l, m, s = (L + .3963377774 * a + .2158037573 * b) ** 3, (L - .1055613458 * a - .0638541728 * b) ** 3, (L - .0894841775 * a - 1.291485548 * b) ** 3
        v = (4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s)
        if C < .002 or all(-.0005 <= x <= 1.0005 for x in v): break
        C -= .002
    return tuple(max(0, min(255, round(255 * (12.92 * x if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)))) for x in (max(0, y) for y in v))
def lum(c): return sum(w * (x / 255 / 12.92 if x / 255 <= .04045 else ((x / 255 + .055) / 1.055) ** 2.4) for w, x in zip((.2126, .7152, .0722), c))
def ratio(a, b): a, b = sorted((lum(a), lum(b)), reverse=True); return (a + .05) / (b + .05)
def reads(c, need):   # the same colour, darker, until it stands out on a light panel
    L, C, h = lab(c); L = min(L, .72); C = min(C * 1.1, .19)
    while ratio(rgb(L, C, h), PANEL) < need: L -= .005
    return rgb(L, C, h)

HUE = lab((20, 17, 21))[2]   # greys lean the way the dark page does, not to cream
def light(c, a, role):
    """the light partner of one colour: (r, g, b), its alpha, what it is for (text, line, fill, shadow). None: leave it alone"""
    L, C, h = lab(c); grey = C < .03
    if role == 'shadow' and L < .3: return (40, 32, 48), round(a * .34, 3)
    if grey and a < .99 and L > .7: return INK, a
    if role == 'text':
        if L < .4: return None
        return (rgb(max(.2, 1.145 - L), .012, HUE) if grey else reads(c, 4.6)), a
    if grey:
        if role == 'fill' and max(c) < 4 and a < .99: return (40, 32, 48), round(a * .3, 3)   # a shade laid over something
        if L < .5: return rgb(min(1, .982 - (L - .185) * (.95 if role == 'line' else .72)), .005, HUE), a
        return rgb(1.145 - L, .012, HUE), a
    if a < .99: return reads(c, 3.2), a
    if L < .35: return rgb(.94, min(C * .5, .03), h), a
    return reads(c, 3.2), a

def role_of(prop):
    p = prop.strip().lower()
    if 'mask' in p: return None
    if p.startswith('--'):
        if re.search(r'line|border', p): return 'line'
        if re.search(r'bg|surface|panel|head|tile|card', p) and 'text' not in p: return 'fill'
        if re.search(r'shadow', p): return 'shadow'
        return 'text' if not re.search(r'--(ws|qr|gp|gs|gfull)$', p) else 'line'
    if p.endswith('shadow'): return 'shadow'
    if p.startswith(('border', 'outline', 'stroke', 'text-decoration', 'scrollbar')): return 'line'
    if p.startswith(('background', 'fill')): return 'fill'
    return 'text' if p in ('color', '-webkit-text-fill-color', 'caret-color') else None
def read(s):
    if s[0] == '#':
        s = s[1:]; s = ''.join(x * 2 for x in s) if len(s) < 5 else s; n = [int(s[i:i + 2], 16) for i in range(0, len(s), 2)]; return tuple(n[:3]), (n[3] / 255 if len(n) > 3 else 1)
    n = [float(x) for x in re.findall(r'[\d.]+', s)]; return tuple(round(x) for x in n[:3]), (n[3] if len(n) > 3 else 1)
def show(c, a): return '#%02x%02x%02x' % c if a >= .995 else 'rgba(%d,%d,%d,%s)' % (*c, ('%.3f' % a).rstrip('0').lstrip('0') or '0')

def pairs(css, found=None):
    """css with a light partner for each colour that has none"""
    sel, keep = '', []   # comments and urls are taken out first (a data: url has a ; in it) and put back at the end
    css = re.sub(r'/\*.*?\*/|url\((?:"[^"]*"|\'[^\']*\'|[^)]*)\)', lambda m: keep.append(m.group(0)) or '\x01%d\x02' % (len(keep) - 1), css, flags=re.S)
    def decl(m):
        nonlocal sel
        text, end = m.group(1), m.group(2)
        if end == '{': sel = text; return m.group(0)
        k = re.match(r'(\s*(?:\x01\d+\x02\s*)*)([-\w]+)(\s*:)', text); role = role_of(k.group(2)) if k else None
        if not role or 'nj-swdot' in sel: return m.group(0)
        def one(x):
            s = x.group(0)
            if s.startswith(('light-dark', 'url')): return s
            c, a = read(s); r = light(c, a, role)
            if not r: return s
            if found is not None: found.append((sel.strip()[-70:], k.group(2), s, show(*r)))
            return 'light-dark(%s, %s)' % (show(*r), s)
        return k.group(0) + COL.sub(one, text[k.end():]) + end
    css = re.sub(r'([^{};]*)([{};])', decl, css)
    return re.sub('\x01(\\d+)\x02', lambda m: keep[int(m.group(1))], css)
def run(write=True):
    n = 0
    for f in FILES:
        p = os.path.join(HERE, f); old = open(p, encoding='utf-8').read(); found = []
        if f.endswith('.html'): new = re.sub(r'(<style>)(.*?)(</style>)', lambda m: m.group(1) + pairs(m.group(2), found) + m.group(3), old, flags=re.S)
        else: new = pairs(old, found)
        if new != old:
            n += len(found); print(f, len(found), 'colours given a light partner' if write else 'colours have no light partner')
            if write: open(p, 'w', encoding='utf-8', newline='\n').write(new)
            else: print(''.join('  %s | %s: %s -> %s\n' % x for x in found), end='')
    return n
if __name__ == '__main__':
    if run(write='--write' in sys.argv) and '--check' in sys.argv: sys.exit(1)
