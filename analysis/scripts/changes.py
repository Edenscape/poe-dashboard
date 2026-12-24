#!/usr/bin/env python3
"""changes.py --code-file code.txt [--prev-code-file prev.txt] [--config-hash H --prev-config-hash H]
                 [--budget N --prev-budget N] [--risks-age-days N] [--out changes.json]
Smart refresh: compares the build code with the one the last analysis measured and says which sections to rerun and
which gear slots changed. Prints one JSON line (and writes --out):
 {"sections": [...], "slots": [...], "reasons": {section: why}, "full": bool, "unchanged": bool}
 - no previous code, a different class or ascendancy, or a new main skill: everything (full)
 - an item changed (any weapon set): gear, for those slots only; the budget changed: gear, every slot
 - passives, ascendancy, weapon-set points or level changed: passives
 - skill gems or supports changed: skills
 - the config changed: bosses (boss checks and the what-ifs)
 - risks: with any other change, when its saved results are older than 7 days (--risks-age-days from the doc's
   analysis.sections_at.risks)
Overview is always rerun and is not listed. Section names match run_modules.py's SECTIONS. Works on any OS."""
import argparse, base64, json, re, zlib, html
ap = argparse.ArgumentParser()
ap.add_argument('--code-file', required=True); ap.add_argument('--prev-code-file')
ap.add_argument('--config-hash', default=''); ap.add_argument('--prev-config-hash', default='')
def div(v):   # an analysis may have saved its budget in words ("260 divine, from the dashboard budget setting")
    m = re.search(r'\d[\d,]*(?:\.\d+)?', str(v)); return float(m.group(0).replace(',', '')) if m else None
ap.add_argument('--budget', type=div); ap.add_argument('--prev-budget', type=div)
ap.add_argument('--risks-age-days', type=float); ap.add_argument('--out')
ap.add_argument('--tree', help="PoB's tree.json: leaves the campaign quest passives out of the comparison")
a = ap.parse_args()
QUEST = set()
if a.tree: QUEST = {k for k, n in json.load(open(a.tree, encoding='utf-8')).get('nodes', {}).items() if n.get('isFreeAllocate')}

def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); c += '=' * (-len(c) % 4)
    return zlib.decompress(base64.b64decode(c)).decode('utf-8', 'replace')

# The same item reads differently in a code from the game ("+40% to Cold Resistance") and one saved from Path of Building
# ("{tags:..}{suffix}{range:1}+(36-40)% to Cold Resistance"): compare what the lines say, not how they are written.
META = re.compile(r'(Unique ID|UniqueID|Item Level|Quality|LevelReq|Implicits|Crafted|Prefix|Suffix|Catalyst|CatalystQuality|Charm Slots|Armour|Evasion|Energy Shield|Runic Ward|Sockets|Selected Variant|Variant|Base ID|Rare Name Word IDs|Rarity): |<')
def norm_item(t):
    out, sums = [], {}
    for l in (l.strip() for l in html.unescape(t).split('\n')):
        if not l or META.match(l): continue
        m = re.search(r'\{range:([^}]*)\}', l); rs = [float(v) for v in m.group(1).split(',') if v] if m else []
        l = re.sub(r'\{[^}]*\}', '', l); n = [0]
        def roll(q):
            r = (rs or [0.5])[min(n[0], max(0, len(rs) - 1))]; n[0] += 1; lo, hi = float(q.group(1)), float(q.group(2)); v = lo + (hi - lo) * r
            return str(v if '.' in q.group(0) else int(v + 0.5))
        l = re.sub(r'\((-?[\d.]+)-(-?[\d.]+)\)', roll, l)
        nums = [int(float(v)) for v in re.findall(r'\d+(?:\.\d+)?', l)]; key = re.sub(r'^\+', '', re.sub(r'\d+(?:\.\d+)?', '#', l))
        if nums: sums[key] = [x + y for x, y in zip(sums[key], nums)] if key in sums else nums   # 36% and 96% on two lines is 132%
        else: out.append(l)
    return '\n'.join(sorted(out) + sorted('%s %s' % kv for kv in sums.items()))

def parse(x):
    items = {m.group(1): norm_item(m.group(2)) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    slots = {}
    for s in re.finditer(r'<ItemSet [^>]*id="(\d+)"[^>]*>(.*?)</ItemSet>', x, re.S):
        for t in re.finditer(r'<Slot [^>]*>', s.group(2)):
            n, i = re.search(r'name="([^"]*)"', t.group(0)), re.search(r'itemId="(\d+)"', t.group(0))
            if n and not re.match(r'(Arm|Leg) \d', n.group(1)):
                slots.setdefault(html.unescape(n.group(1)), set()).add(items.get(i.group(1), '') if i and i.group(1) != '0' else '')
    spec = re.search(r'<Spec [^>]*>', x); spec = spec.group(0) if spec else ''
    tree = [re.search(r'%s="([^"]*)"' % k, spec) for k in ('nodes', 'masteryEffects', 'ascendClassId', 'classId')]
    tree = [t.group(1) for t in tree if t]
    if tree: tree[0] = ','.join(sorted(n for n in tree[0].split(',') if n and n not in QUEST))  # campaign rewards are missing from game exports
    tree = tree + sorted(re.findall(r'<WeaponSet\d[^>]*? nodes="[^"]*"', x)) + sorted(re.findall(r'<Override [^>]*>', x))
    b = re.search(r'<Build [^>]*>', x); b = b.group(0) if b else ''
    g = lambda k: (re.search(r'%s="([^"]*)"' % k, b) or [None, ''])[1]
    sk = re.search(r'<Skills[^>]*>(.*?)</Skills>', x, re.S)
    at = lambda m, k: (re.search(r'\b%s="([^"]*)"' % k, m) or [None, ''])[1]
    mine = [m for m in re.finditer(r'(<Skill [^>]*>)(.*?)</Skill>', sk.group(1) if sk else '', re.S) if not re.search(r'source="|nameSpec="Blood of the Arena"', m.group(0))]   # not the ones items and passives grant
    gems = sorted(' '.join(at(g0, k) for k in ('nameSpec', 'level', 'quality', 'enabled')) for m in mine for g0 in re.findall(r'<Gem [^>]*>', m.group(2)))
    groups = sorted(at(m.group(1), 'enabled') + ' ' + ', '.join(re.findall(r'nameSpec="([^"]*)"', m.group(2))) for m in mine)
    main = re.search(r'mainSocketGroup="(\d+)"', b)
    return {'slots': slots, 'tree': tree, 'level': g('level'), 'cls': g('className'), 'asc': g('ascendClassName'),
            'gems': gems, 'groups': groups, 'main': main.group(1) if main else '', 'config': sorted(re.sub(r'\s+', ' ', i) for i in re.findall(r'<Input [^>]*>', x) if 'boolean="false"' not in i)}

new = parse(dec(open(a.code_file, encoding='utf-8').read()))
out = {'sections': [], 'slots': [], 'reasons': {}, 'full': False, 'unchanged': False}
ALL = ['gear', 'skills', 'passives', 'bosses', 'risks']
def add(sec, why):
    if sec not in out['sections']: out['sections'].append(sec)
    out['reasons'][sec] = (out['reasons'].get(sec, '') + '; ' if sec in out['reasons'] else '') + why

prev_code = open(a.prev_code_file, encoding='utf-8').read() if a.prev_code_file else ''
if not prev_code.strip():
    out.update(full=True, sections=ALL, reasons={'all': 'no earlier analysis to compare with'})
else:
    old = parse(dec(prev_code))
    if (old['cls'], old['asc']) != (new['cls'], new['asc']):
        out.update(full=True, sections=ALL, reasons={'all': 'class or ascendancy changed'})
    elif old['main'] != new['main']:
        out.update(full=True, sections=ALL, reasons={'all': 'main skill group changed'})
    else:
        ch = sorted(s for s in set(old['slots']) | set(new['slots']) if (old['slots'].get(s) or {''}) != (new['slots'].get(s) or {''}))
        if ch: add('gear', 'items changed in ' + ', '.join(ch)); out['slots'] = ch
        if len(ch) > max(4, len(new['slots']) * 0.4): out['slots'] = []; out['reasons']['gear'] += ' (most of the gear: every slot)'
        if a.budget is not None and a.prev_budget is not None and a.budget != a.prev_budget:
            add('gear', 'budget changed from %g to %g divine (every slot)' % (a.prev_budget, a.budget)); out['slots'] = []
        if old['tree'] != new['tree']: add('passives', 'passive tree changed')
        if old['level'] != new['level']: add('passives', 'level %s to %s' % (old['level'], new['level']))
        if set(old['gems']) != set(new['gems']) or set(old['groups']) != set(new['groups']): add('skills', 'skill gems or supports changed')
        cfg_old, cfg_new = old['config'], new['config']
        if (a.config_hash and a.prev_config_hash and a.config_hash != a.prev_config_hash) or \
           (not a.config_hash and cfg_old != cfg_new):
            add('bosses', 'config changed')
        if out['sections'] and a.risks_age_days is not None and a.risks_age_days >= 7:
            add('risks', 'last checked %d days ago' % a.risks_age_days)
        if not out['sections']: out['unchanged'] = True
if a.out: json.dump(out, open(a.out, 'w', encoding='utf-8'), indent=1)
print(json.dumps(out))
