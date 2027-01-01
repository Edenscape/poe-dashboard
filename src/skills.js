// ===== Skills and Try (1 Jan 2027): the skill picked stands in the column with its supports, the rest of them beside it =====
// ----- Every skill of the build: what the analysis says of it, and what the build code has in its sockets. The same group in two weapon sets is one skill
const SK = { of: null, pick: null, try: 'gems', slot: 0, all: false };
function skHere() { const k = charKey(); if (SK.of !== k) Object.assign(SK, { of: k, pick: null, try: 'gems', slot: 0, all: false }); return SK; }
function skList() {
  const r = rowsOf('c_skills'); if (!r) return null;
  const G = codeGroups(), used = new Set(), low = (s) => String(s || '').toLowerCase(), find = (n) => { const j = G.findIndex((g, i) => !used.has(i) && (g.active.some((a) => low(a.name) === low(n)) || low(g.label) === low(n))); if (j < 0) return null; used.add(j); return G[j]; };
  const L = r.map((d) => {
    const g = find(d.skill), a = g && g.active.find((x) => low(x.name) === low(d.skill)), m = /L(\d+)\s*Q(\d+)/.exec(d.level || ''), sups = g ? g.supports.map((s) => s.name) : String(d.supports || '').split(', ').map((s) => s.trim()).filter((s) => s && s !== 'No supports'), note = String(d.note || ''), pct = {};
    sups.forEach((n) => { const at = note.indexOf(n + ' '), v = at >= 0 && /^ (\d+(?:\.\d+)?)%/.exec(note.slice(at + n.length)); if (v) pct[n] = Number(v[1]); });
    const full = sups.length && Object.keys(pct).length === sups.length && /share of damage/i.test(note), say = full || (!sups.length && /share of damage/i.test(note)) ? '' : note.replace(/\s*Optimiser value (?:[\d.]+|-)\.?/i, '').trim();
    return { name: d.skill, lvl: a ? a.level : m ? Number(m[1]) : '', q: a ? a.quality : m ? Number(m[2]) : 0, cor: !!(a && a.cor), kind: d.kind || '', spirit: d.spirit_cost != null ? d.spirit_cost : d.spirit_saved || 0, now: d.spirit_saved || 0, sups, pct: full ? pct : {}, note: say, verdict: d.verdict, buff: !!d.is_buff, off: !!d.buff_off };
  });
  const sig = (g) => g.active.map((x) => x.name).join('|') + '#' + g.supports.map((s) => s.name).join('|'), seen = new Map();
  G.forEach((g, j) => { if (used.has(j)) return; const k = sig(g); if (seen.has(k)) { seen.get(k).n++; return; } const a = g.active[0], o = { name: a ? a.name : g.label, lvl: a ? a.level : '', q: a ? a.quality : 0, cor: !!(a && a.cor), kind: g.active.length > 1 ? 'With ' + g.active.slice(1).map((x) => x.name).join(', ') : '', spirit: 0, now: 0, sups: g.supports.map((s) => s.name), pct: {}, note: '', verdict: '', n: 1 }; seen.set(k, o); L.push(o); });
  L.forEach((x) => { if (x.name === 'Summon Squire') squireSay(x, G); });
  return L;
}
// A Knight's Squire (analysis/scripts/squire.py): what is in his sockets is his, and no number on the page holds what he does
function squireSay(x, G) {
  const g = G.find((y) => y.active[0] && y.active[0].name === 'Summon Squire'), use = g ? g.active.slice(1).map((a) => a.name) : [], S = window.aqD().squire || {}, and = use.length > 1 ? use.slice(0, -1).join(', ') + ' and ' + use[use.length - 1] : use[0];
  x.kind = use.length ? 'He uses ' + and : 'Nothing in his sockets'; x.verdict = '';
  x.note = (S.main ? 'This build looks made around him: ' + S.passives + ' of your ' + S.of + ' passives give something to companions, minions or allies. ' : '') + 'Path of Building has no damage for him and your build code does not hold his gear, so he is in none of the numbers here.';
}
const skMain = (L) => L.find((x) => /main/i.test(x.kind)) || L[0], skNow = (L) => L.find((x) => x.name === skHere().pick) || skMain(L);
const skDraw = () => ['sk_side', 'sk_spirit', 'sk_fight', 'sk_rest'].forEach((n) => dash.draw(n));
window.skDraw = skDraw; window.skList = skList;
function skPick(n) { skHere().pick = n; skDraw(); if (innerWidth <= 860) { const e = document.querySelector('.bs[data-side="skills"]'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
function skBtn(cls, name, sub, on) { const b = make('button', cls + (on ? ' on' : '')), t = make('span'); b.type = 'button'; b.setAttribute('aria-pressed', String(!!on)); t.append(make('b', null, name)); if (sub) t.append(make('small', null, sub)); b.append(pic(name, 'sk-p', 'gem', 'gem'), t); b.addEventListener('click', () => skPick(name)); return b; }
window.skPick = skPick;
dash.draw('sk_side', (box) => {
  box.replaceChildren(); const L = skList(); if (!L || !L.length) { box.append(make('p', 'pg-note', L ? 'No skills in this build.' : 'Loading\u2026')); return; }
  const x = skNow(L), top = Math.max(1, ...x.sups.map((s) => x.pct[s] || 0)), h = make('h2', 'sk-n', x.name), k = make('p', 'sk-k'), ul = make('ul', 'sk-s');
  k.append(...[x.lvl ? 'Level ' + x.lvl + (x.q ? ', ' + x.q + '% quality' : '') : '', x.kind].filter(Boolean).join('. ')); if (x.cor) k.append('. ', make('span', 'sk-cor', 'Corrupted')); if (x.n > 1) k.append(', in ' + x.n + ' weapon sets');
  x.sups.forEach((s) => { const li = make('li'), t = make('span', 'sk-t', s), v = x.pct[s]; if (v) { const b = make('i', 'sk-b'), f = make('i'); f.style.width = v / top * 100 + '%'; b.append(f); t.append(b); } li.append(pic(s, 'px-round', 'gem', 'gem'), t); if (v) li.append(make('b', null, signPct(v))); ul.append(li); });
  box.append(pic(x.name, 'sk-pic', 'gem', 'gem'), h, k); if (x.sups.length) box.append(ul); else box.append(make('p', 'pg-note', 'No supports'));
  if (x.buff) { const p = make('p', 'sk-on'); p.append('In game: ', buffToggle(x.name, !x.off)); box.append(p); }
  if (x.note || (x.verdict && !/^(Keep|Use)$/.test(x.verdict))) { const p = make('p', 'sk-note'); if (x.verdict && !/^(Keep|Use)$/.test(x.verdict)) p.append(make('b', null, x.verdict), '. '); p.append(x.note || ''); box.append(p); }
  if (x === skMain(L) && x.sups.length) { const b = make('button', 'co-lb', 'Swap a support'); b.type = 'button'; b.addEventListener('click', () => { trySet('gems'); selectTab('try'); }); box.append(b); }
});
dash.draw('sk_spirit', (box) => {
  box.replaceChildren(); const L = skList(); if (!L) return; const B = L.filter((x) => x.spirit > 0), max = maxSpirit(), on = B.filter((x) => x.now > 0), used = on.reduce((s, x) => s + x.now, 0), now = skNow(L).name; box.closest('section').hidden = !B.length; if (!B.length) return;
  const h = make('div', 'sk-h'), v = make('p', used > max ? 'sk-over' : null), bar = make('div', 'sk-bar'), g = make('div', 'sk-g'); v.append(make('b', null, String(used)), ' of ' + max); h.append(make('h2', 'pg-h2', 'Spirit'), v);
  bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', used + ' of ' + max + ' Spirit used'); on.forEach((x) => { const i = make('i'); i.style.flexGrow = x.now; i.title = x.name + ': ' + x.now; bar.append(i); }); if (used < max) { const i = make('i', 'sk-free'); i.style.flexGrow = max - used; i.title = (max - used) + ' spare'; bar.append(i); }
  B.forEach((x) => g.append(skBtn('sk-c', x.name, x.spirit + (x.off ? ', off' : x.verdict === 'Drop' ? ', leave it off' : !x.now ? ', not on' : ''), x.name === now))); box.append(h, bar, g);
});
dash.draw('sk_fight', (box) => {
  box.replaceChildren(); const R = window.aqD().rotation, L = skList(); if (!L) return; if (!R || !Array.isArray(R.order) || !R.order.length) { box.append(make('p', 'pg-note', 'The order to press your skills shows after the next analysis.')); return; }
  const now = skNow(L).name, s = (n) => n + (n === 1 ? ' second' : ' seconds'), ol = make('ol', 'sk-seq');
  R.order.forEach((w) => { const li = make('li'), b = skBtn('sk-f', w.skill, w.when, w.skill === now); b.title = [w.with && w.with.length ? 'With ' + w.with.join(', ') : '', w.every_s ? 'Ready every ' + s(w.every_s) : w.glory ? 'Needs ' + w.glory + ' Glory' : '', w.lasts_s ? 'Lasts ' + s(w.lasts_s) : '', w.per_s ? w.per_s + ' a second' : ''].filter(Boolean).join('. '); li.append(b); ol.append(li); }); box.append(ol);
  (R.notes || []).forEach((t) => box.append(make('p', 'pg-note', t)));
});
dash.draw('sk_rest', (box) => {
  box.replaceChildren(); const L = skList(); if (!L) return; const R = window.aqD().rotation || {}, said = new Set((R.order || []).map((w) => w.skill)), now = skNow(L).name, X = L.filter((x) => !(x.spirit > 0) && !said.has(x.name)); box.closest('section').hidden = !X.length; X.forEach((x) => box.append(skBtn('sk-c', x.name, x.sups.length ? x.sups.length + (x.sups.length === 1 ? ' support' : ' supports') : '', x.name === now)));
});

// ===== Try: the supports of the main skill in the column, what to put in place of the one picked beside it =====
const TRY_SEC = { gems: 'sec-try-gems', item: 'sec-try-item', ups: 'sec-try-ups', tree: 'sec-try-tree', buffs: 'sec-try-buffs' };
function trySet(k) { skHere().try = k; Object.keys(TRY_SEC).forEach((x) => { const e = document.getElementById(TRY_SEC[x]); if (e) e.hidden = x !== k; }); document.querySelectorAll('[data-try]').forEach((b) => { const on = b.dataset.try === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); ['try_slots', 'try_gems'].forEach((n) => dash.draw(n)); }
window.trySet = trySet;
document.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => trySet(b.dataset.try)));
/** the support in each socket with what is being tried */
function tryGems(L, S) { return L.gems.now.map((n, i) => S.gems[i] || (Array.from(S.ups).map((k) => L.ups[k]).find((u) => u && u.gem && u.gem[0] === i) || { gem: [i, n] }).gem[1]); }
dash.draw('try_slots', (box) => {
  box.replaceChildren(); const K = skList(), L = lvData(); if (!K || !K.length) return; const x = skMain(K); box.append(pic(x.name, 'sk-pic', 'gem', 'gem'), make('h2', 'sk-n', x.name)); if (!L || !L.gems || !L.gems.now.length) return;
  const E = tryGems(L, lvTrial(L)), ul = make('ul', 'sk-s sk-sw'), T = skHere(); box.append(make('p', 'sk-k', 'Swap one support'));
  L.gems.now.forEach((n, i) => { const li = make('li'), b = make('button', 'sk-c' + (T.try === 'gems' && T.slot === i ? ' on' : '')), t = make('span'); b.type = 'button'; t.append(make('b', null, E[i])); if (E[i] !== n) t.append(make('small', null, 'for ' + n)); b.append(pic(E[i], 'px-round', 'gem', 'gem'), t); b.addEventListener('click', () => { T.slot = i; T.all = false; trySet('gems'); }); li.append(b); ul.append(li); }); box.append(ul);
});
dash.draw('try_gems', (box) => {
  box.replaceChildren(); const L = lvData(); if (!L || !L.gems || !Object.keys(L.gems.r).length) { box.append(make('p', 'pg-note', 'Press Analyse once and this will work.')); return; }
  const T = skHere(), g = L.gems, i = Math.min(T.slot, g.now.length - 1), S = lvTrial(L), E = tryGems(L, S), mine = g.now[i], fam = (n) => g.fam[n] || n, others = E.filter((x, j) => j !== i).map(fam), none = g.none[i], div = {}; (rowsOf('lineage_prices') || []).forEach((r) => { div[r.name] = r.div; });
  const all = Object.keys(g.r).filter((x) => g.r[x][i] != null && x !== mine && others.indexOf(fam(x)) < 0).sort((a, b) => g.r[b][i] - g.r[a][i]), M = all.filter((x) => g.r[x][i] !== none), un = all.filter((x) => g.r[x][i] === none), show = T.all ? M : M.slice(0, 8), top = Math.max(1, ...M.slice(0, 8).map((x) => Math.abs(g.r[x][i])));
  const set = (n) => lvEdit((X) => { Array.from(X.ups).forEach((k) => { const u = L.ups[k]; if (u && u.gem && u.gem[0] === i) X.ups.delete(k); }); if (n && n !== mine) X.gems[i] = n; else delete X.gems[i]; });
  const h = make('div', 'sk-h'); h.append(make('h2', 'pg-h2', 'Instead of ' + mine), make('p', null, 'Boss DPS')); const ul = make('ul', 'tg');
  const row = (n, v) => { const li = make('li'), b = make('button', 'tg-r' + (E[i] === n ? ' on' : '')), m = make('span', 'tg-m'), f = make('i'), dear = div[n] != null && !noTrade() && g.lin.indexOf(n) >= 0; b.type = 'button'; b.setAttribute('aria-pressed', String(E[i] === n)); b.title = E[i] === n ? 'Take it off again' : 'Try it on'; if (v != null) { const w = Math.min(50, Math.abs(v) / top * 50); f.className = v < 0 ? 'neg' : ''; f.style.width = w + '%'; f.style[v < 0 ? 'right' : 'left'] = '50%'; m.append(f); } else m.hidden = true; b.append(pic(n, 'px-round', 'gem', 'gem'), make('span', 'tg-n', n), m, make('b', v > 0 ? 'cl-up' : v < 0 ? 'cl-down' : 'tg-q', v == null ? 'not scored' : signPct(v / 100)), make('span', 'tg-d', dear ? (div[n] < 1 ? '<1' : Math.round(div[n])) + ' div' : '')); b.addEventListener('click', () => set(E[i] === n ? '' : n)); li.append(b); return li; };
  show.forEach((n) => ul.append(row(n, g.r[n][i]))); if (T.all) un.forEach((n) => ul.append(row(n, null))); box.append(h, ul);
  const more = M.length - 8 + un.length; if (more > 0) { const b = make('button', 'co-lb', T.all ? 'Show fewer' : more + ' more'); b.type = 'button'; b.addEventListener('click', () => { T.all = !T.all; dash.draw('try_gems'); }); box.append(b); if (T.all && un.length) box.append(make('p', 'pg-note', 'Not scored: Path of Building cannot see when these work, so they may well do something.')); }
});
