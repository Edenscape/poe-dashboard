#!/usr/bin/env python3
"""price_moves.py: which currencies and omens rose or fell in the last week (used by prices.py every night; docs/data.md, Rising and falling prices).
  local/data/price_days.json   the last DAYS nights of this league, in Divine Orbs: {league, days: [date], ex, chaos: what a divine bought, p: {name: [price or null, one a night]},
                               vol: {name: [divines traded in a day, the last 3 nights]}}. Only this script reads it.
  "moves" in cr_prices.json    the answer the page shows. It says what moved, never what will.
On its own it works the answer out again from the saved nights: python3 local/tools/price_moves.py"""
import json, math, os, statistics as st
from datetime import date, timedelta

LISTS = ['Currency', 'Ritual', 'Abyss', 'Essences', 'Delirium', 'Breach']   # poe.ninja's lists of what crafting uses: orbs, omens, bones, essences, Liquid Emotions, catalysts
DAYS = 28          # nights kept
LINE = 14          # nights in a row's small line
WEEK = 7           # a move is last night against a week before
SEEN = 6           # of those 8 nights, how many a price needs
SIZE = .20         # a move is at least this big
SWING = 2.5        # and this many times what the price does on an ordinary few nights
TRADED = 100       # divines changing hands in a day: under it one sale sets the price
PIECES = 20        # and this many pieces of it


def add(old, league, day, ex, chaos, fresh):
    """the saved nights with one more. fresh: {name: (divines, divines traded)}, only what was read tonight. A second run on one day takes the first one's place; a new league starts empty"""
    if not old or old.get('league') != league: old = {'league': league, 'days': [], 'ex': [], 'chaos': [], 'p': {}, 'vol': {}}
    keep = [i for i, d in enumerate(old['days']) if d < day][-(DAYS - 1):]; pick = lambda L: [L[i] for i in keep]
    p, vol = {}, {}
    for n in sorted(set(old['p']) | set(fresh)):
        v = fresh.get(n); row = pick(old['p'].get(n) or [None] * len(old['days'])) + [float('%.4g' % v[0]) if v and v[0] > 0 else None]
        if any(row): p[n] = row
        # the last three nights of trade, tonight's in place of an earlier run's today
        if n in p: vol[n] = ((old['vol'].get(n) or [])[:-1 if old['days'] and old['days'][-1] >= day else None] + [round(v[1]) if v else 0])[-3:]
    return {'league': league, 'days': pick(old['days']) + [day], 'ex': pick(old['ex']) + [ex], 'chaos': pick(old['chaos']) + [chaos], 'p': p, 'vol': vol}


def move(days, row):
    """how far one price went in the week up to the last night, as a logarithm, and whether that is more than it does anyway. None: too few nights to say"""
    ago = [(date.fromisoformat(days[-1]) - date.fromisoformat(d)).days for d in days]; w = [(a, math.log(v)) for a, v in zip(ago, row) if a <= WEEK and v]
    start = [v for a, v in w if a >= WEEK - 2]
    if len(w) < SEEN or w[-1][0] or len(start) < 2: return None
    base = st.median(start); p = [v for _, v in w]; mv = p[-1] - base
    step = [b - a for a, b in zip(p, p[1:])]; mid = st.median(step); swing = st.median(abs(s - mid) for s in step) * math.sqrt(3)
    big = abs(math.exp(mv) - 1) >= SIZE and abs(mv) >= SWING * swing
    held = all((v - base) * mv > 0 and abs(v - base) >= .4 * abs(mv) for v in p[-2:])   # last night alone is a spike
    return mv, big and held


def moves(D):
    """what the page shows: {at, n: nights so far, need, typ: what most things did, div: what a divine buys, up and down: [name, change, divines now, divines traded a day, [line]], with: moved, but only
    as everything did, still: no real move, thin: too little traded}. Changes are in divines, as a share (.5 is half as much again)"""
    days = D['days']; pct = lambda m: round(math.exp(m) - 1, 3); new = lambda d, n: (date.fromisoformat(days[-1]) - date.fromisoformat(d)).days < n
    out = {'at': days[-1], 'n': sum(new(d, DAYS) for d in days), 'need': WEEK + 1}; got, thin = {}, 0
    for n, row in D['p'].items():
        if n == 'Divine Orb' or not row[-1]: continue
        v = st.median(D['vol'].get(n) or [0])
        if v < TRADED or v / row[-1] < PIECES: thin += 1; continue
        m = move(days, row)
        if m: got[n] = m + (v,)
    if len(got) < 10: return out   # a league's first week, or nights missing
    typ = st.median(m for m, _, _ in got.values()); k = max(0, len(days) - LINE)
    div = lambda L: {'now': L[-1], 'by': pct(m[0]), 'moved': m[1]} if L[-1] and (m := move(days, L)) else None
    out.update(typ=pct(typ), div={'ex': div(D['ex']), 'chaos': div(D['chaos'])}, up=[], down=[], still=0, thin=thin); out['with'] = 0
    for n, (m, real, v) in got.items():
        if not real: out['still'] += 1
        elif m > 0 and m <= max(typ, 0) or m < 0 and m >= min(typ, 0): out['with'] += 1
        else: out['up' if m > 0 else 'down'].append([n, pct(m), D['p'][n][-1], round(v), D['p'][n][k:]])
    out['up'].sort(key=lambda r: -r[1]); out['down'].sort(key=lambda r: r[1])
    return out


def load(d):
    try: return json.load(open(os.path.join(d, 'price_days.json'), encoding='utf-8'))
    except (OSError, ValueError): return None


def save(d, D):
    with open(os.path.join(d, 'price_days.json'), 'w', encoding='utf-8') as f: json.dump(D, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); f = os.path.join(here, 'cr_prices.json'); cr = json.load(open(f, encoding='utf-8')); D = load(here)
    if not D or D['league'] != cr['league']: raise SystemExit('no saved nights of ' + cr['league'])
    cr['moves'] = moves(D); json.dump(cr, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); m = cr['moves']
    print('%d nights to %s' % (m['n'], m['at']), '; most things %+.0f%%, %d up, %d down, %d with the rest, %d still, %d hardly traded' % (100 * m['typ'], len(m['up']), len(m['down']), m['with'], m['still'], m['thin']) if 'typ' in m else 'are too few')
