#!/usr/bin/env python3
"""gemxml.py "<gem name>" [...] [--level 20] [--pob <PathOfBuilding-PoE2 folder>]
Prints the <Gem .../> XML that stack_plan.py's gem_xml needs, one line per gem, from PoB's own gem list.
Saves looking up gem ids by hand. Finds poe2brain's PoB copy itself (the same place lineage.py looks)."""
import argparse, html, json, os, re, sys
ap = argparse.ArgumentParser(); ap.add_argument('names', nargs='+'); ap.add_argument('--level', default='20'); ap.add_argument('--pob')
a = ap.parse_args()
pob = a.pob or os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2', 'PathOfBuilding-PoE2')
G = open(os.path.join(pob, 'src', 'Data', 'Gems.lua'), encoding='utf-8', errors='replace').read()
out = {}
for name in a.names:
    m = re.search(r'\["(Metadata/Items/Gems/[^"]+)"\] = \{\s*name = "%s",(.*?)\n\t\}' % re.escape(name), G, re.S)
    if not m: out[name] = None; print('NOT FOUND: ' + name, file=sys.stderr); continue
    body = m.group(2)
    var = re.search(r'variantId = "([^"]+)"', body).group(1); eff = re.search(r'grantedEffectId = "([^"]+)"', body).group(1)
    xml = '<Gem corruptLevel="0" count="1" enableGlobal1="true" enableGlobal2="true" enabled="true" gemId="%s" level="%s" nameSpec="%s" quality="0" skillId="%s" variantId="%s"/>' % (
        m.group(1), a.level, html.escape(name, quote=True).replace('&#x27;', '&apos;'), eff, var)
    out[name] = xml
print(json.dumps(out, indent=1))
