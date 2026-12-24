#!/usr/bin/env python3
"""lineage.py --mods <dir> --prices <lineage prices json> --budget <div> [--poe2 <poe2> --pob <PoB folder>] [--out lineage.json]
Lineage support gems that fit the divine budget, from the per-group support rankings run_modules.py wrote (sup_g<N>.json,
--best-swap: each candidate replaces the group's weakest support, so it is a legal 5-link swap, not a 6th socket).
Prices come from the dashboard's `lineage_prices` dataset (poe.ninja, refreshed nightly): read its asset and save it as
the --prices file. A Lineage support can be socketed once per character, so each gem is offered for its best group only.
Prints one line per pick and writes --out (default <mods>/lineage.json) with, for each pick: the gem, group, skill, the
support it replaces, sheet DPS % and EHP change from the support ranking, price, % per divine, flags, a trade link (with
--poe2) and the gem's <Gem .../> XML (with --pob) for stack_plan.py's gem_xml. The gains are the support module's sheet
numbers: measure a main-skill pick in the plan (gem_swap with gem_xml) before quoting it as sustainable.
Works on Windows, macOS and Linux."""
import argparse, glob, html, json, os, re, subprocess, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fresh import exe

ap = argparse.ArgumentParser()
ap.add_argument('--mods', required=True); ap.add_argument('--prices', required=True); ap.add_argument('--budget', type=float, required=True)
ap.add_argument('--poe2'); ap.add_argument('--pob', help='PathOfBuilding-PoE2 folder, for gem XML'); ap.add_argument('--out')
ap.add_argument('--min-gain', type=float, default=1.0, help='smallest sheet DPS %% (or EHP %%) worth listing')
a = ap.parse_args()
if not a.pob:  # poe2brain's PoB runtime, where engine.py builds it (the same place on every OS)
    _c = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2')
    if os.path.exists(os.path.join(_c, 'src', 'Data', 'Gems.lua')): a.pob = _c

norm = lambda s: unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower().strip()
P = json.load(open(a.prices, encoding='utf-8'))
rows = P['rows'] if isinstance(P, dict) else P
price = {norm(r['name']): (float(r['div']), r.get('volume')) for r in rows if r.get('name') and r.get('div') is not None}

def J(p):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return None

base_ehp = None
L = J(os.path.join(a.mods, 'load.json'))
if L: base_ehp = (L.get('load') or L).get('total_ehp') if isinstance(L, dict) else None

best = {}
groups_seen = []
for fn in sorted(glob.glob(os.path.join(a.mods, 'sup_g*.json'))):
    D = J(fn)
    if not D or not D.get('candidates'): continue
    gi, skill = D.get('group_index'), D.get('active_skill_label')
    groups_seen.append('%s %s' % (gi, skill))
    cand = D['candidates']
    # PoB's attribute check counts every weapon set's gems at once; when no candidate passes it, the build already fails it
    attr_all_fail = all(c.get('attributes_met_after') is False for c in cand)
    for c in cand:
        if not c.get('is_lineage') or c.get('already_socketed'): continue
        dps = c.get('dps_pct') or 0.0
        ehp = c.get('ehp_delta') or 0.0
        ehp_pct = (100.0 * ehp / base_ehp) if base_ehp else None
        if dps < a.min_gain and (ehp_pct or 0) < a.min_gain: continue
        pr = price.get(norm(c['name']))
        if not pr: continue
        div, vol = pr
        if div > a.budget: continue
        flags = []
        if c.get('lineage_conflict_skill'): flags.append('already socketed with %s: moving it there costs that skill its gain' % c['lineage_conflict_skill'])
        if c.get('mana_sustainable_after') is False: flags.append('mana cost not sustainable after the swap')
        if c.get('spirit_overflow'): flags.append('pushes Spirit over the limit')
        if c.get('attributes_met_after') is False and not attr_all_fail: flags.append('attribute requirement not met after the swap')
        if vol is not None and vol < 5: flags.append('thin market on poe.ninja (low volume): the price may not hold')
        pick = {'gem': c['name'], 'group': gi, 'skill': skill, 'replaces': c.get('replaces_gem'), 'dps_pct': round(dps, 2),
                'ehp_delta': round(ehp, 1), 'ehp_pct': round(ehp_pct, 2) if ehp_pct is not None else None, 'div': div,
                'pct_per_div': round(max(dps, ehp_pct or 0) / div, 2) if div > 0 else None, 'flags': flags, 'gem_id': c.get('gem_id')}
        k = norm(c['name'])
        if k not in best or (dps, ehp) > (best[k]['dps_pct'], best[k]['ehp_delta']): best[k] = pick

picks = sorted(best.values(), key=lambda p: (-p['dps_pct'], -(p['ehp_pct'] or 0)))

# gem XML for stack_plan.py (gem_xml): taken from PoB's own gem list
if a.pob and picks:
    G = open(os.path.join(a.pob, 'src', 'Data', 'Gems.lua'), encoding='utf-8', errors='replace').read()
    for p in picks:
        m = re.search(r'\["([^"]+)"\]\s*=\s*\{\s*name = "%s",.*?variantId = "([^"]+)",\s*grantedEffectId = "([^"]+)"' % re.escape(p['gem']), G, re.S)
        if m:
            p['gem_xml'] = '<Gem corruptLevel="0" count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" gemId="%s" level="1" nameSpec="%s" quality="0" skillId="%s" variantId="%s"/>' % (
                m.group(1), html.escape(p['gem'], quote=True).replace('&#x27;', '&apos;'), m.group(3), m.group(2))

# what each gem does, from PoB's skill data: many Lineage supports need a resource or condition the build may not make
# (Zerphi's Infamy needs Glory, built only by spending Life on skills). PoB can score them as if it were always there.
COND = re.compile(r'(requirement|build \w+ when|consum|while you have|if you have|on full|on low|spend(ing)? (life|mana)|cost[s]? life|glory|valour|rage|charges?)', re.I)
if a.pob and picks:
    S = {}
    for f in glob.glob(os.path.join(a.pob, 'src', 'Data', 'Skills', '*.lua')):
        t = open(f, encoding='utf-8', errors='replace').read()
        for m in re.finditer(r'skills\["([^"]+)"\]\s*=\s*\{.*?description = "((?:[^"\\]|\\.)*)"', t, re.S):
            S.setdefault(m.group(1), m.group(2).replace('\\n', ' ').replace('\n', ' '))
    for p in picks:
        sid = re.search(r'skillId="([^"]+)"', p.get('gem_xml', ''))
        d = S.get(sid.group(1)) if sid else None
        if d:
            p['does'] = re.sub(r'\s+', ' ', d).strip()
            if COND.search(d): p['flags'].insert(0, 'conditional: check the build makes what it needs before counting the gain')

# trade links from poe2brain's trade module, capped at the poe.ninja price plus a little room. All in one process: starting
# poe2brain once per gem took 50 to 90 seconds on a player's PC.
MANY = """import contextlib, io, json, sys
from poe2brain.cli import main
R = []
for c in json.load(sys.stdin):
    o = io.StringIO(); sys.argv = ['poe2'] + c
    try:
        with contextlib.redirect_stdout(o): main()
    except SystemExit: pass
    except Exception as e: o = io.StringIO(json.dumps({'error': repr(e)[:200]}))
    R.append(o.getvalue())
print(json.dumps(R))"""
if a.poe2 and picks:
    P2 = exe(a.poe2); py = os.path.join(os.path.dirname(P2), 'python.exe' if os.name == 'nt' else 'python')
    cap = lambda p: max(round(p['div'] * 1.25 + 0.05, 2), 0.05)
    cmds = [['trade', 'link', '-c', 'gem', '--base', p['gem'], '--securable', '--max-price', str(cap(p)), '--currency', 'divine', '--json', '--full'] for p in picks]
    try: got = json.loads(subprocess.run([py, '-X', 'utf8', '-c', MANY], input=json.dumps(cmds), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180,
                                         env=dict(os.environ, POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')).stdout.strip().splitlines()[-1])
    except Exception: got = [''] * len(picks)
    for p, c, o in zip(picks, cmds, got):
        try:
            try: u = json.loads(o).get('trade_url')
            except ValueError: u = None
            if not u: u = json.loads(subprocess.run([P2] + c, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120).stdout).get('trade_url')
            if u: p['link'] = {'label': '%s, up to %s div' % (p['gem'], cap(p)), 'url': u}
        except Exception as e:
            p['link_error'] = str(e)[:200]

out = a.out or os.path.join(a.mods, 'lineage.json')
json.dump({'budget': a.budget, 'prices_at': P.get('fetchedAt') if isinstance(P, dict) else None, 'groups': groups_seen, 'picks': picks},
          open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('LINEAGE within %g div (%d groups ranked, prices %s): %d pick%s' % (a.budget, len(groups_seen), (P.get('fetchedAt') or '?')[:10] if isinstance(P, dict) else '?', len(picks), '' if len(picks) == 1 else 's'))
for p in picks[:8]:
    print('  %s in %s (replaces %s): sheet DPS %+.1f%%%s, %g div, %s%%/div%s' % (p['gem'], p['skill'], p['replaces'] or '-', p['dps_pct'],
          (', EHP %+.1f%%' % p['ehp_pct']) if p.get('ehp_pct') else '', p['div'], p['pct_per_div'], ('; ' + '; '.join(p['flags'])) if p['flags'] else ''))
    if p.get('does'): print('      does: ' + p['does'][:260])
print('written: ' + out)
