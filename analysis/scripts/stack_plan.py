"""stack_plan.py: measure an upgrade plan on the sustainable setup, each change on a fresh load, in one run.

usage: stack_plan.py --poe2 <poe2> --xml <build.xml> --plan <plan.json> --out <measured.json> [--tree <tree.json>]

plan.json:
{"skill_group": 7,
 "steps": [   # stacked in this order: zero-divine steps first, then gear by gain per divine
   {"key": "gem", "gem_swap": ["Heightened Charges", "Rapid Attacks II"]},          # in the main skill's group
   {"key": "calamity", "alloc": [28044, 28835, 56847], "points_from": "levels"},      # passive path; points from levelling
   {"key": "gloves", "slot": "Gloves", "replace": [["89% increased Energy Shield", "16% increased Attack Speed"]]}],
 "alone": [   # measured one at a time on the unchanged build (options, alternatives, skips)
   {"key": "acceleration", "alloc": [ ... ]},
   {"key": "respec", "alloc": [630], "dealloc": [63064]},
   {"key": "set1", "set": 1, "alloc": [2222]},                                         # passives for weapon set 1 only (2 or 3 the same)
   {"key": "belt_mana", "slot": "Belt", "replace": [["12 to 18 Physical Thorns damage", "15% of Damage is taken from Mana before Life"]]}]}

Writes, for "base", every step (cumulative) and every alone entry: sheet DPS, sustainable DPS and EHP, physical max hit,
life, attributes against requirements, resistances, and gain percentages against the row before (steps) or the base
(alone). "def_pct" is the gain in defence as the plan weighs it (defence.py): EHP, the weakest hit, the chaos hit, the stun
and ailment thresholds and recovery together; "hits", "stun", "ail", "leech" and "esregen" are what it is worked out from. A change that drops an attribute below its requirement or a capped resistance below 75 is flagged in "breaks".
Any dealloc is checked with treecheck.py when --tree is given; a cut tree is flagged and not measured.
Every passive point comes from somewhere: a change that takes more passives than it drops needs "points_from": "levels"
(the points from levelling to 100; stacked steps share them) or, only when the player said so, "points_free" in the plan
with "points_free_why". Otherwise the run stops before measuring. "points" in the output says what pays for each change.
With "rows" and "budget" (the divines) in plan.json, plans.py also puts the rows together as a damage, a balanced and a survival plan and
measures those stacked: "plans" in the output. A row that only works after another says "needs": ["its key"].
"item": "<Path of Building item text>" beside "slot" (in place of "replace") measures a whole other item there.
"set": n puts the alloc nodes in weapon set n. They cost nothing while that set holds fewer passives than the largest set, and
otherwise need a source like any other passive (see wsets.py for how the game counts). To measure a change to a set the main
skill does not use, give a build with that set out (wsets.show_set) and a "skill_group" used in it.
Gem swaps take the new gem's XML from another group in the build that already uses it; otherwise give
"gem_xml": "<Gem .../>" in the step.
Also (gaps.py): "skill": "<Skill>...</Skill>" adds a skill, "skill_off": "<name>" switches one off, "other_gem": {"group": n, "add": xml} or
{"group": n, "swap": [old name, xml]} changes a support on another skill, "jewel": {"node": id, "text": item text} puts a jewel in a tree
socket, "sub": [[old, new]] changes the build text itself, "lines": [...] counts lines as if the build had them, "all": [change, change ...] (in "alone") is
all of those together, measured once: a whole plan for the price of one step. Whoever asks for it has checked its points.
"""
import argparse, html, json, os, re, subprocess, sys, time
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import load_path, tmp
import wsets
from memo import Memo, build_id
import bench
from progress import Job
from treepath import Tree, TITLE, fill, lines_for, main_skill, skill_text
from shocked import share
import hands
import defence
ap = argparse.ArgumentParser()
for k in ('--poe2', '--xml', '--plan', '--out'): ap.add_argument(k, required=True)
ap.add_argument('--tree')
a = ap.parse_args()
here = os.path.dirname(os.path.abspath(__file__))
plan = json.load(open(a.plan)); G = str(plan.get('skill_group', ''))
X0 = open(a.xml).read()
if os.environ.get('RAGE_FULL'): X0 = re.sub(r'(<Input name="multiplierRage" number=")[\d.]+"', r'\g<1>99"', X0)   # you are at your maximum: Path of Building stops there, and a change to the maximum counts

def slot_item(x, slot):
    for tag in re.findall(r'<Slot [^>]*/>', x):
        n = re.search(r'name="([^"]*)"', tag); i = re.search(r'itemId="(\d+)"', tag)
        if n and i and html.unescape(n.group(1)) == slot: return i.group(1)
    raise SystemExit('no item in slot %s' % slot)
def replace_lines(x, slot, pairs):
    iid = slot_item(x, slot); m = re.search(r'(<Item id="%s"[^>]*>)(.*?)(</Item>)' % iid, x, re.S); body = m.group(2)
    for old, new in pairs:
        oe, ne = html.escape(old, quote=False), html.escape(new, quote=False)
        if oe not in body:   # an anoint goes on whatever amulet is worn by then: a new one need not have the line it was written under
            an = new.split('\n')[-1]
            if not an.startswith('Allocates ') or not (old.startswith('Allocates ') or new == old + '\n' + an): raise SystemExit('%s: line not found: %s' % (slot, old))
            at = body.find('<ModRange'); at = len(body.rstrip()) if at < 0 else len(body[:at].rstrip()); body = body[:at] + '\n' + html.escape(an, quote=False) + body[at:]; continue
        body = body.replace(oe, ne, 1)
    return x[:m.start(2)] + body + x[m.end(2):]
def whole_item(x, slot, text):
    '''another item in that slot (a unique, as Path of Building's own text): added to the build, worn in place of the old one'''
    off = hands.frees(x, slot, text)
    if off: x = hands.empty(x, off)   # it takes both hands
    new = str(max([int(i) for i in re.findall(r'<Item id="(\d+)"', x)] or [0]) + 1)
    try: old = slot_item(x, slot)
    except SystemExit: old = None
    if old in (None, '0') or not re.search(r'<Item id="%s"' % old, x):   # nothing is worn there yet
        sid = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); at = re.search(r'<ItemSet [^>]*id="%s"[^>]*?>' % (sid.group(1) if sid else '1'), x) or re.search(r'<ItemSet [^>]*>', x)
        if not at: raise SystemExit('no item set to put %s in' % slot)
        x = x[:at.start()] + '<Item id="%s">\n%s\n</Item>' % (new, html.escape(text, quote=False)) + x[at.start():]
        gone = [t for t in re.findall(r'<Slot [^>]*/>', x) if html.unescape((re.search(r'name="([^"]*)"', t) or [0, ''])[1]) == slot]
        for t in gone: x = x.replace(t, re.sub(r'itemId="\d*"', 'itemId="%s"' % new, t) if 'itemId=' in t else t.replace('<Slot ', '<Slot itemId="%s" ' % new, 1), 1)
        return x if gone else re.sub(r'(<ItemSet [^>]*id="%s"[^>]*?>)' % (sid.group(1) if sid else '1'), lambda m: m.group(1) + '<Slot name="%s" itemId="%s"/>' % (html.escape(slot), new), x, count=1)
    x = re.sub(r'(<Item id="%s"[^>]*>.*?</Item>)' % old, lambda m: m.group(1) + '\n<Item id="%s">\n%s\n</Item>' % (new, html.escape(text, quote=False)), x, count=1, flags=re.S)
    def wear(m): return m.group(0).replace('itemId="%s"' % old, 'itemId="%s"' % new) if html.unescape(re.search(r'name="([^"]*)"', m.group(0)).group(1)) == slot else m.group(0)
    return re.sub(r'<Slot [^>]*name="[^"]*"[^>]*>', wear, x)
def nodes(x, add=(), rem=()):
    m = re.search(r'(<Spec [^>]*? nodes=")([^"]*)(")', x); ids = [i for i in m.group(2).split(',') if i]
    ids = [i for i in ids if int(i) not in set(rem)] + [str(i) for i in add if str(i) not in ids]
    x = x[:m.start(2)] + ','.join(ids) + x[m.end(2):]
    # weapon sets: a node added to the main tree that a weapon set already has moves out of that set (and a dropped one
    # leaves every set), so PoB measures it on the main tree for every weapon set
    mv = set(int(i) for i in add) | set(int(i) for i in rem)
    def strip(w):
        keep = [i for i in w.group(2).split(',') if i and int(i) not in mv]
        return w.group(1) + ','.join(keep) + w.group(3)
    return re.sub(r'(<WeaponSet\d[^>]*? nodes=")([^"]*)(")', strip, x)
def gem_add(x, new, gem_xml):
    '''one more support in the main group, when it has a socket free'''
    groups = re.findall(r'<Skill [^>]*>.*?</Skill>', x, re.S); g = groups[int(G) - 1] if G else next(s for s in groups if 'mainActiveSkill' in s)
    return x.replace(g, g.replace('</Skill>', gem_xml + '</Skill>', 1), 1)
def gem_swap(x, old, new, gem_xml=None):
    groups = re.findall(r'<Skill [^>]*>.*?</Skill>', x, re.S)
    g = groups[int(G) - 1] if G else next(s for s in groups if 'mainActiveSkill' in s)
    og = re.search(r'<Gem [^>]*nameSpec="%s"[^>]*(?:(?<=/)>|>.*?</Gem>)' % re.escape(html.escape(old, quote=True).replace('&#x27;', '&apos;')), g, re.S)
    if not og: raise SystemExit('gem not in main group: %s' % old)
    if not gem_xml:
        ng = re.search(r'<Gem [^>]*nameSpec="%s"[^>]*(?:(?<=/)>|>.*?</Gem>)' % re.escape(html.escape(new, quote=True).replace('&#x27;', '&apos;')), x, re.S)
        if not ng: raise SystemExit('no XML for gem %s: give gem_xml' % new)
        gem_xml = ng.group(0)
    return x.replace(g, g.replace(og.group(0), gem_xml, 1), 1)
def skill_set(x):   # where the skill set in use starts and ends
    m = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', x); s = (m and re.search(r'<SkillSet [^>]*id="%s"[^>]*>' % m.group(1), x)) or re.search(r'<SkillSet[^>]*>', x)
    if not s: raise SystemExit('no skill set in the build')
    return s.end(), x.index('</SkillSet>', s.end())
def other_gem(x, c):
    '''a support on another skill: {"group": n, "add": xml} or {"group": n, "swap": [old name, xml]}'''
    s, e = skill_set(x); g = re.findall(r'<Skill [^>]*>.*?</Skill>', x[s:e], re.S)[int(c['group']) - 1]
    if c.get('add'): new = g.replace('</Skill>', c['add'] + '</Skill>', 1)
    else:
        og = re.search(r'<Gem [^>]*nameSpec="%s"[^>]*(?:(?<=/)>|>.*?</Gem>)' % re.escape(html.escape(c['swap'][0], quote=True).replace('&#x27;', '&apos;')), g, re.S)
        if not og: raise SystemExit('gem not in group %s: %s' % (c['group'], c['swap'][0]))
        new = g.replace(og.group(0), c['swap'][1], 1)
    return x[:s] + x[s:e].replace(g, new, 1) + x[e:]
def jewel(x, node, text):
    '''a jewel in a socket of the tree, in place of the one that is there'''
    new = str(max([int(i) for i in re.findall(r'<Item id="(\d+)"', x)] or [0]) + 1); at = re.search(r'<ItemSet [^>]*>', x)
    if not at: raise SystemExit('no item set to put a jewel beside')
    x = x[:at.start()] + '<Item id="%s">\n%s\n</Item>' % (new, html.escape(text, quote=False)) + x[at.start():]; tag = '<Socket itemId="%s" nodeId="%s"/>' % (new, node)
    sp = re.search(r'<Spec [^>]*? nodes="[^"]*"[^>]*?(/?)>', x)
    if sp.group(1): return x[:sp.end() - 2] + '><Sockets>' + tag + '</Sockets></Spec>' + x[sp.end():]
    e = x.index('</Spec>', sp.end()); body = re.sub(r'<Socket [^>]*nodeId="%s"[^>]*/>' % node, '', x[sp.end():e])
    body = body.replace('<Sockets/>', '<Sockets></Sockets>', 1); body = body.replace('<Sockets>', '<Sockets>' + tag, 1) if '<Sockets>' in body else body + '<Sockets>' + tag + '</Sockets>'
    return x[:sp.end()] + body + x[e:]
TRY = 'Lines being tried'
def try_lines(x, L):
    '''lines counted as if the build had them, to see what they are worth'''
    c = re.search(r'activeConfigSet="([^"]*)"', x); s = x.find('<ConfigSet id="%s"' % c.group(1)) if c else -1; s = x.find('<ConfigSet') if s < 0 else s
    if s < 0: raise SystemExit('no config to put lines in')
    at = x.find('>', s) + 1; blk = '<CustomModifierBlock enabled="true" title="%s">%s</CustomModifierBlock>' % (TRY, html.escape('\n'.join(L), quote=False))
    return x[:at - 2] + '>' + blk + '</ConfigSet>' + x[at:] if x[at - 2] == '/' else x[:at] + blk + x[at:]
LASTING = json.loads(os.environ.get('POE2_LASTING') or '{}')   # autoplan.py: {"ids": passives that stop Exposure running out, "vars": the Exposure options that then hold}
def lasts(x):
    '''the Exposure options that hold in this build because it has that passive'''
    m = LASTING and re.search(r'<Spec [^>]*? nodes="([^"]*)"', x); return LASTING['vars'] if m and set(m.group(1).split(',')) & {str(i) for i in LASTING['ids']} else []
def switch_on(x, vs):
    '''config options on, in the config set in use'''
    x = re.sub(r'<Input name="(%s)"[^>]*/>' % '|'.join(vs), '', x)
    c = re.search(r'activeConfigSet="([^"]*)"', x); s = x.find('<ConfigSet id="%s"' % c.group(1)) if c else -1; s = x.find('<ConfigSet') if s < 0 else s
    if s < 0: return x
    at = x.find('>', s) + 1; new = ''.join('<Input name="%s" boolean="true"/>' % v for v in vs)
    return x[:at - 2] + '>' + new + '</ConfigSet>' + x[at:] if x[at - 2] == '/' else x[:at] + new + x[at:]
TP = Tree(a.tree) if a.tree else None; TEXT = skill_text(main_skill(X0, G))
def apply(x, c):
    if c.get('gem_add'): x = gem_add(x, c['gem_add'], c['gem_xml'])
    if c.get('gem_swap'): x = gem_swap(x, *c['gem_swap'], c.get('gem_xml'))
    if c.get('other_gem'): x = other_gem(x, c['other_gem'])
    if c.get('skill_off'):   # a Spirit buff taken out, to make room for another
        s, e = skill_set(x); g = next((g for g in re.findall(r'<Skill [^>]*>.*?</Skill>', x[s:e], re.S) if html.unescape((re.search(r'nameSpec="([^"]*)"', g) or ['', ''])[1]) == c['skill_off']), None)
        if not g: raise SystemExit('no skill %s to take out' % c['skill_off'])
        new = re.sub(r'<Skill ([^>]*)>', lambda m: '<Skill ' + re.sub(r'\benabled="[^"]*"', '', m.group(1)) + ' enabled="false">', g, count=1); x = x[:s] + x[s:e].replace(g, new, 1) + x[e:]
    if c.get('skill'): _, e = skill_set(x); x = x[:e] + c['skill'] + x[e:]
    for old, new in c.get('sub') or []:
        if old not in x: raise SystemExit('%s: text to change not found' % c.get('key'))
        x = x.replace(old, new, 1)
    if c.get('alloc') or c.get('dealloc'):
        x = wsets.put(nodes(x, (), c.get('dealloc', [])), int(c['set']), c['alloc']) if c.get('set') and c.get('alloc') else nodes(x, c.get('alloc', []), c.get('dealloc', []))
    if c.get('alloc') and lasts(x): x = switch_on(x, lasts(x))
    if c.get('wset'): x = re.sub(r'(<(?:Items|ItemSet) [^>]*\bweaponSet=")\d+"', r'\g<1>%d"' % int(c['wset']), x)   # with another weapon set in hand
    if c.get('jewel'): x = jewel(x, c['jewel']['node'], c['jewel']['text'])
    if c.get('lines'): x = try_lines(x, c['lines'])
    x = fill(x, TP, G) if TP else x   # with what PoB drops or cannot read put back
    if c.get('item'): x = whole_item(x, c['slot'], c['item'])
    elif c.get('slot') and c.get('replace'): x = replace_lines(x, c['slot'], c['replace'])
    return x
def cut(c):
    '''True when the change leaves a passive cut off from the class start: on the main tree or in any weapon set'''
    if not (STATE and (c.get('dealloc') or c.get('set'))): return False
    return bool(STATE.cuts(STATE.apply(c)[0]))
MEMO = Memo(a.poe2)
ROWS = 1 + len(plan.get('steps', [])) + len(plan.get('alone', [])); JOB = Job('stack', ROWS); SEEN = [0]
KEEP = [k for k in os.environ.get('POE2BRAIN_AUDIT_KEEP', '').split(',') if k]
BOOST = 'conditionEnemyShocked' not in KEEP   # shock already counted in full: nothing to add
def zaps(c):   # could change how often a boss is shocked: worth asking Path of Building for the shock chance
    t = json.dumps([[n for _, n in c.get('replace') or []], c.get('item'), c.get('gem_xml'), c.get('lines'), c.get('jewel'), c.get('skill'), c.get('other_gem')]) + ' '.join(l for n in c.get('alloc') or [] if TP for l in lines_for(TP.n.get(int(n), {}).get('stats'), TEXT))
    return bool(re.search(r'lightning damage|shock|elemental damage', t, re.I)) and BOOST
def shocked(s):
    """(share of a boss fight it is shocked, what that does to all damage). Hitting only half of the time is assumed, so a build that
    just about shocks now and then gets little for it and one that keeps it up gets nearly all of it."""
    if not s or not s[0]: return 0.0, 1.0
    up, eff = share(s[0], s[1], s[3]), s[2] or 1; return up, 1 + .2 * eff * up
def measure_all(xs, ask=(), may_fail=False, only_lines=None):   # a build measured before (the plan changed, this part of it did not) is not measured again; the rest go to bench.py's open engines
    K = [MEMO.key('stack_plan2', build_id(x, G), os.environ.get('POE2BRAIN_AUDIT_KEEP', '') + ('|shock' if i in ask else '') + ('|lasting' if lasts(x) else '')) for i, x in enumerate(xs)]; res = {}
    for i, k in enumerate(K):
        v = MEMO.get(k)
        if v: res[i] = json.loads(v)
    todo = [i for i in range(len(xs)) if i not in res]; SEEN[0] = len(res); JOB.show(SEEN[0]); at = [time.time()]
    def keep(i, r):
        res[i] = r; MEMO.put([(K[i], json.dumps(r))]); SEEN[0] += 1; now = time.time(); JOB.step(1, now - at[0]); at[0] = now; JOB.show(SEEN[0])
    L0 = {i: t for i, t in (only_lines or {}).items() if i not in ask}   # just lines added: asked of a build that is open already
    R = bench.measure(a.poe2, [{'x': L0[i][0] if i in L0 else xs[i], 'lines': L0[i][1] if i in L0 else None, 'kind': 'audit', 'keep': KEEP + [v for v in lasts(xs[i]) if v not in KEEP] + (['customMods'] if (TITLE in xs[i] or TRY in xs[i]) and 'customMods' not in KEEP else []), 'shock': i in ask} for i in todo], G) if todo else []
    for i, r in zip(todo, R):
        if r: keep(i, {k: v for k, v in r.items() if not k.endswith('_exact')})
        elif not may_fail or not i: keep(i, measure_now(xs[i]))
        else:   # one change Path of Building cannot work out is that change's trouble, not the whole round's (all 91 were lost to one of them on a minion build, 26 Dec 2026)
            try: keep(i, measure_now(xs[i]))
            except (subprocess.SubprocessError, OSError, ValueError, KeyError, IndexError) as e: print('could not measure', i, type(e).__name__, flush=True); res[i] = None
    return [res[i] for i in range(len(xs))]
def measure_now(x):
    sl = 'sp' + str(time.time_ns())[-9:]; path = tmp('%s.xml' % sl)
    open(path, 'w').write(x)
    subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'fresh.py'), a.poe2, path, sl] + ([G] if G else []), check=True)
    L = json.load(open(load_path(sl), encoding='utf-8'))
    keep = ','.join(filter(None, [os.environ.get('POE2BRAIN_AUDIT_KEEP', '')] + lasts(x)))  # flags the boss setup keeps on (audit_keep.py), e.g. useFrenzyCharges,customMods
    cmd = ([os.path.join(os.path.dirname(a.poe2), 'python'), os.path.join(here, 'audit_keep.py'), '--slot', sl, '--keep', keep] + (['--group', G] if G else [])
           if keep else [a.poe2, 'pob', 'audit', '--slot', sl, '--json', '--full'])
    d = json.loads(subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300).stdout.strip().splitlines()[-1])
    s = d['sustainable_pinnacle_stats']
    return {'hits': {t: s.get(k + '_max_hit') for t, k in (('physical', 'phys'), ('fire', 'fire'), ('cold', 'cold'), ('lightning', 'lightning'), ('chaos', 'chaos'))},   # no thresholds or leech this way: defence.py leaves those parts out
            'sheet': round(d['raw_stats']['effective_dps']), 'sus': round(s['effective_dps']), 'ehp': round(s['total_ehp']), 'phys': s.get('phys_max_hit'),
            'life': L['life'], 'es': L['energy_shield'], 'attrs': {k: [L[k + '_total'], L['req_' + k]] for k in ('str', 'dex', 'int')},
            'res': {k: L[k + '_resist'] for k in ('fire', 'cold', 'lightning', 'chaos')}, 'spirit': [L['spirit_reserved'], L['spirit_total']],
            'mana': [round(L.get('mana_regen') or 0, 1), round(L.get('mana_per_second_cost') or 0, 1), L.get('mana_sustainable') is not False], 'move': round(((L.get('movement_speed_mod') or 1) - 1) * 100, 1), 'regen': [round(L.get('life_regen') or 0), round(L.get('es_recharge') or 0)]}
def reach(p):
    """a rough size of what one use hits: the area, a gentle count for more projectiles (they overlap), and each enemy it goes on to"""
    return max(p['area'], .01) * max(p['proj'], 1) ** .5 * (1 + min(p['chain'], 10) + min(p['pierce'], 5) + min(p['fork'], 3)) ** .5
def clear(r, on):
    """how much more or less of a pack that is than before, in percent. An estimate, not a measurement of clear speed"""
    a, b = r.get('pack'), on.get('pack')
    return round(max(-60, min(60, (reach(a) / reach(b) - 1) * 100)), 1) if a and b and bool(a['area']) == bool(b['area']) else 0
def breaks(r, base):
    # short already (often one weapon set's gem, as the need is the highest of all sets) still breaks when the change itself needs more than there is
    b = [k for k, (have, need) in r['attrs'].items() if have < need and (base['attrs'][k][0] >= base['attrs'][k][1] or need > base['attrs'][k][1])]
    b += [k + ' res' for k in ('fire', 'cold', 'lightning') if r['res'][k] < 75 <= base['res'][k]]
    if r['spirit'][0] - r['spirit'][1] > max(0, base['spirit'][0] - base['spirit'][1]): b.append('spirit')
    if r.get('mana') and base.get('mana') and base['mana'][2] and not r['mana'][2]: b.append('mana')   # it held before and no longer does
    return b
# ----- Every passive point comes from somewhere (owner, 21 Dec 2026: ALWAYS). A change that takes passives must say what
# pays for them: nodes given up ("dealloc", a respec) or the points still to come from levelling ("points_from": "levels",
# up to level 100). The player can add others only by saying so ("points_free": n with "points_free_why"). Ascendancy
# points are their own pool. A plan that breaks this stops here, before anything is measured.
lv = re.search(r'<Build [^>]*?level="(\d+)"', X0); LEVEL = int(lv.group(1)) if lv else None
import knobs; LEVEL_PTS = knobs.points_ahead(LEVEL) if LEVEL else 0   # in the campaign only the next levels count
spec_nodes = set(int(i) for i in (re.search(r'<Spec [^>]*? nodes="([^"]*)"', X0) or re.search(r'()', '')).group(1).split(',') if i)
ASC = set(); STATE = None
if a.tree:
    try:
        T = json.load(open(a.tree, encoding='utf-8'))
        ASC = {int(k) for k, n in T.get('nodes', {}).items() if str(k).isdigit() and (n.get('ascendancyName') or n.get('isAscendancyStart') or n.get('isFreeAllocate'))}
        NAMES = {int(k): n.get('name', '') for k, n in T.get('nodes', {}).items() if str(k).isdigit()}
        STATE = wsets.State(X0, wsets.Tree(T['nodes'], X0))
    except Exception: NAMES = {}
else: NAMES = {}
WSET = {}
for _n, _ids in re.findall(r'<WeaponSet(\d)[^>]*? nodes="([^"]*)"', X0):
    for _i in _ids.split(','):
        if _i and int(_i) not in WSET: WSET[int(_i)] = 'set' + _n
FREE = int(plan.get('points_free') or 0)
if FREE and not plan.get('points_free_why'): sys.exit('plan.json: points_free needs points_free_why (what the player said); never assume unspent points')
def pay(c, used):
    '''(error or None, record) for one change; used = level/free points already taken by earlier stacked steps.'''
    # a node a weapon set has (in <WeaponSetN>) that the change needs on the main tree is a move: it costs a main-tree
    # point and gives that weapon set its point back, so it counts like a new node here
    mv = {int(n): WSET[int(n)] for n in c.get('alloc', []) if int(n) in WSET}
    al = [n for n in c.get('alloc', []) if int(n) not in spec_nodes or int(n) in mv]; de = [n for n in c.get('dealloc', []) if int(n) in spec_nodes]
    if not al and not de: return None, None
    # points as the game counts them: the main tree plus the weapon set with the most passives (wsets.py)
    over = 0
    if STATE:
        was = used.get('state') or STATE; now, bad = was.apply(c); used['state'] = now; over = now.pool() - was.pool()
        if bad: return '%s: %s' % (c['key'], bad), None
    elif c.get('set'): return '%s changes a weapon set: give --tree so its points can be checked' % c['key'], None
    rec = {'alloc': al, 'dealloc': de, 'drop_names': [NAMES.get(int(n), str(n)) for n in de]}
    if mv: rec['move'] = {str(n): k for n, k in mv.items()}; rec['move_names'] = [NAMES.get(n, str(n)) for n in mv]
    for pool in ('main', 'asc'):
        inp = (lambda n: int(n) in ASC) if pool == 'asc' else (lambda n: int(n) not in ASC)
        need = len([n for n in al if inp(n)]) - len([n for n in de if inp(n)])
        if pool == 'main' and c.get('set'):
            rec['set'] = int(c['set']); room = max(0, need - max(0, over)); need = over
            opens = {str(n): now.room(n) - was.room(n) for n in (1, 2, 3) if n != rec['set'] and now.room(n) > was.room(n)}
            if opens: rec['opens'] = opens   # points the other sets get to use
            if room: rec['from_set'] = room   # points that weapon set had open, because another set holds more
        elif pool == 'main' and STATE: need = max(need, over)   # a passive dropped from a smaller weapon set pays for nothing on the main tree
        if need <= 0: continue
        if pool == 'asc': return '%s takes %d more ascendancy point(s) than it gives up: drop ascendancy nodes for it (dealloc)' % (c['key'], need), rec
        src = c.get('points_from')
        if src == 'levels':
            left = LEVEL_PTS - used['levels']
            if need > left: return '%s needs %d points from levelling but only %d are left (level %s%s): drop nodes for the rest (dealloc)' % (c['key'], need, left, LEVEL, ', after earlier steps' if used['levels'] else ''), rec
            used['levels'] += need; rec['from_levels'] = need; rec['levels'] = [LEVEL + used['levels'] - need + 1, LEVEL + used['levels']]
        elif src == 'free':
            left = FREE - used['free']
            if need > left: return '%s needs %d free points but the player named only %d' % (c['key'], need, left), rec
            used['free'] += need; rec['from_free'] = need
        else:
            return '%s takes %d more passive point(s) than it gives up and names no source: add "dealloc" (the nodes to drop, checked with --tree), or "points_from": "levels" when the points come from levelling (%d left)' % (c['key'], need, LEVEL_PTS), rec
    return None, rec
errs, out_pts, used = [], {}, {'levels': 0, 'free': 0}
for c in plan.get('steps', []):
    e, rec = pay(c, used)
    if e: errs.append(e)
    if rec: out_pts[c['key']] = rec
for c in plan.get('alone', []):
    e, rec = pay(c, {'levels': 0, 'free': 0})
    if e: errs.append(e)
    if rec: out_pts[c['key']] = rec
if errs: sys.exit('Points must come from somewhere:\n  ' + '\n  '.join(errs))

pc = lambda n, d: round((n / d - 1) * 100, 1) if d else None
XF = fill(X0, TP, G) if TP else X0; LINES0 = {}
BAD_ = {}
jobs, x, todo_steps, todo_alone, ask, zap = [X0], X0, [], [], set(), False   # the base, each step on top of the ones before it, then each alone entry
for c in plan.get('steps', []):
    if cut(c): todo_steps.append((c, None)); continue
    x = apply(x, c); zap = zap or zaps(c); ask |= {len(jobs)} if zap else set(); todo_steps.append((c, len(jobs))); jobs.append(x)
for c in plan.get('alone', []):
    if cut(c): todo_alone.append((c, None)); continue
    try:
        made = X0
        for d in c.get('all') or [c]: made = apply(made, d)   # "all": several changes together, measured once, at the end of them
    except SystemExit as e: print(c['key'], 'LEFT OUT:', e, flush=True); todo_alone.append((c, None)); BAD_[c['key']] = str(e)[:200]; continue   # one idea that does not fit the build must not cost the whole round
    ask |= {len(jobs)} if any(map(zaps, c.get('all') or [c])) else set(); todo_alone.append((c, len(jobs)))
    if set(c) <= {'key', 'lines'}: LINES0[len(jobs)] = (XF, '\n'.join(c['lines']))
    jobs.append(made)
if ask: ask.add(0)
R = measure_all(jobs, ask, True, LINES0); up0, s0 = shocked(R[0].get('shock'))
for i in ask - {0}:   # what the change does to how long a boss stays shocked, against the build as it is
    if R[i] and R[i].get('shock'): up, s = shocked(R[i]['shock']); R[i] = dict(R[i], sus=round(R[i]['sus'] * s / s0), shocked=[round(100 * up0), round(100 * up), round((s / s0 - 1) * 100, 1)])
prev = R[0]
out = {'base': R[0], 'steps': [], 'alone': [], 'points': out_pts, 'level': LEVEL}
print('base', json.dumps(out['base']), flush=True)
for part, entries in (('steps', todo_steps), ('alone', todo_alone)):
    for c, n in entries:
        if n is None: out[part].append({'key': c['key'], 'error': BAD_.get(c['key'], 'cuts the tree')}); print(c['key'], BAD_.get(c['key'], 'CUTS THE TREE')); continue
        if R[n] is None: out[part].append({'key': c['key'], 'error': 'Path of Building could not work it out'}); print(c['key'], 'NOT MEASURED'); continue
        r = dict(R[n]); on = prev if part == 'steps' else out['base']
        r.update(key=c['key'], dps_pct=pc(r['sus'], on['sus']), ehp_pct=pc(r['ehp'], on['ehp']), def_pct=defence.pct(r, on), move_d=round((r.get('move') or 0) - (on.get('move') or 0), 1), clear_d=clear(r, on))
        if part == 'steps': r['total_pct'] = pc(r['sus'], out['base']['sus']); prev = r
        r['breaks'] = breaks(r, out['base'])
        out[part].append(r); print(c['key'], r['sus'], r['dps_pct'], r['ehp_pct'], r['breaks'], flush=True)
def ALONE_OF_STEPS():
    '''the main plan's own steps, each on the unchanged build (they were only measured stacked)'''
    ks = [c['key'] for c in plan.get('steps', []) if not cut(c)]; pc_ = lambda n, d: round((n / d - 1) * 100, 1) if d else None
    return {k: dict(r[0], key=k, dps_pct=pc_(r[0]['sus'], out['base']['sus']), ehp_pct=pc_(r[0]['ehp'], out['base']['ehp']), def_pct=defence.pct(r[0], out['base']), move_d=round((r[0].get('move') or 0) - (out['base'].get('move') or 0), 1), clear_d=clear(r[0], out['base'])) for k, r in zip(ks, stacked([[k] for k in ks]))}
# ----- the same changes put together as a damage, a balanced and a survival plan (plans.py), once the rows are written
if plan.get('rows') and float(plan.get('budget') or 0) > 0:
    import plans
    ENT = {c['key']: c for c in plan.get('steps', []) + plan.get('alone', [])}; HAVE = {i for i in spec_nodes if i not in WSET}
    for c in ENT.values():   # levels a weapon set passive really costs: its set's open points come first
        if STATE and c.get('set') and c.get('points_from') == 'levels': c['lv'] = max(0, STATE.apply(c)[0].pool() - STATE.pool())
    def stacked(seqs):
        xs, at = [], []
        for ks in seqs:
            x, w = X0, []
            for k in ks: x = apply(x, ENT[k]); w.append(len(xs)); xs.append(x)
            at.append(w)
        S = {i for i in range(len(xs))} if BOOST and R[0].get('shock') else set(); rr = measure_all(xs, S)
        fix = lambda i: dict(rr[i], sus=round(rr[i]['sus'] * (shocked(rr[i]['shock'])[1] / s0 if rr[i].get('shock') else 1)))
        return [[dict(q, breaks=breaks(q, R[0])) for q in (fix(i) for i in w)] for w in at]
    grp_ = re.findall(r'<Skill [^>]*>.*?</Skill>', X0, re.S); grp_ = grp_[int(G) - 1] if G else next((s for s in grp_ if 'mainActiveSkill' in s), '')
    SUPS = max(0, len(re.findall(r'<Gem ', grp_)) - 1)   # the supports the main skill has now (not every code says which gems are supports)
    def legal(ks):
        """the passives of the whole plan still hang together, checked on the tree it ends with"""
        if STATE and any(STATE.ws.values()):   # with weapon sets: each set hangs from the main tree and itself, and what goes in a set is paid for (wsets.py)
            st, lv = STATE, 0
            for k in ks:
                if not (ENT[k].get('alloc') or ENT[k].get('dealloc')): continue
                now, bad = st.apply(ENT[k])
                more = now.pool() - st.pool()
                if ENT[k].get('points_from') == 'levels': lv += max(0, more); more = 0
                if bad or ENT[k].get('set') and more > 0 or lv > LEVEL_PTS: return False
                st = now
            return not STATE.cuts(st)
        gone, new = ({int(n) for k in ks for n in ENT[k].get(w) or []} for w in ('dealloc', 'alloc'))
        if gone and cut({'dealloc': sorted(gone)}): return False
        if not TP or not new: return True
        have = HAVE - gone; todo = {n for n in new if n not in have and n not in ASC}
        while todo:
            near = {n for n in todo if TP.adj[n] & have}
            if not near: return False
            have |= near; todo -= near
        return True
    try: out['plans'] = plans.build(plan, out['base'], dict({r['key']: r for r in out['alone']}, **ALONE_OF_STEPS()), stacked, legal, LEVEL_PTS, float(plan['budget']), max(0, 4 - SUPS), out['steps'])
    except Exception as x: print('plans: %s: %s' % (type(x).__name__, x), flush=True)   # the analysis is whole without them
    for p_ in (out.get('plans') or {}).get('list', []): print('plan', p_['id'], p_['dps_pct'], p_['ehp_pct'], p_['cost'], [s['key'] for s in p_['steps']], flush=True)
json.dump(out, open(a.out, 'w'), indent=1); JOB.end(ROWS)
print('reused %d of %d' % (MEMO.hits, ROWS), flush=True)
