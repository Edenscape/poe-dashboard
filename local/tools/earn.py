#!/usr/bin/env python3
"""earn.py [--check] [--from <folder>] [--out local/data]
Currency per hour for the Strats tabs, read again instead of typed in. Writes `earn` into cr_prices.json, which the app and the
live dashboard already fetch every day, so the figures move without a release. The page keeps its typed-in figures (EARN in
dashboard/strats_maps.js) for when no `earn` has reached it.

What it reads:
  vtomes       the "Profit reports" table of each farm: a creator's run and its Divine Orbs an hour.
  farmofexile  the strategies list: a run priced again at today's prices, so these move every day.
  kami-labs    prose, so its reports stay typed in (local/data/earn_hand.json). Only watched: when the figures on the page are
               no longer the ones seen before, `changed` is set and the page says the typed-in reports may be out of date.
The rule, the same for every farm (known answers in local/tools/test_units.py):
  low   the lowest report, a per-map one counted at `pace` maps an hour
  high  the highest report
  mid   the middle (median) of the reports that have a time (by the hour, or a temple run); of all of them when none has
  A claim with no run behind it (no maps, hours or profit given) is listed and not counted. A vtomes run and a
  farmofexile run by the same creator within SAME of each other are one run: today's pricing of it is kept.
Per map, for a player who types in their own minutes a map (`map`, a farm's [low, high, middle, reports with a pace, reports counted]):
  a report's hourly figure divided by the maps an hour behind it: its maps over its hours, or its maps and its profit, or the pace
  read by hand off its own page (`paces` in earn_hand.json). A report with no pace is left out, never given one. A farm is in it only when
  its income follows the maps run (`by_map`) and more than half of its reports have a pace: the rest would be another farm's figure.
A source that cannot be read, or reads fewer rows than MIN, keeps its last good reports (local/data/earn.json) and is marked.

--check prints the figures and what moved, and writes nothing. --from reads v.html, f.html and k.html from a folder (tests)."""
import argparse, hashlib, html, json, math, os, re, statistics, sys, urllib.request
from datetime import datetime, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SAME = 0.15                     # two sources, one creator, figures this close: the same run
MIN = {'v': 3, 'f': 5}          # fewer reports than this from a page means its layout changed: not trusted
PACES = (1, 60)                 # maps an hour outside this is a misread too
SANE = (-50, 300)               # Divine Orbs an hour outside this is a misread, not a farm
# which farm of ours a section or strategy of theirs is. First match wins; () is known and not used; no match is printed as new
V_MAP = [(r'^Abyss', ('abyss',)), (r'^Breach \+ Genesis', ('breach', 'genesis')), (r'^Ritual$', ('ritual',)), (r'Citadel|Boss Rush', ('boss',)),
         (r'^Grand Expedition', ('grand',)), (r'^Expedition Currency', ('exped',)), (r'^Essence', ('essence',)),
         (r'^Cleansed', ('cleansed',)), (r'^Trial of Chaos', ('trial',)), (r'Tablet Farming|Castles|Trial of|Ritual Bosses|Temple|Arbiter|Kulemak|Crafting|Strongbox|Exchange|Waystone|Rogue|Simulacrum|Breach Bosses', ())]
F_MAP = [(r'Grand Expedition', ('grand',)), (r'^Ritual', ('ritual',)), (r'Abyss', ('abyss',)), (r'^Breach', ('breach', 'genesis')), (r'^Essence', ('essence',)),
         (r'^Trial of Chaos', ('trial',)), (r'Aberration|Kulemak|Bodach|Raven|Arbiter', ())]


def text(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
def num(s): return float(s.replace(',', '').replace('\u2212', '-'))
def fig(x): return ('%.1f' % x).rstrip('0').rstrip('.')
def who(s): return hashlib.sha1(s.strip().lower().encode()).hexdigest()[:8] if s and s.strip() else ''   # a creator, only to tell one run from another


def farm_of(table, name, new):
    for rx, ids in table:
        if re.search(rx, name): return ids
    new.append(name); return ()


def pace_v(maps, hours, spent, profit, an_hour):
    """the maps an hour of a vtomes run, or None. With no hours it is what the run made over what it made an hour; loot is before what was spent"""
    one = lambda s: re.match(r'^~?\s*([\d.,]+) div( loot)?', s or '')
    if not maps or maps < 2: return None
    if not hours:
        p, s = one(profit), one(spent)
        if not p or an_hour <= 0 or (p[2] and spent and not s): return None
        hours = (num(p[1]) - (num(s[1]) if p[2] and s else 0)) / an_hour
    return round(maps / hours, 2) if hours > 0 and PACES[0] <= maps / hours <= PACES[1] else None


def read_v(page):
    """vtomes: every row with a figure under Per hour, in the tables headed Creator | Run | Spent | Profit | Per hour"""
    out, new = [], []
    for m in re.finditer(r'<table.*?</table>', page, re.S):
        rows = [[text(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, re.S)] for r in re.findall(r'<tr.*?</tr>', m.group(0), re.S)]
        if not rows or 'Per hour' not in rows[0] or 'Creator' not in rows[0]: continue
        H = {h: i for i, h in enumerate(rows[0])}
        heads = re.findall(r'<h[23][^>]*>(.*?)</h[23]>', page[:m.start()], re.S)
        ids = farm_of(V_MAP, text(heads[-1]) if heads else '', new)
        for r in rows[1:]:
            if len(r) < len(H) or not ids: continue
            cell = lambda h: r[H[h]] if h in H and r[H[h]] not in ('', '\u2013', '-') else ''
            if re.search(r'checked \d\.\d', r[H['Creator']]): continue          # a run from before 1.0
            p = re.match(r'^(~)?\s*(-?[\d.,]+)(?:\s*[\u2013-]\s*([\d.,]+))?(\+)?\s*div', cell('Per hour'))
            if not p: continue
            lo = num(p[2]); hi = num(p[3]) if p[3] else lo
            run = cell('Run'); mp = re.search(r'([\d,]+) maps', run); hr = re.search(r'([\d.]+) h\b', run)
            t = ('About ' if p[1] else '') + (fig(lo) if lo == hi else fig(lo) + ' to ' + fig(hi)) + (' or more' if p[4] else '') + ' div an hour'
            if mp: t += ' over %s maps' % mp[1] + (' in %s hours' % hr[1] if hr else '')
            elif hr: t += ' over %s hours' % hr[1]
            if cell('Spent'): t += ', ' + cell('Spent').lstrip('~') + ' spent'
            claim = not (run or cell('Profit'))
            m = pace_v(mp and num(mp[1]), hr and float(hr[1]), cell('Spent'), cell('Profit'), (lo + hi) / 2)
            out.append({'farms': list(ids), 'who': who(re.sub(r'\s*checked.*$', '', r[H['Creator']])), 'lo': lo, 'hi': hi, 'per': 'hour', 'claim': claim, 't': t, **({'m': m} if m else {})})
    d = re.search(r'"dateModified":"(\d{4}-\d\d-\d\d)', page)
    return out, new, d[1] if d else ''


def read_f(page):
    """farmofexile: the strategies list, name | figure | divines | /h | (change) | kind | creator | Difficulty"""
    out, new = [], []
    body = page.split('self.__next_f')[0]; i = body.find('Browse Strategies'); j = body.find('Latest Strategies', i)
    s = re.sub(r'(\| ?)+', '| ', re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '|', body[i:j if j > i else None]))))
    for name, v, kind, by in re.findall(r'\| ([^|]+)\| ([-\u2212]?[\d.,]+)\| divines\| /h\| (?:\([^)]*\)\| )?([^|]+)\| (?:([^|]+)\| )?Difficulty', s):
        name = name.strip(); ids = farm_of(F_MAP, name, new); x = num(v)
        if ids: out.append({'farms': list(ids), 'who': who(by or ''), 'lo': x, 'hi': x, 'per': 'hour', 'claim': False, 't': '%s div an hour at today\u2019s prices: %s' % (fig(x), name)})
    return out, new, ''


def figures(page):
    """the div figures a page states, in order: all a prose page is watched by"""
    return hashlib.sha1('|'.join(re.findall(r'\d[\d,.]*(?:\s*(?:to|-|\u2013)\s*\d[\d,.]*)?\+?\s*(?:div|Divine)', text(page))).encode()).hexdigest()[:12]


def hourly(r, hand, cpd):
    """a report as [low, high] Divine Orbs an hour"""
    k = {'hour': 1, 'map': hand['pace'], 'temple': 1 / hand['temple']}[r['per']] / (cpd if r.get('unit') == 'chaos' else 1)
    return r['lo'] * k, r['hi'] * k


def a_map(r, hand, cpd):
    """a report as [low, high] Divine Orbs a map, or None when nothing says how many maps an hour it was"""
    if r['per'] == 'map': k = 1 / hand['pace']
    else:
        m = r.get('m') or next((p for rx, p in (hand.get('paces') or {}).get(r['k'], []) if re.search(rx, r['t'])), None)
        if r['per'] != 'hour' or not m: return None
        k = 1 / m
    return tuple(x * k for x in hourly(r, hand, cpd))


def farms(hand, src, cpd, per_map=None):
    """every farm's range from the reports that count, and the lines the page shows; what a farm makes a map goes into per_map"""
    out = {}
    for fid, F in hand['farms'].items():
        auto = [dict(r, k=k) for k in ('v', 'f') for r in (src.get(k) or {}).get('reports', []) if fid in r['farms']]
        for r in auto:                                                    # one run on two pages: keep today's pricing of it
            if r['k'] == 'v' and r['who'] and any(o['k'] == 'f' and o['who'] == r['who'] and abs(o['lo'] - r['hi']) <= SAME * max(o['lo'], r['hi']) for o in auto): r['dup'] = True
        typed = [dict(r, dup=bool(r.get('dup')) and bool((src.get(r['dup']) or {}).get('reports'))) for r in F['hand']]
        rows = [r for r in auto + typed if not r.get('dup')]
        use = [(r, hourly(r, hand, cpd)) for r in rows if not r.get('claim') and SANE[0] <= hourly(r, hand, cpd)[0] and hourly(r, hand, cpd)[1] <= SANE[1]]
        if not use: continue
        pm = [(r, x) for r, x in ((r, a_map(r, hand, cpd)) for r, _ in use) if x]
        if per_map is not None and fid in hand.get('by_map', []) and 2 * len(pm) > len(use):
            per_map[fid] = [round(x, 3) for x in (max(0, min(a for _, (a, _b) in pm)), max(0, max(b for _, (_a, b) in pm)),
                            max(0, statistics.median([(a + b) / 2 for a, b in ([x for r, x in pm if r['per'] != 'map'] or [x for _, x in pm])])))] + [len(pm), len(use)]
        by_hour = [h for r, h in use if r['per'] != 'map']
        mids = [(a + b) / 2 for a, b in (by_hour or [h for _, h in use])]
        lo = max(0, math.ceil(min(a for _, (a, b) in use) - 0.5)); hi = math.floor(max(b for _, (a, b) in use) + 0.5)
        out[fid] = {'lo': lo, 'hi': max(lo, hi), 'mid': min(max(lo, hi), max(lo, math.floor(statistics.median(mids) + 0.5))), 'n': len(use),
                    'r': [[r['t'] + (' (a claim with no run behind it, not counted)' if r.get('claim') else ''), r['k']] for r in sorted(rows, key=lambda r: -hourly(r, hand, cpd)[1])],
                    'note': F.get('note', '')}
    for f in out.values(): f['note'] = re.sub(r'\{(\w+)\}', lambda m: '%d to %d' % (out[m[1]]['lo'], out[m[1]]['hi']) if m[1] in out else 'no figure yet', f['note'])
    return out


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (poe2-dashboard earn; github.com/Edenscape/poe-dashboard)'})
    with urllib.request.urlopen(req, timeout=40) as r: return r.read().decode('utf-8', 'replace')


def build(hand, state, pages, today, cpd):
    """state is what the last run kept (earn.json); pages is {k: html or None}. Returns the new state and the page's `earn`."""
    src = {k: dict(v) for k, v in (state.get('src') or {}).items()}; said = []
    for k, reader in (('v', read_v), ('f', read_f)):
        s = src.setdefault(k, {}); page = pages.get(k)
        rep, new, at = reader(page) if page else ([], [], '')
        rep = [r for r in rep if SANE[0] <= r['lo'] and r['hi'] <= SANE[1]]
        if len(rep) >= MIN[k]: s.update(reports=rep, read=today, ok=True, at=at or today)
        else: s['ok'] = False; said.append('%s: %s, its last good reports (%s) stay' % (hand['src'][k]['name'], 'not read' if not page else 'only %d reports found' % len(rep), s.get('read') or 'none'))
        if new: said.append('%s has farms this tool does not know: %s' % (hand['src'][k]['name'], '; '.join(sorted(set(new)))))
    for k, S in hand['src'].items():
        if not S.get('watch'): continue
        s = src.setdefault(k, {}); page = pages.get(k)
        if s.get('hand') != hand['read']: s.update(hand=hand['read'], changed=False); s.pop('seen', None)   # typed in again: watch from here
        if page:
            f = figures(page); s['read'] = today
            if not s.get('seen'): s['seen'] = f
            elif s['seen'] != f and not s.get('changed'): s['changed'] = today; said.append('%s changed its figures: read it and update local/data/earn_hand.json' % S['name'])
    per_map = {}; F = farms(hand, src, cpd, per_map)
    for r in (src.get('f') or {}).get('reports', []):
        if set(r['farms']) & set(hand.get('by_map', [])) and not any(re.search(rx, r['t']) for rx, _ in (hand.get('paces') or {}).get('f', [])): said.append('%s has a run with no pace in earn_hand.json (its hourly figure over its profit per map): %s' % (hand['src']['f']['name'], r['t']))
    earn = {'at': today, 'hand': hand['read'], 'pace': hand['pace'], 'temple': hand['temple'], 'farms': F, 'map': per_map,
            'src': {k: {a: b for a, b in (('name', S['name']), ('url', S.get('url')), ('auto', S.get('auto')), ('read', (src.get(k) or {}).get('read')),
                                           ('ok', (src.get(k) or {}).get('ok')), ('changed', (src.get(k) or {}).get('changed'))) if b not in (None, False, '') or (a == 'ok' and b is False)} for k, S in hand['src'].items()}}
    return {'built': today, 'src': src}, earn, said


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--check', action='store_true'); ap.add_argument('--from', dest='src'); ap.add_argument('--out', default=os.path.join(ROOT, 'local', 'data'))
    a = ap.parse_args()
    hand = json.load(open(os.path.join(ROOT, 'local', 'data', 'earn_hand.json'), encoding='utf-8'))
    sp, pp = os.path.join(a.out, 'earn.json'), os.path.join(a.out, 'cr_prices.json')
    try: state = json.load(open(sp, encoding='utf-8'))
    except (OSError, ValueError): state = {}
    px = json.load(open(pp, encoding='utf-8')); pages = {}
    for k, S in hand['src'].items():
        if not (S.get('auto') or S.get('watch')): continue
        try: pages[k] = open(os.path.join(a.src, k + '.html'), encoding='utf-8').read() if a.src else get(S['url'])
        except Exception as e:  # noqa: BLE001 - a page that cannot be read keeps its last reports
            print('skip', S['name'], e, file=sys.stderr); pages[k] = None
    state, earn, said = build(hand, state, pages, datetime.now(timezone.utc).strftime('%Y-%m-%d'), px.get('chaos_per_divine') or 25)
    old = (px.get('earn') or {}).get('farms') or {}
    for fid, f in earn['farms'].items():
        o = old.get(fid); was = '' if not o or (o['lo'], o['hi'], o['mid']) == (f['lo'], f['hi'], f['mid']) else '   was %d to %d, most near %d' % (o['lo'], o['hi'], o['mid'])
        print('%-8s %3d to %3d, most near %3d  (%d reports)%s' % (fid, f['lo'], f['hi'], f['mid'], f['n'], was))
    for s in said: print('NOTE', s)
    if not earn['farms']: sys.exit('no figures at all: nothing written')
    if a.check: return
    px['earn'] = earn
    json.dump(state, open(sp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(sp, 'a').write('\n')
    json.dump(px, open(pp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__': main()
