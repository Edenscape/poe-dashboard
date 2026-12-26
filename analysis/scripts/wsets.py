#!/usr/bin/env python3
"""wsets.py: the weapon-set part of a passive tree. Imported by stack_plan.py, treecheck.py and autoplan.py.

How the game and Path of Building count (Modules/Build.lua, EstimatePlayerProgress):
 - a main-tree passive works in every weapon set; a <WeaponSetN> passive only while set N is out
 - points used = main tree + the set with the MOST passives. A set with fewer has the difference open: filling it costs nothing
 - one set holds at most 24 passives, plus what "N Passive Skill Points become Weapon Set Skill Points" adds (Manifold Master 6,
   Weapon Master 100)
 - keystones, jewel sockets and ascendancy passives cannot go in a set; a set's passives must connect to the class start
   through the main tree and that same set, never through another set
 - set 3 exists with "Gain an additional Weapon Set" (Manifold Master), or when the code has passives in it (shapeshifting)"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import treepath   # which passives are locked, and until when
ints = lambda s: [int(i) for i in s.split(',') if i.strip().isdigit()]

class Tree:
    def __init__(self, nodes, x):
        self.tp = treepath.Tree(nodes); self.N, self.adj = self.tp.n, self.tp.adj
        cls = (re.search(r'<Build [^>]*className="([^"]+)"', x) or ['', ''])[1]
        self.start = {k for k, v in self.N.items() if cls and cls in (v.get('classesStart') or [])}
        self.asc_name = (re.search(r'<Build [^>]*ascendClassName="([^"]+)"', x) or ['', ''])[1]
    def costs(self, i):
        """an ordinary passive point: not ascendancy, a free pick (weapon masteries, quest rewards) or a class start"""
        n = self.N.get(i) or {}; return not (n.get('ascendancyName') or n.get('isAscendancyStart') or n.get('isFreeAllocate') or n.get('classesStart') or n.get('isQuestReward'))
    def settable(self, i):
        n = self.N.get(i) or {}; lock = n.get('unlockConstraint')
        if n.get('isOnlyWeaponSet') and n.get('isFreeAllocate'): return True   # a weapon mastery: free, and only ever in a set
        return bool(n) and self.costs(i) and not (n.get('isKeystone') or n.get('isJewelSocket') or n.get('containJewelSocket') or n.get('isOnlyImage') or n.get('isMultipleChoiceOption')) and not lock
    def name(self, i): return (self.N.get(i) or {}).get('name') or str(i)

class State:
    """which passives are on the main tree and in each weapon set"""
    def __init__(self, x, tree):
        self.t = tree; spec = re.search(r'<Spec [^>]*? nodes="([^"]*)"', x); body = x[spec.start():x.find('</Spec>', spec.end())] if spec else ''
        self.ws = {n: set() for n in (1, 2, 3)}
        for n, ids in re.findall(r'<WeaponSet(\d)[^>]*? nodes="([^"]*)"', body): self.ws[int(n)] = set(ints(ids))
        every = set(ints(spec.group(1))) if spec else set(); self.core = every - set().union(*self.ws.values())
        stats = [s for i in every for s in (tree.N.get(i) or {}).get('stats') or []]
        self.cap = 24 + sum(int(m.group(1)) for s in stats for m in [re.search(r'(\d+) Passive Skill Points become Weapon Set Skill Points', s)] if m)
        self.count = 3 if self.ws[3] or any('additional Weapon Set' in s for s in stats) else 2
    def copy(self):
        o = object.__new__(State); o.t, o.cap, o.count = self.t, self.cap, self.count; o.core = set(self.core); o.ws = {n: set(v) for n, v in self.ws.items()}; return o
    def used(self, n): return sum(1 for i in self.ws[n] if self.t.costs(i))
    def big(self): return max(self.used(n) for n in self.ws)
    def pool(self): return sum(1 for i in self.core if self.t.costs(i)) + self.big()
    def room(self, n): return min(self.big(), self.cap) - self.used(n) if n <= self.count else 0
    def apply(self, c):
        """(new state, error) after one plan entry: {"alloc": [...], "dealloc": [...], "set": n}; no "set" means the main tree"""
        o = self.copy(); al = [int(i) for i in c.get('alloc') or []]; de = {int(i) for i in c.get('dealloc') or []}; s = c.get('set')
        o.core -= de
        for n in o.ws: o.ws[n] -= de
        if not s:
            o.core |= set(al)
            for n in o.ws: o.ws[n] -= set(al)
            return o, None
        s = int(s)
        if not 1 <= s <= self.count: return o, 'there is no weapon set %d on this character' % s
        for i in al:
            if i in o.core: return o, '%s is on the main tree already, so it works in every weapon set' % self.t.name(i)
            if any(i in o.ws[n] for n in o.ws if n != s): return o, '%s is in another weapon set: put it on the main tree instead ("set" left out)' % self.t.name(i)
            if not self.t.settable(i): return o, '%s cannot go in a weapon set (keystones, jewel sockets and ascendancy passives count for every set)' % self.t.name(i)
        o.ws[s] |= set(al)
        if o.used(s) > max(o.cap, self.used(s)): return o, 'weapon set %d would hold %d passives, and the most is %d' % (s, o.used(s), o.cap)
        return o, None
    def reach(self, n=None):
        return self.t.tp.reach(self.core | (self.ws[n] if n else set()), self.t.start)
    def orphans(self):
        """{0: main-tree passives cut off, 1..3: that set's passives cut off} from the class start"""
        ok = lambda i: self.t.costs(i)
        if not self.t.start: return {n: set() for n in range(4)}
        out = {0: {i for i in self.core if ok(i)} - self.reach()}
        for n in self.ws: out[n] = {i for i in self.ws[n] if ok(i)} - self.reach(n)
        return out
    def cuts(self, new):
        """passives connected now that are not connected in the state `new`"""
        a, b = self.orphans(), new.orphans(); return set().union(*(b[n] - a[n] for n in b))
    def near(self, s, far=4):
        """[(path, target)]: passives weapon set s can reach, shortest first. Paths run through free nodes only."""
        have = self.core | self.ws[s]; no = set().union(*(v for n, v in self.ws.items() if n != s)); seen = {i for i in self.reach(s) if i in have}; prev = {}; q = [(i, 0) for i in sorted(seen)]; out = []
        for cur, d in q:
            if d >= far: continue
            for b in sorted(self.t.adj.get(cur, ())):
                if b in seen or b in no or b in have or not self.t.settable(b) or not self.t.costs(b): continue
                seen.add(b); prev[b] = cur; q.append((b, d + 1)); path = [b]
                while path[-1] in prev and prev[path[-1]] not in have: path.append(prev[path[-1]])
                out.append((path[::-1], b))
        return out
    def ends(self, s, most=3):
        """chains at the ends of weapon set s that can go without cutting anything off"""
        have = self.core | self.ws[s]; out = []; deg = lambda i, gone: [n for n in self.t.adj.get(i, ()) if n in have and n not in gone]
        for i in sorted(self.ws[s]):
            if not self.t.settable(i) or not self.t.costs(i) or len(deg(i, ())) != 1: continue
            ch = [i]
            while len(ch) < most:
                nx = deg(ch[-1], ch)
                if len(nx) != 1 or nx[0] not in self.ws[s] or not self.t.settable(nx[0]) or len(deg(nx[0], ch)) != 1: break
                ch.append(nx[0])
            out.append(ch)
        return out

def group_sets(x):
    """{skill group number: the weapon sets it is used in}, as Path of Building numbers the groups"""
    m = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', x); s = (m and re.search(r'<SkillSet [^>]*id="%s"[^>]*>' % m.group(1), x)) or re.search(r'<SkillSet[^>]*>', x)
    if not s: return {}
    out = {}
    for i, g in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', x[s.end():x.index('</SkillSet>', s.end())], re.S), 1):
        out[i] = {'sets': [n for n in (1, 2, 3) if 'set%d="false"' % n not in g.group(1)], 'gem': (re.findall(r'nameSpec="([^"]*)"', g.group(2)) or [''])[0], 'sourced': 'source="' in g.group(1), 'on': 'enabled="false"' not in g.group(1).split('includeInFullDPS')[0]}
    return out
def active_set(x, group=None):
    """the weapon set Path of Building measures the skill group in (SkillsTab:GetSocketGroupWeaponSet)"""
    i = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = (i and re.search(r'<ItemSet [^>]*id="%s"[^>]*?weaponSet="(\d)"|<ItemSet [^>]*?weaponSet="(\d)"[^>]*id="%s"' % (i.group(1), i.group(1)), x)) or None
    act = int(next(g for g in s.groups() if g)) if s else 2 if 'useSecondWeaponSet="true"' in x else 1
    sets = (group_sets(x).get(int(group)) or {}).get('sets') if group else None
    return act if not sets or act in sets else sets[0]
def show_set(x, s):
    """the build with weapon set s out"""
    x = re.sub(r'(<Items [^>]*?)\s(?:weaponSet|useSecondWeaponSet)="[^"]*"', r'\1', x); x = re.sub(r'<Items ', '<Items weaponSet="%d" ' % s, x, count=1)
    return re.sub(r'(<ItemSet [^>]*?)weaponSet="\d"', r'\g<1>weaponSet="%d"' % s, x)
def put(x, s, add):
    """the build text with passives added to weapon set s"""
    add = [str(i) for i in add]; m = re.search(r'(<Spec [^>]*? nodes=")([^"]*)(")', x); ids = [i for i in m.group(2).split(',') if i]
    x = x[:m.start(2)] + ','.join(ids + [i for i in add if i not in ids]) + x[m.end(2):]
    w = re.search(r'(<WeaponSet%d[^>]*? nodes=")([^"]*)(")' % s, x)
    if w: return x[:w.start(2)] + ','.join([i for i in w.group(2).split(',') if i and i not in add] + add) + x[w.end(2):]
    e = re.search(r'<Spec [^>]*? nodes="[^"]*"[^>]*?(/?)>', x)
    if e.group(1): return x[:e.end() - 2] + '><WeaponSet%d nodes="%s"/></Spec>' % (s, ','.join(add)) + x[e.end():]
    return x[:e.end()] + '<WeaponSet%d nodes="%s"/>' % (s, ','.join(add)) + x[e.end():]
