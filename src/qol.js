/* ===================== Quality of life: shortcuts, paste anywhere, toasts, what's new =====================
   Added 21 Dec 2026. Everything here listens and sets values, hidden and focus; the words it shows are drawings
   (toast, new_badge) or static HTML (the shortcuts card), per the page's one-writer rule. */

// ----- toast: one short line at the bottom of the screen, gone after a few seconds
let toastMsg = '', toastTimer = null, toastAct = null;
// act: { label, run } adds one button to the line (Undo), and the line then stays a little longer
function toast(msg, act) {
  toastMsg = msg || ''; toastAct = toastMsg && act && act.run ? act : null;
  dash.draw('toast');
  clearTimeout(toastTimer);
  if (toastMsg) toastTimer = setTimeout(() => { toastMsg = ''; toastAct = null; dash.draw('toast'); }, toastAct ? 7000 : 4200);
}
dash.draw('toast', (el) => {
  el.textContent = toastMsg;
  if (toastAct) {
    const a = toastAct, b = make('button', 'nj-toastbtn', a.label || 'Undo'); b.type = 'button';
    b.addEventListener('click', () => { toast(''); a.run(); });
    el.append(b);
  }
  el.classList.toggle('on', !!toastMsg); el.classList.toggle('act', !!toastAct);
});

// ----- keyboard shortcuts
function typingIn(t) {
  if (!t || !t.closest) return false;
  if (t.isContentEditable) return true;
  const tag = (t.tagName || '').toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input') return !/^(checkbox|radio|button|submit|reset|range|color|file)$/i.test(t.type || '');
  return false;
}
function keysOpen(on) {
  document.querySelectorAll('#keys-help').forEach((k) => { k.hidden = !on; });
  if (on) document.querySelectorAll('#keys-close').forEach((b) => b.focus());
}
function clickFirst(sel) {
  const b = Array.from(document.querySelectorAll(sel)).find((x) => !x.disabled && x.offsetParent !== null);
  if (b) { b.click(); return true; }
  return false;
}
function rosterIds() {
  const r = rowsOf('roster') || [];
  return r.map((x) => (x.id === 'main' ? null : x.id)).filter((x, i, a) => a.indexOf(x) === i);
}
function stepChar(k) {
  const ids = rosterIds();
  if (ids.length < 2) { toast('Only one character on your list.'); return; }
  const cur = VIEW === 'basic' ? basicId : activeChar();
  let i = ids.indexOf(cur); if (i < 0) i = 0;
  const next = ids[(i + k + ids.length) % ids.length];
  const onTab = TABS.find((b) => b.classList.contains('on'));
  openChar(next);
  if (onTab) selectTab(onTab.dataset.tab);  // keep the tab you were on
  const r = (rowsOf('roster') || []).find((x) => (x.id === 'main' ? null : x.id) === next);
  toast('Now showing ' + ((r && r.name) || 'the next character') + '.');
}
function focusFind() {
  if (VIEW === 'craft') { const t = document.getElementById('item-text'); if (t) { t.focus(); t.select && t.select(); return true; } }
  if (VIEW === 'char') {
    const on = TABS.find((b) => b.classList.contains('on'));
    const id = on ? on.dataset.tab : '';
    const f = document.getElementById(id === 'tree' ? 'tm-find' : id === 'health' ? 'cfg-find' : '');
    if (f) { f.focus(); f.select && f.select(); return true; }
  }
  if (VIEW === 'home') { openAdd(); const t = document.getElementById('up-code'); if (t) { t.focus(); return true; } }
  return false;
}
document.addEventListener('keydown', (e) => {
  // Ctrl/Cmd+Enter in the crafting advisor plans the craft, even from inside the item box
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && VIEW === 'craft') { if (clickFirst('#btn-plan')) { e.preventDefault(); return; } }
  if (e.key === 'Escape') {
    const k = document.getElementById('keys-help');
    if (k && !k.hidden) { keysOpen(false); e.preventDefault(); return; }
    const code = document.getElementById('sec-code');
    if (code && !code.hidden && VIEW === 'char') { code.hidden = true; e.preventDefault(); return; }
    const add = document.getElementById('add-panel');
    if (add && !add.hidden && VIEW === 'home') { closeAdd(); e.preventDefault(); return; }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typingIn(e.target)) return;
  const k = e.key;
  let done = true;
  if (k === '?') keysOpen(document.getElementById('keys-help') ? document.getElementById('keys-help').hidden : false);
  else if (k === 'h') showView('home');
  else if (k === 'c') showView('craft');
  else if (k === 's' || k === ',') showView('settings');
  else if (k === '/') done = focusFind();
  else if (k === 'r') done = clickFirst('.nj-view.on .nj-refresh');
  else if (VIEW === 'char' && /^[1-9]$/.test(k) && TABS[+k - 1]) { selectTab(TABS[+k - 1].dataset.tab); TABS[+k - 1].focus(); }
  else if (VIEW === 'char' && (k === '[' || k === ']')) stepChar(k === ']' ? 1 : -1);
  else if (VIEW === 'char' && k === 'a') { done = clickFirst('#char-analyse'); if (done) toast('Analyse pressed.'); }
  else if (VIEW === 'char' && k === 'u') { done = clickFirst('#code-open'); if (done) setTimeout(() => { const t = document.getElementById('code-in'); if (t) t.focus(); }, 30); }
  else if (k === 't') { window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else done = false;
  if (done) e.preventDefault();
});
document.querySelectorAll('#keys-close').forEach((b) => b.addEventListener('click', () => keysOpen(false)));
document.querySelectorAll('#keys-open').forEach((b) => b.addEventListener('click', () => keysOpen(true)));
document.querySelectorAll('#keys-help').forEach((k) => k.addEventListener('click', (e) => { if (e.target === k) keysOpen(false); }));

// ----- paste anywhere: a build code or an item, pasted with nothing selected, goes where it belongs
function looksLikeCode(t) {
  const s = String(t || '').trim();
  if (/^<\?xml|^<PathOfBuilding/i.test(s)) return true;
  if (/^https?:\/\/(pobb\.in|poe\.ninja|pastebin\.com)\//i.test(s)) return false;  // links: not read here
  return s.length >= 200 && /^[A-Za-z0-9_\-+/=\s]+$/.test(s) && !/\s{2,}/.test(s.replace(/\n/g, ''));
}
function looksLikeItem(t) {
  const s = String(t || '');
  return /^\s*(Item Class:|Rarity:)/m.test(s) && /\n--------\n|\r\n--------\r\n/.test(s);
}
document.addEventListener('paste', (e) => {
  if (typingIn(e.target)) return;
  const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
  if (!t.trim()) return;
  if (looksLikeItem(t)) {
    e.preventDefault();
    showView('craft');
    setTimeout(() => {
      const ta = document.getElementById('item-text');
      if (!ta) return;
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      toast('Item pasted into the crafting advisor.');
    }, 40);
    return;
  }
  if (!looksLikeCode(t)) return;
  e.preventDefault();
  if (VIEW === 'char') {
    document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; });
    const ta = document.getElementById('code-in');
    if (ta) { ta.value = t.trim(); ta.focus(); ta.scrollIntoView && ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    toast('Build code pasted. Press Save code, or Save and analyse.');
  } else {
    showView('home'); openAdd();
    const ta = document.getElementById('up-code');
    if (ta) { ta.value = t.trim(); ta.dispatchEvent(new Event('paste', { bubbles: true })); ta.focus(); }
    toast('Build code pasted into Add a character.');
  }
});

// ----- copy a trade link (in the upgrade table): for another computer or a friend
function copyText(txt, okMsg) {
  try {
    navigator.clipboard.writeText(txt).then(() => toast(okMsg || 'Copied.'), () => toast('Copying was blocked by the browser.'));
  } catch (e) { toast('Copying was blocked by the browser.'); }
}

// ----- what's new: tool updates logged since you last opened the change log
function lastLogSeen() { const v = settingsNow().log_seen; return typeof v === 'string' ? v : ''; }
function newLogRows() {
  const r = typeof logRows === 'function' ? logRows() : null;
  if (!r) return [];
  const seen = lastLogSeen();
  if (!seen) return [];
  return r.filter((x) => x.area !== 'Note' && String(x.at) > seen);
}
dash.draw('new_badge', (el) => {
  el.replaceChildren();
  const n = newLogRows().length;
  if (!n) return;
  const b = make('button', 'nj-newbadge', n + ' new update' + (n === 1 ? '' : 's'));
  b.type = 'button';
  b.title = 'Tool updates since you last opened the change log';
  b.addEventListener('click', () => {
    showView('settings');
    setTimeout(() => { const d = document.getElementById('changelog'); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, 40);
  });
  el.append(b);
});
document.querySelectorAll('#changelog').forEach((d) => d.addEventListener('toggle', () => {
  if (!d.open) return;
  const r = typeof logRows === 'function' ? logRows() : null;
  const latest = r && r[0] ? String(r[0].at) : new Date().toISOString();
  if (latest > lastLogSeen()) quietly(saveSettings({ log_seen: latest })).then(() => dash.draw('new_badge'));
}));
// first visit: start counting from now, so the badge only ever shows what is new to you
let qolSeeded = false;
dash.onData(() => {
  const st = dash.data('settings');
  if (st.status !== 'ok' || lastLogSeen() || qolSeeded) return;
  qolSeeded = true;
  quietly(saveSettings({ log_seen: new Date().toISOString() }));
});

// ----- "Craft this": open the crafting advisor on a white base of the slot's item with the upgrade's mods as targets
const GEAR_SLOT = /^(helmet|body armour|gloves|boots|amulet|ring ?\d?|belt|weapon ?\d?.*|offhand|shield|quiver|focus)$/i;
function isGearRow(d) { return d && (d.cost === 'Gear' || d.cost === 'Cheap') && GEAR_SLOT.test(String(d.slot || '').trim()); }
/** the base worn in a slot, from the build code; null when it cannot be read */
async function slotBase(slot) {
  const M = metaRow(); if (!M) return null;
  try {
    let c = profileCache[M.id];
    if ((!c || !c.P || c.code !== M.code) && M.code) { const xml = await decodeBuild(M.code); c = profileCache[M.id] = { code: M.code, P: parseProfile(xml) }; }
    const it = c && c.P && c.P.items[slot];
    return it ? (it.rarity === 'rare' || it.rarity === 'unique' ? it.base : it.name) || null : null;
  } catch (e) { return null; }
}
async function craftThis(d) {
  const M = metaRow();
  if (!M) return;
  const base = await slotBase(d.slot), ilvl = null;
  showView('craft');
  let host = null;
  for (let i = 0; i < 60 && !(host && host.__crLoad); i++) { await new Promise((r) => setTimeout(r, 100)); host = document.querySelector('#craft .cr'); }
  if (!host || !host.__crLoad) { toast('The crafting advisor did not open. Try again.'); return; }
  const msg = await host.__crLoad({ char: M.id, rank: d.rank, base, slot: d.slot, ilvl });
  toast(msg || 'Crafting ' + d.slot + ' from a white ' + (base || 'base') + '.');
}

// ----- Unique prices (poe.ninja, the uniq_prices dataset): shown beside any unique a row names, and on unique gear
// their lines are random: the price list has the cheapest one going, not one with the lines you want, so that price must not decide a best buy
const LUCKY = new Set(['Megalomaniac', 'Prism of Belief', 'Heart of the Well', 'From Nothing', 'Against the Darkness', 'Controlled Metamorphosis']);
const UQ_STOP = new Set(['Voices', 'Duality', 'Penance', 'Redemption', 'Opportunity', 'Ingenuity', 'Perfidy', 'Elysium', 'Nightfall', 'Reverie', 'Benevolence', 'Pragmatism', 'Periphery', 'Riptide', 'Earthbound', 'Nocturne', 'Killjoy', 'Deathblow', 'Wanderlust', 'Innsmouth', 'Briarpatch', 'Megalomaniac', 'From Nothing', 'Original Sin', 'Double Vision', 'Seeing Stars', 'Idle Hands', 'Death Rush', 'The Anvil', 'Bonemeld']);
let UQ = null;
function uniqMap() {
  const d = dash.data('uniq_prices');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  // Lineage support gems are priced the same way (their own dataset, from poe.ninja's exchange)
  let lin = null; try { const l = dash.data('lineage_prices'); lin = l && l.status === 'ok' && Array.isArray(l.data) ? l.data : null; } catch (e) { lin = null; }
  if (UQ && UQ.src === d.data && UQ.lin === lin) return UQ;
  const m = {}, gem = {};
  d.data.forEach((r) => { const v = Number(r && r.div); if (r && r.name && isFinite(v)) m[r.name] = v; });
  (lin || []).forEach((r) => { const v = Number(r && r.div); if (r && r.name && isFinite(v)) { m[r.name] = v; gem[r.name] = true; } });
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = Object.keys(m).filter((n) => !UQ_STOP.has(n) && n.length > 3).sort((a, b) => b.length - a.length);
  UQ = { src: d.data, lin, gem, m, rx: names.length ? new RegExp('(?:^|[^A-Za-z\'\u00C0-\u024F])(' + names.map(esc).join('|') + ')(?![A-Za-z])', 'g') : null };
  return UQ;
}
function uniquesIn(text) {
  const U = uniqMap();
  if (!U || !U.rx || !text) return [];
  const out = [];
  String(text).replace(U.rx, (all, n) => { if (out.indexOf(n) < 0) out.push(n); return all; });
  return out;
}
function priceChip(name) {
  const U = uniqMap(); if (!U || !(name in U.m) || (VIEW === 'char' && noTrade())) return null;
  const c = make('span', 'nj-uqp');
  const isGem = !!(U.gem && U.gem[name]);
  c.title = isGem ? 'poe.ninja price of the Lineage support gem ' + name : 'poe.ninja price of ' + name + ' (the most-listed version)';
  const v = make('b', null, String(U.m[name]));
  v.dataset.source = isGem ? 'lineage_prices' : 'uniq_prices'; v.dataset.field = 'div'; v.dataset.where = 'name=' + encodeURIComponent(name).replace(/%20/g, ' ');
  c.append(name + ' ', v, ' div');
  return c;
}
/** Price chips for the uniques a row names, plus "% per divine" when the upgrade itself is one priced unique. */
function uniqChips(d, texts) {
  const names = uniquesIn(texts.filter(Boolean).join(' \n '));
  if (!names.length) return null;
  const box = make('div', 'nj-uqrow');
  names.slice(0, 4).forEach((n) => { const c = priceChip(n); if (c) box.append(c); });
  const own = buyIn(d);
  const U = uniqMap();
  const g = d && typeof d.gain_map === 'number' ? d.gain_map : null;
  if (!noTrade() && own.length === 1 && g != null && g > 0 && U.m[own[0]] > 0 && !LUCKY.has(own[0])) {
    const per = g / Math.max(U.m[own[0]], 0.01);
    box.append(make('span', 'nj-uqper', (per >= 100 ? '>100' : per.toFixed(per < 10 ? 1 : 0)) + '% per divine'));
  }
  return box.childNodes.length ? box : null;
}

// ----- Arrange the Overview tab: hide sections or move them, per character (saved in your settings)
const OV_SECS = [['sec-coach', 'Where the build stands'], ['sec-steps', 'Everything else'], ['sec-figs', 'Figures'], ['sec-mapping', 'Mapping score'], ['sec-waystones', 'Waystones to skip'], ['sec-breaks', 'Breakpoints'], ['sec-progress', 'Progress'], ['sec-checks', 'Checks'], ['sec-boss', 'Boss fights'], ['sec-carries', 'What carries the build']];
const OV_WAS = { kpis: 'sec-figs', 'sec-glance': 'sec-coach', 'sec-nextup': 'sec-steps' }, ovId = (x) => OV_WAS[x] || x;   // what these were called before 29 Dec 2026
function ovLayout() {
  const c = charSet() || {};
  const hide = Array.isArray(c.ov_hide) ? c.ov_hide.map(ovId) : [];
  const known = OV_SECS.map((x) => x[0]);
  let order = Array.isArray(c.ov_order) ? c.ov_order.map(ovId).filter((x) => known.indexOf(x) >= 0) : [];
  known.forEach((x) => { if (order.indexOf(x) < 0) order.push(x); });
  return { hide, order, custom: Array.isArray(c.ov_order) && c.ov_order.length > 0 };
}
function applyOvLayout() {
  const L = ovLayout();
  const tab = document.querySelector('.nj-tab[data-tab="overview"]');
  if (tab) tab.classList.toggle('nj-ordered', L.custom);
  OV_SECS.forEach(([id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('nj-userhide', L.hide.indexOf(id) >= 0);
    el.style.order = L.custom ? String(L.order.indexOf(id) + 1) : '';
  });
  const tail = document.querySelectorAll('.nj-tab[data-tab="overview"] > *');
  tail.forEach((el) => { if (el.id === 'sec-lead') el.style.order = ''; /* the next step stays on top */ else if (L.custom && !OV_SECS.some(([id]) => id === el.id)) el.style.order = '100'; else if (!L.custom && !OV_SECS.some(([id]) => id === el.id)) el.style.order = ''; });
}
dash.onData(applyOvLayout);
let ovMsg = '';
async function saveOv(patch) {
  try { await saveChar(patch); ovMsg = ''; } catch (e) { ovMsg = 'Not saved: ' + ((e && e.message) || 'unknown error'); }
  applyOvLayout(); dash.draw('ov_custom');
}
dash.draw('ov_custom', (box) => {
  box.replaceChildren();
  const L = ovLayout();
  const ul = make('ul', 'nj-ovlist');
  L.order.forEach((id, i) => {
    const label = (OV_SECS.find((x) => x[0] === id) || [id, id])[1];
    const li = make('li', 'nj-ovrow');
    const lab = make('label', 'nj-ovname');
    const cb = make('input'); cb.type = 'checkbox'; cb.checked = L.hide.indexOf(id) < 0;
    cb.addEventListener('change', () => { const h = L.hide.filter((x) => x !== id); if (!cb.checked) h.push(id); saveOv({ ov_hide: h.length ? h : null }); });
    lab.append(cb, ' ' + label);
    const mv = (k) => { const o = L.order.slice(); const j = i + k; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; saveOv({ ov_order: o }); };
    const up = make('button', 'nj-ovmv', '\u2191'); up.type = 'button'; up.disabled = i === 0; up.setAttribute('aria-label', 'Move ' + label + ' up'); up.addEventListener('click', () => mv(-1));
    const dn = make('button', 'nj-ovmv', '\u2193'); dn.type = 'button'; dn.disabled = i === L.order.length - 1; dn.setAttribute('aria-label', 'Move ' + label + ' down'); dn.addEventListener('click', () => mv(1));
    li.append(lab, up, dn);
    ul.append(li);
  });
  box.append(ul);
  const rs = make('button', 'pg-btn', 'Back to the standard layout'); rs.type = 'button';
  rs.disabled = !L.custom && !L.hide.length;
  rs.addEventListener('click', () => saveOv({ ov_hide: null, ov_order: null }));
  box.append(rs);
  if (ovMsg) box.append(make('p', 'pg-err', ovMsg));
});

// ----- Gain against cost: every upgrade as a dot (cost in divines, gain in %), to spot cheap big wins
function capOf(url) {
  try { const q = JSON.parse(new URL(url).searchParams.get('q')); const p = q.query.filters.trade_filters.filters.price; return p && p.max != null ? Number(p.max) : null; } catch (e) { return null; }
}
// the unique or Lineage gem an upgrade asks you to buy: what it names before "in place of ..." and the like
function buyIn(d) {
  const t = String((d && d.upgrade) || '').split(/ (?:in place of|instead of|over|replacing|for your|to replace) /i)[0], U = uniqMap(), n = uniquesIn(t);
  const first = t.split(/[,:(]/)[0].trim(); // a name that is also an ordinary word counts when it is the whole title
  return n.length ? n : U && first in U.m ? [first] : [];
}
// gain per divine to rank buys by: anything under 2% of the budget counts as that much, or a 0.01 div unique with a small gain beats everything
const perDiv = (gain, div, bud) => gain / Math.max(div, bud * 0.02, 0.01);
// a price you typed under Best buys. Saved by the upgrade's own words, so it cannot land on another idea after the next analysis
const buyKey = (d) => 'b:' + charKey() + ':' + fnv(gotKey(d));
// real: a price someone asks today (poe.ninja, refreshed nightly). Without it the number is only the cap on the row's search.
function costOf(d) {
  if (noTrade()) return FREE_COST[d.cost] ? { div: 0, real: false, how: 'free' } : { div: 0, real: false, find: true, how: 'found or crafted, as you do not trade' };
  const seen = FREE_COST[d.cost] && d.cost !== 'Gems' ? 0 : priceMap()[buyKey(d)]; if (seen) return { div: seen, real: true, typed: true, how: 'the price you typed' };
  const U = uniqMap(), own = d.cost === 'Points' || d.cost === 'Free' || d.cost === 'Spirit' ? [] : buyIn(d);
  if (U && own.length === 1 && own[0] in U.m && !LUCKY.has(own[0]) && (d.cost !== 'Gems' || (U.gem && U.gem[own[0]]))) return { div: U.m[own[0]], real: true, how: own[0] + ' on poe.ninja, refreshed nightly' };
  if (d.cost === 'Free' || d.cost === 'Points' || d.cost === 'Gems' || d.cost === 'Spirit') return { div: 0, how: 'free' };
  const caps = [1, 2, 3].map((i) => capOf(d['link' + i + '_url'])).filter((v) => v != null);
  if (caps.length) return { div: Math.min(...caps), how: 'the most its trade search will show, not a price: rare items have no price feed, so check the search' };
  return null;
}
const divTxt = (v) => (v < 0.01 ? 'under 0.01' : fmtDiv(v)) + ' div';
const costTxt = (c) => (!c ? '' : c.find ? 'find or craft' : c.real ? divTxt(c.div) : c.div ? 'check price, max ' + divTxt(c.div) : 'free'); // rare gear has no price feed: the number is only where its search stops
// what the numbers of a row rest on, with the price part brought up to date
function evidenceOf(d) {
  const e = String(d.confidence || '').replace(/,? ?price unchecked/i, ''), c = d.cost === 'Gear' || d.cost === 'Cheap' || d.cost === 'Gems' ? costOf(d) : null;
  if (!c || (!c.div && !c.real)) return d.confidence;
  return e + (e ? '. ' : '') + (c.real ? 'Price: ' + divTxt(c.div) + ', ' + c.how : 'Price not checked: ' + fmtDiv(c.div) + ' div is only the search limit');
}
