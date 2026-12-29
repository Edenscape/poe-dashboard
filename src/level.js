// ===== Levelling plans (30 Dec 2026): a character that is not made yet, planned act by act (analysis/scripts/levelplan.py). The page picks the build, shows the plan with the next step first,
// keeps what is ticked, and has the acts that are left planned again from the player's own tree. A file of its own: the live dashboard carries it in craft_engine.js. docs/levelling.md =====
(() => {
  const READY = (window.LEVEL_DATA || {}).plans || [], SKILLS = (window.LEVEL_DATA || {}).skills || {}, CLS = { Duelist: ['Knight', 'Master at Arms'], Druid: ['Oracle', 'Shaman'], Huntress: ['Amazon', 'Ritualist', 'Spirit Walker'], Mercenary: ['Gemling Legionnaire', 'Tactician', 'Witchhunter'], Monk: ['Acolyte of Chayula', 'Invoker', 'Martial Artist'], Ranger: ['Deadeye', 'Pathfinder'], Shadow: ['Assassin', 'Infiltrator'], Sorceress: ['Chronomancer', 'Disciple of Varashta', 'Stormweaver'], Warrior: ['Smith of Kitava', 'Titan', 'Warbringer'], Witch: ['Abyssal Lich', 'Blood Mage', 'Infernalist', 'Lich'] };
  /* D: the saved document { plans: { id: { ...a plan, act: the act the player is on, done: { passive id: 1 } } }, ask: { asc, skill, weapon, act, code, id, at } }. open: the plan on screen, seen: the act on screen */
  let D = null, bad = '', open = null, seen = 0, job = null, F = { asc: '', skill: '', weapon: '' }, form = false, timer = 0, note = '', mine = false;
  const app = () => !!window.LOCAL_APP, api = (body) => fetch('/api/levelplan', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'the app did not answer'); return j; });
  const ref = async (name) => { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) throw new Error('saving is not available in this view'); return db.doc('data/users/' + (await user.id()) + '/' + (name || 'level_plans')); };
  // a button pressed on a phone leaves the field before it in focus, so a redraw asked for here lets go of it first; one that comes by itself waits until the field is left
  const typing = () => { const e = document.activeElement; return e && e.matches('#view-level :is(input, select, textarea)') ? e : null; };
  const draw = (own) => { const e = own !== false && typing(); if (e) e.blur(); ['level_view', 'level_cards'].forEach((d) => { try { dash.draw(d); } catch (e) { /* not on this page */ } }); };
  async function load() { try { const d = await (await ref()).get(), v = d && (typeof d.data === 'function' ? d.data() : d.data); D = v && typeof v === 'object' ? v : {}; bad = ''; } catch (e) { bad = (e && e.message) || 'unknown error'; } if (D && !D.plans) D.plans = {}; draw(); if (app()) poll(); else fetched(); }
  /** the live dashboard: Claude leaves the finished plan in level_new, a document of its own, so that it never writes over what is ticked here meanwhile */
  async function fetched() { clearTimeout(timer); if (!D || !D.ask) return; try { const r = await ref('level_new'), d = await r.get(), v = d && (typeof d.data === 'function' ? d.data() : d.data); if (v && v.acts && v.acts.length) { if (await arrived(v)) await r.delete(); return; } } catch (e) { /* asked again below */ } timer = setTimeout(fetched, 60000); }
  async function arrived(P) { const q = D.ask || {}, old = q.id && D.plans[q.id]; let id = q.id; if (old) merge(old, P); else { id = newId(); D.plans[id] = Object.assign(P, { act: P.first || 1, done: {} }); } delete D.ask; if (!(await save())) return false; note = ''; toast('Levelling plan ready: ' + titleOf(D.plans[id])); if (VIEW === 'level' && (!open || open === id)) show(id); else draw(); return true; }
  async function save() { try { await (await ref()).set(D); return true; } catch (e) { toast('Not saved: ' + ((e && e.message) || 'unknown error')); return false; } }
  const moved = () => { if (window.backCheck) window.backCheck(); };   // a plan opened from the picker is a step for the back button (src/back.js)
  const newId = () => 'l' + Date.now().toString(36), titleOf = (p) => p.asc + ' with ' + p.skill, on = () => D && open && D.plans[open];
  const actOf = (p, n) => p.acts.find((a) => a.act === n) || p.acts[p.acts.length - 1], num = (v) => Math.round(v).toLocaleString('en-NZ');
  function show(id) { open = id; const p = on(); seen = p ? p.act : 0; form = !p; mine = false; note = ''; showView('level'); draw(); moved(); }
  async function start(plan) { const id = newId(); D.plans[id] = Object.assign({}, JSON.parse(JSON.stringify(plan)), { act: plan.first || 1, done: {} }); show(id); await save(); }
  // ----- a plan being made. In the app it runs here; on the live dashboard Claude does it in a chat, from what is asked for in the document
  async function make1(q) {
    note = ''; D.ask = Object.assign({ at: new Date().toISOString() }, q);
    if (app()) { try { job = { state: 'running', stage: 'Getting ready', asc: q.asc, skill: q.skill }; draw(); await api({ asc: q.asc, skill: q.skill, weapon: q.weapon || '', act: q.act || 1, code: q.code || '' }); delete D.ask.code; await save(); poll(); } catch (e) { job = null; note = 'Not started: ' + e.message + '.'; draw(); } return; }
    chat(q); draw(); await save(); fetched();
  }
  const chatText = (q) => 'Make a levelling plan for my PoE2 characters dashboard (' + DASH_URL + '): ' + q.asc + ' with ' + q.skill + (q.weapon ? ', ' + q.weapon : '') + (q.act > 1 ? ', from act ' + q.act + ' on, from the build code saved with the request' : '') + '. Follow docs/levelling.md in the GitHub repository Edenscape/poe-dashboard (How to run it, then For the live dashboard). The request is in the document level_plans of my own space in it, under ask.';
  // a real link: a phone opens one outside the page, and often refuses a page that opens one itself
  function chatLink1(q, label) { const a = make('a', 'pg-btn', label || ''); a.href = 'https://claude.ai/new?q=' + encodeURIComponent(chatText(q)); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function chat(q) {
    try { navigator.clipboard.writeText(chatText(q)).catch(() => {}); } catch (e) { /* the copy is a spare */ }
    const a = chatLink1(q); document.body.append(a); a.click(); a.remove();
    toast('The request is copied, and written in the chat. If no chat opened, press Open the chat.');
  }
  async function poll() {
    clearTimeout(timer); let s; try { s = await api(); } catch (e) { timer = setTimeout(poll, 8000); return; }
    if (s.state === 'ready' && s.result && D) { job = null; if (await arrived(s.result)) await api({ stop: true }).catch(() => {}); return; }
    const was = JSON.stringify(job); job = s.state === 'running' ? s : null; if (s.state === 'failed') { note = 'The last plan did not finish: ' + (s.error || 'it stopped') + '.'; api({ stop: true }).catch(() => {}); }
    if (was !== JSON.stringify(job) || s.state === 'failed') draw(false); if (job) timer = setTimeout(poll, 4000);
  }
  /** a plan made again from the player's tree: the acts behind him stay as they were, the rest is the new one */
  function merge(old, r) { old.acts = old.acts.filter((a) => a.act < r.first).concat(r.acts); old.act = Math.max(old.act, r.first); old.have = r.have; old.first = r.first; old.made = r.made; old.start = r.start; r.acts.forEach((a) => a.tree.concat(a.ascend).forEach((s) => { delete old.done[s.id]; })); }
  // ----- the passive map: what is taken by this act, this act's own passives in colour, and the next one ringed. Still, because it only has to show the way
  let ROWS = null, BY = null;
  function rows() { if (BY) return true; let d; try { d = dash.data('treemap'); } catch (e) { return false; } const r = rowsOf('treemap'); if (!r || !r.length || (d && d.status === 'error')) return false; ROWS = r.filter((x) => Number(x.asc) !== 1); BY = new Map(r.map((x) => [Number(x.id), x])); return true; }
  const takenBy = (p, n) => { const s = new Set((p.have || []).map(Number)), from = p.have ? p.first : 1; p.acts.forEach((a) => { if (a.act >= from && a.act < n) { a.tree.concat(a.ascend).forEach((t) => t.ids.forEach((i) => s.add(i))); (a.small || []).forEach((i) => s.add(i)); } }); return s; };
  function map(p, a, next) {
    const w = make('div', 'lv-map'); if (!rows()) { w.append(make('p', 'pg-note', 'Loading the tree\u2026')); return w; }
    const have = takenBy(p, a.act), now = new Set(a.tree.reduce((L, s) => L.concat(s.ids), []).concat(a.small || [])), nx = new Set(next ? next.ids : []), at = (i) => BY.get(Number(i)), pts = [...now].map(at).filter(Boolean); if (!pts.length) return w;
    const X = pts.map((n) => n.x), Y = pts.map((n) => n.y), pad = 900, cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, w0 = Math.max(...X) - Math.min(...X) + 2 * pad, h0 = Math.max(...Y) - Math.min(...Y) + 2 * pad, hh = Math.max(h0, w0 / 1.35), ww = hh * 1.35, x0 = cx - ww / 2, x1 = cx + ww / 2, y0 = cy - hh / 2, y1 = cy + hh / 2, seenN = ROWS.filter((n) => n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1), k = Math.max(x1 - x0, y1 - y0) / 700, NS = 'http://www.w3.org/2000/svg';
    const el = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach((q) => e.setAttribute(q, o[q])); return e; }, svg = el('svg', { viewBox: [x0, y0, x1 - x0, y1 - y0].join(' '), role: 'img', 'aria-label': 'The passives of act ' + a.act + ' on the tree' }), inn = (i) => have.has(i) || now.has(i) || (BY.get(i) || {}).kind === 'Class start';
    const L = [[], [], []]; seenN.forEach((n) => String(n.links || '').split(',').forEach((s) => { const m = s && at(s); if (!m || Number(m.asc) === 1) return; const i = Number(n.id), j = Number(m.id), c = now.has(i) || now.has(j) ? (inn(i) && inn(j) ? 2 : 0) : have.has(i) && inn(j) || have.has(j) && inn(i) ? 1 : 0; L[c].push(`M${n.x} ${n.y}L${m.x} ${m.y}`); }));
    [['lv-l', 1.2], ['lv-l h', 2.4], ['lv-l n', 3]].forEach(([c, s], i) => svg.append(el('path', { d: L[i].join(''), class: c, 'stroke-width': s * k })));
    seenN.forEach((n) => { const i = Number(n.id), big = n.kind === 'Notable' || n.kind === 'Keystone', c = nx.has(i) ? ' x' : now.has(i) ? ' n' : have.has(i) ? ' h' : '', e = el('circle', { cx: n.x, cy: n.y, r: (big ? 8 : 4.2) * k, class: 'lv-n' + c }); if (big || c) { const t = el('title', {}); t.textContent = n.name; e.append(t); } svg.append(e); });
    a.tree.forEach((s, i) => { const n = at(s.id); if (!n) return; const t = el('text', { x: n.x, y: n.y + 4.6 * k, 'font-size': 12 * k, class: 'lv-t' + (nx.has(s.id) ? ' x' : ''), 'text-anchor': 'middle' }); t.textContent = i + 1; svg.append(t); });
    w.append(svg); return w;
  }
  const effect = (id) => { const n = rows() && BY.get(Number(id)); return n ? String(n.effect || '') : ''; };
  const gains = (s) => { const w = make('span', 'lv-g'), L = []; if (s.dps >= 0.5) L.push('+' + num(s.dps) + '% damage'); if (s.ehp >= 0.5) L.push('+' + num(s.ehp) + '% EHP'); if (s.dps <= -0.5) L.push('\u2212' + num(-s.dps) + '% damage'); if (s.ehp <= -0.5) L.push('\u2212' + num(-s.ehp) + '% EHP'); w.textContent = L.join(', '); return w; };
  const read = (p) => !!(p.goal && p.goal.who), people = (p, s) => (s.top >= 5 ? s.top + '% of top players take it' : !read(p) ? 'It is close by and measures well' : 'Not a usual pick of top players: it is close by and measures well');
  // ----- the plan
  function row(name, kind, sym, title, sub, right) { const r = make('div', 'lv-r'), m = make('div', 'lv-rm'); r.append(pic(name, null, sym, kind)); m.append(make('b', null, title || name)); if (sub) m.append(make('span', 'pg-note', sub)); r.append(m); if (right) r.append(right); return r; }
  function view(box, p) {
    const a = actOf(p, seen), now = a.act === p.act, done = p.done || {}, left = a.tree.filter((s) => !done[s.id]), next = left[0], prev = p.acts.filter((x) => x.act < a.act).pop();
    const h = make('header', 'nj-head fr-band'), band = make('div', 'fr'), ba = make('div', 'fr-art'); band.setAttribute('aria-hidden', 'true'); ba.innerHTML = ascArtHTML(p.asc, p.cls) || ''; band.append(ba, make('div', 'fr-sheet')); h.classList.toggle('fr-none', !ba.firstChild); if (window.frostFor) window.frostFor(p.asc, p.cls);
    const idb = make('div', 'nj-id'), acts = make('div', 'lv-acts'); idb.append(make('p', 'nj-league', 'Levelling plan'), make('h1', 'nj-name', p.asc), make('p', 'nj-class', p.skill + ' \u00b7 ' + p.weapon)); h.append(band, idb); box.append(h);
    acts.setAttribute('role', 'group'); acts.setAttribute('aria-label', 'Act'); p.acts.forEach((x) => { const b = make('button', 'lv-act' + (x.act === a.act ? ' on' : '') + (x.act < p.act ? ' past' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(x.act === a.act)); b.append(make('b', null, 'Act ' + x.act), make('span', null, x.act === p.act ? 'You are here' : 'Level ' + x.lvl)); b.addEventListener('click', () => { seen = x.act; draw(); }); acts.append(b); }); box.append(acts);
    const g = make('div', 'lv-g2'), l = make('div', 'lv-c'), r = make('div', 'lv-c'), way1 = make('section', 'lv-way'); g.append(l, r); box.append(g);
    // passives: the next cluster in full, the others as rows to tick
    l.append(way1); way1.append(make('h2', 'pg-h2', 'Passives'), make('p', 'pg-sub', 'Take them in this order. ' + (prev ? a.points - prev.points : a.points) + ' points, for level ' + a.lvl + ' at ' + a.boss + ', the boss of the act. Lower than that? Stop where your points end.')); if (!read(p)) way1.append(make('p', 'pg-note lv-guess', 'No top player\u2019s tree was read for this Ascendancy yet, so these rest on Path of Building alone. Check them against a guide.'));
    const ol = make('ol', 'lv-list'); a.tree.forEach((s, i) => {
      const li = make('li', 'lv-s' + (done[s.id] ? ' done' : '') + (s === next ? ' next' : '')), t = make('button', 'lv-tick'), m = make('div', 'lv-m'), top = make('div', 'lv-mt'), way = s.ids.length - 1, n = make('span', 'lv-p', s.ids.length + (s.ids.length === 1 ? ' point' : ' points'));
      t.type = 'button'; t.setAttribute('aria-pressed', String(!!done[s.id])); t.setAttribute('aria-label', (done[s.id] ? 'Not taken: ' : 'Taken: ') + s.name); t.append(make('span', null, done[s.id] ? '\u2713' : String(i + 1)));
      t.addEventListener('click', () => { p.done = p.done || {}; if (done[s.id]) delete p.done[s.id]; else p.done[s.id] = 1; draw(); save(); });
      top.append(pic(s.name, null, 'tree', 'node'), make('b', null, s.name), n); m.append(top);
      if (!done[s.id]) { m.append(make('p', 'lv-e', effect(s.id).replace(/ \/ /g, '. '))); const w = make('p', 'pg-note'); if (s.idle) w.append('Shows nothing at this level yet, so it may pay later. ' + people(p, s) + '.'); else w.append(gains(s), '. ' + people(p, s) + '.'); m.append(w); if (s === next && way) m.append(make('p', 'pg-note', 'On the way: ' + names(s) + '.' + (p.attr && /Attribute/.test(names(s)) ? ' Pick ' + p.attr + ' on the attribute ones.' : ''))); }
      li.append(t, m); ol.append(li);
    });
    if ((a.small || []).length) { const li = make('li', 'lv-s small'); li.append(make('span', 'lv-tick'), make('p', 'pg-note', 'The last ' + (a.small.length === 1 ? 'point goes' : a.small.length + ' points go') + ' into small passives next to those: ' + count(a.small) + '.')); ol.append(li); }
    way1.append(ol);
    r.append(map(p, a, now ? next : null));
    // the skill and its supports
    const sk = make('section', 'lv-sec'); sk.append(make('h2', 'pg-h2', 'Skill')); const why = a.until ? (a.guide ? 'Levelling guides use it too. ' : '') + p.skill + ' can be cut from act ' + a.until + '.' + (a.alts && a.alts.length ? ' Close behind: ' + a.alts.join(' or ') + '.' : '') : 'Your main skill, from a level ' + a.gem + ' uncut gem.';
    sk.append(row(a.skill, 'gem', 'swords', a.skill, why)); a.supports.forEach((s) => sk.append(row(s.name, 'gem', 'up', s.name, s.text, s.gain >= 0.5 ? make('span', 'lv-g', '+' + num(s.gain) + '%') : make('span', 'lv-g sp', s.top + '% use it'))));
    if (a.supports.length) sk.append(make('p', 'pg-note', 'The figures are damage on one target.' + (a.sockets > a.supports.length ? ' You may have a socket more by now: put in what you like.' : ''))); r.append(sk);
    if (a.ascend.length) { const s = make('section', 'lv-sec lv-trial'); s.append(make('h2', 'pg-h2', 'Trial of Ascendancy')); a.ascend.forEach((x) => { const ok = done[x.id], b = make('button', 'pg-btn', ok ? 'Taken' : 'Mark as taken'); b.type = 'button'; b.setAttribute('aria-pressed', String(!!ok)); b.addEventListener('click', () => { p.done = p.done || {}; if (ok) delete p.done[x.id]; else p.done[x.id] = 1; draw(); save(); }); s.append(row(x.name, 'node', 'tree', x.name, (x.text || '') + ' (' + x.top + '% of top players.)', b)); }); l.append(s); }
    if (a.buffs.length || (a.also || []).length) { const s = make('section', 'lv-sec lv-spirit'), used = a.buffs.reduce((q, b) => q + b.spirit, 0); s.append(make('h2', 'pg-h2', a.buffs.length ? 'Spirit skills' : 'Also worth having')); if (a.buffs.length) s.append(make('p', 'pg-note', 'Always on: ' + used + ' of about ' + a.spirit + ' Spirit.')); a.buffs.forEach((b) => s.append(row(b.name, 'gem', 'spirit', b.name, b.text, make('span', 'lv-g sp', b.spirit + ' Spirit')))); if ((a.also || []).length) s.append(make('p', 'pg-note', 'Top players also use, and you can cut by now: ' + a.also.map((x) => x.name + ' (' + x.top + '%)').join(', ') + '.')); r.append(s); }
    const ge = make('section', 'lv-sec lv-gear'); ge.append(make('h2', 'pg-h2', 'Gear'), make('p', 'lv-e', (a.weapon ? 'A ' + a.weapon + ' is the best base for your weapon by level ' + a.lvl + '. ' : '') + 'The weapon first: it does more than any other piece. Then life on every piece, resistances where you have none, and movement speed on boots.')); l.append(ge);
    // on to the next act, or the rest again from the player's own tree
    const f = make('div', 'lv-foot'), nx = p.acts.find((x) => x.act > a.act);
    if (now && nx) { const b = make('button', 'nj-btn', 'Act ' + a.act + ' done'); b.type = 'button'; b.addEventListener('click', () => { p.act = nx.act; seen = nx.act; draw(); save(); const e = document.querySelector('.lv-acts'); if (e) e.scrollIntoView({ block: 'start' }); toast('On to act ' + nx.act + '.', { label: 'Undo', run: () => { p.act = a.act; seen = a.act; draw(); save(); } }); }); f.append(b); }
    else if (!now) { const b = make('button', 'pg-btn', 'I am in act ' + a.act); b.type = 'button'; b.addEventListener('click', () => { p.act = a.act; draw(); save(); }); f.append(b); }
    else f.append(make('p', 'pg-note', 'The campaign is done. Add the character with its build code, and the ordinary analysis takes over.'));
    if (!mine) { const b = make('button', 'pg-btn', 'My tree is different'); b.type = 'button'; b.addEventListener('click', () => { mine = true; draw(); }); f.append(b); } l.append(f); if (mine) l.append(again(p));
    status(box);
    const d = make('details', 'nj-panel lv-how'); d.append(make('summary', null, 'How this plan was made'), make('p', 'pg-sub', 'Every step was measured in Path of Building on a character of that level in plain gear: life and one resistance a piece, one good line on the weapon. Yours will be better or worse, but what comes first mostly stays the same.'),
      make('p', 'pg-sub', 'The passives lead to what ' + (p.goal && p.goal.who ? (p.goal.n ? p.goal.n + ' top ' : 'top ') + 'players of ' + p.goal.who + (p.goal.league ? ' took (' + p.goal.league + (p.league && p.league !== p.goal.league ? ', an older league: too few have played this one yet' : '') + ')' : '') : 'measures best, as no top players of it were read') + '. Nothing is refunded between acts. In the first two acts 1% of EHP counts for half of 1% of damage, later as much.'),
      make('p', 'pg-sub', 'Not in it: quest choices, unique items, runes, jewels and how a skill feels. Weapon set passives are spent on the main tree. Nobody has played this plan yet.'), make('p', 'pg-note', 'Made ' + p.made + '.')); box.append(d);
    const e = make('p', 'lv-end'), all = make('button', 'lv-link', 'All plans'), rm = make('button', 'lv-link', 'Remove this plan'); [all, rm].forEach((b) => { b.type = 'button'; }); all.addEventListener('click', () => show(null));
    rm.addEventListener('click', async () => { const id = open, keep = D.plans[id]; delete D.plans[id]; open = null; form = true; draw(); if (await save()) toast('Removed ' + titleOf(keep) + '.', { label: 'Undo', run: () => { D.plans[id] = keep; show(id); save(); } }); }); e.append(all, rm); box.append(e);
  }
  const names = (s) => count(s.ids.filter((i) => i !== s.id)), count = (ids) => { const m = new Map(); ids.forEach((i) => { const n = (rows() && (BY.get(Number(i)) || {}).name) || 'a small passive'; m.set(n, (m.get(n) || 0) + 1); }); return [...m].map(([n, c]) => n + (c > 1 ? ' \u00d7' + c : '')).join(', '); };
  /** the acts that are left, made again from the player's own build code */
  function again(p) {
    const w = make('section', 'lv-sec lv-again'), ta = make('textarea', 'pg-code'), go = make('button', 'pg-btn', 'Plan the rest again'), no = make('button', 'lv-link', 'Cancel'), say = make('p', 'pg-note', 'From Path of Building: Import/Export Build, Generate, Copy. The plan goes on from your passives and level, for act ' + p.act + ' and after. What you ticked in earlier acts stays.'), b = make('div', 'pg-btns');
    ta.rows = 3; ta.placeholder = 'Paste your build code here'; ta.setAttribute('aria-label', 'Path of Building code'); go.type = no.type = 'button'; no.addEventListener('click', () => { mine = false; draw(); });
    go.addEventListener('click', async () => { let c = ta.value.trim(); if (!c) { say.textContent = 'Paste the code first.'; return; } try { const xml = await decodeBuild(c), P = parseProfile(xml); if (P.cls && P.cls !== p.cls) { say.textContent = 'That build is a ' + P.cls + ', and this plan is for a ' + p.cls + '.'; return; } c = await encodeBuild(xml); } catch (e) { say.textContent = 'That does not look like a Path of Building code.'; return; } go.disabled = true; mine = false; make1({ asc: p.asc, skill: p.skill, weapon: p.weapon, act: p.act, code: c, id: open }); });
    b.append(go, no); w.append(make('h2', 'pg-h2', 'Plan the rest from your own tree'), say, ta, b); return w;
  }
  function status(box) {
    if (job) { const w = make('div', 'lv-job'), b = make('button', 'pg-btn', 'Stop'); b.type = 'button'; b.addEventListener('click', async () => { clearTimeout(timer); job = null; draw(); await api({ stop: true }).catch(() => {}); }); w.setAttribute('role', 'status'); w.append(make('b', null, 'Making the plan for ' + (job.asc || '') + ' with ' + (job.skill || '')), make('span', 'pg-note', (job.stage || '') + (job.total ? ' of ' + (6) + '. ' : '. ') + 'About 10 to 20 minutes in all. You can leave this page.'), b); box.append(w); }
    if (!app() && D.ask) { const w = make('div', 'lv-job'), b = chatLink1(D.ask, 'Open the chat'), c = make('button', 'lv-link', 'Forget it'); c.type = 'button'; c.addEventListener('click', () => { delete D.ask; clearTimeout(timer); draw(); save(); }); w.setAttribute('role', 'status'); w.append(make('b', null, 'Claude makes the plan for ' + D.ask.asc + ' with ' + D.ask.skill), make('span', 'pg-note', 'Send the message that is written in the chat. It takes 10 to 20 minutes and shows here by itself.'), b, c); box.append(w); }
    if (note) { const n = make('p', 'pg-note lv-note', note); n.setAttribute('role', 'status'); box.append(n); }
  }
  // ----- picking the build
  const named = (s) => Object.keys(SKILLS).find((x) => x.toLowerCase() === String(s).trim().toLowerCase()) || '';
  // the skills with these letters: a name that starts with them first, then a word of it that does, then anywhere in it. With nothing typed, all of them
  function matches(s) { const q = String(s).trim().toLowerCase(), at = (n) => { const x = n.toLowerCase(); return x.startsWith(q) ? 0 : x.includes(' ' + q) ? 1 : x.includes(q) ? 2 : 3; }; return q ? Object.keys(SKILLS).filter((n) => at(n) < 3).sort((a, b) => at(a) - at(b) || a.localeCompare(b)) : Object.keys(SKILLS); }
  /** the skill: a box to type in with the skills under it to press. Not the browser's own list (datalist): an iPhone shows none, so there you had to know the whole name */
  function skillField(changed) {
    const w = make('div', 'nj-lab lv-sk'), l = make('label', null, 'Main skill'), i = make('input', 'nj-input'), u = make('div', 'lv-opts'); let at = -1, L = [];
    l.htmlFor = i.id = 'lv-skill'; u.id = 'lv-skills'; u.hidden = true; u.setAttribute('role', 'listbox'); u.setAttribute('aria-label', 'Skills'); i.type = 'text'; i.value = F.skill; i.placeholder = 'Type or pick a skill'; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.setAttribute('autocapitalize', 'words'); i.setAttribute('enterkeyhint', 'done');
    i.setAttribute('role', 'combobox'); i.setAttribute('aria-autocomplete', 'list'); i.setAttribute('aria-controls', u.id);
    const mark = () => { Array.from(u.children).forEach((b, k) => { const on = k === at; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); if (on) { if (b.offsetTop < u.scrollTop) u.scrollTop = b.offsetTop; else if (b.offsetTop + b.offsetHeight > u.scrollTop + u.clientHeight) u.scrollTop = b.offsetTop + b.offsetHeight - u.clientHeight; } }); if (at >= 0) i.setAttribute('aria-activedescendant', 'lv-o' + at); else i.removeAttribute('aria-activedescendant'); };
    const shut = () => { u.hidden = true; at = -1; i.setAttribute('aria-expanded', 'false'); i.removeAttribute('aria-activedescendant'); }, take = (n) => { F.skill = i.value = n; shut(); i.blur(); changed(); };
    const list = (all) => {
      L = matches(all ? '' : i.value); at = -1; u.scrollTop = 0;
      u.replaceChildren(...L.map((n, k) => { const b = make('button', 'lv-opt', n), W = SKILLS[n] || []; b.type = 'button'; b.id = 'lv-o' + k; b.tabIndex = -1; b.setAttribute('role', 'option'); b.append(make('small', null, W.length > 1 ? W.length + ' weapons' : W[0] || '')); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', () => take(n)); return b; }));
      if (!L.length) u.append(make('p', 'pg-note', 'No skill has that in its name.')); u.hidden = false; i.setAttribute('aria-expanded', 'true'); mark();
    };
    // on a phone the keys take the lower half, so the box goes to the top
    i.addEventListener('focus', () => { list(!!named(i.value)); if (window.matchMedia('(max-width: 640px)').matches) setTimeout(() => { if (!u.hidden) w.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); });
    i.addEventListener('click', () => { if (u.hidden) list(!!named(i.value)); }); i.addEventListener('input', () => { F.skill = i.value; list(); changed(); });
    i.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (u.hidden) { list(); return; } at = L.length ? (at + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length : -1; mark(); } else if (e.key === 'Escape' && !u.hidden) { e.stopPropagation(); shut(); } else if (e.key === 'Enter' && !u.hidden && !named(i.value) && L.length && i.value.trim()) { e.preventDefault(); take(L[Math.max(0, at)]); } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); take(L[at]); } else if (e.key === 'Tab') shut(); });
    // a press anywhere else closes it, once the press is over: the list is part of the page on a phone, and closing it at once moved the button away from under the finger
    SHUT = (e) => { if (!w.isConnected) { SHUT = null; return; } if (!u.hidden && !w.contains(e.target)) shut(); };
    shut(); w.append(l, i, u); return w;
  }
  let SHUT = null; document.addEventListener('click', (e) => { if (SHUT) SHUT(e); });
  function pick(box) {
    const top = make('header', 'lv-top'); box.append(top); top.append(make('h1', 'nj-name', 'Plan a new character'), make('p', 'pg-sub', 'Say what you want to play. You get the skill, its supports and the passives for each act, in the order to take them.'));
    const saved = Object.keys(D.plans); if (saved.length) { const s = make('section', 'lv-sec'); s.append(make('h2', 'pg-h2', 'Your plans')); saved.forEach((id) => { const p = D.plans[id], b = make('button', 'lv-pick'); b.type = 'button'; b.append(face(p), (() => { const m = make('span', 'lv-rm'); m.append(make('b', null, titleOf(p)), make('span', 'pg-note', 'Act ' + p.act + ' of 6')); return m; })()); b.addEventListener('click', () => show(id)); s.append(b); }); box.append(s); }
    const f = make('form', 'lv-form'), asc = make('select', 'nj-input nj-select'), we = make('select', 'nj-input nj-select'), go = make('button', 'nj-btn', 'Make the plan'), lab = (s, e) => { const l = make('label', 'nj-lab', s); l.append(e); return l; }, wl = lab('Weapon', we);
    asc.id = 'lv-asc'; we.id = 'lv-weapon'; asc.append(new Option('Pick one', '')); Object.keys(CLS).forEach((c) => { const o = make('optgroup'); o.label = c; CLS[c].forEach((a) => o.append(new Option(a, a))); asc.append(o); }); asc.value = F.asc;
    const quiet = () => { note = ''; box.querySelectorAll('.lv-note').forEach((n) => n.remove()); };   // what was wrong is being put right
    const fits = () => { const W = SKILLS[named(F.skill)] || []; if (!W.includes(F.weapon)) F.weapon = ''; we.replaceChildren(new Option('Whatever fits best', ''), ...W.map((w) => new Option(w, w))); we.value = F.weapon; wl.hidden = W.length < 2; };   // asked for only when there is a choice
    asc.addEventListener('change', () => { F.asc = asc.value; quiet(); }); we.addEventListener('change', () => { F.weapon = we.value; quiet(); }); go.type = 'submit'; go.disabled = !!job;
    const sk = skillField(() => { fits(); quiet(); }); fits();
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const L = matches(F.skill), n = named(F.skill) || (F.skill.trim() && L.length === 1 ? L[0] : ''); if (n) F.skill = n;
      if (!F.asc) { note = 'Pick an ascendancy first.'; draw(); return; } if (!n) { note = !F.skill.trim() ? 'Pick the main skill first.' : L.length ? 'Pick one of the skills with \u201c' + F.skill.trim() + '\u201d in the name.' : 'No skill gem is called \u201c' + F.skill.trim() + '\u201d.'; draw(); return; }
      const r = READY.find((x) => x.asc === F.asc && x.skill === F.skill && (!F.weapon || F.weapon === x.weapon)); if (r) start(r); else make1({ asc: F.asc, skill: F.skill, weapon: F.weapon, act: 1 });
    });
    f.append(lab('Ascendancy', asc), sk, wl, go); box.append(f); status(box);
    if (READY.length) { const s = make('section', 'lv-sec'), g = make('div', 'lv-ready'); s.append(make('h2', 'pg-h2', 'Ready to start'), make('p', 'pg-sub', 'Already worked out, so they open straight away.')); READY.forEach((p) => { const b = make('button', 'lv-pick'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, p.skill), make('span', 'pg-note', p.asc + ' \u00b7 ' + p.weapon)); b.append(face(p), m); b.addEventListener('click', () => start(p)); g.append(b); }); s.append(g); box.append(s); }
  }
  const face = (p) => { const s = make('span', 'lv-face'); s.innerHTML = ascArtHTML(p.asc, p.cls) || ''; if (!s.firstChild) s.append(pic(p.skill, null, 'swords', 'gem')); return s; };
  let late = false; document.addEventListener('focusout', (e) => { if (late && e.target.closest && e.target.closest('#view-level')) setTimeout(() => { if (late && !typing()) draw(); }, 200); });
  dash.draw('level_view', (box) => {
    if (VIEW !== 'level') return; if (typing()) { late = true; return; } late = false;   // not while someone types in it
    box.replaceChildren(); if (!D) { box.append(make('p', 'pg-note', bad ? 'Your plans did not load: ' + bad : 'Loading your plans\u2026')); return; }
    const p = on(); if (p) view(box, p); else pick(box);
  });
  // ----- on the first page, after the characters: the plans under way and the way in
  dash.draw('level_cards', (box) => {
    box.replaceChildren(); if (!D) return;
    Object.keys(D.plans).forEach((id) => { const p = D.plans[id], a = actOf(p, p.act), nx = a.tree.find((s) => !(p.done || {})[s.id]), b = make('button', 'lv-pick'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, titleOf(p)), make('span', 'pg-note', 'Levelling, act ' + p.act + ' of 6' + (nx ? '. Next passive: ' + nx.name : ''))); b.append(face(p), m); b.addEventListener('click', () => show(id)); box.append(b); });
    const b = make('button', 'lv-pick lv-new'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, 'Plan a new character'), make('span', 'pg-note', job ? 'Making a plan now' : 'Skills, supports and passives for each act')); b.append(make('span', 'nj-plus', '+'), m); b.addEventListener('click', () => show(null)); box.append(b);
  });
  { const b = document.getElementById('add-level'); if (b) b.addEventListener('click', () => { closeAdd(); show(null); }); }
  window.levelPlans = { show, at: () => open || '', merge, ready: READY, get doc() { return D; } };
  load();
})();
