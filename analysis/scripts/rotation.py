#!/usr/bin/env python3
"""rotation.py: how often each buff and condition is really up in a boss fight, and the order to press the skills.

usage: rotation.py --build build.xml --group <main skill group> --conditions conditions.json --out rotation.json [--tree tree.json] [--ranked main_skill.json] [--pob <PathOfBuilding src folder>] [--no-pob]
  --tree, --ranked  for `clears` (clears.py: what else clears a map; assemble.py takes it out again for the mapping score)

Run with poe2brain's own Python, after conditions.py and with the final config. It reads every enabled skill group, the game's own
figures for each gem (cooldown, how long it lasts) and what Path of Building works out for the build (durations with the
build's modifiers, attack rate, Shock chance, the share of attacks a warcry empowers).

A percentage is given only where it follows from those figures:
  - something a skill puts up for a time, pressed again whenever it is ready: lasts / (ready every), at most 100%
  - Shock: the same sum as shocked.py (each hit's chance, hitting half of the time)
  - what Path of Building counts from the build by itself, and buffs that reserve Spirit: always
  - a banner, or another skill that needs Glory, when the main skill is an attack and the skill builds Glory from attack hits: how long
    it lasts over how long the Glory takes on a boss (a boss has 20 Power, banners get half of it), hitting half of the time
Everything else (Glory built from Freezes or Stuns, a parry that needs the boss to swing, charges a skill spends) gets no percentage:
`pct` is left out and `how` says what it depends on. Nothing here is guessed. --no-pob uses the gems' own figures only.

rotation.json: {v, hits, main, always[], notes[], order[{skill, step, when, every_s, lasts_s, gives[]}], uptime[{var, label, pct?, basis, how, by[]}]}
  step: open (at the start, again when it runs out) | ready (whenever it is ready) | react (when the fight asks for it) | build (before the main skill) | main
  basis: measured (Path of Building's own number) | estimate (from durations and cooldowns) | timing (no number: it depends on the fight)
"""
import argparse, glob, html, json, os, re
POWER = 20   # Monster Power of a unique monster, a boss included
HIT = .5   # the share of a boss fight spent hitting, as shocked.py and stack_plan.py assume

def gems(pob):
    """every gem by name: {types, sup, desc, cd {level: s}, const {stat: n}}, the hidden parts of a gem folded into it"""
    G = {}
    for f in sorted(glob.glob(os.path.join(pob, 'Data', 'Skills', '*.lua'))):
        b_ = os.path.basename(f)
        if b_ == 'spectre.lua': continue
        for b in re.split(r'\nskills\[', open(f, encoding='utf-8', errors='replace').read())[1:]:
            n = re.search(r'name = "([^"]*)"', b)
            if not n: continue
            if b_ == 'minion.lua' and n[1] in G: continue   # a minion's own attack under a gem's name
            g = G.setdefault(n[1], {'types': set(), 'sup': b_.startswith('sup_') or 'support = true' in b, 'desc': '', 'cd': {}, 'const': {}, 'uses': 1})
            if b_.startswith('sup_') and 'SkillGrantedBySupport' in b and not g['sup']: continue   # a skill a support grants under an active gem's name
            t = re.search(r'skillTypes = \{(.*?)\},\n', b); g['types'].update(re.findall(r'SkillType\.(\w+)', t[1]) if t else [])
            d = re.search(r'description = "((?:[^"\\]|\\.)*)"', b)
            if d and not g['desc']: g['desc'] = d[1]
            for lv, row in re.findall(r'\[(\d+)\] = \{([^\n]*)\}', b):
                c = re.search(r'\bcooldown = ([\d.]+)', row)
                if c: g['cd'].setdefault(int(lv), float(c[1]))
                u = re.search(r'storedUses = (\d+)', row)
                if u: g['uses'] = max(g['uses'], int(u[1]))
            for k, v in re.findall(r'\{ "([\w+%-]+)", (-?[\d.]+) \}', b): g['const'].setdefault(k, float(v))
    for n in [n for n in G if n.endswith(' Minion')]: G.setdefault(n[:-7], G[n])   # the gem is "Skeletal Arsonist", its skill "Skeletal Arsonist Minion"
    return G

def groups(x):
    out = []
    for i, (h, b) in enumerate(re.findall(r'(<Skill [^>]*?(?<!/)>)(.*?)</Skill>', x, re.S), 1):
        gs = [dict(re.findall(r'(\w+)="([^"]*)"', g)) for g in re.findall(r'<Gem [^>]*>', b)]
        gs = [dict(name=html.unescape(g.get('nameSpec', '')), level=int(g.get('level') or 1)) for g in gs if g.get('enabled') != 'false' and g.get('nameSpec')]
        if 'enabled="false"' not in h and gs: out.append({'i': i, 'gems': gs})
    return out

def secs(v):
    v = round(v, 1) if v < 10 else round(v)
    return int(v) if v == int(v) else v

def lasts(g):
    """how long what this gem puts up lasts, from its own figures, in seconds"""
    c = g['const']
    for k in sorted(c):
        if k.endswith('_duration_ms') or k.endswith('for_duration_ms'): return c[k] / 1000
    return c['base_skill_effect_duration'] / 1000 if c.get('base_skill_effect_duration') else None

def amount(lines, rx):
    """the sum of a number in the worn items' and passives' lines"""
    return sum(float(m[1]) for _, l in lines for m in [re.match(rx, l.strip(), re.I)] if m)
def glory(g, G, mg, speed, lines):
    """(Glory needed, seconds to fill it on a boss or None) for a skill group that needs Glory, or None"""
    n = next((n for n in g['act'] if G[n]['const'].get('active_skill_requires_X_glory')), None)
    if not n: return None
    c = G[n]['const']; need = c['active_skill_requires_X_glory']; ty = G[n]['types']
    for s in g['sup']: need *= 1 + G[s]['const'].get('support_glory_required_+%_final', 0) / 100
    inc = amount(lines, r'([\d.]+)% increased Glory generation$') + amount(lines, r'Body Armour grants ([\d.]+)% increased Glory generation$') + (amount(lines, r'([\d.]+)% increased Glory generation for Banner Skills$') if 'Banner' in ty else 0)
    hit = c.get('active_skill_generates_mp_%_glory_per_attack_hit', 0) / 100 * POWER * (1 + c.get('glory_generated_from_unique_monsters_+%_final', 0) / 100) if 'Attack' in G[mg['act'][0]]['types'] else 0
    per = hit * speed * HIT + sum(float(m[1]) / float(m[2]) for _, l in lines for m in [re.match(r'Skills (?:which require Glory generate|gain) (\d+) Glory every (\d+) seconds', l, re.I)] if m) + (amount(lines, r'Banners gain ([\d.]+) Glory per second') if 'Banner' in ty else 0)
    per *= 1 + inc / 100
    return need, (need / per if per > 0 and (hit or per * 60 >= need) else None)

RAGE_HITS = 2   # the game: only one hit every half a second can give Rage
def rage(mg, GR, G, o, lines, most=30):
    """{hit: Rage a hit gives, made, spent: Rage a second while the main skill hits a boss, by: [what spends it]}. o: Path of Building's Speed, AverageBurstHits and RageRegenRecovery of the main skill.
    What other skills give with their own hits is left out, so `made` is the least it can be"""
    act, sup = mg['act'], mg['sup']; mt = set(G[act[0]]['types']); mel, att = 'Melee' in mt, 'Attack' in mt; c = lambda k, L: sum(G[n]['const'].get(k, 0) for n in L)
    gain = (c('gain_x_rage_on_melee_hit', sup) + c('support_medveds_felling_gain_x%_of_maximum_rage_on_melee_hit', sup) / 100 * most if mel else 0) + (c('gain_x_rage_on_attack_hit', act[:1] + sup) if att else 0)
    gain += (amount(lines, r'Gain ([\d.]+) Rage on Melee Hit$') + (amount(lines, r'Gain ([\d.]+) Rage on Melee Hit if you.ve spent a Frenzy Charge Recently$') if 'ConsumesCharges' in mt else 0) if mel else 0) + (amount(lines, r'(?:Grants|Gain) ([\d.]+) Rage on Hit$') if att else 0) + (amount(lines, r'Gain ([\d.]+) Rage on Melee Axe Hit$') if mel and any('Axe' in l for _, l in lines if l.startswith('Item Class') or re.search(r'\bAxe$', l)) else 0)
    sp = float(o.get('Speed') or 0); use = sp; on = 1
    if c('eviscerate_number_of_flickers_per_frenzy_charges_consumed', act[:1]) and float(o.get('AverageBurstHits') or 1) > 1:   # its Speed counts Strikes: one use is many of them, after an opening that hits nothing
        n = float(o['AverageBurstHits']); use = sp / n; fast = n / (1 + c('eviscerate_attack_speed_+%_final_while_flickering', act[:1]) / 100); on = fast / (1 + fast)
    made = gain * min(sp / on, RAGE_HITS) * on + float(o.get('RageRegenRecovery') or 0)
    for g in GR:   # a warcry with Raging Cry, used whenever it is ready
        cds = [G[n]['cd'].get(g['lv'].get(n, 1)) or max(G[n]['cd'].values()) for n in g['act'] if G[n]['cd'] and 'Warcry' in G[n]['types']]
        if cds and g is not mg: made += c('warcry_grant_X_rage_per_5_power', g['sup']) * POWER / 5 / max(cds)
    cost = [(n, sum(v for k, v in G[n]['const'].items() if re.match(r'support_rageforged_consumes_X_rage|molten_crash_optionally_consume_X_rage|bear_slam_spend_X_rage', k)) * (1 - G[n]['const'].get('rage_skip_consume_chance_%', 0) / 100)) for n in act[:1] + sup]
    more = [(n, float(m[1])) for n, l in lines for m in [re.match(r'Skills have \+(\d+) to Rage cost$', l.strip(), re.I)] if m]
    return {'hit': gain, 'made': made, 'spent': sum(v for _, v in cost + more) * use, 'by': [n for n, v in cost + more if v]}

def role(act, G, main_types):
    t = set().union(*(G[n]['types'] for n in act)); first = G[act[0]]['types']
    cd = any(G[n]['cd'] for n in act)
    if 'Banner' in t: return 'banner'
    if 'Warcry' in t: return 'warcry'
    if any(G[n]['const'].get('active_skill_requires_X_glory') for n in act): return 'glory'
    if 'Persistent' in first or 'HasReservation' in first: return 'react' if cd else 'always'
    if 'Mark' in t or 'AppliesCurse' in t: return 'debuff'
    if 'AppliesParried' in t or 'ActiveBlock' in t: return 'parry'
    if 'GeneratesCharges' in t and 'ConsumesCharges' in main_types: return 'build'
    if cd: return 'ready'
    if 'SummonsTotem' in t: return 'totem'
    return 'other'

def build(x, main, cond, G, ask=None, lines=()):
    """ask(group, [keys]) gives Path of Building's outputs for a skill group, or is None. lines: [(source, line)] of worn items and passives"""
    GR = groups(x); out = {'v': 1, 'hits': HIT, 'always': [], 'order': [], 'uptime': []}
    for g in GR:
        g['act'] = [m['name'] for m in g['gems'] if m['name'] in G and not G[m['name']]['sup']]; g['sup'] = [m['name'] for m in g['gems'] if m['name'] in G and G[m['name']]['sup']]
        g['lv'] = {m['name']: m['level'] for m in g['gems']}
    GR = [g for g in GR if g['act']]
    mg = next((g for g in GR if g['i'] == int(main)), None)
    if not mg: return out
    mname = mg['act'][0]; mt = set(G[mname]['types']); out['main'] = mname
    pob = lambda g, keys: (ask(g['i'], keys) or {}) if ask else {}
    mo = pob(mg, ['Speed', 'ExertedAttackUptimeRatio', 'AverageBurstHits', 'RageRegenRecovery'])
    live = [c for c in cond if c.get('state') in ('on', 'sometimes', 'auto') and not c.get('off_by_player')]
    lab = lambda c: str(c.get('label') or c['var']).rstrip('?:')   # the page turns Path of Building's question into a name (condName)
    live = [c for c in live if c['var'] != 'enemyDistance']   # where you stand, not a matter of time
    seen = {}   # condition var -> (group, what its skill does)
    rows, fills = [], {}   # fills: condition var -> (Glory, seconds to fill it)
    for g in GR:
        if g is mg: continue
        r = role(g['act'], G, mt); name = g['act'][0]; names = set(g['act']) | set(g['sup'])
        gives = [c for c in live if names & set(c.get('by') or [])]
        if r == 'always':
            if name not in out['always']: out['always'].append(name)
            [seen.setdefault(c['var'], (g, 'always', None, None)) for c in gives]; continue
        if any(w['skill'] == name for _, w in rows): continue   # the same skill in another weapon set
        if r == 'other' and not gives: continue
        cds = [G[n]['cd'].get(g['lv'].get(n, 1)) or max(G[n]['cd'].values()) for n in g['act'] if G[n]['cd']]
        cd = max(cds) if cds else None
        o = pob(g, ['Duration', 'Cooldown'] + (['TotemDuration'] if r == 'totem' else [])) if r in ('banner', 'glory', 'debuff', 'warcry', 'ready', 'react', 'totem') else {}
        if o.get('Cooldown'): cd = float(o['Cooldown'])
        elif r == 'warcry' and cd:   # Path of Building names a warcry's cooldown after it, with the build's cooldown recovery
            w = pob(mg, [n.replace(' ', '') + 'Cooldown' for n in g['act']]); w = [float(v) for v in w.values() if v]
            if w: cd = min(cd, max(w))
        if r == 'totem': dur = float(o.get('TotemDuration') or 0) or next((G[n]['const']['base_totem_duration'] / 1000 for n in g['act'] if G[n]['const'].get('base_totem_duration')), None)   # how long the totem stands, not what it does
        else: dur = float(o['Duration']) if o.get('Duration') else next((d for d in (lasts(G[n]) for n in g['act']) if d), None)
        if r == 'react' and not (dur or gives): dur = None
        row = {'skill': name, 'gives': [lab(c) for c in gives]}
        if len(g['act']) > 1: row['with'] = g['act'][1:]
        if cd: row['every_s'] = secs(cd)
        if dur and r in ('banner', 'glory', 'debuff', 'totem', 'ready'): row['lasts_s'] = secs(dur)
        gl = glory(g, G, mg, float(mo.get('Speed') or 0), lines) if r in ('banner', 'glory') else None
        if gl: row['glory'] = secs(gl[0])
        if gl and gl[1]: row['fills_s'] = secs(gl[1])
        if r in ('banner', 'glory'): row.update(step='ready', when='When your Glory is full')
        elif r == 'warcry': row.update(step='ready', when='Whenever it is ready')
        elif r == 'debuff': row.update(step='open', when='At the start, and again when it runs out')
        elif r == 'parry': row.update(step='react', when='When the boss swings at you')
        elif r == 'react': row.update(step='react', when='When you need it')
        elif r == 'build': row.update(step='build', when='Before ' + mname)
        elif r == 'totem': row.update(step='open', when='At the start, and again when it runs out')
        elif r == 'ready': row.update(step='ready', when='Whenever it is ready')
        else: row.update(step='ready', when='Between uses of ' + mname)
        rows.append((r, row))
        for c in gives:
            d = next((x_ for x_ in (lasts(G[n]) for n in c.get('by') or [] if n in names and n in G) if x_), None)   # the gem that makes it says how long it lasts
            seen.setdefault(c['var'], (g, r, d if d else (dur if r in ('debuff', 'banner', 'glory', 'totem') else None), cd)); fills.setdefault(c['var'], gl)
    rank = {'open': 0, 'ready': 1, 'react': 2, 'build': 3}
    out['order'] = [w for _, w in sorted(rows, key=lambda a: (rank[a[1]['step']], a[1].get('every_s') or 0))]
    mrow = {'skill': mname, 'step': 'main', 'when': 'Your minions fight by themselves' if mt & {'Minion', 'CreatesMinion'} else 'The rest of the time', 'gives': [lab(c) for c in live if c['var'] not in seen and set(c.get('by') or []) & (set(mg['act']) | set(mg['sup']))]}
    if mo.get('Speed'): mrow['per_s'] = round(float(mo['Speed']), 2)
    out['order'].append(mrow)
    # ---- how often each one is up
    shock = next((c.get('up') for c in live if c['var'] == 'conditionEnemyShocked' and c['state'] == 'on'), None)
    for c in live:
        v = c['var']; u = {'var': v, 'label': lab(c), 'by': c.get('by') or []}
        g, r, d, cd = seen.get(v) or (None, None, None, None)
        if c['state'] == 'auto': u.update(pct=100, basis='measured', how='Path of Building counts it from your build, whatever you press')
        elif r == 'always' and c['state'] == 'on': u.update(pct=100, basis='measured', how='It reserves Spirit, so it is on all the time')
        elif v == 'conditionEnemyShocked' and c.get('up') is not None: u.update(pct=round(c['up'] * 100), basis='measured', how='Each hit\u2019s chance to Shock a boss and how long it lasts, hitting half of the time')
        elif c.get('lasting') and c['state'] == 'on': u.update(basis='estimate', how='%s stops it running out while the boss is Shocked, so once is enough' % c['lasting'], **({'pct': round(min(1, shock) * 100)} if shock else {}))
        elif r in ('banner', 'glory') and d and (fills.get(v) or (0, None))[1]:
            n_, f_ = fills[v]; u.update(pct=min(100, round(d / f_ * 100)), basis='estimate', how='%s needs %s Glory, which takes you %s on a boss, hitting half of the time, and it lasts %s seconds' % (g['act'][0], secs(n_), 'about a second' if f_ < 1.5 else 'about %s seconds' % secs(f_), secs(d)))
        elif r in ('banner', 'glory'): u.update(basis='timing', how=('It lasts %s seconds once used. You need full Glory first' % secs(d) if d else 'You need full Glory to use it') + (', and a boss fills a banner half as fast' if r == 'banner' else ''))
        elif re.match(r'use\w+Charges$', v) and r in ('debuff', 'ready', 'totem', 'warcry'):   # a mark lasts, the charge it gives does not follow from that
            u.update(basis='timing', how='%s makes them%s, so it depends on how often you set it off and how fast you spend them' % (g['act'][0], ' and is ready every %s seconds' % secs(cd) if cd else ''))
        elif r in ('warcry', 'debuff', 'ready', 'totem') and d and cd:
            u.update(pct=min(100, round(d / cd * 100)), basis='estimate', how='%s puts it up for %s seconds and is ready every %s' % (g['act'][0], secs(d), secs(cd)))
        elif r in ('debuff', 'totem') and d: u.update(pct=100, basis='estimate', how='%s lasts %s seconds and has no cooldown: press it again when it runs out' % (g['act'][0], secs(d)))
        elif v == 'multiplierRage':
            mx = float(c.get('max') or c.get('value') or 0); f_ = rage(mg, GR, G, mo, lines, mx or 30); net = f_['made'] - f_['spent']; pays = ' and %s spends about %s' % (f_['by'][0], secs(f_['spent'])) if f_['spent'] else ''
            if f_['hit'] and mo.get('Speed') and mx and net > 0: u.update(basis='timing', fill_s=secs(mx / net), per_s=secs(f_['made']), how='About %s Rage a second while you hit with %s%s, so it is full after %s. It starts to drain 4 seconds after you stop' % (secs(f_['made']), mname, pays, 'about a second' if mx / net < 1.5 else '%s seconds' % secs(mx / net)))
            elif f_['hit'] and mo.get('Speed') and f_['spent']: u.update(basis='timing', per_s=secs(f_['made']), how='About %s Rage a second while you hit with %s%s, so it does not stay full' % (secs(f_['made']), mname, pays))
            else: u.update(basis='timing', how=c.get('why') or '')
        elif r == 'parry': u.update(basis='timing', how='Only for a moment after you parry a hit, so it depends on how often the boss swings')
        elif r == 'build': u.update(basis='timing', how='%s makes them and %s uses them up, so you have them for each use you set up' % (g['act'][0], mname))
        else: u.update(basis='timing', how=c.get('why') or '')
        out['uptime'].append(u)
    ex = float(mo.get('ExertedAttackUptimeRatio') or 0)
    if ex >= 1: out['uptime'].append({'var': 'empowered', 'label': 'Warcry-empowered attacks', 'pct': round(min(100, ex)), 'basis': 'measured', 'by': [w['skill'] for _, w in rows if _ == 'warcry'],
                                      'how': 'The share of %s uses your warcries empower, as Path of Building counts it' % mname})
    ex3 = [u for u in out['uptime'] if re.match(r'conditionEnemy(Fire|Cold|Lightning)Exposure$', u['var'])]
    if len(ex3) > 1 and len({(u.get('pct'), u['how']) for u in ex3}) == 1:   # one skill, one line
        ex3[0].update(var='exposure', label='Enemy Exposed', vars=[u['var'] for u in ex3]); out['uptime'] = [u for u in out['uptime'] if u not in ex3[1:]]
        for w in out['order']:
            e = [x_ for x_ in w['gives'] if 'Exposed' in x_]
            if len(e) > 1: w['gives'] = [x_ for x_ in w['gives'] if x_ not in e] + ['Enemy Exposed']
    cu = list(dict.fromkeys(m['name'] for g in GR for m in g['gems'] if m['name'] in G and not G[m['name']]['sup'] and 'AppliesCurse' in G[m['name']]['types'] and 'Mark' not in G[m['name']]['types'] and m['name'] != 'Blasphemy'))
    if len(cu) > 1:   # one curse at a time unless something says otherwise
        lim = int(float(pob(mg, ['EnemyCurseLimit']).get('EnemyCurseLimit') or 1))
        if len(cu) > lim: out['notes'] = ['You have %d curses (%s) and an enemy can hold %d: a new one replaces the oldest, so press only the %s you want.' % (len(cu), ', '.join(cu), lim, 'one' if lim == 1 else str(lim))]
    order = {'measured': 0, 'estimate': 1, 'timing': 2}
    out['uptime'].sort(key=lambda u: (order[u['basis']], -(u.get('pct') or 0)))
    return out

if __name__ == '__main__':
    os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1')
    ap = argparse.ArgumentParser()
    for a in ('build', 'group', 'conditions', 'out', 'pob', 'tree', 'ranked'): ap.add_argument('--' + a, required=a in ('build', 'group', 'out'))
    ap.add_argument('--no-pob', action='store_true'); A = ap.parse_args()
    x = open(A.build, encoding='utf-8').read()
    pob = A.pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src')
    cond = json.load(open(A.conditions, encoding='utf-8')) if A.conditions and os.path.exists(A.conditions) else []
    ask = outs = None
    if not A.no_pob:
        try:
            from poe2brain.mcp.common import get_build_service
            call = get_build_service().bridge.call
            def ask(g, keys):
                call('load_build_xml', {'slot': 'rotation', 'xml': x, 'name': 'rotation', 'skillGroup': g}); o = {}
                for k in keys:
                    for y in call('calc_breakdown', {'slot': 'rotation', 'query': k, 'limit': 12, 'skillGroup': g}).get('matchedOutputs') or []:
                        if y['key'] == k: o[k] = y['value']
                return o
            def outs(g, queries, xx=None):
                call('load_build_xml', {'slot': 'rotation', 'xml': xx or x, 'name': 'rotation', 'skillGroup': g}); o = {}
                for q in queries: o.update({y['key']: y['value'] for y in call('calc_breakdown', {'slot': 'rotation', 'query': q, 'limit': 30, 'skillGroup': g}).get('matchedOutputs') or []})
                return o
            row = next((c for c in cond if c['var'] == 'conditionEnemyShocked' and c.get('state') in ('on', 'sometimes')), None)
            if row:   # against a Pinnacle boss, as shocked.py asks it
                from shocked import share
                xb = re.sub(r'<Input name="(enemyIsBoss|conditionEnemyShocked)"[^>]*/>', '', x); xb = re.sub(r'(<ConfigSet [^>]*[^/]>)', lambda m: m.group(1) + '<Input name="enemyIsBoss" string="Pinnacle"/>', xb)
                call('load_build_xml', {'slot': 'rot_shock', 'xml': xb, 'name': 'rot_shock', 'skillGroup': int(A.group)}); o = {}
                for k in ('ShockChance', 'ShockDuration', 'Speed'):
                    for y in call('calc_breakdown', {'slot': 'rot_shock', 'query': k, 'limit': 1, 'skillGroup': int(A.group)}).get('matchedOutputs') or []: o[y['key']] = y['value']
                if float(o.get('ShockChance') or 0) > 0: row['up'] = share(float(o['ShockChance']), float(o.get('Speed') or 1), float(o.get('ShockDuration') or 8))
        except Exception as e:
            ask = None; print('Path of Building was not asked (%s): the gems\u2019 own figures are used' % str(e)[:120])
    G_ = gems(pob)
    try: import clears; L_ = clears.worn(x) + (clears.taken(x, A.tree) if A.tree else [])
    except Exception: L_ = []
    out = build(x, A.group, cond, G_, ask, L_)
    try:   # never in the way of the order and the figures above
        import mapping
        GR = groups(x)
        for g in GR: g['act'] = [m['name'] for m in g['gems'] if m['name'] in G_ and not G_[m['name']]['sup']]; g['sup'] = [m['name'] for m in g['gems'] if m['name'] in G_ and G_[m['name']]['sup']]
        rk = json.load(open(A.ranked, encoding='utf-8')) if A.ranked and os.path.exists(A.ranked) else {}
        out['clears'] = clears.build(x, A.group, G_, [g for g in GR if g['act']], cond, outs, rk.get('ranked') if isinstance(rk, dict) else rk, A.tree, pob, mapping.table(pob)[0])
    except Exception as e: print('what else clears was not worked out: %s' % str(e)[:200])
    if not ask: out['base'] = True   # no build modifiers in the durations
    json.dump(out, open(A.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({'order': [w['skill'] for w in out['order']], 'always': out['always'], 'uptime': {u['var']: u.get('pct', u['basis']) for u in out['uptime']}, 'clears': out.get('clears')}))
