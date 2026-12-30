#!/usr/bin/env python3
"""prices.py [--league "<league>"] [--out local/data]
Fetches today's poe.ninja prices for the standalone dashboard and writes four JSON files:
  cr_prices.json       crafting currency, omens, essences and the like, in Exalted Orbs ({league, fetchedAt, divine_ex, chaos_per_divine, prices})
  uniq_prices.json     unique items, in divine ([{name, base, category, div, listed}], the most-listed version of each name)
  lineage_prices.json  Lineage support gems, in divine ([{name, div}])
  price_days.json      the last four weeks of currency and omen prices, a night at a time (price_moves.py); what rose or fell goes into cr_prices.json as "moves"
The GitHub workflow .github/workflows/prices.yml runs this every night and commits the files, and the downloaded
dashboard reads them from GitHub when it opens, so prices stay current without a new download.
With no --league, the first indexed softcore economy league on poe.ninja is used.

A bad night never empties a file. With no league listed, or no Divine Orb rate, nothing is written. In the same league, when a list
could not be read or a file would come out under 70% of its size (KEEP, as refresh.py), the names it lacks keep their last price. In a
new league nothing is written until every list can be read. In each case it ends with an error, so the nightly job shows it."""
import argparse, json, os, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import price_moves

BASE = 'https://poe.ninja/poe2/api'
EXCHANGE = ['Currency', 'Fragments', 'Abyss', 'Essences', 'Ritual', 'Runes', 'SoulCores', 'Expedition', 'Delirium',
            'UncutGems', 'LineageSupportGems', 'Idols', 'Breach', 'Verisium', 'Forgemarks']
UNIQUES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels']


def get(path, **q):
    url = BASE + path + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, headers={'User-Agent': 'poe2-dashboard prices (github.com/Edenscape/poe-dashboard)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001 - retried, then raised
            if attempt == 2: raise
            time.sleep(2 + attempt * 3)


def league_name():
    st = get('/data/index-state')
    for lg in st.get('economyLeagues', []):
        if lg.get('indexed') and not lg.get('hardcore'):
            return lg['name']
    raise SystemExit('poe.ninja lists no league with prices: the last prices stay')


KEEP = .7


def whole(new, was, missed, same):
    """one file's rows, {name: row}: what to write, and how many of them are kept from last time"""
    if not same or not was or not (missed or len(new) < KEEP * len(was)): return new, 0
    return {**was, **new}, len(set(was) - set(new))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--league'); ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'data'))
    a = ap.parse_args()
    league = a.league or league_name()
    os.makedirs(a.out, exist_ok=True)
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    prices, lineage, divine_ex, chaos_per_div, fresh = {}, {}, None, None, {}
    missed = {'cr': [], 'uniq': [], 'lineage': []}   # the lists that could not be read, for each file
    for t in EXCHANGE:
        try: d = get('/economy/exchange/current/overview', league=league, type=t)
        except Exception as e:  # noqa: BLE001
            print('skip', t, e, file=sys.stderr); missed['lineage' if t == 'LineageSupportGems' else 'cr'].append(t); continue
        rates = (d.get('core') or {}).get('rates') or {}
        if rates.get('exalted') and divine_ex is None: divine_ex = float(rates['exalted'])
        if rates.get('chaos') and chaos_per_div is None: chaos_per_div = float(rates['chaos'])
        names = {i['id']: i['name'] for i in d.get('items', [])}
        for ln in d.get('lines', []):
            nm, v = names.get(ln.get('id')), ln.get('primaryValue')
            if not nm or v is None: continue
            if t == 'LineageSupportGems': lineage[nm] = {'name': nm, 'div': round(float(v), 4)}
            else: prices[nm] = float(v)  # divine for now, exalted below
            if t in price_moves.LISTS and nm != 'Divine Orb': fresh[nm] = (float(v), float(ln.get('volumePrimaryValue') or 0))
    if not divine_ex: raise SystemExit('poe.ninja gave no Divine Orb rate for ' + league)
    prices = {k: round(v * divine_ex, 4) for k, v in prices.items()}
    prices['Divine Orb'] = divine_ex; prices['Exalted Orb'] = 1.0
    if chaos_per_div: prices['Chaos Orb'] = round(divine_ex / chaos_per_div, 4)
    best = {}
    for t in UNIQUES:
        try: d = get('/economy/stash/current/item/overview', league=league, type=t)
        except Exception as e:  # noqa: BLE001
            print('skip', t, e, file=sys.stderr); missed['uniq'].append(t); continue
        for ln in d.get('lines', []):
            nm, v, n = ln.get('name'), ln.get('primaryValue'), ln.get('listingCount') or 0
            if not nm or v is None: continue
            if nm not in best or n > best[nm]['listed']:
                best[nm] = {'name': nm, 'base': ln.get('baseType') or '', 'category': ln.get('category') or t,
                            'div': round(float(v), 3), 'listed': n, 'icon': ln.get('icon') or ''}

    def last(name):
        try: return json.load(open(os.path.join(a.out, name + '.json'), encoding='utf-8'))
        except (OSError, ValueError): return {} if name == 'cr_prices' else []
    was = last('cr_prices'); same = was.get('league') == league; bad = [t for L in missed.values() for t in L]
    if bad and was and not same: raise SystemExit('%s is new and these lists could not be read: %s. The last prices stay until all of them can be' % (league, ', '.join(bad)))
    prices, k1 = whole(prices, was.get('prices') or {}, missed['cr'], same)
    best, k2 = whole(best, {r['name']: r for r in last('uniq_prices')}, missed['uniq'], same)
    lineage, k3 = whole(lineage, {r['name']: r for r in last('lineage_prices')}, missed['lineage'], same)
    cr = {'league': league, 'fetchedAt': now, 'source': 'poe.ninja exchange', 'divine_ex': divine_ex,
          'chaos_per_divine': chaos_per_div or (was.get('chaos_per_divine') if same else None), 'prices': dict(sorted(prices.items()))}
    for k in ('worn', 'earn', 'game'):   # top players' gear (worn.py --prices), currency per hour (earn.py) and whether the game moved on (refresh.py --night): kept until those read newer ones
        if k in was: cr[k] = was[k]
    nights = price_moves.add(price_moves.load(a.out), league, now[:10], divine_ex, chaos_per_div, fresh)   # only what was read tonight: a kept price is not a night's price
    cr['moves'] = price_moves.moves(nights); price_moves.save(a.out, nights)

    for name, obj in (('cr_prices', cr), ('uniq_prices', sorted(best.values(), key=lambda r: r['name'])), ('lineage_prices', sorted(lineage.values(), key=lambda r: r['name']))):
        with open(os.path.join(a.out, name + '.json'), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print(league, 'divine =', divine_ex, 'ex;', len(prices), 'currency prices,', len(best), 'uniques,', len(lineage), 'Lineage gems')
    if bad or k1 + k2 + k3: raise SystemExit('not everything was read%s: %d currency prices, %d uniques and %d Lineage gems keep their last price' % (' (%s)' % ', '.join(bad) if bad else '', k1, k2, k3))


if __name__ == '__main__':
    main()
