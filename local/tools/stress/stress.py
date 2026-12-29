import sys,json,time;from page import page
exe,inp,out,k,n=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]);L=json.load(open(inp))
READY="t=>{const v=document.querySelector('#verdict'),b=document.querySelector('#btn-plan');return v&&v.innerText.trim().length>5&&!b.disabled}"
GRAB="""()=>{const T=s=>{const e=document.querySelector(s);return e&&(e.getClientRects().length||(e.firstElementChild&&e.firstElementChild.getClientRects().length))?e.innerText.split('\\n').map(x=>x.trim()).filter(Boolean).join(' | '):''};const S=__T.S,b=S&&S.base;return{item:T('#item-view'),triage:T('#triage'),reroll:T('#reroll'),lead:/lead/.test(document.querySelector('#p-reroll').className),verdict:T('#verdict'),plan:T('#results'),V:__T.V,EV:__T.EV,raw:S?__T.rawWorth(S):null,div:__T.DIV(),mods:S?S.mods.map(x=>[x.m.fam,x.m.tier,x.m.side,!!x.fr,+__T.modValue(S,x.m).v.toFixed(2)]):[],mp:b?b.mp:0,ms:b?b.ms:0}}"""
with page(exe) as pg, open(out,'w') as f:
    for i,x in enumerate(L):
        if i%n!=k: continue
        e0=len(pg.errs);pg.locator('#item-text').fill(x['text']);pg.wait_for_timeout(700);t=time.time();ok=True
        if x['k']!='corrupted':
            try: pg.wait_for_function(READY,timeout=60000)
            except Exception: ok=False
        pg.wait_for_timeout(600);r=pg.evaluate(GRAB);r.update(i=i,ok=ok,s=round(time.time()-t,1),errs=pg.errs[e0:],**x);f.write(json.dumps(r)+'\n');f.flush()
