// Reads what this league's top players wear, for local/data/worn_counts.json (the crafting advisor's "good mods").
// poe2brain's published build index is what local/tools/worn.py normally reads, but early in a league it has almost nothing for
// the new league (27 Dec 2026: 2 builds), so the good mods came from the league before. This reads the league itself, the way
// read_top_builds.js does: in a browser, on poe.ninja's own page.
// The site allows about 20 build-code reads, then refuses (429) and gives back roughly one read every two minutes; repeated
// refusals turn into an hour-long one (measured 27 Dec 2026). So one visit reads MAX characters and stops at the first refusal,
// and the visits add up: four characters of each ascendancy, 108 in all, about six visits at least 45 minutes apart.
// A visit: open https://poe.ninja/poe2/builds/<league>, set START below to "next" from local/data/worn_counts.json, run this in
// the page, wait until __W.done (about a minute), save __W.text to a file, then
//   python3 local/tools/worn.py --add <file>     adds the visit to worn_counts.json
//   python3 local/tools/worn.py                  writes the good mods (and --prices for the nightly copy)
// It opens an ascendancy's list in a hidden frame and reads each character's Path of Building code from the page's own code
// link, one every 3 seconds, and counts the mods on their rare items in the page: only the counts leave it.
(() => {
  // START: where the last visit stopped ("next" in local/data/worn_counts.json; [0, 0] the first time). MAX: reads this visit.
  const START = [0, 0], MAX = 18;
  const LEAGUE = 'conquerorsofwraeclast', OVER = 'conquerors-of-wraeclast', NAME = 'Conquerors of Wraeclast', PER = 4, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ASC = ["Abyssal Lich", "Acolyte of Chayula", "Amazon", "Assassin", "Blood Mage", "Chronomancer", "Deadeye", "Disciple of Varashta", "Gemling Legionnaire", "Infernalist", "Infiltrator", "Invoker", "Knight", "Lich", "Martial Artist", "Master at Arms", "Oracle", "Pathfinder", "Ritualist", "Shaman", "Smith of Kitava", "Spirit Walker", "Stormweaver", "Tactician", "Titan", "Warbringer", "Witchhunter"];
  const KIND = { Ring: 'ring', Amulet: 'amulet', Belt: 'belt', Gloves: 'gloves', Boots: 'boots', Helmet: 'helmet', 'Body Armour': 'body', Jewel: 'jewel' };
  const norm = (l) => l.replace(/\{[^}]*\}/g, '').toLowerCase().replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim();   // as norm in worn.py
  const ta = document.createElement('textarea'), un = (s) => { ta.innerHTML = s; return ta.value; };
  async function dec(code) { const b = code.trim().replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b + '='.repeat((4 - b.length % 4) % 4)), u = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).text(); }
  const W = window.__W = { done: false, builds: 0, tried: 0, err: [], count: {}, share: {}, next: START.slice(), out: null };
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
    out: for (let ai = START[0]; ai < ASC.length; ai++) {
      let L = []; try { L = await links(ASC[ai]); } catch (e) { W.err.push(ASC[ai] + ': ' + (e && e.message)); }
      for (let o = ai === START[0] ? START[1] : 0; o < L.length; o++) {
        if (W.tried >= MAX) { W.next = [ai, o]; break out; }
        const m = L[o].match(/character\/([^/]+)\/([^/]+)$/); W.next = [ai, o + 1]; if (!m) continue; W.tried++;
        try {
          const r = await fetch('/poe2/pob/raw/overview/code?overview=' + OVER + '&type=exp&account=' + m[1] + '&name=' + m[2]);
          if (r.status === 429 || r.status === 403) { W.err.push(ASC[ai] + ' ' + r.status + ', retry after ' + r.headers.get('retry-after')); W.next = [ai, o]; break out; }   // refused: stop at once, this one is read next visit
          if (r.ok) { take(await dec(await r.text()), ai); W.builds++; }
        } catch (e) { /* a character that cannot be read is skipped */ }
        await wait(3000);
      }
      W.next = [ai + 1, 0];
    }
    // what leaves the page: counts only, no character and no code
    W.out = { league: NAME, at: new Date().toISOString().slice(0, 10), builds: W.builds, asc: ASC, start: START, next: W.next, count: W.count, share: W.share };
    // the same as text, a third shorter to carry out of the page: worn.py --add reads either
    W.text = JSON.stringify({ league: NAME, at: W.out.at, builds: W.builds, start: START, next: W.next }) + '\n' + Object.keys(W.count).map((k) => '#' + k + '|' + W.count[k] + '\n' + Object.entries(W.share[k] || {}).map(([m, v]) => m + '|' + v[0] + '|' + v[1]).join('\n')).join('\n');
    W.done = true;
  })();
  return 'started';
})()
