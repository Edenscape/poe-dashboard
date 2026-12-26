// Reads what this league's top players wear, for local/data/worn_counts.json (the crafting advisor's "good mods").
// poe2brain's published build index is what local/tools/worn.py normally reads, but early in a league it has almost nothing for
// the new league (27 Dec 2026: 2 builds), so the good mods came from the league before. This reads the league itself, the way
// read_top_builds.js does: in a browser, on poe.ninja's own page.
// Open https://poe.ninja/poe2/builds/<league> in a browser and run this in the page. It opens each ascendancy's list in a hidden frame,
// takes its first PER characters, reads each one's Path of Building code from the page's own code link, one at a time with a pause,
// and counts the mods on their rare items in the page: no code or character leaves the page, only the counts.
// NOT YET RUN TO THE END. What the site allows, measured 27 Dec 2026: about 20 code reads, then 429 with retry-after 120 to 300 seconds,
// and after a 5.5 minute wait only 3 more at one every 10 seconds. So roughly 20 at once and then one every two minutes: 108 reads
// would take about three hours. Hitting the limit again and again made it an hour-long refusal. Before running this again, make it
// keep its counts between runs (20 builds a visit), or have worn.py blend a smaller count with last league's.
// It returns at once; window.__W.done turns true when it has finished (about 4 minutes). Then save JSON.stringify(__W.out) as
// local/data/worn_counts.json and run local/tools/worn.py. Weapons are counted by base name; worn.py sorts them into kinds.
(() => {
  const LEAGUE = 'conquerorsofwraeclast', OVER = 'conquerors-of-wraeclast', NAME = 'Conquerors of Wraeclast', PER = 4,   // 27 ascendancies x 4 = 108 builds: worn.py needs 100
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ASC = ["Abyssal Lich", "Acolyte of Chayula", "Amazon", "Assassin", "Blood Mage", "Chronomancer", "Deadeye", "Disciple of Varashta", "Gemling Legionnaire", "Infernalist", "Infiltrator", "Invoker", "Knight", "Lich", "Martial Artist", "Master at Arms", "Oracle", "Pathfinder", "Ritualist", "Shaman", "Smith of Kitava", "Spirit Walker", "Stormweaver", "Tactician", "Titan", "Warbringer", "Witchhunter"];
  const KIND = { Ring: 'ring', Amulet: 'amulet', Belt: 'belt', Gloves: 'gloves', Boots: 'boots', Helmet: 'helmet', 'Body Armour': 'body', Jewel: 'jewel' };
  const norm = (l) => l.replace(/\{[^}]*\}/g, '').toLowerCase().replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim();   // as norm in worn.py
  const ta = document.createElement('textarea'), un = (s) => { ta.innerHTML = s; return ta.value; };
  async function dec(code) { const b = code.trim().replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b + '='.repeat((4 - b.length % 4) % 4)), u = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).text(); }
  const W = window.__W = { done: false, lists: {}, builds: 0, tried: 0, fail: 0, err: [], count: {}, share: {}, out: null };
  async function links(asc) {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:1300px;height:900px;opacity:0.01;pointer-events:none;z-index:-1';
    f.src = '/poe2/builds/' + LEAGUE + '?class=' + encodeURIComponent(asc); document.body.append(f);
    try {
      let L = []; for (let i = 0; i < 80; i++) { await wait(250); const d = f.contentDocument; if (!d) continue; L = [...d.querySelectorAll('a[href*="/character/"]')].map((a) => a.getAttribute('href').split('#')[0].split('?')[0]); if (L.length >= PER || /Found 0\b/.test((d.querySelector('main') || {}).innerText || '')) break; }
      return L.filter((v, i, s) => s.indexOf(v) === i).slice(0, PER);
    } finally { f.remove(); }
  }
  function take(x, ai) {
    const items = {}; for (const m of x.matchAll(/<Item id="(\d+)"[^>]*>([\s\S]*?)<\/Item>/g)) items[m[1]] = un(m[2]);
    const worn = [], act = (x.match(/<Items [^>]*activeItemSet="(\d+)"/) || [0, '1'])[1], set = x.match(new RegExp('<ItemSet [^>]*id="' + act + '"[^>]*>([\\s\\S]*?)</ItemSet>'));
    for (const t of (set ? set[1] : '').match(/<Slot [^>]*>/g) || []) { const n = t.match(/name="([^"]*)"/), i = t.match(/itemId="(\d+)"/); if (n && i && items[i[1]]) worn.push([un(n[1]), items[i[1]]]); }
    const sp = x.match(/<Tree [^>]*activeSpec="(\d+)"/), specs = x.match(/<Spec [^>]*>[\s\S]*?<\/Spec>/g) || [];
    if (specs.length) for (const m of (specs[sp ? +sp[1] - 1 : 0] || specs[0]).matchAll(/<Socket [^>]*itemId="(\d+)"/g)) if (items[m[1]]) worn.push(['Jewel', items[m[1]]]);
    for (const [slot, text] of worn) {
      const L = text.split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '<'), r = L.indexOf('Rarity: RARE'), im = L.findIndex((l) => l.startsWith('Implicits:'));
      if (r < 0 || im < 0) continue;
      let k = KIND[slot.replace(/ \d$/, '')];
      if (!k) { if (slot !== 'Weapon 1' && slot !== 'Weapon 2') continue; k = 'w:' + L[r + 2]; /* by base name: worn.py sorts bases into kinds */ }
      const mods = new Set(L.slice(im + 1 + (parseInt(L[im].split(':')[1], 10) || 0)).filter((l) => !/^(Corrupted|Twice Corrupted|Sanctified|Mirrored|Grants Skill|Fractured)/.test(l) && l.indexOf('{rune}') < 0 && l.indexOf('{enchant}') < 0).map(norm));
      W.count[k] = (W.count[k] || 0) + 1; const S = W.share[k] = W.share[k] || {};
      for (const m of mods) { if (!m) continue; const e = S[m] = S[m] || [0, 0]; e[0]++; e[1] |= 1 << ai; }
    }
  }
  (async () => {
    for (let ai = 0; ai < ASC.length; ai++) {
      try {
        const L = await links(ASC[ai]); W.lists[ASC[ai]] = L.length;
        for (const l of L) {
          const m = l.match(/character\/([^/]+)\/([^/]+)$/); if (!m) continue; W.tried++;
          try {
            const r = await fetch('/poe2/pob/raw/overview/code?overview=' + OVER + '&type=exp&account=' + m[1] + '&name=' + m[2]);
            if (!r.ok) { W.fail++; if (r.status === 429 || r.status === 403) { W.err.push(ASC[ai] + ' ' + r.status); await wait(8000); } continue; }
            take(await dec(await r.text()), ai); W.builds++;
          } catch (e) { W.fail++; }
          await wait(3000);   // slow on purpose: the code link is rate limited
        }
      } catch (e) { W.err.push(ASC[ai] + ': ' + (e && e.message)); }
      if (W.err.length > 2) break;   // the site is refusing: stop asking
    }
    // what leaves the page: counts only. A mod is kept when 2% of its kind wears it (worn.py keeps 5%, after it evens out the three elements)
    const share = {}; for (const k in W.share) { share[k] = {}; for (const m in W.share[k]) if (k.slice(0, 2) === 'w:' || W.share[k][m][0] >= Math.max(2, 0.02 * W.count[k])) share[k][m] = W.share[k][m]; }
    W.out = { league: NAME, at: new Date().toISOString().slice(0, 10), builds: W.builds, tried: W.tried, asc: ASC, count: W.count, share }; W.done = true;
  })();
  return 'started';
})()
