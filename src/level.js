// ===== Levelling plans (30 Dec 2026): a character that is not made yet, planned act by act (analysis/scripts/levelplan.py). The page picks the build, shows the plan with the next step first,
// keeps what is ticked, and has the acts that are left planned again from the player's own tree. A file of its own: the live dashboard carries it in craft_engine.js. docs/levelling.md =====
(() => {
  const DATA = window.LEVEL_DATA || {}, SKILLS = DATA.skills || {}, BUILDS = DATA.builds || {}, TREES = DATA.trees || {}, CLS = { Duelist: ['Knight', 'Master at Arms'], Druid: ['Oracle', 'Shaman'], Huntress: ['Amazon', 'Ritualist', 'Spirit Walker'], Mercenary: ['Gemling Legionnaire', 'Tactician', 'Witchhunter'], Monk: ['Acolyte of Chayula', 'Invoker', 'Martial Artist'], Ranger: ['Deadeye', 'Pathfinder'], Shadow: ['Assassin', 'Infiltrator'], Sorceress: ['Chronomancer', 'Disciple of Varashta', 'Stormweaver'], Warrior: ['Smith of Kitava', 'Titan', 'Warbringer'], Witch: ['Abyssal Lich', 'Blood Mage', 'Infernalist', 'Lich'] };
  /* D: the saved document { plans: { id: { ...a plan, act: the act the player is on, done: { passive id: 1 } } }, ask: { asc, skill, weapon, act, code, id, at } }. open: the plan on screen, seen: the act on screen */
  let READY = DATA.plans || [], TEXT = DATA.texts || {}, chk = null, all = false;   // chk: the builds of top players being gathered for one plan
  let D = null, BASE = {}, turn = Promise.resolve(), bad = '', open = null, seen = 0, job = null, F = { asc: '', skill: '', weapon: '' }, form = false, timer = 0, note = '', mine = false;
  const app = () => !!window.LOCAL_APP, api = (body) => fetch('/api/levelplan', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'the app did not answer'); return j; });
  const ref = async (name) => { return userDoc(name || 'level_plans'); };
  // a button pressed on a phone leaves the field before it in focus, so a redraw asked for here lets go of it first; one that comes by itself waits until the field is left
  const typing = () => { const e = document.activeElement; return e && e.matches('#view-level :is(input, select, textarea)') ? e : null; };
  const draw = (own) => { const e = own !== false && typing(); if (e) e.blur(); ['level_view', 'level_cards'].forEach((d) => { try { dash.draw(d); } catch (e) { /* not on this page */ } }); };
  // what the live dashboard hands out is read-only, all the way down, and a change to it is dropped without a word (30 Dec 2026: a second plan, a tick and Remove all did nothing after a reload). So: work on a copy, save a copy
  const copy = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  async function load() { try { const d = await (await ref()).get(), v = d && copy(typeof d.data === 'function' ? d.data() : d.data); D = v && typeof v === 'object' ? v : {}; [D, D.plans].concat(Object.values(D.plans || {}).map((p) => p && p.done)).forEach((o) => { if (o) Object.keys(o).forEach((k) => { if (o[k] == null) delete o[k]; }); }); BASE = copy(D); bad = ''; } catch (e) { bad = (e && e.message) || 'unknown error'; } if (D && !D.plans) D.plans = {}; draw(); if (app()) poll(); else fetched(); }
  /** on the live dashboard the ready plans are documents of their own (local/tools/live_fold.py), read once, when this page is first opened. It never asks again by itself: a read that failed at once,
      with a redraw that asked again, froze the whole page (30 Dec 2026). A document's address has an even number of parts there */
  let asked = false, lost = '';
  async function team() {
    const n = DATA.live; if (!n || asked) return; asked = true;
    try { const db = await claude.use('db'), got = await Promise.all(Array.from({ length: n }, (_, i) => db.doc('data/team/level/plans' + (i ? '_' + (i + 1) : '')).get())); got.forEach((d) => { const v = d && copy(typeof d.data === 'function' ? d.data() : d.data); if (v) { READY = READY.concat(v.plans || []); Object.assign(TEXT, v.texts || {}); } }); if (!READY.length) lost = 'they are not there'; }
    catch (e) { lost = (e && e.message) || 'unknown error'; console.error('level plans', e); }
    draw(false);
  }
  /** the live dashboard: Claude leaves the finished plan in level_new, a document of its own, so that it never writes over what is ticked here meanwhile */
  async function fetched() { clearTimeout(timer); if (!D || !D.ask) return; try { const r = await ref('level_new'), d = await r.get(), v = d && copy(typeof d.data === 'function' ? d.data() : d.data); if (v && v.acts && v.acts.length) { if (await arrived(v)) await r.delete(); return; } } catch (e) { /* asked again below */ } timer = setTimeout(fetched, 60000); }
  async function arrived(P) { const q = D.ask || {}, old = q.id && D.plans[q.id]; let id = q.id; if (old) merge(old, P, q.ticks); else { id = newId(); D.plans[id] = Object.assign(P, { act: P.first || 1, done: {} }); } delete D.ask; if (!(await save())) return false; if (window.appSaw) window.appSaw('levelplan', { plan: P }); note = ''; toast('Levelling plan ready: ' + titleOf(D.plans[id])); if (VIEW === 'level' && (!open || open === id)) show(id); else draw(); return true; }
  /** only what changed since BASE, the document as it was last read or saved, one save at a time: a plan or a tick from another device stays (src/settings.js) */
  async function save() { const go = async () => { const now = copy(D), p = patchOf(BASE, now); if (Object.keys(p).length) await savePatch(await ref(), p, () => now); BASE = now; }; try { await (turn = turn.then(go, go)); return true; } catch (e) { toast('Not saved: ' + ((e && e.message) || 'unknown error')); return false; } }
  const moved = () => { if (window.backCheck) window.backCheck(); };   // a plan opened from the picker is a step for the back button (src/back.js)
  const newId = () => 'l' + Date.now().toString(36), titleOf = (p) => p.asc + ' with ' + p.skill, on = () => D && open && D.plans[open];
  const actOf = (p, n) => p.acts.find((a) => a.act === n) || p.acts[p.acts.length - 1], num = (v) => Math.round(v).toLocaleString('en-NZ');
  function show(id) { open = id; const p = on(); seen = p ? p.act : 0; form = !p; mine = false; chk = null; note = ''; showView('level'); draw(); moved(); }
  /** the ready plans keep what gems do in one list (TEXT): a plan of the player's own takes the words along, as the ready ones change */
  function worded(plan) { const P = JSON.parse(JSON.stringify(plan)); P.acts.forEach((a) => a.supports.concat(a.buffs, a.ascend).forEach((s) => { if (!s.text) s.text = TEXT[s.name] || ''; })); return P; }
  async function start(plan) { const id = newId(); D.plans[id] = Object.assign({}, worded(plan), { act: plan.first || 1, done: {} }); show(id); await save(); }
  // ----- a plan being made. In the app it runs here; on the live dashboard Claude does it in a chat, from what is asked for in the document
  async function make1(q) {
    note = ''; D.ask = Object.assign({ at: new Date().toISOString() }, q);
    if (app()) { try { job = { state: 'running', stage: 'Getting ready', asc: q.asc, skill: q.skill }; draw(); await api({ asc: q.asc, skill: q.skill, weapon: q.weapon || '', act: q.act || 1, code: q.code || '', top: q.top || null, have: q.have || null }); ['code', 'top', 'have'].forEach((k) => { delete D.ask[k]; }); await save(); poll(); } catch (e) { job = null; note = 'Not started: ' + e.message + '.'; draw(); } return; }
    chat(q); draw(); await save(); fetched();
  }
  const chatText = (q) => 'Make a levelling plan for my PoE2 characters dashboard' + DASH_AT + ': ' + q.asc + ' with ' + q.skill + (q.weapon ? ', ' + q.weapon : '') + (q.act > 1 || q.have ? ', from act ' + q.act + ' on, from what is saved with the request' : '') + (q.top ? ', by the ' + q.top.length + ' builds of top players saved with it' : q.check ? '. First read what top players of it take, in the browser, as analysis/references/top-trees.md says' : '') + '. Follow docs/levelling.md in the GitHub repository Edenscape/poe-dashboard (How to run it, then For the live dashboard). The request is in the document level_plans of my own space in it, under ask.';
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
    const was = JSON.stringify(job); job = s.state === 'running' ? s : null; if (s.state === 'failed') { note = 'The last plan did not finish: ' + String(s.error || 'it stopped').replace(/\.$/, '') + '.'; api({ stop: true }).catch(() => {}); }
    if (was !== JSON.stringify(job) || s.state === 'failed') draw(false); if (job) timer = setTimeout(poll, 4000);
  }
  /** a plan made again: the acts behind the player stay as they were, the rest is the new one. What was ticked in the act it starts from is in the new plan's `have`, so it is planned round and no longer listed: its rows
      go back on top, ticked. ticks: it was made from the ticks, so one set while it was being made still stands. From a build code it does not: the code says what is taken */
  function merge(old, r, ticks) {
    const have = new Set((r.have || []).map(Number)), was = old.acts.find((a) => a.act === r.first), kept = (k) => (was ? was[k] : []).filter((s) => old.done[s.id] && s.ids.every((i) => have.has(Number(i)))); old.done = old.done || {};
    if (!ticks) r.acts.forEach((a) => a.tree.concat(a.ascend).forEach((s) => { delete old.done[s.id]; }));
    if (r.acts[0]) ['tree', 'ascend'].forEach((k) => { r.acts[0][k] = kept(k).concat(r.acts[0][k]); });
    old.acts = old.acts.filter((a) => a.act < r.first).concat(r.acts); old.act = Math.max(old.act, r.first); ['have', 'goal', 'league', 'pv', 'patch', 'first', 'made', 'start'].forEach((k) => { old[k] = r[k]; });
  }
  // ----- a plan from before the game's last patch, or from another league (30 Dec 2026). The nightly job says where the game is and which patch the planner's tools are on (`game` in cr_prices.json, local/tools/refresh.py).
  // Made again on tools that have not moved it would come out the same, so the button waits until they have
  const v3 = (v) => String(v || '').split('.').slice(0, 3).map(Number), older = (a, b) => { const x = v3(a), y = v3(b), i = [0, 1, 2].find((k) => (x[k] || 0) !== (y[k] || 0)); return i !== undefined && (x[i] || 0) < (y[i] || 0); };
  const game = () => { let d; try { d = dash.data('cr_prices'); } catch (e) { return null; } return (d && d.status === 'ok' && d.data && d.data.game) || null; }, leagueNow = () => (game() || {}).league || DATA.league;
  function aged(p) {
    const g = game(); if (!g || !g.now) return null;
    const own = p.patch === undefined ? '1.0.1' : p.patch, patch = !!own && older(own, g.now), league = !!(g.league && p.league && g.league !== p.league); if (!patch && !league) return null;   // the first plans did not keep their patch: they are all from 1.0.1
    const now = v3(g.now).join('.');
    return { can: (!patch || !!g.tools && !older(g.tools, g.now)) && (!league || DATA.league === g.league), short: league ? 'From ' + p.league : 'From before patch ' + now,
      long: league ? 'This plan is from ' + p.league + (patch ? ', before patch ' + now + '.' : ', and the league is now ' + g.league + '.') : 'This plan was made before patch ' + now + '.' };
  }
  /** what a plan has taken by now: the acts behind, and what is ticked in this one */
  function sofar(p) { const s = new Set(takenBy(p, p.act)), a = actOf(p, p.act), done = p.done || {}; a.tree.concat(a.ascend).forEach((t) => { if (done[t.id]) t.ids.forEach((i) => s.add(Number(i))); }); return s.size ? { nodes: [...s], level: p.act > 1 ? actOf(p, p.act - 1).lvl : 1 } : null; }
  async function afresh(id) {
    const p = D.plans[id], have = sofar(p);
    if (p.act === 1 && !have) { await team(); const r = READY.find((x) => x.asc === p.asc && x.skill === p.skill && x.weapon === p.weapon && !aged(x)); if (r) { merge(p, worded(r)); draw(); if (await save()) toast('Made again: ' + titleOf(p)); return; } }   // nothing taken yet, and a new one is ready
    make1({ asc: p.asc, skill: p.skill, weapon: p.weapon, act: p.act, have, id, ticks: true });
  }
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
  /** a passive as this plan's class sees it: a few near the start are other ones for each class (forClass in core.js) */
  const seenAs = (p, id) => { const n = rows() && BY.get(Number(id)); return n ? Object.assign({}, n, window.forClass ? window.forClass(Number(id), p.cls || '', p.asc) : null) : null; };
  const effect = (p, id) => String((seenAs(p, id) || {}).effect || ''), nameAs = (p, s) => (seenAs(p, s.id) || {}).name || s.name;
  const gains = (s) => { const w = make('span', 'lv-g'), L = []; if (s.dps >= 0.5) L.push('+' + num(s.dps) + '% damage'); if (s.ehp >= 0.5) L.push('+' + num(s.ehp) + '% EHP'); if (s.dps <= -0.5) L.push('\u2212' + num(-s.dps) + '% damage'); if (s.ehp <= -0.5) L.push('\u2212' + num(-s.ehp) + '% EHP'); w.textContent = L.join(', '); return w; };
  const read = (p) => !!(p.goal && p.goal.who), basis = (g, lg) => (!g || !g.who ? { k: 'pob', t: 'Path of Building only', long: 'No top player\u2019s tree was read for this one, so the passives rest on Path of Building alone.' } : g.checked ? { k: 'now', t: g.n + ' top players you checked', long: 'The passives follow the ' + g.n + ' top players you checked.' } : { k: g.league === lg ? 'now' : 'old', t: num(g.n) + ' top players, ' + (g.league === lg ? 'this league' : 'an older league'), long: 'The passives follow ' + num(g.n) + ' top players of ' + g.who + (g.league === lg ? ', this league.' : ', most from an older league (' + g.league.split(', ').pop() + ').') }),
    expect = (asc, skill) => { const t = TREES[asc + '|' + skill], u = t || TREES[asc]; return basis(u ? { who: t ? asc + ' with ' + skill : asc, n: u[0], league: u[1] } : null, leagueNow()); }, old = (p) => basis(p.goal, leagueNow()).k === 'old', people = (p, s) => (s.top >= 5 ? s.top + (old(p) ? '% of top players took it in an older league' : p.goal && p.goal.main ? '% of top players have it in their main tree' : '% of top players take it') : !read(p) ? 'It is close by and measures well' : p.goal.main ? 'Few top players have it in their main tree: it is close by and measures well' : 'Not a usual pick of top players: it is close by and measures well');
  // ----- the plan
  function row(name, kind, sym, title, sub, right) { const r = make('div', 'lv-r'), m = make('div', 'lv-rm'); r.append(pic(name, null, sym, kind)); m.append(make('b', null, title || name)); if (sub) m.append(make('span', 'pg-note', sub)); r.append(m); if (right) r.append(right); return r; }
  function view(box, p) {
    const a = actOf(p, seen), now = a.act === p.act, done = p.done || {}, left = a.tree.filter((s) => !done[s.id]), next = left[0], prev = p.acts.filter((x) => x.act < a.act).pop();
    const side = make('aside', 'lvp-s'), main = make('div', 'lvp-m'); if (window.frostFor) window.frostFor(p.asc, p.cls); box.append(side, main);
    // the column: what to press in this act
    const pct = (v) => '+' + num(v) + '%', fold = (cls, t, ...x) => { const d = make('details', 'nj-fold ' + cls); d.append(make('summary', null, t), ...x); return d; };
    side.append(make('p', 'lvp-u', a.until ? 'Until act ' + a.until : 'Main skill'), pic(a.skill, 'lvp-g', 'swords', 'gem'), make('h2', null, a.skill)); if (a.until) side.append(make('p', 'lvp-u', 'Then ' + p.skill));
    const srow = (x, right) => { const d = make('details', 'lvp-r'), t = make('summary'); t.append(pic(x.name, null, 'up', 'gem'), make('b', null, x.name), right); d.append(t, make('p', null, x.text || 'No description of this one.')); return d; }, sups = make('div', 'lvp-l');
    a.supports.forEach((x) => sups.append(srow(x, x.gain >= 0.5 ? make('span', 'num', pct(x.gain)) : make('span', 'lv-p', x.top + '% use it')))); side.append(sups);
    if (a.buffs.length) { const used = a.buffs.reduce((q, b) => q + b.spirit, 0), L = make('div', 'lvp-l'); a.buffs.forEach((b) => L.append(srow(b, make('span', 'lv-p', String(b.spirit))))); side.append(make('h3', null, 'Spirit, ' + used + ' of about ' + a.spirit), L); }
    const why = [a.until ? (a.guide ? 'Levelling guides use ' + a.skill + ' too. ' : '') + p.skill + ' can be cut from act ' + a.until + '.' + (a.alts && a.alts.length ? ' Close behind: ' + a.alts.join(' or ') + '.' : '') : 'From a level ' + a.gem + ' uncut gem.' + (a.stay ? ' Path of Building still shows more damage for ' + a.stay + ' here: stay with that one if this feels weak.' : '')];
    if (a.supports.length) why.push('The figures are damage on one target.' + (a.sockets > a.supports.length ? ' You may have a socket more by now: put in what you like.' : '')); if ((a.also || []).length) why.push('Top players also use, and you can cut by now: ' + a.also.map((x) => x.name + ' (' + x.top + '%)').join(', ') + '.');
    side.append(fold('lvp-w', 'Why these', ...why.map((t) => make('p', 'pg-note', t))));
    const ends = make('div', 'lvp-e'); if (window.planner) ends.append(window.planner.box('level', (P) => P.level(p, (s) => people(p, s), (s) => nameAs(p, s)))); side.append(ends);
    // the page: the act, its passives in order, and the gear
    const acts = make('div', 'lv-acts'), bs = basis(p.goal, leagueNow()), bt = make('button', 'lv-link', 'Check top players'); bt.type = 'button'; bt.addEventListener('click', () => { chk = chk && chk.id === open ? null : { id: open, list: [], msg: '' }; draw(); if (chk) { const e = document.querySelector('.lv-check'); if (e) e.scrollIntoView({ block: 'nearest' }); } }); bt.setAttribute('aria-expanded', String(!!(chk && chk.id === open))); ends.append(bt);
    main.append(make('h1', 'nj-name', p.asc)); acts.setAttribute('role', 'group'); acts.setAttribute('aria-label', 'Act');
    p.acts.forEach((x) => { const b = make('button', 'lv-act' + (x.act === a.act ? ' on' : '') + (x.act < p.act ? ' past' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(x.act === a.act)); b.append(make('b', null, 'Act ' + x.act), make('span', null, 'Level ' + x.lvl), make('small', null, x.act === p.act ? 'You are here' : x.boss)); b.addEventListener('click', () => { seen = x.act; draw(); }); acts.append(b); }); main.append(acts);
    const ag = aged(p); if (ag) {
      const w = make('div', 'lv-basis lv-old'), id = open, first = p.act === 1 && !sofar(p); w.append(make('p', null, ag.long + ' Skills and passives may have changed since.' + (ag.can ? first ? '' : ' What you ticked stays.' : ' The planner has not caught up yet. Once it has, you can plan ' + (first ? 'it' : 'the rest') + ' again here.')));
      if (ag.can && !job && (app() || !D.ask)) { const b = make('button', 'pg-btn', first ? 'Plan it again' : 'Plan the rest again'); b.type = 'button'; b.addEventListener('click', () => { b.disabled = true; afresh(id); }); w.append(b); } main.append(w);
    }
    if (bs.k !== 'now') { const w = make('div', 'lv-basis ' + bs.k); w.append(make('p', null, bs.long)); main.append(w); }
    if (chk && chk.id === open) check(main, { asc: p.asc, skill: p.skill, weapon: p.weapon, act: p.act, id: open, have: sofar(p), ticks: true });
    status(main);
    const g = make('div', 'lv-g2'), l = make('div', 'lv-c'), r = make('div', 'lv-c'), way1 = make('section', 'lv-way'), wh = make('div', 'lvp-h'); g.append(l, r); main.append(g);
    // passives: the next cluster open, the others a press away; the number is the one on the map
    l.append(way1); wh.append(make('h2', 'pg-h2', 'Passives'), make('span', 'lv-p', (prev ? a.points - prev.points : a.points) + ' points')); way1.append(wh);
    const ol = make('ol', 'lv-list'); a.tree.forEach((s, i) => {
      const nm = nameAs(p, s), li = make('li', 'lv-s' + (done[s.id] ? ' done' : '') + (s === next ? ' next' : '')), t = make('button', 'lv-tick'), m = make('details', 'lv-m'), top = make('summary', 'lv-mt'), way = s.ids.length - 1, w = make('span', 'lv-rm'), gain = s.dps >= 0.5 ? pct(s.dps) : s.ehp >= 0.5 ? pct(s.ehp) + ' EHP' : '';
      t.type = 'button'; t.setAttribute('aria-pressed', String(!!done[s.id])); t.setAttribute('aria-label', (done[s.id] ? 'Not taken: ' : 'Taken: ') + nm); t.append(make('span', null, done[s.id] ? '\u2713' : String(i + 1)));
      t.addEventListener('click', () => { p.done = p.done || {}; if (done[s.id]) delete p.done[s.id]; else p.done[s.id] = 1; draw(); save(); });
      w.append(make('b', null, nm), make('span', 'lv-p', s.ids.length + (s.ids.length === 1 ? ' point' : ' points') + (s.top >= 5 ? ', ' + s.top + '% take it' : ''))); top.append(pic(nm, null, 'tree', 'node'), w); if (gain) top.append(make('b', 'num', gain)); m.append(top); m.open = s === next;
      m.append(make('p', 'lv-e', effect(p, s.id).replace(/ \/ /g, '. '))); const w2 = make('p', 'pg-note'); if (s.idle) w2.append('Shows nothing at this level yet, so it may pay later. ' + people(p, s) + '.'); else w2.append(gains(s), '. ' + people(p, s) + '.'); m.append(w2); if (way) m.append(make('p', 'pg-note', 'On the way: ' + names(p, s) + '.' + (p.attr && /Attribute/.test(names(p, s)) ? ' Pick ' + p.attr + ' on the attribute ones.' : '')));
      li.append(t, m); ol.append(li);
    });
    if ((a.small || []).length) { const li = make('li', 'lv-s small'); li.append(make('span', 'lv-tick'), make('p', 'pg-note', 'Last ' + (a.small.length === 1 ? 'point' : a.small.length + ' points') + ': ' + count(p, a.small) + '.')); ol.append(li); }
    way1.append(ol);
    if (a.ascend.length) { const s = make('section', 'lv-sec lv-trial'); s.append(make('h2', 'pg-h2', 'Trial of Ascendancy')); a.ascend.forEach((x) => { const ok = done[x.id], b = make('button', 'pg-btn', ok ? 'Taken' : 'Mark as taken'); b.type = 'button'; b.setAttribute('aria-pressed', String(!!ok)); b.addEventListener('click', () => { p.done = p.done || {}; if (ok) delete p.done[x.id]; else p.done[x.id] = 1; draw(); save(); }); s.append(row(x.name, 'node', 'tree', x.name, (x.text || '') + ' (' + x.top + '% of top players' + (old(p) ? ', older league' : '') + '.)', b)); }); l.append(s); }
    r.append(map(p, a, now ? next : null));
    const ge = make('section', 'lv-sec lv-gear'), gr = (name, sym, t, sub) => { const e = make('div', 'lv-r'), m = make('span', 'lv-rm'); e.append(pic(name, null, sym)); m.append(make('b', null, t), make('span', 'pg-note', sub)); e.append(m); return e; };
    ge.append(make('h2', 'pg-h2', 'Gear'), gr(a.weapon || p.weapon, 'swords', a.weapon || p.weapon, 'Weapon first, it does the most'), gr(SLOT_PIC.body, 'body', 'Life on everything', 'Then missing resistances'), gr(SLOT_PIC.boots, 'boots', 'Movement speed', 'Boots')); r.append(ge);
    // on to the next act, or the rest again from the player's own tree
    const f = make('div', 'lv-foot'), nx = p.acts.find((x) => x.act > a.act);
    if (now && nx) { const b = make('button', 'nj-btn', 'Act ' + a.act + ' done'); b.type = 'button'; b.addEventListener('click', () => { p.act = nx.act; seen = nx.act; draw(); save(); const e = document.querySelector('.lv-acts'); if (e) e.scrollIntoView({ block: 'start' }); toast('On to act ' + nx.act + '.', { label: 'Undo', run: () => { p.act = a.act; seen = a.act; draw(); save(); } }); }); f.append(b); }
    else if (!now) { const b = make('button', 'pg-btn', 'I am in act ' + a.act); b.type = 'button'; b.addEventListener('click', () => { p.act = a.act; draw(); save(); }); f.append(b); }
    else f.append(make('p', 'pg-note', 'The campaign is done. Add the character with its build code, and the ordinary analysis takes over.'));
    if (!mine) { const b = make('button', 'pg-btn', 'My tree is different'); b.type = 'button'; b.addEventListener('click', () => { mine = true; draw(); }); f.append(b); } l.append(f); if (mine) l.append(again(p));
    const d = make('details', 'nj-panel lv-how'); d.append(make('summary', null, 'How this plan was made'), make('p', 'pg-sub', 'Every step was measured in Path of Building on a character of that level in plain gear: life and one resistance a piece, one good line on the weapon. Yours will be better or worse, but what comes first mostly stays the same.'),
      make('p', 'pg-sub', 'Take the passives from the top. At a lower level than ' + a.lvl + '? Stop where your points end. The passives lead to what ' + (p.goal && p.goal.who ? (p.goal.n ? num(p.goal.n) + ' top ' : 'top ') + 'players of ' + p.goal.who + (p.goal.league ? ' took (' + p.goal.league + (p.league && p.league !== p.goal.league ? ', an older league: too few have played this one yet' : '') + ')' : '') : 'measures best, as no top players of it were read') + '. Nothing is refunded between acts. In the first two acts 1% of EHP counts for half of 1% of damage, later as much.'),
      make('p', 'pg-sub', 'Not in it: quest choices, unique items, runes, jewels and how a skill feels. Weapon set passives are spent on the main tree. Nobody has played this plan yet.'), make('p', 'pg-note', p.skill + ', ' + p.weapon + '. Made ' + p.made + '.')); main.append(d);
    const e = make('p', 'lv-end'), all = make('button', 'lv-link', 'All plans'), rm = make('button', 'lv-link', 'Remove this plan'); [all, rm].forEach((b) => { b.type = 'button'; }); all.addEventListener('click', () => show(null));
    rm.addEventListener('click', async () => { const id = open, keep = D.plans[id]; delete D.plans[id]; show(null); if (await save()) toast('Removed ' + titleOf(keep) + '.', { label: 'Undo', run: () => { D.plans[id] = keep; show(id); save(); } }); }); e.append(all, rm); main.append(e);
  }
  const names = (p, s) => count(p, s.ids.filter((i) => i !== s.id)), count = (p, ids) => { const m = new Map(); ids.forEach((i) => { const n = (seenAs(p, i) || {}).name || 'a small passive'; m.set(n, (m.get(n) || 0) + 1); }); return [...m].map(([n, c]) => n + (c > 1 ? ' \u00d7' + c : '')).join(', '); };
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
  /** checking against top players, at the moment the player wants it: poe.ninja lets nothing but a browser read its builds, so the player copies three or more codes with its own button (or Claude reads them) */
  function check(box, q) {
    const w = make('section', 'lv-check'), ol = make('ol', 'lv-steps'), a = make('a', null, 'Open the top ' + q.asc + ' builds with ' + q.skill), ta = make('textarea', 'pg-code'), ul = make('div'), msg = make('p', 'pg-note', chk.msg), go = make('button', 'nj-btn', q.id ? 'Plan again from these' : 'Make the plan from these'), no = make('button', 'lv-link', 'Cancel'), b = make('div', 'pg-btns'), st = (...x) => { const l = make('li'); l.append(...x); ol.append(l); }, NEED = 3;
    a.href = 'https://poe.ninja/poe2/builds/' + String(DATA.league || '').toLowerCase().replace(/[^a-z0-9]/g, '') + '?class=' + encodeURIComponent(q.asc) + '&skills=' + encodeURIComponent(q.skill) + '&min-level=90'; a.target = '_blank'; a.rel = 'noopener noreferrer'; st(a, ' on poe.ninja.'); st('Open a character near the top and press ', make('b', null, 'Copy PoB code'), '.'); st('Paste it below. Do that for three or more: five is better.');
    ta.rows = 2; ta.placeholder = 'Paste a build code here'; ta.setAttribute('aria-label', 'Build code of a top player'); msg.setAttribute('role', 'status'); go.type = no.type = 'button';
    const show1 = () => { ul.replaceChildren(); chk.list.forEach((x, i) => { const r = make('div', 'lv-r'), rm = make('button', 'lv-link', 'Remove'); rm.type = 'button'; rm.addEventListener('click', () => { chk.list.splice(i, 1); chk.msg = ''; show1(); }); const m = make('div', 'lv-rm'); m.append(make('b', null, 'Level ' + x.level + ' ' + x.asc), make('span', 'pg-note', x.nodes.length + ' passives' + (x.sup.length ? ', ' + x.sup.length + ' supports on ' + q.skill : ', without ' + q.skill))); r.append(m, rm); ul.append(r); }); go.disabled = chk.list.length < NEED || !!job; msg.textContent = chk.msg || (chk.list.length ? chk.list.length + (chk.list.length < NEED ? ' of ' + NEED : ' builds') : ''); };
    ta.addEventListener('input', async () => { const c = ta.value.trim(); if (c.length < 60) return; ta.value = ''; try { const xml = await decodeBuild(c), P = parseProfile(xml), doc = new DOMParser().parseFromString(xml, 'text/xml'), G = [...doc.querySelectorAll('Skill')].map((s) => [...s.querySelectorAll('Gem')].map((g) => g.getAttribute('nameSpec') || '')).find((s) => s.includes(q.skill)) || [], x = { asc: P.asc, cls: P.cls, level: P.level || 0, nodes: P.nodeIds.map(Number).filter(Boolean), sup: G.filter((n) => n && n !== q.skill) }, key = x.nodes.join();
      chk.msg = x.asc !== q.asc ? 'That one is a ' + (x.asc || x.cls || 'build with no Ascendancy') + ', and this plan is for a ' + q.asc + '.' : chk.list.some((y) => y.nodes.join() === key) ? 'That one is in the list already.' : x.nodes.length < 60 ? 'That one has only ' + x.nodes.length + ' passives. Pick a character of level 90 or more.' : ''; if (!chk.msg) chk.list.push(x); } catch (e) { chk.msg = /^https?:/i.test(c) ? 'That is a link. Open it, and press Copy PoB code there.' : 'That does not look like a Path of Building code.'; } show1(); });
    const run = (more) => { const id = q.id; chk = null; make1(Object.assign({ act: 1 }, q, more, id ? { id } : {})); }; go.addEventListener('click', () => { go.disabled = true; run({ top: chk.list.slice(0, 12) }); }); no.addEventListener('click', () => { chk = null; draw(); });
    b.append(go, no); if (!app()) { const c = make('button', 'lv-link', 'Ask Claude to read them instead'); c.type = 'button'; c.addEventListener('click', () => run({ check: 1 })); b.append(c); } w.append(make('h2', 'pg-h2', 'Check against top players'), ol, ta, ul, msg, b); box.append(w); show1();
  }
  // ----- picking the build
  const named = (s) => Object.keys(SKILLS).find((x) => x.toLowerCase() === String(s).trim().toLowerCase()) || '';
  // the skills with these letters: a name that starts with them first, then a word of it that does, then anywhere in it. With nothing typed, all of them
  function matches(s) { const q = String(s).trim().toLowerCase(), at = (n) => { const x = n.toLowerCase(); return x.startsWith(q) ? 0 : x.includes(' ' + q) ? 1 : x.includes(q) ? 2 : 3; }; return q ? Object.keys(SKILLS).filter((n) => at(n) < 3).sort((a, b) => at(a) - at(b) || a.localeCompare(b)) : Object.keys(SKILLS); }
  /** the skill: a box to type in with the skills under it to press. Not the browser's own list (datalist): an iPhone shows none, so there you had to know the whole name */
  function skillField(changed) {
    const w = make('div', 'nj-lab lv-sk'), l = make('label', 'lv-vh', 'Main skill'), i = make('input', 'nj-input'), u = make('div', 'lv-opts'); let at = -1, L = [];
    l.htmlFor = i.id = 'lv-skill'; u.id = 'lv-skills'; u.hidden = true; u.setAttribute('role', 'listbox'); u.setAttribute('aria-label', 'Skills'); i.type = 'text'; i.value = F.skill; i.placeholder = 'Skill'; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); i.setAttribute('autocapitalize', 'words'); i.setAttribute('enterkeyhint', 'done');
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
  // ----- what comes from a league before this one, folded under the rest (1 Jan 2027). It stays open through a redraw once opened
  const PAST = {}, before = (q) => { const L = [...new Set(q.flatMap((g) => String(g || '').split(', ')))].filter((n) => n && n !== leagueNow()); return L.length === 1 ? L[0] : 'older leagues'; };
  function past(key, words, grid) {
    const d = make('details', 'nj-fold lv-past'), t = make('summary'); t.append(make('b', null, 'Previous league'), make('span', 'pg-note', words)); d.open = !!PAST[key]; d.addEventListener('toggle', () => { PAST[key] = d.open; }); d.append(t, grid); return d;
  }
  let SHUT = null; document.addEventListener('click', (e) => { if (SHUT) SHUT(e); });
  function pick(box) {
    const top = make('header', 'lv-top'); box.append(top); top.append(make('h1', 'nj-name', 'New character'));
    const saved = Object.keys(D.plans); if (saved.length) { const s = make('section', 'lv-sec'); s.append(make('h2', 'pg-h2', 'Your plans')); const sl = make('div', 'lv-ready'), so = make('div', 'lv-ready'), was = (p) => !!p.league && p.league !== leagueNow(); saved.forEach((id) => { const p = D.plans[id], b = make('button', 'lv-pick'); b.type = 'button'; b.append(face(p, 1), (() => { const m = make('span', 'lv-rm'); m.append(make('b', null, titleOf(p)), make('span', 'pg-note', 'Act ' + p.act + ' of 6')); const ag = aged(p); if (ag) m.append(make('span', 'lv-tag pob', ag.short)); return m; })()); b.addEventListener('click', () => show(id)); (was(p) ? so : sl).append(b); }); if (sl.firstChild) s.append(sl); if (so.firstChild) s.append(past('plans', so.children.length + (so.children.length === 1 ? ' plan from ' : ' plans from ') + before(saved.map((id) => D.plans[id]).filter(was).map((p) => p.league)), so)); box.append(s); }
    const f = make('form', 'lv-form'), asc = make('select', 'nj-input nj-select'), we = make('select', 'nj-input nj-select'), go = make('button', 'nj-btn', 'Plan'), lab = (s, e) => { const l = make('label', 'nj-lab'); e.setAttribute('aria-label', s); l.append(e); return l; }, wl = lab('Weapon', we);
    asc.id = 'lv-asc'; we.id = 'lv-weapon'; asc.append(new Option('Any ascendancy', '')); Object.keys(CLS).forEach((c) => { const o = make('optgroup'); o.label = c; CLS[c].forEach((a) => o.append(new Option(a, a))); asc.append(o); }); asc.value = F.asc;
    const say = make('div', 'lv-hint'), top1 = make('section', 'lv-sec'), rdy = (a, s) => READY.find((x) => x.asc === a && x.skill === s && (!F.weapon || F.weapon === x.weapon)), num0 = (n) => Number(n).toLocaleString('en-NZ'), tag = () => make('span', 'lv-tag pob', 'By Path of Building only');
    const hint = () => { say.replaceChildren(); const n = named(F.skill); if (!F.asc || !n || rdy(F.asc, n)) return; const b = expect(F.asc, n), c = make('button', 'pg-btn', 'Check top players first'); c.type = 'button'; c.addEventListener('click', () => { F.skill = n; chk = { id: '', list: [], msg: '' }; note = ''; draw(); }); say.append(make('p', b.k === 'pob' ? 'lv-warn' : null, b.k === 'pob' ? 'No top player\u2019s tree has been read for ' + F.asc + ', so this plan would rest on Path of Building alone.' : 'This plan would follow ' + b.t.replace(',', ' of ' + (TREES[F.asc + '|' + n] ? 'this build' : F.asc) + ',') + '.'), c); };
    const list = () => { top1.replaceChildren(); const L = Object.keys(BUILDS).filter((a) => !F.asc || a === F.asc).reduce((q, a) => q.concat(BUILDS[a].map(([s, n]) => ({ asc: a, skill: s, n }))), []).sort((x, y) => y.n - x.n);
      L.forEach((x) => { const r = x.r = READY.find((y) => y.asc === x.asc && y.skill === x.skill), t = TREES[x.asc + '|' + x.skill] || TREES[x.asc]; x.bs = r ? basis(r.goal, leagueNow()) : expect(x.asc, x.skill); x.lg = r ? (r.goal || {}).league : t && t[1]; });
      const now = L.filter((x) => x.bs.k !== 'old'), ago = L.filter((x) => x.bs.k === 'old'), few = now.slice(0, all || F.asc ? 99 : 12), g = make('div', 'lv-ready'), g2 = make('div', 'lv-ready'); top1.append(make('h2', 'pg-h2', F.asc ? 'Most played ' + F.asc : 'Most played' + (leagueNow() === DATA.league ? '' : ' in ' + DATA.league))); const say1 = !L.length ? 'The most played ' + F.asc + ' builds use minions, or skills Path of Building shows no damage for. Any skill in the list above can still be planned.' : lost ? 'The plans did not load (' + lost + '): reload the page to try again.' : DATA.live && !READY.length ? 'Loading the plans\u2026' : !now.length ? 'None of these follows this league\u2019s top players yet.' : ''; if (say1) top1.append(make('p', 'pg-sub', say1));
      const put = (x, to) => { const r = x.r, b = make('button', 'lv-pick'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, x.skill), make('span', 'lv-as', x.asc), make('span', 'pg-note', (r ? r.weapon + ', ' : '') + num0(x.n) + ' playing')); if (x.bs.k === 'pob') m.append(tag()); else if (!r && !(DATA.live && !READY.length)) m.append(make('span', 'lv-tag', 'Takes 10 to 20 minutes')); b.append(face({ asc: x.asc, cls: Object.keys(CLS).find((c) => CLS[c].includes(x.asc)), skill: x.skill }, 1), m); b.addEventListener('click', () => { if (r) { start(r); return; } F = { asc: x.asc, skill: x.skill, weapon: '' }; note = ''; draw(); const t2 = document.querySelector('.lv-form'); if (t2) t2.scrollIntoView({ block: 'center' }); }); to.append(b); }; few.forEach((x) => put(x, g)); ago.forEach((x) => put(x, g2)); if (few.length) top1.append(g);
      if (now.length > few.length) { const b = make('button', 'lv-link', (now.length - few.length) + ' more'); b.type = 'button'; b.addEventListener('click', () => { all = true; list(); }); top1.append(b); }
      if (ago.length) top1.append(past('ready', ago.length + (ago.length === 1 ? ' build' : ' builds') + ' with passives from ' + before(ago.map((x) => x.lg)), g2)); };
    const quiet = () => { note = ''; hint(); box.querySelectorAll('.lv-note').forEach((n) => n.remove()); };   // what was wrong is being put right
    const fits = () => { const W = SKILLS[named(F.skill)] || []; if (!W.includes(F.weapon)) F.weapon = ''; we.replaceChildren(new Option('Any weapon', ''), ...W.map((w) => new Option(w, w))); we.value = F.weapon; wl.hidden = W.length < 2; };   // asked for only when there is a choice
    asc.addEventListener('change', () => { F.asc = asc.value; quiet(); list(); }); we.addEventListener('change', () => { F.weapon = we.value; quiet(); }); go.type = 'submit'; go.disabled = !!job;
    const sk = skillField(() => { fits(); quiet(); }); fits();
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const L = matches(F.skill), n = named(F.skill) || (F.skill.trim() && L.length === 1 ? L[0] : ''); if (n) F.skill = n;
      if (!F.asc) { note = 'Pick an ascendancy first.'; draw(); return; } if (!n) { note = !F.skill.trim() ? 'Pick the main skill first.' : L.length ? 'Pick one of the skills with \u201c' + F.skill.trim() + '\u201d in the name.' : 'No skill gem is called \u201c' + F.skill.trim() + '\u201d.'; draw(); return; }
      chk = null; const r = rdy(F.asc, F.skill); if (r) start(r); else make1({ asc: F.asc, skill: F.skill, weapon: F.weapon, act: 1 });
    });
    f.append(lab('Ascendancy', asc), sk, wl, go); box.append(f); if (chk && !chk.id) check(box, { asc: F.asc, skill: F.skill, weapon: F.weapon }); else box.append(say); status(box); hint(); list(); box.append(top1); team();
  }
  const face = (p, gem) => { const s = make('span', 'lv-face'); s.innerHTML = ascArtHTML(p.asc, p.cls, true) || ''; if (!s.firstChild) { s.append(pic(p.skill, null, 'swords', 'gem')); return s; } if (!gem) return s; const w = make('span', 'lv-fg'), g = pic(p.skill, null, 'swords', 'gem'); w.append(s); if (!g.classList.contains('px-sym')) w.append(g); return w; };
  let late = false; document.addEventListener('focusout', (e) => { if (late && e.target.closest && e.target.closest('#view-level')) setTimeout(() => { if (late && !typing()) draw(); }, 200); });
  dash.draw('level_view', (box) => {
    if (VIEW !== 'level') return; if (typing()) { late = true; return; } late = false;   // not while someone types in it
    box.replaceChildren(); if (!D) { box.append(make('p', 'pg-note', bad ? 'Your plans did not load: ' + bad : 'Loading your plans\u2026')); return; }
    const p = on(), V = document.getElementById('view-level'); if (V) V.dataset.at = p ? 'plan' : 'pick'; if (p) view(box, p); else pick(box);
  });
  // ----- on the first page, after the characters: the plans under way and the way in
  dash.draw('level_cards', (box) => {
    box.replaceChildren(); if (!D) return;
    Object.keys(D.plans).forEach((id) => { const p = D.plans[id], a = actOf(p, p.act), nx = a.tree.find((s) => !(p.done || {})[s.id]), b = make('button', 'lv-pick'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, titleOf(p)), make('span', 'pg-note', 'Levelling, act ' + p.act + ' of 6' + (nx ? '. Next passive: ' + nameAs(p, nx) : ''))); b.append(face(p), m); b.addEventListener('click', () => show(id)); box.append(b); });
    const b = make('button', 'lv-pick lv-new'), m = make('span', 'lv-rm'); b.type = 'button'; m.append(make('b', null, 'New character'), make('span', 'pg-note', job ? 'Making a plan now' : 'Skills and passives for each act')); b.append(make('span', 'nj-plus', '+'), m); b.addEventListener('click', () => show(null)); box.append(b);
  });
  { const b = document.getElementById('add-level'); if (b) b.addEventListener('click', () => { closeAdd(); show(null); }); }
  window.levelPlans = { show, at: () => open || '', merge, get doc() { return D; } };
  load();
})();
