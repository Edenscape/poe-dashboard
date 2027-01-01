#!/usr/bin/env python3
"""treepath.py: the passive tree as the game walks it, with the locked passives (owner, 25 Dec 2026).

Some passives stay locked until other passives are taken: Aspect of the Sisters needs Solaris' Wrath, Lunaris' Despair and
Viridi's Will, and the Oracle's secret passives need The Unseen Path. Two things follow, and both were missing:
  * a path never goes through a locked passive that is not open yet
  * once it is open it is a path like any other, so the small passives that led to the ones it needs can be refunded. The
    points a cluster costs are what is left after that, not what it took to get there.
Tree(tree.json)   .path(have, to)      shortest way from the passives taken, never through a locked one that is not open
                  .unlock(have, node)  {'keep': [...], 'temp': [...], 'needs': [...]}: what to end up with, and what to take on the
                                       way and refund after
                  .reach(alloc, start) what the class start reaches in the game
                  .hidden(alloc)       passives the game allows that Path of Building drops when it loads the build
readable(line, skill text): a tree line Path of Building cannot read, as the line that does the same for this skill, or None.
mark(xml, tree, marks): the build with the passives the player marked on the dashboard as taken or not taken.
fill(xml, tree, group): the build with the stats of both kinds put back as custom modifiers, so they are measured."""
import collections, glob, html, itertools, json, os, re
import unread

TITLE = 'Passives Path of Building cannot count'
def as_class(nodes, cls):
    """The tree as that class sees it. The game swaps some passives near a class's start (Remorseless is Guts and Glory for a Duelist), and Path of Building measures the swapped one."""
    for v in nodes.values():
        o = v.get('options') if isinstance(v, dict) else None; o = o.get(cls) if isinstance(o, dict) else None
        if o and o.get('name'): v['name'] = o['name']; v['stats'] = o.get('stats') or []
    return nodes
class Tree:
    def __init__(self, nodes):
        if isinstance(nodes, str): nodes = json.load(open(nodes, encoding='utf-8'))
        nodes = nodes.get('nodes', nodes); self.n = {int(k): v for k, v in nodes.items() if isinstance(v, dict) and str(k).isdigit()}
        self.lock = {k: set(v['unlockConstraint']['nodes']) for k, v in self.n.items() if (v.get('unlockConstraint') or {}).get('nodes')}
        self.adj = collections.defaultdict(set); art = lambda i: self.n[i].get('isOnlyImage') or self.n[i].get('isMastery')
        for k, v in self.n.items():
            for c in v.get('connections') or []:
                j = int(c['id'] if isinstance(c, dict) else c)
                if j in self.n and not art(k) and not art(j) and bool(v.get('ascendancyName')) == bool(self.n[j].get('ascendancyName')): self.adj[k].add(j); self.adj[j].add(k)
    def open(self, i, have): return self.lock.get(i, set()) <= set(have)
    def path(self, have, to, extra=()):
        """the passives to take, nearest first; [] when it is taken already, None when there is no way. extra: locked ones that are open."""
        have = set(have); out = []
        if to in have: return out
        prev = {i: None for i in have if not self.n.get(i, {}).get('ascendancyName')}; q = list(prev)
        for u in q:
            for v in sorted(self.adj[u]):
                if v in prev or 'classesStart' in self.n[v] or not (v in extra or self.open(v, have)): continue
                prev[v] = u; q.append(v)
            if to in prev: break
        if to not in prev: return None
        while to not in have: out.append(to); to = prev[to]
        return out[::-1]
    def _join(self, have, goals, extra=()):
        have, got, goals = set(have), [], [g for g in goals if g not in have]
        while goals:
            P = [(len(p), g, p) for g, p in ((g, self.path(have, g, extra)) for g in goals) if p]
            if not P: return None
            _, g, p = min(P); got += p; have |= set(p); goals = [x for x in goals if x not in have]
        return got
    def unlock(self, have, node):
        have = set(have); need = self.lock.get(node) or set(); best = None
        if not need or any(i not in self.n or self.n[i].get('ascendancyName') and i not in have or i in self.lock and not self.open(i, have) for i in need): return None
        todo = sorted(i for i in need if i not in have)
        for first in ([()] if len(todo) < len(need) else []) + list(itertools.permutations(todo, min(2, len(todo)))):   # which of them is the way in decides what can go afterwards; one that is taken already can be it
            base = self._join(have, first[:1]) if first else []
            if base is None: continue
            for order in ({first[:1] + first[1:], first[:1]} if first else {()}):
                a = self._join(have | set(base), order[1:]); H = have | set(base) | set(a or [])
                if a is None: continue
                w = self.path(H, node, extra={node}); b = w is not None and self._join(H | set(w), todo, extra={node})
                if w is None or b is None: continue
                keep = base + a + w + b
                on = self._join(have | set(base) | set(a), todo)
                if on is None: continue
                way = base + a + on; way += self.path(have | set(way), node, extra={node}) or []
                temp = [i for i in way if i not in keep]; r = (len(keep), len(temp), keep, temp)
                if best is None or r[:2] < best[:2]: best = r
        return best and {'keep': best[2], 'temp': best[3], 'needs': sorted(need)}
    def reach(self, alloc, start, blocked=()):
        alloc, seen = set(alloc), set(start); q = list(seen)
        for u in q:
            for v in self.adj[u]:
                if v in alloc and v not in seen and v not in blocked and self.open(v, alloc): seen.add(v); q.append(v)
        return seen
    def start(self, alloc):
        return {i for i, v in self.n.items() if 'classesStart' in v and (i in alloc or self.adj[i] & set(alloc))}
    def hidden(self, alloc):
        """Path of Building only opens a locked passive when the ones it needs are reached without it"""
        alloc = set(alloc); st = self.start(alloc); game = self.reach(alloc, st); shut = {i for i in alloc if i in self.lock}
        while True:
            pob = self.reach(alloc, st, blocked=shut); new = {i for i in shut if self.lock[i] <= pob | {j for j in alloc if self.n.get(j, {}).get('ascendancyName')}}
            if not new: return sorted(game - pob)
            shut -= new

# ----- lines Path of Building cannot read. (line, what the main skill has to do, the same effect in words it knows)
DATA = lambda: os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data')
LINES = [(re.compile(r'^Skills that have consumed a Frenzy Charge (Gain .+)$', re.I), re.compile(r'\b(consum\w*|expend\w*|spend\w*)\b[^.]*\bFrenzy Charges?', re.I))]
_desc = {}
def skill_text(name):
    if not _desc:
        _desc[''] = ''
        for f in glob.glob(os.path.join(DATA(), 'Skills', 'act_*.lua')):
            for m in re.finditer(r'\n\tname = "([^"]*)",(?:\n\t(?!name)[^\n]*){0,3}?\n\tdescription = "((?:[^"\\]|\\.)*)"', open(f, encoding='utf-8', errors='replace').read()): _desc.setdefault(m.group(1).lower(), m.group(2))
    return _desc.get(str(name or '').lower(), '')
_sup = {}
def support_text(name):
    """what a support gem says it does, without its opening "Supports ..." sentence (for a trade-off that says what is lost)"""
    if not _sup:
        _sup[''] = ''
        for f in glob.glob(os.path.join(DATA(), 'Skills', 'sup_*.lua')):
            for m in re.finditer(r'\n\tname = "([^"]*)",(?:\n\t(?!name)[^\n]*){0,3}?\n\tdescription = "((?:[^"\\]|\\.)*)"', open(f, encoding='utf-8', errors='replace').read()):
                t = re.sub(r'\s+', ' ', m.group(2).replace('\\n', ' ').replace('\\"', '"')).strip()
                t = re.sub(r'\s*Cannot Support [^.]*\.', '', t, flags=re.I) or t   # what it cannot support is not what you lose with it
                _sup.setdefault(m.group(1).lower(), re.sub(r'^Supports [^.]*\.\s*', '', t) or t)
    return _sup.get(str(name or '').lower(), '')
def readable(line, text):
    for rx, needs in LINES:
        m = rx.match(line.strip())
        if m and unread.reads(line): return None   # a newer Path of Building reads it by now: put in by hand as well it would count twice (11% too much boss damage on a test build)
        if m: return m.group(1) if needs.search(text or '') else ''
    return None
def lines_for(stats, text):
    """a passive's lines as Path of Building can count them for this skill: the ones it reads as they are"""
    out = []
    for s in stats or []:
        for l in str(s).split('\n'):
            r = readable(l, text); out += [l] if r is None else [r] if r else []
    return out
def mark(x, tree, marks):
    """(the build with the passives the player marked on the dashboard's tree, {"add": [ids], "drop": {id: weapon set, 0 for all}}).
    marks: {"have": {id: weapon set or 0}, "gone": [ids], "attr": {id: Str, Dex or Int, for a passive that gives the one you pick}}. The page works out the way to each, so every id is written out here."""
    S = list(re.finditer(r'<Spec\b[^>]*/>|<Spec\b.*?</Spec>', x, re.S))
    if len(S) > 1:   # a guide's code holds a tree per act: the marks are for the one in use
        a = re.search(r'activeSpec="(\d+)"', x); s = S[int(a[1]) - 1] if a and 0 < int(a[1]) <= len(S) else S[0]; y, did = mark(s[0], tree, marks); return x[:s.start()] + y + x[s.end():], did
    t = tree if isinstance(tree, Tree) else Tree(tree); m = re.search(r'(<Spec [^>]*? nodes=")([^"]*)(")', x); did = {'add': [], 'drop': {}}
    if not m or not marks: return x, did
    num = lambda s: [int(i) for i in str(s).split(',') if i.strip().isdigit()]; al = num(m.group(2)); W = {int(n): num(s) for n, s in re.findall(r'<WeaponSet(\d)[^>]*? nodes="([^"]*)"', x)}
    at = lambda i: next((n for n, L in W.items() if i in L), 0) if i in al else None
    have = {int(k): int(v or 0) for k, v in (marks.get('have') or {}).items() if str(k).isdigit() and int(k) in t.n}
    for i in [int(i) for i in marks.get('gone') or []] + list(have):
        was = at(i)
        if i in have and was == have[i] or i not in have and was is None: continue
        if was is not None: did['drop'][i] = was; al.remove(i); W = {n: [k for k in L if k != i] for n, L in W.items()}
        if i in have:
            did['add'].append(i); al.append(i)
            if have[i]: W.setdefault(have[i], []).append(i)
    if not did['add'] and not did['drop']: return x, did
    x = x[:m.start(2)] + ','.join(map(str, al)) + x[m.end(2):]
    for n, L in W.items():
        s = ','.join(map(str, L)); x, k = re.subn(r'(<WeaponSet%d[^>]*? nodes=")[^"]*(")' % n, lambda w: w[1] + s + w[2], x)
        if not k and L: x = re.sub(r'(<Spec [^>]*?)(/?)>', lambda w: w[1] + '><WeaponSet%d nodes="%s"/>' % (n, s) + ('</Spec>' if w[2] else ''), x, count=1)
    pick = {i: v for i, v in ((int(k), str(v)) for k, v in (marks.get('attr') or {}).items() if str(k).isdigit()) if i in did['add'] and v in ('Str', 'Dex', 'Int') and t.n[i].get('isAttribute')}
    if pick:   # without a choice such a passive gives nothing in Path of Building
        s = re.search(r'<Spec [^>]*? nodes="', x).start(); e = x.find('</Spec>', s); o = re.compile(r'<AttributeOverride\b[^>]*>').search(x, s, e if e > 0 else s); L = {k: [j for j in num((re.search(r'\b%sNodes="([^"]*)"' % k, o[0]) or ['', ''])[1] if o else '') if j not in pick] + sorted(i for i, v in pick.items() if v.lower() == k) for k in ('str', 'dex', 'int')}
        tag = '<AttributeOverride ' + ' '.join('%sNodes="%s"' % (k, ','.join(map(str, v))) for k, v in L.items())
        if o: x = x[:o.start()] + tag + ('/>' if o[0].endswith('/>') else '>') + x[o.end():]
        else:   # none yet: into the overrides of this tree, or a new list at its end
            v = re.search(r'<Overrides\s*(/?)>', x[s:e] if e > 0 else '')
            if v: x = x[:s + v.start()] + '<Overrides>' + tag + '/>' + ('</Overrides>' if v[1] else '') + x[s + v.end():]
            elif e > 0: x = x[:e] + '<Overrides>' + tag + '/></Overrides>' + x[e:]
            else: x = x[:s] + re.sub(r'(<Spec [^>]*?)/>', lambda w: w[1] + '><Overrides>' + tag + '/></Overrides></Spec>', x[s:], count=1)
    return re.sub(r'<Socket [^>]*nodeId="(\d+)"[^>]*/>', lambda w: '' if int(w[1]) in did['drop'] and int(w[1]) not in have else w[0], x), did   # a jewel goes with its socket
def main_skill(x, group):
    G = re.findall(r'<Skill [^>]*>.*?</Skill>', x, re.S)
    g = G[int(group) - 1] if str(group or '').isdigit() and 0 < int(group) <= len(G) else ''
    act = [html.unescape(n) for n, i in re.findall(r'<Gem [^>]*nameSpec="([^"]*)"[^>]*skillId="([^"]*)"', g) if 'Support' not in i]
    m = re.search(r'<Skill [^>]*mainActiveSkill="(\d+)"', g)   # a skill another gem casts (Spellslinger, Cast on Critical) is the one selected in the group
    if m and 1 < int(m[1]) <= len(act) and skill_text(act[int(m[1]) - 1]): return act[int(m[1]) - 1]
    for n in re.findall(r'<Gem [^>]*nameSpec="([^"]*)"', g):
        if skill_text(html.unescape(n)): return html.unescape(n)
    return ''
_keeps = []
def keeps():
    """True when the Path of Building installed lets a locked passive connect others, as the game does (since 30 Dec 2026). The ones before dropped what only such a passive held, and those were put back here:
    done for one that keeps them, they counted twice in every change and never in the build itself (1 Jan 2027: 7.9% more boss DPS on each row)"""
    if not _keeps:
        try: _keeps.append('isUnlockConstraintMet' in open(os.path.join(os.path.dirname(DATA()), 'Classes', 'PassiveSpec.lua'), encoding='utf-8', errors='replace').read())
        except OSError: _keeps.append(False)
    return _keeps[0]
def uncounted(t, al, text, readd=True, names=()):
    """the lines of these passives (and anointed names) that Path of Building does not count, in words it can read"""
    gone = set(t.hidden(al)) if readd and not keeps() else set(); out = []
    for i in sorted(set(al) | {k for k, v in t.n.items() if names and str(v.get('name')).lower() in names and v.get('isNotable') and not v.get('ascendancyName')}):
        for s in t.n.get(i, {}).get('stats') or []:
            for l in str(s).split('\n'):
                r = readable(l, text)
                if (i in gone or r) and (l if r is None else r): out.append(l if r is None else r)
    return out
def beyond(t, x, text, add=(), drop=()):
    """the lines a passive change adds that Path of Building does not count"""
    m = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x); al = {int(i) for i in (m.group(1) if m else '').split(',') if i}
    a = collections.Counter(uncounted(t, (al - set(drop or [])) | set(add or []), text)); a.subtract(uncounted(t, al, text)); return [l for l, c in a.items() for _ in range(c)]
def fill(x, tree, group, readd=True):
    """readd: also the stats of passives Path of Building drops (ahead.py puts the build's own back itself)"""
    t = tree if isinstance(tree, Tree) else Tree(tree); text = skill_text(main_skill(x, group))
    x = re.sub(r'<CustomModifierBlock [^>]*title="%s"[^>]*>.*?</CustomModifierBlock>' % TITLE, '', x, flags=re.S)
    m = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x)
    if not m: return x
    al = {int(i) for i in m.group(1).split(',') if i}; add = []
    if '"Passives Path of Building drops"' in x:   # the build's own are back already (ahead.py): only the ones a change adds
        b = re.search(r'title="Passives Path of Building drops"[^>]*>(.*?)</CustomModifierBlock>', x, re.S).group(1); had = collections.Counter(l.strip() for l in html.unescape(b).split('\n') if l.strip())
    else: had = collections.Counter()
    names = {html.unescape(n).strip().lower() for n in re.findall(r'\{enchant\}Allocates ([^\n<]+)', x)}
    for v in uncounted(t, al, text, readd, names):
        if had[v] > 0: had[v] -= 1
        else: add.append(v)
    if not add: return x
    c = re.search(r'activeConfigSet="([^"]*)"', x); s = x.find('<ConfigSet id="%s"' % c.group(1)) if c else -1; s = x.find('<ConfigSet') if s < 0 else s
    if s < 0: return x
    at = x.find('>', s) + 1
    blk = '<CustomModifierBlock enabled="true" title="%s">%s</CustomModifierBlock>' % (TITLE, html.escape('\n'.join(add), quote=False))
    if x[at - 2] == '/': return x[:at - 2] + '>' + blk + '</ConfigSet>' + x[at:]
    return x[:at] + blk + x[at:]

if __name__ == '__main__':   # treepath.py --build build.xml --tree tree.json [--group 7] [--max 12]: the locked passives in reach, and notables PoB cannot read
    import argparse
    ap = argparse.ArgumentParser(); ap.add_argument('--build', required=True); ap.add_argument('--tree', required=True); ap.add_argument('--group', default=''); ap.add_argument('--max', type=int, default=12)
    a = ap.parse_args(); x = open(a.build, encoding='utf-8', errors='replace').read(); t = Tree(a.tree); text = skill_text(main_skill(x, a.group))
    ids = lambda s: {int(i) for i in s.split(',') if i}; m = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x); al = ids(m.group(1)) if m else set(); core = al - set().union(set(), *map(ids, re.findall(r'<WeaponSet\d[^>]*? nodes="([^"]*)"', x)))
    nm = lambda L: [t.n[i].get('name') for i in L]; out = {'locked': [], 'unread': [], 'hidden': [] if keeps() else nm(t.hidden(al))}
    for i in sorted(t.lock):
        u = None if i in al or t.open(i, al) else t.unlock(core, i)
        if u and len(u['keep']) <= a.max: out['locked'].append({'id': i, 'name': t.n[i].get('name'), 'needs': nm(u['needs']), 'points': len(u['keep']), 'alloc': u['keep'], 'temp': u['temp'], 'temp_names': nm(u['temp']), 'stats': [l for j in u['needs'] + [i] for l in lines_for(t.n[j].get('stats'), text)]})
    for i, v in sorted(t.n.items()):
        r = [readable(l, text) for s in v.get('stats') or [] for l in str(s).split('\n')]
        if i in al or v.get('ascendancyName') or not any(r): continue
        p = t.path(core, i)
        if p and len(p) <= a.max: out['unread'].append({'id': i, 'name': v.get('name'), 'points': len(p), 'alloc': p, 'counts_as': [q for q in r if q]})
    print(json.dumps(out, ensure_ascii=False, indent=1))
