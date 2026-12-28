// Reads what this league's top players wear, for local/data/worn_counts.json (the crafting advisor's "good mods").
// poe2brain's published build index is what local/tools/worn.py normally reads, but early in a league it has almost nothing for
// the new league (27 Dec 2026: 2 builds), so the good mods came from the league before. This reads the league itself, the way
// read_top_builds.js does: in a browser, on poe.ninja's own page.
// The site allows about 20 build-code reads, then refuses (429) and gives back roughly one read every two minutes; repeated
// refusals turn into an hour-long one (measured 27 Dec 2026). So one visit reads MAX characters and stops at the first refusal,
// and the visits add up: about 108 characters in all, six or seven visits at least 45 minutes apart.
// How many of each ascendancy follows how many play it (28 Dec 2026; it was four of each): the class tiles at the top of the builds
// page give each one's share, and an ascendancy gets that share of the 108, at least one. So the 23% ascendancy is read 24 times, not
// 4, and worn.py's weights (worn_weight.py) come out close to 1 each. The counts leave per ascendancy, with the exact number of
// characters each list says it found, so worn.py can weigh them exactly.
// A visit: open https://poe.ninja/poe2/builds/<league> with no class picked, set START and PER below to what worn.py --add printed
// last time ([0, 0] and null to start a new read: PER is then worked out here and must stay the same for the whole read), run this
// in the page, wait until __W.done (about a minute), save __W.text to a file, then
//   python3 local/tools/worn.py --add <file>     adds the visit to worn_counts.json
//   python3 local/tools/worn.py                  writes the good mods (and --prices for the nightly copy)
// It opens an ascendancy's list in a hidden frame and reads each character's Path of Building code from the page's own code
// link, one every 3 seconds, and counts the mods on their rare items in the page: only the counts leave it.
(() => {
  // START: where the last visit stopped ([0, 0] the first time). PER: how many of each ascendancy, in ASC's order (null the first
  // time). MAX: reads this visit. TOTAL: reads in the whole read, shared out by players.
  const START = [0, 0], PER0 = null, MAX = 18, TOTAL = 108;
  const LEAGUE = location.pathname.split('/')[3], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ASC = ["Abyssal Lich", "Acolyte of Chayula", "Amazon", "Assassin", "Blood Mage", "Chronomancer", "Deadeye", "Disciple of Varashta", "Gemling Legionnaire", "Infernalist", "Infiltrator", "Invoker", "Knight", "Lich", "Martial Artist", "Master at Arms", "Oracle", "Pathfinder", "Ritualist", "Shaman", "Smith of Kitava", "Spirit Walker", "Stormweaver", "Tactician", "Titan", "Warbringer", "Witchhunter"];
  const KIND = { Ring: 'ring', Amulet: 'amulet', Belt: 'belt', Gloves: 'gloves', Boots: 'boots', Helmet: 'helmet', 'Body Armour': 'body', Jewel: 'jewel' };
  const norm = (l) => l.replace(/\{[^}]*\}/g, '').toLowerCase().replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim();   // as norm in worn.py
  const ta = document.createElement('textarea'), un = (s) => { ta.innerHTML = s; return ta.value; };
  async function dec(code) { const b = code.trim().replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b + '='.repeat((4 - b.length % 4) % 4)), u = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).text(); }
  const W = window.__W = { done: false, builds: 0, tried: 0, err: [], count: {}, share: {}, nb: {}, found: {}, next: START.slice(), out: null };
  // each ascendancy's share of players: the class tiles of this page ("Master at Arms 23%"). With a class picked they read 100% and 0%.
  const PLAY = {}; for (const o of document.querySelectorAll('[role="option"]')) { const m = (o.textContent || '').replace(/\s+/g, ' ').trim().match(/^(.+?)\s*([\d.]+)%$/); if (m && ASC.includes(m[1].trim())) PLAY[m[1].trim()] = +m[2]; }
  const sum = ASC.reduce((s, a) => s + (PLAY[a] || 0), 0), top = Math.max(0, ...Object.values(PLAY));
  if (Object.keys(PLAY).length !== ASC.length || top >= 99 || sum < 90) { W.err.push('no share of players for every ascendancy on this page: open the builds page with no class picked'); W.done = true; return 'stopped: ' + W.err[0]; }
  const PER = PER0 || ASC.map((a) => Math.max(1, Math.round(TOTAL * PLAY[a] / sum)));
  async function links(asc, PER) {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:1300px;height:900px;opacity:0.01;pointer-events:none;z-index:-1';
    f.src = '/poe2/builds/' + LEAGUE + '?class=' + encodeURIComponent(asc); document.body.append(f);
    try {
      let L = []; for (let i = 0; i < 80; i++) { await wait(250); const d = f.contentDocument; if (!d) continue; L = [...d.querySelectorAll('a[href*="/character/"]')].map((a) => a.getAttribute('href').split('#')[0].split('?')[0]); const tx = (d.querySelector('main') || d.body || {}).innerText || '', fm = tx.match(/Found\s+([\d,.\s]+?)\s+characters/); if (fm) W.found[asc] = +fm[1].replace(/\D/g, ''); if (L.length >= PER || /Found 0\b/.test(tx)) break; }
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
      const C = W.count[k] = W.count[k] || {}; C[ai] = (C[ai] || 0) + 1; const S = W.share[k] = W.share[k] || {};   // per ascendancy: { index: items }
      for (const m of mods) { if (!m) continue; const e = S[m] = S[m] || {}; e[ai] = (e[ai] || 0) + 1; }
    }
  }
  (async () => {
    // the league of the page it runs in: its name, and the name in the form the code links use
    const ix = await (await fetch('/poe2/api/data/index-state')).json(), lg = (ix.buildLeagues || []).concat(ix.economyLeagues || []).find((l) => l.url === LEAGUE);
    if (!lg) { W.err.push('poe.ninja lists no league called ' + LEAGUE); W.done = true; return; }
    const NAME = lg.name, OVER = NAME.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    out: for (let ai = START[0]; ai < ASC.length; ai++) {
      let L = []; try { L = await links(ASC[ai], PER[ai]); } catch (e) { W.err.push(ASC[ai] + ': ' + (e && e.message)); }
      for (let o = ai === START[0] ? START[1] : 0; o < L.length; o++) {
        if (W.tried >= MAX) { W.next = [ai, o]; break out; }
        const m = L[o].match(/character\/([^/]+)\/([^/]+)$/); W.next = [ai, o + 1]; if (!m) continue; W.tried++;
        try {
          const r = await fetch('/poe2/pob/raw/overview/code?overview=' + OVER + '&type=exp&account=' + m[1] + '&name=' + m[2]);
          if (r.status === 429 || r.status === 403) { W.err.push(ASC[ai] + ' ' + r.status + ', retry after ' + r.headers.get('retry-after')); W.next = [ai, o]; break out; }   // refused: stop at once, this one is read next visit
          if (r.ok) { take(await dec(await r.text()), ai); W.builds++; W.nb[ai] = (W.nb[ai] || 0) + 1; }
        } catch (e) { /* a character that cannot be read is skipped */ }
        await wait(3000);
      }
      W.next = [ai + 1, 0];
    }
    // what leaves the page: counts only, no character and no code. One line of JSON, then "#kind|a:n,a:n" (items of that kind per
    // ascendancy index) and under it "mod|a:n,a:n": worn.py --add reads it
    const pr = (o) => Object.entries(o).map(([a, n]) => a + ':' + n).join(',');
    W.out = { v: 2, league: NAME, at: new Date().toISOString().slice(0, 10), builds: W.builds, start: START, next: W.next, per: PER, nb: W.nb, found: W.found, play: PLAY };
    W.text = JSON.stringify(W.out) + '\n' + Object.keys(W.count).map((k) => '#' + k + '|' + pr(W.count[k]) + Object.entries(W.share[k] || {}).map(([m, v]) => '\n' + m + '|' + pr(v)).join('')).join('\n');
    W.done = true;
  })();
  return 'started';
})()
