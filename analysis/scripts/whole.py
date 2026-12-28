"""whole.py: a whole rare for a slot, line by line, so that a gear step's gain is that of an item somebody could hand you and not of
two better lines on the one you wear. autoplan.py makes up to three for every worn rare and measures each in Path of Building.

Each piece is the same base as yours with the same runes, quality and anoint, and
  - keeps what the build cannot miss: the resistance it needs from this slot, attributes, Spirit, movement speed and skill levels
  - has nothing else of yours: every other line goes
  - then takes the lines that do most for this build, up to knobs.WHOLE lines in all, on tiers that grade really turns up with
What a real rare obeys is obeyed: three prefixes and three suffixes at most, one mod of a family, only mods that base can roll, all of them
from the one item level the character can wear. The lines left over count as nothing, as on most rares.

The piece is written as line swaps on the worn item ([[old line, new line]], '' for a line that goes), so everything that reads a plan's
"replace" goes on working. apply() does the same swaps, and build() returns None when they would not give the item that was meant."""
import html, re
import gaps, knobs
END = re.compile(r'^((Twice )?Corrupted|Mirrored|Split|Unidentified|Sanctified)$', re.I)
text = lambda l: re.sub(r'\{[^}]*\}', '', l).strip()
def parts(lines):
    """(first explicit line, one past the last) of an item's own lines"""
    at = next((i for i, l in enumerate(lines) if l.startswith('Implicits:')), None)
    if at is None: return None
    a = at + 1 + int((re.findall(r'\d+', lines[at]) or [0])[0]); b = a
    while b < len(lines) and not END.match(lines[b]) and not lines[b].startswith('<'): b += 1
    return a, b
def apply(lines, pairs):
    """what stack_plan.replace_lines makes of the item's text"""
    t = '\n'.join(lines)
    for old, new in pairs:
        if old not in t: return None
        t = t.replace(old, new, 1)
    return [l for l in t.split('\n') if l.strip()]
def pick(must, pool, grade, odds=lambda n: 0):
    """the lines of a piece of this grade. must: [{n, side, fams, text}], what stays; pool: [{n, label, side, tiers, w}], what the slot
    can roll and what one point of it is worth. Returns the new ones as [{n, label, text, side, tag, v, over}], the most useful first"""
    G = knobs.WHOLE[grade]; room = {'Prefix': 3, 'Suffix': 3}; fams = set(); out = []
    for m in must:
        fams |= set(m['fams'])
        if m['side'] in room: room[m['side']] -= 1
    names = {m['n'] for m in must}; want = min(max(G['more'], G['lines'] - len(must)), 6 - len(must))
    cand = []
    for p in pool:
        if p['n'] in names or not p['tiers']: continue
        t = p['tiers'][min(G['tier'], len(p['tiers']) - 1)]; new = gaps.mid(t['text']); v = p['w'] * val(new)
        if v > .3: cand.append(dict(p, text=new, v=v, fam=t['fam'], tag=t.get('tags') or ''))
    while len(out) < want:
        C = [c for c in cand if room.get(c['side'], 0) > 0 and c['fam'] not in fams]
        if not C: break
        top = max(C, key=lambda c: c['v']); best = max((c for c in C if c is top or c['v'] >= .85 * top['v']), key=lambda c: (odds(c['n']), c['v']))   # of those that gain about as much, the one that turns up most
        if odds(best['n']) < 1.5 * odds(top['n']) or not odds(best['n']): best = top
        over = {'label': top['label'], 'times': odds(best['n']) / odds(top['n']) if odds(top['n']) else 0} if best is not top else None
        out.append(dict(best, over=over)); room[best['side']] -= 1; fams.add(best['fam'])
    return out
def val(t):
    """'Adds 10 to 20' counts as 15, as the weights do"""
    v = gaps.nums(t); return sum(v) / len(v) if v else 1.0
def res_line(line, need, tiers, tier):
    """a worn resistance line at what the slot has to bring: the grade's own tier, or the lowest that is enough. The worn line when none is"""
    if not tiers: return line
    i = min(tier, len(tiers) - 1)
    while i > 0 and val(gaps.mid(tiers[i]['text'])) < need: i -= 1
    new = gaps.mid(tiers[i]['text']); return new if val(new) >= need else line
def build(lines, stay, new, vaal=True):
    """[[old, new]] that turns the worn item (its own lines, as the build file has them) into the piece, or None. stay: {line as it stands: its
    new text}, what is kept; new: [(text, tags)]; vaal: what a Vaal Orb put on it goes too, as a new one does not come with it.
    Tags are written on every line: catalysts read them, and so do passives that raise some kinds of mods (28 Dec 2026: 5% boss DPS on a build with one)"""
    P = parts(lines)
    if not P: return None
    a, b = P; own = lines[a:b]; esc = lambda t: html.escape(t, quote=False)
    write = [('{tags:%s}' % g if g else '') + esc(t) for t, g in new]; pairs = []; head = lines[:a]
    if vaal and any(END.match(l) and 'orrupted' in l for l in lines):   # an enchantment that is no rune and no anoint
        at = next(i for i, l in enumerate(lines) if l.startswith('Implicits:')); gone = [l for l in lines[at + 1:a] if '{enchant}' in l and '{rune}' not in l and 'Allocates' not in l]
        if gone: n = 'Implicits: %d' % (a - at - 1 - len(gone)); pairs = [[lines[at], n]] + [[l, ''] for l in gone]; head = [n if l is lines[at] else l for l in head if l not in gone]
    left = list(write); want = []
    for l in own:
        if l in stay:
            t = stay[l]; t = l if t == text(l) or t == html.unescape(text(l)) else ''.join(re.findall(r'\{tags:[^}]*\}', l)) + esc(t)
        else: t = left.pop(0) if left else ''
        if t != l: pairs.append([l, t])
        want.append(t)
    if left:   # more lines than the worn one had
        if not own: return None
        t = '\n'.join([want[-1]] * bool(want[-1]) + left)
        if pairs and pairs[-1][0] == own[-1]: pairs[-1][1] = t
        else: pairs.append([own[-1], t])
        want[-1] = t
    want = head + [x for t in want for x in t.split('\n') if x.strip()] + lines[b:]
    pairs = [[html.unescape(o), html.unescape(n)] for o, n in pairs]
    ok = all(html.escape(html.unescape(l), quote=False) == l for l in own + [w for w in want]) and apply(lines, [[esc(o), esc(n)] for o, n in pairs]) == want
    return pairs if ok else None
