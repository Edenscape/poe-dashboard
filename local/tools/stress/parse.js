const{ENG,slugs,make}=require('./gen.js');const N=+process.argv[2]||60;const bad={};let n=0,mm=0,unsure=0,plainMis=0;const add=(k,x)=>{(bad[k]=bad[k]||[]).push(x)};
for(const s of slugs)for(let i=0;i<N;i++){let it;try{it=make(1000+i*131+s.length*17,s,{frac:i%9===0});}catch(e){add('generator threw '+e.message.slice(0,80),s);break;}if(!it)continue;n++;
 let f;try{f=ENG.parseItem(it.text)}catch(e){add('parse threw '+e.message.slice(0,80),it);continue;}
 const T=(it.adv?'adv ':'plain ');
 if(f.slug!==s||!f.base||f.base.n!==it.base){add(T+'wrong base '+s+' -> '+f.slug,it);continue;}
 if(f.rarity!==it.rar||f.ilvl!==it.ilvl)add(T+'rarity/ilvl',it);
 if(f.unparsed.length)add(T+'unparsed',it);
 if(f.mods.some(x=>x.unk))add(T+'unknown mod',it);
 const a=it.rows.map(m=>m.fam+m.tier).sort().join(),b=f.mods.map(x=>x.m?x.m.fam+x.m.tier:'?').sort().join();
 if(a!==b){if(f.unsure)unsure++;else{add(T+'different mods'+(f.mods.length!==it.rows.length?' (count)':''),Object.assign({got:b,want:a},it));}}
 if(it.frac>=0&&it.rows.length&&!f.mods.some(x=>x.fr))add(T+'fracture lost',it);
 let st;try{st=ENG.stateFromInfo(f)}catch(e){add('state threw '+e.message.slice(0,80),it);continue;}
 if(st&&st.mods.length!==f.mods.length)add('state drops mods',it);
 try{const v=ENG.valueOf&&ENG.baseInfo(s,it.base)}catch(e){add('baseInfo threw '+e.message,it)}
}
console.log('slugs',slugs.length,'items',n,'flagged unsure',unsure);
for(const k in bad){const by={};bad[k].forEach(x=>{const q=x.slug||x;by[q]=(by[q]||0)+1});console.log('\n##',k,bad[k].length,JSON.stringify(by).slice(0,400));bad[k].slice(0,2).forEach(x=>x.text&&console.log(x.text.split('\n').slice(3).join(' | ').slice(0,500),'\n   want',x.want,'\n   got ',x.got))}
