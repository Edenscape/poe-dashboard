/* pics.js: the game's own pictures and the small symbols used across the page. Loads before main.js; everything here is called later.
   Pictures: SKILL_ART (pics_data.js: gems, passives, map items) and ITEM_ART (asc_art.js: gear, uniques, orbs, omens, essences).
   Symbols: <i class="sy sy-name">, drawn by pics.css. Settings > Game pictures switches the pictures off; the symbols stay. */
const PIC_KEY = (s) => String(s || '').toLowerCase().replace(/[\u2019\x60]/g, "'").replace(/\s+/g, ' ').trim();
const picsOn = () => settingsNow().plain_icons !== true;
function sy(name, cls) { const i = document.createElement('i'); i.className = 'sy sy-' + name + (cls ? ' ' + cls : ''); i.setAttribute('aria-hidden', 'true'); return i; }
// where a name's picture is: {k: 'gem' | 'node' | 'map' | 'item', a: the spot on its sheet, or an address}
function picFind(name, only) {
  const n = PIC_KEY(name), S = window.SKILL_ART || {}; if (!n) return null;
  if ((!only || only === 'gem') && S.gem && S.gem[n]) return { k: 'gem', a: S.gem[n] };
  if ((!only || only === 'node') && S.node && S.node[n]) return { k: 'node', a: S.node[n] };
  if (!only || only === 'item') {
    if (S.item && S.item[n]) return { k: 'map', a: S.item[n] };
    const a = (window.ITEM_ART || {})[n]; if (a) return { k: 'item', a };
  }
  return null;
}
// a square cut out of a skill sheet, as a background, so it scales to any size
function cutBg(el, a) {
  const S = window.SKILL_ART, W = S.size[0], H = S.size[1];
  el.style.backgroundImage = 'url("' + S.urls[a[0]] + '")';
  el.style.backgroundSize = (W / a[3] * 100) + '% ' + (H / a[4] * 100) + '%';
  el.style.backgroundPosition = (a[1] / (W - a[3]) * 100) + '% ' + (a[2] / (H - a[4]) * 100) + '%';
}
function picEl(f, cls) {
  const s = document.createElement('span'); s.className = 'px px-' + f.k + (cls ? ' ' + cls : ''); s.setAttribute('aria-hidden', 'true');
  if (f.k === 'item') {
    const e = artEl(f.a, () => s.classList.add('px-gone')); s.append(e);
    // a sword or staff is tall and thin: turn it corner to corner so it fills the square
    const tall = (w, h) => { if (h > w * 1.9) s.classList.add('px-tall'); };
    if (Array.isArray(f.a)) tall(f.a[3], f.a[4]); else e.addEventListener('load', () => tall(e.naturalWidth, e.naturalHeight));
  }
  else cutBg(s, f.a);
  return s;
}
// the picture for a name; with a symbol to fall back on it always returns something
function pic(name, cls, symbol, only) {
  const f = picsOn() ? picFind(name, only) : null;
  if (f) return picEl(f, cls);
  if (!symbol) return null;
  const s = document.createElement('span'); s.className = 'px px-sym' + (cls ? ' ' + cls : ''); s.setAttribute('aria-hidden', 'true'); s.append(sy(symbol)); return s;
}
// the first gem, passive or item named in a sentence: longest match from each capitalised word on
function picIn(text, only) {
  const w = String(text || '').replace(/[(),:;.]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = 0; i < w.length; i++) {
    if (!/^[A-Z\u00c0-\u00de]/.test(w[i])) continue;
    for (let n = Math.min(6, w.length - i); n > 0; n--) { const t = w.slice(i, i + n).join(' '); if (t.length > 3 && picFind(t, only)) return t; }
  }
  return '';
}

// ---------- the gear the character wears, read from its saved code
function wornItems() {
  const row = metaRow(); if (!row || !row.code) return null;
  const c = profileCache[row.id];
  if (c && c.code === row.code) { if (!c.P) return null; return c.worn || (c.worn = itemsFromProfile(c.P)); }
  if (wornItems.busy !== row.code) {
    const id = row.id, code = row.code; wornItems.busy = code;
    decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; }).catch((e) => { profileCache[id] = { code, err: (e && e.message) || 'unknown error' }; })
      .then(() => { wornItems.busy = ''; ['do_next', 'tree_ups', 'upg_body', 'cov_body', 'rm_list', 'rm_best', 'tier_body', 'value_chart', 'budget_pick', 'ladder_bars', 'try_ups', 'try_buffs', 'cfg_conds', 'gear_cards', 'ex_runes', 'ex_contrib'].forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } }); });
  }
  return null;
}
const SLOT_SYM = [[/weapon|sword|talisman|quiver/, 'swords'], [/shield|focus|off/, 'shield'], [/helm/, 'helm'], [/body|chest/, 'body'], [/glove/, 'gloves'], [/boot/, 'boots'], [/belt/, 'belt'], [/amulet/, 'amulet'], [/ring/, 'ring'], [/jewel/, 'jewel'], [/flask/, 'flask'], [/charm/, 'charm'], [/passive|tree|points/, 'tree'], [/gem|skill|support/, 'gem'], [/spirit/, 'spirit'], [/rune/, 'gem']];
const slotSym = (s) => { const t = String(s || '').toLowerCase(), h = SLOT_SYM.find(([re]) => re.test(t)); return h ? h[1] : 'up'; };
function wornPic(slot, cls) {
  const W = picsOn() && wornItems(), s = String(slot || '').toLowerCase().split(/[:,(]/)[0].trim();
  if (W && s) {
    const all = Object.keys(W).map((k) => W[k]);
    const it = all.find((x) => x.slot.toLowerCase() === s) || all.find((x) => x.slot.toLowerCase().replace(/ \d$/, '') === s.replace(/ \d$/, '') && !/\d$/.test(s)), a = it && artFor(it);
    if (a) return picEl({ k: 'item', a }, cls);
  }
  return pic('', cls, slotSym(slot));
}
// a slot with nothing in it: a plain base of its kind stands for the rare the step asks for
const SLOT_PIC = { belt: 'heavy belt', helm: 'felt cap', body: 'leather vest', gloves: 'gold gloves', boots: 'bound boots', amulet: 'crimson amulet', ring: 'iron ring', charm: 'ruby charm' };
// one picture for an upgrade, check or plan row: what it names first, then the item in that slot
function rowPic(d, cls) {
  const title = d.upgrade || d.label || '', slot = d.slot || '';
  const only = /^passive/i.test(slot) || d.cost === 'Points' ? 'node' : /gem|skill|support/i.test(slot) ? 'gem' : 'item';
  const n = picIn(title, only) || (only === 'gem' ? picIn(slot, 'gem') : '') || (only === 'node' ? picIn(d.detail, 'node') : '');
  if (n) return pic(n, cls, slotSym(slot), only);
  if (only === 'node') return pic('', cls, 'tree');
  return !slot && picIn(title, 'gem') ? pic(picIn(title, 'gem'), cls, 'gem', 'gem') : ((w) => (w.classList.contains('px-sym') && /^(rare|magic) /i.test(title) && pic(SLOT_PIC[slotSym(slot)], cls)) || w)(wornPic(slot || title, cls));
}

// ---------- short text: the first sentence shows, the rest opens
function firstSentence(t) { const s = String(t || '').trim(), m = /^.{25,}?[.!?](?=\s+[A-Z0-9'"(])/.exec(s); return m ? m[0] : s; }
const GAIN_SYM = { DPS: 'swords', EHP: 'shield' };
function gainTag(v, what, est) { const s = document.createElement('span'); s.className = 'gt gt-' + what.toLowerCase() + (v < 0 ? ' gt-neg' : Math.abs(v) < 0.05 ? ' gt-zero' : ''); s.append(sy(GAIN_SYM[what] || 'up')); const b = document.createElement('b'); b.textContent = (est || '') + signPct(v); const w = document.createElement('span'); w.className = 'gt-w'; w.textContent = ' ' + what; s.append(b, w); return s; }
const ZERO = /^[+\u2212-]?0(\.0+)?%$/;
function gainTags(d, est) {
  const w = document.createElement('div'); w.className = 'gts';
  const nz = (v) => typeof v === 'number' && Math.abs(v) >= 0.05;
  if (nz(d.gain_map)) w.append(gainTag(d.gain_map, 'DPS', est)); else if (d.gain_dps_text && !ZERO.test(d.gain_dps_text)) { const s = document.createElement('span'); s.className = 'gt'; s.append(sy('swords'), d.gain_dps_text); w.append(s); }
  if (nz(d.gain_ehp)) w.append(gainTag(d.gain_ehp, 'EHP', est)); else if (d.gain_ehp_text && !ZERO.test(d.gain_ehp_text)) { const s = document.createElement('span'); s.className = 'gt'; s.append(sy('shield'), d.gain_ehp_text); w.append(s); }
  if (!w.children.length) { const s = document.createElement('span'); s.className = 'gt gt-zero'; const ws = /in weapon set (\d)/.exec(d.upgrade || ''); s.textContent = ws ? 'Helps weapon set ' + ws[1] + ' only' : d.gain_map != null || d.gain_ehp != null ? 'No measured change' : 'Not measured'; w.append(s); }
  return w;
}
// the steps this one needs first and that are still open (d.needs holds their ranks)
function needOf(d) {
  const r = (typeof rowsOf === 'function' && rowsOf('c_upgrades')) || [];
  return (d.needs || []).map((n) => r.find((x) => Number(x.rank) === Number(n))).filter((x) => x && x.cost !== 'Done' && !(typeof isGot === 'function' && isGot(x)));
}
// one upgrade as a row: picture, what to do, what it is worth, what it costs and one reason. The trade-off and everything else fold away behind it
function upCard(d, i, o) {
  o = o || {};
  const card = make('article', 'upc' + (d.do_now ? ' upc-hot' : '') + (o.off ? ' upc-off' : ''));
  card.dataset.rank = d.rank;
  const p = make('div', 'upc-p'); p.append(rowPic(d, 'px-l')); card.append(p);
  const b = make('div', 'upc-b'), t = make('div', 'upc-t');
  { const h = make('b'); if (i !== '') h.append(make('span', 'upc-n', i + '\u2002')); h.append(d.upgrade); t.append(h); }
  if (d.slot && !/^passive/i.test(d.slot) && String(d.upgrade).toLowerCase().indexOf(String(d.slot).toLowerCase()) !== 0) t.append(make('span', 'nj-nslot', d.slot));
  if (d.cost === 'Cheap' && !noTrade()) t.append(make('span', 'nj-fits', 'Cheaper option'));
  if (d.fits === 'boss' && focusKey() === 'map') { const f = make('span', 'nj-fits nj-fits-boss nj-fits-off'); f.append(sy('skull'), 'Bosses only'); t.append(f); }
  { const w = needOf(d); if (w.length) { const f = make('span', 'nj-fits nj-fits-off', 'First: ' + w.map((x) => x.upgrade).join(' and ')); f.title = 'Do that step before this one, or this one leaves you short'; t.append(f); } }
  if (d.back) { const f = make('span', 'nj-fits nj-fits-off', 'Goes back on earlier advice'); f.title = 'You followed: ' + d.back.join(', '); t.append(f); }
  if (d.clash) t.append(make('span', 'nj-fits nj-fits-off', d.clash === 'pob' ? 'Path of Building disagrees' : 'Top players disagree'));
  b.append(t);
  const g = gainTags(d, d.scen === 'estimate' ? '\u2248' : ''), cost = make('span', 'gt gt-cost');
  if (d.cost === 'Points') { const m = /(\d+) points?/.exec(d.upgrade), n = m ? +m[1] : d.nodes && d.nodes.add ? d.nodes.add.length : 0; cost.append(sy('point'), n ? n + (n === 1 ? ' point' : ' points') : 'Points'); }
  else if (noTrade() && !FREE_COST[d.cost]) { cost.append(sy('search'), 'Find or craft'); cost.title = 'You do not trade, so nothing here has a price'; }
  else if (d.cost === 'Gear' || d.cost === 'Cheap') { const c = costOf(d); const dv = pic('Divine Orb', 'px-xs'); if (dv) cost.append(dv); else cost.append(sy('coin')); cost.append(c && c.div ? costTxt(c) : 'Gear'); if (c) cost.title = c.how; const sb = savedBudget(); if (sb && c && c.div > sb) { cost.classList.add('gt-over'); cost.title = 'More than your ' + fmtDiv(sb) + ' div. ' + (c.real ? 'Price: ' + c.how + '.' : 'The search only shows what you can afford, so expect a smaller gain.'); } }
  else { const c = d.cost === 'Gems' ? costOf(d) : null; if (c && c.real) { const sb = savedBudget(); cost.append(pic('Divine Orb', 'px-xs') || sy('coin'), costTxt(c)); cost.title = c.how; if (sb && c.div > sb) cost.classList.add('gt-over'); } else cost.append(d.cost === 'Free' ? sy('ok') : sy('gem'), d.cost); }
  g.append(cost); b.append(g);
  if (d.unsure) { const x = make('p', 'upc-l sure-l'); x.append(make('b', null, 'Unsure: '), d.unsure); b.append(x); }
  if (d.why || d.tradeoff) b.append(make('p', 'upc-l', firstSentence(d.why || d.tradeoff)));
  if (d.get) { const x = make('p', 'upc-l upc-get'); x.append(make('b', null, 'Getting it: '), d.get); b.append(x); }
  const lk = [1, 2, 3].filter((n) => safeTradeUrl(d['link' + n + '_url']));
  const act = make('div', 'upc-a');
  lk.forEach((n) => { const a = make('a', 'pg-btn upc-link'); a.href = capUrl(d['link' + n + '_url']); a.target = '_blank'; a.rel = 'noopener'; a.append(sy('search'), n === 1 ? 'Search trade' : /^looser/i.test(d['link' + n + '_label'] || '') ? 'Looser search' : 'Search ' + n); a.title = d['link' + n + '_label'] || 'Trade search'; act.append(a); });
  if (o.actions) o.actions(act);
  b.append(act);
  const more = make('details', 'upc-more'); const ms = make('summary'), pts = d.cost === 'Points'; ms.append(sy(d.tradeoff ? 'scales' : 'info'), d.tradeoff ? (pts ? 'Trade-off and points' : 'Trade-off') : pts ? 'Points' : 'More'); more.append(ms);
  [['Trade-off', d.tradeoff], ['Why', d.why], ['Points', d.cost === 'Points' ? d.pay || pointsSource(d) || 'the analysis did not say which points pay for this. Analyse again to get it.' : '']].forEach(([k, v]) => { if (v && (k !== 'Why' || firstSentence(v) !== String(v).trim())) { const x = make('p'); x.append(make('b', null, k + ': '), v); more.append(x); } });
  if (d.alone && !window.guideCard) more.append(make('p', null, 'Only Path of Building backs this: nobody has read the passive trees of this league\u2019s top players of this build yet.'));
  if (d.detail) more.append(make('p', null, d.detail));
  if (lk.length) more.append(make('p', 'pg-note', 'Search: ' + lk.map((n) => d['link' + n + '_label']).filter(Boolean).join('; ')));
  { const uc = uniqChips(d, [d.upgrade, d.detail, d.why, d.tradeoff]); if (uc) more.append(uc); }
  if (d.confidence && !window.guideCard) more.append(make('p', 'pg-note', 'Evidence: ' + evidenceOf(d)));
  card.append(b); if (window.guideCard) window.guideCard(d, card, g, more);   // how sure, and how to do it (guide.js)
  b.append(more); return card;
}

// ---------- symbols for named stats
const STAT_SYM = [[/fire/, 'fire', 'fire'], [/cold/, 'cold', 'cold'], [/lightning/, 'bolt', 'light'], [/chaos/, 'chaos', 'chaos'], [/phys/, 'burst', 'phys'], [/strength/, 'str', 'str'], [/dexterity/, 'dex', 'dex'], [/intelligence/, 'int', 'int'], [/spirit/, 'spirit', 'spirit'], [/energy shield/, 'es', 'es'], [/mana/, 'drop', 'mana'], [/life|regen/, 'heart', 'life'], [/armour/, 'shield', ''], [/evasion|evade|deflect/, 'wind', ''], [/quest/, 'flag', ''], [/passive|point/, 'tree', ''], [/move/, 'boots', ''], [/crit/, 'target', ''], [/uses|speed/, 'clock', ''], [/dps|damage|sheet/, 'swords', ''], [/charm/, 'charm', ''], [/flask/, 'flask', '']];
function statSym(name, cls) { const t = String(name || '').toLowerCase(), h = STAT_SYM.find(([re]) => re.test(t)); return h ? sy(h[1], (h[2] ? 'c-' + h[2] : '') + (cls ? ' ' + cls : '')) : null; }
