// ===== Build and Upgrades (1 Jan 2027): the gear with the plan's numbers on it, the step picked beside it, and what a number of divines buys =====
// ----- What is picked. On Build it is a slot, a step without one, or nothing: then the step to do next. It goes back to nothing for another character
const BD = { of: null, key: null, rank: null, n: null, up: null, by: '' };
function bdHere() { const k = charKey(); if (BD.of !== k) Object.assign(BD, { of: k, key: null, rank: null, n: null, up: null, fix: null, by: '' }); return BD; }
const bdRow = (rank) => (rowsOf('c_upgrades') || []).find((d) => Number(d.rank) === Number(rank)) || null;
const PART = /^(weapon \d|ring \d|weapon|ring|body armour|helmet|gloves|boots|belt|amulet|life flask|mana flask|charm \d|charm|shield|quiver|focus)\s+with\s+(.+)$/i;
/** a step's name without what the picture beside it says already: "Weapon 1 with +10 to Maximum Rage" is "+10 to Maximum Rage" */
function bdTitle(d) { const t = String(d.upgrade || '').replace(/ \(\d+ points?\)$/, ''), m = PART.exec(t); return m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : t; }
function bdSub(d) { const t = String(d.upgrade || ''), m = /^(.+?) in weapon set (\d)/.exec(t); return PART.test(t) ? PART.exec(t)[1] : m ? 'Weapon set ' + m[2] : isTreeUp(d) ? 'Passive' : d.slot && t.toLowerCase().indexOf(String(d.slot).toLowerCase()) < 0 ? d.slot : ''; }
const bdName = (d) => bdTitle(d).replace(/ in weapon set \d$/, '');
window.bdName = bdName; window.bdSub = bdSub;
const bdItems = () => GS.main.items || {};
/** the square on the picture this step is for */
function bdKey(d) { const I = bdItems(), s = String((d && d.slot) || '').toLowerCase(); if (!s) return null; const v = (GS.main.vis || []).find((x) => { const l = x.slot.toLowerCase(); return l === s || (s === 'ring' && /^ring/.test(l)) || (s === 'weapon' && /^weapon 1/.test(l)); }); return v ? v.key : Object.keys(I).find((k) => I[k].slot.toLowerCase() === s) || null; }
/** the step under the pointer of the page: {d, it}. d can be missing (a slot with nothing to change), it too (a passive) */
function bdNow() {
  const B = bdHere(), up = rowsOf('c_upgrades') || [];
  if (B.rank) { const d = bdRow(B.rank); if (d && !isDone(d)) return { d, it: (GS.main.vis || []).find((x) => x.key === bdKey(d)) }; B.rank = null; }
  if (B.key) { const it = (GS.main.vis || []).find((x) => x.key === B.key); if (it) { const b = slotBest(it.slot, up); return { d: b && b.inn ? b.u : null, idea: b && !b.inn, it, picked: true }; } B.key = null; }
  const d = window.leadUp(); return { d, it: d && !d.sym ? (GS.main.vis || []).find((x) => x.key === bdKey(d)) : null };
}
const bdDraw = () => ['bd_step', 'bd_item', 'bd_rest'].forEach((n) => dash.draw(n));
function bdMark() {   // the picture says what is picked, and which pieces the divines on the line buy
  const w = bdNow(), k = (w.it && w.it.key) || null, buys = bdBuy.has;
  document.querySelectorAll('.bs .nj-tile[data-key]').forEach((b) => { b.classList.toggle('sel', b.dataset.key === k); b.classList.toggle('out', !!b.dataset.no && !!buys && !buys.has(Number(b.dataset.no))); });
}
window.bdAfter = () => { bdDraw(); bdMark(); };   // the picture is read from the build code, which can come after the plan
window.bdPick = (key) => { const B = bdHere(); B.key = key; B.rank = null; bdDraw(); bdMark(); bdShow(); };
const bdPickRank = (r) => { const B = bdHere(); B.rank = Number(r); B.key = null; bdDraw(); bdMark(); bdShow(); };
const bdShow = () => { if (innerWidth <= 1100) { const e = document.getElementById('sec-lead'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
/** the number a square carries: the step of the plan for its slot */
window.bdNo = (it, up) => { const b = slotBest(it.slot, up), n = b && b.inn ? stepNo(b.u) : ''; return n ? { n, rank: Number(b.u.rank), t: b.u.upgrade } : null; };

// ----- The step, the way it stands on every page (leadCard in lead.js), with a shorter name. A slot with no step says so
dash.draw('bd_step', (box) => {
  const w = bdNow(), next = !w.picked && !bdHere().rank; if (next && (!w.d || w.d.sym)) { leadDraw(box); return; } if (!rowsOf('c_upgrades')) return;
  box.replaceChildren(); box.classList.remove('nj-off', 'ld-bad');
  if (w.d) {
    const n = stepNo(w.d), c = leadCard(w.d), go = c.querySelector(':is(.upc-link, .up-run)') || c.querySelector('.nj-donebtn'); c.classList.add('up-first'); if (go) go.classList.add('up-go');
    { const k = c.querySelector('.nj-donebtn'); if (k) k.addEventListener('click', () => { BD.key = BD.rank = null; }); }   // ticked off: on to the next one
    box.append(make('p', 'un-h', (next ? 'Do this next' + (n > 1 ? ', step ' + n : '') : 'Step ' + n) + (w.it ? '. ' + w.it.slot + ', ' + w.it.name : '')), bdCard(c, w.d)); return;
  }
  box.append(make('p', 'un-h', w.it.slot), make('h2', 'un-t', w.it.name), gearStep(w.it, rowsOf('c_upgrades') || []));
});
/** the card with the short name on it */
function bdCard(c, d) { const h = c.querySelector('.upc-t > b'); if (h && !d.sym) h.textContent = bdTitle(d); c.querySelectorAll('.upc-t > .nj-nslot').forEach((x) => x.remove()); return c; }
window.bdCard = bdCard;

// ----- What to look for: the lines the new piece adds, the ones to keep, and the one it takes the place of. Under it the item worn, with its tiers and rolls
const bdLoss = (d) => { const m = /You lose: (.+?)\.(?: |$)/.exec(String(d.tradeoff || '')); return m ? m[1].split('; ') : []; };
const bdPlain = (s) => String(s).replace(/\{[^}]*\}/g, '').trim();
dash.draw('bd_item', (box) => {
  box.replaceChildren(); const w = bdNow(), it = w.it; box.classList.toggle('nj-off', !it); if (!it) return;
  if (w.d && PART.test(w.d.upgrade || '')) {
    const cut = bdLoss(w.d), low = (s) => bdPlain(s).toLowerCase(), hit = (m) => cut.some((c) => low(m).indexOf(low(c)) >= 0 || low(c).indexOf(low(m)) >= 0), add = PART.exec(w.d.upgrade)[2].split(/ and (?=[+\d]|Adds |Gain )/), ul = make('ul', 'bd-l');
    add.forEach((t) => ul.append(make('li', 'bd-new', t.charAt(0).toUpperCase() + t.slice(1)))); const mods = window.gearLines(it).map(bdPlain).filter(Boolean), keep = mods.filter((m) => !hit(m)), out = mods.filter(hit);
    keep.slice(0, 7).forEach((m) => ul.append(make('li', null, m))); (out.length ? out : cut).forEach((m) => { const l = make('li', 'bd-cut'); l.append(make('span', 'vh', 'Instead of '), m); ul.append(l); });
    box.append(make('h3', 'pg-h3', 'Look for'), ul);
  }
  const f = make('details', 'bd-i'), s = make('summary', 'co-lb', w.d ? 'The one you wear' : 'Its mods'); f.open = !w.d || !!BD.card; f.addEventListener('toggle', () => { if (w.d) BD.card = f.open; }); f.append(s, GS.main.card ? GS.main.card(it) : ''); box.append(f);
});
// ----- under the picture: the steps that are no piece of gear
dash.draw('bd_rest', (box) => {
  box.replaceChildren(); const L = openAll().filter((d) => !bdKey(d)), sel = Number((bdNow().d || {}).rank); if (!rowsOf('c_upgrades')) return;
  const [rows, mb] = upMore('bdr', L, 4, () => dash.draw('bd_rest'));
  rows.forEach((d) => { const b = make('button', 'bd-r' + (sel === Number(d.rank) ? ' on' : '')), c = costCell(d)[0]; b.type = 'button'; b.append(make('span', 'bd-n', String(stepNo(d))), make('span', 'bd-t', bdName(d) + (/^Weapon set/.test(bdSub(d)) ? ', ' + bdSub(d).toLowerCase() : '')), make('span', 'bd-c', c)); b.addEventListener('click', () => bdPickRank(d.rank)); box.append(b); });
  if (mb) box.append(mb);
});

// ----- The divines. Every step that has a price, up to its search limit: for each whole divine the set that helps the plan picked most. Steps without a price (passives, gems you
// have) are in it from the start. The gains are the plan's own, multiplied, so it is an estimate and says so
const bdPrice = (d) => { if (FREE_COST[d.cost] || d.cost === 'Points') return 0; const c = costOf(d); return c && c.div > 0 ? c.div : 0; };
/** L: [{rank, div, dps, ehp}] as shares (0.1 is 10%). For every half divine up to the whole: the ranks bought. Pure */
function bdSets(L, id) {
  const wt = id === 'ehp' ? [0.25, 1] : id === 'balanced' ? [1, 1] : [1, 0.25], U = L.filter((x) => x.div > 0).map((x) => ({ x, c: Math.max(1, Math.round(x.div * 2)), v: Math.max(1e-4, wt[0] * Math.log(1 + x.dps) + wt[1] * Math.log(1 + x.ehp)) }));
  const T = U.reduce((s, u) => s + u.c, 0), best = Array.from({ length: T + 1 }, () => ({ v: 0, s: [] }));
  U.forEach((u) => { for (let n = T; n >= u.c; n--) { const y = best[n - u.c]; if (y.v + u.v > best[n].v + 1e-9) best[n] = { v: y.v + u.v, s: y.s.concat(u.x) }; } });
  return best;
}
window.bdSets = bdSets;
const bdBuy = { has: null };
dash.draw('bd_money', (box) => {
  box.replaceChildren(); bdBuy.has = null; const R = rowsOf('c_upgrades'), run = (rowsOf('c_run') || [])[0], off = () => { box.classList.add('nj-off'); bdMark(); };
  if (!R || !run || noTrade()) { off(); return; }
  const est = (v) => (typeof v === 'number' ? v / 100 : 0), all = openAll().map((d) => ({ rank: Number(d.rank), div: bdPrice(d), dps: est(d.gain_map), ehp: est(d.gain_ehp) })), pay = all.filter((x) => x.div > 0), free = all.filter((x) => !x.div), c = (rowsOf('roster') || []).find((r) => r.id === charKey()), F = c ? deskFigs(c) : [], base = { dps: (F.find((f) => f[1] === 'DPS') || [0])[0], ehp: (F.find((f) => f[1] === 'EHP') || [0])[0] };
  if (pay.length < 2 || !base.dps || !base.ehp) { off(); return; }
  box.classList.remove('nj-off'); const p = planPicked(planUnit()), S = bdSets(pay, p ? p.id : 'balanced'), top = Math.ceil((S.length - 1) / 2), at = (n) => { const s = S[Math.min(S.length - 1, Math.floor(n * 2))].s, m = (k) => free.concat(s).reduce((q, x) => q * (1 + x[k]), 1); return { s, dps: m('dps') - 1, ehp: m('ehp') - 1, div: s.reduce((q, x) => q + x.div, 0) }; }, P = Array.from({ length: top + 1 }, (_, n) => at(n));
  const B = bdHere(), bud = savedBudget(); if (B.n == null) B.n = Math.min(top, bud || top);
  // two lines over one scale of divines, each in a half of its own with today's figure as a thin line
  const W = 1000, H = 330, half = [[46, 146], [196, 284]], keys = ['dps', 'ehp'], Y = keys.map((k, i) => { const v = P.map((q) => q[k]).concat(0), lo = Math.min(...v), hi = Math.max(...v), g = Math.max(hi - lo, 0.02); return (x) => half[i][1] - (x - lo) / g * (half[i][1] - half[i][0]); });
  const path = (k, i) => P.map((q, n) => (n ? 'H' + (n / top * W).toFixed(1) + 'V' : 'M0 ') + Y[i](q[k]).toFixed(1)).join('');
  const h = make('div', 'bm-h'), t = make('h2', 'pg-h2'), lab = make('label'), say = make('p', 'bm-s'), plot = make('div', 'bm-p'), mk = make('i', 'bm-m'), pts = keys.map((k) => make('i', 'bm-d bm-' + k)), tx = keys.map((k) => make('p', 'bm-t bm-t-' + k)), r = make('input', 'bm-r'), ends = make('div', 'bm-e');
  lab.htmlFor = 'bd-div'; t.append(lab); h.append(t, say); plot.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + keys.map((k, i) => '<path class="bm-0" d="M0 ' + Y[i](0).toFixed(1) + 'H' + W + '"/><path class="bm-l bm-l-' + k + '" d="' + path(k, i) + '"/>').join('') + '</svg>'; plot.append(mk, ...pts, ...tx);
  r.type = 'range'; r.id = 'bd-div'; r.min = 0; r.max = top; r.step = 1; r.value = B.n; ends.append(make('span', null, '0 div'), make('span', null, 'Now ' + deskBig(base.dps) + ' DPS, ' + deskBig(base.ehp) + ' EHP'), make('span', null, top + ' div'));
  const paint = () => {
    const n = B.n = Number(r.value), q = P[n], x = n / top * 100, end = x > 62; lab.textContent = n + (n === 1 ? ' divine' : ' divines'); say.textContent = q.s.length ? q.s.length + (q.s.length === 1 ? ' piece' : ' pieces') + ', up to ' + fmtDiv(q.div) + ' div' : 'No gear yet'; mk.style.left = x + '%';
    keys.forEach((k, i) => { const v = q[k], y = Y[i](v) / H * 100; pts[i].style.left = x + '%'; pts[i].style.top = y + '%'; tx[i].replaceChildren(make('b', null, '\u2248' + deskBig(base[k] * (1 + v)) + ' ' + k.toUpperCase()), ' ', make('small', v <= -0.0005 ? 'pt-neg' : null, signPct(v * 100))); tx[i].style.left = end ? '' : x + '%'; tx[i].style.right = end ? 100 - x + '%' : ''; tx[i].style.top = (i ? half[1][1] / H * 100 : y) + '%'; tx[i].classList.toggle('bm-lo', !!i || !end); });
    r.setAttribute('aria-valuetext', lab.textContent + ': ' + tx.map((e) => e.textContent).join(', ')); r.style.setProperty('--at', x + '%'); bdBuy.has = new Set(free.concat(q.s).map((y) => y.rank)); bdMark();
  };
  r.addEventListener('input', paint); box.append(h, plot, r, ends); paint();
});
dash.draw('bd_area', (box) => { box.replaceChildren(); const S = standing(), a = S && rowsOf('c_upgrades') ? areaBox(S) : null; box.classList.toggle('nj-off', !a); if (a) box.append(a); });

// ===== Upgrades: the plan as one list, the step picked beside it =====
const UL_BY = { dps: 'gain_map', ehp: 'gain_ehp' };
const ulId = (d) => (d.sym ? 'x' + d.upgrade : Number(d.rank)), ulFixes = () => topSteps(9).filter((x) => x.sym);
// the row pressed, a thing to fix first included (they all have the rank 'fix', so their words tell them apart), while it is still on the list
const ulNow = () => { const B = bdHere(), f = B.fix && ulFixes().find((x) => ulId(x) === ulId(B.fix)), d = B.up ? bdRow(B.up) : null; return f ? f : d && !isDone(d) ? d : window.leadUp() || openAll()[0] || null; };
dash.draw('up_list', (box) => {
  box.replaceChildren(); const R = rowsOf('c_upgrades'); if (!R || !rowsOf('c_run')) return;
  const B = bdHere(), fixes = ulFixes(), L = openAll(), now = ulNow(), by = UL_BY[B.by], id = ulId; if (by) L.sort((a, b) => (b[by] || 0) - (a[by] || 0));
  if (!L.length && !fixes.length) { box.append(make('p', 'pg-note', 'Nothing left on your list.')); } else {
    const h = make('div', 'ul-h'), th = (k, t) => { const b = make('button', 'ul-k' + (B.by === k ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', String(B.by === k)); b.title = B.by === k ? 'Back to the order of the plan' : 'Most ' + t + ' first'; b.addEventListener('click', () => { B.by = B.by === k ? '' : k; dash.draw('up_list'); }); return b; }; h.append(th('dps', 'DPS'), th('ehp', 'EHP'), make('span', null, noTrade() ? '' : 'Up to')); box.append(h);
    const gain = (v, e, n) => make('span', 'ul-g' + (v <= -0.05 ? ' pt-neg' : ''), typeof v === 'number' && Math.abs(v) >= 0.05 ? (e || '') + signPct(v) + (n || '') : '');
    const ol = make('ol', 'ul'); fixes.concat(L).forEach((d) => {
      const li = make('li'), b = make('button', 'ul-r' + (now && id(now) === id(d) ? ' on' : '')), w = make('span', 'ul-w'), e = d.scen === 'estimate' ? '\u2248' : '', need = d.sym ? [] : needOf(d).map(stepNo).filter(Boolean); b.type = 'button'; if (d.rank) b.dataset.rank = d.rank; b.setAttribute('aria-current', String(!!(now && id(now) === id(d))));
      const sub = [d.sym ? d.have || '' : bdSub(d), need.length ? 'after step ' + need.join(' and ') : d.nodes && d.nodes.from_levels ? 'when you level' : '', !d.sym && apart(d) ? 'unsure' : ''].filter(Boolean).join(', '); w.append(make('b', null, d.sym ? d.upgrade : bdName(d))); const sm = sub ? make('small', null, sub) : null; if (sm) { w.append(sm); if (!d.sym) window.roughPut(d, (t) => { sm.textContent = sub + ', estimate ' + t; }); }
      b.append(make('span', 'bd-n' + (d.sym ? ' bad' : ''), d.sym ? '!' : String(stepNo(d))), d.sym ? sy(d.sym, 'ul-s') : rowPic(d, 'ul-p'), w, gain(d.gain_map, e), gain(d.gain_ehp, e), make('span', 'ul-c', d.sym ? '' : costCell(d)[0].replace(/^up to /, '')));
      b.addEventListener('click', () => { if (d.run) { const x = document.getElementById('char-analyse'); if (x) x.click(); return; } B.up = d.rank ? Number(d.rank) : null; if (d.sym) B.fix = d; else B.fix = null; dash.draw('up_list'); dash.draw('up_side'); if (innerWidth <= 1100) { const s = document.getElementById('sec-upside'); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }); li.append(b); ol.append(li);
    }); box.append(ol);
  }
  const S = standing(); if (!guideA().basic && S) planNotes(box, S);
  [false, true].forEach((t) => unsureBox(box, t, { key: 'ul' + t, redraw: () => dash.draw('up_list'), more: t ? svShow : null })); [false, true].forEach((t) => { laterList(box, t); doneList(box, t); });
});
dash.draw('up_side', (box) => {
  box.replaceChildren(); const R = rowsOf('c_upgrades'), run = (rowsOf('c_run') || [])[0]; if (!R || !run) return;
  const d = ulNow(), p = guideA().basic ? null : planPicked(planUnit()), a = make('div', 'us-a'), hold = make('div', 'us-i'); box.append(hold);
  if (d) { const c = leadCard(d), go = c.querySelector(':is(.upc-link, .up-run)') || c.querySelector('.nj-donebtn'); c.classList.add('up-first'); if (go) go.classList.add('up-go'); a.append(bdCard(c, d)); const s = d.sym ? '' : bdSub(d); if (s) c.querySelector('.upc-t').append(make('span', 'us-s', s)); }
  hold.append(a);
  if (p && p.steps.length) { const w = make('div', 'us-w'), c = (rowsOf('roster') || []).find((r) => r.id === charKey()), F = c ? deskFigs(c) : [], b = (F.find((f) => f[1] === 'DPS') || [0])[0], e = p.est ? '\u2248' : '', l1 = make('p', 'us-n'), l2 = make('p', 'us-n' + (p.ehp_pct <= -0.05 ? ' pt-neg' : ''));
    if (b) l1.append(make('b', null, e + deskBig(b * (1 + p.dps_pct / 100))), ' DPS ', make('small', null, 'from ' + deskBig(b))); else l1.append(make('b', null, e + signPct(p.dps_pct)), ' DPS'); l2.append(make('b', null, e + signPct(p.ehp_pct)), ' EHP'); w.append(make('h3', 'pg-h3', 'Whole plan'), l1, l2); if (!noTrade() && p.cost) w.append(make('p', 'us-c', 'Up to ' + fmtDiv(p.cost) + ' div')); hold.append(w); }
});
window.goUpgrade = (d) => { const B = bdHere(); B.up = Number(d.rank); B.fix = null; dash.draw('up_list'); dash.draw('up_side'); };
