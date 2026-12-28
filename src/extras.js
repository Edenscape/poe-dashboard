/* ===================== Overnight batch, 21 Dec 2026: Got it ticks, best use of the budget, copy summary, analysis-done notice =====================
   Per the one-writer rule, words are written in drawings (budget_pick) or in elements built inside drawings (upg_body's Got it button);
   listeners only set state, save and ask for redraws. */

// ----- Got it: tick an upgrade you have bought or done. Saved per character (settings.chars[<id>].got), keyed by the upgrade's
// wording, so a tick survives a re-analysis that renumbers the list but drops away when the upgrade itself changes.
const gotKey = (d) => String((d && d.upgrade) || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 160);
let gotLocal = null; // { key: charKey, list } while a save is on its way, so the tick shows at once
function gotList() {
  if (gotLocal && gotLocal.key === charKey()) return gotLocal.list;
  const v = charSet().got;
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
}
function isGot(d) { const k = gotKey(d); return !!k && (gotList().indexOf(k) >= 0 || (!gotLocal && !!doneMap()[doneKey(d)])); }
function tickDraws() { ['do_next', 'badge_upgrades', 'tm_plan_msg', 'upg_body', 'tree_ups', 'gear_ups', 'budget_pick', 'simple_view', 'sv_gear', 'sv_tree', 'sv_ups'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }
async function toggleGot(d) {
  const k = gotKey(d); if (!k) return;
  const was = isGot(d), cur = gotList().filter((x) => x !== k), dn = Object.assign({}, doneMap());
  if (was) delete dn[doneKey(d)]; else cur.push(k);
  gotLocal = { key: charKey(), list: cur };
  tickDraws();
  if (was) toast('Back on the list: ' + clip(d.upgrade, 60)); else toast('Done: ' + clip(d.upgrade, 60), { label: 'Undo', run: () => toggleGot(d) });
  try { await saveChar({ got: cur.length ? cur : null, done: Object.keys(dn).length ? dn : null }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
  gotLocal = null;
}
function gotBtn(d) {
  const on = isGot(d);
  const b = make('button', 'nj-gotbtn' + (on ? ' on' : '')); b.type = 'button'; b.append(sy(on ? 'okc' : 'ring0'), 'Done');
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ? 'Ticked off. Press to put it back on the list.' : 'Tick this off once you have bought or done it';
  b.addEventListener('click', () => toggleGot(d));
  return b;
}

// ----- Best use of your budget: the upgrades that fit, best gain per divine first, one per gear slot, free ones always in.
function budgetPlan() {
  const r = rowsOf('c_upgrades');
  if (!r) return null;
  const bud = budgetDiv();
  // while mapping, a boss-only buy is not a best use of the budget: it stays in the list, and the note counts it
  const bossOnly = (d) => d.fits === 'boss' && focusKey() === 'map';
  const loss = (x) => (typeof x === 'number' && x < 0 ? x : 0);   // EHP given up, which a gain in DPS has to outweigh
  let held = 0;
  const cand = r.filter((d) => !isTreeUp(d) && d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && !isGot(d)).map((d) => {
    const c = costOf(d); if (!c) return null;
    if (bossOnly(d)) { held++; return null; }
    const v = typeof upPick === 'function' ? upPick(d) : null; // sorted by DPS or EHP: only what raises it, scored by it
    if (v) return v.s > 0 && v.s + loss(v.ehp) + loss(v.dps) > 0 ? { d, div: c.div, how: c.how, real: c.real, dps: Math.max(0, v.dps || 0), ehp: Math.max(0, v.ehp || 0), lose: loss(v.ehp), score: v.s } : null;
    const dps = typeof d.gain_map === 'number' && d.gain_map > 0 ? d.gain_map : 0;
    const ehp = typeof d.gain_ehp === 'number' && d.gain_ehp > 0 ? d.gain_ehp : 0;
    if (!dps && !ehp) return null;
    const lose = loss(d.gain_ehp), score = dps + ehp * 0.5 + lose;  // damage first; EHP gained counts half; EHP lost counts in full
    if (score <= 0) return null;
    return { d, div: c.div, how: c.how, real: c.real, dps, ehp, lose, score };
  }).filter(Boolean);
  const free = cand.filter((p) => p.div === 0).sort((a, b) => b.score - a.score);
  // a cost nobody has checked must not decide the order: what is known to be cheap goes first, by gain per divine, then the biggest gain
  const cheap = (p) => p.real && p.div <= Math.max(1, bud * 0.02);
  const paid = cand.filter((p) => p.div > 0).sort((a, b) => cheap(b) - cheap(a) || (cheap(a) ? perDiv(b.score, b.div, bud) - perDiv(a.score, a.div, bud) : b.score - a.score));
  const used = new Set(), pick = [];
  let spent = 0;
  paid.forEach((p) => {
    const slot = String(p.d.slot || '').trim().toLowerCase();
    if (slot && used.has(slot)) return;          // two buys for the same slot replace each other
    if (spent + p.div > bud + 1e-9) return;
    spent += p.div; if (slot) used.add(slot); pick.push(p);
  });
  // with budget left over, trade a pick up for a bigger gain in the same slot when that still fits
  pick.forEach((p, i) => {
    const slot = String(p.d.slot || '').trim().toLowerCase(); if (!slot) return;
    const room = bud - spent + p.div;
    const better = paid.filter((q) => q !== p && String(q.d.slot || '').trim().toLowerCase() === slot && q.score > p.score && q.div <= room + 1e-9).sort((a, b) => b.score - a.score)[0];
    if (better) { spent += better.div - p.div; pick[i] = better; }
  });
  // a buy that needs another step first only counts with that step: add it when it fits, else leave the buy out
  let wait = 0;
  for (let i = pick.length - 1; i >= 0; i--) {
    const nd = (typeof needOf === 'function' ? needOf(pick[i].d) : []).filter((x) => !free.concat(pick).some((p) => p.d === x));
    if (!nd.length) continue;
    const add = nd.map((x) => { const c = costOf(x); return c ? cand.find((p) => p.d === x) || { d: x, div: c.div, how: c.how, real: c.real, dps: 0, ehp: 0, score: 0 } : null; });
    const cost = add.reduce((s, p) => s + (p ? p.div : Infinity), 0);
    if (spent + cost <= bud + 1e-9) { spent += cost; pick.splice(i, 0, ...add); } else { spent -= pick[i].div; pick.splice(i, 1); wait++; }
  }
  const skipped = paid.filter((p) => pick.indexOf(p) < 0 && p.div <= bud).length;
  return { bud, free, pick, spent, skipped, held, wait, over: paid.filter((p) => p.div > bud).length };
}
const fmtD = (v) => (v < 10 ? (Math.round(v * 100) / 100).toString() : String(Math.round(v)));
dash.draw('budget_pick', (el) => {
  el.replaceChildren();
  const P = budgetPlan();
  if (!P) { el.textContent = '\u2014'; return; }
  if (!P.free.length && !P.pick.length) { el.append(make('p', 'pg-note', 'Nothing with both a measured gain and a cost is left to buy within ' + fmtD(P.bud) + ' div.')); return; }
  const sum = (a, k) => a.reduce((s, p) => s + p[k], 0);
  const all = P.free.concat(P.pick), on = all.filter((p) => p.d.fits !== 'boss' || focusKey() !== 'map'); // the total leaves out boss-only ones while mapping
  { const t = make('div', 'gts'); if (sum(on, 'dps')) t.append(gainTag(sum(on, 'dps'), 'DPS', '\u2248')); { const e = sum(on, 'ehp') + on.reduce((s, p) => s + (p.lose || 0), 0); if (e) t.append(gainTag(e, 'EHP', '\u2248')); } const c = make('span', 'gt gt-cost'); c.append(pic('Divine Orb', 'px-xs') || sy('coin'), 'about ' + fmtD(P.spent) + ' of ' + fmtD(P.bud) + ' div'); t.append(c); t.title = 'Each gain was measured on its own, so the total is a rough guide'; el.append(t); }
  const ol = make('ol', 'nj-bplan');
  all.forEach((p) => {
    const li = make('li');
    const b = make('div'), t = make('div', 'gts'), c = make('span', 'gt gt-cost'); b.append(make('b', null, p.d.upgrade));
    if (p.dps) t.append(gainTag(p.dps, 'DPS')); if (p.ehp || p.lose) t.append(gainTag(p.ehp || p.lose, 'EHP'));
    c.append(p.div ? pic('Divine Orb', 'px-xs') || sy('coin') : sy('ok'), p.div ? costTxt(p) : 'Free'); if (p.div) c.title = p.how + (p.dps ? ', ' + fmtD(p.dps / p.div) + '% per div' : ''); t.append(c);
    if (p.d.fits === 'boss' && focusKey() === 'map') t.append(make('span', 'nj-fits nj-fits-boss nj-fits-off', 'Bosses only'));
    b.append(t); li.append(rowPic(p.d, 'px-m'), b);
    ol.append(li);
  });
  el.append(ol);
  const notes = [];
  { const cap = P.pick.filter((p) => !p.real).length; if (cap) notes.push((cap === P.pick.length ? 'every cost here is' : cap + ' of these costs ' + (cap === 1 ? 'is' : 'are')) + ' a search limit, not a checked price, so look each one up before you buy'); }
  if (P.skipped) notes.push(P.skipped + ' more fit the budget alone but not together with these, or are for a slot already picked');
  if (P.held) notes.push(P.held + (P.held === 1 ? ' is' : ' are') + ' for bosses only and left out while you play for Mapping');
  if (P.wait) notes.push(P.wait + (P.wait === 1 ? ' needs' : ' need') + ' another step first that does not fit the budget with ' + (P.wait === 1 ? 'it' : 'them'));
  if (P.over) notes.push(P.over + ' cost more than the whole budget');
  const dn = (rowsOf('c_upgrades') || []).filter(isGot).length; if (dn) notes.push(dn + ' already done');
  if (notes.length) el.append(make('p', 'nj-setnote', notes.join('; ') + '. Change the budget in Settings.'));
});

// ----- Copy summary in the character header: the same text as Progress's Copy a build summary
document.querySelectorAll('#char-share').forEach((b) => b.addEventListener('click', () => copyText(buildSummary(), 'Summary copied: paste it anywhere.')));

// ----- Analysis finished: a notice when a character's analysis completes while the page is open
let doneSeen = null;
dash.onData(() => {
  const r = rowsOf('roster');
  if (!r) return;
  const now = {};
  r.forEach((x) => { now[x.id] = { busy: !!(x.running || x.requested), name: x.name, at: String(x.analysed_at || '') }; });
  if (doneSeen) {
    Object.keys(now).forEach((id) => {
      const a = doneSeen[id], b = now[id];
      if (a && a.busy && !b.busy && b.at && b.at !== a.at) {
        if (typeof analysisDone === 'function') analysisDone(id, b.name, b.at); else toast('Analysis of ' + (b.name || 'your character') + ' is done.');
        try { if (document.hidden && !/^\u2713 /.test(document.title)) document.title = '\u2713 ' + document.title; } catch (e) { /* title is optional */ }
      }
    });
  }
  // the plain view of a character that had no analysis yet: move to the full page once there is one
  if (VIEW === 'basic' && basicId && doneSeen && now[basicId] && !now[basicId].busy && now[basicId].at && now[basicId].at !== (doneSeen[basicId] || {}).at) { const id = basicId; setTimeout(() => { if (VIEW === 'basic' && basicId === id) openChar(id); }, 0); }
  doneSeen = now;
});
document.addEventListener('visibilitychange', () => { try { if (!document.hidden) document.title = document.title.replace(/^\u2713 /, ''); } catch (e) { /* optional */ } });

// ----- Paper doll: the best open upgrade for a slot (not ticked off), as a gain badge on its tile
function slotBest(slot, up) {
  const s = String(slot || '').toLowerCase();
  let best = null;
  (up || []).forEach((u) => {
    if (u.cost === 'Done' || u.cost === 'Skip' || u.cost === 'Keep' || isGot(u)) return;
    const us = String(u.slot || '').toLowerCase();
    if (!us || !(us === s || (us === 'ring' && /^ring/.test(s)) || (us === 'body armour' && s === 'body armour'))) return;
    const g = Math.max(typeof u.gain_map === 'number' ? u.gain_map : 0, typeof u.gain_ehp === 'number' ? u.gain_ehp : 0);
    if (g > 0 && (!best || g > best.g)) best = { g, u };
  });
  return best;
}
