#!/usr/bin/env python3
"""weights.py <poe2brain folder>
Corrects the crafting advisor's guessed roll weights (WEIGHT_FIX in dashboard/craft_engine.js). The game stopped shipping
weights, so poe2brain measures them and falls back to a flat 1000. This keeps every measured weight and swaps the fallback for
Craft of Exile's estimate for the same mod on the same item type, or for the value the mod has on all other types.
Run it after a patch that changes mods, once poe2brain and local/data/cr_g_*.json are up to date."""
import collections, glob, json, os, re, sqlite3, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(sys.argv[1], 'data', 'poe2.sqlite')
def fetch():
    q = urllib.request.Request('https://www.craftofexile.com/json/poe2/main/poec_data.json', headers={'User-Agent': 'poe2-dashboard'})
    return urllib.request.urlopen(q, timeout=60).read().decode('utf-8')
t=fetch(); d=json.loads(t[t.index('{'):t.rindex('}')+1])
mods={m['id_modifier']:m for m in d['modifiers']['seq']}; bases={b['id_base']:b['name_base'] for b in d['bases']['seq']}
def slug(n):
    n0=n; m=re.match(r'(.+?) \((.+)\)$',n); s={'Ring':'Rings','Amulet':'Amulets','Belt':'Belts','Quiver':'Quivers','Focus':'Foci','Bow':'Bows','Crossbow':'Crossbows','Emerald':'Emerald','Ruby':'Ruby','Sapphire':'Sapphire','Diamond':'Diamond','Flail':'Flails','Spear':'Spears','Quarterstaff':'Quarterstaves','Sceptre':'Sceptres','Buckler':'Bucklers','One Hand Mace':'One_Hand_Maces','Two Hand Mace':'Two_Hand_Maces','Talisman':'Talismans','Wand':'Wands','Staff':'Staves','Warstaff':'Quarterstaves','Dagger':'Daggers','Claw':'Claws','One Hand Axe':'One_Hand_Axes','Two Hand Axe':'Two_Hand_Axes','One Hand Sword':'One_Hand_Swords','Two Hand Sword':'Two_Hand_Swords'}
    if m: 
        b={'Gloves':'Gloves','Boots':'Boots','Helmet':'Helmets','Body Armour':'Body_Armours','Shield':'Shields'}.get(m.group(1)); return b and b+'_'+m.group(2).lower().replace('/','_')
    return s.get(n)
norm=lambda s: re.sub(r'\s+',' ',re.sub(r'\(?[+-]?\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)?\)?','#',s.replace('+',''))).strip().lower()
C=collections.defaultdict(dict); un=set()
for mid,tb in d['tiers'].items():
    n=norm(mods[mid]['name_modifier'].replace('/','\n') if 0 else mods[mid]['name_modifier'])
    for b,ts in tb.items():
        s=slug(bases.get(b,"?"))
        if not s: un.add(bases.get(b,b)); continue
        for x in ts:
            w=int(x.get('weighting') or 0)
            if w>1: C[s][(re.sub(r'[^a-z#%]+',' ',n).strip(),int(x['ilvl']))]=w

conf=collections.Counter()
for b,n in bases.items():
    m=re.match(r'(Fire|Ice|Lightning|Chaos|Physical) (Wand|Staff)$',n)
    if not m: continue
    S={'Wand':'Wands','Staff':'Staves'}[m.group(2)]
    for mid,tb in d['tiers'].items():
        for x in tb.get(b,[]):
            w=int(x.get('weighting') or 0)
            if w>1:
                k=(re.sub(r'[^a-z#%]+',' ',norm(mods[mid]['name_modifier'])).strip(),int(x['ilvl']))
                if k in C[S] and C[S][k]!=w: conf[S]+=1
                C[S].setdefault(k,w)
print('element conflicts',conf)
G={}
for f in glob.glob(os.path.join(ROOT, 'local', 'data', 'cr_g_*.json')): G.update(json.load(open(f)))
c=sqlite3.connect(DB); c.row_factory=sqlite3.Row
rows=[r for r in c.execute("select * from mod_tiers where source_pool='normal'") if r['base_group_slug'] in G]
st=collections.Counter(); F={}; left=[]; votes=collections.defaultdict(collections.Counter)
for r in rows:
    if r['weight_confidence']=='measured': continue
    k=(re.sub(r'[^a-z#%]+',' ',norm(r['stat_text'])).strip(),r['required_level']); w=C.get(r['base_group_slug'],{}).get(k)
    if w is None: left.append(r); continue
    F[(r['base_group_slug'],r['mod_id'])]=w; votes[r['mod_id']][w]+=1; st['own base']+=1
for r in rows:
    if r['weight_confidence']=='measured': votes[r['mod_id']][r['weight']]+=1
still=collections.Counter()
for r in left:
    v=votes.get(r['mod_id'])
    if v and len(v)==1: F[(r['base_group_slug'],r['mod_id'])]=next(iter(v)); st['same mod on other bases']+=1
    elif v and v.most_common(1)[0][1]/sum(v.values())>=0.8: F[(r['base_group_slug'],r['mod_id'])]=v.most_common(1)[0][0]; st['mostly same on other bases']+=1
    else: st['still a guess']+=1; still[r['base_group_slug']]+=1
W={(s,m['id']):m['w'] for s,g in G.items() for m in g['mods'] if m['p']=='normal'}
ch={k:w for k,w in F.items() if k in W and W[k]!=w}
print(st,'changed',len(ch),'of',len(F)); print('still guesses',still.most_common(20)); print(collections.Counter((W[k],w) for k,w in ch.items()).most_common(12))
by=collections.defaultdict(dict)
for (s,i),w in ch.items(): by[i][s]=w
D={}; E=collections.defaultdict(dict)
for i,x in by.items():
    slugs=[s for (s,j) in W if j==i]; vals=set(x.values())
    if len(vals)==1 and len(x)==len(slugs): D[i]=vals.pop()
    else:
        for s,w in x.items(): E[s][i]=w
out={'all':D,**E}; js=json.dumps(out,separators=(',',':')); print('compact',len(js),{k:len(v) for k,v in out.items()}); 
p = os.path.join(ROOT, 'dashboard', 'craft_engine.js'); t = open(p, encoding='utf-8').read()
t, n = re.subn(r'  const WEIGHT_FIX = \{.*\};\n', lambda m: '  const WEIGHT_FIX = ' + js + ';\n', t); assert n == 1
open(p, 'w', encoding='utf-8').write(t); print('written to dashboard/craft_engine.js')
