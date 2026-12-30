// ===== The Upgrades tab: one step to do now, the rest as quiet rows (29 Dec 2026) =====
// ----- The next step stands over the lists: `lead` in lead.js, the same block as on the Overview
// ----- The reason in a few words. The whole of it is in the fold
function shortWhy(d) {
  const w = whyLine(d), pct = /^(\d+%) of top players/.exec(w), rep = /^The least useful line on your .+? is (.+)\. This does more in its place\.$/.exec(w), per = /^About ([\d.]+%) a point/.exec(w);
  return pct ? pct[1] + ' of top players take it' : rep ? 'Replaces ' + rep[1] : per ? 'About ' + per[1] + ' for each point' : '';
}
const upTo = (g) => { const c = g && g.querySelector('.gt-cost'); if (c) c.childNodes.forEach((n) => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/^check price, max /, 'up to '); }); return c; };
// a card made quiet: no rating unless it is unsure, a price only when it says more than the title, what depends on the item in the fold
window.quietCard = (card, d, all) => {
  card.classList.add('upq'); const g = card.querySelector('.gts'), c = upTo(g), more = card.querySelector('.upc-more');
  if (c && d.cost === 'Points' && /\d+ points?\)/.test(d.upgrade || '')) c.remove();
  card.querySelectorAll('.gts > .sure').forEach((x) => x.remove()); const ro = window.restLine(d, all); if (ro) { (g || card.querySelector('.upc-t')).after(ro); if (d.clash) card.querySelectorAll('.upc-t .nj-fits').forEach((x) => { if (/ disagrees?$/.test(x.textContent)) x.remove(); }); }   // what speaks for it and what does not (lead.js)
  const l = card.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = shortWhy(d); if (l && w) { if (ro && /^\d+% of top players/.test(w)) l.remove(); else l.textContent = w; }
  const rg = card.querySelector('.rng-l'); if (rg && more) more.children[0].after(rg);
  return card;
};
