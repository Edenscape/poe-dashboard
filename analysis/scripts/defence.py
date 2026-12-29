"""defence.py: how well a build survives, as more than Path of Building's EHP alone.

EHP is one blended number: a change can raise it and still leave the hit that kills you where it was, or take away the recovery a
long fight is won on. This module reads a measurement of stack_plan.py (bench_worker.answer) and gives:

  parts(r)     what counts: ehp, hit (the smallest of the biggest physical, fire, cold and lightning hit, with its type), chaos (the
               biggest chaos hit), stun (stun and ailment threshold together) and rec (life and energy shield a second that keep
               coming while you are hit: regeneration, and leech at half, since a boss is hit half of the time; below zero for a build
               that pays life each second)
  index(r)     one figure from them, for ranking only. Never shown to the player as a number of its own
  pct(r, on)   how much that figure moved against another measurement, in percent. This is what the plan weighs in place of EHP%
  moved(r, on) the parts that went another way than EHP did, in words, for a row's trade-off

The weights are our own choice (W, REC, LEECH, kept in knobs.py with the plan's other weights): change them there, and the known
answers in local/tools/test_units.py with them. index, ratio and pct take another make-up of the figure (w, rec) for sway.py,
which says how far the plan moves when they do. A part
that a measurement lacks (an older answer in memo.db, a build immune to chaos) is left out and the others share its weight, so a
measurement with nothing but EHP gives EHP's own percentage.
Not counted, and the row says so where it moves: energy shield recharge (it stops while you are hit) and recoup."""
import math
from knobs import W, REC, LEECH
HITS = ('physical', 'fire', 'cold', 'lightning')
ok = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v < 1e9

def parts(r):
    h = r.get('hits') or {}; el = {t: h[t] for t in HITS if ok(h.get(t))}; out = {}
    if ok(r.get('ehp')): out['ehp'] = float(r['ehp'])
    if el: t = min(el, key=el.get); out['hit'] = float(el[t]); out['hit_type'] = t
    elif ok(r.get('phys')) and not h: pass   # only the physical hit is known: not the weakest, so it steers nothing
    if ok(h.get('chaos')): out['chaos'] = float(h['chaos'])
    th = [v for v in (r.get('stun'), r.get('ail')) if ok(v)]
    if th: out['stun'] = math.exp(sum(math.log(v) for v in th) / len(th))
    pool = (r.get('life') or 0) + (r.get('es') or 0); g = r.get('regen') or []
    if pool > 0 and 'hits' in r:   # recovery is only read from a measurement that has the new figures
        out['rec'] = ((g[0] if g else 0) or 0) + (r.get('esregen') or 0) + LEECH * (r.get('leech') or 0); out['pool'] = float(pool)
    return out

def index(r, only=None, w=None, rec=None):
    """the figure the plan ranks by. only: the parts to count (those two measurements share); w, rec: another make-up than W and REC"""
    w = W if w is None else w; rec = REC if rec is None else rec
    p = parts(r); ks = [k for k in w if k in p and (only is None or k in only)]
    if not ks: return 0.0
    tw = sum(w[k] for k in ks); x = math.exp(sum(w[k] / tw * math.log(p[k]) for k in ks))
    return x * max(.2, 1 + rec * p['rec'] / p['pool']) if 'rec' in p and (only is None or 'rec' in only) else x

def shared(r, on):
    a, b = parts(r), parts(on); return {k for k in list(W) + ['rec'] if k in a and k in b}

def ratio(r, on, w=None, rec=None):
    """index(r) / index(on), over the parts both have; 1 when they share none"""
    s = shared(r, on); a, b = index(r, s, w, rec), index(on, s, w, rec)
    return a / b if a > 0 and b > 0 else 1.0

def pct(r, on, w=None, rec=None): return round((ratio(r, on, w, rec) - 1) * 100, 1)

def costs(dps, ehp, wd, we, more=0.0):
    """True when a step loses by what the player sees of it: boss DPS and plain EHP, to the one decimal the page shows, at the plan's weights,
    with what else the plan counts (movement speed, clear). The figure above can rise while EHP falls, a chaos hit say: that is a choice to
    offer, not a step (29 Dec 2026: a body armour with chaos resistance stood in every plan at 0% DPS and -2.3% EHP)"""
    return wd * round(dps or 0, 1) + we * round(ehp or 0, 1) + more < -1e-9

num = lambda v: '{:,.0f}'.format(v)
def moved(r, on, least=3.0):
    """sentences for what EHP does not show: the weakest hit, the chaos hit, the thresholds and recovery, when one of them moves
    by `least` percent or more and differently from EHP (the other way, or by twice as much, or while EHP stands still)"""
    a, b = parts(r), parts(on); out = []
    if 'ehp' not in a or 'ehp' not in b: return out
    e = (a['ehp'] / b['ehp'] - 1) * 100
    def differs(d): return abs(d) >= least and (d * e < 0 or abs(e) < 1 or abs(d) >= 2 * abs(e))
    if 'hit' in a and 'hit' in b:
        d = (a['hit'] / b['hit'] - 1) * 100
        if a['hit_type'] != b['hit_type'] and abs(d) >= least: out.append('Your weakest hit is then %s (%s); it was %s (%s).' % (a['hit_type'], num(a['hit']), b['hit_type'], num(b['hit'])))
        elif differs(d): out.append('The biggest %s hit you survive, your weakest, goes from %s to %s.' % (a['hit_type'], num(b['hit']), num(a['hit'])))
        elif abs(e) >= least and abs(d) < 1: out.append('Your weakest hit (%s, %s) stays where it is%s.' % (a['hit_type'], num(a['hit']), ', so the EHP gained is not where you die first' if e > 0 else ''))
    if 'chaos' in a and 'chaos' in b:
        d = (a['chaos'] / b['chaos'] - 1) * 100
        if differs(d): out.append('The biggest chaos hit you survive goes from %s to %s.' % (num(b['chaos']), num(a['chaos'])))
    if 'stun' in a and 'stun' in b:
        d = (a['stun'] / b['stun'] - 1) * 100
        if abs(d) >= max(least, 5) and (d * e < 0 or abs(e) < 1 or abs(d) >= 2 * abs(e)): out.append('Stuns and ailments land on you %s easily (thresholds %+.0f%%).' % ('less' if d > 0 else 'more', d))
    if 'rec' in a and 'rec' in b:
        d = a['rec'] - b['rec']; share = 100 * d / b['pool']
        if abs(share) >= .3 and min(a['rec'], b['rec']) < 0: out.append('The life you lose a second, after regeneration and leech, goes from %s to %s.' % (num(max(0, -b['rec'])), num(max(0, -a['rec']))))
        elif abs(share) >= .3: out.append('You get %s %s life and energy shield a second while being hit (regeneration and leech).' % (num(abs(d)), 'more' if d > 0 else 'less'))
    return out
