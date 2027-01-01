#!/usr/bin/env python3
"""main_skill.py: which skill is the build's main one, by measuring instead of guessing.

usage: main_skill.py --poe2 <poe2> --tree <tree.json> --configopts <configopts.json> --code-file code.txt --out <dir>
                     [--want "<skill>"] [--last "<skill>"] [--config-json '<json>'|@file] [--prev-code-file prev.txt] [--buffs-off "A,B"]

--want: the player's own choice (the doc's main_pick): used when it names a damage skill in the build, nothing is measured.
Otherwise every damage skill with supports is loaded as the main one, with the combat conditions that skill makes by itself
switched on (conditions.py: a skill that spends Frenzy Charges does next to nothing without them), and the one that does the
most damage wins. Counting supports is not enough: two skills often have five each (Engage and Eviscerate, 24 Dec 2026).
Buffs, banners, cries, curses and auras (references/not_main_skills.json) and skills a tree, weapon or Thorns grants never count.
When another skill comes within 30% of the best, it is a close call: the one selected in Path of Building wins, then --last
(the skill the last analysis measured, so refreshes stay comparable), then the best. `close` says so: check it by reading the build.
Prints one JSON line {group, skill, how, close, selected, ranked: [{group, skill, supports, dps}]}. About 3 seconds a skill."""
import argparse, base64, html, json, os, re, subprocess, sys, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from fresh import fresh, load_path, tmp

def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')

HELD = {}   # group -> (gem, skill): a gem that is no damage skill itself but casts one put inside it (Demon Magus with Detonate Dead). Path of Building cannot score those

def candidates(xml):
    """(damage groups [{group, skill, names, supports}], the group selected in Path of Building)"""
    try: no = set(json.load(open(os.path.join(os.path.dirname(HERE), 'references', 'not_main_skills.json'), encoding='utf-8')))
    except Exception: no = set()
    sets = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', xml); body = xml
    if sets:
        m = re.search(r'<SkillSet [^>]*id="%s"[^>]*>(.*?)</SkillSet>' % sets.group(1), xml, re.S)
        if m: body = m.group(1)
    out = []; HELD.clear()
    for i, m in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', body, re.S), 1):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        gems = [g for g in (dict(re.findall(r'(\w+)="([^"]*)"', g)) for g in re.findall(r'<Gem ([^>]*)/?>', m.group(2))) if g.get('nameSpec')]
        act = [html.unescape(g['nameSpec']) for g in gems if 'Support' not in (g.get('skillId') or '') and 'SupportGem' not in (g.get('gemId') or '')]
        granted = a.get('source') or any('Ascendancy' in (g.get('gemId') or '') for g in gems[:1])
        inside = next((n for n in act[1:] if n not in no), None)
        if act and act[0] == 'Summon Squire': continue   # what is inside is his: measured here it would be the player using it, with the player's weapon
        if a.get('enabled') != 'false' and not granted and act and act[0] in no and inside: HELD[i] = (act[0], inside)
        # a skill that Spellslinger, Cast on Critical or another trigger gem casts: measured like any other, with that skill selected in its group.
        # The trigger gem may come from a weapon or amulet (source Item:...). Path of Building scores some (27 Dec 2026: Comet through
        # Spellslinger read 297 thousand, and the analysis had picked a 63 thousand skill beside it); one it cannot score reads 0 and drops out.
        if a.get('enabled') != 'false' and act and act[0] in no and inside and not str(a.get('source') or '').startswith(('Tree', 'Default', 'Thorns', 'Explode')):
            n_ = a.get('mainActiveSkill') or ''; k_ = int(n_) if n_.isdigit() and 1 < int(n_) <= len(act) and act[int(n_) - 1] not in no else act.index(inside) + 1
            out.append({'group': i, 'skill': act[k_ - 1], 'names': act, 'supports': len(gems) - len(act), 'via': act[0], 'main_active': k_}); continue
        if a.get('enabled') == 'false' or granted or not act or act[0] in no: continue
        out.append({'group': i, 'skill': act[0], 'names': act, 'supports': len(gems) - len(act)})
    sel = re.search(r'<Build [^>]*mainSocketGroup="(\d+)"', xml)
    return out, int(sel.group(1)) if sel else 0

def choose(ranked, selected, last):
    """ranked: best first. Returns (row, how, close)"""
    top = ranked[0]; near = [r for r in ranked if r['dps'] >= 0.7 * top['dps']]
    if len(near) < 2: return top, 'most damage', False
    for r in near:
        if r['group'] == selected: return r, 'selected in Path of Building', True
    for r in near:
        if last and r['skill'].lower() == last.lower(): return r, 'the same as last time', True
    return top, 'most damage', True

def main():
    ap = argparse.ArgumentParser()
    for k in ('--poe2', '--tree', '--configopts', '--code-file', '--out'): ap.add_argument(k, required=True)
    for k in ('--want', '--last', '--prev-code-file', '--buffs-off'): ap.add_argument(k, default='')
    ap.add_argument('--config-json', default='{}'); A = ap.parse_args()
    found, selected = candidates(dec(open(A.code_file, encoding='utf-8').read())); T0 = time.time()
    def done(r, how, close=False, ranked=()):
        held = None if r['group'] == selected or any(x['group'] == selected and x.get('dps') for x in ranked) else HELD.get(selected)
        print(json.dumps({'group': r['group'], 'skill': r['skill'], 'names': r.get('names') or [], 'via': r.get('via'), 'main_active': r.get('main_active'), 'how': how, 'close': close, 'selected': selected, 'held': held, 'ranked': list(ranked), 'seconds': round(time.time() - T0)}, ensure_ascii=False)); sys.exit(0)
    if A.want:
        for r in found:
            if A.want.strip().lower() in (n.lower() for n in r['names']): done(r, 'chosen by the player')
    if not found: done({'group': selected or 1, 'skill': ''}, 'no damage skill found')
    pool = sorted([r for r in found if r['supports']] or found, key=lambda r: -r['supports'])[:8]
    if len(pool) == 1: done(pool[0], 'the only damage skill')
    os.makedirs(A.out, exist_ok=True); py = [sys.executable, '-X', 'utf8']
    cfg = A.config_json if not A.config_json.startswith('@') else open(A.config_json[1:], encoding='utf-8').read()
    f = lambda n: os.path.join(A.out, n)
    def prep(cj, r=None):
        open(f('pick_config.json'), 'w', encoding='utf-8').write(cj)
        c = py + [os.path.join(HERE, 'prep_build.py'), '--poe2', A.poe2, '--out', A.out, '--code-file', A.code_file, '--config-json', '@' + f('pick_config.json'), '--no-check']
        if A.prev_code_file: c += ['--prev-code-file', A.prev_code_file]
        if A.buffs_off: c += ['--buffs-off', A.buffs_off]
        if r and r.get('main_active'): c += ['--skill-group', str(r['group']), '--main-active', str(r['main_active'])]
        subprocess.run(c, check=True, capture_output=True, text=True, encoding='utf-8', errors='replace')
    ranked = []
    for r in pool:
        g = str(r['group']); dps = 0; prep(cfg, r)
        c = subprocess.run(py + [os.path.join(HERE, 'conditions.py'), '--build', f('build.xml'), '--tree', A.tree, '--group', g, '--configopts', A.configopts, '--config-json', '@' + f('pick_config.json'),
                                 '--config-out', f('pick_with.json'), '--out', f('pick_conditions.json'), '--pick'], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if c.returncode == 0: prep(open(f('pick_with.json'), encoding='utf-8').read(), r)
        sl = 'pick%s_%s' % (g, str(time.time_ns())[-7:])
        try:
            fresh(A.poe2, f('build.xml'), sl, g); d = json.load(open(load_path(sl), encoding='utf-8')); dps = d.get('effective_dps') or d.get('combined_dps') or 0
        except Exception: pass
        for x in (load_path(sl), tmp('fresh_%s.xml' % sl)):
            try: os.remove(x)
            except OSError: pass
        ranked.append(dict(r, dps=round(dps)))
    ranked.sort(key=lambda r: (-r['dps'], -r['supports'], r['group']))
    if not ranked[0]['dps']: done(max(pool, key=lambda r: (r['supports'], r['group'] == selected)), 'most supports (no damage could be measured)', True, ranked)
    done(*choose(ranked, selected, A.last), ranked)

if __name__ == '__main__': main()
