/* ===================== more.js: loaded after main.js (main.js is near the 256 KB document limit) =====================
   Added 21 Dec 2026: focus switch, before a boss, then vs now, compare characters, price alerts.
   Everything here only registers its own drawings and listeners and calls main.js's functions; main.js never calls into it. */

// ----- Mapping or bosses: one switch in the character header (saved per character, like Settings' play focus)
let focusLocal = null;
dash.draw('focus_switch', (el) => {
  el.replaceChildren();
  const cur = focusLocal && focusLocal.key === charKey() ? focusLocal.v : focusKey();
  el.append(make('span', 'nj-fsw-l', 'Playing for'));
  [['map', 'Mapping'], ['boss', 'Bosses'], ['both', 'Both']].forEach(([v, t]) => {
    const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button';
    b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
    b.title = v === 'both' ? 'Weigh mapping and boss picks the same' : v === 'map' ? 'Plan for mapping: steps that only help on bosses are left out and folded away' : 'Plan for bosses: steps that only help mapping are left out and folded away';
    b.addEventListener('click', async () => {
      if (cur === v) return;
      focusLocal = { key: charKey(), v };
      dash.draw('focus_switch');
      try { await saveChar({ focus: v }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
      focusLocal = null;
      ['focus_switch', 'do_next', 'plan_pick', 'sv_gear', 'sv_tree', 'simple_view'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
      toast(v === 'map' ? 'Planned for mapping.' : v === 'both' ? 'Planned for mapping and bosses alike.' : 'Planned for bosses.');
    });
    el.append(b);
  });
});

// ----- Sort upgrades by DPS, EHP or both, for whatever the character is played for (24 Dec 2026)
// Every upgrade is compared on its own gain, not its gain stacked on the plan, so the order is fair:
//   bosses: the analysis's boss setup (detail.live.ups, else the row's own figure)
//   mapping: the what-if run with no boss on (whatif.gains_base, a preset or a toggle); a row it left out falls back to the boss figure, marked as about
const UP_SORTS = [['plan', 'Plan order'], ['dps', 'DPS gained'], ['ehp', 'EHP gained'], ['both', 'Both']];
const UP_DRAWS = ['do_next', 'sv_ups', 'up_sort', 'up_note', 'up_gear_h', 'gear_ups', 'tree_ups', 'upg_body', 'tier_per', 'tier_body', 'budget_sent', 'budget_pick', 'chk'];
const UP_FOR = { map: 'mapping', boss: 'bosses', both: 'mapping and bosses' };
let upLocal = null;
function upGoal() { const v = upLocal && upLocal.key === charKey() ? upLocal.v : charSet().up_sort; return v === 'dps' || v === 'ehp' || v === 'both' ? v : ''; }
function upWord() { return { dps: 'DPS', ehp: 'EHP', both: 'DPS and EHP' }[upGoal()] || ''; }
function upData() {
  const C = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []), W = C.W, D = (C.a && C.a.detail) || {}, boss = {};
  (D.upgrades || []).forEach((d) => { boss[d.rank] = [pctOf(d.gain_dps), pctOf(d.gain_ehp)]; });
  const L = (D.live && D.live.ups) || {};
  // a figure the row itself leaves blank stays blank: zero there means PoB could not score it
  Object.keys(L).forEach((k) => { const r = L[k].r, b = boss[k]; if (r && b) boss[k] = [b[0] == null && !r[0] ? null : r[0] / 100, b[1] == null && !r[1] ? null : r[1] / 100]; });
  let map = null, now = '';
  if (W && W.base) {
    const foe = (cfg) => cfgEff(W, cfg, 'enemyIsBoss') || 'Pinnacle';
    const one = (W.presets || []).find((p) => p.set && Object.keys(p.set).length === 1 && p.set.enemyIsBoss === 'None') || (W.toggles || []).find((t) => t.var === 'enemyIsBoss' && t.value === 'None');
    map = foe(C.base || {}) === 'None' ? W.gains_base : one ? one.gains : null;
    now = foe(C.cfg) === 'None' ? 'map' : 'boss';
  }
  return { boss, map: map || {}, now };
}
function upVal(d, M, play) {
  const k = String(d.rank), r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  if (play === 'both') {
    const m = upVal(d, M, 'map'), b = upVal(d, M, 'boss'), mid = (x, y) => (x == null && y == null ? null : ((x || 0) + (y || 0)) / 2);
    return { dps: mid(m.dps, b.dps), ehp: mid(m.ehp, b.ehp), m, b };
  }
  if (d.scen && M.now === play) return { dps: d.gain_map, ehp: d.gain_ehp, about: d.scen === 'estimate' }; // the settings changed on the Config tab
  const b = M.boss[k] || [null, null];
  if (play === 'map') {
    if (M.map[k]) return { dps: r1(M.map[k][0]), ehp: r1(M.map[k][1]) };
    if (d.fits === 'boss') return { dps: null, ehp: null, off: true };
    return { dps: r1(b[0]), ehp: r1(b[1]), about: true };
  }
  return { dps: r1(b[0]), ehp: r1(b[1]) };
}
function upScore(d, M) {
  const v = upVal(d, M, focusKey()), g = upGoal();
  v.s = g === 'dps' ? v.dps : g === 'ehp' ? v.ehp : v.dps == null && v.ehp == null ? null : (v.dps || 0) + (v.ehp || 0);
  return v;
}
const upOrder = (a, b) => (b.v.s == null ? -1e6 : b.v.s) - (a.v.s == null ? -1e6 : a.v.s) || byRank(a.d, b.d);
// main.js asks these four; each answers "no change" while the order is the plan's own
function upTable(r) {
  if (!upGoal()) return null;
  const M = upData();
  const last = (x) => (x.d.cost === 'Done' || x.d.cost === 'Keep' ? 1 : 0);
  return r.map((d) => ({ d, v: upScore(d, M) })).sort((a, b) => last(a) - last(b) || upOrder(a, b)).map(({ d, v }) => Object.assign({}, d, { gain_map: v.dps, gain_ehp: v.ehp, scen: v.about ? 'estimate' : '', gain_dps_text: v.dps == null && !v.off ? d.gain_dps_text : '', gain_ehp_text: v.ehp == null && !v.off ? d.gain_ehp_text : '' }));
}
function upTier(t) {
  const d = upGoal() && (rowsOf('c_upgrades') || []).find((x) => String(x.rank) === String(t.rank));
  if (!d) return t;
  const v = upScore(d, upData()); return Object.assign({}, t, { gain_map: v.dps, gain_ehp: v.ehp, s: v.s || 0 });
}
function upPick(d) { return upGoal() ? upScore(d, upData()) : null; }
// o (all optional): key and show, how many before Show more; redraw, for that button; more(a, d), extra buttons on a card; brief, no list of what was left out
function upRanked(box, tree, o) {
  o = o || {};
  if (!upGoal()) return false;
  const M = upData(), play = focusKey(), word = upWord();
  const all = (rowsOf('c_upgrades') || []).filter((d) => isTreeUp(d) === tree && !apart(d) && d.cost !== 'Done' && d.cost !== 'Keep' && !isDone(d) && !isGot(d)).map((d) => ({ d, v: upScore(d, M), alt: d.cost === 'Skip' || !!d.off })).sort(upOrder);
  const good = all.filter((x) => x.v.s >= 0.05), blank = all.filter((x) => x.v.s == null && !x.v.off && !x.alt), rest = all.filter((x) => (!x.alt || x.d.off) && good.indexOf(x) < 0 && blank.indexOf(x) < 0);
  if (!good.length && !blank.length) box.append(make('p', 'pg-note', 'Nothing left here has a measured ' + word + ' gain for ' + UP_FOR[play] + '.'));
  const [some, mb] = o.key ? upMore(o.key, good.concat(blank), o.show, o.redraw) : [good.concat(blank), null];
  some.forEach(({ d, v, alt }, i) => {
    // an idea the plan left out is shown too: it can be the best pick for this one goal
    const c = Object.assign({}, d, alt ? { do_now: false, cost: d.cost !== 'Skip' ? d.cost : isTreeUp(d) ? 'Points' : isGearRow(Object.assign({}, d, { cost: 'Gear' })) ? 'Gear' : 'Gems' } : {});
    const card = upCard(c, i + 1, { actions: (a) => { if (o.more) o.more(a, d); a.append(gotBtn(d)); } }), g = card.querySelector('.gts'), cost = g.querySelector('.gt-cost');
    const tags = [], sheet = /sheet/i.test(d.gain_dps_text || '');
    const add = (x, what, est, after) => { if (typeof x !== 'number' || Math.abs(x) < 0.05) return; const t = gainTag(x, what, est ? '\u2248' : ''); if (after) t.append(' ' + after); if (est) t.title = 'Only measured against a boss, so this is a guide for mapping'; tags.push(t); };
    [['dps', 'DPS'], ['ehp', 'EHP']].forEach(([k, what]) => {
      const s = k === 'dps' && sheet ? 'on the sheet' : '';
      if (play === 'both' && v.m[k] !== v.b[k]) { add(v.m[k], what, v.m.about, 'mapping'); add(v.b[k], what, v.b.about, ('bosses ' + s).trim()); }
      else add(v[k], what, play === 'both' ? v.m.about : v.about, s);
    });
    if (v.s == null) tags.push(make('span', 'gt gt-zero', word + ' not measured'));
    g.replaceChildren(...tags, cost, ...g.querySelectorAll('.sure'));
    if (alt) { const f = make('span', 'nj-fits nj-fits-off', 'Not in your plan'); f.title = 'Measured, but the plan prefers something else: read the trade-off'; card.querySelector('.upc-t').append(f); }
    box.append(card);
  });
  if (mb) box.append(mb);
  unsureBox(box, tree, { key: 'rank' + (o.key || ''), redraw: o.redraw || (() => dash.draw('gear_ups')), more: o.more });
  if (rest.length && !o.brief) box.append(make('p', 'pg-note', 'Left out, no measured ' + word + ' gain for ' + UP_FOR[play] + ': ' + rest.map((x) => x.d.upgrade).join('; ') + '.'));
  return true;
}
// ----- Passives by goal: DPS, Balanced or EHP, for the passive lists alone (26 Dec 2026). Each shows the passives of the plan made for that
// goal, in its order and with the gains measured there, then the other passives that help it. It opens on the plan picked above.
const PASS_GOALS = [['dps', 'DPS', 'swords'], ['balanced', 'Balanced', 'flag'], ['ehp', 'EHP', 'shield']];
const PASS_NONE = { dps: 'No passive in reach adds damage right now.', balanced: 'No passive in reach adds enough of either right now.', ehp: 'No passive in reach adds EHP right now.' };
let passLocal = null;
function passGoal() {
  if (passLocal && passLocal.key === charKey()) return passLocal.v;
  const p = planPicked(planUnit()); return { dps: 'dps', ehp: 'ehp', both: 'balanced' }[upGoal()] || (p && p.id) || 'balanced';
}
function passSplit(g) {
  const all = (rowsOf('c_upgrades') || []).filter((d) => isTreeUp(d) && !DONE_COST[d.cost] && !isDone(d) && !isGot(d));
  const u = planUnit(), cur = planPicked(u), P = cur && u.analysis.detail.plans, q = P && P.list.find((x) => x.id === g), p = q && planFocus(u, q), M = upData(), play = focusKey();
  const steps = [], used = new Set(), txt = (v) => (v == null ? '' : signPct(v));
  ((p && p.steps) || []).forEach((s) => {
    const d = all.find((x) => Number(x.rank) === Number(s.rank)); if (!d) return; used.add(d);
    steps.push(p.id === cur.id ? d : Object.assign({}, d, { off: false, later: false, gain_map: s.dps, gain_boss: s.dps, gain_ehp: s.ehp, gain_dps_text: txt(s.dps), gain_ehp_text: txt(s.ehp) }));
  });
  const more = all.filter((d) => !used.has(d) && !apart(d) && !(p && p.later && p.later.has(Number(d.rank)))).map((d) => { const v = upVal(d, M, play), a = v.dps || 0, b = v.ehp || 0; return { d, v, s: g === 'dps' ? a : g === 'ehp' ? b : a + b }; })
    .filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s || byRank(a.d, b.d)).map(({ d, v }) => Object.assign({}, d, { off: false, do_now: false, gain_map: v.dps, gain_boss: v.dps, gain_ehp: v.ehp, gain_dps_text: txt(v.dps), gain_ehp_text: txt(v.ehp) }));
  const unsure = all.filter((d) => apart(d) && !used.has(d)).sort(byRank).map((d) => Object.assign({}, d, { off: false, do_now: false }));   // unsure, or Path of Building and top players disagree: apart from the rest, whatever the goal
  return { steps, more, unsure, mine: !!p && p.id === cur.id, cur, est: !!(p && p.est) };
}
// the unsure ones, last in every list: a line that says what they are, then the cards with the reason on each
function unsureCards(box, L, key, redraw, card) {
  if (!L.length) return;
  box.append(make('p', 'pg-note ps-or', L.every((d) => d.clash) ? 'Path of Building and top players disagree on these, so they are not in your plan.' : 'Less sure about these, so they are not in your plan. Each says why.'));
  const [some, mb] = upMore(key, L, 2, redraw); some.forEach((d) => box.append(card(d))); if (mb) box.append(mb);
}
// the same for gear and gems. o: key, redraw, more(a, d) for extra buttons
function unsureBox(box, tree, o) {
  const L = (rowsOf('c_upgrades') || []).filter((d) => apart(d) && isTreeUp(d) === !!tree && !DONE_COST[d.cost] && !isDone(d) && !isGot(d)).sort(byRank).map((d) => Object.assign({}, d, { off: false, do_now: false }));
  unsureCards(box, L, 'uns' + o.key + !!tree, o.redraw, (d) => upCard(d, '', { actions: (a) => { if (o.more) o.more(a, d); a.append(gotBtn(d)); } }));
}
// o: key and show, how many of the others before Show more; redraw; card(d, number), how this list draws a card
function passBox(box, o) {
  if (!rowsOf('c_upgrades')) return false;
  const g = passGoal(), S = passSplit(g), bar = make('div', 'nj-fswitch ps-bar'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Show passives for');
  PASS_GOALS.forEach(([v, t, i]) => {
    const b = make('button', 'nj-fsw' + (v === g ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(v === g)); b.append(sy(i), t);
    b.addEventListener('click', () => { if (v === passGoal()) return; passLocal = { key: charKey(), v }; ['tree_ups', 'do_next', 'sv_tree', 'sv_ups'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); });
    bar.append(b);
  });
  box.append(bar);
  if (!S.steps.length && !S.more.length) box.append(make('p', 'pg-note', PASS_NONE[g]));
  else if (S.steps.concat(S.more).some((d) => d.alone)) box.append(make('p', 'pg-note', 'Only Path of Building backs these. This league\u2019s top players\u2019 trees have not been read for this build.'));   // true of every notable of such a build, so it is said once
  if (S.steps.length > 1) {
    const tot = (k) => (S.steps.reduce((m, d) => m * (1 + (d[k] || 0) / 100), 1) - 1) * 100, r = make('p', 'ps-sum'), G_ = make('span', 'gts'), r1 = (v) => Math.round(v * 10) / 10;
    [['gain_map', 'DPS'], ['gain_ehp', 'EHP']].forEach(([k, w]) => { const v = r1(tot(k)); if (v) G_.append(gainTag(v, w, S.est ? '\u2248' : '')); }); r.append(make('span', null, 'All ' + S.steps.length + ' together'), G_); box.append(r);
  }
  S.steps.forEach((d, i) => box.append(o.card(d, S.mine && !upGoal() ? stepNo(d) || i + 1 : i + 1)));
  if (S.more.length) {
    const num = !S.steps.length && !(S.mine && !upGoal());   // the plan's numbers are its own: ideas beside it carry none, also once its passives are done
    if (!num) box.append(make('p', 'pg-note ps-or', (S.steps.length ? '' : 'No passives left in your plan. ') + (g === 'balanced' ? 'Other good ones' : 'Other good ones for ' + g.toUpperCase()) + '. These can compete for the same points.'));
    const [some, mb] = upMore('pass' + (o.key || '') + g, S.more, o.show || 3, o.redraw); some.forEach((d, i) => box.append(o.card(d, num ? i + 1 : ''))); if (mb) box.append(mb);
  }
  unsureCards(box, S.unsure, 'passc' + (o.key || ''), o.redraw, (d) => o.card(d, ''));
  if (S.cur && !S.mine) box.append(make('p', 'pg-note', 'Your plan and tree map still follow ' + (PLAN_ABOUT[S.cur.id] || [S.cur.name])[0] + '.'));
  return true;
}
dash.draw('gear_ups', (box) => {
  box.replaceChildren();
  const on = !!rowsOf('c_upgrades') && upRanked(box, false), sec = box.closest('#sec-roadmap');
  if (sec) sec.classList.toggle('up-on', on);
});
dash.draw('up_gear_h', (el) => { el.textContent = upGoal() ? 'Gear and gems, by ' + upWord() : 'Gear and gems plan'; });
dash.draw('tier_per', (el) => { el.textContent = (upWord() || 'DPS') + ' per div'; });
dash.draw('up_note', (el) => {
  if (window.guideOrder) window.guideOrder();
  const g = upGoal(), play = focusKey();
  if (el.dataset.kind === 'short') { const pq = !g && planPicked(planUnit()); if (pq) { el.textContent = 'Numbered in the order to do them, across both lists.' + (pq.est ? ' Only steps that help ' + UP_FOR[play] + ' count.' : ''); el.classList.remove('nj-off'); return; } el.textContent = g ? 'Biggest ' + upWord() + ' gain for ' + UP_FOR[play] + ' first. Each is measured on its own, so the gains overlap.' : ''; el.classList.toggle('nj-off', !g); return; }
  const pp = planPicked(planUnit());
  el.textContent = !g ? (pp ? 'Numbered in the order to do them, across both lists. ' : 'Each list is numbered on its own, best first. ') + (pp && pp.est ? 'Only steps that help ' + UP_FOR[play] + ' count, so the totals are estimates.' : 'Each step is measured on top of the ones before it.') + (pp ? ' Ideas this plan leaves out show when you sort by a gain, and in the full list.' : '')
    : 'Biggest ' + upWord() + ' gain for ' + UP_FOR[play] + ' first' + (g === 'both' ? ' (the two percentages added together)' : '') + '. Each is measured on its own, so gains overlap and picks can compete for the same points or slot.' + (play === 'both' ? ' Best buys and the full list show the average of the two.' : '') + (play === 'boss' ? '' : ' \u2248 means it was only measured against a boss.');
});
// ----- Damage, Balanced or Survival: which of the three measured plans the page follows (25 Dec 2026)
const PLAN_ABOUT = { dps: ['Damage', 'Hits hardest'], balanced: ['Balanced', 'More of both'], ehp: ['Survival', 'Hardest to kill'] };
function planUnit() { const id = activeChar(); return id ? (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) : mainU(rowsOf('maindoc') || []); }
dash.draw('plan_pick', (el) => {
  el.replaceChildren();
  const u = planUnit(), P = u && u.analysis && u.analysis.detail && u.analysis.detail.plans, cur = planPicked(u); el.classList.toggle('nj-off', !cur || P.list.length < 2); if (!cur || P.list.length < 2) return;
  const PL = P.list.map((q) => planFocus(u, q)), D = PL.find((q) => q.id === 'dps');
  PL.forEach((p) => {
    const A0 = PLAN_ABOUT[p.id] || [p.name, ''], tie = D && p !== D && p.dps_pct >= D.dps_pct - 0.5 && p.ehp_pct >= D.ehp_pct + 1, A = tie ? [A0[0], 'Hits as hard as Damage, and tougher'] : A0, on = p.id === cur.id, b = make('button', 'pl3-b' + (on ? ' on' : '')), g = make('span', 'gts'), top = make('span', 'pl3-t');
    b.type = 'button'; b.setAttribute('aria-pressed', String(on)); top.append(sy(p.id === 'dps' ? 'swords' : p.id === 'ehp' ? 'shield' : 'flag'), make('b', null, A[0]), make('small', null, A[1]));
    const c = make('span', 'gt gt-cost'); c.append(pic('Divine Orb', 'px-xs') || sy('coin'), 'up to ' + fmtDiv(p.cost) + ' div'); c.title = 'The search limits of its steps added up, not checked prices. Made for ' + fmtDiv(P.budget) + ' div.';
    g.append(gainTag(p.dps_pct, 'DPS', p.est ? '\u2248' : ''), gainTag(p.ehp_pct, 'EHP', p.est ? '\u2248' : '')); if (!noTrade()) g.append(c); b.append(top, g);
    b.addEventListener('click', async () => {
      if (on) return; passLocal = null; const mine = planLocal = { key: u.id, v: p.id }; dash.draw('plan_pick');
      try { await saveChar({ plan: p.id === P.default ? null : p.id, up_sort: null }, u.id); toast(A[0] + ' plan: the steps, the tree and the totals follow it.'); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
      if (planLocal === mine) { planLocal = null; ['plan_pick'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }
    });
    el.append(b);
  });
});
dash.draw('up_sort', (el) => {
  el.replaceChildren(make('span', 'nj-fsw-l', 'Sort by'));
  const cur = upGoal() || 'plan';
  UP_SORTS.forEach(([v, t]) => {
    const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
    b.addEventListener('click', async () => {
      if (cur === v) return; passLocal = null;
      const redraw = () => UP_DRAWS.forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
      const mine = upLocal = { key: charKey(), v }; redraw();
      try { await saveChar({ up_sort: v === 'plan' ? null : v }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
      if (upLocal === mine) { upLocal = null; redraw(); }
    });
    el.append(b);
  });
});
// main.js drew these before this file was here to sort them
['tree_ups', 'upg_body', 'tier_body', 'budget_sent', 'budget_pick'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });

// ----- Before a boss: what to have ready, from the analysis (checks that are not OK, charms and flasks, what the boss numbers assume)
dash.draw('boss_check', (el) => {
  el.replaceChildren();
  const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {};
  if (!D.kpis) { el.append(make('p', 'pg-note', 'Analyse this character to get its boss checklist.')); return; }
  const ul = make('ul', 'nj-bcheck');
  const add = (state, text, note) => { const li = make('li', 'nj-bc-' + state); li.append(make('span', 'nj-bc-mark', state === 'ok' ? '\u2713' : state === 'bad' ? '!' : '\u2022')); const t = make('span'); t.append(text); if (note) t.append(make('span', 'nj-bc-note', ' ' + note)); li.append(t); ul.append(li); };
  const checks = rowsOf('c_checks') || [];
  const res = checks.filter((c) => /resist/i.test(String(c.area || '') + ' ' + String(c.check || '')));
  const resBad = res.filter((c) => c.status === 'bad' || c.status === 'warn');
  if (res.length) add(resBad.length ? 'bad' : 'ok', resBad.length ? 'Resistances: ' + resBad.map((c) => c.check + ' ' + c.value + (c.unit || '') + ' of ' + c.target + (c.unit || '')).join(', ') : 'Resistances capped', resBad.length ? 'Fix these before a pinnacle fight.' : '');
  checks.filter((c) => !/resist/i.test(String(c.area || '') + ' ' + String(c.check || '')) && (c.status === 'bad' || c.status === 'warn')).slice(0, 4)
    .forEach((c) => add(c.status === 'bad' ? 'bad' : 'warn', c.check + (c.value != null && c.value !== '' ? ': ' + c.value + (c.unit || '') + (c.target != null && c.target !== '' ? ' of ' + c.target + (c.unit || '') : '') : ''), c.note || ''));
  const cov = (rowsOf('c_coverage') || []).filter((c) => /charm|flask/i.test(String(c.area || '')));
  if (cov.length) {
    const filled = cov.filter((c) => String(c.verdict).toLowerCase() !== 'empty');
    const empty = cov.length - filled.length;
    add(empty ? 'warn' : 'ok', 'Flasks and charms: ' + (filled.map((c) => c.item || c.slot).join(', ') || 'none'), empty ? empty + ' slot' + (empty === 1 ? '' : 's') + ' empty.' : '');
  }
  const off = buffsOff(doc);
  if (off.length) add('warn', 'Switched off on the Skills tab: ' + off.join(', '), 'Turn them back on if you run them for bosses.');
  if (D.basis) add('info', 'The boss number assumes: ', D.basis);
  const k = D.kpis;
  if (k.sustainable_dps != null) add('info', 'Boss DPS ' + fmtInt(k.sustainable_dps) + (k.ehp != null ? ', EHP ' + fmtInt(k.ehp) : ''), '');
  el.append(ul);
});

// ----- What changed: the build code you have now against the one last analysed, and the last two analyses against each
// other (gear by slot, passives, gems, level), with how boss DPS and EHP moved between those analyses.
const diffCache = {};
function decodeOnce(code) {
  if (!code) return Promise.resolve(null);
  if (!diffCache[code]) diffCache[code] = decodeBuild(code).then((x) => parseProfile(x)).catch(() => null);
  return diffCache[code];
}
const diffReady = {};
function profileNow(code) {
  if (!code) return null;
  if (diffReady[code] !== undefined) return diffReady[code];
  decodeOnce(code).then((P) => { diffReady[code] = P; dash.draw('changes'); dash.draw('changes_sum'); });
  return undefined;
}
function nodeNames() {
  const r = rowsOf('c_treemap') || [];
  const m = {};
  r.forEach((n) => { if (n && n.id != null) m[String(n.id)] = n; });
  return m;
}
function diffProfiles(A, B) {
  const out = [];
  if (A.level !== B.level && B.level) out.push(['Level', A.level + ' \u2192 ' + B.level]);
  const slots = Array.from(new Set(Object.keys(A.items).concat(Object.keys(B.items))));
  slots.forEach((s) => {
    const a = A.items[s], b = B.items[s];
    const nm = (x) => (x ? (x.rarity === 'rare' || x.rarity === 'unique' ? x.name : x.name || x.base) : 'nothing');
    if (!a || !b || nm(a) !== nm(b)) out.push([s, nm(a) + ' \u2192 ' + nm(b)]);
    else if (a.mods.join('|') !== b.mods.join('|')) {
      const add = b.mods.filter((m) => a.mods.indexOf(m) < 0), rem = a.mods.filter((m) => b.mods.indexOf(m) < 0);
      out.push([s, nm(b) + ': ' + [add.length ? 'gained ' + add.slice(0, 3).join('; ') : '', rem.length ? 'lost ' + rem.slice(0, 3).join('; ') : ''].filter(Boolean).join(', ')]);
    }
  });
  const na = new Set(A.nodeIds || []), nb = new Set(B.nodeIds || []);
  const added = [...nb].filter((x) => !na.has(x)), removed = [...na].filter((x) => !nb.has(x));
  if (added.length || removed.length) {
    const nn = nodeNames(), big = (ids) => ids.map((i) => nn[i]).filter((n) => n && n.name && /notable|keystone|mastery/i.test(n.kind || '')).map((n) => n.name);
    const ba = big(added), br = big(removed);
    out.push(['Passives', '+' + added.length + ' / \u2212' + removed.length + ' points' + (ba.length ? '; took ' + ba.slice(0, 5).join(', ') : '') + (br.length ? '; dropped ' + br.slice(0, 5).join(', ') : '')]);
  }
  const gems = (P) => { const m = {}; P.groups.forEach((g) => g.active.concat(g.supports).forEach((x) => { m[x.name] = x.level; })); return m; };
  const ga = gems(A), gb = gems(B);
  const gAdd = Object.keys(gb).filter((n) => !(n in ga)), gRem = Object.keys(ga).filter((n) => !(n in gb));
  const gLvl = Object.keys(gb).filter((n) => n in ga && ga[n] !== gb[n]).map((n) => n + ' ' + ga[n] + '\u2192' + gb[n]);
  if (gAdd.length) out.push(['Gems added', gAdd.join(', ')]);
  if (gRem.length) out.push(['Gems removed', gRem.join(', ')]);
  if (gLvl.length) out.push(['Gem levels', gLvl.join(', ')]);
  return out;
}
function changeSets() {
  const doc = charDoc();
  if (!doc) return null;
  const a = asObj(doc.analysis) || {};
  const sets = [];
  if (a.code_analysed && doc.code && doc.code !== a.code_analysed) sets.push({ key: 'pending', title: 'Since the last analysis (not measured yet)', from: a.code_analysed, to: doc.code });
  if (a.prev_code && a.code_analysed) sets.push({ key: 'last', title: 'Between the last two analyses', from: a.prev_code, to: a.code_analysed });
  return { doc, a, sets };
}
dash.draw('changes_sum', (el) => {
  const c = changeSets();
  if (!c) { el.textContent = '\u2014'; return; }
  if (!c.sets.length) { el.textContent = c.a.code_analysed ? 'nothing since the last analysis' : 'shows after the next analysis'; return; }
  el.textContent = c.sets.some((s) => s.key === 'pending') ? 'you have unanalysed changes' : 'since the previous analysis';
});
dash.draw('changes', (box) => {
  box.replaceChildren();
  const c = changeSets();
  if (!c) return;
  if (!c.sets.length) {
    box.append(make('p', 'pg-note', c.a.code_analysed ? 'Your build code is the one last analysed. After the next analysis this lists what changed between the two, and how boss DPS and EHP moved.' : 'Each analysis from now on keeps the code it measured, so after the next one this lists every gear, passive and gem change, and how the numbers moved.'));
    return;
  }
  c.sets.forEach((st) => {
    const A = profileNow(st.from), B = profileNow(st.to);
    const sec = make('div', 'nj-chset');
    sec.append(make('h4', 'nj-chh', st.title));
    if (A === undefined || B === undefined) { sec.append(make('p', 'pg-note', 'Reading the two builds\u2026')); box.append(sec); return; }
    if (!A || !B) { sec.append(make('p', 'pg-err', 'One of the two build codes could not be read.')); box.append(sec); return; }
    if (st.key === 'last') {
      const h = historyOf(c.doc);
      if (h.length >= 2) {
        const p0 = h[h.length - 2], p1 = h[h.length - 1];
        const pct = (x, y) => (x && y ? ((y / x - 1) * 100) : null);
        const bits = [['Boss DPS', pct(p0.sus_dps, p1.sus_dps)], ['EHP', pct(p0.ehp, p1.ehp)], ['Biggest physical hit', pct(p0.phys, p1.phys)]].filter((b) => b[1] != null);
        if (bits.length) {
          const line = make('p', 'nj-chnums');
          bits.forEach((b, i) => { if (i) line.append(' \u00b7 '); line.append(b[0] + ' '); line.append(make('b', b[1] >= 0 ? 'pg-good' : 'pg-bad', (b[1] >= 0 ? '+' : '') + b[1].toFixed(1) + '%')); });
          sec.append(line);
        }
      }
    }
    const rows = diffProfiles(A, B);
    if (!rows.length) sec.append(make('p', 'pg-note', 'No gear, passive or gem changes: only settings changed.'));
    else {
      const ul = make('ul', 'nj-chlist');
      rows.forEach((r) => { const li = make('li'); li.append(make('b', null, r[0] + ': '), r[1]); ul.append(li); });
      sec.append(ul);
    }
    box.append(sec);
  });
});

// ----- Then and now: pick an earlier analysis and compare it with the latest one
let thenAt = null;
dash.draw('then_now', (el) => {
  el.replaceChildren();
  const h = historyOf(charDoc());
  if (h.length < 2) { el.append(make('p', 'pg-note', 'After the next analysis you can compare it with this one here.')); return; }
  const now = h[h.length - 1], past = h.slice(0, -1);
  if (!thenAt || !past.some((p) => p.at === thenAt)) thenAt = past[0].at;
  const then = past.find((p) => p.at === thenAt);
  const when = (iso) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso).slice(0, 10); } };
  const lab = make('label', 'nj-tn-pick'); lab.append('Compare the latest analysis with ');
  const sel = make('select', 'nj-input'); sel.setAttribute('aria-label', 'Earlier analysis');
  past.slice().reverse().forEach((p) => { const o = make('option', null, when(p.at)); o.value = p.at; if (p.at === thenAt) o.selected = true; sel.append(o); });
  sel.addEventListener('change', () => { thenAt = sel.value; dash.draw('then_now'); });
  lab.append(sel); el.append(lab);
  const tbl = make('table', 'pg-tbl nj-tntbl');
  const hd = make('tr'); ['', 'Then', 'Now', 'Change'].forEach((t) => hd.append(make('th', t ? 'pg-num' : null, t)));
  const th = make('thead'); th.append(hd); tbl.append(th);
  const tb = make('tbody');
  [['Boss DPS', 'sus_dps'], ['Sheet DPS', 'sheet_dps'], ['EHP', 'ehp'], ['Life', 'life'], ['Biggest physical hit', 'phys'], ['Level', 'level']].forEach(([t, key]) => {
    const a = then[key], b = now[key];
    if (typeof a !== 'number' && typeof b !== 'number') return;
    const tr = make('tr'); tr.append(make('td', 'pg-strong', t), make('td', 'pg-num', typeof a === 'number' ? fmtInt(a) : '\u2014'), make('td', 'pg-num', typeof b === 'number' ? fmtInt(b) : '\u2014'));
    const ch = typeof a === 'number' && typeof b === 'number' && a ? (b / a - 1) * 100 : null;
    tr.append(make('td', 'pg-num ' + (ch == null ? '' : ch >= 0 ? 'pg-good' : 'pg-bad'), ch == null ? '\u2014' : signPct(ch)));
    tb.append(tr);
  });
  tbl.append(tb); el.append(tbl);
  const ga = then.gear && typeof then.gear === 'object' ? then.gear : null, gb = now.gear && typeof now.gear === 'object' ? now.gear : null;
  if (ga && gb) {
    const slots = Array.from(new Set(Object.keys(ga).concat(Object.keys(gb)))).filter((s) => ga[s] !== gb[s]);
    if (slots.length) {
      const ul = make('ul', 'nj-tngear');
      slots.forEach((s) => { const li = make('li'); li.append(make('b', null, s + ': '), (ga[s] || 'empty') + ' \u2192 ' + (gb[s] || 'empty')); ul.append(li); });
      el.append(make('p', 'pg-sub', 'Gear swapped since then:'), ul);
    } else el.append(make('p', 'nj-setnote', 'Same gear in every slot.'));
  } else el.append(make('p', 'nj-setnote', 'Gear is compared for analyses from 21 Dec 2026 on.'));
});

// ----- Track record: what the last analyses promised for the upgrades you took, against what the next one measured (analysis.track, track.py)
function trackBox(box) {
  const a = asObj((charDoc() || {}).analysis) || {};
  if (a.basic || !a.done_at) return;
  const T = (Array.isArray(a.track) ? a.track : []).filter((t) => t && Array.isArray(t.took) && t.took.length), fair = T.filter((t) => t.fair);
  const el = make('div', 'nj-track'); el.append(make('div', 'nj-sh', 'Was the advice right?'));
  if (!T.length) { el.append(make('p', 'pg-note', 'No record yet. Take some upgrades, update your code and analyse again: this then shows what they were meant to give against what they gave.')); box.append(el); return; }
  const pc = (v) => (v == null ? '\u2014' : signPct(v));
  if (fair.length) {
    const n = fair.reduce((s, t) => s + t.took.length, 0), miss = (i) => { const v = fair.filter((t) => t.said[i] != null && t.got[i] != null).map((t) => Math.abs((1 + t.got[i] / 100) / (1 + t.said[i] / 100) - 1) * 100).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
    const d = miss(0), e = miss(1);
    el.append(make('p', null, n + (n === 1 ? ' upgrade' : ' upgrades') + ' checked. ' + [d != null ? 'DPS landed within ' + fmtDec(d) + '%' : '', e != null ? 'EHP within ' + fmtDec(e) + '%' : ''].filter(Boolean).join(', ') + ' of what was promised' + (fair.length > 2 ? ', typically.' : '. That is too few to judge by yet.')));
  } else el.append(make('p', 'pg-note', 'Nothing can be judged yet: only uniques, gems and passives taken with nothing else changed can be compared fairly.'));
  const ul = make('ul', 'nj-chlist');
  T.slice(-5).reverse().forEach((t) => {
    const li = make('li');
    li.append(make('b', null, t.took.map((x) => x.n + (x.own ? ' (your own version)' : '')).join('; ')), ': promised ' + pc(t.said[0]) + ' DPS and ' + pc(t.said[1]) + ' EHP, got ' + pc(t.got[0]) + ' and ' + pc(t.got[1]) + '.');
    if (!t.fair) li.append(make('span', 'pg-note', ' Not counted: ' + (t.why || 'other things changed') + '.'));
    ul.append(li);
  });
  el.append(ul); box.append(el);
}
try { dash.draw('progress'); } catch (e) { /* not on this page */ } // main.js drew it before this was here

// ----- Compare characters: two of yours side by side
let cmpA = null, cmpB = null;
const cmpProfiles = {};
function cmpProfile(code) {
  if (!code) return null;
  if (cmpProfiles[code] !== undefined) return cmpProfiles[code];
  cmpProfiles[code] = undefined;
  decodeOnce(code).then((P) => { cmpProfiles[code] = P || null; dash.draw('compare'); });
  return undefined;
}
function cmpDoc(id) {
  if (id === 'main') return (rowsOf('maindoc') || [])[0] || null;
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
dash.draw('compare', (el) => {
  el.replaceChildren();
  const r = rowsOf('roster') || [];
  if (r.length < 2) { el.append(make('p', 'pg-note', 'Add a second character to compare two side by side.')); return; }
  if (!r.some((x) => x.id === cmpA)) cmpA = r[0].id;
  if (!r.some((x) => x.id === cmpB) || cmpB === cmpA) cmpB = (r.find((x) => x.id !== cmpA) || r[1]).id;
  const pick = (val, set) => {
    const s = make('select', 'nj-input'); s.setAttribute('aria-label', 'Character');
    r.forEach((x) => { const o = make('option', null, x.name || x.id); o.value = x.id; if (x.id === val) o.selected = true; s.append(o); });
    s.addEventListener('change', () => { set(s.value); dash.draw('compare'); });
    return s;
  };
  const top = make('div', 'nj-cmp-pick');
  top.append(pick(cmpA, (v) => { cmpA = v; }), make('span', 'nj-cmp-vs', 'vs'), pick(cmpB, (v) => { cmpB = v; }));
  el.append(top);
  const A = r.find((x) => x.id === cmpA), B = r.find((x) => x.id === cmpB);
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
  const boss = (x) => num(x.sus_dps) != null ? x.sus_dps : num(x.dps_boss);
  const rows = [['Class', (x) => [x.cls, x.asc].filter(Boolean).join(' \u00b7 '), false], ['Level', (x) => x.level, false], ['Main skill', (x) => x.main_skill, false],
    ['Boss DPS', boss, true], ['EHP', (x) => num(x.ehp), true], ['Life', (x) => num(x.life), true]];
  const tbl = make('table', 'pg-tbl nj-cmptbl'), tb = make('tbody');
  const hd = make('tr'); hd.append(make('th', null, ''), make('th', null, A.name || A.id), make('th', null, B.name || B.id));
  const th = make('thead'); th.append(hd); tbl.append(th);
  rows.forEach(([t, f, isNum]) => {
    const a = f(A), b = f(B);
    const tr = make('tr'); tr.append(make('td', 'pg-strong', t));
    [[a, b], [b, a]].forEach(([v, w]) => {
      const better = isNum && typeof v === 'number' && typeof w === 'number' && v > w;
      tr.append(make('td', (isNum ? 'pg-num' : '') + (better ? ' pg-good' : ''), v == null || v === '' ? '\u2014' : isNum ? fmtInt(v) : String(v)));
    });
    tb.append(tr);
  });
  const da = cmpDoc(cmpA), db = cmpDoc(cmpB);
  const pa = cmpProfile(da && da.code), pb = cmpProfile(db && db.code);
  if (pa && pb) {
    const order = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'];
    order.forEach((s) => {
      const ia = pa.items[s], ib = pb.items[s];
      if (!ia && !ib) return;
      const tr = make('tr', 'nj-cmpgear'); tr.append(make('td', null, s));
      [ia, ib].forEach((it) => { const td = make('td', it ? 'nj-rar-' + it.rarity : null, it ? it.name : '\u2014'); if (it && it.base && it.base !== it.name) td.append(make('span', 'nj-cmpbase', ' ' + it.base)); tr.append(td); });
      tb.append(tr);
    });
  } else if (pa === undefined || pb === undefined) {
    const tr = make('tr'); const td = make('td', 'pg-note', 'Reading the gear\u2026'); td.colSpan = 3; tr.append(td); tb.append(tr);
  }
  tbl.append(tb); el.append(tbl);
});

// ----- Price alerts: a unique named in one of your characters' upgrades that now fits the budget, or dropped since you last looked
function allUpgrades() {
  const out = [];
  const take = (id, name, doc) => {
    const a = asObj(doc && doc.analysis) || {}, up = (a.detail && a.detail.upgrades) || [];
    const got = (() => { const c = settingsNow().chars; const v = c && c[id] && c[id].got; return Array.isArray(v) ? v : []; })();
    up.forEach((d) => { if (d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && got.indexOf(gotKey(d)) < 0) out.push({ id, name, d }); });
  };
  const m = (rowsOf('maindoc') || [])[0];
  if (m && ownerView()) take('main', m.name || 'Duelist', m);
  (charRows(rowsOf('uploads') || []) || []).forEach((u) => take(u.id, u.name, u));
  return out;
}
let alertsSeenLocal = null;
function priceAlerts() {
  const U = uniqMap(); if (!U) return null;
  const seen = alertsSeenLocal || (settingsNow().uq_seen && typeof settingsNow().uq_seen === 'object' ? settingsNow().uq_seen : {});
  const bud = budgetDiv(), out = [], have = new Set();
  allUpgrades().forEach(({ id, name, d }) => {
    if (noTrade(id) || id === 'sample') return;
    uniquesIn([d.upgrade, d.detail].join(' ')).forEach((u) => {
      if (!(u in U.m) || have.has(u + '|' + id)) return;
      const now = U.m[u], was = typeof seen[u] === 'number' ? seen[u] : null;
      const dropped = was != null && now <= was * 0.85, fits = now <= bud;
      if (!fits) return;
      if (was != null && !dropped) return;  // seen at this price already
      have.add(u + '|' + id);
      out.push({ u, now, was, dropped, char: name, id, d });
    });
  });
  return out.sort((a, b) => (b.dropped - a.dropped) || (a.now - b.now));
}
dash.draw('price_alerts', (el) => {
  el.replaceChildren();
  el.hidden = true;
  const A = priceAlerts();
  if (!A || !A.length) return;
  el.hidden = false;
  el.append(make('div', 'nj-pa-h', 'Price alerts: ' + A.length + (A.length === 1 ? ' unique or Lineage gem' : ' uniques and Lineage gems') + ' from your upgrade lists fit your ' + fmtDiv(budgetDiv()) + ' div budget'));
  const ul = make('ul', 'nj-pa');
  A.slice(0, 6).forEach((x) => {
    const li = make('li');
    { const p = pic(x.u, 'px-s'); if (p) li.append(p, ' '); } li.append(make('b', null, x.u), ' ' + (x.now < 10 ? x.now.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.now)) + ' div');
    if (x.dropped) li.append(make('span', 'nj-pa-drop', ' down from ' + (x.was < 10 ? x.was.toFixed(2).replace(/\.?0+$/, '') : Math.round(x.was))));
    li.append(make('span', 'nj-setnote', ' \u00b7 ' + x.char + ', upgrade #' + x.d.rank));
    ul.append(li);
  });
  el.append(ul);
  const b = make('button', 'pg-btn', 'Seen these'); b.type = 'button';
  b.title = 'Hide these until their price drops again';
  b.addEventListener('click', async () => {
    const U = uniqMap(); if (!U) return;
    const cur = Object.assign({}, settingsNow().uq_seen || {});
    A.forEach((x) => { cur[x.u] = U.m[x.u]; });
    alertsSeenLocal = cur; dash.draw('price_alerts');
    try { await saveSettings({ uq_seen: cur }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
    alertsSeenLocal = null;
  });
  el.append(b);
});

// ----- Divines you have: asked as a question until it is answered, then one line with Change. The analysis plans around it
// (its upgrade picks, Lineage gems and every trade search are kept within it), so Analyse waits for it.
let budAskOpen = false, budAskMsg = '', budAskT = 0;
dash.draw('bud_ask', (el) => {
  const v = savedBudget(), M = metaRow(), built = M && M.budget_built > 0 ? M.budget_built : 0;
  el.replaceChildren();
  const solo = noTrade(), asking = budAskOpen || !v && !solo;
  el.hidden = !asking && el.dataset.when === 'unset';
  el.classList.toggle('ba-q', asking);
  if (!asking) {
    const row = make('div', 'ba-line'); if (solo) row.append(sy('search'), make('span', null, 'No trade: '), make('b', null, 'find or craft'), make('span', null, ' everything')); else row.append(sy('coin'), make('span', null, 'You have '), make('b', null, fmtDiv(v) + ' div'), make('span', null, ' to spend'));
    const b = make('button', 'pg-btn ba-change', 'Change'); b.type = 'button';
    b.addEventListener('click', () => { budAskOpen = true; budAskMsg = ''; dash.draw('bud_ask'); setTimeout(() => { const i = el.querySelector('.ba-in'); if (i) i.focus(); }, 0); });
    row.append(b); if (budAskMsg) row.append(make('span', 'ba-ok', budAskMsg)); el.append(row);
    if (!solo && built && Math.abs(built - v) > 0.001 && el.dataset.when !== 'unset') el.append(make('p', 'ba-note', 'The last analysis planned for ' + fmtDiv(built) + ' div. Press Analyse to plan again for ' + fmtDiv(v) + '.'));
    return;
  }
  el.append(make('h2', 'ba-h', 'How many divines do you have?'), make('p', 'ba-sub', 'Your upgrade plan, Lineage gems and every trade search are kept to what you can afford. You can change it any time.'));
  const f = make('form', 'ba-form'), i = make('input', 'nj-input ba-in'), s = make('button', 'nj-btn ba-save', 'Save');
  i.type = 'number'; i.min = '0'; i.step = '0.5'; i.inputMode = 'decimal'; i.placeholder = 'e.g. 50'; i.setAttribute('aria-label', 'Divines you have'); if (v) i.value = String(v);
  s.type = 'submit'; f.append(i, make('span', 'ba-unit', 'div'), s);
  if (v || solo) { const c = make('button', 'pg-btn', 'Cancel'); c.type = 'button'; c.addEventListener('click', () => { budAskOpen = false; budAskMsg = ''; dash.draw('bud_ask'); }); f.append(c); }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = await saveBudget(i, s);
    if (solo && /^Saved/.test(m)) await setTrade(false);   // a budget means they trade after all
    if (/^Saved/.test(m)) { budAskOpen = false; budAskMsg = 'Saved'; clearTimeout(budAskT); budAskT = setTimeout(() => { budAskMsg = ''; dash.draw('bud_ask'); }, 2500); } else budAskMsg = m;
    dash.draw('bud_ask');
  });
  el.append(f);
  if (!solo) {
    const p = make('p', 'ba-sub ba-solo', 'Solo self-found, or still in the campaign with nothing to spend? '), n = make('button', 'pg-btn', 'I don\u2019t trade'); n.type = 'button';
    n.addEventListener('click', async () => { n.disabled = true; budAskOpen = false; budAskMsg = ''; await setTrade(true); }); p.append(n); el.append(p);
  }
  if (budAskMsg && !/^Saved/.test(budAskMsg)) el.append(make('p', 'ba-err', budAskMsg));
});

// ----- The main skill: buffs, banners, cries, curses, auras and skills a tree, weapon or Thorns grants are never it
// (analysis/references/not_main_skills.json, from the game's gem data). The Analyse panel shows the one the analysis will
// measure. Automatic (the default) means it measures every damage skill and takes the one that does the most damage
// (analysis/scripts/main_skill.py); a skill the player picks is saved as main_pick and is always used.
const NOT_MAIN = new Set(["Alchemist's Boon", "Align Fate", "Ancestral Cry", "Ancestral Warrior Totem", "Animus Splinters", "Arcane Parry", "Archmage", "Arctic Armour", "Arctic Howl", "Assassin's Mark", "Attrition", "Barkskin", "Barrier Invocation", "Berserk", "Black Powder Blitz", "Blasphemy", "Blink", "Blood Boil", "Blood Reservoir", "Bloodhound's Mark", "Briarpatch", "Cadigan's Masterwork", "Called Shots", "Cast on Block", "Cast on Charm Use", "Cast on Critical", "Cast on Dodge", "Cast on Elemental Ailment", "Cast on Freeze", "Cast on Ignite", "Cast on Melee Kill", "Cast on Melee Stun", "Cast on Minion Death", "Cast on Shock", "Charge Regulation", "Cloak of Darkness", "Combat Frenzy", "Conductivity", "Convalescence", "Crackling Palm", "Curse on Block", "Defiance Banner", "Demon Magus", "Despair", "Discipline", "Dread Banner", "Elemental Conflux", "Elemental Invocation", "Elemental Weakness", "Enfeeble", "Eternal Rage", "Explosive Transmutation", "Ezomyte Standard", "Feral Invocation", "Ferocious Roar", "Fire Spell on Hit", "Flammability", "Fortifying Cry", "Freezing Mark", "Fulmination", "Future-Past", "Gelid Palm", "Ghost Dance", "Grim Bargain", "Hand of Chayula", "Harbinger of Madness", "Heart of Ice", "Herald of Ash", "Herald of Blood", "Herald of Chayula", "Herald of Ice", "Herald of Plague", "Herald of Thunder", "Herald of the Royal Queen", "Hollow Focus", "Hollow Form", "Hypothermia", "Impurity", "Infernal Cry", "Intimidate", "Into the Breach", "Iron Ward", "Jagged Edge", "Kalguuran Standard", "Karui Standard", "Keeper of the Flame", "Leylines", "Liberator's Chariot", "Life Remnants", "Lingering Illusion", "Lunar Blessing", "Magma Barrier", "Malice", "Mana Remnants", "Maraketh Standard", "Midnight Zenith", "Mirage Deadeye", "Mirror of Refraction", "Mortar Cannon", "Overwhelming Presence", "Plague Bearer", "Pounce", "Projected Mirage", "Purity of Fire", "Purity of Ice", "Purity of Lightning", "Pyromantic Pact", "Reaper's Invocation", "Remnants of Kalguur", "Repulsion", "Sanguine Revelry", "Savage Fury", "Scapegoat", "Scavenged Plating", "Scrap Collector", "Seething Metal", "Seismic Cry", "Shard Scavenger", "Siphon Elements", "Sniper's Mark", "Sorcery Ward", "Spell Totem", "Spellslinger", "Spirit Vessel", "Spirits of Solerai", "Summon Squire", "Temporal Chains", "Temporal Rift", "Thundergod's Wrath", "Time of Need", "Trail of Caltrops", "Trinity", "Vaal Standard", "Virtuous Barrier", "Void Illusion", "Voltaic Mark", "Vulnerability", "War Banner", "Weaver's Trap", "Whispers of the Damned", "Wildwood's Gifts", "Wind Dancer", "Withering Presence"]);
function mainCands(groups) { return (groups || []).filter((g) => g.on !== false && !g.src && g.active && g.active.length && !NOT_MAIN.has(g.active[0].name)); }
function pickMain(groups, sel) {
  const ok = mainCands(groups); if (!ok.length) return null;
  if (sel && ok.indexOf(sel) >= 0 && sel.supports.length) return { g: sel, ties: [] };
  const top = Math.max(...ok.map((g) => g.supports.length)), tied = ok.filter((g) => g.supports.length === top);
  return { g: tied[0], ties: tied.length > 1 ? tied.map((g) => g.active[0].name) : [] };
}
let mainAskSel = '', mainAskT = 0, mainAskN = 0;
function mainAskNow() {
  const M = metaRow(), doc = typeof charDoc === 'function' ? charDoc() : null; if (!M || !M.code) return null;
  const c = profileCache[M.id];
  if (!c || c.code !== M.code || !c.P) { if (typeof wornItems === 'function') wornItems(); return null; }
  const opts = Array.from(new Set(mainCands(c.P.groups).map((g) => g.active[0].name)));
  const saved = (doc && opts.indexOf(doc.main_pick) >= 0 && doc.main_pick) || '', key = M.id + ':' + M.code.length;
  if (mainAskSel.split('|')[0] !== key) mainAskSel = key + '|' + saved;
  return { M, opts, saved, pick: mainAskSel.split('|')[1] || '' };
}
dash.draw('main_ask', (el) => {
  const S = mainAskNow(); el.replaceChildren();
  if (!S) { // the build is still being read: look again until it is there 
    // (style, not the hidden attribute: the Windows app never draws an element that is hidden, so the menu never came up there)
    el.style.display = 'none'; clearTimeout(mainAskT);
    if (metaRow() && metaRow().code && mainAskN++ < 40) mainAskT = setTimeout(() => dash.draw('main_ask'), 500);
    return;
  }
  mainAskN = 0;
  el.style.display = S.opts.length ? '' : 'none';
  const lab = make('label', 'ma-line'), sel = make('select', 'nj-input nj-select ma-sel');
  [''].concat(S.opts).forEach((n) => { const o = make('option', null, n || (S.opts.length > 1 ? 'Automatic: the skill with the most damage' : 'Automatic: ' + S.opts[0])); o.value = n; o.selected = n === S.pick; sel.append(o); });
  sel.setAttribute('aria-label', 'Main skill to measure');
  sel.addEventListener('change', () => { mainAskSel = mainAskSel.split('|')[0] + '|' + sel.value; });
  lab.append(sy('swords'), make('span', null, 'Measuring for'), sel); el.append(lab);
});
// the main skill shown in the panel is saved on the character before the analysis starts, so the analysis measures it
async function mainAskSave() {
  const S = mainAskNow(); if (!S || S.pick === S.saved) return;
  try { await writeCharDoc(S.M, { main_pick: S.pick }); } catch (e) { /* the analysis picks by itself then */ }
}

// ----- "Analysis done": a pop-up over whatever is on screen (any view, tab or window of the dashboard), until it is closed.
// extras.js calls it when a character's analysis finishes; the Windows app (local/app.js) when it has loaded the result.
const DONE_CARDS = [], doneShown = new Set();
function analysisDone(id, name, at, took) {
  const key = id + '|' + (at || ''), had = DONE_CARDS.find((c) => c.id === id);
  if (doneShown.has(key)) { if (had && took && !had.took) { had.took = took; dash.draw('done_cards'); } return; } // both callers may tell of the same run
  doneShown.add(key);
  const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1);
  DONE_CARDS.push({ id, name: name || 'your character', took: took || 0 });
  dash.draw('done_cards');
}
function doneClose(id) { const i = DONE_CARDS.findIndex((c) => c.id === id); if (i >= 0) DONE_CARDS.splice(i, 1); dash.draw('done_cards'); }
dash.draw('done_cards', (el) => {
  el.replaceChildren();
  DONE_CARDS.forEach((c) => {
    const r = (rowsOf('roster') || []).find((x) => x.id === c.id) || {};
    const box = make('div', 'dn-card'), x = make('button', 'nj-askx', '\u2715'), t = make('div', 'dn-t');
    x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => doneClose(c.id));
    const tick = make('span', 'dn-tick', '\u2713'); tick.setAttribute('aria-hidden', 'true');
    t.append(make('b', null, 'Analysis done'), make('span', null, r.name || c.name));
    const head = make('div', 'dn-head'); head.append(tick, t, x); box.append(head);
    const dps = r.id === 'main' ? r.dps_boss : r.sus_dps, big = (v) => (v >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)), nx = typeof cardNext === 'function' ? cardNext(c.id) : null;
    const st = make('div', 'dn-st');
    [[dps, 'boss DPS', big], [r.ehp, 'EHP', fmtInt], [c.took || null, 'taken', mmss]].forEach(([v, k, f]) => { if (v == null) return; const s = make('span'); s.append(make('b', null, f(v)), ' ' + k); st.append(s); });
    if (st.childNodes.length) box.append(st);
    if (nx) { const n = make('p', 'dn-next'); n.append(make('b', null, 'Next: '), nx.text + (nx.gain ? ' (' + nx.gain + ')' : '')); n.title = nx.full; box.append(n); }
    const go = make('button', 'pg-btn nj-analyse', 'See the result'); go.type = 'button';
    go.addEventListener('click', () => {
      doneClose(c.id); document.querySelectorAll('.nj-keys').forEach((k) => { k.hidden = true; });
      openChar(c.id === 'main' ? null : c.id); selectTab('overview');
    });
    box.append(go); el.append(box);
  });
});

// ----- Simple view (24 Dec 2026): one switch at the top of every page (characters, crafting, strats, settings). Simple is the short version.
// Saved for the person (settings.view). Not chosen yet: Details, for everyone.
// Something that opens a tab (the Ask box, a pop-up, a number key) shows the full page for now without changing the choice.
let svPeek = false, svLocal = null;
function svSimple() { if (svPeek) return false; const v = svLocal || settingsNow().view; return v === 'simple'; }
// Simple keeps four tabs, each cut down: what to do (overview), every upgrade, gear and skills, and the tree. page.css hides the rest.
const SV_TABS = ['overview', 'upgrades', 'skills', 'tree'];
const svOn = () => (TABS.find((b) => b.classList.contains('on')) || { dataset: {} }).dataset.tab;
let svWas = null;
function svApply() {
  const on = svSimple(), tab = svOn();
  document.querySelectorAll('.pg').forEach((e) => { e.classList.toggle('sv-on', on); e.classList.toggle('sv-home', on && tab === 'overview'); });
  if (PORTAL.nav) PORTAL.nav.classList.toggle('sv-nav', on); // on a phone the tab bar sits outside the view
  if (on !== svWas) { // the simple tree shows the tree to aim for; the full one opens on the tree as it is
    if (on || svWas) { TM.plan = on ? 'rec' : 'cur'; TM.show = 'all'; TM.q = ''; tmSync(); ['tree_map', 'tm_plan_msg', 'tree_picks', 'tm_find_msg'].forEach((n) => dash.draw(n)); }
    svWas = on; SV_DRAWS.forEach((n) => dash.draw(n));
  }
}
// the main menu: which page is open. A character and its basic page belong to Characters
function gnMark(v) { const at = v === 'char' || v === 'basic' ? 'home' : v; document.querySelectorAll('.gn-b').forEach((b) => { if (b.dataset.go === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
const SV_DRAWS = ['simple_view', 'sv_gear', 'sv_tree', 'sv_ups', 'view_switch', 'chk', 'log_list'];
function svTab(id, jump) {
  if (VIEW === 'char' && svSimple()) {
    const el = jump && document.getElementById(jump);
    if (SV_TABS.indexOf(id) < 0 || (jump && (id === 'overview' || (el && !el.getClientRects().length)))) svPeek = true;
  }
  svApply();
}
// on a computer the menu is as tall as what you can see of the page: the live dashboard has a bar of its own above it, which 100vh does not know about
function gnFit() {
  document.querySelectorAll('.pg').forEach((pg) => {
    let h = window.innerHeight; for (let p = pg.parentElement; p; p = p.parentElement) if (p.clientHeight > 300 && p.clientHeight < h && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) h = p.clientHeight;
    pg.style.setProperty('--gn-h', Math.round(h / (pg.classList.contains('nj-large') ? 1.1 : 1)) + 'px');
  });
}
window.addEventListener('resize', gnFit); [0, 400, 2000].forEach((t) => setTimeout(gnFit, t)); document.addEventListener('change', () => setTimeout(gnFit, 50));
function svView(v) { gnMark(v); if (v !== 'char' && svPeek) { svPeek = false; svApply(); dash.draw('view_switch'); } } // a peek at the full page ends when you leave the character
function svReset() { svPeek = false; if (svSimple() && SV_TABS.indexOf(svOn()) < 0) selectTab('overview'); svApply(); SV_DRAWS.forEach((n) => dash.draw(n)); }
async function svSet(v) {
  svLocal = v; svReset();
  const pg = document.querySelector('.pg'); if (pg && pg.scrollIntoView) pg.scrollIntoView({ block: 'start' });
  await saveSettings({ view: v }); svLocal = null; svApply(); dash.draw('view_switch');
}
dash.draw('view_switch', (el) => {
  el.replaceChildren(make('span', 'vh', 'Dashboard view')); svApply();
  const cur = svSimple() ? 'simple' : 'full';
  [['simple', 'Simple', 'The short version of every page: what to do, without the numbers behind it'], ['full', 'Details', 'Every tab, number and setting']].forEach(([v, t, tip]) => {
    const b = make('button', 'nj-fsw' + (cur === v ? ' on' : ''), t); b.type = 'button'; b.title = tip; b.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
    b.addEventListener('click', () => { if (cur !== v) svSet(v); }); el.append(b);
  });
});

// ----- What the words mean: tap a marked word (or a DPS or EHP tag) for a plain explanation
const TERMS = {
  dps: ['DPS', 'Damage per second: how fast you kill things. +10% DPS means a boss dies about 10% faster.'],
  boss: ['Boss DPS', 'The damage you can really keep up in a long boss fight. It leaves out buffs that run out or that a boss does not let you use.'],
  sheet: ['Sheet DPS', 'What Path of Building shows with every buff in the build switched on at once. It is usually higher than what you get in a fight, so use it only to compare.'],
  ehp: ['EHP', 'Effective hit points: roughly how much damage it takes to kill you, counting life, armour, evasion and resistances. Higher is safer.'],
  life: ['Life', 'What keeps you alive. When it reaches 0 you die, and most other defences only slow that down.'],
  chaosres: ['Chaos resistance', 'How much less chaos damage you take. It stops at 75%, and it is the one most builds forget.'],
  hit: ['Biggest hit you survive', 'The largest single hit of that type you live through from full life. If a boss slam is bigger than this, you die in one go.'],
  es: ['Energy shield', 'A second pool on top of life. Hits take it first, and it recharges by itself once you have not been hit for a moment.'],
  ward: ['Runic Ward', 'Your last line of defence. A hit that would kill you leaves you on 1 life instead, and your ward takes the rest.'],
  mana: ['Mana', 'What your skills cost to use. If it runs out, you cannot use them until it comes back.'],
  spirit: ['Spirit', 'The pool that keeps auras and other always-on buffs running. If they need more than you have, one of them will not start.'],
  div: ['div', 'Divine Orbs, the currency most good items are priced in. \u201cUp to 30 div\u201d is the most the trade search will show, not the item\u2019s price.'],
  points: ['Points', 'Passive tree points. You get one for each level, and swapping one out costs gold.'],
  about: ['\u2248', 'About: worked out from other measurements, or measured in a slightly different setup. A good guide, not an exact figure.'],
  plan: ['Not in your plan', 'It was measured and it helps, but the plan found something better overall. The trade-off line says why.']
};
let termAt = null; // { key, x, y, from }
function termOpen(key, el) { const r = el.getBoundingClientRect(); termAt = termAt && termAt.from === el ? null : { key, from: el, x: r.left, y: r.bottom + 6, at: Date.now() }; dash.draw('term_pop'); }
function termClose() { if (termAt) { termAt = null; dash.draw('term_pop'); } }
function termBtn(key, text) { const b = make('button', 'term', text || TERMS[key][0]); b.type = 'button'; b.dataset.term = key; b.setAttribute('aria-label', (text || TERMS[key][0]) + ': what does this mean?'); return b; }
function termList() { const d = make('details', 'sv-words'); d.append(make('summary', null, 'What the words mean')); const l = make('dl'); Object.keys(TERMS).forEach((k) => l.append(make('dt', null, TERMS[k][0]), make('dd', null, TERMS[k][1]))); const own = new Set(Object.values(TERMS).map((t) => t[0])); GLOSS.filter((g) => !own.has(g[1])).sort((a, b) => a[1].localeCompare(b[1])).forEach((g) => l.append(make('dt', null, g[1]), make('dd', null, g[2]))); d.append(l); return d; }
dash.draw('term_pop', (el) => {
  el.replaceChildren(); el.style.display = termAt ? '' : 'none';
  if (!termAt) return;
  const T = termAt.def ? termAt.def.slice(1) : TERMS[termAt.key]; el.append(make('b', null, T[0]), make('p', null, T[1]));   // def: a word of terms.js
  const w = Math.min(300, innerWidth - 24), h = el.offsetHeight || 120;
  el.style.width = w + 'px'; el.style.left = Math.max(12, Math.min(termAt.x, innerWidth - w - 12)) + 'px';
  el.style.top = (termAt.y + h > innerHeight - 90 ? Math.max(12, termAt.y - h - 44) : termAt.y) + 'px';
});
dash.draw('term_list', (el) => { el.replaceChildren(termList()); });
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-term], .gt-dps, .gt-ehp, .pg .nj-fits-off');
  if (!t || (t.closest('button, a, summary') && !t.dataset.term)) { if (!e.target.closest('.term-pop')) termClose(); return; }
  if (t.classList.contains('nj-fits-off') && t.textContent !== TERMS.plan[0]) { termClose(); return; }
  termOpen(t.dataset.term || (t.classList.contains('gt-dps') ? (/sheet/.test(t.textContent) ? 'sheet' : 'dps') : t.classList.contains('gt-ehp') ? 'ehp' : 'plan'), t);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') termClose(); });
window.addEventListener('scroll', () => { if (termAt && Date.now() - termAt.at > 400) termClose(); }, { passive: true, capture: true });

// why a failing check matters, in plain words
const SV_WHY = [[/resist/i, 'Every percent short means more damage from each hit of that type.'], [/max hit|hit survived/i, 'One big hit can kill you from full life. More life, armour or resistances raise it.'], [/spirit/i, 'Your always-on buffs need more Spirit than you have, so one of them will not start.'], [/strength|dexterity|intelligence|attribute/i, 'Too low to use something you have equipped, so it may stop working.'], [/mana/i, 'You can run out of mana in a long fight and stop attacking.'], [/life regen|recover|leech/i, 'You get little life back during a fight, so damage adds up.']];
function svCard(d, n, more) {
    const card = upCard(d, n, { actions: (a) => { if (more) more(a, d); const b = make('button', 'nj-donebtn'); b.type = 'button'; b.append(sy('ring0'), 'Done'); b.addEventListener('click', async () => { b.disabled = true; await setDone(d, true); SV_DRAWS.forEach((n) => dash.draw(n)); }); a.append(b); } });
    if (d.gain_map == null && d.gain_ehp == null) card.querySelectorAll('.gt-zero').forEach((g) => { g.textContent = 'Gain not measured'; });
    return card;
}
function svCards(list, rows, more) { rows.forEach((d, i) => list.append(svCard(d, stepNo(d) || i + 1, more))); }
// beside the picture of the gear, and under the tree: only what to change there. The Upgrades tab has both lists, longer, with what is done.
function svSide(box, tree, title, none, more, full) {
  if (!full) box.replaceChildren(); if (!svSimple()) return;
  const all = openUpgrades(tree); if (!all) return;
  if (tree) {   // DPS, Balanced or EHP
    const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy(full ? 'tree' : 'up'), title); s.append(h, b); b.append(l);
    passBox(l, { key: full ? 'svu' : 'side', show: full ? 5 : 2, redraw: () => dash.draw(full ? 'sv_ups' : 'sv_tree'), card: (d, n) => svCard(d, n, more) }); laterList(b, true); if (full) doneList(b, true); box.append(s); return;
  }
  if (full && upGoal()) {   // sorted by what each one gains, the same list as in Details
    const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy(tree ? 'tree' : 'swords'), title); s.append(h, b); b.append(l);
    upRanked(l, tree, { key: 'svs' + tree, show: 5, redraw: () => dash.draw('sv_ups'), more, brief: true }); doneList(b, tree); box.append(s); return;
  }
  const [rows, mb] = upMore((full ? 'svu' : 'side') + tree, all, full ? 5 : 3, () => dash.draw(full ? 'sv_ups' : tree ? 'sv_tree' : 'sv_gear')), s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist');
  h.append(sy(full ? (tree ? 'tree' : 'swords') : 'up'), title); s.append(h, b); if (!rows.length) b.append(make('p', 'pg-note', none)); svCards(l, rows, more); { const fn = focusNote(rows); if (fn) b.append(make('p', 'pg-note up-fnote', fn)); } b.append(l); if (mb) b.append(mb); if (full) unsureBox(b, tree, { key: 'sv', redraw: () => dash.draw('sv_ups'), more }); laterList(b, tree); if (full) doneList(b, tree); box.append(s);
}
function svShow(a, d) {   // to the passive on the map

  const ids = d.nodes && d.nodes.add || []; if (!ids.length) return;
  const b = make('button', 'pg-btn upc-link'); b.type = 'button'; b.append(sy('tree'), 'Show me'); b.addEventListener('click', () => { if (svOn() !== 'tree') selectTab('tree'); TM.traceNext = ids.map(Number); tmGoTo(Number(ids[ids.length - 1]), false); }); a.append(b);
}
dash.draw('sv_gear', (box) => svSide(box, false, 'What to change', 'Nothing here needs changing right now.'));
dash.draw('sv_tree', (box) => svSide(box, true, 'Passives to change', 'No passives to change right now.', svShow));
dash.draw('sv_ups', (box) => {
  box.replaceChildren();
  svSide(box, false, 'Gear and gems', 'Nothing left to buy or swap.', null, true);
  svSide(box, true, 'Passive tree', 'No passives to change right now.', svShow, true);
});
// ----- Energy shield, Runic Ward and mana: Path of Building writes them into the build code, so they need no analysis
const POOLS = [['es', 'es', 'Energy shield'], ['ward', 'ward', 'Runic Ward'], ['mana', 'drop', 'Mana']];
const poolWait = {};
function pools() {
  const M = metaRow(); if (!M || !M.code) return null;
  const c = profileCache[M.id];
  if (!c || c.code !== M.code) {
    if (poolWait[M.id] !== M.code) { poolWait[M.id] = M.code; const id = M.id, code = M.code; decodeBuild(code).then((x) => { profileCache[id] = { code, P: parseProfile(x) }; }).catch((e) => { profileCache[id] = { code, err: (e && e.message) || 'unknown error' }; }).then(() => { ['kpi_pool', 'simple_view'].forEach((n) => dash.draw(n)); }); }
    return null;
  }
  const s = (c.P && c.P.stats) || {}, v = (k) => (isFinite(s[k]) ? s[k] : null);
  return { es: v('EnergyShield'), ward: v('Ward'), mana: v('Mana'), esR: v('EnergyShieldRegenRecovery'), wardR: v('WardRegenRecovery'), manaR: v('ManaRegenRecovery') };
}
function poolSub(k, p) {
  if (p[k] == null) return 'Not in this build code';
  if (!p[k]) return 'None on this build';
  const r = p[k + 'R']; return r ? '+' + Math.round(r * 10) / 10 + ' a second' : k === 'es' ? 'On top of your life' : 'No regeneration';
}
dash.draw('kpi_pool', (el) => {
  const x = POOLS.find((q) => q[0] === el.dataset.k), p = pools(), h = make('div', 'pg-kl'); h.append(sy(x[1]), termBtn(x[0], x[2]));
  el.replaceChildren(h, make('div', 'pg-kn', !p || p[x[0]] == null ? '\u2014' : fmtInt(p[x[0]])), make('div', 'pg-kd', p ? poolSub(x[0], p) : ''));
});
// ----- Your next 3 steps: the top of Simple. nextSteps (characters.js) picks them, the same way for the card on the Characters screen
function topSteps(n) {
  const M = metaRow() || {}, run = M.code_changed && !M.basic, out = nextSteps(rowsOf('c_checks') || [], openAll(), doneMap(), n);
  if (run) out.unshift({ run: true, sym: 'spark', upgrade: 'Analyse your new build', why: 'Your build code changed after the last analysis, so the steps below are for the old one.' });
  return out.slice(0, n);
}
// under a weak spot: which of the steps above deals with it, else the upgrade that helps most
function weakStep(p, c, next) {
  const k = (/^(\w+) resist/i.exec(c.check) || [])[1], at = next.findIndex((d) => k && (d.helps || []).indexOf(k.toLowerCase()) >= 0);
  if (at >= 0) { p.append(make('p', 'sv-at', 'Step ' + (at + 1) + ' above ' + 'helps with this.')); return; }
  const f = weakFix(c); if (!f) return;
  const b = f.btn(), h = b.querySelector('b'); if (h) { h.textContent = 'See'; if (h.nextSibling) h.nextSibling.textContent = ' what ' + h.nextSibling.textContent.trim(); } p.append(b);
}
function fixCard(d, i) {   // the same row as an upgrade, for a step that is not one
  const card = make('article', 'upc'), p = make('div', 'upc-p'), b = make('div', 'upc-b'), t = make('div', 'upc-t'), h = make('b'), a = make('div', 'upc-a'); card.dataset.rank = d.rank || 'run';
  p.append(pic('', 'px-l', d.sym)); h.append(make('span', 'upc-n', i + '\u2002'), d.upgrade); t.append(h); b.append(t);
  if (d.have) { const g = make('div', 'gts'), s = make('span', 'gt'); s.append(sy('warn'), d.have); g.append(s); b.append(g); }
  b.append(make('p', 'upc-l', d.why));
  if (d.run) { const r = make('button', 'pg-btn', 'Analyse'); r.type = 'button'; r.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(r); }
  else { const x = make('button', 'nj-donebtn'); x.type = 'button'; x.append(sy('ring0'), 'Done'); x.addEventListener('click', async () => { x.disabled = true; await setDone(d, true); SV_DRAWS.forEach((k) => dash.draw(k)); }); a.append(x); }
  b.append(a); card.append(p, b); return card;
}
dash.draw('simple_view', (box) => {
  box.replaceChildren();
  if (!svSimple()) return;
  const L = (rowsOf('c_live') || [])[0], R = (rowsOf('c_run') || [])[0], ups = rowsOf('c_upgrades');
  if (!ups || !R) { box.append(make('p', 'pg-note', 'Loading\u2026')); return; }
  const basic = !!whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a.basic;
  const panel = (sym, title, sub) => { const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'); h.append(sy(sym), title); if (sub) b.append(make('p', 'pg-sub', sub)); s.append(h, b); box.append(s); return b; };
  const todo = openAll(), next = topSteps(3);
  let co = false; if (!basic) { const c = make('section', 'co'); co = !!window.coachBox && window.coachBox(c); if (co) box.append(c); }
  const nb = panel('up', next.length === 1 ? 'Your next step' : next.length ? 'Your next ' + next.length + ' steps' : 'Your next steps', focusNote(next.filter((d) => !d.sym)));
  if (!next.length) nb.append(make('p', 'pg-note', basic ? 'The quick result found nothing urgent. The deep analysis above finds and measures your upgrades.' : 'Nothing left on your list. Change your build in game, press Update code under More, and analyse again.'));
  if (window.guideProg) window.guideProg(nb);
  const list = make('div', 'nj-nextlist'); nb.append(list);
  next.forEach((d, i) => {
    if (d.sym) { list.append(fixCard(d, i + 1)); return; }
    const c = svCard(d, i + 1, svShow);
    if (d.helps && d.helps.length) { const l = c.querySelector('.upc-l:not(.sure-l)'), w = 'Your ' + (d.helps.length > 1 ? d.helps.slice(0, -1).join(', ') + ' and ' : '') + d.helps[d.helps.length - 1] + ' resistance ' + (d.helps.length > 1 ? 'are' : 'is') + ' under the cap, and this closes more of the gap than any other step.'; if (l) l.textContent = w; }
    list.append(c);
  });
  if (todo.some((d) => !next.some((x) => Number(x.rank) === Number(d.rank)))) { const b = make('button', 'pg-btn up-morebtn', 'See all ' + todo.length + ' upgrades'); b.type = 'button'; b.addEventListener('click', () => selectTab('upgrades')); nb.append(b); }

  const now = L || {}, n = (v) => typeof v === 'number' && v > 0;
  const stats = make('section', 'sv-stats');
  const stat = (sym, key, label, v, sub) => { if (!n(v)) return; const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy(sym), termBtn(key, label)); const nv = make('div', 'sv-n', shortNum(v)); if (v >= 1e6) nv.title = fmtInt(v); c.append(h, nv, make('p', null, sub)); stats.append(c); };
  const boss = basic ? null : now.dps || R.sus_dps, sheet = now.sheet || R.sheet_dps; // the basic check only has the sheet
  if (n(boss)) stat('swords', 'boss', 'Boss DPS', boss, 'How fast you kill bosses'); else stat('swords', 'sheet', 'Sheet DPS', sheet, 'Path of Building\u2019s number. The deep analysis works out your real boss damage');
  if (basic && !n(sheet)) { const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy('swords'), termBtn('dps', 'DPS')); c.append(h, make('div', 'sv-n', '\u2014'), make('p', null, 'Not in this build code. The deep analysis works it out')); stats.append(c); }
  stat('shield', 'ehp', 'EHP', now.ehp || R.ehp, 'How much damage you can take');
  const put = (sym, key, label, v, sub) => { const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy(sym), termBtn(key, label)); c.append(h, make('div', 'sv-n', v), make('p', null, sub)); stats.append(c); };
  const pl = pools(), life = R.life > 1 ? R.life : 0;   // a build on 1 life lives off its energy shield
  if (life) put('heart', 'life', 'Life', fmtInt(life), 'What you have left when a hit gets through');
  const cr = (rowsOf('c_checks') || []).find((c) => /^chaos resist/i.test(c.check) && typeof c.value === 'number');
  if (cr && !co) put('chaos', 'chaosres', 'Chaos resistance', cr.value + '%', cr.value >= (cr.target || 75) ? 'Capped' : 'Aim for ' + (cr.target || 75) + '%');
  const df = (rowsOf('c_defence') || []).filter((d) => n(d.max_map)).sort((a, b) => a.max_map - b.max_map)[0];
  if (df && !co) stat('burst', 'hit', 'Biggest ' + String(df.type).toLowerCase() + ' hit', df.max_map, 'Your weak spot: a bigger ' + String(df.type).toLowerCase() + ' hit kills you');
  // Energy shield, Runic Ward and mana only when the build has enough of it to matter, and never more than six figures. Details shows them all
  if (pl) POOLS.filter(([k]) => pl[k] > (k === 'mana' ? 0 : 0.1 * (life + (pl.es || 0)))).slice(0, Math.max(0, 6 - stats.children.length)).forEach(([k, sym, label]) => put(sym, k, label, fmtInt(pl[k]), poolSub(k, pl)));
  if (stats.children.length) box.append(stats);

  const ord = { bad: 0, warn: 1 }, weak = (rowsOf('c_checks') || []).filter((c) => c.status in ord).sort((a, b) => ord[a.status] - ord[b.status]);
  const bad = weak.filter((c) => !next.some((d) => d.fix && d.fix.check === c.check));   // a step above already says it
  if (bad.length || !weak.length) {
  const fb = panel(bad.length ? 'warn' : 'ok', bad.length ? 'Weak spots' : 'No weak spots found', bad.length ? '' : 'Every check on this build passes.');
  bad.slice(0, 4).forEach((c) => {
    const p = make('div', 'sv-fix'), h = make('div'), u = c.unit || '', val = (v) => (typeof v === 'number' ? fmtInt(v) : String(v)) + u, why = SV_WHY.find(([re]) => re.test(c.check));
    h.append(statSym(c.check) || sy('warn'), make('b', null, c.check));
    if (c.value != null && c.target != null) h.append(make('span', null, /spirit/i.test(c.check) && c.value > c.target ? 'your buffs need ' + val(c.value) + ', you have ' + val(c.target) : val(c.value) + ', aim for ' + val(c.target)));
    p.append(h, make('p', null, why ? why[1] : firstSentence(c.note || ''))); weakStep(p, c, next); fb.append(p);
  });
  if (bad.length > 4) fb.append(make('p', 'pg-note', (bad.length - 4) + ' more under Details.'));
  }

  // the mapping score in short (dashboard/live.js draws it); not while the character is set to bosses
  if (window.mapPanel && focusKey() !== 'boss') { const mb = panel('map', 'Mapping score'); if (!window.mapPanel(mb, true)) mb.parentElement.remove(); }
  // the Waystone search in short: only when the build has something to skip
  if (window.wayPanel && focusKey() !== 'boss') { const wb = panel('search', 'Waystones to skip'); wb.classList.add('wy'); if (!window.wayPanel(wb, true)) wb.parentElement.remove(); }

  const foot = make('div', 'sv-foot'), all = make('button', 'pg-btn', 'Show details'); all.type = 'button'; all.addEventListener('click', () => svSet('full'));
  foot.append(termList(), all, make('span', 'pg-note', 'The numbers behind every upgrade, all settings, and a page to try changes.')); box.append(foot);
});
dash.onData(svApply);
// with only the quick result, the headline figure is Path of Building's own and there is no measured plan to put beside it
dash.onData(() => {
  const M = metaRow(), k = document.querySelector('#kpis'), b = k && k.querySelector('#kpi-saved .term'), on = !!(M && M.basic); if (!b || k.classList.contains('kp-quick') === on) return;
  k.classList.toggle('kp-quick', on); b.textContent = on ? 'Sheet DPS' : 'Boss DPS now'; b.dataset.term = on ? 'sheet' : 'boss'; b.parentElement.title = on ? 'From your build code, with every buff on' : 'What the build can keep up against a Pinnacle boss';
});

// ----- Any colour as the accent: shown while you drag, saved when you let go
document.querySelectorAll('.nj-sw-any input').forEach((el) => {
  el.addEventListener('input', () => document.querySelectorAll('.pg').forEach((p) => setAccentVars(p, el.value)));
  el.addEventListener('change', async () => {
    if (el.parentElement.dataset.any === 'set') { await saveSettings({ accent: el.value }); dash.draw('home_cards'); } else await saveChar({ accent: el.value });
    applyTheme();
  });
});

// ----- Item card: Corrupted in red, what sits in its sockets, and in Simple a one-line verdict (24 Dec 2026)
window.gearMore = (it, card, meta, ul, up, foot) => {
  card.classList.toggle('nj-corr', !!it.corrupted);
  // states close the item's own lines, as in the game
  const state = (cls, t) => { const d = make('div', 'nj-tstate ' + cls, t); ul.parentNode.append(d); };
  if (it.corrupted) state('nj-corrt', it.corrupted === 2 ? 'Twice Corrupted' : 'Corrupted');
  if (it.sanctified) state('nj-sanct', 'Sanctified');
  if (it.mirrored) state('nj-mirr', 'Mirrored');
  const sb = slotBest(it.slot, up), v = make('p', 'sv-verdict' + (sb ? ' up' : ''), sb ? 'Upgrade found: +' + (Math.round(sb.g * 10) / 10) + '% ' + ((sb.u.gain_map || 0) >= (sb.u.gain_ehp || 0) ? 'DPS' : 'EHP') : 'Keep it: no upgrade suggested'); if (up.length) meta.after(v);
  const socks = String(it.src || '').split('\n').map((l) => /^\s*Rune: *(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => m[1]);
  if (!socks.length) return;
  const w = make('div', 'nj-runes'), full = socks.filter((n) => n !== 'None').length; w.append(make('span', 'nj-runes-h', 'Sockets ' + full + ' / ' + socks.length));
  socks.forEach((n) => { const e = n === 'None', r = make('div', 'nj-rune' + (e ? ' empty' : '')); r.append(e ? make('i') : pic(n, 'px-xs', 'gem'), make('span', null, e ? 'Empty socket' : n)); w.append(r); });
  (foot || ul.parentNode).append(w);
};

// ----- Hover anything to read what it is (24 Dec 2026). The game's own words come from the explain dataset (local/tools/explain.py), read
// the first time something is hovered; the page's own words are here. A name is found wherever it is written, inside a sentence too.
const X_OWN = {
  'support gems|supports|support gem|support': 'Gems you socket beside a skill gem. Each one changes how that skill works, for example more damage or a larger area.',
  'skill gems|skills|skill gem': 'Gems that give you a skill to use: an attack, a spell, a minion or a buff.',
  'spirit gems|auras|buffs|spirit buffs': 'Always-on effects. Each one keeps some of your Spirit for as long as it runs.',
  'main skill': 'The skill this build does most of its damage with. The damage figures are for this one.',
  'gear & skills|gear': 'What you wear and the skills you use, with the best upgrade marked on each piece.',
  'upgrades': 'Everything worth changing on this character, best order first.',
  'try changes|try': 'Swap items, gems and passives and see what each change does, without touching your character.',
  'passive tree|tree|passives': 'The points you get from levelling. Green shows what to take and red what to drop.',
  'overview': 'The short answer: how strong you are now, and what to do next.',
  'analyse': 'Runs the build through Path of Building again and works out new upgrades. Use it after you change gear, gems or passives.',
  'mapping': 'Puts clear speed and everyday survival first.', 'bosses': 'Puts single-target damage in long fights first.', 'both': 'Weighs mapping and bosses the same.',
  'plan order': 'The order to do them in. Each step is measured on top of the ones before it.',
  'sockets': 'Slots on an item that hold runes and soul cores.', 'empty socket': 'A free slot: put a rune or soul core in it for a bonus.',
  'corrupted|corruption': 'Changed unpredictably by a Vaal Orb, or found that way. Most crafting no longer works on it. Wearing it has no downside.', 'twice corrupted': 'Corrupted a second time. Crafting no longer works on it.',
  'desecrated|desecration': 'A mod added by an abyssal bone and revealed at the Well of Souls. An item with one cannot be desecrated again.',
  'fractured': 'Locked onto the item for good. Crafting cannot remove or change it.',
  'conquerors of wraeclast|conquerors': 'A mod from this league\u2019s Reforging Bench: a Forgemark, which comes out fractured, or a Bloodmark.',
  'sanctified': 'Each of its mods was multiplied by a random amount, from 78% to 122%. Most crafting no longer works on it.', 'mirrored': 'A copy of another item. Most crafting does not work on it.',
  'crafted': 'Guaranteed by an essence or alloy instead of rolled at random. An item can only have one.', 'bonded': 'An extra effect some runes and idols have. Only a character with the Shaman\u2019s Wisdom of the Maji passive gets it.',
  'prefix|prefixes': 'One of the two kinds of mod. A rare item holds up to three prefixes: mostly life, defences and flat damage.',
  'suffix|suffixes': 'One of the two kinds of mod. A rare item holds up to three suffixes: mostly resistances, attributes and speed.',
  'implicit': 'A mod that comes with the item\u2019s base type. It does not use up a prefix or suffix.', 'enchantment': 'An extra line, usually from corruption, that does not use up a prefix or suffix.',
  'notable': 'A bigger passive at the centre of a cluster.', 'keystone': 'A passive that changes how your character works, with a real downside.', 'weapon set 1|weapon set 2|weapon set 3': 'You can carry more than one weapon set, each with its own passives. The game swaps to the set a skill uses.',
  'frenzy charges|frenzy charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them, as Eviscerate does to strike more times.',
  'power charges|power charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them.', 'endurance charges|endurance charge': 'Built up by some skills and passives, and lasting 15 seconds. They do nothing on their own: other skills spend them.',
  'runic ward|ward': TERMS.ward[1], 'energy shield': TERMS.es[1], 'life': 'Your health. At zero, you die.', 'dps': TERMS.dps[1], 'ehp': TERMS.ehp[1], 'spirit': TERMS.spirit[1], 'mana': TERMS.mana[1], 'div': TERMS.div[1], 'boss dps|boss dps now': TERMS.boss[1], 'sheet|sheet dps': TERMS.sheet[1],
  'after your next steps': 'Boss DPS once every step in your plan is done.', 'biggest physical hit|biggest chaos hit|biggest fire hit|biggest cold hit|biggest lightning hit': TERMS.hit[1],
  'cheaper option': 'A lower roll of the upgrade above it: less gain, but easier to find and afford.', 'weak spots': 'What is most likely to get this character killed.',
  'no measured change': 'Path of Building shows no difference on its own. It can still matter: the reason is written on the card.',
  'search trade': 'Opens the official trade site with this item already filled in.', 'omens|omen': 'Items that change what your next orb does. Keep one active in your inventory, then use the orb.',
  'waystone|waystones': 'The item you use to open a map. A higher tier opens a harder area with better drops.', 'tablet|tablets': 'Put in the Map Device to add things like Breach or Ritual to your maps.'
};
const X_MAP = new Map(); Object.keys(X_OWN).forEach((k) => k.split('|').forEach((n) => X_MAP.set(n, [n.length < 4 ? n.toUpperCase() : n.charAt(0).toUpperCase() + n.slice(1), '', X_OWN[k]])));
// everyday words that are also game terms: explained where they stand alone as a label, not in the middle of a sentence
const X_PLAIN = new Set('life mana maximum quality limit recently equipment equipped items item power pack level energy attacks spells damage hit hits duration area speed chance main support supports skills skill gear tree try both sheet passives upgrades maps map rare unique magic normal overview'.split(' '));
let xData = null, xAsk = false;
function xLoad() { if (xAsk || typeof crData !== 'function') return; // craft_app.js, which has it, loads last
  xAsk = true; crData('explain').then((d) => { xData = (d && d.x) || null; }).catch(() => { /* the page's own words still work */ }); }
function xFind(name) {
  const k = String(name || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase().replace(/^[\u2713+(]\s*|[.,:;!?)]+$/g, '').replace(/ \([^)]*\)$/, ''); if (k.length < 3 || k.length > 60) return null;
  const m = /^([ps])(\d+)$/.exec(k) || null; if (m) return [k.toUpperCase(), '', (m[1] === 'p' ? 'A prefix' : 'A suffix') + ', tier ' + m[2] + '. Tier 1 rolls the highest numbers.'];
  if (/^(preserved|gnawed|ancient|altered) (rib|collarbone|jawbone|cranium|vertebrae|spine)$/.test(k)) return [String(name).trim(), 'Abyssal bone', 'Desecrates an item: it adds one hidden mod, which you reveal and choose at the Well of Souls.'];
  const own = String(name).trim(), has = (n) => (X_MAP.has(n) ? [own, '', X_MAP.get(n)[2]] : null) || (xData && Object.prototype.hasOwnProperty.call(xData, n) ? xData[n] : null);
  return has(k) || has(k.replace(/'s$/, '')) || has(k + 's') || (/s$/.test(k) ? has(k.slice(0, -1)) : null) || has(k + ' i') || has('omen of ' + k);
}
// the longest name written across the pointer
function xAt(x, y) {
  let n = null, o = 0;
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { n = p.offsetNode; o = p.offset; } } else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) { n = r.startContainer; o = r.startOffset; } }
  if (!n || n.nodeType !== 3) return null;
  const t = n.nodeValue, w = []; const re = /[^\s(),.;:!?\u201c\u201d"\/]+/g; let m; while ((m = re.exec(t))) w.push([m.index, m.index + m[0].length, m[0]]);
  const at = w.findIndex((q) => o >= q[0] && o <= q[1]); if (at < 0) return null;
  const box = document.createRange(); box.setStart(n, w[at][0]); box.setEnd(n, w[at][1]); const b = box.getBoundingClientRect(); if (x < b.left - 3 || x > b.right + 3 || y < b.top - 3 || y > b.bottom + 3) return null;
  for (let len = 6; len > 0; len--) for (let i = Math.max(0, at - len + 1); i <= at && i + len <= w.length; i++) {
    if (!/^[A-Z]/.test(w[i][2])) continue;
    const s = t.slice(w[i][0], w[i + len - 1][1]); if (len > 1 && /[.;:!?]\s/.test(s)) continue;
    if (len === 1 && (X_PLAIN.has(s.toLowerCase()) || !(/[a-z,] $/.test(t.slice(0, w[i][0])) || t[w[i][1]] === ':'))) continue;   // one word: only a capital in the middle of a sentence is a game term
    const f = xFind(s); if (f) return f;
  }
  return null;
}
const pic0 = pic; pic = function (name) { const e = pic0.apply(this, arguments); if (e && name) e.dataset.x = name; return e; };   // a picture says what it is of
function xFor(e, x, y) {
  const g0 = e.closest('.gt-dps, .gt-ehp'), T0 = g0 && TERMS[g0.classList.contains('gt-ehp') ? 'ehp' : /sheet/.test(g0.textContent) ? 'sheet' : 'dps']; if (T0) return [T0[0], '', T0[1]]; // the sword and the shield stand for the words
  let el = e; const own = (q) => (q.textContent || '').trim();
  for (let i = 0; el && i < 3 && el !== document.body; i++, el = el.parentElement) {
    if (el.dataset && el.dataset.x) { const f = xFind(el.dataset.x); if (f) return f; }
    const t = own(el); if (t.length > 60) break;
    const f = t && xFind(t); if (f) return f;
    const p = i < 2 && el.querySelector(':scope > [data-x]'), g = p && xFind(p.dataset.x); if (g) return g;
  }
  return xAt(x, y);
}
let xT = 0, xBox = null, xTip = null;
function xHide() { clearTimeout(xT); if (xBox) xBox.style.display = 'none'; if (xTip) { if (!xTip[0].title) xTip[0].title = xTip[1]; xTip = null; } }
function xShow(e, x, y) {
  const u = glHit(x, y, 1), f = u ? [u.g[1], '', u.g[2]] : xFor(e, x, y); if (!f || termAt) return;
  if (!xBox) { xBox = make('div', 'term-pop x-pop'); xBox.setAttribute('role', 'tooltip'); (document.querySelector('.pg') || document.body).append(xBox); }
  xBox.replaceChildren(make('b', null, f[0])); if (f[1]) xBox.append(make('i', null, f[1])); String(f[2]).split('\n').forEach((l) => xBox.append(make('p', null, l)));
  const h = e.closest('[title]'); if (h && h.title) { if (h.title.length > 3 && f[2].indexOf(h.title) < 0 && h.title.toLowerCase() !== f[0].toLowerCase()) xBox.append(make('p', 'x-more', h.title)); xTip = [h, h.title]; h.removeAttribute('title'); }   // one box, not two
  xBox.style.display = ''; const w = Math.min(320, innerWidth - 24); xBox.style.width = 'auto'; xBox.style.maxWidth = w + 'px';
  const bw = xBox.offsetWidth, bh = xBox.offsetHeight; xBox.style.left = Math.max(12, Math.min(x + 12, innerWidth - bw - 12)) + 'px'; xBox.style.top = (y + 20 + bh > innerHeight - 10 ? Math.max(10, y - bh - 14) : y + 20) + 'px';
}
let xLast = null;
document.addEventListener('pointermove', (ev) => {
  if (ev.pointerType === 'touch') return; xLoad();
  if (xLast && Math.abs(ev.clientX - xLast[0]) + Math.abs(ev.clientY - xLast[1]) < 5) return;
  xLast = [ev.clientX, ev.clientY]; xHide(); const e = ev.target;
  if (!e || !e.closest || ev.buttons || !e.closest('.pg, .nj-nav') || e.closest('#tree-map, .tm-map, svg.tm, input, textarea, select, .term-pop')) return;
  xT = setTimeout(() => xShow(e, ev.clientX, ev.clientY), 380);
}, { passive: true });
['pointerdown', 'wheel', 'keydown'].forEach((n) => document.addEventListener(n, xHide, { passive: true, capture: true }));
document.addEventListener('scroll', xHide, { passive: true, capture: true }); document.documentElement.addEventListener('pointerleave', xHide);

// ----- A short walkthrough: by itself the first time on a dashboard with no characters, and from Settings any time. Skip ends it for good.
const TOUR = {
  home: [
    ['.nj-addcard, #add-toggle', 'Start with a character', 'Paste a Path of Building code here. Importing your character in Path of Building and pressing Generate gives you one.'],
    ['.sv-seg', 'Simple or Details', 'Simple shows only what to do. Details has every number behind it. Switch whenever you like.'],
    ['[data-go="craft"]', 'Found something good?', 'Copy an item in game and paste it in Crafting. It says keep, sell, craft or vendor, and how. Bases to buy lists what is worth making.'],
    ['[data-go="strats"]', 'Maps and Breach', 'Strats holds map setups, Atlas choices and the Genesis tree, with every choice spelled out.'],
    ['#home-settings', 'Your budget', 'Tell Settings what you can spend. Upgrades and trade searches then stay inside it. You can replay this tour there too.']
  ],
  char: [
    ['#char-analyse', 'Press Analyse', 'It measures your build in Path of Building and works out what to change. Do it again after you change gear, gems or passives.'],
    ['.nj-tabbtn[data-tab="upgrades"]', 'Upgrades', 'What to change, best first. Pick Damage, Balanced or Survival at the top, then work down the list and tick things off.'],
    ['.nj-tabbtn[data-tab="skills"]', 'Gear and skills', 'What you wear and which buffs to run with the Spirit you have.'],
    ['.nj-tabbtn[data-tab="tree"]', 'Passive tree', 'Your tree, with the suggested passives marked. Every suggestion says which points pay for it.']
  ]
};
let tourAt = null;
const tourSeen = () => { const v = settingsNow().tour; return v && typeof v === 'object' ? v : {}; };
const tourEl = (sel) => Array.from(document.querySelectorAll(sel)).find((x) => x.getClientRects().length) || null;
function tourEnd(all) {
  const k = tourAt && tourAt.k, back = tourAt && tourAt.back; tourAt = null; document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove()); removeEventListener('resize', tourPlace); removeEventListener('scroll', tourPlace, true);
  saveSettings({ tour: Object.assign({}, tourSeen(), all ? { home: 1, char: 1 } : { [k]: 1 }) }).catch(() => { /* it may show once more */ }); if (back && back.focus) back.focus();
}
function tourPlace() {
  if (!tourAt) return; const t = tourEl(tourAt.steps[tourAt.i][0]), ring = document.querySelector('.tour-ring'), box = document.querySelector('.tour'); if (!t || !ring || !box) return;
  const r = t.getBoundingClientRect(), w = innerWidth, h = innerHeight; Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  const b = box.getBoundingClientRect(), below = r.bottom + 16 + b.height < h - 8;
  box.style.top = Math.max(8, Math.min(h - b.height - 8, below ? r.bottom + 16 : r.top - b.height - 16)) + 'px'; box.style.left = Math.max(12, Math.min(w - b.width - 12, r.left + r.width / 2 - b.width / 2)) + 'px';
}
function tourShow() {
  const A = tourAt, [sel, head, text] = A.steps[A.i], last = A.i === A.steps.length - 1; document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove());
  const ring = make('div', 'tour-ring'), box = make('div', 'tour'), row = make('div', 'tour-b'), btn = (t, cls, f) => { const b = make('button', cls, t); b.type = 'button'; b.addEventListener('click', f); return b; };
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Walkthrough'); ring.setAttribute('aria-hidden', 'true');
  row.append(btn('Skip', 'pg-btn tour-skip', () => tourEnd(true)), make('span', 'tour-n', (A.i + 1) + ' of ' + A.steps.length)); if (A.i) row.append(btn('Back', 'pg-btn', () => { A.i--; tourShow(); }));
  const go = btn(last ? 'Done' : 'Next', 'pg-btn tour-go', () => { if (last) tourEnd(false); else { A.i++; tourShow(); } }); row.append(go);
  box.append(make('h3', null, head), make('p', null, text), row); (document.querySelector('.pg') || document.body).append(ring, box);
  const t = tourEl(sel); if (t) t.scrollIntoView({ block: 'nearest' }); tourPlace(); go.focus({ preventScroll: true });
}
function tourStart(k) {
  if (tourAt) return; const steps = TOUR[k].filter(([s]) => tourEl(s)); if (!steps.length) return;
  tourAt = { k, steps, i: 0, back: document.activeElement }; addEventListener('resize', tourPlace); addEventListener('scroll', tourPlace, true); tourShow();
}
document.addEventListener('keydown', (e) => { if (tourAt && e.key === 'Escape') { e.stopPropagation(); tourEnd(true); } }, true);
// going somewhere else ends that part of the tour
document.addEventListener('click', (e) => { if (tourAt && !(e.target.closest && e.target.closest('.tour'))) setTimeout(() => { if (tourAt && !tourEl(tourAt.steps[tourAt.i][0])) { tourAt.back = null; tourEnd(false); } }, 200); });
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#tour-open')) { showView('home'); setTimeout(() => tourStart('home'), 150); } });
// by itself: the home part only for someone with nothing here yet, the character part the first time they open one after that
function tourAuto() {
  const S = dash.data('settings'), U = dash.data('uploads'), wn = document.getElementById('whats-new'), sees = tourSeen();
  if (tourAt || !S || S.status !== 'ok' || !U || U.status !== 'ok' || (wn && !wn.hidden)) return;
  const n = (charRows(rowsOf('uploads') || []) || []).length + (mainU(rowsOf('maindoc') || []) ? 1 : 0);
  if (VIEW === 'home' && !n && !sees.home) tourStart('home'); else if (VIEW === 'char' && sees.home && !sees.char) tourStart('char');
}
setInterval(tourAuto, 1500);

// ----- What was checked, and what top players use that this build does not (26 Dec 2026). The analysis fills both in: an area nobody looked at
// is on the list as not checked, so nothing is left out without saying so.
const CHK_G = [['skipped', 'Not checked'], ['found', 'Found something'], ['none', 'Checked, nothing better']];
const MONTH = (iso) => { const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }); };
function chkRank(n) { const d = (rowsOf('c_upgrades') || []).find((x) => Number(x.rank) === Number(n)); return d || null; }
function chkTop(T, short) {
  const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'); h.append(sy('swords'), 'What top players use'); s.append(h, b);
  const p = make('p', 'pg-sub', 'Not on your build, and how many of ' + fmtInt(T.n) + (T.any ? ' ' + T.asc + ' characters, whatever their main skill, at level ' : ' characters with your ascendancy and skill at level ') + T.min_level + ' or higher use it (' + MONTH(T.at) + ').'); b.append(p);
  const L = T.list || []; if (!L.length) { b.append(make('p', 'pg-note', 'You use everything most of them do.')); }
  const ul = make('ul', 'chk-l'), [some, mb] = upMore('chktop' + (short ? 's' : ''), L, short ? 5 : 8, () => dash.draw('chk'));
  some.forEach((t) => {
    const li = make('li', 'chk-r'), n = make('span', 'chk-p', t.pct + '%'), m = make('span', 'chk-m'), d = t.rank && chkRank(t.rank); m.append(make('b', null, t.name), make('small', null, [t.kind, t.note].filter(Boolean).join('. ').replace(/\.\. /g, '. ')));
    li.append(n, m); if (d) li.append(make('span', 'pg-chip pg-c-swap', d.off ? 'In your ideas' : isGot(d) || isDone(d) ? 'Done' : 'In your plan')); ul.append(li);
  });
  b.append(ul); if (mb) b.append(mb);
  if (/^https:\/\/poe\.ninja\//.test(T.url || '')) { const a = make('a', 'pg-btn', 'See them on poe.ninja'); a.href = T.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; b.append(a); }
  b.append(make('p', 'pg-note', 'Popular is not the same as better for you. Read each one before you copy it.')); return s;
}
function chkList(C) {
  const s = make('section', 'nj-panel'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), by = (k) => C.filter((c) => c.state === k); h.append(sy('rows'), 'What was checked'); s.append(h, b);
  b.append(make('p', 'pg-sub', by('found').length + ' of ' + C.length + ' areas have something for you. ' + (by('skipped').length ? by('skipped').length + ' were not checked, so look at those yourself.' : 'Everything was checked.')));
  CHK_G.forEach(([k, t]) => {
    const L = by(k); if (!L.length) return; const f = make('details', 'nj-donelist chk-g'); f.open = MORE['chk' + k] == null ? k === 'skipped' || k === 'found' && !by('skipped').length : MORE['chk' + k]; f.addEventListener('toggle', () => { MORE['chk' + k] = f.open; });
    f.append(make('summary', null, t + ' (' + L.length + ')')); const ul = make('ul', 'chk-l');
    L.forEach((c) => { const li = make('li', 'chk-r chk-' + k), m = make('span', 'chk-m'); m.append(make('b', null, c.area), make('small', null, c.note)); li.append(make('span', 'chk-s', k === 'found' ? '\u2191' : k === 'none' ? '\u2713' : '?'), m); if (c.ranks && c.ranks.length) li.append(make('span', 'chk-n', c.ranks.length + (c.ranks.length === 1 ? ' idea' : ' ideas')));
      if (c.ranks && c.ranks.length) {   // the ideas themselves, the biggest first: some of them (a skill, a corrupted item) are on no other short list
        const W = (d) => Math.max(Number(d.gain_map) || 0, Number(d.gain_ehp) || 0), I = c.ranks.map(chkRank).filter(Boolean).sort((a, b) => W(b) - W(a)).slice(0, 3), il = make('span', 'chk-i');
        I.forEach((d) => { const r = make('span', 'chk-ir'); r.append(make('span', null, d.upgrade), gainTags(d)); r.title = [d.detail, d.tradeoff].filter(Boolean).join(' '); il.append(r); }); m.append(il);
      }
      ul.append(li); });
    f.append(ul); b.append(f);
  });
  return s;
}
dash.draw('chk', (el) => {
  el.replaceChildren(); const u = planUnit(), D = (u && u.analysis && u.analysis.detail) || null; if (!D || !D.kpis) return; const short = el.dataset.kind === 'short'; if (short !== svSimple()) return;
  if (D.top_players) el.append(chkTop(D.top_players, short));
  if (Array.isArray(D.checked) && D.checked.length) el.append(chkList(D.checked));
  else if (!short) el.append(make('p', 'pg-note', 'This analysis is from before the checklist. Analyse again to see what was checked and what was not.'));
});
