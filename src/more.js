/* ===================== more.js: loaded after main.js (main.js is near the 256 KB document limit) =====================
   Added 21 Dec 2026: focus switch, then vs now.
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
      ['focus_switch', 'plan_pick', 'gear_cards', 'tm_plan_msg', 'coach', 'ov_figs', 'ov_weak'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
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
const UP_DRAWS = ['bd_step', 'bd_item', 'bd_rest', 'bd_money', 'bd_area', 'up_list', 'up_side', 'sv_ups', 'upg_body', 'buys', 'chk'];
const UP_FOR = { map: 'mapping', boss: 'bosses', both: 'mapping and bosses' };
let upLocal = null;
function upGoal() { return ''; }   // the plan's own order: a press on DPS or EHP over the list sorts it for a look (build.js)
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
    upRow(card, d); if (alt) { const f = make('span', 'nj-fits nj-fits-off', 'Not in your plan'); f.title = 'Measured, but the plan prefers something else: read the trade-off'; card.querySelector('.upc-t').append(f); }
    box.append(card);
  });
  if (mb) box.append(mb);
  unsureBox(box, tree, { key: 'rank' + (o.key || ''), redraw: o.redraw, more: o.more });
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
function unsureCards(box, L, key, redraw, card, what) {
  if (!L.length) return;
  const f = upFold(key, L.length + ' unsure ' + (what || '') + (L.length === 1 ? 'idea' : 'ideas'));
  f.append(make('p', 'pg-note ps-or', L.every((d) => d.clash) ? 'Path of Building and top players disagree on these, so they are not in your plan.' : 'Not in your plan. Each says why.'));
  L.forEach((d) => f.append(card(d))); box.append(f);
}
// the same for gear and gems. o: key, redraw, more(a, d) for extra buttons
function unsureBox(box, tree, o) {
  const L = (rowsOf('c_upgrades') || []).filter((d) => apart(d) && isTreeUp(d) === !!tree && !DONE_COST[d.cost] && !isDone(d) && !isGot(d)).sort(byRank).map((d) => Object.assign({}, d, { off: false, do_now: false }));
  unsureCards(box, L, 'uns' + o.key + !!tree, o.redraw, (d) => upRow(upCard(d, '', { actions: (a) => { if (o.more) o.more(a, d); a.append(gotBtn(d)); } }), d), tree ? 'passive ' : 'gear and gem ');
}
// o: key and show, how many of the others before Show more; redraw; card(d, number), how this list draws a card
function passBox(box, o) {
  if (!rowsOf('c_upgrades')) return false;
  const g = passGoal(), S = passSplit(g), bar = make('div', 'nj-fswitch ps-bar'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Show passives for');
  PASS_GOALS.forEach(([v, t, i]) => {
    const b = make('button', 'nj-fsw' + (v === g ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(v === g)); b.append(sy(i), t);
    b.addEventListener('click', () => { if (v === passGoal()) return; passLocal = { key: charKey(), v }; dash.draw('sv_ups'); });
    bar.append(b);
  });
  box.append(bar);
  const was = S.more.length; if (!S.cur && o.skip != null) S.more = S.more.filter((d) => Number(d.rank) !== o.skip); const cut = was - S.more.length;   // no plan to number them: the step above is still not said twice
  if (!S.steps.length && !S.more.length) box.append(make('p', 'pg-note', cut ? 'Only the step above.' : PASS_NONE[g]));
  else if (S.steps.concat(S.more).some((d) => d.alone)) box.append(make('p', 'pg-note', 'Only Path of Building backs these. This league\u2019s top players\u2019 trees have not been read for this build.'));   // true of every notable of such a build, so it is said once
  if (S.steps.length > 1 && !S.mine) {   // for your own plan the total is on the plan itself
    const tot = (k) => (S.steps.reduce((m, d) => m * (1 + (d[k] || 0) / 100), 1) - 1) * 100, r = make('p', 'ps-sum'), G_ = make('span', 'gts'), r1 = (v) => Math.round(v * 10) / 10;
    [['gain_map', 'DPS'], ['gain_ehp', 'EHP']].forEach(([k, w]) => { const v = r1(tot(k)); if (v) G_.append(gainTag(v, w, S.est ? '\u2248' : '')); }); r.append(make('span', null, 'All ' + S.steps.length + ' together'), G_); box.append(r);
  }
  const mine = S.steps.filter((d) => !S.mine || Number(d.rank) !== o.skip); if (S.steps.length && !mine.length) box.append(make('p', 'pg-note', 'Only the step above.'));
  mine.forEach((d, i) => box.append(o.card(d, S.mine && !upGoal() ? stepNo(d) || i + 1 : i + 1)));
  if (S.more.length) {
    const num = !S.steps.length && !(S.mine && !upGoal());   // the plan's numbers are its own: ideas beside it carry none, also once its passives are done
    const f = num ? box : upFold('pass' + g, S.more.length + (S.more.length === 1 ? ' other passive that helps' : ' other passives that help') + (g === 'balanced' ? '' : ' ' + g.toUpperCase()), !S.steps.length);
    if (!num) { if (!S.steps.length) box.append(make('p', 'pg-note', 'No passives left in your plan.')); f.append(make('p', 'pg-note ps-or', 'These can compete for the same points.')); box.append(f); }
    const [some, mb] = upMore('pass' + (o.key || '') + g, S.more, o.show || 3, o.redraw); some.forEach((d, i) => f.append(o.card(d, num ? i + 1 + cut : ''))); if (mb) f.append(mb);
  }
  unsureCards(box, S.unsure, 'passc' + (o.key || ''), o.redraw, (d) => o.card(d, ''));
  if (S.cur && !S.mine) box.append(make('p', 'pg-note', 'Your plan and tree map still follow ' + (PLAN_ABOUT[S.cur.id] || [S.cur.name])[0] + '.'));
  return true;
}
dash.draw('up_note', (el) => {
  const g = upGoal(), play = focusKey();
  const pp = !g && planPicked(planUnit());
  el.textContent = g ? 'Biggest ' + upWord() + ' gain for ' + UP_FOR[play] + ' first. Each is measured on its own, so the gains overlap.' + (play === 'boss' ? '' : ' \u2248 means it was only measured against a boss.')
    : pp ? (window.leadUp && window.leadUp() ? 'After the step above, go in number order, across both lists.' : 'Do them in number order, across both lists.') + (pp.est ? ' Only what helps ' + UP_FOR[play] + ' counts.' : '') : '';
  el.classList.toggle('nj-off', !g && !pp);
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
// main.js drew these before this file was here to sort them
['upg_body'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });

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
  const when = (iso) => { try { return new Date(iso).toLocaleString('en-NZ', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(iso).slice(0, 10); } };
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
  el.append(make('h2', 'ba-h', 'How many divines do you have?'), make('p', 'ba-sub', 'Your plan and every trade search are kept within it.'));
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
    const p = make('p', 'ba-sub ba-solo', 'Nothing to spend, or solo self-found? '), n = make('button', 'pg-btn', 'I don\u2019t trade'); n.type = 'button';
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

// it goes by itself once that character's page is used, as the result is on it then and the card lies over the step's button, and when the character is analysed again
document.addEventListener('click', (e) => { if (DONE_CARDS.length && VIEW === 'char' && !(e.target.closest && e.target.closest('.dn-card')) && DONE_CARDS.some((c) => c.id === charKey())) doneClose(charKey()); });
dash.onData(() => { const R = rowsOf('roster') || []; DONE_CARDS.filter((c) => R.some((r) => r.id === c.id && (r.running || r.requested))).forEach((c) => doneClose(c.id)); });

const svOn = () => (TABS.find((b) => b.classList.contains('on')) || { dataset: {} }).dataset.tab;   // the open tab of a character
// the main menu: which page is open. A character and its basic page belong to Characters
function gnMark() { if (window.deskMark) window.deskMark(); }   // desk.js
const SV_DRAWS = ['gear_cards', 'bd_step', 'bd_item', 'bd_rest', 'bd_money', 'bd_area', 'up_list', 'up_side', 'tm_plan_msg', 'sv_ups'];   // what names a step, drawn again when one is ticked off
// on a computer the menu is as tall as what you can see of the page: the live dashboard has a bar of its own above it, which 100vh does not know about
function gnFit() {
  document.querySelectorAll('.pg').forEach((pg) => {
    let h = window.innerHeight, box = null; for (let p = pg.parentElement; p; p = p.parentElement) if (p.clientHeight > 300 && p.clientHeight < h && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) { h = p.clientHeight; box = p; }
    if (window.DASH_LINK) {   // claude.ai leaves a strip round the page: the foot of the menu stood that much under the window, and a phone lost width. Its own buttons float over the foot of the map
      let y = box ? 0 : window.scrollY; for (let p = pg.parentElement; p && p !== document.body; p = p.parentElement) { y += p.scrollTop; if (p === box) break; }
      const r = pg.getBoundingClientRect(), o = box ? box.getBoundingClientRect() : { top: 0, left: 0 }, c = getComputedStyle(pg), w = box ? box.clientWidth : document.documentElement.clientWidth, m = (k) => parseFloat(c[k]) || 0, px = (v) => (v > 0 && v <= 40 ? Math.floor(v) : 0) + 'px';
      pg.classList.add('on-claude'); pg.style.setProperty('--gn-gap', px(r.top + y - o.top - m('marginTop'))); pg.style.setProperty('--gn-gx', innerWidth > 860 ? '0px' : px(Math.min(r.left - o.left - m('marginLeft'), o.left + w - r.right - m('marginRight'))));
    }
    pg.style.setProperty('--pw', pg.clientWidth + 'px');   // the page's own width: on claude.ai it is narrower than the window, and the gear picture ran off it
    pg.style.setProperty('--gn-h', Math.round(h / (pg.classList.contains('nj-large') ? 1.1 : 1)) + 'px');
  });
}
window.addEventListener('resize', gnFit); [0, 400, 2000].forEach((t) => setTimeout(gnFit, t)); document.addEventListener('change', () => setTimeout(gnFit, 50));
function svView(v) { gnMark(v); }
// main.js loads first and calls these: on the live dashboard it does not see a function of a later file unless it is on window (local/tools/scope_check.js says when one is missing)
window.svView = svView; window.upTable = upTable; window.upPick = upPick; window.pickMain = pickMain; window.analysisDone = analysisDone; window.canRefresh = canRefresh; window.defaultRefresh = defaultRefresh; window.openAnalysePanel = openAnalysePanel;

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

function svCard(d, n, more) {
    const card = upCard(d, n, { actions: (a) => { if (more) more(a, d); const b = make('button', 'nj-donebtn'); b.type = 'button'; b.append(sy('ring0'), 'Done'); b.addEventListener('click', async () => { b.disabled = true; await setDone(d, true); SV_DRAWS.forEach((n) => dash.draw(n)); }); a.append(b); } });
    if (d.gain_map == null && d.gain_ehp == null) card.querySelectorAll('.gt-zero').forEach((g) => { g.textContent = 'Gain not measured'; });
    return card;
}
// a row of the Upgrades tab: the same card with less on it (upgrades.js). The step to do next stands above the lists and is in neither
const upRow = (card, d) => (window.quietCard ? window.quietCard(card, d) : card), upSkip = () => (window.upNextRank ? window.upNextRank() : null);
function upFold(key, label, open) { const f = make('details', 'nj-donelist up-fold'); f.open = MORE['f' + key] == null ? !!open : MORE['f' + key]; f.addEventListener('toggle', () => { MORE['f' + key] = f.open; }); f.append(make('summary', null, label)); return f; }
function svCards(list, rows, more) { rows.forEach((d, i) => list.append(upRow(svCard(d, stepNo(d) || i + 1, more), d))); }
// one of the two lists of the Upgrades tab, with what is done under it
const svSec = (tree) => { const s = make('section', 'nj-panel'); s.id = tree ? 'sec-trees' : 'sec-gearups'; return s; };
function svSide(box, tree, title, none, more) {
  const all = openUpgrades(tree); if (!all) return;
  if (tree) {   // DPS, Balanced or EHP
    const s = svSec(tree), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy('tree'), title); s.append(h, b); b.append(l);
    passBox(l, { key: 'svu', show: 5, redraw: () => dash.draw('sv_ups'), skip: upSkip(), card: (d, n) => upRow(svCard(d, n, more), d) }); laterList(b, true); doneList(b, true); box.append(s); return;
  }
  if (upGoal()) {   // sorted by what each one gains, the same order as on the Overview
    const s = svSec(tree), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist'); h.append(sy(tree ? 'tree' : 'swords'), title); s.append(h, b); b.append(l);
    upRanked(l, tree, { key: 'svs' + tree, show: 5, redraw: () => dash.draw('sv_ups'), more, brief: true }); doneList(b, tree); box.append(s); return;
  }
  const skip = upSkip(), left = all.filter((d) => Number(d.rank) !== skip), [rows, mb] = upMore('svu' + tree, left, 6, () => dash.draw('sv_ups')), s = svSec(tree), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), l = make('div', 'nj-nextlist');
  h.append(sy(tree ? 'tree' : 'swords'), title); s.append(h, b); if (!rows.length) b.append(make('p', 'pg-note', all.length ? 'Only the step above.' : none)); svCards(l, rows, more); { const fn = focusNote(rows); if (fn) b.append(make('p', 'pg-note up-fnote', fn)); } b.append(l); if (mb) b.append(mb); unsureBox(b, tree, { key: 'sv', redraw: () => dash.draw('sv_ups'), more }); laterList(b, tree); doneList(b, tree); box.append(s);
}
function svShow(a, d) {   // to the passive on the map

  const ids = d.nodes && d.nodes.add || []; if (!ids.length) return;
  const b = make('button', 'pg-btn upc-link'); b.type = 'button'; b.append(sy('tree'), 'Show me'); b.addEventListener('click', () => { if (svOn() !== 'tree') selectTab('tree'); TM.traceNext = ids.map(Number); tmGoTo(Number(ids[ids.length - 1]), false); }); a.append(b);
}
// every passive that helps, by what it gives: closed at the end of the Upgrades tab
dash.draw('sv_ups', (box) => { box.replaceChildren(); svSide(box, true, 'Passives', 'No passives to change right now.', svShow); });
// ----- Energy shield, Runic Ward and mana: Path of Building writes them into the build code, so they need no analysis
const POOLS = [['es', 'es', 'Energy shield'], ['ward', 'ward', 'Runic Ward'], ['mana', 'drop', 'Mana']];
const poolWait = {};
function pools() {
  const M = metaRow(); if (!M || !M.code) return null;
  const c = profileCache[M.id];
  if (!c || c.code !== M.code) {
    if (poolWait[M.id] !== M.code) { poolWait[M.id] = M.code; const id = M.id, code = M.code; decodeBuild(code).then((x) => { profileCache[id] = { code, P: parseProfile(x) }; }).catch((e) => { profileCache[id] = { code, err: (e && e.message) || 'unknown error' }; }).then(() => { dash.draw('ov_figs'); }); }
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

// ----- Any colour as the accent: shown while you drag, saved when you let go
document.querySelectorAll('.nj-sw-any input').forEach((el) => {
  el.addEventListener('input', () => document.querySelectorAll('.pg').forEach((p) => setAccentVars(p, el.value)));
  el.addEventListener('change', async () => {
    if (el.parentElement.dataset.any === 'set') { await quietly(saveSettings({ accent: el.value })); dash.draw('home_cards'); } else await quietly(saveChar({ accent: el.value }));
    applyTheme();
  });
});

// ----- Item card: Corrupted in red, what sits in its sockets, and what to do with the item (gearStep in gear.js)
window.gearMore = (it, card, meta, ul, up, foot) => {
  card.classList.toggle('nj-corr', !!it.corrupted);
  // states close the item's own lines, as in the game
  const state = (cls, t) => { const d = make('div', 'nj-tstate ' + cls, t), k = ul.parentNode.querySelector('.gm-types'); if (k) k.before(d); else ul.parentNode.append(d); };
  if (it.corrupted) state('nj-corrt', it.corrupted === 2 ? 'Twice Corrupted' : 'Corrupted');
  if (it.sanctified) state('nj-sanct', 'Sanctified');
  if (it.mirrored) state('nj-mirr', 'Mirrored');
  if (up.length && window.gearStep) meta.after(window.gearStep(it, up));
  const socks = String(it.src || '').split('\n').map((l) => /^\s*Rune: *(.+?)\s*$/.exec(l)).filter(Boolean).map((m) => m[1]);
  if (!socks.length) return;
  // the rune that gives a line, at the end of that line: told apart by the game's own words for each rune when more than one kind is in the item
  const kinds = [...new Set(socks.filter((n) => n !== 'None'))], same = (t) => String(t).toLowerCase().replace(/[^a-z%]+/g, ' ').trim();
  const mark = () => ul.querySelectorAll('li[data-rune]').forEach((li) => {
    const end = li.querySelector('.gm-e'), who = kinds.length === 1 ? kinds[0] : kinds.find((n) => { const f = xFind(n); return f && String(f[2]).split('\n').some((l) => same(l.replace(/^[^:]*: /, '')) === same(li.dataset.rune)); });
    if (!who || end.firstChild) return; const p = pic(who, 'px-xs', null, 'item'); if (p) { p.title = who; end.append(p); }
  });
  mark(); if (kinds.length > 1) xLoad().then(mark);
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
  'overview': 'Your gear, the step to do next, and what your divines buy.',
  'analyse': 'Runs the build through Path of Building again and works out new upgrades. Use it after you change gear, gems or passives.',
  'mapping': 'Puts clear speed and everyday survival first.', 'bosses': 'Puts single-target damage in long fights first.', 'both': 'Weighs mapping and bosses the same.',
  'plan order': 'The order to do them in. Each step is measured on top of the ones before it.',
  'sockets': 'Slots on an item that hold runes and soul cores.', 'empty socket': 'A free slot: put a rune or soul core in it for a bonus.',
  'corrupted|corruption': 'Changed unpredictably by a Vaal Orb, or found that way. Most crafting no longer works on it. Wearing it has no downside.', 'twice corrupted': 'Corrupted a second time. Crafting no longer works on it.',
  'desecrated|desecration': 'A mod added by an abyssal bone and revealed at the Well of Souls. An item with one cannot be desecrated again.',
  'fractured': 'Locked onto the item for good. Crafting cannot remove or change it.',
  'conquerors of wraeclast|conquerors': 'A mod from this league\u2019s Reforging Bench: a Forgemark, which comes out fractured, or a Bloodmark.',
  'sanctified': 'Each of its mods was multiplied by a random amount, from 78% to 122%. Most crafting no longer works on it.', 'mirrored': 'A copy of another item. Most crafting does not work on it.',
  'crafted': 'Guaranteed by an essence, an alloy or, on a jewel, a Liquid Emotion instead of rolled at random. An item can only have one, or two with the rune Astrid\u2019s Creativity.', 'bonded': 'An extra effect some runes and idols have. Only a character with the Shaman\u2019s Wisdom of the Maji passive gets it.',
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
let xData = null, xAsk = null;
function xLoad() { if (xAsk) return xAsk; if (typeof crData !== 'function') return Promise.resolve(); // craft_app.js, which has it, loads last
  return xAsk = crData('explain').then((d) => { xData = (d && d.x) || null; }).catch(() => { /* the page's own words still work */ }); }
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
  if (ev.pointerType === 'touch' || matchMedia('(hover: none)').matches) return; xLoad();
  if (xLast && Math.abs(ev.clientX - xLast[0]) + Math.abs(ev.clientY - xLast[1]) < 5) return;
  xLast = [ev.clientX, ev.clientY]; xHide(); const e = ev.target;
  if (!e || !e.closest || ev.buttons || !e.closest('.pg, .nj-nav') || e.closest('.tm-map, svg.tm, input, textarea, select, .term-pop')) return;
  xT = setTimeout(() => xShow(e, ev.clientX, ev.clientY), 380);
}, { passive: true });
['pointerdown', 'wheel', 'keydown'].forEach((n) => document.addEventListener(n, xHide, { passive: true, capture: true }));
document.addEventListener('scroll', xHide, { passive: true, capture: true }); document.documentElement.addEventListener('pointerleave', xHide);

// ----- Show me around: goes through the real pages, one thing at a time. By itself the first time on a dashboard with no characters and on the first
// character opened after that, and from Settings any time. Skip ends it for good. docs/page.md, Show me around.
// A step: the page or tab it is on, what it points at (the first of the list that is on screen), its heading and its words.
const TOUR = {
  first: ['home', ['#home-welcome form'], 'Start here', 'Paste a Path of Building code and you see what to do next. Try the sample shows it on an invented character.'],
  start: ['home', ['#home-start'], 'Start here', 'Paste a drop to see whether to craft, sell or vendor it. Beside it: what pays best to farm.'],
  mine: ['home', ['#home-hero .dk-l', '.dk-c:not(.dk-new)'], 'Your character', 'What to do next, best first. A card under it puts another character here.'],
  level: ['home', ['.lv-home'], 'Starting a new character?', 'Pick an Ascendancy and a skill. You get the skills, supports and passives for each act. This league’s top builds are in there too.'],
  over: ['overview', ['#sec-lead', '#sec-coach'], 'Build', 'The step to do next, the same one on every page. Under it, what your divines buy.'],
  ups: ['upgrades', ['.pl3', '.up-next'], 'Upgrades', 'Pick a plan: Damage, Balanced or Survival. The dots on an idea say what it rests on: a filled one speaks for it, a hollow one does not.'],
  tryit: ['try', ['.tr-t'], 'Try', 'Paste an item to see if it beats yours, or switch on several changes to see what they do together. Nothing here is saved.'],
  gear: ['overview', ['.bs .nj-doll'], 'Your gear', 'The numbers are the steps of your plan. Press an item to see what to change in that slot.'],
  tree: ['tree', ['.tm-plan', '.tm-bar'], 'Passive tree', 'Which passives to take, and which to refund for them. Recommended marks them on the map, and How and why gives the reason.'],
  again: ['overview', ['#char-analyse'], 'After you change something', 'Changed gear, gems or passives? Press More, then Update code, and paste your new build. Analyse works out the plan again.'],
  item: ['craft', ['#item-text'], 'Found something good?', 'Copy an item in game and paste it here. It says craft, sell or vendor. If you craft it, you get one step at a time.'],
  goal: ['craft', [() => { const b = document.getElementById('btn-high'); return b && b.parentElement; }], 'More ways to craft', 'High-end shows what top players wear and how to make it. Bases lists what is worth making. Sort goes through a lot of drops at once.'],
  farm: ['strats', ['#view-strats .st-tabs'], 'What to farm', 'Farms are in order of Divine Orbs an hour. Press one for how to set it up. Atlas and League are beside it.'],
  budget: ['settings', ['#set-row-budget'], 'Your budget', 'Say how many divines you can spend. Your plan and every trade search stay within it. Show me around is on this page too.'],
  add: ['home', ['#home-welcome form', '.dk-new'], 'Now add a character', 'A Path of Building code is all it takes.']
};
const TOUR_CHAR = ['over', 'ups', 'tryit', 'gear', 'tree', 'again'];
let tourAt = null;
const tourSeen = () => { const v = settingsNow().tour; return v && typeof v === 'object' ? v : {}; };
const tourEl = (list, n) => { for (const s of list.slice(0, n)) { const e = (typeof s === 'function' ? [s()] : Array.from(document.querySelectorAll(s))).find((x) => x && x.getClientRects().length && x.getBoundingClientRect().height > 12); if (e) return e; } return null; };
// the character it shows: the one used last, else the sample; only one with a full page
const tourChar = () => { const L = (rowsOf('roster') || []).filter((c) => c.has_detail || c.id === 'main'), c = startChar(); return (c && L.find((x) => x.id === c.id)) || L.find((x) => !x.sample) || L[0] || null; };
function tourGo(to) {
  if (['home', 'craft', 'strats', 'settings'].includes(to)) {
    if (VIEW !== to) showView(to);
    if (to === 'craft') { const k = bkInner(), b = k && document.getElementById(k + '-done'); if (b) b.click(); }   // a page inside Crafting was left open
    return;
  }
  if (VIEW !== 'char') { const c = tourChar(); if (!c) return; openChar(c.id === 'main' ? null : c.id); }
  selectTab(to);
}
function tourEnd(all) {
  const A = tourAt; if (!A) return; tourAt = null; clearInterval(A.tick); document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove()); removeEventListener('resize', tourPlace); removeEventListener('scroll', tourPlace, true);
  if (all && A.from === 'home' && VIEW !== 'home' && VIEW === TOUR[A.steps[A.i]][0]) showView('home');   // skipped, on a page it opened itself: back where it began, which on a first start is the page to begin on
  if (window.backHold) window.backHold(false);
  saveSettings({ tour: Object.assign({}, tourSeen(), all ? { home: 1, char: 1 } : A.done) }).catch(() => { /* it may show once more */ }); if (A.back && A.back.focus && A.back.getClientRects().length) A.back.focus({ preventScroll: true });
}
// where the part pointed at can be seen: not behind the bar at the bottom of a phone
function tourLow() { const n = Array.from(document.querySelectorAll('.nj-portal')).find((e) => e.matches('nav') && e.getClientRects().length); return n ? n.getBoundingClientRect().top : innerHeight; }
// puts a pinned box at a place on the screen. The live dashboard's frames move what is pinned (16px, seen there 30 Dec 2026) and Text size stretches it, so where it lands is measured
function tourPin(e, x, y, w, h) {
  const at = (v) => { e.style.left = e.style.top = v + 'px'; const q = e.getBoundingClientRect(); return [q.left, q.top]; }, a = at(0), b = at(100), k = (b[0] - a[0]) / 100 || 1;
  if (w != null) { e.style.width = w / k + 'px'; e.style.height = h / k + 'px'; } e.style.left = (x - a[0]) / k + 'px'; e.style.top = (y - a[1]) / k + 'px';
}
function tourPlace() {
  const A = tourAt; if (!A || !A.el) return; const ring = document.querySelector('.tour-ring'), box = document.querySelector('.tour'); if (!ring || !box) return;
  if (!A.el.isConnected || !A.el.getClientRects().length) { const t = tourEl(TOUR[A.steps[A.i]][1]); if (!t) return; A.el = t; }   // drawn again
  const r = A.el.getBoundingClientRect(), w = innerWidth, h = tourLow(), x = Math.max(4, r.left - 8), y = Math.max(4, r.top - 8), x2 = Math.min(w - 4, r.right + 8), y2 = Math.min(h - 4, r.bottom + 8);
  tourPin(ring, x, y, Math.max(0, x2 - x), Math.max(0, y2 - y));
  const b = box.getBoundingClientRect(), top = y2 + 12 + b.height < innerHeight - 8 ? y2 + 12 : y - b.height - 12 > 8 ? y - b.height - 12 : innerHeight - b.height - 12;
  const over = top < y2 && top + b.height > y, side = over && x2 + 12 + b.width < w - 8;   // no room above or below: beside it
  tourPin(box, side ? x2 + 12 : Math.max(12, Math.min(w - b.width - 12, r.left + r.width / 2 - b.width / 2)), Math.max(8, side ? Math.max(y, 12) : top));
}
function tourSee() { const e = tourAt.el, r = e.getBoundingClientRect(), h = tourLow(); if (r.top < 70 || r.bottom > h - 12) { e.style.scrollMarginTop = '76px'; e.scrollIntoView({ block: r.height < h * .5 ? 'center' : 'start' }); e.style.scrollMarginTop = ''; } tourPlace(); }
// the page is drawn after it is opened, so what a step points at is waited for; one that never comes is left out
function tourShow(by) {
  const A = tourAt, st = TOUR[A.steps[A.i]], t0 = Date.now(), run = ++A.run; A.el = null; clearInterval(A.tick);
  const old = document.querySelector('.tour-ring'); if (old) { old.classList.add('off'); document.querySelectorAll('.tour button').forEach((b) => { b.disabled = !b.classList.contains('tour-skip'); }); }
  tourGo(st[0]);
  const look = () => {
    if (tourAt !== A || run !== A.run) return; const el = tourEl(st[1], Date.now() - t0 < 900 ? 1 : 9);   // the second choice only when the first is not coming
    if (!el && Date.now() - t0 < (A.i && TOUR[A.steps[A.i - 1]][0] === st[0] ? 1200 : 3000)) { setTimeout(look, 60); return; }
    if (!el) { A.steps.splice(A.i, 1); if (by < 0 && A.i) A.i--; if (A.i >= A.steps.length) { tourEnd(false); return; } tourShow(by); return; }
    A.el = el; tourDraw(st); tourSee(); let n = 0; A.tick = setInterval(() => { if (n++ < 5) tourSee(); else tourPlace(); }, 250);   // what draws late moves it
  };
  look();
}
function tourDraw(st) {
  const A = tourAt, last = A.i === A.steps.length - 1; document.querySelectorAll('.tour, .tour-ring').forEach((x) => x.remove());
  const ring = make('div', 'tour-ring'), box = make('div', 'tour'), row = make('div', 'tour-b'), btn = (t, cls, f) => { const b = make('button', cls, t); b.type = 'button'; b.addEventListener('click', f); return b; };
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Show me around'); ring.setAttribute('aria-hidden', 'true');
  row.append(btn('Skip', 'pg-btn tour-skip', () => tourEnd(true)), make('span', 'tour-n', (A.i + 1) + ' of ' + A.steps.length)); if (A.i) row.append(btn('Back', 'pg-btn', () => { A.i--; tourShow(-1); }));
  const go = btn(last ? 'Done' : 'Next', 'pg-btn tour-go', () => { if (last) tourEnd(false); else { A.i++; tourShow(1); } }); row.append(go);
  box.append(make('h3', null, st[2]), make('p', null, st[3]), row); (document.querySelector('.pg') || document.body).append(ring, box); go.focus({ preventScroll: true });
}
function tourStart(k) {
  if (tourAt) return; const R = rowsOf('roster') || [], c = k === 'char' ? R.find((x) => x.id === (activeChar() || 'main')) : tourChar(), some = R.length;
  const ch = TOUR_CHAR.filter((x) => x !== 'again' || !(c && c.sample));   // the sample has no Analyse
  const own = !some && !!tourEl(TOUR.first[1]);   // the app's first page, which has the way to a new character on it
  const steps = k === 'char' ? ch : [own ? 'first' : 'start'].concat(some ? 'mine' : [], own ? [] : 'level', c ? ch : [], 'item', 'goal', 'farm', 'budget', some ? [] : 'add');
  if (window.backHold) window.backHold(true);   // for the back button the whole walk is one step
  tourAt = { steps, i: 0, run: 0, el: null, done: k === 'char' ? { char: 1 } : c ? { home: 1, char: 1 } : { home: 1 }, from: VIEW, back: document.activeElement }; addEventListener('resize', tourPlace); addEventListener('scroll', tourPlace, true); tourShow(1);
}
document.addEventListener('keydown', (e) => { if (tourAt && e.key === 'Escape') { e.stopPropagation(); tourEnd(true); } }, true);
// going somewhere else ends it
document.addEventListener('click', (e) => { if (tourAt && e.isTrusted && !(e.target.closest && e.target.closest('.tour'))) setTimeout(() => { if (tourAt && tourAt.el && !tourEl(TOUR[tourAt.steps[tourAt.i]][1])) { tourAt.back = null; tourEnd(false); } }, 200); });
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#tour-open')) tourStart('home'); });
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
function chkTop(T) {
  const s = make('details', 'nj-panel nj-log'), h = make('summary', 'nj-log-sum'), b = make('div', 'nj-pb'), nl = (T.list || []).length; s.id = 'sec-top'; s.open = !!MORE.ftop; s.addEventListener('toggle', () => { MORE.ftop = s.open; });
  h.append(make('span', 'nj-log-title', 'What top players use'), ' ', make('span', 'nj-log-meta', nl ? nl + ' things you do not have' : 'you use what most of them do')); s.append(h, b);
  const p = make('p', 'pg-sub', 'Not on your build, and how many of ' + fmtInt(T.n) + (T.any ? ' ' + T.asc + ' characters, whatever their main skill, at level ' : ' characters with your ascendancy and skill at level ') + T.min_level + ' or higher use it (' + MONTH(T.at) + ').'); b.append(p);
  const L = T.list || []; if (!L.length) { b.append(make('p', 'pg-note', 'You use everything most of them do.')); }
  const ul = make('ul', 'chk-l'), [some, mb] = upMore('chktop', L, 5, () => dash.draw('chk'));
  some.forEach((t) => {
    const li = make('li', 'chk-r'), n = make('span', 'chk-p', t.pct + '%'), m = make('span', 'chk-m'), d = t.rank && chkRank(t.rank); m.append(make('b', null, t.name), make('small', null, [t.kind, t.note].filter(Boolean).join('. ').replace(/\.\. /g, '. ')));
    li.append(n, m); if (d) li.append(make('span', 'pg-chip pg-c-swap', d.off ? 'In your ideas' : isGot(d) || isDone(d) ? 'Done' : 'In your plan')); ul.append(li);
  });
  b.append(ul); if (mb) b.append(mb);
  if (/^https:\/\/poe\.ninja\//.test(T.url || '')) { const a = make('a', 'pg-btn', 'See them on poe.ninja'); a.href = T.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; b.append(a); }
  b.append(make('p', 'pg-note', 'Popular is not the same as better for you. Read each one before you copy it.')); return s;
}
function chkList(C) {
  const s = make('div'), b = s, by = (k) => C.filter((c) => c.state === k);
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
dash.draw('chk', (el) => {   // part: what top players use, or the areas looked at, inside Everything that was checked
  el.replaceChildren(); const u = planUnit(), D = (u && u.analysis && u.analysis.detail) || null; if (!D || !D.kpis) return;
  if (el.dataset.part === 'top') { if (D.top_players) el.append(chkTop(D.top_players)); }
  else if (Array.isArray(D.checked) && D.checked.length) el.append(chkList(D.checked));
  else el.append(make('p', 'pg-note', 'This analysis is from before the checklist. Analyse again to see what was checked and what was not.'));
});
