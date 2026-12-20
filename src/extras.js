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
function isGot(d) { const k = gotKey(d); return !!k && gotList().indexOf(k) >= 0; }
async function toggleGot(d) {
  const k = gotKey(d); if (!k) return;
  const cur = gotList().slice(), i = cur.indexOf(k);
  if (i >= 0) cur.splice(i, 1); else cur.push(k);
  gotLocal = { key: charKey(), list: cur };
  ['upg_body', 'budget_pick', 'value_chart'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
  toast(i >= 0 ? 'Back on the list: ' + d.upgrade : 'Ticked off: ' + d.upgrade + '. It drops out of the budget plan.');
  try { await saveChar({ got: cur.length ? cur : null }); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
  gotLocal = null;
}
function gotBtn(d) {
  const on = isGot(d);
  const b = make('button', 'nj-gotbtn' + (on ? ' on' : ''), on ? '\u2713 Got it' : 'Got it'); b.type = 'button';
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
  const cand = r.filter((d) => d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && !isGot(d)).map((d) => {
    const c = costOf(d); if (!c) return null;
    const dps = typeof d.gain_map === 'number' && d.gain_map > 0 ? d.gain_map : 0;
    const ehp = typeof d.gain_ehp === 'number' && d.gain_ehp > 0 ? d.gain_ehp : 0;
    if (!dps && !ehp) return null;
    const off = d.fits === 'boss' && focusKey() === 'map';
    const score = (dps + ehp * 0.5) * (off ? 0.5 : 1);  // damage first; EHP counts half; a boss-only pick counts half while mapping
    return { d, div: c.div, how: c.how, dps, ehp, score };
  }).filter(Boolean);
  const free = cand.filter((p) => p.div === 0).sort((a, b) => b.score - a.score);
  const paid = cand.filter((p) => p.div > 0).sort((a, b) => (b.score / b.div) - (a.score / a.div));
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
  const skipped = paid.filter((p) => pick.indexOf(p) < 0 && p.div <= bud).length;
  return { bud, free, pick, spent, skipped, over: paid.filter((p) => p.div > bud).length };
}
const fmtD = (v) => (v < 10 ? (Math.round(v * 100) / 100).toString() : String(Math.round(v)));
dash.draw('budget_pick', (el) => {
  el.replaceChildren();
  const P = budgetPlan();
  if (!P) { el.textContent = '\u2014'; return; }
  if (!P.free.length && !P.pick.length) { el.append(make('p', 'pg-note', 'Nothing with both a measured gain and a cost is left to buy within ' + fmtD(P.bud) + ' div.')); return; }
  const sum = (a, k) => a.reduce((s, p) => s + p[k], 0);
  const all = P.free.concat(P.pick);
  el.append(make('p', 'pg-sub', 'With ' + fmtD(P.bud) + ' div: ' + all.length + ' upgrade' + (all.length === 1 ? '' : 's') + ', about ' + fmtD(P.spent) + ' div at most, roughly +' + sum(all, 'dps').toFixed(1) + '% damage' + (sum(all, 'ehp') ? ' and +' + sum(all, 'ehp').toFixed(1) + '% EHP' : '') + '. Each gain was measured on its own, so the total is a rough guide, not a promise.'));
  const ol = make('ol', 'nj-bplan');
  all.forEach((p) => {
    const li = make('li');
    li.append(make('b', null, '#' + p.d.rank + ' ' + p.d.upgrade));
    const bits = [];
    if (p.dps) bits.push('+' + p.dps.toFixed(1) + '% damage');
    if (p.ehp) bits.push('+' + p.ehp.toFixed(1) + '% EHP');
    bits.push(p.div ? 'up to ' + fmtD(p.div) + ' div (' + p.how + ')' : 'free');
    if (p.div && p.dps) bits.push(fmtD(p.dps / p.div) + '% per div');
    li.append(make('span', 'nj-bmeta', ' \u00b7 ' + bits.join(' \u00b7 ')));
    if (p.d.fits === 'boss' && focusKey() === 'map') li.append(make('span', 'nj-fits nj-fits-boss nj-fits-off', 'Bosses only'));
    ol.append(li);
  });
  el.append(ol);
  const notes = [];
  if (P.skipped) notes.push(P.skipped + ' more fit the budget alone but not together with these, or are for a slot already picked');
  if (P.over) notes.push(P.over + ' cost more than the whole budget');
  if (gotList().length) notes.push(gotList().length + ' ticked off as got');
  if (notes.length) el.append(make('p', 'nj-setnote', notes.join('; ') + '. Change the budget in Settings.'));
});

// ----- Copy a short summary of the open character, for Discord or a friend
function summaryText() {
  const run = (rowsOf('c_run') || [])[0] || {}, M = metaRow() || {};
  const name = M.name || run.name || 'My character';
  const line = run.class_line || [M.cls, M.asc, M.level ? 'level ' + M.level : '', M.main_skill].filter(Boolean).join(' \u00b7 ');
  const n = (v) => (typeof v === 'number' && isFinite(v) ? fmtInt(v) : null);
  const stats = [];
  if (n(run.sus_dps)) stats.push('Boss DPS ' + n(run.sus_dps));
  if (n(run.sheet_dps)) stats.push('Sheet DPS ' + n(run.sheet_dps));
  if (n(run.ehp)) stats.push('EHP ' + n(run.ehp));
  if (n(run.life)) stats.push('Life ' + n(run.life));
  const out = ['**' + name + '**' + (line ? ' \u2014 ' + line : '')];
  if (stats.length) out.push(stats.join(' | '));
  const up = (rowsOf('c_upgrades') || []).filter((d) => d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep' && !isGot(d)).slice(0, 3);
  if (up.length) {
    out.push('Next up:');
    up.forEach((d) => {
      const g = typeof d.gain_map === 'number' ? ' (' + signPct(d.gain_map) + ' DPS)' : typeof d.gain_ehp === 'number' ? ' (' + signPct(d.gain_ehp) + ' EHP)' : '';
      out.push('- ' + d.upgrade + g);
    });
  }
  return out.join('\n');
}
document.querySelectorAll('#char-share').forEach((b) => b.addEventListener('click', () => copyText(summaryText(), 'Summary copied: paste it anywhere.')));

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
        toast('Analysis of ' + (b.name || 'your character') + ' is done.');
        try { if (document.hidden && !/^\u2713 /.test(document.title)) document.title = '\u2713 ' + document.title; } catch (e) { /* title is optional */ }
      }
    });
  }
  doneSeen = now;
});
document.addEventListener('visibilitychange', () => { try { if (!document.hidden) document.title = document.title.replace(/^\u2713 /, ''); } catch (e) { /* optional */ } });
