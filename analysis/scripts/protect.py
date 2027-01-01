"""protect.py: what a build cannot suffer (Bleeding, Corrupted Blood, Poison, Freeze, Stun ...), and what it lost since the last analysis.

EHP and the biggest hit see none of this: a new pair of boots can gain on both and take Corrupted Blood immunity away. finish.py calls
lost(old analysis, new analysis, tree nodes) and puts words(...) first in the findings. What was lost is kept in detail.made.lost, so a second
analysis of the same code still says it (there is nothing to compare then).
  read(code, nodes, marks) -> {'stop': {threat: {condition: what gives it}}, 'charm': {threat: the charm}}; condition '' is always"""
import html, json, re
import track
NAMES = {'Bleeding': 'bleeding|bleed', 'Corrupted Blood': 'corrupted blood', 'Poison': 'poison(?:ed)?', 'Ignite': 'ignited?|burning', 'Shock': 'shock(?:ed)?', 'Chill': 'chill(?:ed)?', 'Freeze': 'freeze|frozen', 'Electrocution': 'electrocut(?:ed?|ion)',
         'Light Stun': 'light stun(?:ned|s)?', 'Heavy Stun': 'heavy stun(?:ned|s)?', 'Stun': 'stun(?:ned|s)?', 'Curses': 'curse[sd]?', 'Slows': 'slow(?:s|ed)?|a slow', 'Maim': 'maim(?:ed)?', 'Hinder': 'hinder(?:ed)?', 'Blind': 'blind(?:ed)?', 'Exposure': 'exposure',
         'Pin': 'pinned', 'Critical Hits': 'critically hit', 'Chaos Damage': 'chaos damage', 'one Elemental Ailment': 'an elemental ailment'}
MORE = {'damaging ailments': ('Bleeding', 'Poison', 'Ignite'), 'elemental ailments': ('Ignite', 'Shock', 'Chill', 'Freeze')}
COVERS = {'Stun': ('Light Stun', 'Heavy Stun')}
TAIL = r'(?: ((?:if|while|when|whilst|during|for|by|unless|as long as)\b.*))?$'
LINES = [re.compile(r, re.I) for r in (r'^(?:you are |you have |gain )?(?:immune to|immunity to|unaffected by) (.+?)' + TAIL, r'^(.+?) cannot be inflicted on you' + TAIL, r'^(?:you )?cannot be (.+?)' + TAIL, r'^your speed is (?:unaffected by) (slows)' + TAIL)]
def threats(t):
    out = []
    for w in re.split(r'\s*,\s*(?:and |or )?|\s+(?:and|or)\s+', t.strip()):
        w = w.lower(); out += MORE.get(w) or [n for n, r in NAMES.items() if re.fullmatch(r, w)]
    return out
def says(line):
    """[(threat, condition)] of one line of an item or a passive. Only what protects you: not your totems, minions or resistances"""
    l = re.sub(r'^Body Armour grants ', '', ' '.join(html.unescape(re.sub(r'\{[^{}]*\}', '', str(line))).split()), flags=re.I)
    m = next((m for r in LINES for m in [r.match(l)] if m), None)
    return [(t, (m[2] or '').strip()) for t in threats(m[1])] if m else []
def helmet(items):
    """(armour, evasion) of the worn helmet, as the code writes them on the item; None when it says neither"""
    t = items.get('Helmet') or ''; n = lambda w: next((float(x[1]) for x in [re.search(r'^\s*%s(?: Rating)?: (\d+)' % w, t, re.M)] if x), None); a, e = n('Armour'), n('Evasion')
    return None if a is None and e is None else (a or 0, e or 0)
def holds(cond, head):
    """'' when the condition is met for good, None when it is not met, else the condition"""
    m = re.match(r'if Equipped Helmet has higher (Armour|Evasion)(?: Rating)? than (Armour|Evasion)', cond, re.I)
    if not m or head is None: return cond
    v = {'armour': head[0], 'evasion': head[1]}; return '' if v[m[1].lower()] > v[m[2].lower()] else None
def marked(marks):
    try: q = json.loads(marks) if isinstance(marks, str) and marks.strip() else marks or {}
    except ValueError: q = {}
    f = lambda v: {int(i) for i in (v or []) if str(i).isdigit()}; return f(q.get('add')), f(q.get('drop'))
def chosen(t):
    """an item's text without the lines of the variants it is not (a unique picked from Path of Building's own list carries them all)"""
    on = set(re.findall(r'^Selected (?:Alt )?Variant(?: \w+)?: (\d+)', t, re.M))
    return '\n'.join(l for l in t.split('\n') for m in [re.search(r'\{variant:([\d,]+)\}', l)] if not (on and m) or on & set(m[1].split(',')))
def read(code, nodes, marks=None):
    import followed
    B = track.build(code); items = dict(followed.raw(code)); out = {'stop': {}, 'charm': {}}; x = track.dec(code); add, cut = marked(marks); nd = lambda i: (nodes or {}).get(str(i)) or {}
    head = helmet(items); by_name = {' '.join(str(n.get('name')).split()).lower(): n for n in (nodes or {}).values() if isinstance(n, dict) and n.get('isNotable') and n.get('name')}
    act = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); specs = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S); spec = specs[min(len(specs), int(act[1]) if act else 1) - 1] if specs else ''
    bag = dict(re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S))
    for s in re.findall(r'<Socket [^>]*>', spec):   # jewels in the tree
        n, i = re.search(r'nodeId="(\d+)"', s), re.search(r'itemId="(\d+)"', s)
        if n and i and i[1] in bag: items.setdefault('Jewel ' + n[1], html.unescape(bag[i[1]]))
    sets = {}
    for n, v in re.findall(r'<WeaponSet(\d)[^>]*\bnodes="([^"]*)"', spec):
        for i in v.split(','):
            if i.strip().isdigit(): sets[int(i)] = n
    def put(stats, src, where=''):
        for s in [l for s in stats or [] for l in str(s).split('\n')]:
            for t, c in says(s):
                c = holds(c, head)
                if c is None: continue
                c = ', '.join(filter(None, [c, where])); out['stop'].setdefault(t, {}).setdefault(c, src)
    for slot, t in items.items():
        t = chosen(t); L = [l.strip() for l in t.split('\n') if l.strip()]; it = B['slots'].get(slot) or {}
        src = it.get('name') if it.get('rarity') == 'UNIQUE' else 'your ' + ('jewel' if slot.startswith('Jewel') else re.sub(r' (\d|Swap|Set \d).*$', '', slot).lower())
        if slot.startswith(('Charm', 'Flask')):   # only for the seconds it is up: what a charm answers is in the line that says when it is used
            for l in L:
                m = re.match(r'(?:\{[^{}]*\})*Used when you (?:become|start|are affected by) (.+)$', l, re.I)
                for th in threats(m[1]) if m and slot.startswith('Charm') else []: out['charm'].setdefault(th, src if it.get('rarity') == 'UNIQUE' else 'your charm')
            continue
        where = 'with your other weapons' if re.search(r'Swap|Set \d', slot) else ''
        put([l for l in L if 'Bonded:' not in l], src, where)
        for l in L:
            m = re.match(r'Allocates (.+)$', html.unescape(re.sub(r'\{[^{}]*\}', '', l))); n = by_name.get(' '.join(m[1].split()).lower()) if m else None
            if n: put(n.get('stats'), ' '.join(n['name'].split()), where)
    for i in (B['nodes'] | add) - cut: put(nd(i).get('stats'), ' '.join(str(nd(i).get('name') or '').split()), 'in weapon set %s' % sets[i] if i in sets and i not in add else '')
    for big, small in COVERS.items():
        for s in small:
            for c, src in (out['stop'].get(big) or {}).items(): out['stop'].setdefault(s, {}).setdefault(c, src)
    return out
def covered(S, threat, cond): return '' in (S['stop'].get(threat) or {}) or cond in (S['stop'].get(threat) or {})
def always(S, threat):
    """what stops this for good, or ''"""
    return (S['stop'].get(threat) or {}).get('', '')
def lost(old, new, nodes):
    """{'at': when the analysis was that still had them, 'L': [{t, c, by, charm}]}, or None. charm: the charm that still answers it; k 'charm': a charm was all there was"""
    c0, c1 = old.get('code_analysed'), new.get('code_analysed')
    if not c0 or not c1 or old.get('basic'): return None
    at = (old.get('was') or {}).get('done_at') or old.get('done_at'); N = read(c1, nodes, new.get('tree_marks')); made = old.get('made') or (old.get('detail') or {}).get('made') or {}
    if c0 == c1 and (old.get('tree_marks') or '') == (new.get('tree_marks') or ''):   # the same build again: what was missing then still is
        p = made.get('lost') or {}; return p if p.get('L') else None
    O = read(c0, nodes, old.get('tree_marks')); L = []
    small = {s for b, t in COVERS.items() for s in t if b in O['stop']}   # said once, with the wider one
    for t, C in O['stop'].items():
        for c, by in C.items():
            if t in small and O['stop'][next(b for b, s in COVERS.items() if t in s)].get(c) == by or covered(N, t, c) or c and '' in C: continue
            L.append(dict({'t': t, 'by': by}, **({'c': c} if c else {}), **({'charm': N['charm'][t]} if t in N['charm'] else {})))
    L += [{'t': t, 'by': by, 'k': 'charm'} for t, by in O['charm'].items() if t not in N['charm'] and not always(N, t) and not any(q['t'] == t for q in L)]
    return {'at': at, 'L': L[:8]} if L else None
_and = lambda L, w='and': L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' %s ' % w + L[-1]
def words(p):
    """the finding, or ''"""
    if not p or not p.get('L'): return ''
    from moved import _day
    d = _day(p.get('at')); since = 'the analysis of ' + d if d else 'the last analysis'; src = lambda q: q['by'].replace('your ', 'your old ', 1) if q['by'].startswith('your ') else q['by']
    S = [q for q in p['L'] if q.get('k') != 'charm']; C = [q for q in p['L'] if q.get('k') == 'charm']; out = []
    if S:
        out.append('You lost protection since %s: %s.' % (since, _and(['%s%s, from %s' % (q['t'], ' ' + q['c'] if q.get('c') else '', src(q)) for q in S]) if len(S) < 2 else '; '.join('%s%s (from %s)' % (q['t'], ' ' + q['c'] if q.get('c') else '', src(q)) for q in S)))
        h = [q for q in S if q.get('charm')]; n = [q for q in S if not q.get('charm')]
        if h: out.append('A charm still answers %s, for a few seconds at a time.' % _and([q['t'] for q in h]))
        if n: out.append('Nothing on the build stops %s now, and EHP does not show it.' % _and([q['t'] for q in n], 'or'))
    if C: out.append('%s a charm against %s.' % ('You also no longer wear' if S else 'Since %s you no longer wear' % since, _and(['%s (%s)' % (q['t'], src(q)) for q in C])))
    return ' '.join(out)
