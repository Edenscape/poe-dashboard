// ===== The desk: the menu, Home and the point to spend (1 Jan 2027). The owner's redesign, picked on a canvas =====
// ----- A point to spend. The game shows a plus in a gold ring for one, so this does too: on the menu, on the character's card and on the tree
const PT_SVG = '<svg viewBox="-14 -14 28 28" focusable="false" aria-hidden="true"><circle r="10" stroke-width="2.2" style="fill:var(--gold-bg);stroke:var(--gold)"/><path d="M0-5.200V5.200M-5.200 0H5.200" stroke-width="2.800" stroke-linecap="round" style="stroke:var(--gold)"/><path d="M0-13.500l2 2.300L0-9l-2-2.200zM0 13.500l2-2.300L0 9l-2 2.200zM-13.500 0l2.300 2L-9 0l-2.200-2zM13.500 0l-2.300 2L9 0l2.200-2z" style="fill:var(--gold)"/></svg>';
function ptMark(cls) { const s = make('span', 'dkpt' + (cls ? ' ' + cls : '')); s.innerHTML = PT_SVG; s.setAttribute('aria-hidden', 'true'); return s; }
/** passive points this character has and has not used, from its last analysis: a level gives one and the campaign 24. Nothing is said while its code is newer than the analysis,
    or below level 65, where the campaign may not be finished */
function sparePts(c) {
  if (!c || c.changed || c.sample || !(Number(c.level) >= 65)) return 0;
  const u = c.id === 'main' ? (rowsOf('maindoc') || [])[0] : (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === c.id), a = u && asObj(u.analysis), D = a && asObj(a.detail), T = D && asObj(D.tree), p = T && Array.isArray(T.rows) && T.rows.find((r) => r.kind === 'pool'), n = p ? Number(c.level) - 1 + 24 - Number(p.points) : 0;
  return n > 0 && n <= 30 ? n : 0;
}
window.sparePts = sparePts;
const ptWord = (n) => n + (n === 1 ? ' point' : ' points');

// ----- The next point on the tree: what it goes towards, and the way there on the map (treemap.js draws the marks)
function ptNext() { try { const x = rowsOf('c_upgrades') ? levelUps().find((y) => !y.jewel) : null, L = x && x.d.nodes && Array.isArray(x.d.nodes.add) ? x.d.nodes.add.map(Number) : []; return L.length ? { x, L } : null; } catch (e) { return null; } }
window.ptNodes = () => { if (TM.plan === 'try' || TM.view !== 'tree') return []; const p = ptNext(); if (!p) return []; const T = new Map((rowsOf('c_treemap') || []).map((r) => [Number(r.id), r])); return p.L.filter((i) => T.has(i) && !T.get(i).taken); };
dash.draw('tree_pt', (el) => {
  el.replaceChildren(); const p = ptNext(), c = (rowsOf('roster') || []).find((r) => r.id === charKey()), L = p ? window.ptNodes() : []; if (!p || !L.length) return;
  const n = sparePts(c), b = make('button', 'co-lb', 'Show'), t = make('span', 'tp-t'); b.type = 'button'; b.setAttribute('aria-label', 'Show the way to ' + upLvName(p.x) + ' on the map');
  t.append(make('b', null, upLvName(p.x)), make('small', null, (n ? ptWord(n) + ' to spend now' : 'At level ' + p.x.from) + (L.length > 1 ? ', ' + L.length + ' points in all' : '')));
  b.addEventListener('click', () => { TM.view = 'tree'; TM.show = 'all'; TM.cmd = 'near'; TM.near = L; tmSync(); tmDraw(); }); el.append(ptMark(), t, make('b', 'tp-g', upLvGain(p.x)), b);
});

// ----- The menu. Build, Skills and Tree open the character used last
const DESK_TAB = { build: 'overview', skills: 'skills', tree: 'tree' };
function deskGo(k) {
  const id = VIEW === 'char' ? charKey() : (heroChar() || {}).id, r = (rowsOf('roster') || []).find((c) => c.id === id); if (!r) { showView('home'); openAdd(); return; }
  if (VIEW !== 'char') { if (r.id !== 'main' && !r.has_detail) { openSaved(r.id); return; } openChar(r.id === 'main' ? null : r.id); }
  selectTab(DESK_TAB[k]);
}
document.querySelectorAll('[data-desk]').forEach((b) => b.addEventListener('click', () => deskGo(b.dataset.desk)));
/** which of the menu's pages is open. A character's pages are Build, but for its skills and its tree */
function deskMark() {
  const v = typeof VIEW === 'string' ? VIEW : 'home', on = document.querySelector('#view-char .nj-tabbtn.on'), t = on ? on.dataset.tab : '', at = v === 'char' ? (t === 'skills' || t === 'tree' ? t : 'build') : v === 'basic' ? 'build' : v === 'level' ? 'home' : v;
  document.querySelectorAll('.gn-b').forEach((b) => { if ((b.dataset.go || b.dataset.desk) === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
window.deskMark = deskMark;
dash.draw('desk_pt', (el) => {
  const id = VIEW === 'char' ? charKey() : (heroChar() || {}).id, n = sparePts((rowsOf('roster') || []).find((c) => c.id === id)); el.replaceChildren(); if (!n) return;
  el.append(ptMark(), make('span', 'vh', ptWord(n) + ' to spend'));
});

// ----- Home: the character on top, big, with its next three steps; under it a card for each. A card puts its character on top, Open goes in
let HOME_AT = null;
function heroChar() { const r = rowsOf('roster') || []; return r.find((c) => c.id === HOME_AT) || startChar() || r.find((c) => c.sample) || null; }
window.homeHero = () => (heroChar() || {}).id || null;
const deskBig = (v) => (v >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v));
function deskFigs(c) { const now = (window.nowOf && window.nowOf(c.id)) || {}; return [[now.dps || bossNow(c.id, c.id === 'main' && c.dps_boss != null ? c.dps_boss : c.sus_dps), 'DPS'], [now.ehp || c.ehp, 'EHP']].filter(([v]) => v > 0); }
const deskOpen = (c, tab) => { if (c.id !== 'main' && !c.has_detail) { openSaved(c.id); return; } openChar(c.id === 'main' ? null : c.id); if (tab) selectTab(tab); };
const deskCls = (c) => ['Level ' + (c.level || '?'), c.asc || c.cls].filter(Boolean).join(' ');
/** a step's picture. The pictures of worn gear are those of the character that is open, so for another one it is the slot's own */
function deskPic(c, d) {
  if (d.sym) return sy(d.sym || 'warn', 'dk-sy');
  try { if (c.id === charKey() || /^passive/i.test(d.slot || '') || d.cost === 'Points' || /gem|skill|support/i.test(d.slot || '')) return rowPic(d, 'dk-p'); return pic(SLOT_PIC[slotSym(d.slot || '')] || '', 'dk-p', slotSym(d.slot || '')); } catch (e) { return sy('up', 'dk-sy'); }
}
function deskMore(c) {
  const w = make('details', 'nj-more dk-more'), s = make('summary', 'co-lb', 'More'), m = make('div', 'nj-menu'); m.setAttribute('role', 'menu');
  const add = (t, fn) => { const b = make('button', 'nj-btn nj-ghost nj-mi', t); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.addEventListener('click', () => { w.open = false; fn(); }); m.append(b); };
  if (c.id !== 'main' || ownerView()) add('Rename', () => window.homeRename(c.id));
  if (c.has_detail || c.id === 'main') { add('Update code', () => { deskOpen(c, 'overview'); const p = document.getElementById('sec-code'), b = document.getElementById('code-open'); if (p && p.hidden && b) b.click(); }); add('Settings', () => deskOpen(c, 'settings')); }
  w.append(s, m); return m.childNodes.length ? w : null;
}
dash.draw('home_hero', (box) => {
  // new figures can come in at any moment: a name being typed stays, and so does an open More
  const c = heroChar(), H = document.getElementById('view-home'), was = c && box.dataset.at === c.id, more = was && !!box.querySelector('.dk-more[open]'); if (was && window.homeRename() === c.id && box.querySelector('form')) return;
  box.dataset.at = c ? c.id : ''; box.replaceChildren(); if (H) H.classList.toggle('has-hero', !!c); if (!c) return;
  if (window.frostFor) window.frostFor(c.asc, c.cls);
  const art = make('div', 'dk-art'), bl = make('div', 'dk-bl'), b = make('div', 'dk-b'), a = make('div', 'dk-a'), own = c.id !== 'main' || ownerView(); art.innerHTML = ascArtHTML(c.asc, c.cls) || ''; box.classList.toggle('dk-none', !art.firstChild);
  if (window.homeRename() === c.id && window.renameForm) b.append(window.renameForm(c));
  else {
    const n = make('div', 'dk-n'); n.append(make('h1', null, c.name));
    if (own && !c.sample) { const p = make('button', 'dk-pen'); p.type = 'button'; p.title = 'Rename'; p.setAttribute('aria-label', 'Rename ' + c.name); p.innerHTML = PENCIL; p.addEventListener('click', () => window.homeRename(c.id)); n.append(p); } b.append(n);
  }
  b.append(make('p', 'dk-s', deskCls(c) + (c.sample ? ', a sample' : '')));
  const F = deskFigs(c); if (F.length) { const f = make('p', 'dk-f'); F.forEach(([v, k]) => { const s = make('span'); s.append(make('b', null, deskBig(v)), ' ' + k); s.title = k === 'DPS' ? 'Damage per second you can keep up in a Pinnacle boss fight' : 'How much damage it takes to kill you'; f.append(s); }); b.append(f); }
  const go = make('button', 'nj-btn dk-go'), L = cardSteps(c.id, 3); go.type = 'button'; let open = true;
  if (c.running || c.requested) { const s = make('div', 'nj-progslot'); s.dataset.cid = c.id; s.append(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); b.append(make('p', 'dk-t', c.running ? 'Being analysed' : 'Analysis requested'), s); go.textContent = 'Open'; go.addEventListener('click', () => deskOpen(c)); open = false; }
  else if (L.length) {
    const l = make('ol', 'dk-l'); L.forEach((x, i) => {
      const li = make('li'), t = make('button', 'dk-st'); t.type = 'button'; const w = make('span', 'dk-w'), d = x.d, cost = d.cost === 'Points' ? ((n) => (n ? ptWord(n) : ''))(d.nodes && d.nodes.add ? d.nodes.add.length : 0) : '';
      w.append(make('b', null, x.text), make('small', null, x.fix ? d.have || 'Fix this first' : [cost, d.slot && !/^passive/i.test(d.slot) && x.text.toLowerCase().indexOf(String(d.slot).toLowerCase()) < 0 ? d.slot : ''].filter(Boolean).join(', '))); t.append(deskPic(c, d), w, make('b', 'dk-g' + (x.fix ? ' dk-bad' : ''), x.fix ? 'Fix first' : x.gain));
      if (!i) li.className = 'on'; t.addEventListener('click', () => { deskOpen(c, isTreeUp(d) && !x.fix ? 'tree' : 'upgrades'); }); li.append(t); l.append(li);
    }); b.append(l); go.textContent = L[0].fix ? 'Fix it' : 'Start'; go.addEventListener('click', () => deskOpen(c, 'upgrades'));
  } else if (!c.has_detail && c.id !== 'main') { b.append(make('p', 'dk-t', 'Not analysed yet')); go.textContent = 'Open'; go.addEventListener('click', () => deskOpen(c)); open = false; }
  else { b.append(make('p', 'dk-t', 'Nothing left to do'), make('p', 'dk-s', 'Changed your build? Update its code.')); go.textContent = 'Open'; go.addEventListener('click', () => deskOpen(c)); open = false; }
  const old = c.failed ? 'The last analysis did not finish.' : c.changed ? 'Changed since the last analysis.' : c.has_detail && !c.basic && !c.sample && adviceOld(c.analysed_at) ? 'Analyse again: the advice has got better.' : ''; if (old) b.append(make('p', 'dk-o', old));
  a.append(go); if (open) { const o = make('button', 'pg-btn', 'Open'); o.type = 'button'; o.addEventListener('click', () => deskOpen(c)); a.append(o); } const m = deskMore(c); if (m) { m.open = more; a.append(m); } b.append(a); box.append(bl, art, b);
});
window.homeCards = (box, r) => {
  const at = window.homeHero();
  r.forEach((c) => {
    const b = make('button', 'dk-c' + (c.id === at ? ' on' : '')), ic = make('span', 'dk-ci'), f = make('span', 'dk-cf'), F = deskFigs(c), l = make('span', 'dk-cl'), st = make('span', 'dk-cs'); b.type = 'button'; b.setAttribute('aria-pressed', String(c.id === at)); b.dataset.char = c.id;
    ic.innerHTML = ascArtHTML(c.asc, c.cls) || ''; if (!ic.firstChild) b.classList.add('dk-none');
    const n = sparePts(c), S = cardSteps(c.id, 1)[0];
    if (c.running) { st.textContent = 'Analysing'; } else if (c.requested) st.textContent = 'Requested'; else if (n) { st.className += ' dk-pt'; st.append(ptMark(), ptWord(n)); } else if (S && S.fix) { st.className += ' dk-bad'; st.textContent = 'Fix first'; }
    else if (c.failed || c.changed) { st.className += ' dk-warn'; st.textContent = c.failed ? 'Not finished' : 'Out of date'; } else if (c.sample) st.textContent = 'Sample'; else if (c.status !== 'Analysed' && c.status !== 'Full dashboard' && !c.has_detail) st.textContent = 'Not analysed';
    if (F.length) { const x = make('span'); x.append(make('b', null, deskBig(F[0][0])), ' ' + F[0][1]); l.append(x); } else l.append(make('span', null, c.main_skill || '')); l.append(st);
    f.append(make('b', 'dk-cn', c.name), make('span', 'dk-cc', deskCls(c)), l); b.append(ic, f);
    b.addEventListener('click', () => { if (c.id === window.homeHero()) { deskOpen(c); return; } HOME_AT = c.id; homeDraw(); dash.draw('desk_pt'); }); box.append(b);
  });
  const add = make('button', 'dk-c dk-new'), none = !r.some((c) => !c.sample); add.type = 'button'; add.append(sy('plus'), make('b', null, none ? 'Add your first character' : 'New')); add.addEventListener('click', openAdd); box.append(add);
};
// ----- the row under the cards: paste a drop, and what pays best to farm
{ const f = document.getElementById('desk-drop'), inp = f && f.querySelector('textarea');
  const go = () => {
    const v = inp.value.trim(); if (!v) { inp.focus(); return; } inp.value = ''; showView('craft'); let n = 0;
    const put = () => { const d = document.getElementById('filter-done'), t = document.getElementById('item-text'); if (d && !document.getElementById('p-filter').hidden) d.click(); { const o = document.querySelector('.cr header.top .btn.on'); if (o) o.click(); } if (!t || !t.offsetParent) { if (n++ < 40) setTimeout(put, 100); return; } t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }; setTimeout(put, 60);
  };
  if (f) { f.addEventListener('submit', (e) => { e.preventDefault(); go(); }); inp.addEventListener('paste', () => setTimeout(go, 0)); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); }
}
dash.draw('desk_farm', (el) => {
  const K = window.StratsKit, x = K && K.top ? K.top() : null; el.replaceChildren(); if (!x) return;
  const b = make('button', 'dk-fb'), w = make('span', 'dk-w'); b.type = 'button'; w.append(make('b', null, 'Farm ' + x.name), make('small', null, x.pay)); b.append(K.art(x.art, 'dk-p') || sy('map', 'dk-sy'), w); b.addEventListener('click', () => { showView('strats'); K.open(x.id); }); el.append(b);
});
[600, 2500].forEach((t) => setTimeout(() => { try { dash.draw('desk_farm'); } catch (e) { /* Strats is not there */ } }, t));   // Strats loads after this file

// ----- Settings: the least worth selling. The crafting page has the number (its own box takes any currency); this is the same one, in Chaos Orbs
{ const f = document.getElementById('set-sell'), KEY = 'poe2craft.v1';
  const box = () => document.querySelector('.cr #e-sellmin'), saved = () => { const b = box(); if (b) return b.value; try { return ((JSON.parse(localStorage.getItem(KEY) || '{}') || {}).econ || {}).sellmin || ''; } catch (e) { return ''; } };
  const show = () => { if (!f || document.activeElement === f) return; const v = String(saved()).trim(), m = /^([\d.]+) *c(haos)?$/i.exec(v); f.value = m ? m[1] : ''; f.placeholder = v && !m ? v : '1'; };
  if (f) {
    f.addEventListener('change', () => {
      const n = Number(f.value), v = f.value.trim() !== '' && n >= 0 && n < 1e5 ? n + 'c' : '', b = box();
      if (b) { b.value = v; ['input', 'change'].forEach((t) => b.dispatchEvent(new Event(t, { bubbles: true }))); }
      else try { const S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; S.econ = Object.assign({}, S.econ, { sellmin: v }); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* no storage here */ }
      setMsg = 'Saved.'; dash.draw('set_msg');
    });
    show(); const V = document.getElementById('view-settings'); if (V && window.MutationObserver) new MutationObserver(show).observe(V, { attributes: true, attributeFilter: ['hidden'] });
  }
}
