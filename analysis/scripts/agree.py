"""agree.py: what top players say about a passive that Path of Building measured, so that a plan recommends one outright only where both agree.

The shares come from top_builds.json (or the run's top_counts.json): notables of the tree by id, read from 12 or more trees of one ascendancy and
main skill; keystones and ascendancy picks by name, counted over every such character. Only what a list has figures for is judged: a small
passive, or a build whose trees nobody has read, gets no opinion, which is not the same as a no.

  FEW    under this share of top players take it: they do not back it. The list of notables leaves out what is under it, so no more than
         "fewer than 35%" can be said of those
  MOST   this share or more take it: giving it up, or not having it, goes against them
Both are our own choice (like the weights in knobs.py).

  LEAST  keystones and ascendancy picks are listed down to this share

  judge(T, takes, gives) -> {'state': 'agree' | 'clash' | '', 'few', 'gives', 'has', 'thin': [(name, share or None, kind)]}. thin: under FEW, but too few
        trees were read to call that a no
        T: {'notables', 'keystones', 'ascendancy', 'n', 'of', 'any'}; takes, gives: [(kind, id or name, name)], kind one of T's three lists
  doubt, alone: what else makes a suggestion unsure, and a notable nobody can give a second opinion on
  says, line, backed: the same in words. line() is both sides in one sentence, for a clash"""
FEW, MOST, LEAST = 35, 50, 10
def upto(p, n, z=1.28):
    """the highest share, in %, that could still lie behind p% of n players (an 80% range, Wilson's formula): with few trees read a passive half of them take can show as 25%"""
    p, q = p / 100, z * z / n; return 100 * (p + q / 2 + z * (p * (1 - p) / n + q / (4 * n)) ** .5) / (1 + q)
def thin(T, kind, p):
    """too few trees were read to say that top players do not back it. p None: under what the list holds, which is none at all when every share was kept (T['all'])"""
    return kind == 'notables' and bool(T.get('n')) and upto(p if p is not None else 0 if T.get('all') else FEW - 1, T['n']) >= MOST
def share(T, kind, key):
    """the share in %, None when it is under what the list holds, or False when nobody has counted this kind for the build"""
    L = T.get(kind)
    if not L: return False
    return L.get(str(key))
def now(T, was, trees, league):
    """T without what is not of this league. was, trees: the league the shares and the trees were read in; league: the one being played.
    After a new league starts, last league's players are no second opinion: balance has moved, so they neither back a passive nor speak
    against it, and a notable then rests on Path of Building alone, which its row says. Returns T and the old league's name ('' when none).
    Without a league to compare with (no prices, or Standard between two leagues) nothing is called old."""
    if not league or league == 'Standard': return T, ''
    old = [k for k, l in (('notables', trees), ('keystones', was), ('ascendancy', was)) if T.get(k) and l and l != league]
    return dict(T, **{k: None for k in old}), (was if was and was != league else trees if old else '')
def judge(T, takes, gives):
    few, has, lost, few_read = [], [], [], []
    for kind, key, name in takes:
        p = share(T, kind, key)
        if p is False: continue
        (has if (p or 0) >= FEW else few_read if thin(T, kind, p) else few).append((name, p, kind))
    for kind, key, name in gives:
        p = share(T, kind, key)
        if p and p >= MOST: lost.append((name, p, kind))
    big = lambda L: sorted(L, key=lambda t: -(t[1] or 0))
    return {'state': 'clash' if few or lost else 'agree' if has else '', 'few': big(few), 'gives': big(lost), 'has': big(has), 'thin': big(few_read)}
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
# ---- what else makes a suggestion unsure (29 Dec 2026): the number may not be what the player gets, whatever top players do. Such a row is shown
# under the others with the reason and is never a step. Not here: what is hard to come by (a drop, a corruption, random mods) or leaves you short of
# something. Those numbers hold once you have it, and the row says what it takes
DOUBT = {'distance': lambda m: 'the gain depends on how far you stand from the enemy',
         'conditional': lambda m: 'the gain counts a condition as met that may not hold in your fights',
         'top support': lambda m: 'most top players keep %s, and Path of Building cannot see what it does' % (m.get('old') or 'the support it replaces'),
         'kept unique': lambda m: 'it replaces a unique whose worth these numbers do not show',
         'blind': lambda m: 'you give up %s, and Path of Building cannot score what it does' % (m.get('old') or 'something'),
         'by text': lambda m: 'it was picked by its text, as Path of Building cannot measure it'}
def doubt(m):
    """why a change is unsure, from its flags: '' when nothing is"""
    L = [DOUBT[f](m) for f in dict.fromkeys(m.get('flags') or []) if f in DOUBT]; t = ', and '.join(L[:2]); return t[:1].upper() + t[1:] + '.' if t else ''
def alone(T, takes, state):
    """a notable that only Path of Building speaks for, because nobody has read the trees of top players of this build. No opinion is not a no: it stays where it is"""
    return not T.get('notables') and not state and any(k == 'notables' for k, _, _ in takes)
