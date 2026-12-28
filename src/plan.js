/* ===================== Do next, tab badges, points chart, start-on ===================== */
const DONE_COST = { Done: 1, Skip: 1, Keep: 1 };
const byRank = (a, b) => Number(a.ord || a.rank) - Number(b.ord || b.rank); // ord: its place in the plan picked
/* Upgrade checklist: steps the player ticks as done are saved with this character's settings, just for them. */
function doneKey(d) { return String(d.rank) + ':' + String(d.upgrade || '').slice(0, 60); }
function doneMap() { const v = charSet().done; return v && typeof v === 'object' ? v : {}; }
// Done here and Done on the Upgrades tab are one tick, though they were saved in two places (settings: done and got)
function isDone(d) { return !!doneMap()[doneKey(d)] || isGot(d); }
async function setDone(d, on) {
  const cur = Object.assign({}, doneMap());
  if (on) cur[doneKey(d)] = new Date().toISOString(); else delete cur[doneKey(d)];
  const got = gotList().filter((k) => on || k !== gotKey(d));
  await saveChar({ done: Object.keys(cur).length ? cur : null, got: got.length ? got : null });
  tickDraws();
  // a slip of the thumb is one press to take back, without opening the done list
  if (on) toast('Done: ' + clip(d.upgrade, 60), { label: 'Undo', run: () => setDone(d, false) }); else toast('Back on the list: ' + clip(d.upgrade, 60));
}
function openUpgrades(tree) {
  const r = rowsOf('c_upgrades');
  if (!r) return null;
  const open = r.filter((d) => !d.off && !apart(d) && isTreeUp(d) === !!tree && !DONE_COST[d.cost] && !isDone(d)).sort(byRank), off = (d) => (!d.ord && d.fits === 'boss' && focusKey() === 'map' ? 1 : 0); // boss-only last while mapping, unless a plan was picked
  open.sort((x, y) => off(x) - off(y));
  return open.filter((d) => d.do_now).concat(open.filter((d) => !d.do_now));
}
function clip(text, n) {
  const t = String(text == null ? '' : text).trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n), sp = cut.lastIndexOf(' ');
  return cut.slice(0, sp > n * 0.6 ? sp : n).replace(/[\s,;:.]+$/, '') + '\u2026';
}

// a short list first, the rest one press away
const MORE = {};
function upMore(key, rows, n, redraw) {
  const all = !!MORE[key]; if (rows.length <= n + 1) return [rows, null];   // one row is not worth a button
  const b = make('button', 'pg-btn up-morebtn', all ? 'Show fewer' : 'Show ' + (rows.length - n) + ' more'); b.type = 'button'; b.setAttribute('aria-expanded', String(all));
  b.addEventListener('click', () => { MORE[key] = !all; redraw(); }); return [all ? rows : rows.slice(0, n), b];
}
// what has been ticked off, with a way to undo it
function doneList(box, tk) {
  const all = rowsOf('c_upgrades') || [], ticked = all.filter((d) => isDone(d) && isTreeUp(d) === tk).sort(byRank);
  if (ticked.length) {
    const f = document.createElement('details'); f.className = 'nj-donelist';
    const sm = document.createElement('summary'); sm.textContent = ticked.length + ' done';
    f.append(sm);
    ticked.forEach((d) => {
      const row = make('div', 'nj-donerow'); const u = make('button', 'pg-btn', 'Undo'); u.type = 'button';
      u.addEventListener('click', () => { u.disabled = true; setDone(d, false); });
      row.append(make('span', null, '\u2713 ' + d.upgrade), u); f.append(row);
    });
    box.append(f);
  }
}
// an older analysis has no plans to take boss steps out of: say so when only those are left
function focusNote(rows) {
  return focusKey() === 'map' && rows.length && !rows[0].ord && rows.every((d) => d.fits === 'boss') ? 'Nothing left here helps mapping. These are for bosses.' : '';
}
// one count across gear, gems and passives: a step's number is its place among everything still to do
function openAll() { return openUpgrades(false).concat(openUpgrades(true)).filter((d) => !isGot(d)).sort((a, b) => (b.do_now ? 1 : 0) - (a.do_now ? 1 : 0) || byRank(a, b)); }
function stepNo(d) { return openAll().findIndex((x) => Number(x.rank) === Number(d.rank)) + 1 || ''; }
// the step that helps a failing check most: a resistance by name, the biggest hit by what each upgrade was measured to do to it
function weakFix(c) {
  const open = openAll(), t = String(c.check || ''), m = /(fire|cold|lightning|chaos) resist/i.exec(t); let d = null, by = '';
  if (m) d = open.find((x) => new RegExp(m[1] + '( and \\w+)? resist', 'i').test(x.upgrade));
  else if (/physical.*(hit|survived)/i.test(t)) {
    const D = (whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {}).detail || {}, U = (D.live && D.live.ups) || {}, r = (x) => ((U[x.rank] || {}).r || [])[2] || 0;
    d = open.filter((x) => r(x) >= 100).sort((a, b) => r(b) - r(a))[0]; if (d) by = signPct(r(d) / 100);
  }
  if (!d) return null;
  const no = stepNo(d);
  return { d, no, btn: () => { const b = make('button', 'sv-fixb'); b.type = 'button'; b.append(make('b', null, 'Step ' + no), ' ' + (by ? 'helps most (' + by + '): ' : 'helps: ') + d.upgrade); b.addEventListener('click', () => goStep(d)); return b; } };
}
// opens Upgrades at one step and marks it for a moment
function goStep(d) {
  const tree = isTreeUp(d); MORE['svu' + tree] = true; MORE['svs' + tree] = true;
  selectTab('upgrades'); try { dash.draw('sv_ups'); } catch (e) { /* not on this page */ }
  setTimeout(() => {
    const el = Array.from(document.querySelectorAll('.nj-tab[data-tab="upgrades"] [data-rank="' + d.rank + '"]')).find((x) => x.getClientRects().length); if (!el) return;
    el.scrollIntoView({ block: 'center' }); el.classList.add('up-flash'); setTimeout(() => el.classList.remove('up-flash'), 2200);
  }, 120);
}
// what the plan leaves out because of what the character is played for, folded away under the list
function laterList(box, tree) {
  const L = (rowsOf('c_upgrades') || []).filter((d) => d.later && isTreeUp(d) === !!tree && !isDone(d) && !isGot(d)).sort((a, b) => a.rank - b.rank); if (!L.length) return;
  const f = make('details', 'nj-donelist up-later'); f.append(make('summary', null, L.length + (focusKey() === 'map' ? ' more for bosses' : ' more for mapping')));
  L.forEach((d) => { const r = make('div', 'up-lrow'), g = make('span', 'gts'); if (d.gain_map) g.append(gainTag(d.gain_map, 'DPS')); if (d.gain_ehp) g.append(gainTag(d.gain_ehp, 'EHP')); r.append(make('span', null, d.upgrade), g); f.append(r); });
  box.append(f);
}
dash.draw('do_next', (box) => {
  box.replaceChildren();
  if (dash.data('c_upgrades').status === 'error') { box.append(make('span', 'pg-err', 'The upgrade list did not load.')); return; }
  const tk = box.dataset.kind === 'tree';
  const rows = openUpgrades(tk);
  if (!rows) { box.append(make('span', 'pg-note', 'Loading\u2026')); return; }
  if (tk && typeof passBox === 'function') {
    passBox(box, { key: 'next', show: 3, redraw: () => dash.draw('do_next'), card: (d, n) => upCard(d, n, { actions: (a) => { svShow(a, d); const b = make('button', 'nj-donebtn'); b.type = 'button'; b.title = 'Tick this off your list'; b.append(sy('ring0'), 'Done'); b.addEventListener('click', () => { b.disabled = true; setDone(d, true); }); a.append(b); } }) });
    laterList(box, tk); doneList(box, tk); return;
  }
  if (typeof upRanked === 'function' && upRanked(box, tk, { key: 'nexts' + tk, show: 5, redraw: () => dash.draw('do_next'), brief: true })) { doneList(box, tk); return; } // sorted by what each one gains (more.js)
  if (!rows.length) { box.append(make('p', 'pg-note', tk ? 'No passive tree changes left to make.' : 'Everything on your gear and gem list is done or skipped.')); if (typeof unsureBox === 'function') unsureBox(box, tk, { key: 'next', redraw: () => dash.draw('do_next') }); return; }
  const [few, mb] = upMore('next' + tk, rows, 5, () => dash.draw('do_next')), fn = focusNote(rows); if (fn) box.append(make('p', 'pg-note up-fnote', fn));
  few.forEach((d, i) => {
    box.append(upCard(d, stepNo(d) || i + 1, { actions: (a) => {
      const done = make('button', 'nj-donebtn'); done.type = 'button'; done.title = 'Tick this off your list'; done.append(sy('ring0'), 'Done');
      done.addEventListener('click', () => { done.disabled = true; setDone(d, true); });
      a.append(done);
    } }));
  });
  if (mb) box.append(mb);
  if (typeof unsureBox === 'function') unsureBox(box, tk, { key: 'next', redraw: () => dash.draw('do_next') });
  laterList(box, tk); doneList(box, tk);
});
document.querySelectorAll('#go-upgrades').forEach((b) => b.addEventListener('click', () => selectTab('upgrades')));

dash.draw('badge_upgrades', (el) => {
  const r = rowsOf('c_upgrades');
  const n = r ? r.filter((d) => d.do_now && !DONE_COST[d.cost] && !isTreeUp(d)).length : 0;
  el.textContent = String(n); el.hidden = n === 0;
  el.title = n + (n === 1 ? ' upgrade to do now' : ' upgrades to do now');
});
dash.draw('badge_health', (el) => {
  const r = rowsOf('c_checks');
  const n = r ? r.filter((d) => d.status === 'warn').length : 0;
  el.textContent = String(n); el.hidden = n === 0;
  el.title = n + (n === 1 ? ' check to look at' : ' checks to look at');
});

// ---------- passive points
function pointParts() {
  const r = rowsOf('c_tree');
  if (!r) return null;
  const core = r.find((x) => x.kind === 'core'), pool = r.find((x) => x.kind === 'pool'), sets = r.filter((x) => x.kind === 'set');
  if (!core) return null;
  const cm = pool ? /up to (\d+)/.exec(String(pool.note || '')) : null;
  return { core, pool, sets, cap: cm ? Number(cm[1]) : 30, big: sets.length ? Math.max.apply(null, sets.map((x) => Number(x.points))) : 0 };
}
dash.draw('points_sent', (el) => {
  const P = pointParts();
  if (!P) { el.textContent = dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : ''; return; }
  if (!P.sets.length) {
    const pn = P.pool ? Number(P.pool.points) : Number(P.core.points), left = pn - Number(P.core.points);
    // pn is the most this level allows with every campaign book: a ceiling, not proof that points are missing
    el.textContent = 'You use ' + P.core.points + ' points' + (left > 0 ? ' (up to ' + pn + ' at this level with every campaign book).' : '.') + ' No points sit in a weapon set.';
    return;
  }
  const free = P.sets.map((s, i) => ({ n: i + 1, free: P.big - Number(s.points) })).filter((x) => x.free > 0);
  el.textContent = 'You use ' + (Number(P.core.points) + P.big) + ' points: ' + P.core.points + ' in the core plus ' + P.big + ' from your largest weapon set. '
    + (free.length
      ? free.map((x) => 'Weapon set ' + x.n + ' can take ' + x.free + ' more point' + (x.free === 1 ? '' : 's') + ' without costing a pool point').join(', and ') + '.'
      : 'Your weapon sets are all the same size, so any new point in one costs a pool point.');
});
dash.draw('tree_points', (box) => {
  box.replaceChildren();
  const P = pointParts();
  if (!P) { box.append(make('span', 'pg-err', dash.data('c_tree').status === 'error' ? 'The passive point numbers did not load.' : 'Loading\u2026')); return; }
  const A = make('div', 'pg-bars'), B = make('div', 'pg-bars');
  const poolN = P.pool ? Number(P.pool.points) : Number(P.core.points);
  box.append(make('div', 'nj-sh', 'Core, shared by every weapon set'), A);
  if (P.sets.length) box.append(make('div', 'nj-sh', 'Weapon sets, up to ' + P.cap + ' points each'), B);
  const of = (txt) => make('small', null, txt);
  barRows(A, [{
    label: 'Core', value: Number(P.core.points), where: 'label=' + encodeURIComponent(P.core.label), color: TM_COL.core, extra: of('of ' + poolN + ' pool'),
    tip: P.core.label + ': ' + P.core.points + ' points. With your largest weapon set (' + P.big + ') that is ' + (Number(P.core.points) + P.big) + ' of a pool of at least ' + poolN + '.'
  }], { max: poolN, source: 'c_tree', field: 'points' });
  barRows(B, P.sets.map((s, i) => {
    const free = P.big - Number(s.points);
    return {
      label: 'Set ' + (i + 1), value: Number(s.points), where: 'label=' + encodeURIComponent(s.label), color: TM_COL['set' + (i + 1)], extra: of('of ' + P.cap),
      tip: s.label + ': ' + s.points + ' points' + (s.mastery ? ', ' + s.mastery + ' mastery' : '') + '. ' + (free > 0 ? free + ' more would cost no pool point.' : 'It is as big as your largest set.')
    };
  }), { max: P.cap, source: 'c_tree', field: 'points' });
});

// ---------- Settings: where the page opens (called from the one dash.onData in the settings block)
document.querySelectorAll('#set-start').forEach((el) => el.addEventListener('change', () => saveSettings({ start: el.value === 'home' || START_KEYS.indexOf(el.value) < 0 ? null : el.value })));
applyStart();

/* ===================== Upgrade plan (roadmap) and change log ===================== */
const SLOT_WORDS = ['amulet', 'gloves', 'ring', 'boots', 'helmet', 'helm', 'belt', 'body', 'weapon', 'shield', 'quiver', 'focus', 'jewel', 'flask', 'charm'];
function slotWord(t) {
  const x = String(t || '').toLowerCase();
  return SLOT_WORDS.find((w) => x.indexOf(w) >= 0) || '';
}
// passive tree changes are shown apart from gear and gems
function isTreeUp(d) { return /^passives?$/i.test(String((d && d.slot) || '').trim()) || (d && (d.cost === 'Points' || d.cost === 'Respec')); }
function isTreeStep(r) { return /^(points|respec)$/i.test(String((r && r.cost) || '')) || /passive/i.test(String((r && r.label) || '')); }
dash.calc('c_ladder_gear', {
  inputs: ['c_ladder'],
  title: 'Gear and gem ladder',
  description: 'The DPS ladder without its passive tree steps. Each gear or gem step keeps the gain it was measured with on top of the steps before it.',
  fn: (ladder) => {
    const L = (ladder || []).slice().sort((a, b) => a.step - b.step);
    const out = [];
    const sc = (r, pr, last, k) => (r[k] == null || !pr || !pr[k] || !last || last[k] == null ? r[k] : Math.round(last[k] * r[k] / pr[k]));
    L.forEach((r, i) => {
      if (i > 0 && isTreeStep(r)) return;
      const last = out[out.length - 1];
      out.push(i === 0 ? Object.assign({}, r) : Object.assign({}, r, { dps_map: sc(r, L[i - 1], last, 'dps_map'), dps_boss: sc(r, L[i - 1], last, 'dps_boss'), ehp: sc(r, L[i - 1], last, 'ehp') }));
    });
    return out;
  }
});
dash.calc('roadmap', {
  inputs: ['c_ladder_gear', 'c_tiers', 'c_upgrades', 'prices', 'budget', 'uniq_prices', 'lineage_prices', 'settings'],
  title: 'Upgrade plan within your budget',
  description: 'The measured, stacked upgrade steps in order. A unique or Lineage gem takes its poe.ninja price; other gear steps take the price you typed on the gear search for that slot whose measured gain is closest to the step; each step goes in if it fits what is left of the divine budget.',
  fn: (ladder, tiers, ups, prices, budget) => {
    const bud = (budget && budget[0] && Number(budget[0].div) > 0) ? Number(budget[0].div) : DEFAULT_BUDGET;
    const pm = {};
    if (prices && prices[0]) Object.keys(prices[0]).forEach((k) => { if (k !== 'id' && Number(prices[0][k]) > 0) pm[k] = Number(prices[0][k]); });
    const L = (ladder || []).slice().sort((a, b) => a.step - b.step);
    if (!L.length) return [];
    const base = L[0];
    let spent = 0, broken = false;
    const out = [];
    L.slice(1).forEach((r, i) => {
      const prev = L[i];
      const step_pct = prev.dps_map ? Math.round((r.dps_map / prev.dps_map - 1) * 1000) / 10 : null;
      const rp = isTreeStep(r) ? null : realPrice(r.label, r.cost === 'Gems');
      const free = rp == null && (!!FREE_COST[r.cost] || /passive|point/i.test(r.label));
      // a step from a plan knows which upgrade it is; an older analysis only has the slot's word to go by, and that cannot tell Ring 1 from Ring 2
      const mine = r.rank != null ? Number(r.rank) : null, up = mine != null ? (ups || []).find((x) => Number(x.rank) === mine) : null, done = !!up && (up.cost === 'Done' || isDone(up));
      let price = null, key = '', search = '', cap = false;
      if (!free) {
        const w = slotWord(r.label);
        const cands = (tiers || []).filter((t) => (mine != null ? Number(t.rank) === mine : w && slotWord(t.slot) === w));
        cands.sort((a, b) => Math.abs((a.gain_map ?? 0) - step_pct) - Math.abs((b.gain_map ?? 0) - step_pct) || ((pm[a.key] || 1e9) - (pm[b.key] || 1e9)));
        const t = cands[0];
        if (t) { key = t.key; search = t.slot + ', ' + String(t.tier).toLowerCase(); price = pm[t.key] || null; }
        if (rp != null && !price) { price = rp; key = ''; search = 'poe.ninja'; }
        if (mine != null && !t && price == null) { price = divOf(r.cost); cap = price != null; } // no search to type a price into: the most the plan sets aside for it
      }
      let status;
      if (done) status = 'Done';
      else if (free) status = 'In plan';
      else if (noTrade()) status = 'In plan';
      else if (price == null) status = 'Needs a price';
      else if (spent + price <= bud + 1e-9) { status = 'In plan'; spent += price; }
      else status = 'Over budget';
      const counts = status === 'In plan' && !broken;
      if (status !== 'In plan' && !done) broken = true;
      out.push({
        step: out.length + 1, ladder_step: r.step, rank: mine, cap: cap, label: String(r.label).replace(/^\+\s*/, ''), kind: free ? 'No divines' : 'Gear', price: price, search: search, tier_key: key,
        running_div: Math.round(spent * 10) / 10, status: status, reached: counts,
        dps: r.dps_map, ehp: r.ehp != null ? r.ehp : null, step_pct: step_pct,
        total_pct: base.dps_map ? Math.round((r.dps_map / base.dps_map - 1) * 1000) / 10 : null, note: r.note || ''
      });
    });
    return out;
  }
});
dash.calc('roadmap_sum', {
  inputs: ['roadmap', 'c_ladder_gear', 'c_tiers', 'c_upgrades', 'c_live', 'prices', 'budget', 'uniq_prices', 'lineage_prices', 'settings'],
  title: 'Upgrade plan summary',
  description: 'Budget, divines the plan spends, DPS before and with every step in that fits (an estimate when a step before it is left out), and the best value single buy (gain per divine among priced gear searches that fit the budget).',
  fn: (all, ladder, tiers, ups, live, prices, budget) => {
    const bud = (budget && budget[0] && Number(budget[0].div) > 0) ? Number(budget[0].div) : DEFAULT_BUDGET;
    const pm = {};
    if (prices && prices[0]) Object.keys(prices[0]).forEach((k) => { if (k !== 'id' && Number(prices[0][k]) > 0) pm[k] = Number(prices[0][k]); });
    const L = (ladder || []).slice().sort((a, b) => a.step - b.step);
    if (!L.length) return [];
    const plan = (all || []).filter((p) => p.status !== 'Done'), ticked = (all || []).length > plan.length; // what is ticked off is behind you: not a step, not spent
    const have = new Set((ups || []).filter((d) => isDone(d)).map((d) => Number(d.rank))), later = new Set((ups || []).filter((d) => d.later).map((d) => Number(d.rank)));
    const start = ticked ? (live && live[0] && live[0].dps) || L[0].dps_map : L[0].dps_map;
    const reached = plan.filter((p) => p.reached);
    const last = reached.length ? reached[reached.length - 1] : null;
    const inPlan = plan.filter((p) => p.status === 'In plan');
    // a step you can afford counts even when one before it has no price yet. The steps were measured stacked, so with one left out the total is an estimate
    const gap = ticked || inPlan.length > reached.length, part = inPlan.reduce((a, p) => a * (1 + (p.step_pct || 0) / 100), 1);
    const ehpOf = new Map((ups || []).map((d) => [Number(d.rank), typeof d.gain_ehp === 'number' ? d.gain_ehp : 0]));
    let best = null;
    (tiers || []).forEach((t) => {
      if (have.has(Number(t.rank)) || later.has(Number(t.rank))) return;
      const p = tierPrice(t, pm), g = t.gain_map, e = Math.min(0, ehpOf.get(Number(t.rank)) || 0);
      if (!(p > 0) || g == null || p > bud || g + e <= 0) return; // EHP given up counts in full, as in budgetPlan()
      const v = perDiv(g + e, p, bud);
      if (!best || v > best.v) best = { v, t, p, e };
    });
    const freeSteps = (plan || []).filter((p) => p.kind === 'No divines').sort((a, b) => (b.step_pct || 0) - (a.step_pct || 0));
    return [{
      budget: bud, spent: inPlan.reduce((a, p) => a + (p.kind === 'Gear' ? p.price || 0 : 0), 0),
      steps_total: (plan || []).length, steps_in: inPlan.length, steps_reached: reached.length,
      unpriced: (plan || []).filter((p) => p.status === 'Needs a price').length,
      over: (plan || []).filter((p) => p.status === 'Over budget').length,
      dps_start: start, gap: gap, dps_end: gap ? Math.round(start * part) : last ? last.dps : start, gain_pct: gap ? Math.round((part - 1) * 1000) / 10 : last ? last.total_pct : 0,
      best_label: best ? best.t.slot + ', ' + String(best.t.tier).toLowerCase() : '', best_need: best ? best.t.need : '',
      best_price: best ? best.p : null, best_gain: best ? best.t.gain_map : null, best_per_div: best && best.p >= 0.1 ? Math.round(best.t.gain_map / best.p * 100) / 100 : null,
      best_ehp: best ? best.e : null,
      best_url: best ? best.t.url : '',
      free_label: freeSteps.length ? freeSteps[0].label : '', free_gain: freeSteps.length ? freeSteps[0].step_pct : null
    }];
  }
});
function rmMark(el, src, field, where) { el.dataset.source = src; el.dataset.field = field; el.dataset.where = where; return el; }
function rmNum(text, src, field, where, cls) { return rmMark(make('b', cls || null, text), src, field, where); }
dash.draw('rm_sent', (el) => {
  const r = rowsOf('roadmap_sum');
  if (!r) { el.textContent = dash.data('roadmap_sum').status === 'loading' ? '\u2014' : 'The plan did not load.'; return; }
  el.replaceChildren();
  if (!r[0]) { el.textContent = 'This character has no measured upgrade steps yet. Press Analyse to measure them.'; return; }
  const s = r[0], w = 'step=';
  const b = (t, f) => { const x = make('b', null, t); x.dataset.source = 'roadmap_sum'; x.dataset.field = f; x.dataset.row = '0'; return x; };
  if (!s.steps_total) { el.textContent = ''; return; } // all ticked off: the list says so
  if (noTrade()) { el.textContent = 'In order: what is free first, then what to look out for or craft. Each step is measured on top of the ones before it.'; return; }
  if (!savedBudget()) { el.textContent = 'Say what you can spend, then open a step\u2019s trade search and type its cheapest listing into Best buys.'; return; }
  // nothing priced yet: say what to do instead of a plan that reads 0 div and 0.0%
  if (s.unpriced && !s.steps_reached && !s.spent) {
    el.append(s.unpriced === 1 ? 'The gear step below needs a price before it can be planned. ' : 'The ' + s.unpriced + ' gear steps below need a price before they can be planned. ',
      'Open a step\u2019s trade search and type the cheapest listing you would buy into Best buys; the plan then shows what your ', b(fmtDiv(s.budget), 'budget'), ' div gets you.');
    return;
  }
  el.append(b(String(s.steps_in), 'steps_in'), ' of ', b(String(s.steps_total), 'steps_total'), ' steps fit in ', b(fmtDiv(s.budget), 'budget'), ' div. Spending ', b(fmtDiv(s.spent), 'spent'),
    ' div takes boss DPS from ', b(fmtInt(s.dps_start), 'dps_start'), ' to ' + (s.gap ? 'about ' : ''), b(fmtInt(s.dps_end), 'dps_end'), ' (', b(signPct(s.gain_pct), 'gain_pct'), ').');
  if (s.unpriced) el.append(' ', b(String(s.unpriced), 'unpriced'), s.unpriced === 1 ? ' gear step needs a price before it can count.' : ' gear steps need a price before they can count.');
});
dash.draw('rm_best', (el) => {
  const r = rowsOf('roadmap_sum');
  el.replaceChildren();
  el.classList.toggle('nj-off', !r || !r[0] || noTrade()); // a class, not the hidden attribute: the page never draws inside a hidden element
  if (!r || !r[0] || noTrade()) return;
  const s = r[0];
  const mk = (t, f, cls) => { const x = make('b', cls || null, t); x.dataset.source = 'roadmap_sum'; x.dataset.field = f; x.dataset.row = '0'; return x; };
  const c2 = make('div', 'nj-rm-card nj-rm-card-best');
  c2.append(s.best_label ? wornPic(s.best_label, 'px-l') : pic('Divine Orb', 'px-l', 'coin'), make('div', 'nj-rm-k', 'Best single buy'));
  if (s.best_label) {
    c2.append(mk(s.best_label, 'best_label', 'nj-rm-t'));
    c2.append(make('div', 'nj-rm-need', s.best_need));
    const g = make('div', 'nj-rm-g');
    g.append(mk(signPct(s.best_gain), 'best_gain', 'pg-good'), ' DPS for ', mk(divTxt(s.best_price), 'best_price'));
    if (s.best_per_div != null) g.append(', ', mk(fmtDec(s.best_per_div) + '%', 'best_per_div'), ' per divine');
    if (s.best_ehp < -0.05) g.append(', and ', mk(signPct(s.best_ehp), 'best_ehp'), ' EHP');
    c2.append(g);
    if (safeTradeUrl(s.best_url)) { const a = make('a', 'nj-rm-a', 'Open the search'); a.href = capUrl(s.best_url); a.target = '_blank'; a.rel = 'noopener'; c2.append(a); }
  } else {
    c2.append(make('div', 'nj-rm-need', 'Open a gear search below and type its top price. The best value for your budget shows here.'));
  }
  el.append(c2);
});
dash.draw('rm_list', (ol) => {
  const r = rowsOf('roadmap');
  ol.replaceChildren();
  if (!r) { if (dash.data('roadmap').status === 'error') ol.append(make('li', 'pg-err', 'The plan did not load.')); return; }
  const ups = rowsOf('c_upgrades') || [];
  let warned = false;
  const left = r.filter((p) => p.status !== 'Done');
  if (r.length && !left.length) ol.append(make('li', 'pg-note', 'Every step of this plan is done. Press Analyse for new ones.'));
  left.forEach((p, i) => {
    const w = 'step=' + p.step;
    const li = make('li', 'nj-rm-step' + (p.reached ? ' nj-rm-yes' : ' nj-rm-out'));
    if (p.rank != null) li.dataset.rank = p.rank;
    const head = make('div', 'nj-rm-head');
    head.append(make('span', 'nj-rm-n', String((p.rank != null && stepNo(p)) || i + 1)), rowPic({ label: p.label, slot: p.kind === 'Gear' ? p.label.split(':')[0] : '' }), make('b', 'nj-rm-label', p.label));
    // the gain and the cost on the right, as on every other upgrade; the running totals are in the fold
    const g = make('div', 'gts'), cost = make('span', 'gt gt-cost');
    if (Math.abs(p.step_pct || 0) >= 0.05) { const t = gainTag(p.step_pct, 'DPS'); rmMark(t.querySelector('b'), 'roadmap', 'step_pct', w); g.append(t); }
    { const u = p.rank != null && ups.find((d) => Number(d.rank) === Number(p.rank)), e = u && u.gain_ehp; if (typeof e === 'number' && Math.abs(e) >= 0.05) g.append(gainTag(e, 'EHP')); else if (!g.children.length) g.append(make('span', 'gt gt-zero', 'No DPS change')); }
    if (p.kind !== 'Gear') cost.append(sy('ok'), 'Free');
    else if (noTrade()) cost.append(sy('search'), 'Find or craft');
    else if (p.price != null) { cost.append(pic('Divine Orb', 'px-xs') || sy('coin'), p.cap ? 'check price, max ' : '', rmNum(divTxt(p.price), 'roadmap', 'price', w)); if (p.status === 'Over budget') { cost.classList.add('gt-over'); cost.title = 'Over budget'; } }
    else { cost.classList.add('gt-zero'); cost.append('Check price'); cost.title = 'Nobody has checked this one. Type its cheapest listing in Best buys below'; }
    g.append(cost); head.append(g); li.append(head);
    const nums = make('p', 'nj-rm-nums'); nums.append(rmNum(fmtInt(p.dps), 'roadmap', 'dps', w), ' DPS after this step, ', rmNum(signPct(p.total_pct), 'roadmap', 'total_pct', w), ' in all');
    if (p.ehp != null) nums.append(' \u00b7 ', rmNum(fmtInt(p.ehp), 'roadmap', 'ehp', w), ' EHP');
    if (!noTrade()) nums.append(' \u00b7 ', rmNum(fmtDiv(p.running_div), 'roadmap', 'running_div', w), ' div spent so far');
    if (p.status === 'Over budget' && !warned) { warned = true; li.append(make('p', 'nj-rm-warn', 'This step does not fit what is left of the budget. The steps after it were measured with it in, so their DPS is a little high without it.')); }
    const u = p.rank != null ? ups.find((x) => Number(x.rank) === p.rank) : ups.find((x) => !DONE_COST[x.cost] && ((p.kind === 'Gear' && slotWord(x.slot) && slotWord(x.slot) === slotWord(p.label)) || (p.kind !== 'Gear' && p.label.toLowerCase().indexOf(String(x.upgrade).split(':')[0].toLowerCase()) >= 0)));
    { const nd = u && typeof needOf === 'function' ? needOf(u) : []; if (nd.length) li.append(make('p', 'nj-rm-warn', 'First: ' + nd.map((x) => x.upgrade).join(' and ') + '. Without it this step leaves you short.')); }
    const det = make('details', 'nj-rm-det');
    det.append(make('summary', null, 'Why and how'), nums); if (p.search) det.append(make('p', null, 'Search: ' + p.search));
    if (p.note) det.append(make('p', null, p.note));
    if (u && u.detail) det.append(make('p', null, u.detail));
    if (u && window.guideRow) window.guideRow(u, g, det);
    if (u) upgReasons(det, u);
    if (u) {
      const lk = [1, 2, 3].filter((n) => safeTradeUrl(u['link' + n + '_url']));
      if (lk.length) { const box = make('div', 'pg-links'); lk.forEach((n) => { const a = make('a', null, u['link' + n + '_label'] || 'Trade search'); a.href = capUrl(u['link' + n + '_url']); a.target = '_blank'; a.rel = 'noopener'; box.append(a); }); det.append(box); }
    }
    li.append(det);
    ol.append(li);
  });
});
dash.draw('rm_extra', (box) => {
  const r = rowsOf('roadmap'), ups = rowsOf('c_upgrades');
  box.replaceChildren();
  if (!r || !ups) return;
  if (typeof unsureBox === 'function') unsureBox(box, false, { key: 'rm', redraw: () => dash.draw('rm_extra') });
  laterList(box, false);
  const taken = new Set(r.map((p) => slotWord(p.label)).filter(Boolean)), planned = new Set(r.map((p) => p.rank));
  const rest = ups.filter((u) => !u.off && !apart(u) && !DONE_COST[u.cost] && u.cost === 'Gear' && slotWord(u.slot) && !taken.has(slotWord(u.slot)) && !planned.has(Number(u.rank)) && !isDone(u));
  if (!rest.length) { doneList(box, false); return; }
  box.append(make('div', 'nj-rm-k', noTrade() ? 'More to look out for, not in the measured plan' : 'Bigger buys not in the measured plan yet'));
  const ul = make('ul', 'nj-rm-ul');
  rest.forEach((u) => {
    const li = make('li');
    li.append(make('b', null, u.upgrade), ' ', chip(evidenceOf(u) || 'Untested', 'pg-c-unpriced'));
    const lk = [1, 2, 3].filter((n) => safeTradeUrl(u['link' + n + '_url']));
    if (lk.length) { const a = make('a', 'nj-rm-a', 'Search'); a.href = capUrl(u['link' + lk[0] + '_url']); a.target = '_blank'; a.rel = 'noopener'; li.append(' ', a); }
    ul.append(li);
  });
  box.append(ul, make('p', 'pg-note', 'Press Analyse to measure these on top of the plan.'));
  doneList(box, false);
});
dash.draw('upg_count', (el) => { const r = rowsOf('c_upgrades'); el.textContent = r ? String(r.filter((d) => !isTreeUp(d)).length) : '\u2014'; });

// ----- change log
let LOG = { f: 'top', all: false, msg: '' }; // 'top' = highlights: only entries with a short line, a few words each
function logRows() {
  const r = rowsOf('changelog');
  if (!r) return null;
  return r.filter((x) => x && x.at && x.area !== 'Build').slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function logDay(iso) {
  const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00Z' : iso);
  return isNaN(d) ? String(iso) : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function logTime(iso) {
  if (String(iso).length <= 10) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
dash.draw('log_meta', (el) => {
  const r = logRows();
  if (!r) { el.textContent = dash.data('changelog').status === 'error' ? 'did not load' : '\u2014'; return; }
  el.textContent = r.length ? r.length + (r.length === 1 ? ' entry, latest ' : ' entries, latest ') + logDay(r[0].at) : 'no entries yet';
});
dash.draw('log_list', (box) => {
  const all = logRows();
  box.replaceChildren();
  if (!all) { if (dash.data('changelog').status === 'error') box.append(make('p', 'pg-err', 'The change log did not load.')); return; }
  // Simple always shows the highlights (its filter row is hidden)
  const f = document.querySelector('.pg.sv-on') ? 'top' : LOG.f;
  document.querySelectorAll('.nj-logf').forEach((b) => { const on = b.dataset.logf === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  const more = (n) => document.querySelectorAll('#log-more').forEach((b) => { b.hidden = !n; b.querySelectorAll('[data-logm]').forEach((s) => { s.hidden = (s.dataset.logm === 'less') !== !!LOG.all; }); });
  if (f === 'top') {
    const days = []; let cur = null;
    all.filter((x) => x.area !== 'Note').forEach((x) => { const dk = logDay(x.at); if (!cur || cur.k !== dk) { cur = { k: dk, hi: [], rest: 0 }; days.push(cur); } if (x.short) cur.hi.push(x.short); else cur.rest++; });
    if (!days.length) box.append(make('p', 'pg-note', 'Nothing logged here yet.'));
    (LOG.all ? days : days.slice(0, 3)).forEach((d) => {
      box.append(make('div', 'nj-log-day', d.k));
      const ul = make('ul', 'nj-log-hi');
      d.rest += Math.max(0, d.hi.length - 6); // a busy day still reads at a glance
      d.hi.slice(0, 6).forEach((s) => ul.append(make('li', null, s)));
      if (d.rest) ul.append(make('li', 'nj-log-rest', (d.hi.length ? 'and ' : '') + d.rest + (d.hi.length ? ' smaller change' : ' small change') + (d.rest === 1 ? '' : 's')));
      box.append(ul);
    });
    more(days.length > 3);
    return;
  }
  const r = all.filter((x) => f === 'all' || x.area === f);
  if (!r.length) { box.append(make('p', 'pg-note', 'Nothing logged here yet.')); }
  const shown = LOG.all ? r : r.slice(0, 6);
  let day = null, ul = null;
  shown.forEach((x) => {
    const dk = logDay(x.at);
    if (dk !== day) { day = dk; box.append(make('div', 'nj-log-day', dk)); ul = make('ul', 'nj-log-ul'); box.append(ul); }
    const li = make('li', 'nj-log-item');
    const head = make('details', 'nj-log-det');
    const sm = make('summary');
    const t = logTime(x.at);
    if (t) sm.append(make('span', 'nj-log-time', t));
    sm.append(chip(x.area || 'Note', 'nj-log-a-' + String(x.area || 'note').toLowerCase().split(' ')[0]));
    if (x.character) sm.append(make('span', 'nj-log-char', x.character));
    sm.append(make('span', 'nj-log-t', x.title || ''));
    if (x.dps_map != null && x.dps_map !== '') { const n = make('b', 'nj-log-dps', fmtInt(Number(x.dps_map)) + ' DPS'); n.dataset.source = 'changelog'; n.dataset.field = 'dps_map'; n.dataset.where = 'id=' + encodeURIComponent(x.id); sm.append(n); }
    head.append(sm);
    if (x.detail) head.append(make('p', null, x.detail)); else head.classList.add('nj-log-nodet');
    li.append(head); ul.append(li);
  });
  more(r.length > 6);
});
dash.draw('log_msg', (el) => { el.textContent = LOG.msg; });
document.querySelectorAll('.nj-logf').forEach((b) => b.addEventListener('click', () => { LOG.f = b.dataset.logf; LOG.all = false; dash.draw('log_list'); }));
document.querySelectorAll('#log-more').forEach((b) => b.addEventListener('click', () => { LOG.all = !LOG.all; dash.draw('log_list'); }));
document.querySelectorAll('#log-add').forEach((f) => f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#log-text');
  const txt = inp ? inp.value.trim() : '';
  if (!txt) { LOG.msg = 'Type a note first.'; dash.draw('log_msg'); return; }
  try {
    const db = await claude.use('db');
    await db.collection('data/team/changelog').add({ at: new Date().toISOString(), area: 'Note', title: txt.slice(0, 300), detail: '', character: '' });
    if (inp) inp.value = '';
    LOG.msg = 'Added.';
  } catch (e) { LOG.msg = 'Not saved: only an editor of this dashboard can add notes.'; }
  dash.draw('log_msg');
}));


/* ===================== At a glance (Overview): headline, what needs attention, key findings ===================== */
dash.calc('c_findings', {
  inputs: ['uploads', 'maindoc'],
  title: 'Key findings',
  description: 'The headline and findings from the analysis of the character on screen.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const out = [];
    if (a.headline) out.push({ n: 0, kind: 'headline', text: String(a.headline) });
    (Array.isArray(a.findings) ? a.findings : []).forEach((f, i) => out.push({ n: i + 1, kind: 'finding', text: String(f) }));
    return out;
  }
});
dash.calc('c_bosses', {
  inputs: ['uploads', 'maindoc'],
  title: 'Pinnacle boss check',
  description: 'poe2brain\u2019s boss check for the character on screen: the hit to survive and the biggest one survived.',
  fn: (uploads, maindoc) => {
    const { a } = whatifOf(uploads, maindoc);
    const x = a.extra || (a.detail && a.detail.extra) || {};
    return (x.bosses || []).map((b) => ({ boss: b.boss, meets: !!b.meets, slam_type: b.slam_type || '', slam_target: b.slam_target, survived: b.max_hits ? b.max_hits[b.slam_type || 'physical'] : null, fix: b.fix || '' }));
  }
});
const pctEnc = (v) => String(v).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
// liveHeadline() is in dashboard/live.js (part 11): main.js is at the 256 KB a stored file may hold.
dash.draw('glance_head', (el) => {
  const r = rowsOf('c_findings');
  const h = r && r.find((x) => x.kind === 'headline');
  // the big numbers above already say it when there are live figures
  const live = h && typeof liveHeadline === 'function' ? liveHeadline() : ''; el.classList.toggle('nj-off', !!live);
  el.textContent = live ? '' : (h ? h.text : (r ? 'Not analysed yet. Press Analyse to get damage, defence and upgrade advice.' : '\u2014'));
  if (h && !live) el.setAttribute('data-row', String(r.indexOf(h))); else el.removeAttribute('data-row');
});
dash.draw('glance_find', (el) => {
  const r = rowsOf('c_findings') || [];
  el.replaceChildren();
  const live = typeof liveHeadline === 'function' ? liveHeadline() : '', M = typeof metaRow === 'function' ? metaRow() : null;
  r.forEach((x, i) => {
    if (x.kind !== 'finding' && !(x.kind === 'headline' && live)) return;
    const li = make('li', null, x.kind === 'headline' ? 'From the analysis' + (M && M.analysed_at ? ' ' + ageText(M.analysed_at) : '') + ': ' + x.text : x.text);
    li.setAttribute('data-source', 'c_findings'); li.setAttribute('data-field', 'text'); li.setAttribute('data-row', String(i));
    el.append(li);
  });
  const d = el.closest('details');
  if (d) d.hidden = !el.children.length;
});
const ATT_SHORT = { 'Largest physical hit survived': 'Biggest physical hit', 'Net life regeneration per second': 'Net life regen', 'Unselected quest rewards': 'Quest rewards unpicked', 'Strength (weapon set 1)': 'Strength', 'Intelligence (weapon set 3)': 'Intelligence' };
dash.draw('glance_att', (el) => {
  const ck = rowsOf('c_checks') || [], bs = rowsOf('c_bosses') || [];
  el.replaceChildren();
  const chip = (cls, label, valNode, tip, tab, step) => {
    const b = make('button', 'nj-chip ' + cls); b.type = 'button';
    const ic = statSym(label); if (ic) b.append(ic);
    b.prepend(make('b', 'nj-chip-s', CHK_SYM[cls === 'nj-chip-bad' ? 'bad' : 'warn'][1]));   // how bad, in the word the Health tiles use: not by colour alone
    b.append(make('span', 'nj-chip-l', label));
    if (valNode) b.append(valNode);
    if (tip) b.title = tip;
    b.addEventListener('click', () => (step ? goStep(step) : selectTab(tab || 'health')));
    el.append(b);
  };
  ck.filter((c) => c.status === 'warn' || c.status === 'bad').sort((a, b) => (b.status === 'bad') - (a.status === 'bad')).forEach((c) => {
    const v = c.value == null ? null : make('span', 'nj-chip-v');
    if (!v) { chip(c.status === 'bad' ? 'nj-chip-bad' : 'nj-chip-warn', ATT_SHORT[c.check] || c.check, null, c.note || '', /quest/i.test(c.check) ? 'config' : 'health'); return; }
    const n = make('b', null, (typeof c.value === 'number' ? fmtInt(c.value) : String(c.value ?? '\u2014')) + (c.unit || ''));
    n.setAttribute('data-source', 'c_checks'); n.setAttribute('data-field', 'value'); n.setAttribute('data-where', 'check=' + pctEnc(c.check));
    v.append(n);
    // a capped resistance shows how far over its cap it is; older analyses only say it in the note
    const ocm = c.over_cap != null ? null : /(\d+(?:\.\d+)?) over the cap/i.exec(String(c.note || ''));
    const oc = c.over_cap != null ? Number(c.over_cap) : (ocm ? Number(ocm[1]) : null);
    if (oc != null && isFinite(oc) && oc > 0) {
      const o = make('b', null, '+' + fmtInt(oc) + (c.unit || ''));
      if (c.over_cap != null) { o.setAttribute('data-source', 'c_checks'); o.setAttribute('data-field', 'over_cap'); o.setAttribute('data-where', 'check=' + pctEnc(c.check)); }
      v.append(' \u00b7 ', o, ' over cap');
    } else if (c.target != null && c.target !== '' && c.target !== 0) v.append(' / ' + fmtInt(c.target) + (c.unit || ''));
    const fx = weakFix(c); if (fx) v.append(' \u00b7 step ' + fx.no);
    chip(c.status === 'bad' ? 'nj-chip-bad' : 'nj-chip-warn', ATT_SHORT[c.check] || c.check, v, (c.note || '') + (fx ? ' Step ' + fx.no + ' helps: ' + fx.d.upgrade + '.' : ''), /quest/i.test(c.check) ? 'config' : 'health', fx && fx.d);
  });
  if (!el.children.length && ck.length) el.append(make('span', 'nj-chip nj-chip-ok', 'Every health check passes'));
});



/* ===================== Progress over time and the build summary ===================== */
// Each analysis appends {at, sus_dps, ehp, life, phys} to the character's history (see the analysis guide), so the
// page can show how boss DPS and EHP moved. Until there are two points it says so.
function charDoc() {
  const id = activeChar();
  if (!id) return (rowsOf('maindoc') || [])[0] || null;
  return (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id) || null;
}
function historyOf(doc) {
  if (!doc) return [];
  let h = doc.history;
  if (typeof h === 'string') { try { h = JSON.parse(h); } catch (e) { h = null; } }
  const out = Array.isArray(h) ? h.filter((p) => p && p.at) : [];
  const a = asObj(doc.analysis) || {}, k = (a.detail && a.detail.kpis) || {};
  if (a.done_at && !out.some((p) => p.at === a.done_at) && k.sustainable_dps != null) {
    const ph = ((a.detail && a.detail.defence) || []).find((d) => /phys/i.test(d.type || ''));
    out.push({ at: a.done_at, sus_dps: k.sustainable_dps, ehp: k.ehp, life: k.life, phys: ph ? ph.max_hit : null });
  }
  return out.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
function sparkline(vals) {
  const W = 140, H = 34, n = vals.length, lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1;
  const pts = vals.map((v, i) => [n === 1 ? W / 2 : (i * (W - 6)) / (n - 1) + 3, H - 4 - ((v - lo) / sp) * (H - 8)]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'nj-spark'); svg.setAttribute('aria-hidden', 'true');
  const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  pl.setAttribute('points', pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
  svg.append(pl);
  const last = pts[pts.length - 1], c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', 3); svg.append(c);
  return svg;
}
dash.draw('progress', (box) => {
  box.replaceChildren();
  const h = historyOf(charDoc());
  if (!h.length) { box.append(make('p', 'pg-note', 'Analyse this character to start tracking its progress.')); return; }
  if (h.length < 2) { box.append(make('p', 'pg-note', 'One analysis so far. After the next one, this shows how boss DPS, EHP and your biggest physical hit have moved.')); }
  const when = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  [['Boss DPS', 'sus_dps'], ['EHP', 'ehp'], ['Biggest physical hit', 'phys']].forEach(([label, key]) => {
    const pts = h.filter((p) => typeof p[key] === 'number');
    if (!pts.length) return;
    const vals = pts.map((p) => p[key]), first = vals[0], last = vals[vals.length - 1];
    const row = make('div', 'nj-progrow');
    const txt = make('div', 'nj-progtxt');
    const k = make('span', 'nj-progk'); k.append(sy(key === 'sus_dps' ? 'swords' : key === 'ehp' ? 'shield' : 'burst'), label);
    txt.append(k, make('b', null, shortNum(last)));
    if (vals.length > 1 && first) {
      const ch = (last / first - 1) * 100;
      txt.append(make('span', 'nj-progch ' + (ch >= 0 ? 'pg-good' : 'pg-bad'), (ch >= 0 ? '+' : '') + ch.toFixed(1) + '% since ' + when(pts[0].at)));
    }
    row.append(txt);
    if (vals.length > 1) row.append(sparkline(vals));
    box.append(row);
  });
  if (typeof trackBox === 'function') trackBox(box);
});

// a plain-text summary to paste in Discord or a forum post
let copyMsg = '';
dash.draw('copy_msg', (el) => { el.textContent = copyMsg; });
function buildSummary() {
  const doc = charDoc() || {}, a = asObj(doc.analysis) || {}, D = a.detail || {}, k = D.kpis || {};
  const run = (rowsOf('c_run') || [])[0] || {};
  const name = doc.name || run.name || 'My character';
  const lines = [name + ' \u2014 Level ' + (doc.level || run.level || '?') + ' ' + (doc.asc || doc.cls || '') + (doc.main_skill ? ' (' + doc.main_skill + ')' : '')];
  const ph = (D.defence || []).find((d) => /phys/i.test(d.type || ''));
  const nums = [];
  if (k.sustainable_dps != null) nums.push('Boss DPS ' + fmtInt(k.sustainable_dps));
  if (k.ehp != null) nums.push('EHP ' + fmtInt(k.ehp));
  if (k.life != null) nums.push('Life ' + fmtInt(k.life));
  if (ph) nums.push('Phys max hit ' + fmtInt(ph.max_hit));
  if (nums.length) lines.push(nums.join(' \u00b7 '));
  const res = (D.checks || []).filter((c) => /resistance/i.test(c.check || '')).map((c) => String(c.check).split(' ')[0] + ' ' + c.value + (c.over_cap ? ' (+' + c.over_cap + ')' : ''));
  if (res.length) lines.push('Res: ' + res.join(', '));
  const next = (openUpgrades() || []).slice(0, 3).map((d, i) => (i + 1) + ') ' + d.upgrade + (d.gain_map ? ' (' + signPct(d.gain_map) + ' DPS)' : d.gain_ehp ? ' (' + signPct(d.gain_ehp) + ' EHP)' : ''));
  if (next.length) lines.push('Next: ' + next.join('  '));
  if (a.done_at) lines.push('Analysed ' + new Date(a.done_at).toLocaleDateString() + ' with poe2brain and Path of Building');
  return lines.join('\n');
}
document.querySelectorAll('#copy-summary').forEach((b) => b.addEventListener('click', async () => {
  const t = buildSummary();
  try { await navigator.clipboard.writeText(t); copyMsg = 'Copied. Paste it anywhere.'; } catch (e) { copyMsg = 'Copy was blocked by the browser.'; }
  dash.draw('copy_msg'); setTimeout(() => { copyMsg = ''; dash.draw('copy_msg'); }, 3000);
}));
