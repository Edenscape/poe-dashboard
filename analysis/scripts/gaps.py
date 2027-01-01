#!/usr/bin/env python3
"""gaps.py: the parts of a build the upgrade list used to leave out (owner, 26 Dec 2026: "ensure things aren't left out next time").

Runes and soul cores, jewels, Spirit buffs, supports on the other skills, ascendancy choices, keystones, gem level and quality, item quality
and catalysts. autoplan.py imports it. Everything here only makes candidates and reads the build: autoplan.py measures them, in two rounds:
  first()   small questions ("what is this line worth here?") that tell which candidates are worth measuring whole
  second()  the candidates themselves, from the answers of the first round
AREAS is the list of everything an analysis should look at. One that nobody filled in is shown as not checked, never left out."""
import collections, html, itertools, math, os, re

AREAS = [('gear', 'Mods on your gear'), ('uniques', 'Unique items'), ('runes', 'Runes and soul cores'), ('quality', 'Item quality'), ('catalysts', 'Catalysts on rings and amulet'), ('anoint', 'Amulet anoint'), ('jewels', 'Jewels and jewel sockets'),
         ('supports', 'Supports on your main skill'), ('lineage', 'Lineage supports'), ('others', 'Supports on your other skills'), ('buffs', 'Spirit buffs'), ('gems', 'Gem levels and quality'),
         ('passives', 'Passive tree'), ('locked', 'Locked passives'), ('sets', 'Weapon set passives'), ('keystones', 'Keystones'), ('ascendancy', 'Ascendancy choices'), ('charms', 'Charms'), ('flasks', 'Flasks'),
         ('conditions', 'Rage, charges and other conditions'), ('swap', 'Weapons in your other sets'), ('unique_jewels', 'Other unique jewels'), ('corruption', 'Corrupting your items'), ('body', 'Body parts'), ('skills', 'Which skills you use'), ('top', 'What top players use')]
NUM = r'[+-]?\d+(?:\.\d+)?'
nums = lambda t: [float(v) for v in re.findall(r'\d+(?:\.\d+)?', t)]
clean = lambda l: html.unescape(re.sub(r'\{[^}]*\}', '', l)).strip()
shape = lambda t: re.sub(r'\d+(?:\.\d+)?', '#', clean(t)).strip().lower()
mid = lambda t, at=.5: re.sub(r'\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)', lambda m: ('%g' % (round(float(m[1]) + (float(m[2]) - float(m[1])) * at, 2) if '.' in m[1] + m[2] else round(float(m[1]) + (float(m[2]) - float(m[1])) * at))), t)
def times(line, n):
    """the line of n runes that say the same thing: Path of Building and the game show their sum"""
    return line if n == 1 else re.sub(r'\d+(?:\.\d+)?', lambda m: '%g' % (float(m[0]) * n), line)

# ---------- what a line is about, so a sword build is not asked about minions ----------
TOPICS = [r'minion', r'compan', r'totem', r'allies|ally', r'spell', r'\bcast', r'curse|hex', r'\bmark', r'\bbow|quiver|arrow', r'crossbow|bolt|grenade|ammunition', r'spear', r'quarterstaff|quarterstaves', r'\bmaces?\b', r'\baxes?\b', r'\bswords?\b', r'dagger',
          r'flail', r'\bwand', r'\bstaves|\bstaff\b', r'talisman|shapeshift', r'projectile', r'trap|hazard', r'offering|corpse', r'plant', r'herald', r'warcr', r'banner', r'block|shield\b(?! )', r'energy shield', r'aura|presence', r'poison', r'bleed', r'ignite|flammab|burning',
          r'freez|chill', r'electrocut', r'impale', r'parr', r'channel', r'\bmeta\b|invocation', r'remnant', r'sorcer|elemental skill', r'unarmed', r'darkness|shades?\b', r'sand disk|fissure|fragment', r'ambush', r'idol|bonded']
# lines a boss fight does not show, or that Path of Building does not count: asking what they are worth only costs time
DULL = re.compile(r'flask|charm|thorns|\bpin\b|threshold|on kill|per enemy killed|movement speed|recoup|experience|rarity|quantity of gold|area of effect|mana regen|mana leech|maximum mana on|knockback|\bmeta\b|transforms|upgrades a|destroys all|guard\b|glory|slowing|debuffs on you|\bon you\b|dodge roll|sprint|'
                  r'recently|shapeshift|warcry (speed|cooldown)|cooldown recovery|duration|arcane surge|to intelligence|to dexterity|to strength|\+\d+% to (fire|cold|lightning) resistance|all elemental resistances|requirement|light radius|pierce|combo|corrupted item|corrupting|command skill|stun buildup|break .*armour|armour break', re.I)
LOCAL = re.compile(r'damage|attack speed|critical|armour|evasion|energy shield|ward', re.I)
def about(line, words):
    """True unless the line is about something this build does not have"""
    t = line.lower(); return not any(re.search(p, t) and not re.search(p, words) for p in TOPICS)

# ---------- runes ----------
def runes(folder):
    """{(slot type): [{name, lines, bonded, unique, corrupted, level}]} from Path of Building's own list"""
    t = open(os.path.join(folder, 'ModRunes.lua'), encoding='utf-8', errors='replace').read(); out = collections.defaultdict(list)
    for m in re.finditer(r'\n\t\["((?:[^"\\]|\\.)+)"\] = \{(.*?)\n\t\},', t, re.S):
        for s in re.finditer(r'\n\t\t\["([^"]+)"\] = \{(.*?)\n\t\t\},', m[2] + '\n\t\t},', re.S):
            b = re.search(r'bonded = \{(.*?)\n\t+\},', s[2], re.S); head = s[2].replace(b[0], '') if b else s[2]
            L = re.findall(r'\n\t+"((?:[^"\\]|\\.)*)",', head)
            if L: out[s[1]].append({'name': m[1].replace("\\'", "'"), 'lines': [x.replace('\\n', '\n') for x in L], 'bonded': re.findall(r'\n\t+"((?:[^"\\]|\\.)*)",', b[1]) if b else [], 'unique': 'canSocketInUniqueItems = true' in s[2],
                                    'corrupted': 'canSocketInCorruptedSanctified = true' in s[2], 'local': 'localMod = true' in s[2], 'limit': int((re.search(r'limit = (\d+)', s[2]) or [0, 0])[1]), 'level': int((re.search(r'levelReq = (\d+)', s[2]) or [0, 0])[1])})
    return out
MARTIAL = {'one hand sword', 'two hand sword', 'one hand axe', 'two hand axe', 'one hand mace', 'two hand mace', 'warstaff', 'quarterstaff', 'bow', 'crossbow', 'spear', 'flail', 'dagger', 'claw', 'talisman'}
ARMOUR = {'helmet', 'body armour', 'gloves', 'boots', 'shield', 'targe', 'crest shield', 'tower shield', 'buckler', 'focus'}
def rune_types(typ):
    """the names Path of Building files a rune's effect under, for an item of this type (Item.lua, GetSocketedAugmentTypes)"""
    t = typ.lower()
    return [t, 'weapon'] if t in MARTIAL else [t, 'caster'] if t in ('wand', 'staff', 'sceptre') else [t, 'armour'] if t in ARMOUR else []
def rune_lines(it): return [l for l in it['lines'] if '{rune}' in l]
def sockets(it): return next((len(l.split(':', 1)[1].split()) for l in it['lines'] if l.startswith('Sockets:')), 0)
def total(rs, part):
    """the lines a set of runes shows: the same line twice is shown once, added up"""
    c = collections.OrderedDict()
    for r in rs:
        for l in r[part]: c.setdefault(shape(l), []).append(l)
    out = []
    for L in c.values():
        if len(L) == 1: out.append(L[0]); continue
        s = [sum(v) for v in zip(*map(nums, L))]; it = iter(s); out.append(re.sub(r'\d+(?:\.\d+)?', lambda m: '%g' % next(it), L[0]))
    return out
def augment(it):
    """how much more the runes in this item do: "60% increased effect of Socketed Augment Items" makes every number of theirs 1.6 times as big
    (rounded down). Without it the runes of such gloves and boots could not be told from their lines (27 Dec 2026)."""
    m = next((re.search(r'(\d+)% increased effect of Socketed (?:Augment )?Items', clean(l)) for l in it['lines'] if 'increased effect of Socketed' in l), None)
    return 1 + int(m[1]) / 100 if m else 1
def stronger(r, f):
    """a rune as it reads in an item that makes its runes stronger"""
    if f == 1 or r.get('_x') == f: return r
    up = lambda l: re.sub(r'\d+(?:\.\d+)?', lambda m: '%g' % int(float(m[0]) * f + 1e-6), l)
    return dict(r, lines=[up(l) for l in r['lines']], bonded=[up(l) for l in r.get('bonded') or []], _x=f)
def worn_runes(it, R):
    """the runes in an item, worked out from the lines they left on it; None when no set of runes gives those lines.
    A rune line can run over two lines of the item, and in an item that makes its runes stronger a number reads either as the rune has it or
    that much bigger (a time in seconds stays as it is), so both are taken (27 Dec 2026)."""
    n = sockets(it); have = [clean(l) for l in rune_lines(it)]; f = augment(it)
    if not n or not have: return []
    flat = lambda L: [p.strip() for l in L for p in l.split('\n') if p.strip()]
    key = lambda L: sorted((shape(l), tuple(nums(l))) for l in flat(L)); want = key(have); shapes = {w[0] for w in want}
    def same(got):
        got = key(got)
        return len(got) == len(want) and all(a[0] == b[0] and len(a[1]) == len(b[1]) and all(x == y or (f != 1 and x == int(y * f + 1e-6)) for x, y in zip(a[1], b[1])) for a, b in zip(want, got))
    pool = [r for r in R if {shape(l) for l in flat(r['lines'])} <= shapes]
    for k in range(1, n + 1):
        for c in sorted(itertools.combinations_with_replacement(pool, k), key=lambda c: len({r['name'] for r in c})):   # the same rune twice before two that add up to it
            bonded = ['Bonded: ' + b for b in total(c, 'bonded')]
            if same(total(c, 'lines') + bonded): return list(c)
            if key(l for l in have if not l.startswith('Bonded:')) and len(want) != len(key(total(c, 'lines'))): 
                w2 = want; want = key(l for l in have if not l.startswith('Bonded:'))
                ok = same(total(c, 'lines')); want = w2
                if ok: return list(c)
    return None

# ---------- the runes that turn a weapon's elements into one ----------
ALDUR = {'Passion of Aldur': 'Fire', 'Breath of Aldur': 'Cold', 'Ire of Aldur': 'Lightning', 'Betrayal of Aldur': 'Chaos'}   # the game's own text: every mod of the other elements becomes the equivalent one
def mod_texts(folder):
    """{mod id: its text with ranges} of the ordinary mods Path of Building knows (ids without the "_" some carry at the end)"""
    return {m[1].rstrip('_'): m[2] for m in re.finditer(r'\n\t\["(\w+)"\] = \{ type = "(?:Prefix|Suffix)", affix = "[^"]*", "([^"]+)", statOrder', open(os.path.join(folder, 'ModItem.lua'), encoding='utf-8', errors='replace').read())}
def twin(i, to, mods):
    """the id of the same mod, same tier, in another element, or None. Where the game keeps the Chaos ones apart they are called Converted..."""
    m = re.search('Fire|Cold|Lightning', i); j = m and i.replace(m[0], to, 1)
    return None if not m or m[0] == to else next((k for k in (['Converted' + j] if to == 'Chaos' else []) + [j] if k in mods), None)
def within(text, tmpl):
    """where between the lowest and the highest each number of a line sits in this mod's ranges, or None when it is not this mod"""
    if shape(re.sub(r'\(\d[\d.]*-[\d.]+\)', '1', tmpl)) != shape(text): return None
    R = [(float(a or c), float(b or c)) for a, b, c in re.findall(r'\(([\d.]+)-([\d.]+)\)|(\d+(?:\.\d+)?)', tmpl)]; V = nums(text)
    return [(v - a) / (b - a) if b > a else .5 for v, (a, b) in zip(V, R)] if len(V) == len(R) and all(a <= v <= b for v, (a, b) in zip(V, R)) else None
def converted(body, to, mods, two):
    """the text of an item after one of those runes, and what changed: [(old line, new line)]. A mod keeps its tier and how high it rolled in it (our own reading: the
    game's text only says "equivalent"). A line with no counterpart in the game's files stays as it is. two: a weapon for two hands, whose mods have their own tiers"""
    swaps = []; n = body
    for l in re.findall(r'\n([^\n]*)', body):
        if re.search(r'\{(?:rune|enchant|implicit)\}', l) or not re.search(r'\b(Fire|Cold|Lightning)\b', clean(l)): continue
        tmpl = re.search(r'\{range:([\d.,]+)\}', l) if '(' in clean(l) else None; best = None
        for i, t in mods.items():
            j = twin(i, to, mods)
            if not j or i.startswith('Local') and ('TwoHand' in i) != two: continue
            at = [float(tmpl[1].split(',')[0])] * 9 if tmpl and clean(l) == t else None if tmpl else within(clean(l), t)
            if at: best = (i, j, at)   # the last one that fits is the higher tier
        if not best:   # a lich's penetration: the same numbers for every element, Chaos included, under names that do not say so
            if re.match(r'Hits with this Weapon Penetrate [^%]*% (Fire|Cold|Lightning) Resistance$', clean(l)) and to + ' Resistance' not in l: new = re.sub('Fire|Cold|Lightning', to, l); new = new.replace('Hits with', 'Attacks with') if to == 'Chaos' else new; n = n.replace('\n' + l, '\n' + new, 1); swaps.append((clean(l), clean(new)))
            continue
        i, j, at = best; k = iter(at); new = re.sub(r'\(([\d.]+)-([\d.]+)\)|\d+(?:\.\d+)?', lambda m: '%d' % round(float(m[1]) + (float(m[2]) - float(m[1])) * next(k)) if m[1] else (next(k), m[0])[1], mods[j])
        line = re.sub(r'\{range:[^}]*\}', '', l[:len(l) - len(l.split('}')[-1])]); line = re.sub(r'\{tags:([^}]*)\}', lambda m: '{tags:%s}' % re.sub(r'\b(fire|cold|lightning)', to.lower(), m[1]), line) + new
        n = n.replace('\n' + l, '\n' + line, 1); n = re.sub(r'((?:Prefix|Suffix): (?:\{[^}]*\})*)' + i + r'_*(?=\n)', lambda m: m[1] + j, n, count=1); swaps.append((mid(clean(l), float(tmpl[1].split(',')[0])) if tmpl else clean(l), new))
    return n, swaps

# ---------- jewels ----------
JTAG = {'Ruby': 'strjewel', 'Emerald': 'dexjewel', 'Sapphire': 'intjewel'}
def jewel_mods(folder):
    t = open(os.path.join(folder, 'ModJewel.lua'), encoding='utf-8', errors='replace').read(); out = []
    for m in re.finditer(r'\n\t\["(\w+)"\] = \{ type = "(Prefix|Suffix)", affix = "[^"]*", ((?:"(?:[^"\\]|\\.)*", )+)statOrder.*?group = "([^"]*)", (?:families = \{([^}]*)\}, )?weightKey = \{ ([^}]*)\}, weightVal = \{ ([^}]*)\}', t):   # families since 31 Dec 2026: what two mods of one jewel cannot share
        w = dict(zip(re.findall(r'"([^"]+)"', m[6]), re.findall(r'\d+', m[7]))); on = [b for b, k in JTAG.items() if int(w.get(k) or 0) > 0]
        if on: out.append({'id': m[1], 'side': m[2], 'lines': re.findall(r'"((?:[^"\\]|\\.)*)"', m[3]), 'group': (re.findall(r'"([^"]+)"', m[5] or '') or [m[4]])[0], 'bases': on})
    return out
def best_jewel(mods, worth):
    """the rare jewel this build gains most from: two prefixes and two suffixes one base can really have"""
    best = None
    for base in JTAG:
        got = []
        for side in ('Prefix', 'Suffix'):
            seen = set()
            for v, m in sorted(((worth(m), m) for m in mods if m['side'] == side and base in m['bases']), key=lambda t: -t[0]):
                if v <= 0.05 or m['group'] in seen or len(seen) == 2: continue
                seen.add(m['group']); got.append((v, m))
        s = sum(v for v, _ in got)
        if got and (best is None or s > best[0]): best = (s, base, [m for _, m in got])
    return best
def jewel_text(base, mods, at=.5): return 'Rarity: RARE\nNew Jewel\n%s\nItem Level: 82\nImplicits: 0\n%s' % (base, '\n'.join(mid(l, at) for m in mods for l in m['lines']))

# ---------- catalysts ----------
CATALYSTS = {'Flesh': ('life',), 'Neural': ('mana',), 'Carapace': ('defences', 'armour', 'evasion', 'energy_shield'), "Uul-Netol's": ('physical',), "Xoph's": ('fire',), "Tul's": ('cold',), "Esh's": ('lightning',), "Chayula's": ('chaos',),
             'Reaver': ('attack',), 'Sibilant': ('caster',), 'Skittering': ('speed',), 'Adaptive': ('attribute',), 'Necrotic': ('minion',)}
def whole(worn, weights, parts, f=.85, most=14):
    """The search that weighs a whole item, for a gear step: every stat counts for what one point of it does for this build, and a
    piece has to score above the worn one. worn: [(stat, value)] of the piece's own lines; weights: {stat: (trade id, score per
    point, the most it rolls)}; parts: [(stat lost, its value, stat gained, its value)], the swap the step measured.
    The bar is the worn piece's score plus the share f of what the swap adds, so a piece that passes is worth about the step by
    another road. None when the weights see no gain in the swap. A sum is straight where the game is not: say so beside it."""
    w = lambda n: (weights.get(n) or (None, 0, None))[1]
    now = sum(w(n) * v for n, v in worn); aim = now + sum(w(b) * vb - w(a) * va for a, va, b, vb in parts)
    if aim <= now + 1e-9: return None
    must = {n for n, _ in worn} | {b for _, _, b, _ in parts}
    pool = sorted(((n, i, x, x * (m or 0)) for n, (i, x, m) in weights.items() if i and x > 0 and (n in must or (m and x * m >= .3))), key=lambda t: (t[0] not in must, -t[3]))[:most]
    seen, stats = set(), []
    for n, i, x, _ in pool:
        if i not in seen: seen.add(i); stats.append((i, round(x, 4)))
    return {'now': round(now, 2), 'aim': round(aim, 2), 'min': round(now + f * (aim - now), 2), 'stats': stats} if stats else None
def search(weights, worn, least, names, most=14):
    """whole() for a step that was measured as a whole item: the bar is what the least piece that beat the worn one scores, a little under it as
    rolls differ, and never what the worn one scores or less. least, worn: [(stat, value)]; names: the stats any of the measured pieces has"""
    w = lambda n: (weights.get(n) or (None, 0, None))[1]; now, aim = (sum(w(n) * v for n, v in L) for L in (worn, least)); must = names | {n for n, _ in worn}
    pool = sorted(((n, i, x, x * (m or 0)) for n, (i, x, m) in weights.items() if i and x > 0 and (n in must or (m and x * m >= .3))), key=lambda t: (t[0] not in must, -t[3]))[:most]; seen, stats = set(), []
    for n, i, x, _ in pool:
        if i not in seen: seen.add(i); stats.append((i, round(x, 4)))
    return {'now': round(now, 2), 'aim': round(aim, 2), 'min': round(max(aim * .95, now * 1.02), 2), 'stats': stats} if stats and aim > 0 else None
def res_floor(lines):
    """{element: resistance a replacement must bring}, from a piece's lines as [(text, {Missing<El>Resist: short of the cap without
    this line})]. What the piece gives above the cap is not asked for again; overcap is never called waste, it is just not required."""
    out = {}
    for el in ('Fire', 'Cold', 'Lightning', 'Chaos'):
        has = [(nums(t)[0], (rq or {}).get('Missing%sResist' % el) or 0) for t, rq in lines if nums(t) and re.search(r'Resistances?\b', t) and (re.search(r'\b%s\b' % el, t) or (el != 'Chaos' and 'all Elemental' in t))]
        if any(m > 0 for _, m in has): out[el.lower()] = int(max(0, sum(v for v, _ in has) - min(v - m for v, m in has if m > 0)))
    return {k: v for k, v in out.items() if v > 0}
def raised(it):
    """[(the line as it rolled, the line as the item reads)] for an item whose catalyst quality or "... Modifier magnitudes" line
    raises its other lines: rolled x (1 + quality on a line with the catalyst's tag + each magnitude line that names it), rounded
    down. Checked against the game on a ring with both (16 > 23, 35 > 44, 44 > 64). The page does the same in gmScale (live.js)."""
    L = [html.unescape(l) for l in it['lines']]; at = next((i for i, l in enumerate(L) if l.startswith('Implicits:')), None)
    if at is None: return []
    cat = next((l.split(':', 1)[1].strip() for l in L if l.startswith('Catalyst:')), None); q = next((nums(l)[0] for l in L if l.startswith('CatalystQuality:')), 20 if cat else 0)
    imp = int((nums(L[at]) or [0])[0]); rows = []
    for i, l in enumerate(L[at + 1:]):
        tg = ' '.join(re.findall(r'\{[^}]*\}', l)); r = re.search(r'\{range:([\d.]+)\}', tg); t = re.sub(r'\{[^}]*\}', '', l).strip()
        if not t or re.match(r'((Twice )?Corrupted|Mirrored|Unidentified|Split|Sanctified)$', t, re.I): continue
        if r: t = re.sub(r'\((-?[\d.]+)-(-?[\d.]+)\)', lambda g: '%g' % round(float(g.group(1)) + (float(g.group(2)) - float(g.group(1))) * float(r.group(1)), 2 if '.' in g.group(0) else 0), t)
        rows.append({'t': t, 'tags': ((re.search(r'\{tags:([^}]*)\}', tg) or ['', ''])[1]).split(','), 'imp': i < imp, 'skip': '{rune}' in tg or '{enchant}' in tg})
    mags = []
    for x in rows:
        m = re.match(r'(\d+(?:\.\d+)?)% (increased|reduced) (.*?) ?modifier magnitudes$', x['t'], re.I)
        if m and not x['skip']: w = m.group(3).lower().split(); mags.append((float(m.group(1)) / 100 * (-1 if m.group(2).lower() == 'reduced' else 1), 'explicit' in w, 'implicit' in w, ['defences' if t == 'defence' else t for t in w if t not in ('explicit', 'implicit')]))
    out = []
    for x in rows:
        if x['skip'] or re.search(r'to Level of|modifier magnitudes', x['t'], re.I): continue
        k = q / 100 if cat and any(t in x['tags'] for t in CATALYSTS.get(cat, ())) else 0
        k += sum(v for v, ex, im, tags in mags if not (ex and x['imp']) and not (im and not x['imp']) and all(t in x['tags'] for t in tags))
        if k:
            show = re.sub(r'\d+(?:\.\d+)?', lambda g: '%g' % (math.floor(float(g.group(0)) * (1 + k) * 100 + 1e-9) / 100 if '.' in g.group(0) else math.floor(float(g.group(0)) * (1 + k) + 1e-9)), x['t'])
            if show != x['t']: out.append((x['t'], show, x['imp']))
    return out
def catalysts(it):
    """[(name, item lines to change)]: 20% quality of each kind that lifts one of this item's own mods"""
    L = it['lines']; cat = next((l for l in L if l.startswith('Catalyst:')), None); q = next((l for l in L if l.startswith('CatalystQuality:')), None)
    if q and int(nums(q)[0]) >= 20 or it['corrupted']: return []
    tags = {t for l in L for t in ((re.search(r'\{tags:([^}]*)\}', l) or ['', ''])[1]).split(',') if t}; lv = next((l for l in L if l.startswith('Item Level:')), None); out = []
    for name, on in CATALYSTS.items():
        if not set(on) & tags: continue
        new = 'Catalyst: %s\nCatalystQuality: 20' % name
        if cat and q: out.append((name, [[cat, 'Catalyst: ' + name], [q, 'CatalystQuality: 20']]))
        elif not cat and lv: out.append((name, [[lv, new + '\n' + lv]]))
    return out

# ---------- skills ----------
def skill_groups(x):
    """[(number, attributes, body, start, end)] of the skill groups, numbered as Path of Building does"""
    m = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', x); s = (m and re.search(r'<SkillSet [^>]*id="%s"[^>]*>' % m[1], x)) or re.search(r'<SkillSet[^>]*>', x)
    if not s: return []
    e = x.index('</SkillSet>', s.end()); return [(i, g[1], g[2], s.end() + g.start(), s.end() + g.end()) for i, g in enumerate(re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', x[s.end():e], re.S), 1)]
def gem(body, i=0):   # its opening tag: a gem with several parts, such as Essence Drain, has the chosen one inside it and is no <Gem .../> (31 Dec 2026: the support behind it was taken for the main skill)
    g = re.findall(r'<Gem [^>]*>', body); return g[i] if len(g) > i else ''
attr = lambda tag, k: html.unescape((re.search(r'\b%s="([^"]*)"' % k, tag) or ['', ''])[1])
def main_gem(attrs, body):
    """The gem a group's damage comes from: the first one, unless Path of Building has another active skill of the group selected
    (mainActiveSkill). A skill cast by Spellslinger or Cast on Critical sits behind that gem, which has to stay first (27 Dec 2026)."""
    act = [g for g in re.findall(r'<Gem [^>]*/?>', body) if 'Support' not in attr(g, 'skillId') and 'SupportGem' not in attr(g, 'gemId')]
    n = attr('<a %s>' % attrs, 'mainActiveSkill')
    return act[int(n) - 1] if n.isdigit() and 1 < int(n) <= len(act) else act[0] if act else gem(body)
def gem_list(folder):
    """{name: {id, tags, weapons, tier, var, eff}} of Path of Building's gems"""
    t = open(os.path.join(folder, 'Gems.lua'), encoding='utf-8', errors='replace').read(); out = {}
    for m in re.finditer(r'\n\t\["(Metadata/Items/Gems/[^"]+)"\] = \{\s*name = "([^"]*)",(.*?)\n\t\}', t, re.S):
        f = lambda k: (re.search(r'%s = "([^"]*)"' % k, m[3]) or ['', ''])[1]
        out.setdefault(m[2], {'id': m[1], 'tags': f('tagString'), 'weapons': f('weaponRequirements'), 'tier': int((re.search(r'Tier = (\d+)', m[3]) or [0, 0])[1]), 'var': f('variantId'), 'eff': f('grantedEffectId'), 'support': 'support = true' in m[3],
                              'needs': {a: int((re.search(r'req%s = (\d+)' % a.capitalize(), m[3]) or [0, 0])[1]) for a in ('str', 'dex', 'int')}})
    return out
def gem_steps(folder):
    """what a gem asks for at each level: ({skill id: [character level at gem level 1, 2, ...]}, Path of Building's formula for an attribute)"""
    out = {}
    for f in sorted(os.listdir(os.path.join(folder, 'Skills'))) if os.path.isdir(os.path.join(folder, 'Skills')) else []:
        if f.startswith('act_') and f.endswith('.lua'):
            for p in open(os.path.join(folder, 'Skills', f), encoding='utf-8', errors='replace').read().split('\nskills["')[1:]:
                out[p[:p.index('"')]] = [int(n) for n in re.findall(r'\n\t\t\[\d+\] = \{[^\n]*?levelRequirement = (\d+)', p)]
    try: t = open(os.path.join(folder, '..', 'Modules', 'CalcTools.lua'), encoding='utf-8', errors='replace').read()
    except OSError: t = ''
    m = re.search(r'\( *([\d.]+) \+ \( level - ([\d.]+) \) \* ([\d.]+) *\) \* \( multi / 100 \) \^ ([\d.]+) *\) \+ (\d+)', t)
    return out, tuple(map(float, m.groups())) if m else None
def gem_need(share, level, formula):
    a, b, c, p, d = formula; n = int((a + (level - b) * c) * (share / 100) ** p + .5) + d if share else 0
    return n if n >= 8 else 0
def gem_level(g, steps, have, top, level=100):
    """(the highest level of this gem up to `top` that these attributes and this character level can use, what it asks for there, what `top` asks for). Level 0: none"""
    L, formula = steps[0].get(g['eff']) or [], steps[1]
    if not L or not formula: return top, {}, {}
    ask = lambda n: {a: gem_need(s, L[n - 1], formula) for a, s in g['needs'].items() if s}; top = min(top, len(L))
    n = next((n for n in range(top, 0, -1) if L[n - 1] <= (level or 100) and all(v <= have.get(a, v) for a, v in ask(n).items())), 0)
    return n, ask(n) if n else {}, ask(top)
UNHIT = re.compile(r"(haven.t|have not|not) been hit", re.I)
def unhit(stats):
    """a passive that does its good only while nothing has hit you, which a boss does not allow: everything else it says is for after a hit"""
    L = [str(s) for s in stats or []]; return any(UNHIT.search(s) and 'reduced' not in s for s in L) and all(UNHIT.search(s) or re.search(r'been hit recently', s, re.I) for s in L)
def gem_xml(name, g, level, quality=0):
    return '<Gem corruptLevel="0" count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" gemId="%s" level="%d" nameSpec="%s" quality="%d" skillId="%s" variantId="%s"/>' % (g['id'], level, html.escape(name, quote=True).replace('&#x27;', '&apos;'), quality, g['eff'], g['var'])
NOT_BUFF = re.compile(r'minion|companion|undead|command|trigger|meta|invocation|remnant|travel|\bpack\b|curse|mark', re.I)
def buffs(gems, sale, have, weapon):
    """the Spirit buffs a player can buy a gem for that could help a build by themselves: no minions, no triggers"""
    out = []
    for n, v in sale.items():
        g = gems.get(n)
        if v.get('k') != 'spirit' or not v.get('sp') or n in have or not g or not g['tier'] or NOT_BUFF.search(g['tags']): continue
        if g['weapons'] and 'Any Martial Weapon' not in g['weapons'] and not (weapon and any(w.strip().lower() == weapon.lower() or w.strip() == 'Any Melee Martial Weapon' and weapon.lower() in MARTIAL - {'bow', 'crossbow'} for w in g['weapons'].split(','))): continue
        if 'Any Martial Weapon' in g['weapons'] and weapon.lower() not in MARTIAL: continue
        out.append(n)
    return out

# ---------- ascendancy ----------
def choices(nodes, x, alloc):
    """[(what is changed, {alloc, dealloc, set} or {sub}, stats, name, old name, old stats)]: every pick the ascendancy lets you make differently"""
    out = []; name = lambda i: ' '.join((nodes[i].get('name') or '').split()); asc = {i: n for i, n in nodes.items() if n.get('ascendancyName')}; mine = {n['ascendancyName'] for i, n in asc.items() if i in alloc}
    asc = {i: n for i, n in asc.items() if n['ascendancyName'] in mine}
    ws = {int(i): int(k) for k, L in re.findall(r'<WeaponSet(\d)[^>]*? nodes="([^"]*)"', x) for i in L.split(',') if i}
    par = lambda i: {int(c['id']) for c in asc[i].get('connections') or []}
    for i, n in asc.items():
        if i not in alloc: continue
        if n.get('isMultipleChoiceOption'):
            for j, m in asc.items():
                if j not in alloc and m.get('isMultipleChoiceOption') and par(i) & par(j): out.append((i, {'alloc': [j], 'dealloc': [i]}, m.get('stats') or [], name(j), name(i), n.get('stats') or []))
        elif n.get('isFreeAllocate') and n.get('isOnlyWeaponSet') and i in ws:
            for j, m in asc.items():
                if j not in alloc and m.get('isFreeAllocate') and m.get('isOnlyWeaponSet'): out.append((i, {'set': ws[i], 'alloc': [j], 'dealloc': [i]}, m.get('stats') or [], name(j), name(i), n.get('stats') or []))
        elif n.get('options'):
            o = re.search(r'<VariantOverride [^>]*nodeId="%d"[^>]*/>' % i, x) or re.search(r'<VariantOverride [^>]*nodeId="%d"[^>]*>' % i, x); now = o and re.search(r'effectId="(\d+)"', o[0])
            if not now: continue
            if 'source="Tree:%d"' % i in x: out.append((i, None, [], '', next((p.get('name') for p in n['options'] if str(p.get('effectId')) == now[1]), name(i)), [])); continue   # it gives a skill: taking that away changes how the build is played, not a number
            was = next((p for p in n['options'] if str(p.get('effectId')) == now[1]), None)
            for p in n['options']:
                if str(p.get('effectId')) != now[1]: out.append((i, {'sub': [[o[0], o[0].replace('effectId="%s"' % now[1], 'effectId="%s"' % p['effectId'])]]}, p.get('stats') or [], p.get('name') or '?', (was or {}).get('name') or name(i), (was or {}).get('stats') or []))
    return out

# ---------- corrupting (26 Dec 2026: what a Vaal Orb can add, so the advice can be "buy one that has it" and not "gamble yours") ----------
def corruptions(folder):
    """[{lines, on: [(item tag, weight)]}] of the enchantments a Vaal Orb can put on an item"""
    t = open(os.path.join(folder, 'ModCorrupted.lua'), encoding='utf-8', errors='replace').read(); out = []
    for m in re.finditer(r'\n\t\["(\w+)"\] = \{ type = "Corrupted", affix = "[^"]*", ((?:"(?:[^"\\]|\\.)*", )+)statOrder.*?weightKey = \{ ([^}]*)\}, weightVal = \{ ([^}]*)\}', t):
        out.append({'id': m[1], 'lines': re.findall(r'"((?:[^"\\]|\\.)*)"', m[2]), 'on': list(zip(re.findall(r'"([^"]+)"', m[3]), map(int, re.findall(r'\d+', m[4]))))})
    return out
def can_have(c, tags): return next((w for k, w in c['on'] if k in tags), 0) > 0   # the first tag that matches decides, as in the game
def is_local(c, tags):
    """the line changes the item's own numbers, so it has to be measured on the item"""
    l = c['lines'][0]; return bool(('armour' in tags or 'weapon' in tags) and re.search(r'^\([^)]*\)% increased (Armour|Evasion Rating|Energy Shield|Physical Damage|Attack Speed|Spirit)|^Adds |Critical Damage Bonus', l) and 'belt' not in tags)
def with_enchant(body, lines):
    """[[old text, new text]] that puts an enchantment on an item of the build file; its roll marks go, as they count lines"""
    im = re.search(r'\n(\s*)Implicits: (\d+)', body or '')
    if not im: return None
    n = body.replace(im[0], '\n%sImplicits: %d' % (im[1], int(im[2]) + len(lines)) + ''.join('\n{enchant}' + html.escape(l, quote=False) for l in lines), 1); return [[body, re.sub(r'\s*<ModRange [^>]*/>', '', n)]]

# ---------- unique jewels ----------
def heart_mods(folder):
    t = open(os.path.join(folder, 'ModVeiled.lua'), encoding='utf-8', errors='replace').read()
    return [{'id': m[1], 'lines': re.findall(r'"((?:[^"\\]|\\.)*)"', m[2])} for m in re.finditer(r'\n\t\["(UniqueHeart\w+)"\] = \{[^\n]*?affix = "[^"]*", ((?:"(?:[^"\\]|\\.)*", )+)statOrder', t)]
def affinities(folder):
    """{'Greater Berserk Affinity': [lines]} of Pale Sovereign's Demand"""
    t = open(os.path.join(folder, 'Affinities.lua'), encoding='utf-8', errors='replace').read()
    return {' '.join(w.capitalize() for w in m[1].split()): re.findall(r'\n\t\t"((?:[^"\\]|\\.)*)"', m[2]) for m in re.finditer(r'\n\t\["([^"]+ affinity)"\] = \{(.*?)\n\t\}', t, re.S)}
unique_jewel = lambda name, base, lines, limit=1: 'Rarity: UNIQUE\n%s\n%s\nItem Level: 82\nLimited to: %d\nImplicits: 0\n%s' % (name, base, limit, '\n'.join(lines))

# ---------- body parts ----------
def limbs(folder):
    """[{name, kind: Arm|Leg, line}] of the arms and legs from the Vaal Temple"""
    t = open(os.path.join(folder, 'Bases', 'incursionlimb.lua'), encoding='utf-8', errors='replace').read()
    return [{'name': m[1], 'kind': m[2], 'line': m[3]} for m in re.finditer(r'name = "([^"]+)",.*?subType = "Transcendent (Arm|Leg)",.*?implicit = "([^"]+)"', t, re.S)]

# ---------- skills ----------
def helpers(gems, sale, have, weapon, text):
    """skills that make enemies take more or you hit harder: curses, marks, warcries and the like, which a build can add beside its main skill"""
    out = []
    for n, v in sale.items():
        g = gems.get(n)
        if v.get('k') != 'active' or n in have or not g or not g['tier']: continue
        tags = g['tags'].lower()
        if not re.search(r'curse|mark|warcry', tags) and not re.search(r'exposure|enemies take|take increased|more damage|buff|empower', (text(n) or '').lower()): continue
        if re.search(r'minion|companion|command|trigger|meta', tags): continue
        if g['weapons'] and weapon and 'Any' not in g['weapons'] and not any(w.strip().lower() == weapon.lower() for w in g['weapons'].split(',')): continue
        if 'Any Melee' in g['weapons'] and weapon.lower() in ('bow', 'crossbow', 'wand', 'sceptre', 'staff'): continue
        out.append(n)
    return out
def as_main(gem_tag, name, g):
    """the main skill's gem turned into another skill, at the same level and quality"""
    t = gem_tag
    for k, v in (('gemId', g['id']), ('nameSpec', html.escape(name, quote=True).replace('&#x27;', '&apos;')), ('skillId', g['eff']), ('variantId', g['var'])):
        t = re.sub(r'\b%s="[^"]*"' % k, lambda m: '%s="%s"' % (k, v), t)
    return t
