// ===== Gear & skills and Passive tree, one page each for everyone (29 Dec 2026): what to change is on the page, the depth is closed under it =====
// ----- under the item on the card: the plan's step for that slot, else the best idea left, with its first search. The Upgrades tab has the reasons
window.gearStep = (it, up) => {
  const sb = slotBest(it.slot, up), w = make('div', 'gs');
  if (!sb) { w.append(make('p', 'gs-k', it.priority === 'Keep' && it.flag ? 'Keep it: ' + it.flag : 'Keep it: no upgrade suggested')); return w; }
  const d = sb.u, no = stepNo(d), url = [1, 2, 3].map((i) => d['link' + i + '_url']).find(safeTradeUrl), t = make(no ? 'button' : 'p', 'gs-t'), a = make('div', 'gs-a');
  t.append(make('b', null, no ? 'Step ' + no : 'Not in your plan'), d.upgrade);
  if (no) { t.type = 'button'; t.title = 'Show it under Upgrades'; t.addEventListener('click', () => goStep(d)); }
  w.append(t, gainTags(d, d.scen === 'estimate' ? '\u2248' : ''));
  if (!no) { const u = planUnit(), y = whyNot(d, planPicked(u), rowsOf('c_upgrades') || []); if (y) w.append(make('p', 'gs-y', y.charAt(0).toUpperCase() + y.slice(1))); }
  if (url) { const x = make('a', 'pg-btn upc-link'); x.href = capUrl(url); x.target = '_blank'; x.rel = 'noopener'; x.append(sy('search'), 'Search trade'); a.append(x); w.append(a); }
  return w;
};
// ----- beside the gear: the plan's gear and gem steps in a few words each. A press opens the step
dash.draw('gear_next', (box) => {
  box.replaceChildren(); const all = openUpgrades(false); if (!all) return;
  const h = make('h2', 'pg-h2', 'What to change'), ol = make('ol', 'gx');
  box.append(h); if (!all.length) { box.append(make('p', 'pg-note', 'Nothing left to buy or swap.')); return; }
  const [rows, mb] = upMore('gx', all, 6, () => dash.draw('gear_next')), fn = focusNote(all); if (fn) box.append(make('p', 'pg-note', fn));
  rows.forEach((d) => {
    const li = make('li'), b = make('button', 'gx-r'), m = make('span', 'gx-m'), need = needOf(d); b.type = 'button'; b.title = 'Show it under Upgrades';
    m.append(make('b', null, d.upgrade), gainTags(d, d.scen === 'estimate' ? '\u2248' : '')); if (need.length) m.append(make('small', null, 'First: ' + need.map((x) => x.upgrade).join(' and ')));
    b.append(make('span', 'gx-n', String(stepNo(d))), m); b.addEventListener('click', () => goStep(d)); li.append(b); ol.append(li);
  });
  box.append(ol); if (mb) box.append(mb);
});
// ----- the line under the recommended tree's changes: which plan they come from, and where the other ideas are
window.treeFrom = (el) => {
  const u = planUnit(), p = u && planPicked(u), n = p && (PLAN_ABOUT[p.id] || [p.name])[0], x = make('p', 'tm-say tm-from'), b = make('button', 'co-lb', 'See every passive idea'); b.type = 'button';
  if (n) x.append('From your ' + n + ' plan. '); b.addEventListener('click', () => selectTab('treeups')); x.append(b); el.append(x);
};
// ----- which tree the tab opens on: the recommended one while it has something left to change, else your own. A press on Current, Recommended or Try changes
// stands until another character or a newer analysis; nothing moves while the tree is being looked at
let tmSeen = '';
const tmLeft = () => { const r = rowsOf('c_treemap'), u = rowsOf('c_upgrades') || []; return r ? tmPlan(r, u).items.filter((x) => !x.cut && !x.unpaid && !isDone(u.find((d) => Number(d.rank) === Number(x.rank)) || {})).length : 0; };
function tmAuto() {
  if (!rowsOf('c_treemap') || !rowsOf('c_upgrades')) return;
  const k = charKey() + ':' + (guideA().done_at || ''); if (k !== tmSeen) TM.by = false; else if (TM.by || (VIEW === 'char' && svOn() === 'tree')) return;
  tmSeen = k; const p = tmLeft() ? 'rec' : 'cur'; if (TM.plan === p) return;
  TM.plan = p; tmSync(); ['tree_map', 'tm_plan_msg', 'tree_picks', 'tm_find_msg', 'try_treemsg'].forEach((n) => dash.draw(n));
}
dash.onData(tmAuto); tmAuto();
document.querySelectorAll('[data-tmplan]').forEach((b) => b.addEventListener('click', () => { TM.by = true; }));
