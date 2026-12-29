// ===== The Upgrades tab: one step to do now, the rest as quiet rows (29 Dec 2026) =====
// ----- The next step, the same one as on the Overview (leadUp, overview.js). null when the list is sorted by a gain, since the first of that list is not a step
window.upNextRank = () => { const d = !upGoal() ? window.leadUp() : null; return d ? Number(d.rank) : null; };
// ----- The reason in a few words. The whole of it is in the fold
function shortWhy(d) {
  const w = whyLine(d), pct = /^(\d+%) of top players/.exec(w), rep = /^The least useful line on your .+? is (.+)\. This does more in its place\.$/.exec(w), per = /^About ([\d.]+%) a point/.exec(w);
  return pct ? pct[1] + ' of top players take it' : rep ? 'Replaces ' + rep[1] : per ? 'About ' + per[1] + ' for each point' : '';
}
const upTo = (g) => { const c = g && g.querySelector('.gt-cost'); if (c) c.childNodes.forEach((n) => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/^check price, max /, 'up to '); }); return c; };
// a card made quiet: no rating unless it is unsure, a price only when it says more than the title, what depends on the item in the fold
window.quietCard = (card, d) => {
  card.classList.add('upq'); const g = card.querySelector('.gts'), c = upTo(g), s = sureOf(d), more = card.querySelector('.upc-more');
  if (c && d.cost === 'Points' && /\d+ points?\)/.test(d.upgrade || '')) c.remove();
  if (s.n !== 1 || d.unsure || d.clash) card.querySelectorAll('.gts > .sure').forEach((x) => x.remove());
  const l = card.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = shortWhy(d); if (l && w) l.textContent = w;
  const rg = card.querySelector('.rng-l'); if (rg && more) more.children[0].after(rg);
  return card;
};
// ----- The one step that stands out. Its search, or its place on the map, is the page's filled button
dash.draw('up_next', (box) => {
  box.replaceChildren(); const R = rowsOf('c_upgrades'), r = R ? window.upNextRank() : null, p = planPicked(planUnit()); box.classList.toggle('nj-off', !R || !!upGoal()); if (!R || upGoal()) return;
  if (r == null) {   // the end of the plan: what it came to, and where to go from here
    const did = p && p.steps.length && p.steps.every((s) => { const d = R.find((x) => Number(x.rank) === Number(s.rank)); return d && (d.cost === 'Done' || isDone(d) || isGot(d)); }); box.classList.toggle('nj-off', !did); if (!did) return;
    const g = make('div', 'gts'), a = make('div', 'upc-a'), b = make('button', 'pg-btn up-go', 'Analyse again'); b.type = 'button'; if (p.dps_pct) g.append(gainTag(p.dps_pct, 'DPS', '\u2248')); if (p.ehp_pct) g.append(gainTag(p.ehp_pct, 'EHP', '\u2248'));
    b.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(b);
    box.append(make('h2', 'un-t', 'Plan done: all ' + p.steps.length + ' steps'), make('p', 'un-w', 'This is what the steps came to when they were measured, from start to finish.'), g, make('p', 'un-w', 'Put in your new build code and analyse again. It checks what you really got and finds what comes next.'), a); return;
  }
  const d = R.find((x) => Number(x.rank) === r), tree = isTreeUp(d), card = window.quietCard(svCard(d, '', tree ? svShow : null), d), l = card.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = whyLine(d), act = card.querySelector('.upc-a');
  card.classList.add('up-first'); if (l && w) l.textContent = w;
  const go = act.querySelector('.upc-link') || act.querySelector('.nj-donebtn'); if (go) go.classList.add('up-go');
  { const n = stepNo(d), h = helpLine(window.leadUp() || {}); box.append(make('h2', 'un-h', n === 1 ? 'Step 1, do this next' : 'Step ' + n + ', do this first')); if (n !== 1 && l && h) l.textContent = h + ' ' + w; } box.append(card); window.guideProg(box);
});
