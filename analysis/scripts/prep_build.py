"""prep_build.py: turn a dashboard PoB code (or XML) into an XML this poe2brain/PoB version reads correctly, and prove it
gives stable numbers.

usage: prep_build.py --poe2 <poe2> --out <dir> (--code-file <file> | --xml <file>) [--prev-code-file <file>] [--skill-group N] [--buffs-off "A,B"]

Writes <dir>/build.xml and <dir>/prep.json (fixes applied, quest keys it could not read, the drift test, the load stats).
Fixes, each applied only when the export needs it (newer PoB exports, from about Dec 2026):
  * coin slots named "Coin 1/2" are renamed to "Prospero's Coin 1/2" (otherwise the coins' stats are ignored)
  * "{stats:{...}}" metadata tags and "Prefix:/Suffix:" affix-id lines are removed (text lines carry the stats)
  * "Rune: X" socket lines are removed when the item already lists its rune mod lines ({rune} tags): this PoB version
    re-adds socketed runes on every recalculation, so DPS and EHP drift upward with each module call
  * quest choices saved under the new keys (questG4_..., questTattoo..., etc.) are unreadable here; if the previous code
    is given, its questAct... choices are carried over (they are the player's; fixed rewards stay at PoB's default, taken),
    otherwise they are listed for the user
Then the drift test: fresh load, audit, every worn item swapped once (gear_lines.py --touch), audit again on the same slot. Any change over 0.5% means some
item still re-applies itself; stop and bisect items (replace one item at a time with a stable version) before measuring.
"""
import argparse, base64, json, re, subprocess, sys, time, zlib, os
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from fresh import exe, load_path
ap = argparse.ArgumentParser()
ap.add_argument('--poe2', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--code-file'); ap.add_argument('--xml'); ap.add_argument('--prev-code-file'); ap.add_argument('--skill-group')
ap.add_argument('--config-json', default='', help="the doc's config_json (JSON text, or @file): each key is written into the active ConfigSet")
ap.add_argument('--quest-nodes', default='', help="quest-reward passives to put on the tree, comma separated: node or node:variantEffect (the owner's are in data/team/analysis_own)")
ap.add_argument('--main-active', default='', help='which active skill of --skill-group is the main one (main_skill.py: a skill cast by Spellslinger or Cast on Critical)')
ap.add_argument('--no-check', action='store_true', help='only write build.xml: no load and no drift test (main_skill.py)')
ap.add_argument('--buffs-off', default='', help="Spirit buffs the player switched off on the dashboard (the doc's buffs_off), comma separated")
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); c += '=' * (-len(c) % 4)
    return zlib.decompress(base64.b64decode(c)).decode()
x = dec(open(a.code_file).read()) if a.code_file else open(a.xml).read()
fixes, unread = [], []
def only_active(x):
    """A code can hold several trees, item sets, skill sets and configs (one per act in many guides). Only the ones in use are kept: scripts that
    took the first set tested gear upgrades on items nobody wears, or stopped (27 Dec 2026, a Titan with five item sets)."""
    gone = 0
    for box, one, key in (('Items', 'ItemSet', 'activeItemSet'), ('Skills', 'SkillSet', 'activeSkillSet'), ('Config', 'ConfigSet', 'activeConfigSet'), ('Tree', 'Spec', 'activeSpec')):
        m = re.search(r'<%s\b[^>]*>' % box, x); e = x.find('</%s>' % box)
        if not m or e < m.end(): continue
        body = x[m.end():e]; L = list(re.finditer(r'<%s\b(?:[^>]*/>|[^>]*>.*?</%s>)' % (one, one), body, re.S))
        if len(L) < 2: continue
        k = re.search(key + r'="(\d+)"', m[0]); k = k[1] if k else '1'
        if one == 'Spec': keep = L[min(max(int(k), 1), len(L)) - 1]
        else: keep = next((i for i in L if re.search(r'\bid="%s"' % k, re.match(r'<[^>]*>', i[0])[0])), L[0])
        for i in reversed(L):
            if i is not keep: body = body[:i.start()] + body[i.end():]; gone += 1
        head = m[0]
        if one == 'Spec': head = re.sub(r'activeSpec="\d+"', 'activeSpec="1"', head)
        elif keep is L[0] and not re.search(r'\bid="%s"' % k, re.match(r'<[^>]*>', keep[0])[0]):
            i_ = re.search(r'\bid="(\d+)"', re.match(r'<[^>]*>', keep[0])[0]); head = re.sub(key + r'="\d+"', '%s="%s"' % (key, i_[1] if i_ else '1'), head)
        x = x[:m.start()] + head + body + x[e:]
    return x, gone
x, n = only_active(x)
if n: fixes.append('trees, item sets, skill sets and configs not in use left out (%d)' % n)
n = len(re.findall(r'<Slot name="Coin [12]"', x))
if n:
    x = re.sub(r'<Slot name="Coin ([12])"', r'<Slot name="Prospero&apos;s Coin \1"', x); fixes.append('coin slots renamed (%d)' % n)
x, n = re.subn(r'\{stats:\{[^{}]*\}\}', '', x)
if n: fixes.append('stats tags removed (%d)' % n)
def clean_item(m):
    body = m.group(2); lines = body.split('\n'); out = []; dropped = 0
    has_rune_lines = '{rune}' in body
    for l in lines:
        s = l.strip()
        if re.match(r'(Prefix|Suffix): ', s): dropped += 1; continue
        if has_rune_lines and s.startswith('Rune: '): dropped += 1; continue
        out.append(l)
    clean_item.n += dropped
    # Path of Building writes an apostrophe as &apos;, and every change to an item looks for its line with a plain one: on a real export no line with one could be swapped (31 Dec 2026)
    return m.group(1) + re.sub(r'&(?:apos|#39|#x27);', "'", '\n'.join(out)).replace('&quot;', '"') + m.group(3)
clean_item.n = 0
x = re.sub(r'(<Item id="\d+"[^>]*>)(.*?)(</Item>)', clean_item, x, flags=re.S)
if clean_item.n: fixes.append('affix-id and socketed-rune lines removed (%d)' % clean_item.n)
cfg = x[x.find('<Config'):x.find('</Config>')]
newq = [k for k in re.findall(r'<Input name="(quest[^"]*)"', cfg) if not k.startswith('questAct') and not k.startswith('questInterlude')]
if newq:
    carried = []
    if a.prev_code_file:
        xo = dec(open(a.prev_code_file).read()); co = xo[xo.find('<Config'):xo.find('</Config>')]
        # choices only (string inputs): a fixed reward the old file had off may have been taken since; PoB defaults those to on
        carried = [i for i in re.findall(r'<Input [^>]*?/>', co, re.S) if re.search(r'name="quest(Act|Interlude)', i) and ' string=' in i]
    if carried:
        i = x.index('<ConfigSet'); j = x.index('>', i) + 1
        x = x[:j] + '\n' + '\n'.join(carried) + x[j:]; fixes.append('quest choices carried over from the previous code (%d)' % len(carried))
    else:
        unread = newq
import html as _html
if a.quest_nodes:
    # exports without campaign quest rewards: put the player's picks on the tree as quest nodes (with their variant)
    qs = [q.strip() for q in a.quest_nodes.split(',') if q.strip()]
    m = re.search(r'(<Spec [^>]*?nodes=")([^"]*)(")', x); have = [i for i in m.group(2).split(',') if i]
    add_n = [q.split(':')[0] for q in qs if q.split(':')[0] not in have]
    x = x[:m.start(2)] + ','.join(have + add_n) + x[m.end(2):]
    ov = ''.join('\n\t\t\t\t<VariantOverride effectId="%s" nodeId="%s"/>' % (q.split(':')[1], q.split(':')[0]) for q in qs if ':' in q
                 and not re.search(r'VariantOverride effectId="\d+" nodeId="%s"' % q.split(':')[0], x))
    if ov:
        if '<Overrides>' in x: x = x.replace('<Overrides>', '<Overrides>' + ov, 1)
        else: x = x.replace('</Spec>', '<Overrides>' + ov + '\n</Overrides></Spec>', 1)
    if add_n: fixes.append('quest-reward passives put on the tree (%d)' % len(add_n))
if a.config_json:
    cj = a.config_json[1:] if a.config_json.startswith('@') else None
    cfgd = json.load(open(cj)) if cj else json.loads(a.config_json)
    if isinstance(cfgd, str): cfgd = json.loads(cfgd)
    am = re.search(r'activeConfigSet="(\d+)"', x); cid = am.group(1) if am else '1'
    i = x.find('<ConfigSet id="%s"' % cid); i = i if i >= 0 else x.find('<ConfigSet'); j = x.find('</ConfigSet>', i); cs = x[i:j]
    for k, v in cfgd.items():
        ek = _html.escape(k, quote=True)
        cs = re.sub(r'\s*<Input [^>]*name="%s"[^>]*/>' % re.escape(ek), '', cs)
        typ = 'boolean' if isinstance(v, bool) else 'number' if isinstance(v, (int, float)) else 'string'
        val = ('true' if v else 'false') if typ == 'boolean' else _html.escape(str(v), quote=True).replace('\n', '&#10;').replace('\t', '&#9;')
        cs = cs.replace('>', '>\n\t\t\t<Input name="%s" %s="%s"/>' % (ek, typ, val), 1)
    x = x[:i] + cs + x[j:]; fixes.append('config written into the build (%d settings)' % len(cfgd))
off = [b.strip() for b in a.buffs_off.split(',') if b.strip()]
if off:
    # the game's export cannot say which Spirit buffs are running, so the player marks them on the dashboard; a buff marked
    # off is switched off here (its whole gem group), so DPS, EHP and Spirit are measured without it.
    # build_all_on.xml keeps the build as exported, for the buffs' Spirit costs (weapon_sets.py).
    open(os.path.join(a.out, 'build_all_on.xml'), 'w').write(x)
    done = []
    def _off(m):
        names = re.findall(r'nameSpec="([^"]*)"', m.group(0))
        if names and names[0].replace('&apos;', "'") in off:
            done.append(names[0]); return m.group(0).replace('enabled="true"', 'enabled="false"')
        return m.group(0)
    x = re.sub(r'<Skill [^>]*>.*?</Skill>', _off, x, flags=re.S)
    fixes.append('Spirit buffs switched off as marked on the dashboard: ' + (', '.join(sorted(set(done))) or 'none found'))
    missing = [b for b in off if b not in {n.replace('&apos;', "'") for n in done}]
    if missing: fixes.append('marked off but not in this build: ' + ', '.join(missing))
if a.main_active.isdigit() and str(a.skill_group or '').isdigit():
    # the skill a trigger gem casts is the group's main one: Path of Building takes the first skill of a group unless told
    ms_ = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', x); st_ = (ms_ and re.search(r'<SkillSet [^>]*id="%s"[^>]*>' % ms_[1], x)) or re.search(r'<SkillSet[^>]*>', x)
    if st_:
        L_ = list(re.finditer(r'<Skill ([^>]*)>', x[st_.end():x.index('</SkillSet>', st_.end())]))
        if 0 < int(a.skill_group) <= len(L_):
            m_ = L_[int(a.skill_group) - 1]; h_ = m_[0]
            for k_ in ('mainActiveSkill', 'mainActiveSkillCalcs'):
                h_ = re.sub(r'\b%s="[^"]*"' % k_, '%s="%s"' % (k_, a.main_active), h_) if re.search(r'\b%s="' % k_, h_) else h_[:-1] + ' %s="%s">' % (k_, a.main_active)
            if h_ != m_[0]: x = x[:st_.end() + m_.start()] + h_ + x[st_.end() + m_.end():]; fixes.append('main skill of group %s set to its skill number %s' % (a.skill_group, a.main_active))
open(os.path.join(a.out, 'build.xml'), 'w').write(x)
if a.no_check: sys.exit(0)

def audit(slot):
    d = json.loads(subprocess.run([exe(a.poe2), 'pob', 'audit', '--slot', slot, '--json', '--full'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300).stdout)
    s = d['sustainable_pinnacle_stats']; return round(d['raw_stats']['effective_dps']), round(s['effective_dps']), round(s['total_ehp'])
here = os.path.dirname(os.path.abspath(__file__)); slot = 'prep' + str(time.time_ns())[-8:]
subprocess.run([sys.executable, '-X', 'utf8', os.path.join(here, 'fresh.py'), a.poe2, os.path.join(a.out, 'build.xml'), slot] + ([a.skill_group] if a.skill_group else []), check=True)
L = json.load(open(load_path(slot), encoding='utf-8'))
first = audit(slot)
P_ = exe(a.poe2); PY_ = os.path.join(os.path.dirname(P_), 'python.exe' if os.name == 'nt' else 'python')
stir = subprocess.run([PY_, '-X', 'utf8', os.path.join(here, 'gear_lines.py'), '--slot', slot, '--touch'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
second = audit(slot); tested = stir.returncode == 0   # when the swaps fail, the second audit proves nothing: say so
if not tested: print('the drift test could not swap the items: ' + (stir.stderr or stir.stdout or '')[-300:], file=sys.stderr)
drift = max(abs(b / f - 1) * 100 for f, b in zip(first, second) if f)
rep = {'fixes': fixes, 'quest_keys_unread': unread, 'drift_pct': round(drift, 2), 'stable': drift < 0.5, 'drift_tested': tested, 'audit_first': first, 'audit_after_swaps': second,
       'skill_groups': L.get('skill_groups'),
       'load': {k: L.get(k) for k in ('class_name', 'ascendancy_name', 'level', 'main_skill', 'combined_dps', 'life', 'energy_shield', 'total_ehp', 'str_total', 'req_str', 'dex_total', 'req_dex', 'int_total', 'req_int', 'spirit_total', 'spirit_reserved')}}
json.dump(rep, open(os.path.join(a.out, 'prep.json'), 'w'), indent=1)
print(json.dumps({k: rep[k] for k in ('fixes', 'quest_keys_unread', 'drift_pct', 'stable', 'drift_tested', 'audit_first')}))
if not rep['stable']: sys.exit('UNSTABLE: numbers drift %.1f%% between calls; bisect items before measuring anything' % drift)
