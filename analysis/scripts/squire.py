"""squire.py: does this build have a Squire (the Knight's Esteemed Mentor), what does he use, and is the build made around him? 1 Jan 2027.

Path of Building knows the skill Summon Squire and what is in its sockets. It works out no damage for him, and its import has no place for the gear he wears, so neither is in any
number of an analysis. Nearly every Knight has one, so having him says nothing: the passives do. Of eight top Knights, two that play their own skill had 0 and 4 passives that give
something to companions, minions or allies, and the six that live off him 23 to 36.

  look(xml, nodes)   None without one, else {skills, supports, hits: the skills of his that do damage, passives, of, main, gets_strength}
  gives(text)        does this line do something for him?
Asked by autoplan.py (what it may give up, the words), ahead.py (when nothing of the player's own can be measured) and local/tools/test_units.py."""
import html, json, os, re
import knobs
HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = 'SquireCompanionPlayer'
LINE = re.compile(r'\b(minions?|companions?|allies)\b', re.I); YOURS = re.compile(r'\bto companion damage also apply to you\b|\bdo not affect allies\b', re.I)
clean = lambda s: re.sub(r'\[([^\]|]*\|)?([^\]]*)\]', r'\2', str(s))
gives = lambda t: bool(LINE.search(clean(t)) and not YOURS.search(clean(t)))

def groups(xml):
    """[[the <Gem> tags]] of each skill group of the set in use"""
    m = re.search(r'<Skills [^>]*activeSkillSet="(\d+)"', xml); s = m and re.search(r'<SkillSet [^>]*\bid="%s"[^>]*>(.*?)</SkillSet>' % m[1], xml, re.S)
    return [re.findall(r'<Gem [^>]*>', g[2]) for g in re.finditer(r'<Skill ([^>]*)>(.*?)</Skill>', s[1] if s else xml, re.S) if 'enabled="false"' not in g[1]]
attr = lambda tag, k: html.unescape((re.search(r'\b%s="([^"]*)"' % k, tag) or ['', ''])[1])
def is_squire(tags): return bool(tags) and (attr(tags[0], 'skillId') == SKILL or attr(tags[0], 'nameSpec') == 'Summon Squire')
def spent(xml):
    """the passives of the tree in use"""
    t = re.search(r'<Tree [^>]*activeSpec="(\d+)"', xml); S = re.findall(r'<Spec [^>]*?\bnodes="([^"]*)"', xml)
    if not S: return []
    n = int(t[1]) - 1 if t else 0; return [i for i in S[n if 0 <= n < len(S) else 0].split(',') if i.isdigit()]

def look(xml, nodes):
    g = next((g for g in groups(xml) if is_squire(g)), None)
    if not g: return None
    try: no = set(json.load(open(os.path.join(HERE, '..', 'references', 'not_main_skills.json'), encoding='utf-8')))
    except (OSError, ValueError): no = set()
    on = [t for t in g[1:] if attr(t, 'enabled') != 'false' and attr(t, 'nameSpec')]; sup = lambda t: 'Support' in attr(t, 'skillId') or 'SupportGem' in attr(t, 'gemId')
    skills = [attr(t, 'nameSpec') for t in on if not sup(t)]; hits = [n for n in skills if n not in no]
    P = [nodes.get(i) or nodes.get(int(i)) or {} for i in spent(xml)]; P = [p for p in P if not p.get('ascendancyName')]; his = [p for p in P if any(gives(s) for s in p.get('stats') or [])]
    least, share = knobs.SQUIRE
    return {'skills': skills, 'supports': [attr(t, 'nameSpec') for t in on if sup(t)], 'hits': hits, 'passives': len(his), 'of': len(P), 'main': bool(hits) and len(his) >= max(least, share * len(P)),
            'gets_strength': any('gain your strength' in clean(s).lower() for p in his for s in p.get('stats') or [])}

names = lambda L: L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1]
