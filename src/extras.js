/* ===================== Overnight batch, 21 Dec 2026: Got it ticks, best use of the budget, copy summary, analysis-done notice =====================
   Per the one-writer rule, words are written in drawings or in elements built inside drawings (upg_body's Got it button);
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
function tickDraws() { ['home_hero', 'ov_weak', 'coach', 'badge_upgrades', 'tm_plan_msg', 'tm_rec_n', 'upg_body', 'buys', 'gear_cards', 'bd_step', 'bd_item', 'bd_rest', 'bd_money', 'bd_area', 'up_list', 'up_side', 'sv_ups'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); }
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

const fmtD = (v) => (v < 10 ? (Math.round(v * 100) / 100).toString() : String(Math.round(v)));
// ----- Best buys: which of the ideas that cost divines fit the budget together (pick), best gain per divine first and one per gear slot, and the others (rest).
// Drawn by `buys` in guide.js. Free steps are not buys and an unsure idea is never a pick: both have their place in the lists above.
function budgetPlan() {
  const r = rowsOf('c_upgrades');
  if (!r) return null;
  const bud = budgetDiv();
  // while mapping, a boss-only buy is not a best use of the budget: it stays in the list, and the note counts it
  const bossOnly = (d) => d.fits === 'boss' && focusKey() === 'map';
  const loss = (x) => (typeof x === 'number' && x < 0 ? x : 0);   // EHP given up, which a gain in DPS has to outweigh
  let held = 0;
  const cand = r.filter((d) => !isTreeUp(d) && !apart(d) && !DONE_COST[d.cost] && !isDone(d)).map((d) => {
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
  return { bud, pick, spent, held, wait, rest: paid.filter((p) => pick.indexOf(p) < 0).sort((a, b) => (a.div > bud) - (b.div > bud)) };
}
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

// ----- Paper doll: the plan's step for a slot, else the best open idea (not ticked off), as a gain badge on its tile
function slotBest(slot, up) {
  const s = String(slot || '').toLowerCase(), plan = (up || []).length ? new Set(openAll().map((d) => Number(d.rank))) : null;   // the plan's step for the slot comes before a bigger idea it left out
  let best = null;
  (up || []).forEach((u) => {
    if (u.cost === 'Done' || u.cost === 'Skip' || u.cost === 'Keep' || isGot(u)) return;
    const us = String(u.slot || '').toLowerCase();
    if (!us || !(us === s || (us === 'ring' && /^ring/.test(s)) || (us === 'body armour' && s === 'body armour'))) return;
    const g = Math.max(typeof u.gain_map === 'number' ? u.gain_map : 0, typeof u.gain_ehp === 'number' ? u.gain_ehp : 0);
    const inn = plan.has(Number(u.rank)); if ((g > 0 || inn) && (!best || (inn !== best.inn ? inn : g > best.g))) best = { g, u, inn };
  });
  return best;
}
