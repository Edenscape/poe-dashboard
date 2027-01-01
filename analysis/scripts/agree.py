"""agree.py: what top players say about a passive that Path of Building measured, so that a plan recommends one outright only where both agree.

The shares come from top_builds.json (or the run's top_counts.json): notables of the tree by id, read from 12 or more trees of one ascendancy and
main skill; keystones and ascendancy picks by name, counted over every such character. Only what a list has figures for is judged: a small
passive, or a build whose trees nobody has read, gets no opinion, which is not the same as a no.
A second list of notables, 'main', counts every such character (hundreds to thousands) but only their main tree: poe.ninja's heatmap leaves out
what sits in a weapon set. So the higher share of the two counts, 'main' can back a passive or speak for one that is given up, and it can never
say by itself that few take it: that needs whole trees ('notables').

  FEW    under this share of top players take it: they do not back it. The list of notables leaves out what is under it, so no more than
         "fewer than 35%" can be said of those
  MOST   this share or more take it: giving it up, or not having it, goes against them
Both are our own choice (like the weights in knobs.py).

  LEAST  keystones and ascendancy picks are listed down to this share, and MAIN is the same for the main trees (top_builds.py)

  judge(T, takes, gives) -> {'state': 'agree' | 'clash' | '', 'few', 'gives', 'has', 'thin': [(name, share or None, kind)]}. thin: under FEW, but too few
        trees were read to call that a no, or only main trees were counted
        T: {'notables', 'main', 'keystones', 'ascendancy', 'n', 'main_n', 'of', 'any'}; takes, gives: [(kind, id or name, name)], kind one of T's three lists
  doubt, alone: what else makes a suggestion unsure, and a notable nobody can give a second opinion on
  says, line, backed: the same in words. line() is both sides in one sentence, for a clash"""
FEW, MOST, LEAST, MAIN = 35, 50, 10, 5
def upto(p, n, z=1.28):
    """the highest share, in %, that could still lie behind p% of n players (an 80% range, Wilson's formula): with few trees read a passive half of them take can show as 25%"""
    p, q = p / 100, z * z / n; return 100 * (p + q / 2 + z * (p * (1 - p) / n + q / (4 * n)) ** .5) / (1 + q)
def thin(T, kind, p, key=None):
    """too few trees were read to say that top players do not back it. p None: under what the list holds, which is none at all when every share was kept (T['all'])"""
    if kind == 'notables' and not T.get('notables'): return bool(T.get('main'))   # main trees only: it may sit in their weapon sets
    if kind == 'notables': p = T['notables'].get(str(key)) if key is not None else p   # whole trees decide, not the main trees' share
    return kind == 'notables' and bool(T.get('n')) and upto(p if p is not None else 0 if T.get('all') else FEW - 1, T['n']) >= MOST
def share(T, kind, key):
    """the share in %, None when it is under what the list holds, or False when nobody has counted this kind for the build"""
    L = T.get(kind); M = T.get('main') if kind == 'notables' else None
    if not L and not M: return False
    a, b = (L or {}).get(str(key)), (M or {}).get(str(key)); return b if a is None else a if b is None else max(a, b)
def shares(T, kind='notables'):
    """every passive a list has a share for: {id: share in %}, the most taken first"""
    return dict(sorted(((k, share(T, kind, k)) for k in dict.fromkeys([*(T.get('notables') or {}), *(T.get('main') or {})])), key=lambda t: -t[1]))
def counted(T, kind, key):
    """how many players are behind that share: None for keystones and ascendancy picks, which who() tells by name"""
    if kind != 'notables': return None
    a, b = (T.get('notables') or {}).get(str(key)), (T.get('main') or {}).get(str(key)); return T.get('main_n') if b is not None and (a is None or b >= a) else T.get('n') if T.get('notables') else T.get('main_n')
def now(T, was, trees, league):
    """T without what is not of this league. was, trees: the league the shares and the trees were read in; league: the one being played.
    After a new league starts, last league's players are no second opinion: balance has moved, so they neither back a passive nor speak
    against it, and a notable then rests on Path of Building alone, which its row says. Returns T and the old league's name ('' when none).
    Without a league to compare with (no prices, or Standard between two leagues) nothing is called old."""
    if not league or league == 'Standard': return T, ''
    old = [k for k, l in (('notables', trees), ('main', was), ('keystones', was), ('ascendancy', was)) if T.get(k) and l and l != league]
    return dict(T, **{k: None for k in old}), (was if was and was != league else trees if old else '')
def judge(T, takes, gives):
    few, has, lost, few_read = [], [], [], []
    for kind, key, name in takes:
        p = share(T, kind, key)
        if p is False: continue
        if (p or 0) < FEW and kind == 'notables' and T.get('notables'): (few_read if thin(T, kind, p, key) else few).append((name, T['notables'].get(str(key)), kind, T.get('n'))); continue   # whole trees say it, so theirs is the share to tell
        (has if (p or 0) >= FEW else few_read if thin(T, kind, p, key) else few).append((name, p, kind, counted(T, kind, key)))
    for kind, key, name in gives:
        p = share(T, kind, key)
        if p and p >= MOST: lost.append((name, p, kind, counted(T, kind, key)))
    big = lambda L: sorted(L, key=lambda t: -(t[1] or 0))
    return {'state': 'clash' if few or lost else 'agree' if has else '', 'few': big(few), 'gives': big(lost), 'has': big(has), 'thin': big(few_read)}
def who(T, kind, n=None):
    if kind == 'notables': n = n or T.get('n') or T.get('main_n'); return 'the %s top players compared' % format(n, ',') if n else 'the top players compared'
    return 'top %s players%s' % (T.get('of') or 'ascendancy', ', whatever their main skill,' if T.get('any') else '')
def some(L, word='or'):
    L = list(dict.fromkeys(L)); L = L[:3]; return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' %s ' % word + L[-1]
def says(T, j):
    """what top players do instead: 'fewer than 35% of the 15 top players compared take Quick Response, and 73% of them take Heavy Ammunition, which this gives up'"""
    out, told = [], set()   # the same group of players is 'them' the second time
    def w(kind, c):
        k = (kind == 'notables', c); t = 'them' if k in told else who(T, kind, c); told.clear(); told.add(k); return t   # 'them' is whoever was named last
    for k, c in dict.fromkeys(t[2:] for t in j['few']):
        L = [t for t in j['few'] if t[2:] == (k, c)]; p = L[0][1]
        out.append('%s of %s take %s' % ('only %d%%' % p if p else 'fewer than %d%%' % (FEW if k == 'notables' else LEAST), w(k, c), some([t[0] for t in L])))
    for n, p, k, c in j['gives'][:2]: out.append('%d%% of %s take %s, which this gives up' % (p, w(k, c), n))
    return ', and '.join(out)
def line(T, j, pob, gains=True): return 'Path of Building measures %s, %s %s.' % (pob, 'but' if gains else 'and', says(T, j))
def backed(T, j):
    """top players' yes in words: '73% of the 15 top players compared take Heavy Ammunition'"""
    n, p, k, c = j['has'][0]; return '%d%% of %s take %s' % (p, who(T, k, c), n)
def why_thin(T, j):
    """why there is no verdict on a passive few seem to take"""
    if T.get('notables'): return "Only %d top players\u2019 trees were read, too few to say whether they back it." % T['n']
    n, p, k, c = j['thin'][0]; return '%s of %s have %s in their main tree. Weapon sets are not in that count, so it does not say whether they back it.' % ('Only %d%%' % p if p else 'Fewer than %d%%' % MAIN, who(T, k, c), n)
# ---- what else makes a suggestion unsure (29 Dec 2026): the number may not be what the player gets, whatever top players do. Such a row is shown
# under the others with the reason and is never a step. Not here: what is hard to come by (a drop, a corruption, random mods) or leaves you short of
# something. Those numbers hold once you have it, and the row says what it takes
DOUBT = {'unhit': lambda m: 'it only works while you have not been hit recently, and a boss will hit you',
         'near': lambda m: 'it only works on enemies near you, and your skill hits from afar',
         'distance': lambda m: 'the gain depends on how far you stand from the enemy',
         'conditional': lambda m: 'the gain counts a condition as met that may not hold in your fights',
         'top support': lambda m: 'most top players keep %s, and Path of Building cannot see what it does' % (m.get('old') or 'the support it replaces'),
         'kept unique': lambda m: 'it replaces a unique whose worth these numbers do not show',
         'squire': lambda m: 'you give up %s, which does something for your Squire, and Path of Building has no damage for him' % (m.get('his') or 'something'),
         'own damage': lambda m: 'it only raises your own damage, and this build looks made around your Squire',
         'blind': lambda m: 'you give up %s, and Path of Building cannot score what it does' % (m.get('old') or 'something'),
         'by text': lambda m: 'it was picked by its text, as Path of Building cannot measure it'}
def doubt(m):
    """why a change is unsure, from its flags: '' when nothing is"""
    L = [DOUBT[f](m) for f in dict.fromkeys(m.get('flags') or []) if f in DOUBT]; t = ', and '.join(L[:2]); return t[:1].upper() + t[1:] + '.' if t else ''
def alone(T, takes, state):
    """a notable that only Path of Building speaks for, because nobody has read the trees of top players of this build. No opinion is not a no: it stays where it is"""
    return not T.get('notables') and not T.get('main') and not state and any(k == 'notables' for k, _, _ in takes)
