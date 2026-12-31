# Top trees from poe.ninja

**Two reads, for two things** (31 Dec 2026). *Every player's main tree* (`main` in `top_builds.json`) comes from the Passive heatmap of the builds page: exact counts over all characters
of level 96 and up, one page a build, no build code (`local/tools/read_top_builds.js`, last section). It leaves out what sits in a weapon set, so it backs a passive but never
rules one out. *Whole trees* (`notables`) come from build codes, as below: few players, but weapon sets are in them. Only they can say that few take something. So the read below is
still worth doing for the build being analysed, when `top_builds.json` has no `notables` for it.

The workspace shell cannot reach poe.ninja, so read it through a browser that can run a script in the page (the built-in browser of
the Claude desktop app). **Read one build per analysis, on demand, 15 codes** (another chat measured about 20 reads before a refusal): the build being analysed, and only when `top_builds.json` has no
`notables` for its `Ascendancy|Main skill` and the run's dir has no `top_counts.json` for it. poe.ninja allows about 100 code reads an
hour and then refuses for an hour (27 Dec 2026: five at once were refused after 105 reads), so never read a list of builds, never more
than one code at a time, and if it answers 429, stop, say so, and do not try again within the hour.

1. Open `https://poe.ninja/poe2/builds/<league-url>?class=<Ascendancy>&skills=<Main skill>&min-level=96` (league url: the one
   poe.ninja's own builds page opens with) and wait for the list.
2. Start this in the page with the browser's JavaScript tool. It reads the top 15 characters' PoB codes from poe.ninja's own code
   endpoint, one at a time with a pause, decodes them in the page and keeps only how many took each passive, so no code passes through
   the conversation. The league is the one of the page it runs in.

```js
const LG=(await (await fetch('/poe2/api/data/index-state')).json()).buildLeagues.find(l=>l.url===location.pathname.split('/')[3]).name, OV=LG.toLowerCase().replace(/[^a-z0-9]+/g,'-'), wait=(ms)=>new Promise(r=>setTimeout(r,ms)); window.__P={done:false,n:0,tried:0,blocked:false,c:{}};
const dec=async(code)=>{const b=code.trim().replace(/-/g,'+').replace(/_/g,'/');const u=Uint8Array.from(atob(b+'='.repeat((4-b.length%4)%4)),c=>c.charCodeAt(0));return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).text();};
const links=[...document.querySelectorAll('a[href*="/character/"]')].map(a=>a.getAttribute('href').split('#')[0].split('?')[0]).filter((v,i,s)=>s.indexOf(v)===i).slice(0,15);
(async()=>{const P=window.__P;
 for(const l of links){const m=l.match(/character\/([^/]+)\/([^/?]+)/); if(!m) continue; P.tried++;
  try{const r=await fetch('/poe2/pob/raw/overview/code?overview='+OV+'&type=exp&account='+m[1]+'&name='+m[2]);
   if(r.status===429){P.blocked=true;break;} if(!r.ok) continue;
   const xml=await dec(await r.text()), act=+((xml.match(/<Tree[^>]*activeSpec="(\d+)"/)||[0,1])[1])||1, specs=[...xml.matchAll(/<Spec [^>]*nodes="([^"]*)"/g)], s=specs[act-1]||specs[0]; if(!s) continue;
   P.n++; new Set(s[1].split(',')).forEach(id=>{P.c[id]=(P.c[id]||0)+1});}catch(e){}
  await wait(3000);}
 P.done=true;})(); links.length+' characters to read: about a minute'
```

3. Ask until it is done (about a minute; do not reload the page, which throws the counts away):
   `const P=window.__P; JSON.stringify(P.done?{n:P.n,blocked:P.blocked,c:Object.fromEntries(Object.entries(P.c).map(([k,v])=>[k,Math.round(v*100/P.n)]).filter(e=>e[1]>=35))}:{done:false,tried:P.tried})`
4. Keep it: `python -X utf8 scripts/top_counts.py --dir <the run's dir> --tree <tree> --ascendancy "<Ascendancy>" --skill "<Main skill>" --json '<the answer>'`
   (add `--repo <clone>` when working in a clone of the repository, so the next release carries it). It keeps every notable's share, and names those 35% or more
   of them take in `<dir>/top_counts.json`. `autoplan.py` reads that file on the next run and tries what most of them take; for
   `node_value.py`, pass `--counts` a file of `{id: count}` and `--top-n <n>` as before.

How to use it:
- A node most top builds take but this build lacks is a candidate to measure, not an automatic pick.
- A node few top builds take is a candidate to give up only if `node_value.py` also finds no value under any
  condition and no stat PoB cannot score. Low adoption alone never justifies a respec: Moment of Truth on a friend's build
  (0% adoption) was worth 9.6% of sustainable DPS.
- A node many top builds take while PoB scores it at zero is a sign that PoB does not model its condition (Reprisal
  and the Parried debuff, Heightened Charges and Frenzy Charges): keep it and say why.

## The app's own copy: `local/data/top_builds.json`
The analysis compares every build with this file (`top_check()` in `autoplan.py`) and tries what most top players use.
One entry per `Ascendancy|Main skill`; a build with no entry is told there are no figures yet, never that it matches.
`Ascendancy|*` holds what the whole ascendancy uses, for a main skill without figures of its own: the page then says so.
To refresh all of it (after a league patch or every few weeks), run `local/tools/read_top_builds.js` in the page of the built-in browser, then
`python3 local/tools/top_builds.py <the result> <PathOfBuilding-PoE2> <day> <tree.json>`. It takes about 12 minutes. It names what it does not
recognise: look at that list, and at the builds without main trees. The script opens each build with the heatmap on and takes the counts the page drew it with
(`heat`: from the page's own React data; if poe.ninja changes that, `tree` is missing and `gaps` says so). Whole trees (`notables`) are not in it: they come from the
script above, one build at a time (`top_counts.py --repo`), and are kept from the last file. In a tab in the background the script nearly stops: ask it something every half minute.

## Known answers
`local/tools/test_auto.py` runs the whole analysis on a request and, when the file has `expect`, fails if an answer is
missing (`test_rage.json`, `test_shock.json`). **Every time a player says something was missed, add it there first**,
see the test fail, then fix it. Strip character names, unique item ids and notes from the code before committing it.
