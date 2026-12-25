const{ENG,Craft,idx,slugs,make}=require('./gen.js');const bad={},add=(k,x)=>{const b=bad[k]=bad[k]||{n:0,ex:[]};b.n++;if(b.ex.length<3)b.ex.push(x)};
const N=+process.argv[2]||10;const P='prefix';let n=0,pools=0;const show=st=>st.slug+' '+st.rarity+' i'+st.ilvl+' ['+st.mods.map(x=>(x.fr?'F:':'')+x.m.fam+x.m.tier).join(' ')+']';
// my own roll odds, straight from the data: first matching spawn tag wins, item level gates, a group already on the item is out
function myPool(st,floor){const g=ENG.G[st.slug],tags=new Set(st.base.tags);st.mods.forEach(x=>(x.m.adds||[]).forEach(t=>tags.add(t)));const have=new Set(st.mods.flatMap(x=>x.m.fams||[x.m.fam]));const[mp,ms]=ENG.maxSlots(st);const cp=st.mods.filter(x=>/^p/i.test(x.m.side)).length,cs=st.mods.length-cp;let tot=0;const ids=new Map();
 for(const m of [...g.byId.values()].flat()){if(m.p!=='normal'||m.lvl>st.ilvl||m.lvl<(floor||0))continue;if((m.fams||[m.fam]).some(f=>have.has(f)))continue;if(/^p/i.test(m.side)?cp>=mp:cs>=ms)continue;const h=m.sw.find(([t])=>tags.has(t)||t==='default');if(!h||!h[1])continue;if(!(m.w>0))continue;ids.set(m.id,m.w);tot+=m.w}return{ids,tot}}
for(const s of slugs)for(let i=0;i<N;i++){const it=make(500+i*37+s.length,s,{adv:true,frac:i%4===0});if(!it)continue;const f=ENG.parseItem(it.text),st=ENG.stateFromInfo(f);if(!st)continue;
 if(st.rarity==='rare'&&f.mods.every(x=>x.m&&!x.unk)){const a=ENG.eligiblePool(st,{}),b=myPool(st);pools++;let ta=0;const m=new Map();a.mods.forEach((x,k)=>{if(a.ws[k]>0){m.set(x.id,(m.get(x.id)||0)+a.ws[k]);ta+=a.ws[k]}});
  const miss=[...b.ids.keys()].filter(k=>!m.has(k)),ext=[...m.keys()].filter(k=>!b.ids.has(k));if(miss.length||ext.length)add('pool differs from the data',show(st)+' missing '+miss.slice(0,3)+' extra '+ext.slice(0,3));else{let d=0;for(const[k,w]of b.ids)d=Math.max(d,Math.abs(w/b.tot-m.get(k)/ta));if(d>.002)add('odds differ from the data',show(st)+' by '+d.toFixed(4))}}
 for(const op of idx.operators){for(let q=0;q<2;q++){let r;const before=JSON.stringify(st.mods.map(x=>x.m.id));try{r=ENG.applyOp(st,op.name,[],Craft.mulberry32(i*99+q),new Set())}catch(e){add('threw '+op.name+' '+e.message.slice(0,60),show(st));break}
  if(JSON.stringify(st.mods.map(x=>x.m.id))!==before)add('changes the original item '+op.name,show(st));if(!r||!r.ok)continue;n++;const t=r.state,M=t.mods.filter(x=>x.m);const[mp,ms]=ENG.maxSlots(t),cp=M.filter(x=>/^p/i.test(x.m.side)).length;
  const say=show(st)+' + '+op.name+' = '+show(t);if(cp>mp||M.length-cp>ms)add('too many mods',say);
  const fams=M.flatMap(x=>x.m.fams||[x.m.fam]);if(new Set(fams).size!==fams.length&&!(new Set(st.mods.flatMap(x=>x.m.fams||[x.m.fam])).size!==st.mods.flatMap(x=>x.m.fams||[x.m.fam]).length))add('two mods of one group',say);
  const fx=st.mods.filter(x=>x.fr);if(fx.length&&!fx.every(x=>t.mods.some(y=>y.m&&y.m.id===x.m.id)))add('a fractured mod was removed',say);
  if(!op.from.includes(st.rarity))add('used on the wrong rarity '+op.name,say);if(t.rarity!==op.to&&op.to)add('ends as the wrong rarity '+op.name,say);
  const nu=M.filter(y=>!st.mods.some(x=>x.m.id===y.m.id));if(nu.some(y=>y.m.p==='normal'&&y.m.lvl>st.ilvl))add('added a mod above the item level '+op.name,say);
  if(nu.some(y=>y.m.p==='normal'&&op.floor&&y.m.lvl<op.floor)&&op.kind!=='perfect_essence_or_alloy')add('added a mod below the orb minimum level '+op.name,say+' floor '+op.floor);
 }}}
console.log('operations',n,'pools',pools);for(const k in bad){console.log('##',k,bad[k].n);bad[k].ex.forEach(x=>console.log('   ',x.slice(0,420)))}
