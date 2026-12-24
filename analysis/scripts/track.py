#!/usr/bin/env python3
"""track.py: the advice's track record. finish.py calls add(old analysis, new analysis, new plan, tree nodes).
Compares the build code the last analysis measured with this one, finds which of its upgrades the player took, and sets what they were
promised to give (their gains multiplied together) beside what boss DPS and EHP really did. Returns analysis.track, the last ten entries:
 {at, from, took: [{n, dps, ehp, own}], said: [dps, ehp], got: [dps, ehp], fair, why}
fair is true only when those upgrades are all that changed: same config, same main skill, no other item, gem or passive. Anything else is
shown on the page but not counted, and why says what else moved. own marks a rare the player chose for that slot, which never matches
the one the plan measured line for line, so it is shown but not counted. Levels and the campaign's free passives are ignored."""
import base64, html, json, re, zlib
def dec(c):
    c = c.strip().replace('-', '+').replace('_', '/'); return zlib.decompress(base64.b64decode(c + '=' * (-len(c) % 4))).decode('utf-8', 'replace')
def pct(v):
    m = re.search(r'([-+\u2212]?)\s*(\d[\d,]*(?:\.\d+)?)\s*%', str(v if v is not None else '')); return None if not m else float(m[2].replace(',', '')) * (-1 if m[1] in ('-', '\u2212') else 1)
def item(t):
    L = [l.strip() for l in html.unescape(t).split('\n') if l.strip()]; r = next((i for i, l in enumerate(L) if l.startswith('Rarity:')), 0)
    mods = sorted(re.sub(r'\{[^}]*\}', '', l) for l in L[r + 1:] if re.search(r'\d', l) and not re.match(r'(Unique ID|UniqueID|Item Level|LevelReq|Implicits|Quality|Sockets|Armour|Evasion|Energy Shield|Prefix|Suffix|Crafted|Catalyst|Selected Variant|Rare Name|Base ID|Radius|Limited to)', l))
    return {'rarity': L[r].split(':')[-1].strip().upper() if L else '', 'name': L[r + 1] if len(L) > r + 1 else '', 'mods': mods, 'raw': '{range:' in t}
def build(code):
    x = dec(code); items = {m[1]: item(m[2]) for m in re.finditer(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', x, re.S)}
    act = re.search(r'<Items [^>]*activeItemSet="(\d+)"', x); s = re.search(r'<ItemSet [^>]*id="%s"[^>]*>(.*?)</ItemSet>' % (act[1] if act else 1), x, re.S); slots = {}
    specs = re.findall(r'<Spec [^>]*>.*?</Spec>', x, re.S) or re.findall(r'<Spec [^>]*/?>', x); a = re.search(r'<Tree [^>]*activeSpec="(\d+)"', x); spec = specs[min(len(specs), int(a[1]) if a else 1) - 1] if specs else ''
    for t in re.findall(r'<Slot [^>]*>', s[1] if s else ''):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in items and not re.match(r'(Arm|Leg) \d', n[1]): slots[html.unescape(n[1])] = items[i[1]]
    for t in re.findall(r'<Socket [^>]*>', spec):
        n, i = re.search(r'nodeId="(\d+)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and i[1] in items: slots['Jewel ' + n[1]] = items[i[1]]
    m = re.search(r'\bnodes="([^"]*)"', spec); gems = {}
    for g in re.findall(r'<Gem [^>]*>', x):
        n = re.search(r'nameSpec="([^"]*)"', g); l = re.search(r'\blevel="(\d+)"', g)
        if n and n[1] and 'enabled="false"' not in g: gems.setdefault(html.unescape(n[1]), []).append(l[1] if l else '')
    return {'slots': slots, 'nodes': {int(n) for n in (m[1] if m else '').split(',') if n.strip().isdigit()}, 'gems': {k: sorted(v) for k, v in gems.items()}}
words = lambda t: re.sub(r'\s+', ' ', re.sub(r'[^a-z ]+', ' ', t.lower())).strip()
def like(name, it):   # the rare the player bought carries at least one of the mods the row asked for
    have = [words(m) for m in it['mods']]; want = [words(p) for p in re.split(r'\bwith\b|\band\b|[,;:]|\+(?=\d)', name)]
    return any(w == h or (len(w) > 9 and w in h) for w in want if len(w) > 5 for h in have)
def same(a, b): return a is b or bool(a and b and a['name'] == b['name'] and a['rarity'] == b['rarity'] and (a['mods'] == b['mods'] or a['raw'] != b['raw']))
def add(old, new, plan=None, nodes=None):
    past = [t for t in old.get('track') or [] if isinstance(t, dict)][-9:]; was = old.get('was') or {}; od = old.get('detail') or {}
    ups, k0, k1 = was.get('upgrades') or od.get('upgrades') or [], was.get('kpis') or od.get('kpis') or {}, (new.get('detail') or {}).get('kpis') or {}
    at = was.get('done_at') or old.get('done_at')
    if old.get('basic') or not (ups and k0.get('sustainable_dps') and k1.get('sustainable_dps') and old.get('code_analysed') and new.get('code_analysed')) or old['code_analysed'] == new['code_analysed'] or any(t.get('from') == at for t in past): return past
    A, B = build(old['code_analysed']), build(new['code_analysed'])
    free = {int(k) for k, v in (nodes or {}).items() if str(k).isdigit() and isinstance(v, dict) and v.get('isFreeAllocate')}
    slot = {s for s in set(A['slots']) | set(B['slots']) if not same(A['slots'].get(s), B['slots'].get(s))}
    put, cut = B['nodes'] - A['nodes'] - free, A['nodes'] - B['nodes'] - free; gem_in = {g for g in B['gems'] if g not in A['gems']}; gem_out = {g for g in A['gems'] if g not in B['gems']}
    took, other = [], []; n_slot, n_put, n_cut, n_gem = set(slot), set(put), set(cut), set(gem_in)
    for u in sorted(ups, key=lambda u: u.get('rank') or 99):
        name, s = str(u.get('upgrade') or ''), str(u.get('slot') or ''); hit = own = False; nd = u.get('nodes') or {}
        if u.get('cost') in ('Done', 'Keep', 'Skip'): continue
        if nd.get('add') or nd.get('drop'):
            want, lose = set(nd.get('add') or []) - A['nodes'], set(nd.get('drop') or []); hit = bool(want) and want <= n_put and lose <= cut
            if hit: n_put -= want; n_cut -= lose
        else:
            g = [g for g in n_gem if len(g) > 3 and g.lower() in name.lower()]
            if g: hit = True; n_gem -= set(g); [gem_out.discard(o) for o in list(gem_out) if o.lower() in name.lower()] or (gem_out and gem_out.pop())   # it took the place of one
            else:
                for q in sorted(n_slot):
                    it = B['slots'].get(q)
                    if not it: continue
                    if it['rarity'] == 'UNIQUE': hit = it['name'].lower() in name.lower()
                    elif it['rarity'] == 'RARE' and (q.lower() == s.lower() or (s.lower() == 'jewel' and q.startswith('Jewel'))) and re.match(r'(gear|cheap)$', str(u.get('cost')), re.I) and like(name, it): hit = own = True
                    if hit: n_slot.discard(q); break
        if hit: took.append({'n': name[:120], 'dps': pct(u.get('gain_dps')), 'ehp': pct(u.get('gain_ehp')), **({'own': True} if own else {})})
    if not took: return past
    if n_slot: other.append('new items in ' + ', '.join(sorted({re.sub(r'^Jewel \d+$', 'a jewel socket', s) for s in n_slot})[:4]))
    if n_put or n_cut: other.append('%d other passive%s changed' % (len(n_put | n_cut), '' if len(n_put | n_cut) == 1 else 's'))
    lv = [g for g in A['gems'] if g in B['gems'] and A['gems'][g] != B['gems'][g]]
    if n_gem or gem_out or lv: other.append('gems changed (%s)' % ', '.join(sorted(n_gem | gem_out | set(lv))[:3]))
    if old.get('config_hash') != new.get('config_hash') or sorted(old.get('buffs_off') or new.get('buffs_off') or []) != sorted(new.get('buffs_off') or []): other.append('the settings changed')
    p0 = old.get('plan') or {}
    if p0.get('skill_group') and (plan or {}).get('skill_group') and str(p0['skill_group']) != str(plan['skill_group']): other.append('a different main skill was measured')
    if any(t.get('own') for t in took): other.append('your own version of a rare never matches the one measured exactly')
    if any(t['dps'] is None and t['ehp'] is None for t in took): other.append('one of them was never scored')
    def total(k):
        v = [t[k] for t in took if t[k] is not None]; r = 1.0
        for x in v: r *= 1 + x / 100
        return round((r - 1) * 100, 1) if v else None
    ch = lambda k: round((k1[k] / k0[k] - 1) * 100, 1) if k0.get(k) and k1.get(k) else None
    return past + [{'at': new.get('done_at'), 'from': at, 'took': took[:12], 'said': [total('dps'), total('ehp')], 'got': [ch('sustainable_dps'), ch('ehp')], 'fair': not other, **({'why': '; '.join(other)} if other else {})}]
