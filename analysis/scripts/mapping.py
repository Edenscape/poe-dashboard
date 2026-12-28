#!/usr/bin/env python3
"""mapping.py: a mapping score from 0 to 100 for the build as it is, from figures the analysis already has. No Path of Building run.

assemble.py calls build() and writes the answer to detail.mapping. By hand:
  mapping.py --measured measured.json --whatif whatif.json --conditions conditions.json --doc doc.json [--build build.xml] [--rotation rotation.json] [--out mapping.json]

Four parts, each 0 to 100, weighed 35 / 25 / 20 / 20:
  kill   damage while mapping against a normal monster's life at area level 79 (a tier 15 waystone). The damage is the boss
         figure with the boss taken away and what needs kills switched on (whatif.py measured both). 0 at five seconds a
         monster, 100 at KILL_TOP (4,000) monsters' worth of life a second, about 100 million damage, on a log scale. The top
         is our own choice, set where the strongest builds are still told apart: it was 100 monsters' worth (2.5 million),
         which half of all endgame builds pass. What lies past one use a monster is real: a rare has RARE (8) times a normal
         monster's life and a map boss about BOSS (29) times before its own multiplier (the game's rarity modifiers), a
         waystone adds up to 30%, and Delirium, tablets and rare modifiers multiply that again. Halfway (50) is close to a
         map boss's worth of life a second. The value says how many uses a normal monster and a rare take.
  reach  how much one use of the main skill covers: its radius in metres (1 for a skill with no area), a gentle count for more
         projectiles, and each enemy it goes on to (stack_plan.reach has the same shape). 0 at one enemy, 100 at eight times that.
         An estimate, never a measurement of clear speed. What explodes on a kill counts as that many more enemies (clears.py), and
         a minion build is what its minions' own attack covers, times how many there are.
  Another skill of the build that clears better than the main one takes its place in the first two parts (`with` names it).
  speed  how much of the time between packs the build saves: 1 - 1 / (1 + movement speed), against the same at SPEED_TOP
         (75%, the most Queen of the Forest allows; boots alone roll 35%, which is 60 of the 100). Movement speed is Path of
         Building's figure, so passives and buffs it counts are in it. A travel skill in the build (TRAVEL: the gems the game
         types as Travel, less the two that jump backwards) counts once as TRAVEL_EQ (10%) more, an estimate and our own choice.
         Not counted: sprinting and its bonuses, and what using skills costs in movement.
  safe   the biggest hit survived of the weakest damage type, in normal monsters' base hits at that level: 0 at 3, 100 at 40.
A part with no figure is left out and the others are weighed again; with no damage figure there is no score at all.

detail.mapping: {v, score, word, level, dps, weakest, with?, kills[{name, how, extra}], parts[{key, label, score, weight, value, how, basis: measured | estimate}], on[], also[], watch[]}
  on: what needs kills and was counted; also: what clears for you but is not in the score, with what it lacks; watch: what will stop you that the score does not count.
"""
import argparse, glob, html, json, math, os, re

LEVEL = 79                      # a tier 15 waystone
LIFE, HIT = 24852, 324.19       # Path of Building's monsterLifeTable and monsterDamageTable at that level (read 27 Dec 2026); table() reads them fresh when it can
RARE, BOSS = 8, 29              # a rare and a unique monster's life in normal monsters' (monster_life_+%_final_from_rarity 700 and 2800: MonsterRare2, MonsterUnique2 in RePoE's mods.json, read 28 Dec 2026)
KILL_LO, KILL_TOP = .2, 4000    # normal monsters' worth of life a second: 0 and 100 of the kill part
SPEED_TOP, TRAVEL_EQ = 75, 10   # % movement speed that is full marks, and what a travel skill counts as
# gems whose skill has the game's Travel type (RePoE's skill_gems.json and skills.json, read 28 Dec 2026), without Disengage and Gathering Storm, which move you backwards
TRAVEL = ('Black Powder Blitz', 'Blink', "Dreamer's Path", 'Leap Slam', "Liberator's Chariot", 'Molten Crash', 'Perfect Draw', 'Pounce', 'Rampage', 'Rending Dash', 'Righteous Descent', 'Sand Blink',
          'Shadowstep', 'Shield Charge', 'Shroud', 'Skewer', 'Soaring Midnight', 'Stampede', 'Thunderous Leap', 'Vaulting Impact')
WEIGHT = {'kill': 35, 'reach': 25, 'speed': 20, 'safe': 20}
LABEL = {'kill': 'Killing', 'reach': 'Reach', 'speed': 'Speed', 'safe': 'Safety'}
WORDS = ((80, 'Fast'), (60, 'Quick'), (40, 'Steady'), (0, 'Slow'))

def table(pob=None):
    """(life, hit) of a normal monster at LEVEL from Path of Building's own data, or the figures above"""
    pob = pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src')
    try:
        t = open(os.path.join(pob, 'Data', 'Misc.lua'), encoding='utf-8', errors='replace').read()
        row = lambda k: [float(v) for v in re.search(r'data\.%s = \{([^}]*)\}' % k, t).group(1).split(',') if v.strip()]
        return row('monsterLifeTable')[LEVEL - 1], row('monsterDamageTable')[LEVEL - 1]
    except Exception: return LIFE, HIT

def log_score(x, lo, hi):
    """0 at lo, 100 at hi, even steps for each doubling in between"""
    if not x or x <= lo: return 0
    return round(min(1, math.log(x / lo) / math.log(hi / lo)) * 100)

def num(v):
    v = float(v)
    return '{:,}'.format(round(v)) if v >= 100 else ('%.1f' % v).rstrip('0').rstrip('.')

def big(v):
    return '%s million' % num(v / 1e6) if v >= 1e6 else num(v)

def secs(t):
    return num(t) + (' second' if num(t) == '1' else ' seconds')

def clean(label):
    return re.sub(r'^(Do you use|Do you have|Have you|Are you|Is the enemy|Is|Enemy has|# of)\s+', '', str(label or '')).rstrip('?:').strip()

def map_dps(base, whatif, cond):
    """(damage a second while mapping, labels of what needs kills and was counted, True when the boss could not be taken away)"""
    sus = (base or {}).get('sus'); W = whatif or {}; b = (W.get('base') or {}).get('dps')
    if not sus: return None, [], False
    if not b: return float(sus), [], True
    cfg, T = W.get('config_used') or {}, W.get('toggles') or []
    tog = lambda var, val=None: next((t for t in T if t.get('var') == var and (val is None or t.get('value') == val) and t.get('dps')), None)
    foe = cfg.get('enemyIsBoss') or (W.get('unset') or {}).get('enemyIsBoss') or 'Pinnacle'
    f, same = 1.0, False
    if foe == 'None':   # analysed with no boss: the boss figure is the Pinnacle preset
        p = next((p for p in W.get('presets') or [] if (p.get('set') or {}).get('enemyIsBoss') == 'Pinnacle' and len(p['set']) == 1 and p.get('dps')), None) or tog('enemyIsBoss', 'Pinnacle')
        if p: f = b / p['dps']
        else: same = True
    else:
        t = tog('enemyIsBoss', 'None')
        if t and foe == 'Pinnacle': f = t['dps'] / b
        else: same = True
    on = []
    for c in cond or []:
        if c.get('state') != 'mapping' or c.get('off_by_player'): continue
        var = c.get('var'); had = cfg.get(var) not in (None, False, 0, '')
        t = tog(var) if had else tog(var, c.get('value'))
        if not t: continue
        g = b / t['dps'] if had else t['dps'] / b   # already on in the analysed config: the what-if is it switched off
        if g > 1.005: f *= g; on.append(clean(c.get('label')))
    return float(sus) * f, on, same

def gems(x):
    """names of the enabled gems in enabled groups, in the build's order"""
    out = []
    for h, b in re.findall(r'(<Skill [^>]*?(?<!/)>)(.*?)</Skill>', x or '', re.S):
        if 'enabled="false"' in h: continue
        for g in re.findall(r'<Gem [^>]*>', b):
            n = re.search(r'nameSpec="([^"]*)"', g)
            if n and 'enabled="false"' not in g and html.unescape(n.group(1)) not in out: out.append(html.unescape(n.group(1)))
    return out

def heralds(x):
    """enabled gems that clear on a kill: named, never scored"""
    return [n for n in gems(x) if re.match(r'Herald of ', n)]

def travel(x):
    """the build's travel skills (TRAVEL)"""
    return [n for n in gems(x) if n in TRAVEL]

def kill_score(lives):
    """0 to 100 for normal monsters' worth of life dealt a second"""
    return log_score(lives, KILL_LO, KILL_TOP)

def saved(mv):
    """the share of the time between packs that this much movement speed saves"""
    return 1 - 1 / (1 + max(mv, 0) / 100)

def cover(pk, extra=0):
    """enemies' worth of what one use reaches; pk is bench_worker.packs(), or clears.minions()"""
    if pk.get('count'): return max(pk.get('radius') or 1, 1) * pk['count'] ** .75 * max(pk.get('proj') or 1, 1) ** .5 * (1 + min(pk.get('chain') or 0, 10) + extra) ** .5   # each minion picks its own enemy, so they overlap less than projectiles
    area, r = pk.get('area') or 0, pk.get('radius') or 0; wide = max(r, 1) if r else 1.5 * area if area else 1
    return wide * max(pk.get('proj') or 0, 1) ** .5 * (1 + min(pk.get('chain') or 0, 10) + min(pk.get('pierce') or 0, 5) + min(pk.get('fork') or 0, 3) + extra) ** .5

def build(base, whatif=None, cond=None, kpis=None, defence=None, xml=None, main=None, monster=None, clears=None):
    base, kpis = base or {}, kpis or {}; life, hit = monster or table(); P = []
    def part(key, score, value, how, basis='measured'): P.append({'key': key, 'label': LABEL[key], 'score': int(round(max(0, min(100, score)))), 'weight': WEIGHT[key], 'value': value, 'how': how, 'basis': basis})
    dps, on, same = map_dps(base, whatif, cond); C = clears or {}; used = None
    K = sorted((k for k in C.get('kills') or [] if 'needs' not in k and k.get('extra', 0) >= .05), key=lambda k: -k['extra']); extra = min(6, sum(k['extra'] for k in K))
    if C.get('minions') and not (base.get('pack') or {}).get('radius'): base = dict(base, pack=C['minions'])
    if dps and dps > 0 and base.get('pack'):   # a second skill that clears better than the main one is what the player would use in a map
        worth = lambda d, p: .35 * kill_score(d / life) + .25 * log_score(cover(p, extra), 1, 8); own = worth(dps, base['pack'])
        o = max(C.get('others') or [], key=lambda o: worth(dps * o['share'], o['pack']), default=None)
        if o and worth(dps * o['share'], o['pack']) >= own + 3:
            used = o; dps *= o['share']; base = dict(base, pack=o['pack']); kpis = dict(kpis, attacks_per_s=o.get('per_s')); main = o['skill']; same = same or bool(on)
    if dps and dps > 0:
        aps = kpis.get('attacks_per_s') or 0; per = dps / aps if aps > 0 else 0; t = life / dps
        rare = life * RARE; nr = math.ceil(rare / per) if per else 0
        if per >= rare: v = 'One use kills a rare'
        elif per >= life: v = 'One use a monster, %d a rare (%s)' % (nr, secs(nr / aps))
        elif per: n = math.ceil(life / per); v = '%d uses a monster, %s a rare' % (n, secs(nr / aps))
        else: v = '%s a rare' % secs(rare / dps) if rare / dps >= .1 else 'At once'
        how = '%s damage a second %s, against a normal monster\u2019s %s life at area level %d (a tier 15 waystone). A rare has %d times that life and a map boss about %d times, and juiced maps more again, so full marks are at %s.' % (
            num(dps), 'as against a boss, because the figure with no boss was not measured' if same else 'while mapping' + (' with ' + ', '.join(on) if on else ''), num(life), LEVEL, RARE, BOSS, big(float('%.1g' % (life * KILL_TOP))))
        if used: how = 'With %s, which clears better than your main skill: ' % main + how[0].lower() + how[1:]
        part('kill', kill_score(dps / life), v, how, 'estimate' if on or same or used else 'measured')
    pk = base.get('pack')
    if pk:
        area, r = pk.get('area') or 0, pk.get('radius') or 0; guess = bool(area and not r); proj = max(pk.get('proj') or 0, 1)
        bits = (['%d minions' % pk['count']] if (pk.get('count') or 0) > 1 else []) + (['%s metre radius' % num(r)] if r else ['An area'] if area else []) + (['%d projectiles' % proj] if proj > 1 else [])
        bits += ['%s %d' % (w, pk[k]) for k, w in (('chain', 'chains'), ('pierce', 'pierces'), ('fork', 'forks')) if pk.get(k)]
        v = ', '.join(bits) or 'One enemy at a time'; v = v[0].upper() + v[1:]
        part('reach', log_score(cover(pk, extra), 1, 8), v, ('What one attack of each %s covers%s.' if pk.get('count') else 'What one use of %s covers%s.') % (main or 'your main skill', ', with its size guessed from its area bonus' if guess else ', from its own figures without your bonuses' if pk.get('count') else '')
             + (' What explodes on a kill takes about %s more with it.' % num(extra) if K else '') + ' An estimate, not a measurement of clear speed.', 'estimate')
    mv = base.get('move') if base.get('move') is not None else kpis.get('move_pct')
    if mv is not None:
        tv = travel(xml)
        part('speed', saved(mv + (TRAVEL_EQ if tv else 0)) / saved(SPEED_TOP) * 100, '%s%s%% movement speed' % ('+' if mv > 0 else '', num(mv) if mv >= 0 else '-' + num(-mv)) + (', ' + tv[0] if tv else ''),
             'How much of the time between packs your movement speed saves. Boots give up to 35%%, which is 60 of the 100; full marks at %d%%.' % SPEED_TOP
             + (' %s counts as about %d%% more.' % (tv[0], TRAVEL_EQ) if tv else ' A travel skill such as Blink would count as about %d%% more.' % TRAVEL_EQ) + ' Sprinting is not counted.', 'estimate' if tv else 'measured')
    D = sorted([d for d in defence or [] if isinstance(d.get('max_hit'), (int, float)) and d['max_hit'] > 0], key=lambda d: d['max_hit'])
    if D: part('safe', log_score(D[0]['max_hit'] / hit, 3, 40), '%s hit of %s' % (D[0]['type'], num(D[0]['max_hit'])), 'The biggest hit you survive of your weakest type, against a normal monster\u2019s base hit of %s at that level. A resistance under its cap shows up here.' % num(hit))
    out = {'v': 2, 'level': LEVEL, 'parts': P, 'on': on, 'watch': [], 'kills': [{'name': k['name'], 'how': k['how'], 'extra': k['extra']} for k in K]}
    lack = [k for k in C.get('kills') or [] if 'needs' in k]
    out['also'] = [h for h in heralds(xml) if h not in [k['name'] for k in K + lack]] + ['%s%s' % (k['name'], ' (needs %s)' % k['needs'] if k['needs'] else '') for k in lack]
    if used: out['with'] = main
    m = base.get('mana')
    if m and len(m) > 2 and m[2] is False: out['watch'].append('Mana runs out: %s a second comes back and %s is spent.' % (num(m[0]), num(m[1])))
    if not any(p['key'] == 'kill' for p in P): return out   # no damage figure: the parts say what is known, and there is no score
    w = sum(p['weight'] for p in P); out['score'] = round(sum(p['score'] * p['weight'] for p in P) / w)
    out['word'] = next(t for n, t in WORDS if out['score'] >= n); out['dps'] = round(dps)
    out['weakest'] = min(P, key=lambda p: (p['score'], -p['weight']))['key']
    return out

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    for k in ('measured', 'whatif', 'conditions', 'doc', 'build', 'rotation', 'out'): ap.add_argument('--' + k, required=k == 'measured')
    A = ap.parse_args(); rd = lambda p, d: json.load(open(p, encoding='utf-8')) if p and os.path.exists(p) else d
    det = (rd(A.doc, {}).get('analysis') or {}).get('detail') or {}
    o = build(rd(A.measured, {}).get('base'), rd(A.whatif, det.get('whatif')), rd(A.conditions, det.get('conditions')), det.get('kpis'), det.get('defence'),
              open(A.build, encoding='utf-8', errors='replace').read() if A.build else None, (det.get('rotation') or {}).get('main'), clears=rd(A.rotation, {}).get('clears'))
    if A.out: json.dump(o, open(A.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(o, ensure_ascii=False, indent=1))
