# Build upgrades.json for whatif.py: item swaps as full item text (one line replaced), passive paths as node ids.
import json, re, html, sys
xml = open(sys.argv[1], encoding='utf8').read(); spec = json.load(open(sys.argv[2])); out = []
items = dict(re.findall(r'<Item id="(\d+)"[^>]*>(.*?)</Item>', xml, re.S))
slots = {}
for tag in re.findall(r'<Slot [^>]*/>', xml):
    n = html.unescape(re.search(r'name="([^"]*)"', tag).group(1)); i = re.search(r'itemId="(\d+)"', tag).group(1)
    slots.setdefault(n, i)
def text(slot):
    t = html.unescape(re.sub(r'\s*<ModRange[^>]*/>', '', items[slots[slot]]))
    return '\n'.join(l.strip() for l in t.splitlines() if l.strip() and not re.match(r'(Prefix|Suffix|Base ID|Rare Name Word IDs|UniqueID): ', l.strip()))
for u in spec:
    if 'slot' in u:
        t = u.get('item') or text(u['slot'])
        for old, new in u.get('replace') or []:
            assert old in t, (u['rank'], old)
            t = t.replace(old, new, 1)
        out.append({'rank': u['rank'], 'item': {'slot': u['slot'], 'text': t}})
    else:
        out.append({'rank': u['rank'], 'nodes': dict({'alloc': u.get('alloc', []), 'dealloc': u.get('dealloc', [])}, **({'mods': u['mods'], 'spot': u['spot']} if u.get('mods') and u.get('spot') else {}))})
json.dump(out, open(sys.argv[3], 'w'), indent=1); print(len(out))
