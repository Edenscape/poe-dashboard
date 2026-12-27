"""worn_weight.py: how much one build of each ascendancy counts for when worn.py works out what top players wear.
The builds are read a few of each ascendancy, so without this an ascendancy 0.2% of players are on counted as much as one with 23%.
A build's weight is its ascendancy's share of players over its share of the builds read: the mean over the builds read stays 1.
No network and nothing read as it loads: local/tools/test_units.py holds the known answers."""


def rel(play, nb):
    """play: {ascendancy: players (a count or a percentage)}; nb: {ascendancy: builds read}. What one build of each counts for.
    Everything is 1 when there are no shares. An ascendancy read but with no share listed counts for nothing."""
    B = sum(nb.values()); P = sum(play.get(a, 0) for a, n in nb.items() if n) if play else 0
    if not B or not P: return {a: 1.0 for a in nb}
    return {a: (play.get(a, 0) / P) / (n / B) if n else 0.0 for a, n in nb.items()}


def kish(pairs):
    """pairs of (weight, how many items carry it): how many equal items that is worth as evidence"""
    s = sum(w * n for w, n in pairs); q = sum(w * w * n for w, n in pairs)
    return s * s / q if q else 0.0


def masked(c, held, r):
    """A mod counted c times over the ascendancies in `held` (their indexes), with no record of which build wore it: the saved counts
    of the first read only kept that. Estimate: the count spread evenly over the ascendancies that have it. r: weight by index."""
    held = [i for i in held if i < len(r)]
    return c * sum(r[i] for i in held) / len(held) if held else float(c)


def share(play, found, asc):
    """The players of each ascendancy: the exact counts the read found when it has all of them, else the page's rounded percentages"""
    if found and all(found.get(a, 0) > 0 for a in asc): return {a: found[a] for a in asc}
    return {a: play[a] for a in asc if a in play} if play else None
