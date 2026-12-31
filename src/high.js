// ===== High-end items (30 Dec 2026): the mods top players wear together, a way to make each set, and what goes well with a mod. HIGH_DATA is local/data/high.json (local/tools/high.js),
// put in front of this by build.py. The figures are a played-out plan at the prices of that day: Plan it works it out again with today's. docs/crafting.md, High-end items =====
(() => {
  const H = window.HIGH_DATA || { sets: [], kinds: {} }, RES = 'AnyOf:FireResistance+ColdResistance+LightningResistance', ele = (f) => (/^(Fire|Cold|Lightning)Resistance$/.test(f) ? RES : f);
  const group = (s) => (/^Body/.test(s) ? 'Body_Armours' : (/^(Gloves|Boots|Helmets|Shields)/.exec(s) || [s])[0]), NAME = { Body_Armours: 'Body armour', Foci: 'Foci', One_Hand_Maces: 'One-hand maces' }, word = (g) => NAME[g] || g.replace(/_/g, ' ');
  const ORDER = ['Rings', 'Amulets', 'Belts', 'Helmets', 'Body_Armours', 'Gloves', 'Boots', 'Shields', 'Foci'], groups = () => { const L = [...new Set(H.sets.map((x) => x.g))]; return L.sort((a, b) => ((ORDER.indexOf(a) + 99) % 99) - ((ORDER.indexOf(b) + 99) % 99) || a.localeCompare(b)); };
  const cap = (t) => t.replace(/^[a-z]/, (c) => c.toUpperCase()), div = (n) => (n >= 10 ? Math.round(n) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2)), n1 = (n) => (n >= 10 ? Math.round(n) : n);
  const stage = (s, n) => (s.on === 'w' ? 'White and magic' : s.on === '0' ? 'Rare, none of them on yet' : s.on + ' of ' + n + ' on');
  /** One orb with its omens, how often a finished item takes it, and how often it lands one of the mods. */
  const use = ([k, n, hit], c) => { const L = k.split('|'); return `<li>${c.ico(L[0], 'xs')}<span><b>${c.esc(L[0])}</b>${L.length > 1 ? ' with ' + c.esc(L.slice(1).join(' and ')) : ''} <span class="note">\u00d7${n1(n)}${hit ? ', ' + hit + '% to land one' : ''}</span></span></li>`; };
  /** Where the money goes, in a sentence. */
  function gist(x) {
    const n = x.fams.length, top = x.steps.slice().sort((a, b) => b.div - a.div)[0], all = x.steps.reduce((s, y) => s + y.div, 0) || 1, early = x.steps.filter((s) => s.on === 'w' || s.on === '0').reduce((s, y) => s + y.quit, 0);
    return (top.on === 'w' ? 'Most of it goes into finding a base that starts well' : top.on === '0' ? 'Most of it goes into the first mod' : +top.on === n - 1 ? 'The last mod takes most of it' : 'Most of it goes in with ' + top.on + ' of ' + n + ' on') + ` (${Math.round(100 * top.div / all)}%).` + (early >= 40 ? ` ${early}% of bases are dropped before one of the mods is on: a new base is cheaper than saving a bad one.` : '');
  }
  function html(S, c) {
    if (!H.sets.length) return '<p class="note">No list yet.</p>'; const G = groups(), g = G.includes(S.highKind) ? S.highKind : G[0], L = H.sets.filter((x) => x.g === g), K = H.kinds[g];
    return `<p class="note">The mods top players wear together, and how to make them. It is luck: the figures say what a run costs, not what yours will. Each at tier 2 or better, at prices of ${c.esc(c.day(H.at))}.</p><label class="f inline">Kind of item <select id="high-kind">${G.map((x) => `<option value="${x}"${x === g ? ' selected' : ''}>${c.esc(word(x))}</option>`).join('')}</select></label>`
      + L.map((x) => `<section class="hi"><div class="hi-h"><ul class="hi-m">${x.text.map((t) => `<li>${c.esc(cap(t))}</li>`).join('')}</ul><button class="btn small" type="button" data-hiplan="${H.sets.indexOf(x)}">Plan it</button></div><p class="hi-f"><b class="num">About ${div(x.mean)} div</b> <span class="note">and ${x.bases} white ${c.esc(x.base)}${x.bases === 1 || /s$/.test(x.base) ? '' : 's'} for a finished one. A lucky run ${div(x.cost[0])}, a usual one ${div(x.cost[1])}, an unlucky one ${div(x.cost[2])}.</span></p>`
        + `<p class="note">Worn by ${x.n} of the ${K ? K.n + ' ' : ''}${c.esc(word(g).toLowerCase())} read, in ${x.asc} ascendancies.${x.n < 10 ? ' Few, so take it as an idea.' : ''}</p>`
        + `<details><summary>The method</summary><p class="note">${gist(x)}</p>${x.steps.map((s) => `<div class="hi-s"><h4>${stage(s, x.fams.length)}<span class="note num">${s.div < 0.01 ? 'next to nothing' : div(s.div) + ' div'}${s.quit ? ' \u00b7 ' + s.quit + '% of bases dropped here' : ''}</span></h4><ul class="hi-u">${s.use.map((u) => use(u, c)).join('')}</ul></div>`).join('')}<p class="note">What is used most at each point, for one finished item. Plan it says which one is next on yours.</p></details></section>`).join('')
      + `<p class="note">Read from the top ten of every ascendancy: ${c.esc(H.from || '')}. A mod this league no longer has is left out. No jewels: too many of theirs are gone.</p>`;
  }
  /** What people wear beside these mods, best first: [{ fam, p: how many of those wearing it have both, of: the mod it goes with }]. */
  function goes(slug, fams) {
    const K = H.kinds[group(slug)], have = fams.map(ele), best = new Map(); if (!K) return [];
    for (const f of have) for (const [x, p, k] of K.with[f] || []) { if (have.includes(x)) continue; const v = p * Math.sqrt(k), o = best.get(x); if (o) { o.v += v; if (p > o.p) { o.p = p; o.of = f; } } else best.set(x, { fam: x, p, of: f, v }); }
    return [...best.values()].sort((a, b) => b.v - a.v);
  }
  /** The mods top players wear together on this type of item, or on the kind where too few of the type were read: for the ready-made goals (readyGoals in craft_engine.js). */
  function worn(slug) { const G = H.goals; if (!G) return null; const g = G.K[slug] || G.K[group(slug)] || G.K[group(slug) + (/int/.test(slug) ? ':es' : ':not')]; return g ? { n: g.n, near: !G.K[slug], kind: word(group(slug)).toLowerCase(), L: g.L.map((x) => ({ fams: x.slice(0, -4).map((i) => G.F[i]), n: x[x.length - 4], asc: x[x.length - 3], share: x[x.length - 2], lift: x[x.length - 1] })) } : null; }
  window.craftHigh = { html, goes, worn, sets: H.sets, group, count: H.sets.length };
})();
