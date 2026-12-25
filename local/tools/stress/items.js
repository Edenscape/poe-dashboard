const{ENG,slugs,make}=require('./gen.js');const out=[];const live=slugs.filter(s=>[...ENG.G[s].bases.values()].some(b=>!b.tags.includes('not_for_sale')));
const score=it=>it.rows.reduce((a,m)=>a+(m.tier<=1?3:m.tier<=2?2:m.tier<=3?1:0),0);
live.forEach((s,i)=>{const put=(k,o,seed)=>{const it=make(seed,s,o);if(it)out.push({k,slug:s,base:it.base,ilvl:it.ilvl,rar:it.rar,n:it.rows.length,frac:it.frac>=0,text:it.text})};
 put('random',{},9000+i*7);
 let best=null;for(let q=0;q<60;q++){const it=make(20000+i*100+q,s,{rarity:'rare',ilvl:82});if(it&&(!best||score(it)>score(best)))best=it;}if(best)out.push({k:'good',slug:s,base:best.base,ilvl:82,rar:'rare',n:best.rows.length,frac:false,text:best.text});
 if(i%3===0)put('fractured',{rarity:'rare',frac:true},30000+i);if(i%4===0)put('white',{rarity:'normal'},31000+i);if(i%4===1)put('magic',{rarity:'magic'},32000+i);if(i%4===2)put('low level',{rarity:'rare',ilvl:40},33000+i);if(i%6===3)put('corrupted',{rarity:'rare',corrupted:true},34000+i);});
require('fs').writeFileSync('items.json',JSON.stringify(out));const c={};out.forEach(x=>c[x.k]=(c[x.k]||0)+1);console.log(out.length,c);
