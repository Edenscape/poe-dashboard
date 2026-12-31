#!/usr/bin/env python3
"""bench_worker.py: one Path of Building process that stays open and measures builds for bench.py.

usage: <poe2brain python> bench_worker.py [--group 7]
stdin: one JSON line per build {"i", "xml": path, "kind": "audit" | "load", "keep": [flags], "group": 7}; stdout: {"i", "r": {...}} or {"i", "err"}.
A new engine per measurement costs about 5 seconds; this one starts once. Each build gets its own slot and a unique comment
line, and the slot is dropped afterwards, so no measurement shares state with another. poe2brain's "what if your Vaal limbs
are lost" simulation is skipped: it doubles the time and changes no number used here."""
import argparse, html, json, os, random, re, sys, time
os.environ.update(POE2BRAIN_NO_UPDATE_CHECK='1', POE2BRAIN_NO_AUTO_UPDATE='1'); os.environ.pop('POE2BRAIN_POB_SOCKET', None)
ap = argparse.ArgumentParser(); ap.add_argument('--group', type=int); a = ap.parse_args()
OUT = sys.stdout; sys.stdout = sys.stderr   # nothing else may write to the answer stream
from poe2brain.mcp.common import get_build_service
from poe2brain.pob import audit as A
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'quick'))
svc = get_build_service(); real = getattr(A, '_simulate_vaal_limb_death_loss', None)
def blank(service, *x, **k):   # what the real one returns when it cannot measure
    call = service.bridge.call
    def refuse(*x, **k): raise ValueError('skipped')
    service.bridge.call = refuse
    try: return real(service, *x, **k)
    finally: service.bridge.call = call
if real: A._simulate_vaal_limb_death_loss = blank
try:
    import pathlib, quickpob; from poe2brain.pob import bridge as BR   # the engine without the parts nobody reads here (quick/quickpob.py)
    svc.bridge.bridge_lua_path = pathlib.Path(quickpob.path(getattr(BR, 'ORIGINAL_LUA', BR.BRIDGE_LUA_PATH), quick=True))
except Exception: pass
OPEN = {}   # the build that small questions are asked of: loaded once, then only its custom modifiers change
def more(sl):
    """what the plan weighs beside EHP (defence.py) and the audit does not carry: thresholds, leech and energy shield regeneration, from
    Path of Building's own output. One call of a few milliseconds"""
    try: o = svc.bridge.call('get_build_summary', {'slot': sl, 'includeItemRaw': False}).get('stats') or {}
    except Exception: return {}
    f = lambda k: round(float(o[k]), 1) if isinstance(o.get(k), (int, float)) and not isinstance(o.get(k), bool) else None
    return {'stun': f('StunThreshold'), 'ail': f('AilmentThreshold'), 'leech': f('LifeLeechGainRate') or 0, 'esregen': f('EnergyShieldRegenRecovery') or 0,
            'over': {k: round(f(k.capitalize() + 'ResistOverCap') or 0) for k in ('fire', 'cold', 'lightning')}}   # what a resistance has to spare
def answer(au, sl=None):
    w, s = au.raw_stats, au.sustainable_pinnacle_stats; g = lambda k: getattr(w, k)
    return {'hits': {t: getattr(s, k + '_max_hit', None) for t, k in (('physical', 'phys'), ('fire', 'fire'), ('cold', 'cold'), ('lightning', 'lightning'), ('chaos', 'chaos'))}, **(more(sl) if sl else {}),
            'sheet': round(w.effective_dps), 'sus': round(s.effective_dps), 'ehp': round(s.total_ehp), 'phys': getattr(s, 'phys_max_hit', None),
            'life': g('life'), 'es': g('energy_shield'), 'attrs': {k: [g(k + '_total'), g('req_' + k)] for k in ('str', 'dex', 'int')},
            'res': {k: g(k + '_resist') for k in ('fire', 'cold', 'lightning', 'chaos')}, 'spirit': [g('spirit_reserved'), g('spirit_total')],
            'mana': [round(getattr(w, 'mana_regen', 0) or 0, 1), round(getattr(w, 'mana_per_second_cost', 0) or 0, 1), getattr(w, 'mana_sustainable', True) is not False], 'move': round(((getattr(w, 'movement_speed_mod', 1) or 1) - 1) * 100, 1), 'regen': [round(getattr(w, 'life_regen', 0) or 0), round(getattr(w, 'es_recharge', 0) or 0)],
            'sus_exact': s.effective_dps, 'ehp_exact': s.total_ehp}
def packs(sl, grp):
    """how much of a pack one use of the main skill reaches, from Path of Building's own output: area, projectiles, chains, pierces and forks"""
    o = {}
    try:
        for k in ('AreaOfEffect', 'Count', 'ChainMax'):   # AreaOfEffect: the bonus and, for a skill with an area, its radius
            for y in svc.bridge.call('calc_breakdown', dict({'slot': sl, 'query': k, 'limit': 1}, **({'skillGroup': grp} if grp else {}))).get('matchedOutputs') or []: o[y['key']] = y['value']
        f = lambda k, d: float(o[k]) if isinstance(o.get(k), (int, float)) else d
        return {'area': f('AreaOfEffectMod', 0), 'proj': f('ProjectileCount', 0), 'chain': f('ChainMax', 0), 'pierce': f('PierceCount', 0), 'fork': f('ForkCountMax', 0), 'radius': round(f('AreaOfEffectRadiusMetres', 0), 2)}
    except Exception: return None
def on_group(x, grp):
    """the build saved on the skill group being measured, so it is worked out once and not twice (quick/quickpob.py)"""
    return re.sub(r'(<Build [^>]*mainSocketGroup=")\d+"', lambda m: '%s%d"' % (m.group(1), grp), x, count=1) if grp and not os.environ.get('POB_TWICE') else x
def own_mods(x):
    """the custom modifiers a build has switched on, as one text"""
    c = re.search(r'activeConfigSet="([^"]*)"', x); m = re.search(r'<ConfigSet [^>]*id="%s"[^>]*?(/?)>(.*?)(?:</ConfigSet>|$)' % (c.group(1) if c else '1'), x, re.S)
    return '\n'.join(html.unescape(t) for a_, t in re.findall(r'<CustomModifierBlock ([^>]*)>(.*?)</CustomModifierBlock>', m.group(2) if m and not m.group(1) else '', re.S) if 'enabled="false"' not in a_)
def with_lines(x, grp, lines, keep):
    """what the build does with these lines added: no new load, so about a quarter of the time"""
    k = (x, grp); sl = 'lines%d' % os.getpid()
    if OPEN.get('k') != k:
        x = on_group(x, grp)
        OPEN.clear(); p = {'slot': sl, 'xml': x.replace('\n', '\n<!-- %d%d -->\n' % (time.time_ns(), random.randrange(1 << 30)), 1), 'name': sl}
        if grp: p['skillGroup'] = grp
        svc.bridge.call('load_build_xml', p); OPEN.update(k=k, mods=own_mods(x))
    try: svc.bridge.call('set_config', {'slot': sl, 'customMods': '\n'.join(t for t in (OPEN['mods'], lines) if t)}); return answer(svc.audit_build(slot=sl, keep=keep or None), sl)
    except Exception: OPEN.clear(); raise
OLD = []   # builds that are done with. Taking away the one that is open makes the engine load its first build again, 0.4 of the 1.0 seconds a measurement took (1 Jan 2027), so each goes once the next one is open
def clear_old(but=None):
    for s_ in [s_ for s_ in OLD if s_ != but]:
        OLD.remove(s_)
        try: svc.delete_slot(s_)
        except Exception: pass
for n, line in enumerate(sys.stdin):
    q = json.loads(line); sl = 'bw%d_%d' % (os.getpid(), n); grp = int(q.get('group') or a.group or 0) or None   # the main skill's group: each question may name its own
    try:
        t = open(q['xml'], encoding='utf-8', errors='replace').read().split('\n')
        x = '\n'.join(t[:1] + ['<!-- %d%d -->' % (time.time_ns(), random.randrange(1 << 30))] + t[1:])
        if q.get('lines'): r = with_lines(open(q['xml'], encoding='utf-8', errors='replace').read(), grp, q['lines'], q.get('keep'))
        elif q['kind'] == 'load':
            L = svc.load_build(x, slot=sl, skill_group=grp); r = {'dps': L.combined_dps, 'ehp': L.total_ehp}
        else:
            x = on_group(x, grp); p = {'slot': sl, 'xml': x, 'name': sl}
            if grp: p['skillGroup'] = grp
            svc.bridge.call('load_build_xml', p); clear_old()
            r = answer(svc.audit_build(slot=sl, keep=q.get('keep') or None), sl)
            r['pack'] = packs(sl, grp)
            if not r['mana'][2]:   # Mana that comes back by leech counts as well: regeneration alone called a leeching build dry
                try:
                    for y in svc.bridge.call('calc_breakdown', dict({'slot': sl, 'query': 'ManaLeechGainRate', 'limit': 1}, **({'skillGroup': grp} if grp else {}))).get('matchedOutputs') or []:
                        if y['key'] == 'ManaLeechGainRate': r['mana'][0] = round(r['mana'][0] + float(y['value'] or 0), 1); r['mana'][2] = r['mana'][0] >= r['mana'][1]
                except Exception: pass
            if q.get('shock'):   # on a boss: [shock chance per hit %, hits a second, shock effect, seconds it lasts]
                try:
                    b = re.sub(r'<Input name="enemyIsBoss"[^>]*/>', '', x); b = re.sub(r'(<ConfigSet [^>]*[^/]>)', lambda m: m.group(1) + '<Input name="enemyIsBoss" string="Pinnacle"/>', b)
                    svc.bridge.call('load_build_xml', dict(p, slot=sl + 'b', xml=b, name=sl + 'b')); o = {}
                    for k in ('ShockChance', 'ShockDuration', 'ShockEffectMod', 'Speed'):
                        for y in svc.bridge.call('calc_breakdown', dict({'slot': sl + 'b', 'query': k, 'limit': 1}, **({'skillGroup': grp} if grp else {}))).get('matchedOutputs') or []: o[y['key']] = y['value']
                    r['shock'] = [round(float(o.get(k) or d), 3) for k, d in (('ShockChance', 0), ('Speed', 1), ('ShockEffectMod', 1), ('ShockDuration', 8))]
                except Exception: pass
                OLD.append(sl + 'b')
        ans = {'i': q['i'], 'r': r}
    except Exception as e: ans = {'i': q['i'], 'err': repr(e)[:400]}
    clear_old(OLD[-1] if OLD else None); OLD.append(sl)   # never more than a few are kept
    OUT.write(json.dumps(ans) + '\n'); OUT.flush()
