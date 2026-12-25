import json,re,sys,glob
R=[json.loads(l) for p in sys.argv[1:] for l in open(p)];bad={}
def add(k,r,d=''): bad.setdefault(k,[]).append((r,d))
RATE={}
def val(t,div,c):   # "+3.2 c", "−1.63 div", "9.7 ex" in exalted
    m=re.match(r'([+−-]?)\s*([\d.,]+)\s*(div|ex|c)\b',t.strip())
    if not m: return None
    v=float(m[2].replace(',',''))*{'div':div,'ex':1,'c':c}[m[3]];return -v if m[1] in('−','-') else v
P=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../data/cr_prices.json')));pr=P['prices'];ch=pr.get('Chaos Orb');C=(ch if isinstance(ch,(int,float)) else (ch or {}).get('ex') or 0) or None
for r in R:
    div=r['div'];c=C or div/ (P.get('chaosPerDiv') or 1);full=r['mp']+r['ms'];free=full-len(r['mods']);T,V,pl,rr=r['triage'],r['verdict'],r['plan'],r['reroll'];all_=' '.join((r['item'],T,V,pl,rr))
    if not r['ok']: add('no answer in 60 s',r)
    if r['errs']: add('script error',r,r['errs'][0])
    for w in (r'\bNaN\b','undefined',r'\[object',r'\bInfinity\b',r'\bnull\b'):
        if re.search(w,all_): add('broken text '+w,r,re.search('.{30}'+w,all_) and re.search('.{30}'+w+'.{20}',all_+' '*30)[0])
    if r['k']=='corrupted':
        if pl or rr: add('corrupted item gets a craft',r)
        continue
    first=re.split(r' \| Or\b',pl)[0]; m=re.search(r'\| 1 \| (.*?)(?= \| 2 \| | \| Done when|$)',first);s1=m[1] if m else ''; r['s1']=s1
    if r['rar']=='rare':
        if free==0 and 'Exalted Orb' in s1 and not re.search('Annul|Chaos|takes the',s1): add('full item told to use an Exalted Orb',r,s1[:200])
        if free==1 and 'Greater Exaltation' in s1: add('Greater Exaltation with one slot free',r,s1[:200])
        if free==2 and re.search('Exalted Orb',s1) and 'Greater Exaltation' not in s1: add('two free, no Greater Exaltation',r,s1[:250])
    if re.search('Thorns',re.sub(r'Risk:[^|]*|still has[^|]*','',pl)): add('aims for thorns',r,re.search('.{60}Thorns.{20}',pl) and re.search('.{60}Thorns.{20}',pl)[0])
    no=re.search(r'(Sell it as it is|Vendor it|No reroll is worth it|Sell or vendor)[^|]*',rr);yes=re.search(r'^(Craft it|A small profit|It might pay|The top plan pays)',V);go=re.search(r'(Worth a reroll|Cheap gamble)[^|]*',rr);drop=re.search(r'^(Vendor it|Sell it)',T);poor=re.search(r'^(Sell it as it is|Not worth crafting|Do not craft)',V)
    if no and yes: add('rerolls and plan disagree',r,no[0][:80]+' <> '+V[:80])
    if go and (drop or poor) : add('rerolls say go, page says stop',r,go[0][:80]+' <> '+(T if drop else V)[:80])
    if drop and yes: add('headline says stop, plan says go',r,T[:60]+' <> '+V[:80])
    if re.search('^(Craft it|Maybe)',T) and poor: add('headline says craft, plan says stop',r,T[:60]+' <> '+V[:80])
    pf=re.search(r'\| ([+−-][\d.,]+ (?:div|ex|c)) est\. profit',first)
    if pf:
        p=val(pf[1],div,c);r['p']=p
        if yes and p is not None and p<0: add('says craft at a loss',r,pf[1]+' '+V[:90])
        if poor and p is not None and p>1.5*c: add('says stop at a real profit',r,pf[1]+' '+V[:120])
        others=[val(x,div,c) for x in re.findall(r'\| ([+−-][\d.,]+ (?:div|ex|c)) est\. profit',pl)]
        fin=re.search(r'worth about ([\d.]+ (?:div|ex|c))(?: to ([\d.]+ (?:div|ex|c)))?',V)
        if fin and p is not None and val(fin[2] or fin[1],div,c)<p: add('profit above the finished value',r,pf[1]+' '+V[:160])
        if others and max(others)>p+max(3*c,abs(p)*.5) : add('a much better plan is not on top',r,pf[1]+' vs %.0f ex; '%max(others)+V[:70])
    if r['raw'] is not None and r['raw']>=1 and re.search('^Vendor',T): add('vendors something worth a divine',r,T[:80])
    # losing a good mod: does the risk line own up to the valuable mods
    side=(re.search(r'Removes one random (prefix|suffix)',s1) or [0,''])[1]
    if free==0 and re.search('Removes one random',s1) and 'Risk' not in s1 and any(x[4]>0 and not x[3] and side in('',x[2]) for x in r['mods']): add('removes a random mod without a warning',r,s1[:200])
    for x in r['mods']:
        if x[3] and re.search(r'Risk:[^|]*'+re.escape(x[0]),s1): pass
    if pl and not s1 and 'Do this' in pl: add('plan without steps',r,pl[:200])
print(len(R),'answers; slowest',max(x['s'] for x in R),'s; median',sorted(x['s'] for x in R)[len(R)//2])
from collections import Counter
print(Counter((x['k'],re.split(r' \| ',x['triage'])[0]) for x in R).most_common(40))
for k,v in sorted(bad.items(),key=lambda t:-len(t[1])):
    print('##',k,len(v));[print('   #%d %s %s %s %d/%d: %s'%(r['i'],r['k'],r['slug'],r['rar'],len(r['mods']),r['mp']+r['ms'],str(d)[:330])) for r,d in v[:5]]
