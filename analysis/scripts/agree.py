"""agree.py: what top players say about a passive that Path of Building measured, so that a plan recommends one outright only where both agree.

The shares come from top_builds.json (or the run's top_counts.json): notables of the tree by id, read from 12 or more trees of one ascendancy and
main skill; keystones and ascendancy picks by name, counted over every such character. Only what a list has figures for is judged: a small
passive, or a build whose trees nobody has read, gets no opinion, which is not the same as a no.

  FEW    under this share of top players take it: they do not back it. The list of notables leaves out what is under it, so no more than
         "fewer than 35%" can be said of those
  MOST   this share or more take it: giving it up, or not having it, goes against them
Both are our own choice (like the weights in knobs.py).

  LEAST  keystones and ascendancy picks are listed down to this share

  judge(T, takes, gives) -> {'state': 'agree' | 'clash' | '', 'few', 'gives', 'has': [(name, share or None, kind)]}
        T: {'notables', 'keystones', 'ascendancy', 'n', 'of', 'any'}; takes, gives: [(kind, id or name, name)], kind one of T's three lists
  says, line, backed: the same in words. line() is both sides in one sentence, for a clash"""
FEW, MOST, LEAST = 35, 50, 10
def share(T, kind, key):
    """the share in %, None when it is under what the list holds, or False when nobody has counted this kind for the build"""
    L = T.get(kind)
    if not L: return False
    return L.get(str(key))
def judge(T, takes, gives):
    few, has, lost = [], [], []
    for kind, key, name in takes:
        p = share(T, kind, key)
        if p is False: continue
        (few if (p or 0) < FEW else has).append((name, p, kind))
    for kind, key, name in gives:
        p = share(T, kind, key)
        if p and p >= MOST: lost.append((name, p, kind))
    big = lambda L: sorted(L, key=lambda t: -(t[1] or 0))
    return {'state': 'clash' if few or lost else 'agree' if has else '', 'few': big(few), 'gives': big(lost), 'has': big(has)}
def who(T, kind):
    if kind == 'notables': return 'the %d top players compared' % T['n'] if T.get('n') else 'the top players compared'
    return 'top %s players%s' % (T.get('of') or 'ascendancy', ', whatever their main skill,' if T.get('any') else '')
def some(L, word='or'):
    L = list(dict.fromkeys(L)); L = L[:3]; return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' %s ' % word + L[-1]
def says(T, j):
    """what top players do instead: 'fewer than 35% of the 15 top players compared take Quick Response, and 73% of them take Heavy Ammunition, which this gives up'"""
    out, told = [], set()   # the same group of players is 'them' the second time
    def w(kind):
        k = kind == 'notables'; t = 'them' if k in told else who(T, kind); told.add(k); return t
    for k in dict.fromkeys(t[2] for t in j['few']):
        L = [t for t in j['few'] if t[2] == k]; p = L[0][1]
        out.append('%s of %s take %s' % ('only %d%%' % p if p else 'fewer than %d%%' % (FEW if k == 'notables' else LEAST), w(k), some([t[0] for t in L])))
    for n, p, k in j['gives'][:2]: out.append('%d%% of %s take %s, which this gives up' % (p, w(k), n))
    return ', and '.join(out)
def line(T, j, pob): return 'Path of Building measures %s, but %s.' % (pob, says(T, j))
def backed(T, j):
    """top players' yes in words: '73% of the 15 top players compared take Heavy Ammunition'"""
    n, p, k = j['has'][0]; return '%d%% of %s take %s' % (p, who(T, k), n)
