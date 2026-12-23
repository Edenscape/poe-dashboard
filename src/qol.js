/* ===================== Quality of life: shortcuts, paste anywhere, toasts, what's new =====================
   Added 21 Dec 2026. Everything here listens and sets values, hidden and focus; the words it shows are drawings
   (toast, new_badge) or static HTML (the shortcuts card), per the page's one-writer rule. */

// ----- toast: one short line at the bottom of the screen, gone after a few seconds
let toastMsg = '', toastTimer = null;
function toast(msg) {
  toastMsg = msg || '';
  dash.draw('toast');
  clearTimeout(toastTimer);
  if (toastMsg) toastTimer = setTimeout(() => { toastMsg = ''; dash.draw('toast'); }, 4200);
}
dash.draw('toast', (el) => {
  el.textContent = toastMsg;
  el.classList.toggle('on', !!toastMsg);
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
  const cur = activeChar();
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
  if (latest > lastLogSeen()) saveSettings({ log_seen: latest }).then(() => dash.draw('new_badge'));
}));
// first visit: start counting from now, so the badge only ever shows what is new to you
let qolSeeded = false;
dash.onData(() => {
  const st = dash.data('settings');
  if (st.status !== 'ok' || lastLogSeen() || qolSeeded) return;
  qolSeeded = true;
  saveSettings({ log_seen: new Date().toISOString() });
});

// ----- "Craft this": open the crafting advisor on a white base of the slot's item with the upgrade's mods as targets
const GEAR_SLOT = /^(helmet|body armour|gloves|boots|amulet|ring ?\d?|belt|weapon ?\d?.*|offhand|shield|quiver|focus)$/i;
function isGearRow(d) { return d && (d.cost === 'Gear' || d.cost === 'Cheap') && GEAR_SLOT.test(String(d.slot || '').trim()); }
async function craftThis(d) {
  const M = metaRow();
  if (!M) return;
  let base = null, ilvl = null;
  try {
    let c = profileCache[M.id];
    if ((!c || !c.P || c.code !== M.code) && M.code) { const xml = await decodeBuild(M.code); c = profileCache[M.id] = { code: M.code, P: parseProfile(xml) }; }
    const it = c && c.P && c.P.items[d.slot];
    if (it) base = it.rarity === 'rare' || it.rarity === 'unique' ? it.base : it.name;
  } catch (e) { base = null; }
  showView('craft');
  let host = null;
  for (let i = 0; i < 60 && !(host && host.__crLoad); i++) { await new Promise((r) => setTimeout(r, 100)); host = document.querySelector('#craft .cr'); }
  if (!host || !host.__crLoad) { toast('The crafting advisor did not open. Try again.'); return; }
  const msg = await host.__crLoad({ char: M.id, rank: d.rank, base, slot: d.slot, ilvl });
  toast(msg || 'Crafting ' + d.slot + ' from a white ' + (base || 'base') + '.');
}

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
        const bits = [['Boss DPS', pct(p0.sus_dps, p1.sus_dps)], ['EHP', pct(p0.ehp, p1.ehp)], ['Largest physical hit', pct(p0.phys, p1.phys)]].filter((b) => b[1] != null);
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

// ----- Unique prices (poe.ninja, the uniq_prices dataset): shown beside any unique a row names, and on unique gear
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
  const U = uniqMap(); if (!U || !(name in U.m)) return null;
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
  const own = uniquesIn(d && d.upgrade);
  const U = uniqMap();
  const g = d && typeof d.gain_map === 'number' ? d.gain_map : null;
  if (own.length === 1 && g != null && g > 0 && U.m[own[0]] > 0) {
    const per = g / Math.max(U.m[own[0]], 0.01);
    box.append(make('span', 'nj-uqper', (per >= 100 ? '>100' : per.toFixed(per < 10 ? 1 : 0)) + '% per divine'));
  }
  return box.childNodes.length ? box : null;
}

// ----- Arrange the Overview tab: hide sections or move them, per character (saved in your settings)
const OV_SECS = [['sec-glance', 'At a glance'], ['kpis', 'Headline numbers'], ['sec-nextup', 'Next upgrades'], ['sec-drop', 'Found a drop?'], ['sec-progress', 'Progress'], ['sec-checks', 'Checks']];
function ovLayout() {
  const c = charSet() || {};
  const hide = Array.isArray(c.ov_hide) ? c.ov_hide : [];
  const known = OV_SECS.map((x) => x[0]);
  let order = Array.isArray(c.ov_order) ? c.ov_order.filter((x) => known.indexOf(x) >= 0) : [];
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
  tail.forEach((el) => { if (L.custom && !OV_SECS.some(([id]) => id === el.id)) el.style.order = '100'; else if (!L.custom && !OV_SECS.some(([id]) => id === el.id)) el.style.order = ''; });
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
function costOf(d) {
  if (d.cost === 'Free' || d.cost === 'Points' || d.cost === 'Gems' || d.cost === 'Spirit') return { div: 0, how: 'free' };
  const U = uniqMap(), own = uniquesIn(d.upgrade);
  if (U && own.length === 1 && own[0] in U.m) return { div: U.m[own[0]], how: own[0] + ' on poe.ninja' };
  const caps = [1, 2, 3].map((i) => capOf(d['link' + i + '_url'])).filter((v) => v != null);
  if (caps.length) return { div: Math.min(...caps), how: 'price cap of its trade search' };
  return null;
}
dash.draw('value_chart', (el) => {
  const r = rowsOf('c_upgrades');
  el.replaceChildren();
  if (!r) { el.textContent = '\u2014'; return; }
  const pts = r.filter((d) => !isTreeUp(d) && d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep').map((d) => {
    const c = costOf(d); if (!c) return null;
    const dps = typeof d.gain_map === 'number' ? d.gain_map : null, ehp = typeof d.gain_ehp === 'number' ? d.gain_ehp : null;
    const y = dps != null && dps > 0 ? dps : ehp != null && ehp > 0 ? ehp : null;
    if (y == null) return null;
    return { d, x: c.div, how: c.how, y, kind: dps != null && dps > 0 ? 'DPS' : 'EHP' };
  }).filter(Boolean);
  if (!pts.length) { el.append(make('p', 'pg-note', 'No upgrade has both a measured gain and a cost to place yet.')); return; }
  const W = Math.max(280, el.clientWidth || 600), H = 240, m = { l: 44, r: 22, t: 20, b: 36 };
  const x = d3.scaleSymlog().constant(1).domain([0, Math.max(1, d3.max(pts, (p) => p.x)) * 1.1]).range([m.l + 22, W - m.r]);
  const y = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.y) * 1.12]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('width', '100%').attr('class', 'nj-vsvg').attr('role', 'img').attr('aria-label', 'Upgrades by cost and gain');
  const xt = [0, 1, 2, 5, 10, 20, 50, 100, 200].filter((v) => v <= x.domain()[1]);
  svg.append('g').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickValues(xt).tickFormat((v) => v === 0 ? 'free' : v + ' div')).attr('class', 'nj-vax');
  svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickFormat((v) => '+' + v + '%')).attr('class', 'nj-vax');
  const tip = d3.select(el).append('div').attr('class', 'nj-vtip').style('opacity', 0);
  const g = svg.append('g').selectAll('g').data(pts).join('g').attr('transform', (p) => 'translate(' + x(p.x) + ',' + y(p.y) + ')').attr('class', 'nj-vpt');
  if (picsOn()) {
    g.append('foreignObject').attr('x', -16).attr('y', -16).attr('width', 32).attr('height', 32).each(function (p) { this.append(rowPic(p.d, 'nj-vpic nj-v' + p.kind.toLowerCase())); });
  } else {
  g.append('circle').attr('r', 9).attr('class', (p) => 'nj-vdot nj-v' + p.kind.toLowerCase());
  g.append('text').attr('text-anchor', 'middle').attr('dy', '0.35em').attr('class', (p) => 'nj-vlbl nj-v' + p.kind.toLowerCase()).text((p) => p.d.rank);
  }
  g.on('mouseenter focus', (ev, p) => {
    tip.text('#' + p.d.rank + ' ' + p.d.upgrade + ': +' + p.y.toFixed(1) + '% ' + p.kind + (p.x ? ', ' + (p.x < 10 ? p.x.toFixed(2).replace(/\.?0+$/, '') : Math.round(p.x)) + ' div (' + p.how + ')' : ', free'));
    const bx = el.getBoundingClientRect(), cx = ev.clientX - bx.left, cy = ev.clientY - bx.top;
    tip.style('opacity', 1).style('left', Math.min(Math.max(cx - 100, 0), bx.width - 220) + 'px').style('top', Math.max(cy - 58, 0) + 'px');
  }).on('mouseleave blur', () => tip.style('opacity', 0)).attr('tabindex', 0);
});
