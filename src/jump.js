/* ===================== jump.js: go anywhere by typing (31 Dec 2026) =====================
   Ctrl+K, or the "Ctrl K" under Ask in the menu on a computer. It finds a character, a page, a passive of the character on screen (or the last one) and a farm; and the skills, supports and open steps of the one on screen.
   A result has its picture, and what is under it says what it is. Ctrl+Enter asks instead. Exact starts come first, then the start of a word, then anywhere in the name. docs/page.md, Jump. */
(() => {
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2018\u2019']/g, '').trim(), cur = () => { const R = rowsOf('roster') || [], a = VIEW === 'char' ? charKey() : null; return R.find((c) => c.id === a) || startChar() || R.find((c) => c.has_detail) || null; };
  const openIt = (c, tab) => { if (c.id !== 'main' && !c.has_detail) { openSaved(c.id); return; } openChar(c.id === 'main' ? null : c.id); if (tab) selectTab(tab); }, craft = (id) => () => { showView('craft'); setTimeout(() => { const b = document.getElementById(id); if (b) b.click(); }, 120); };
  function all() {
    const L = [], c = cur(), add = (name, sub, go, k, more, p) => L.push({ name, sub, go, k, n: norm(name), m: norm(more), p });   // p: its picture, made when it is shown
    (rowsOf('roster') || []).forEach((r) => add(r.name, 'Level ' + (r.level || '?') + ' ' + (r.asc || r.cls || ''), () => openIt(r), 0, (r.asc || '') + ' ' + (r.main_skill || ''), () => { const w = make('span', 'px jp-f'); w.innerHTML = ascArtHTML(r.asc, r.cls, true) || ''; return w.firstChild ? w : sy('home'); }));
    if (c && (c.has_detail || c.id === 'main')) TABS.forEach((b) => { const t = b.querySelector('.tl'); add(t ? t.textContent : b.textContent, c.name, () => openIt(c, b.dataset.tab), 1, '', b.querySelector('.sy') ? () => b.querySelector('.sy').cloneNode(true) : null); });
    add('Home', 'Page', () => showView('home'), 1, 'characters start'); add('Craft', 'Page', () => showView('craft'), 1, 'crafting check a drop item'); add('Strats', 'Page', () => showView('strats'), 1, 'farms maps atlas'); add('Settings', 'Page', () => showView('settings'), 1, 'colour text size light dark trade');
    add('High-end', 'In Craft', craft('btn-high'), 1, 'items mirror'); add('Bases', 'In Craft', craft('btn-shop'), 1, 'white base buy shopping'); add('Loot filter', 'In Craft', craft('btn-filter'), 1, 'highlight');
    if (window.levelPlans) add('Levelling', 'Page', () => window.levelPlans.show(null), 1, 'new character league start');
    ['choices', 'league', 'prices'].forEach((k) => { const b = document.getElementById('strat-t-' + k); if (b) add(b.textContent.trim(), 'In Strats', () => { showView('strats'); b.click(); }, 1); });
    ((window.StratsKit || {}).farms || []).forEach((f) => add(f.name, 'Farm', () => { showView('strats'); window.StratsKit.open(f.id); }, 2, f.tag, () => window.StratsKit.art(f.art, '')));
    // what the character on screen has: its skills, their supports, and the steps still open
    if (c && c.has_detail && charKey() === c.id) {
      const seen = new Set(), K = (window.skList && window.skList()) || []; K.forEach((x) => { const go = () => { openIt(c, 'skills'); window.skPick(x.name); }; if (!seen.has(x.name)) { seen.add(x.name); add(x.name, 'Skill', go, 1.5, '', () => pic(x.name, null, 'gem', 'gem')); } x.sups.forEach((s) => { const k = s + '|' + x.name; if (seen.has(k)) return; seen.add(k); add(s, 'Support on ' + x.name, go, 2.5, '', () => pic(s, null, 'gem', 'gem')); }); });
      openAll().forEach((d) => add(window.bdName(d), 'Upgrade' + (window.bdSub(d) ? ', ' + window.bdSub(d).toLowerCase() : ''), () => { openIt(c, 'upgrades'); goStep(d); }, 1.7, '', () => rowPic(d)));
    } else if (c && c.has_detail) {   // its page has not been opened yet: from what is saved of it
      const u = (rowsOf('uploads') || []).find((x) => x.id === c.id), A = u && asObj(u.analysis), T = (A && A.detail && A.detail.skills) || [], seen = new Set();
      (Array.isArray(T) ? T : []).forEach((x) => { if (!x || !x.skill || seen.has(x.skill)) return; seen.add(x.skill); const go = () => { openIt(c, 'skills'); setTimeout(() => window.skPick(x.skill), 60); }; add(x.skill, 'Skill', go, 1.5, '', () => pic(x.skill, null, 'gem', 'gem')); String(x.supports || '').split(', ').filter((q) => q && q !== 'No supports').forEach((q) => add(q, 'Support on ' + x.skill, go, 2.5, '', () => pic(q, null, 'gem', 'gem'))); });
      cardSteps(c.id, 30).filter((x) => !x.fix).forEach((x) => add(window.bdName(x.d), 'Upgrade' + (window.bdSub(x.d) ? ', ' + window.bdSub(x.d).toLowerCase() : ''), () => { openIt(c, 'upgrades'); setTimeout(() => goStep(x.d), 60); }, 1.7, '', () => rowPic(x.d)));
    }
    const P = c && c.has_detail && (rowsOf('c_treemap') || rowsOf('treemap')); if (P) { const seen = new Set(); P.forEach((r) => { if (r.kind === 'Normal' || /start$/i.test(r.kind) || seen.has(r.name)) return; seen.add(r.name); add(r.name, r.kind === 'Keystone' ? 'Keystone' : 'Passive', () => { openIt(c, 'tree'); setTimeout(() => { const f = document.getElementById('tm-find'); if (f) { f.value = r.name; f.dispatchEvent(new Event('input')); } }, 60); }, 3, r.effect, () => pic(r.name, null, 'tree', 'node')); }); }
    return L;
  }
  function find(L, q) {
    q = norm(q); if (!q) { const v = VIEW === 'char' ? charKey() : null; return L.filter((x) => x.k < 2).filter((x) => !(v && x.k === 0 && x.sub && (rowsOf('roster') || []).some((r) => r.id === v && r.name === x.name))).slice(0, 8); }
    const W = q.split(/\s+/), sc = (x) => (x.n === q ? 0 : x.n.startsWith(q) ? 1 : (' ' + x.n).includes(' ' + q) ? 2 : W.every((w) => x.n.includes(w)) ? 3 : q.length > 2 && W.every((w) => (x.n + ' ' + x.m).includes(w)) ? 4 : 9);
    return L.map((x) => [sc(x), x]).filter((y) => y[0] < 9).sort((a, b) => a[0] - b[0] || a[1].k - b[1].k || a[1].n.length - b[1].n.length).slice(0, 8).map((y) => y[1]);
  }
  let W = null, back = null, L = [], hit = [], at = 0, ask = null;
  function close() { if (!W || W.hidden) return; W.hidden = true; if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); back = null; }
  function run(x) { close(); x.go(); }
  function draw() {
    const inp = W.querySelector('input'), ul = W.querySelector('ul'), q = inp.value.trim(), c = cur(); hit = find(L, q);
    ask = q && c && c.has_detail ? () => { close(); if (VIEW !== 'char') openIt(c); const o = document.getElementById('ask-open'), t = document.getElementById('ask-q'), g = document.getElementById('ask-go'); if (o) o.click(); if (t && g) { t.value = q; g.click(); } } : null;
    const f = W.querySelector('.jp-ask'); f.hidden = !ask; f.querySelector('button').textContent = 'Ask \u201c' + q + '\u201d';
    at = Math.min(at, Math.max(0, hit.length - 1));
    ul.replaceChildren(...hit.map((x, i) => { const li = make('li', i === at ? 'on' : ''); li.id = 'jump-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === at)); const w = make('span', 'jp-w'); let im = null; try { im = x.p && x.p(); } catch (e) { /* no picture of it */ } w.append(make('b', null, x.name), make('small', null, x.sub)); li.append(im || make('i'), w); li.addEventListener('mousemove', () => { if (at !== i) { at = i; mark(); } }); li.addEventListener('click', () => run(x)); return li; }));
    W.querySelector('.jp-none').hidden = hit.length > 0; mark();
  }
  function mark() { const inp = W.querySelector('input'); W.querySelectorAll('li').forEach((e, i) => { e.classList.toggle('on', i === at); e.setAttribute('aria-selected', String(i === at)); }); if (hit.length) inp.setAttribute('aria-activedescendant', 'jump-' + at); else inp.removeAttribute('aria-activedescendant'); }
  function open() {
    if (!W) {
      W = make('div', 'jp'); W.id = 'jump'; W.hidden = true; const box = make('div', 'jp-box'), inp = make('input'), ul = make('ul'), no = make('p', 'pg-note jp-none', 'Nothing by that name. Try a character, a skill, a passive or a farm.'), hd = make('div', 'jp-h'), esc = make('button', 'jp-k', 'Esc'), ft = make('div', 'jp-ask'), ab = make('button', 'lv-link');
      esc.type = ab.type = 'button'; esc.setAttribute('aria-label', 'Close'); esc.addEventListener('click', close); ab.addEventListener('click', () => { if (ask) ask(); }); ft.append(ab, make('span', 'jp-k', 'Ctrl Enter')); hd.append(sy('search'), inp, esc);
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Jump to'); inp.type = 'text'; inp.placeholder = 'Search'; inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-label', 'Search characters, pages, skills, passives and farms'); inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-controls', 'jump-list'); inp.autocomplete = 'off'; inp.spellcheck = false; ul.id = 'jump-list'; ul.setAttribute('role', 'listbox'); ul.setAttribute('aria-label', 'Places');
      box.append(hd, ul, no, ft); W.append(box); (document.querySelector('.pg') || document.body).append(W);
      W.addEventListener('pointerdown', (e) => { if (e.target === W) { e.preventDefault(); close(); } }); inp.addEventListener('input', () => { at = 0; draw(); });
      W.addEventListener('keydown', (e) => {
        e.stopPropagation(); const k = e.key; if (k === 'Escape' || ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k')) { e.preventDefault(); close(); } else if (k === 'Tab') { e.preventDefault(); const F = [inp, ask && ab, esc].filter(Boolean); F[(F.indexOf(document.activeElement) + (e.shiftKey ? F.length - 1 : 1)) % F.length].focus(); } else if (k === 'Enter' && e.target !== inp) return;
        else if (k === 'Enter' && (e.ctrlKey || e.metaKey) && ask) { e.preventDefault(); ask(); }
        else if ((k === 'ArrowDown' || k === 'ArrowUp') && hit.length) { e.preventDefault(); at = (at + (k === 'ArrowDown' ? 1 : -1) + hit.length) % hit.length; mark(); const o = document.getElementById('jump-' + at); if (o) o.scrollIntoView({ block: 'nearest' }); } else if (k === 'Enter' && !e.isComposing) { e.preventDefault(); if (hit[at]) run(hit[at]); }
      });
    }
    back = document.activeElement; L = all(); at = 0; const inp = W.querySelector('input'); inp.value = ''; W.hidden = false; draw(); inp.focus({ preventScroll: true });
    if (!L.some((x) => x.k === 3)) { ['treemap', 'c_treemap'].forEach((d) => { try { dash.data(d); } catch (e) { /* no tree to read */ } }); setTimeout(() => { if (!W.hidden) { L = all(); draw(); } }, 900); }   // the tree is read when it is first needed
  }
  window.jump = { open, close, find: (q) => find(all(), q) };
  document.addEventListener('keydown', (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return; e.preventDefault(); if (W && !W.hidden) close(); else open(); });
  { const b = document.getElementById('gn-jump'); if (b) b.addEventListener('click', open); }
})();
