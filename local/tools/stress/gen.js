// makes random items the way the game's own currency would, and writes them as copied text
const fs=require('fs'),path=require('path');const R=process.env.REPO||path.join(__dirname,'../../..');
const Craft=require(R+'/dashboard/craft_engine.js');const D=n=>JSON.parse(fs.readFileSync(R+'/local/data/'+n+'.json'));
const idx=D('cr_index');const ENG=Craft.createEngine(idx,D('cr_prices'));
for(const f of fs.readdirSync(R+'/local/data').filter(f=>/^cr_g_/.test(f))){const j=JSON.parse(fs.readFileSync(R+'/local/data/'+f));for(const s in j)if(j[s])ENG.loadGroup(s,j[s]);}
const slugs=Object.keys(ENG.G).filter(s=>ENG.G[s].loaded);
function make(seed,slug,o={}){const rnd=Craft.mulberry32(seed),pick=a=>a[Math.floor(rnd()*a.length)],ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
 const bases=[...ENG.G[slug].bases.values()].filter(b=>!b.tags.includes('not_for_sale'));if(!bases.length)return null;const base=o.base?bases.find(b=>b.n===o.base):pick(bases);
 const ilvl=o.ilvl||Math.max(base.dl||1,ri(65,86));let st=ENG.freshState(slug,base.n,ilvl);if(!st)return null;const rng=Craft.mulberry32(seed*7+1);
 const rar=o.rarity||pick(['rare','rare','rare','rare','magic','normal']);let want=0;
 if(rar==='rare'){const r=ENG.applyOp(st,'Orb of Alchemy',[],rng,new Set());if(!r.ok)return null;st=r.state;const[p,s]=ENG.maxSlots(st);want=o.n||ri(Math.min(3,p+s),p+s);for(let k=0;st.mods.length<want&&k<20;k++){const x=ENG.applyOp(st,pick(['Exalted Orb','Exalted Orb','Perfect Exalted Orb']),[],rng,new Set());if(x.ok)st=x.state;}}
 if(rar==='magic'){let r=ENG.applyOp(st,'Orb of Transmutation',[],rng,new Set());if(!r.ok)return null;st=r.state;if(rnd()<.6){r=ENG.applyOp(st,'Orb of Augmentation',[],rng,new Set());if(r.ok)st=r.state;}}
 const roll=t=>t.replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g,(m,a,b)=>{const dec=Math.max((a.split('.')[1]||'').length,(b.split('.')[1]||'').length),v=+a+rnd()*(+b-+a);return dec?String(+v.toFixed(dec)):String(Math.round(v))});
 const adv=o.adv!=null?o.adv:rnd()<.5;const rows=st.mods.map(x=>x.m).sort((a,b)=>a.side===b.side?0:a.side==='prefix'||a.side==='p'?-1:1);
 const frac=o.frac?ri(0,rows.length-1):-1;const L=['Item Class: '+(idx.slugs[slug].cls),'Rarity: '+rar[0].toUpperCase()+rar.slice(1)];if(rar==='rare')L.push('Dread Loop');const pm=rows.find(m=>/^p/i.test(String(m.side))),sm=rows.find(m=>!/^p/i.test(String(m.side)));L.push(rar==='magic'&&!o.noName&&rows.every(m=>m.n)?[pm&&pm.n,base.n,sm&&sm.n].filter(Boolean).join(' '):base.n,'--------','Item Level: '+ilvl);
 if(rows.length)L.push('--------');const PL=[];rows.forEach((m,i)=>{const t=roll(m.txt).split(/\n|;\s*/);if(adv)L.push(`{ ${i===frac?'Fractured ':''}${/^p/i.test(String(m.side))?'Prefix':'Suffix'} Modifier "${o.noName?'X':m.n||'X'}" (Tier: ${m.tier}) }`,...t);else PL.push(...t.map(x=>({x,f:i===frac?' (fractured)':''})));});
 if(!adv){const out=[];for(const p of PL){const k=p.x.replace(/[+-]?\d+(\.\d+)?/g,'#'),q=out.find(o=>o.k===k&&!o.f&&!p.f);const nums=x=>(x.match(/\d+(\.\d+)?/g)||[]).map(Number);if(q&&nums(p.x).length){const b=nums(p.x);let j=0;q.x=q.x.replace(/\d+(\.\d+)?/g,v=>String(+(+v+b[j++]).toFixed(2)));}else out.push({k,...p});}L.push(...out.map(o=>o.x+o.f));}
 if(o.corrupted)L.push('--------','Corrupted');
 return{text:L.join('\n')+'\n',slug,base:base.n,ilvl,rar,adv,rows,frac};}
module.exports={ENG,Craft,idx,slugs,make};
