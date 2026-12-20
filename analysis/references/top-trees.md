# Top trees from poe.ninja

The workspace shell cannot reach poe.ninja, so read it through a browser (the built-in browser first). Open
`https://poe.ninja/poe2/builds/<league-url>?class=<Ascendancy>&skills=<Main skill>` (league url from
`poe2 ninja snapshots`, for example `conquerorsofwraeclast`), wait for the list, then run this in the page with the
browser's JavaScript tool. It reads the top 60 characters' PoB codes from poe.ninja's own code endpoint, decodes them
in the page and returns only node adoption counts, so no codes pass through the conversation.

```js
const links=[...document.querySelectorAll('a[href*="/character/"]')].map(a=>a.getAttribute('href').split('#')[0]).filter((v,i,s)=>s.indexOf(v)===i).slice(0,60);
async function dec(code){const b64=code.trim().replace(/-/g,'+').replace(/_/g,'/');const bin=atob(b64+'='.repeat((4-b64.length%4)%4));const u=Uint8Array.from(bin,c=>c.charCodeAt(0));return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).text();}
const counts={}; let ok=0;
for (const l of links){const m=l.match(/character\/([^/]+)\/([^/]+)$/); if(!m) continue;
 try{const r=await fetch('/poe2/pob/raw/overview/code?overview=<overview-slug>&type=exp&account='+m[1]+'&name='+m[2]); if(!r.ok) continue;
  const xml=await dec(await r.text()); const s=xml.match(/<Spec [^>]*nodes="([^"]*)"/); if(!s) continue; ok++;
  new Set(s[1].split(',')).forEach(id=>{counts[id]=(counts[id]||0)+1});}catch(e){}}
JSON.stringify({n:ok,counts:Object.fromEntries(Object.entries(counts).filter(([k,v])=>v>=Math.ceil(ok*0.1)))})
```

Then, for the candidate and kept nodes, ask once more for their exact counts (`counts[id]||0`). Save the result as
`top_counts.json` (`{id: count}`) and pass `--counts top_counts.json --top-n <n>` to `node_value.py`.

How to use it:
- A node most top builds take but this build lacks is a candidate to measure, not an automatic pick.
- A node few top builds take is a candidate to give up only if `node_value.py` also finds no value under any
  condition and no stat PoB cannot score. Low adoption alone never justifies a respec: Moment of Truth on a friend's build
  (0% adoption) was worth 9.6% of sustainable DPS.
- A node many top builds take while PoB scores it at zero is a sign that PoB does not model its condition (Reprisal
  and the Parried debuff, Heightened Charges and Frenzy Charges): keep it and say why.
