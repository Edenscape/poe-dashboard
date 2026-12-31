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
  const pills = (L, on, k) => `<div class="ls-k" role="group" aria-label="Kind of item">${L.map(([v, t]) => `<button type="button" class="ls-kb${v === on ? ' on' : ''}" aria-pressed="${v === on}" data-${k}="${v}">${t}</button>`).join('')}</div>`;
  const side = (c, art, h) => `<aside class="ls-s"><span class="ls-a" aria-hidden="true">${c.ico(art)}</span><div class="ls-i">${h}</div></aside>`;
  /** One kind of item: its sets as rows, cheap to dear on one scale, and the one picked beside them. */
  function html(S, c) {
    if (!H.sets.length) return '<p class="note">No list yet.</p>'; const G = groups(), g = G.includes(S.highKind) ? S.highKind : G[0], L = H.sets.filter((x) => x.g === g), K = H.kinds[g], ix = (x) => H.sets.indexOf(x), x = L.find((y) => ix(y) === S.highAt) || L[0], top = Math.max(...L.map((y) => y.cost[2]), 0.01), at = (v) => Math.max(0, Math.min(100, 100 * v / top)).toFixed(1), big = Math.max(...x.steps.map((s) => s.div), 0.01);
    const row = (y) => `<button type="button" class="hi${y === x ? ' on' : ''}" aria-pressed="${y === x}" data-hiat="${ix(y)}"><span class="hi-m">${y.text.map((t) => `<span>${c.esc(cap(t))}</span>`).join('')}</span><span class="hi-r" title="Lucky ${div(y.cost[0])}, usual ${div(y.cost[1])}, unlucky ${div(y.cost[2])} div"><i style="left:${at(y.cost[0])}%;right:${100 - at(y.cost[2])}%"></i><i class="hi-u1" style="left:${at(y.cost[1])}%"></i></span><b class="num">${div(y.mean)} div</b></button>`;
    return pills(G.map((k) => [k, c.esc(word(k))]), g, 'hikind') + `<div class="ls"><div class="ls-l">${L.map(row).join('')}<p class="note">For one finished item, each mod tier 2 or better, at prices of ${c.esc(c.day(H.at))}. It is luck: yours can cost more. Read from the top ten of every ascendancy: ${c.esc(H.from || '')}. No jewels: too many of theirs are gone.</p></div>`
      + side(c, x.base, `<span class="ls-p">${c.ico(x.base)}</span><h2>${c.esc(x.base)}</h2><p class="ls-q">${x.bases} white ${x.bases === 1 ? 'base' : 'bases'}, worn by ${x.n} of ${K ? K.n : 'those'} read${x.n < 10 ? '. Few, so take it as an idea' : ''}</p><p>Lucky <b>${div(x.cost[0])}</b>, usual <b>${div(x.cost[1])}</b>, unlucky <b>${div(x.cost[2])}</b> div</p><button class="btn primary" type="button" data-hiplan="${ix(x)}">Plan it</button><h3>Where the money goes</h3><ul class="hi-w">${x.steps.map((s) => `<li><div><span>${stage(s, x.fams.length)}</span><b>${s.div < 0.01 ? '0' : div(s.div)} div</b></div><span class="hi-b"><i style="width:${Math.max(1, 100 * s.div / big).toFixed(1)}%"></i></span><details><summary>${c.esc(s.use.length ? s.use[0][0].split('|')[0] : 'Nothing')}${s.use.length > 1 ? ' and ' + (s.use.length - 1) + ' more' : ''}${s.quit ? ', ' + s.quit + '% dropped here' : ''}</summary><ul class="hi-u">${s.use.map((u) => use(u, c)).join('')}</ul></details></li>`).join('')}</ul><p class="note">${gist(x)}</p>`) + '</div>';
  }
  // ----- Bases, Sort and what a filter lights up (1 Jan 2027): the same frame, a list and what is picked beside it. craft_app.js hands over the rows and the words
  const KINDS = [['', 'All'], ['w', 'Weapons'], ['a', 'Armour'], ['o', 'Off-hands'], ['j', 'Jewellery']], kindOf = (s) => (/^(Rings|Amulets|Belts)/.test(s) ? 'j' : /^(Shields|Bucklers|Foci|Quivers)/.test(s) ? 'o' : /^(Body|Helmets|Gloves|Boots)/.test(s) ? 'a' : 'w');
  /** The white bases worth buying, best first. o: { kind, sel, all, busy } */
  function shop(rows, o, c) {
    const R = rows.filter((r) => !o.kind || kindOf(r.s) === o.kind), n = 15, L = o.all || R.length <= n ? R : R.slice(0, n), x = R.find((r) => r.b === o.sel) || R[0]; if (!rows.length) return '';
    return pills(KINDS, o.kind || '', 'shopk') + (x ? `<div class="ls"><div class="ls-l"><div class="sh-g">${L.map((r) => `<button type="button" class="sh${r === x ? ' on' : ''}" aria-pressed="${r === x}" data-shop="${c.esc(r.b)}">${c.ico(r.b)}<b>${c.esc(r.b)}</b><span>${c.money(r.pay)}</span></button>`).join('')}</div>${L.length < R.length ? `<button class="btn small quiet" type="button" id="shop-more">${R.length - L.length} more</button>` : ''}</div>`
      + side(c, x.b, `<span class="ls-p">${c.ico(x.b)}</span><h2>${c.esc(x.b)}</h2><p class="ls-q">White, item level ${c.ilvl} or higher${x.also.length ? '. Also good: ' + c.esc(x.also.join(', ')) : ''}</p><dl class="sh-d"><div><dt>Pay up to</dt><dd>${c.money(x.pay)}</dd></div><div><dt>Currency a try</dt><dd>${c.money(x.r.c)}</dd></div></dl><a class="btn primary" target="_blank" rel="noopener" href="${c.esc(c.url(x))}">Find one</a><h3>Craft it</h3>${c.steps(x.r)}<h3>Good mods</h3><p class="note">${c.esc(x.want.map((w) => w.replace(/^(Gain #% of|Adds # to #) /, '')).join(', '))}</p>`) + '</div>' : '<p class="note">None of these is worth buying at today\u2019s prices.</p>');
  }
  /** Pasted drops, a heading for each answer. rows: [{ i, cls, tag, name, base, why, flag, rare, ask }], best first */
  function drops(rows, c) {
    const T = new Map(); rows.forEach((r) => { if (!T.has(r.tag)) T.set(r.tag, []); T.get(r.tag).push(r); }); const row = (r) => `<div class="sd">${r.base ? c.ico(r.base) : '<span></span>'}<div><b>${c.esc(r.name)}</b><p>${r.flag ? `<span class="pill warn">${c.esc(r.flag)}</span> ` : ''}${c.esc(r.why)}</p></div><button class="btn small quiet" type="button" data-dropopen="${r.i}">Open</button>${r.rare ? `<button class="btn small quiet" type="button" data-ask="${r.i}">Price</button>` : '<span></span>'}<button class="btn small quiet" type="button" data-dropdel="${r.i}" aria-label="Remove ${c.esc(r.name)}">\u2715</button>${r.ask}</div>`;
    return `<div class="sd-g">${[...T].map(([t, L]) => `<section><h2 class="${L[0].cls}">${c.esc(t)} ${L.length}</h2>${L.map(row).join('')}</section>`).join('')}</div>`;
  }
  /** How a few drops look on the ground with these rules: r.text is the filter, o what is ticked */
  function ground(r, o, c) {
    const D = [['Rusted Cuirass', 'normal'], ['Tasalian Focus', 'normal'], ['Massive Mitts', 'rare'], ['Wooden Club', 'normal'], ['Guardian Bow', 'magic'], ['Abyssal Cuirass', 'normal'], ['Prismatic Ring', 'magic'], ['Rawhide Boots', 'normal']], on = ([n, q]) => r.any && o[q] && (r.text.includes('"' + n + '"') || (n === 'Prismatic Ring' && o.jewel)); let lit = false;
    return `<h2>On the ground</h2><div class="gd">${D.map((d) => { const y = on(d), beam = y && !lit && o.beam; if (y) lit = true; return `<span class="gd-l gd-${d[1]}${y ? ' on' : ''}${beam ? ' gd-beam' : ''}">${c.esc(d[0])}</span>`; }).join('')}</div>`;
  }
  window.craftLists = { shop, drops, ground };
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
