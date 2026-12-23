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
a = ap.parse_args()

def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); c += '=' * (-len(c) % 4)
    return zlib.decompress(base64.b64decode(c)).decode('utf-8', 'replace')

def norm_item(t):
    ls = [l.strip() for l in html.unescape(t).split('\n') if l.strip()]
    return '\n'.join(sorted(l for l in ls if not re.match(r'(Unique ID|UniqueID|Item Level|Quality|LevelReq):', l)))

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
    tree = [t.group(1) for t in tree if t] + sorted(re.findall(r'<WeaponSet\d[^>]*? nodes="[^"]*"', x)) + sorted(re.findall(r'<Override [^>]*>', x))
    b = re.search(r'<Build [^>]*>', x); b = b.group(0) if b else ''
    g = lambda k: (re.search(r'%s="([^"]*)"' % k, b) or [None, ''])[1]
    sk = re.search(r'<Skills[^>]*>(.*?)</Skills>', x, re.S)
    gems = sorted(re.sub(r'\s+', ' ', m) for m in re.findall(r'<Gem [^>]*>', sk.group(1) if sk else ''))
    groups = sorted(re.sub(r'\s+', ' ', m) for m in re.findall(r'<Skill [^>]*>', sk.group(1) if sk else ''))
    main = re.search(r'mainSocketGroup="(\d+)"', b)
    return {'slots': slots, 'tree': tree, 'level': g('level'), 'cls': g('className'), 'asc': g('ascendClassName'),
            'gems': gems, 'groups': groups, 'main': main.group(1) if main else '', 'config': re.search(r'<Config[^>]*>.*?</Config>', x, re.S)}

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
        ch = sorted(s for s in set(old['slots']) | set(new['slots']) if old['slots'].get(s) != new['slots'].get(s))
        if ch: add('gear', 'items changed in ' + ', '.join(ch)); out['slots'] = ch
        if len(ch) > max(4, len(new['slots']) * 0.4): out['slots'] = []; out['reasons']['gear'] += ' (most of the gear: every slot)'
        if a.budget is not None and a.prev_budget is not None and a.budget != a.prev_budget:
            add('gear', 'budget changed from %g to %g divine (every slot)' % (a.prev_budget, a.budget)); out['slots'] = []
        if old['tree'] != new['tree']: add('passives', 'passive tree changed')
        if old['level'] != new['level']: add('passives', 'level %s to %s' % (old['level'], new['level']))
        if old['gems'] != new['gems'] or old['groups'] != new['groups']: add('skills', 'skill gems or supports changed')
        cfg_old, cfg_new = old['config'], new['config']
        if (a.config_hash and a.prev_config_hash and a.config_hash != a.prev_config_hash) or \
           ((cfg_old.group(0) if cfg_old else '') != (cfg_new.group(0) if cfg_new else '')):
            add('bosses', 'config changed')
        if out['sections'] and a.risks_age_days is not None and a.risks_age_days >= 7:
            add('risks', 'last checked %d days ago' % a.risks_age_days)
        if not out['sections']: out['unchanged'] = True
if a.out: json.dump(out, open(a.out, 'w', encoding='utf-8'), indent=1)
print(json.dumps(out))
