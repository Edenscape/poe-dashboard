"""hands.py: which weapon takes both hands, and what may still be held beside it.

A two-handed weapon and an off-hand do not go together in the game. Path of Building's own window takes the off-hand off when such a weapon is put in, but a build that is loaded
keeps both, so a staff was measured, and advised, beside a focus (1 Jan 2027). As Path of Building has it (IsItemValidForSlot in ItemsTab.lua):
  a bow keeps a quiver, and with Arcane Archery a wand; a two-handed sword, axe or mace keeps any off-hand but a quiver with Giant's Blood; a staff keeps a focus with
  Instruments of Power; a talisman keeps a sceptre that is no unique with Lord of the Wilds. A one-handed weapon does not go with a quiver.

  frees(x, slot, text)  the slot an item put in `slot` of the build text x leaves empty, or None
  empty(x, slot)        the build with nothing in that slot"""
import glob, html, os, re
ALLOW = {'giant': 32349, 'staff': 20701, 'wilds': 61942, 'archery': 55208}   # the passives, by the game's own id
_B = {}
def bases(folder=None):
    """{base: (type, two hands?)} of every weapon and off-hand, from Path of Building's data"""
    if not _B:
        folder = folder or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2', 'src', 'Data', 'Bases')
        for f in glob.glob(os.path.join(folder, '*.lua')):
            for p in re.split(r'(?m)^(?=itemBases\[)', open(f, encoding='utf-8', errors='replace').read()):
                n, t, g = re.search(r'\bname = "([^"]+)"', p), re.search(r'\btype = "([^"]+)"', p), re.search(r'\btags = \{([^}]*)\}', p)
                if n and t and g and re.search(r'\b(weapon|twohand|onehand|shield|focus|quiver|sceptre)\b', g[1]): _B[n[1]] = (t[1], bool(re.search(r'\btwohand = true', g[1])))
    return _B
def kind(text):
    """(type, two hands?, unique?) of an item's text, or None when it is no weapon or off-hand that is known"""
    L = [html.unescape(re.sub(r'\{[^}]*\}', '', l)).strip() for l in text.split('\n')]; L = [l for l in L if l and not l.startswith('<')]; at = next((i for i, l in enumerate(L) if l.startswith('Rarity:')), None)
    if at is None: return None
    rar = L[at].split(':', 1)[1].strip().upper(); B = bases()
    for l in L[at + 1:at + 4]:
        b = B.get(l) or (next((B[n] for n in sorted(B, key=len, reverse=True) if n in l), None) if rar in ('MAGIC', 'NORMAL') else None)
        if b: return b[0], b[1], rar in ('UNIQUE', 'RELIC')
def goes(main, off, taken=()):
    """True when an off-hand like this cannot stay beside a main weapon like that; main, off: what kind() says, taken: the passives of the build"""
    if not main or not off: return False
    has = lambda k: ALLOW[k] in taken
    if off[0] == 'Quiver': return main[0] != 'Bow'
    if not main[1]: return False
    return not (main[0] == 'Bow' and off[0] == 'Wand' and has('archery') or main[0] in ('Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace') and has('giant') or main[0] == 'Staff' and off[0] == 'Focus' and has('staff')
                or main[0] == 'Talisman' and off[0] == 'Sceptre' and not off[2] and has('wilds'))
def held(x, slot):
    """(item id, text) of what a slot holds, or (None, '')"""
    for t in re.findall(r'<Slot [^>]*>', x):
        n, i = re.search(r'name="([^"]*)"', t), re.search(r'itemId="(\d+)"', t)
        if n and i and html.unescape(n[1]) == slot and i[1] != '0':
            m = re.search(r'<Item id="%s"[^>]*>(.*?)</Item>' % i[1], x, re.S)
            if m: return i[1], m[1]
    return None, ''
def frees(x, slot, text):
    m = re.match(r'Weapon 1( Swap)?$', slot or '')
    if not m: return None
    other = 'Weapon 2' + (m[1] or ''); i, t = held(x, other); taken = {int(n) for s in re.findall(r'<Spec [^>]*?\bnodes="([^"]*)"', x) for n in s.split(',') if n}
    return other if i and goes(kind(text), kind(t), taken) else None
def empty(x, slot): return re.sub(r'<Slot [^>]*>', lambda m: re.sub(r'itemId="\d+"', 'itemId="0"', m[0]) if html.unescape((re.search(r'name="([^"]*)"', m[0]) or ['', ''])[1]) == slot else m[0], x)
