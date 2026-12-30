/* ===================== planner.js: a plan followed inside the game (31 Dec 2026) =====================
   Path of Exile 2 reads .build files from Documents\My Games\Path of Exile 2\BuildPlanner and shows them on its own passive tree and in the gem window, with a note on each passive
   (pathofexile.com/developer/docs/game, Build Planner, marked experimental). A levelling plan and the recommended tree become one here. The Windows app saves it into that folder
   (app/buildplan.go), a browser downloads it. The game's names for passives and gems are in local/data/build_ids.json (local/tools/build_ids.py). docs/levelling.md, In the game. */
(() => {
  let IDS = null, wait = null; const app = () => !!window.LOCAL_APP;
  const ids = () => IDS ? Promise.resolve(IDS) : wait || (wait = (async () => {
    const v = app() ? await fetch('/build_ids.json').then((r) => { if (!r.ok) throw new Error('the list of game names is not there'); return r.json(); })
      : await (async () => { const db = await claude.use('db'); if (!db) throw new Error('not available in this view'); const d = await db.doc('data/team/level/ids').get(), x = d && (typeof d.data === 'function' ? d.data() : d.data); return x && JSON.parse(JSON.stringify(x)); })();
    if (!v || !v.p) throw new Error('the list of game names did not load'); return (IDS = v);
  })().catch((e) => { wait = null; throw e; }));
  // the game reads <b>{...} as bold, so none of those signs may come from a name
  const esc = (s) => String(s == null ? '' : s).replace(/[{}<>]/g, '').replace(/\s*\n\s*/g, ' / ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2212/g, '-').replace(/\u2248\s?/g, 'about '), bold = (s) => '<b>{' + esc(s) + '}', pc = (v) => (v > 0 ? '+' : '') + Math.round(v * 10) / 10 + '%', gem = (n) => { const g = IDS.g[n]; return g ? (g.startsWith('Metadata/') ? g : 'Metadata/Items/' + g) : null; };
  const shell = (name, about, asc) => Object.assign({ name: esc(name), author: 'Poe Dashboard', description: esc(about) }, IDS.a[asc] ? { ascendancy: IDS.a[asc] } : {}, { passives: [], skills: [], inventory_slots: [] });
  /** a levelling plan: each passive from the level it is due, with why it is there, the gems act by act, and the weapon base to look for */
  function level(p, who, name) {
    const out = shell(p.asc + ' ' + p.skill, 'Levelling plan from Poe Dashboard, made ' + p.made + '.', p.asc), seen = new Set(), miss = new Set(); let prev = 1;
    const put = (i, lv, t) => { if (seen.has(Number(i))) return; seen.add(Number(i)); const s = IDS.p[i]; if (s) out.passives.push({ id: s, level_interval: [lv, 100], additional_text: t }); else miss.add(i); };
    (p.have || []).forEach((i) => put(i, 1, 'You have this one.'));
    p.acts.forEach((a, n) => {
      const last = n === p.acts.length - 1, L = a.tree.map((s) => s.ids.filter((i) => !seen.has(Number(i)))), all = new Set([].concat(...L, a.small || [])).size || 1, to = last ? 100 : a.lvl; let k = 0;
      const at = () => Math.min(a.lvl, Math.max(prev, Math.round(prev + (a.lvl - prev) * k++ / all)));
      a.tree.forEach((s, o) => {
        const why = [who(s), s.dps ? pc(s.dps) + ' damage at this level' : '', s.ehp ? pc(s.ehp) + ' toughness' : '', s.idle ? 'pays off later, once gear or charges are there' : ''].filter(Boolean).join('. '), head = bold('Act ' + a.act + ', step ' + (o + 1) + ': ' + name(s));
        s.ids.forEach((i) => { if (!seen.has(Number(i))) put(i, at(), head + (Number(i) === Number(s.id) ? (why ? ' ' + esc(why) + '.' : '') : ' On the way.')); });
      });
      (a.small || []).forEach((i) => put(i, at(), bold('Act ' + a.act + ', last points') + ' A small one beside the steps before it.'));
      a.ascend.forEach((s) => s.ids.forEach((i) => put(i, prev, bold('Act ' + a.act + ', trial: ' + s.name) + (Number(i) === Number(s.id) && s.top ? ' ' + s.top + '% of top players take it.' : ''))));
      const g = gem(a.skill); if (!g) miss.add(a.skill);
      else out.skills.push({ id: g, level_interval: [prev, to], additional_text: bold('Act ' + a.act + ': your main skill'), support_skills: a.supports.map((s) => ({ s, g: gem(s.name) })).filter((x) => x.g || (miss.add(x.s.name), false)).map(({ s, g }) => ({ id: g, level_interval: [prev, to], additional_text: s.gain >= 0.5 ? pc(s.gain) + ' damage on one target' : s.top + '% of top players use it' })) });
      a.buffs.forEach((b) => { const x = gem(b.name); if (!x) miss.add(b.name); else if (!out.skills.some((y) => y.id === x)) out.skills.push({ id: x, level_interval: [prev, 100], additional_text: bold('Always on: ' + b.spirit + ' Spirit') }); });
      if (a.weapon) out.inventory_slots.push({ inventory_id: 'Weapon1', level_interval: [prev, to], additional_text: bold('Act ' + a.act + ': look for a ' + a.weapon) + ' It is the best base by level ' + a.lvl + '.' }); prev = a.lvl;
    });
    return { name: p.asc + ' ' + p.skill, build: out, miss: [...miss], first: p.acts[0].tree.slice(0, 5).map((s) => s.id), names: new Map(p.acts[0].tree.map((s) => [s.id, name(s)])) };
  }
  /** the recommended tree of an analysed character: what is taken now less what goes, and the new passives with their step, gain and what pays for them */
  const SLOT = { 'body armour': 'BodyArmour1', helmet: 'Helm1', gloves: 'Gloves1', boots: 'Boots1', belt: 'Belt1', 'ring 1': 'Ring1', 'ring 2': 'Ring2', amulet: 'Amulet1', 'weapon 1': 'Weapon1' };
  function tree() {
    const rows = rowsOf('c_treemap'), U = rowsOf('c_upgrades') || [], c = (rowsOf('roster') || []).find((x) => x.id === charKey()) || {}, P = tmPlan(rows, U), out = shell(c.name || 'My character', 'Recommended tree from Poe Dashboard, ' + new Date().toISOString().slice(0, 10) + '.', c.asc), miss = [], by = new Map(), first = [];
    P.items.filter((x) => !x.cut && !x.unpaid).forEach((x) => { const u = U.find((d) => Number(d.rank) === Number(x.rank)); if (!u || isDone(u)) return; const pay = (x.gone || []).length ? ' Refund first: ' + [...new Set((x.gone || []).map((i) => (rows.find((r) => Number(r.id) === i) || {}).name))].join(', ') + '.' : ''; const T = x.took || [], goal = Number(T.find((i) => x.name.startsWith((rows.find((r) => Number(r.id) === Number(i)) || {}).name || '\u0000')) || T[T.length - 1]); T.forEach((i) => { by.set(i, bold('Step ' + stepNo(u) + ': ' + x.name) + (Number(i) === goal ? ' ' + esc([u.gain_map ? pc(u.gain_map) + ' DPS' : '', u.gain_ehp ? pc(u.gain_ehp) + ' EHP' : ''].filter(Boolean).join(', ') + '.' + pay) : ' On the way.')); if (Number(i) === goal) first.push(i); }); });
    (P.rows || rows).forEach((r) => {
      const i = Number(r.id), t = String(r.taken || ''); if (!t || t === 'drop' || /start$/i.test(r.kind)) return; const s = IDS.p[i]; if (!s) { miss.push(r.name); return; }
      const w = /^set(\d)$/.exec(r.only || t), n = [by.get(i) || '', w ? 'Weapon set ' + w[1] + ' only.' : ''].filter(Boolean).join(' '); out.passives.push(Object.assign({ id: s }, n ? { additional_text: n } : {}));
    });
    openAll().forEach((d) => { const s = SLOT[String(d.slot || '').toLowerCase()]; if (s && !out.inventory_slots.some((x) => x.inventory_id === s) && !apart(d)) out.inventory_slots.push({ inventory_id: s, additional_text: bold('Step ' + stepNo(d)) + ' ' + esc(d.upgrade) + '.' }); });
    return { name: (c.name || 'My character') + ' recommended', build: out, miss, first };
  }
  const fileName = (n) => (String(n).normalize('NFKD').replace(/[^A-Za-z0-9 _.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Poe Dashboard plan').replace(/[. ]+$/, '') + '.build';
  async function send(plan) {
    const name = fileName(plan.name), text = JSON.stringify(plan.build, null, 1);
    if (app()) { const r = await fetch('/api/buildplan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, text }) }), j = await r.json(); if (!r.ok) throw new Error(j.error || 'the app did not answer'); return 'Sent as \u201c' + plan.build.name + '\u201d. Open the build planner in the game to follow it.'; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'Saved as ' + name + '. Move it to Documents, My Games, Path of Exile 2, BuildPlanner: the game sees it by itself.';
  }
  const plain = (t) => { const f = document.createDocumentFragment(), m = /^<b>\{([^}]*)\}\s*(.*)$/s.exec(t || ''); if (m) { f.append(make('b', null, m[1])); if (m[2]) f.append(make('span', null, m[2])); } else f.append(make('span', null, t || 'No note on this one.')); return f; };
  let open = false;
  /** the block on a page: one button, and under it the notes as the game shows them. kind: 'level' (a levelling plan, with who(s) saying who takes a passive) or 'tree' */
  function box(kind, get) {
    const w = make('section', 'gp'), t = make('div', 'gp-t'), b = make('button', 'pg-btn', app() ? 'Send to the game' : 'Save for the game'), msg = make('p', 'pg-note gp-m'), d = make('details', 'gp-d'), s = make('div', 'gp-n'); b.type = 'button'; msg.setAttribute('role', 'status');
    t.append(make('b', null, 'Follow it in the game'), make('span', null, kind === 'level' ? 'Passives, gems and weapon bases by level, each with its reason.' : 'This tree on the game\u2019s own, with the reason on every new passive.'));
    const run = async (f) => { try { await ids(); const p = get({ level, tree }); if (!p.build.passives.length) throw new Error('there are no passives in it'); return await f(p); } catch (e) { msg.textContent = 'That did not work: ' + ((e && e.message) || 'unknown error') + '.'; return null; } };
    b.addEventListener('click', async () => { b.disabled = true; msg.textContent = ''; const r = await run(async (p) => (await send(p)) + (p.miss.length ? ' Left out, as the game\u2019s name for them is not known: ' + p.miss.slice(0, 4).join(', ') + '.' : '')); if (r) msg.textContent = r; b.disabled = false; });
    const fill = () => run((p) => {
      const L = p.first.map((i) => ({ i, x: p.build.passives.find((q) => q.id === IDS.p[i]) })).filter((q) => q.x), list = make('div', 'gp-l'), note = make('div', 'gp-c'); if (!L.length) { s.replaceChildren(make('p', 'pg-note', 'There is no new passive in it right now.')); return true; }
      const nm = (i) => (p.names && p.names.get(i)) || (((rowsOf('c_treemap') || rowsOf('treemap') || []).find((r) => Number(r.id) === Number(i))) || {}).name || 'Passive', pick = (k) => { list.querySelectorAll('button').forEach((e, j) => { e.classList.toggle('on', j === k); e.setAttribute('aria-pressed', String(j === k)); }); note.replaceChildren(make('b', 'gp-h', nm(L[k].i)), plain(L[k].x.additional_text)); };
      L.forEach((q, k) => { const e = make('button', 'gp-r'), lv = (q.x.level_interval || [])[0]; e.type = 'button'; if (!lv) e.classList.add('gp-1'); if (lv) e.append(make('span', null, 'Level ' + lv)); e.append(make('b', null, nm(q.i))); e.addEventListener('click', () => pick(k)); list.append(e); });
      s.replaceChildren(list, note); pick(0); return true;
    });
    d.open = open; d.append(make('summary', null, 'See the notes'), s); d.addEventListener('toggle', () => { open = d.open; if (d.open && !s.firstChild) fill(); }); if (open) fill();
    w.append(t, b, msg, d); return w;
  }
  dash.draw('tree_game', (el) => { el.replaceChildren(); const r = rowsOf('c_treemap') || [], g = guideA(); if (!r.length || !(rowsOf('c_run') || []).length || g.basic || !(rowsOf('c_upgrades') || []).length) return; el.append(box('tree', (P) => P.tree())); });   // under the map
  window.planner = { box, ids, level, tree, fileName };
})();
