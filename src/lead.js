// ===== One next step, and what it rests on (31 Dec 2026) =====
// The owner picked both from a mockup: every page of a character opens on the same step, and every suggestion says in a few words what speaks for it and what does not.
// ----- What Path of Building cannot read. UNREAD (build.py, from analysis/references/unread.json) has for each passive the places of its unread lines, or 0 for all of them, so analyses
// from before the analysis wrote it down have it too
let RD_BY = null, RD_OF = null;
const passiveOf = (i) => { const r = rowsOf('c_treemap') || rowsOf('treemap'); if (!r) return null; if (RD_OF !== r) { RD_OF = r; RD_BY = new Map(r.map((x) => [Number(x.id), x])); } return RD_BY.get(Number(i)) || null; };
/** [{name, lines, all}] of these passives that have a line it cannot read */
function unreadOf(ids) {
  const U = window.UNREAD || {}, out = []; (ids || []).forEach((i) => { const u = U[i], n = u == null ? null : passiveOf(i); if (!n || n.swap) return; const L = String(n.effect || '').split(' / '); out.push({ id: Number(i), name: n.name, lines: u ? u.map((k) => L[k]) : L, all: !u, big: n.kind !== 'Normal' }); }); return out;
}
/** the passive a step is about, not the way to it */
const goalOf = (d) => { const L = ((d.nodes || {}).add || []).filter((i) => { const n = passiveOf(i); return n && String(d.upgrade || '').toLowerCase().startsWith(String(n.name).toLowerCase()); }); return L.slice(-1); };
/** What a suggestion rests on: {word, L: [[1 speaks for it, 0 against, null cannot be said, the words]]}. Few words, one fact each; the whole of it is in the fold (sureOf) */
function restsOn(d) {
  if (guideA().basic || /^(Done|Keep|Skip)$/.test(d.cost)) return null;
  const pct = topShare(d), un = unreadOf(goalOf(d))[0], gone = unreadOf(((d.nodes || {}).drop || []).filter((i) => (passiveOf(i) || {}).kind !== 'Normal')), seen = /PoB-measured|measured in path of building/i.test(d.confidence || ''), L = [], pass = isTreeUp(d), verb = pass ? ' take it' : ' use it';
  if (un && un.all) L.push([0, 'Path of Building can\u2019t read it']); else if (d.clash === 'pob') L.push([0, 'No gain in Path of Building']); else if (un) L.push([1, 'Measured, but Path of Building reads only part of it']); else L.push(seen ? [1, 'Measured on your build'] : [0, 'Not measured']);
  if (d.clash === 'top') L.push([0, pct ? 'Only ' + pct + '% of top players' + verb : 'Few top players' + verb]); else if (pct >= 35) L.push([1, pct + '% of top players' + verb]); else if (d.thin) L.push([null, d.thin === 'main' ? 'Few top players have it in their main tree. Weapon sets aren\u2019t counted' : 'Too few top players read to say']);
  if (gone.length) L.push([0, 'You give up ' + gone[0].name + ', which Path of Building can\u2019t read']);
  return { word: d.clash ? 'They disagree' : d.unsure ? 'Unsure' : un && un.all && pct >= 50 ? 'Worth trying' : seen && pct >= 50 && !shortOf(d) && !gone.length ? 'Sure' : '', L };
}
/** the line of it. In a list a plain "Measured on your build" is left out: it holds for nearly every row there, and what every row says nobody reads */
function restLine(d, all) {
  const R = restsOn(d); if (!R || (!all && !R.word && R.L.length === 1 && R.L[0][0] === 1)) return null;
  const u = make('ul', 'ro'); if (R.word) u.append(make('li', 'ro-w', R.word)); R.L.forEach(([k, t]) => { const l = make('li', k === 1 ? 'ro-y' : k === 0 ? 'ro-n' : 'ro-q'); l.append(make('i'), t); u.append(l); }); return u;
}
window.restLine = restLine;
// ----- The step. leadUp is the first thing to do whatever it is: new code to analyse, something that does not work, or a step of the plan. upNextRank: its row, when it has one
window.leadUp = () => (rowsOf('c_upgrades') ? topSteps(1)[0] || null : null);
window.upNextRank = () => { const d = !upGoal() ? window.leadUp() : null; return d && !d.sym ? Number(d.rank) : null; };
/** where a fix can be made: the passives that give the attribute, or the Spirit bar */
function fixShow(d) { if (d.sym === 'spirit') { selectTab('skills'); const e = document.getElementById('sec-spirit'); if (e) setTimeout(() => e.scrollIntoView({ block: 'start' }), 60); return; } selectTab('tree'); const f = document.getElementById('tm-find'), c = document.querySelector('[data-tmplan="cur"]'); if (c) c.click(); if (f) { f.value = d.fix.check; f.dispatchEvent(new Event('input')); } }
function leadCard(d) {
  if (!d.sym) { const tree = isTreeUp(d), c = window.quietCard(svCard(d, '', tree ? svShow : null), d, true), l = c.querySelector('.upc-l:not(.upc-get, .sure-l)'), h = helpLine(d), w = whyLine(d), rep = shortWhy(d); if (l && (h || w)) l.textContent = h ? h + (d.hit && /^Replaces /.test(rep) ? ' ' + rep + '.' : '') : /^\d+% of top players/.test(w) ? '' : w; if (l && !l.textContent) l.remove(); return c; }
  const c = fixCard(d, ''), a = c.querySelector('.upc-a'); if (d.fix) { const b = make('button', 'pg-btn upc-link', 'Show me'); b.type = 'button'; b.title = d.sym === 'spirit' ? 'Your buffs and what each takes' : 'Passives that give ' + d.fix.check; b.addEventListener('click', () => fixShow(d)); a.prepend(b); } return c;
}
/** the block at the top of the Overview and the Upgrades tab */
dash.draw('lead', (box) => {
  box.replaceChildren(); const ups = !!box.closest('[data-tab="upgrades"]'), R = rowsOf('c_upgrades'), run = (rowsOf('c_run') || [])[0], off = (v) => box.classList.toggle('nj-off', v); if (!R || !run || (ups && upGoal())) { off(true); return; }
  const d = window.leadUp(), basic = !!guideA().basic, p = basic || upGoal() ? null : planPicked(planUnit()); off(false);
  if (!d) {   // the end of the plan: what it came to, and where to go from here
    const did = p && p.steps.length && p.steps.every((s) => { const x = R.find((y) => Number(y.rank) === Number(s.rank)); return x && (x.cost === 'Done' || isDone(x) || isGot(x)); });
    if (!did) { if (ups) { off(true); return; } box.append(make('p', 'un-h', 'Your next step'), make('p', 'un-w', basic ? 'The quick result found nothing urgent. The deep analysis finds and measures your upgrades.' : 'Nothing left on your list. Change your build in game, press Update code under More, and analyse again.')); return; }
    const g = make('div', 'gts'), a = make('div', 'upc-a'), b = make('button', 'pg-btn up-go', 'Analyse again'); b.type = 'button'; if (p.dps_pct) g.append(gainTag(p.dps_pct, 'DPS', p.est ? '\u2248' : '')); if (p.ehp_pct) g.append(gainTag(p.ehp_pct, 'EHP', p.est ? '\u2248' : ''));
    b.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(b);
    box.append(make('h2', 'un-t', 'Plan done: all ' + p.steps.length + ' steps'), make('p', 'un-w', 'This is what the steps came to when they were measured, from start to finish.'), g, make('p', 'un-w', 'Put in your new build code and analyse again. It checks what you really got and finds what comes next.'), a); return;
  }
  const n = d.sym ? '' : stepNo(d), c = leadCard(d), go = c.querySelector(':is(.upc-link, .up-run)') || c.querySelector('.nj-donebtn'); c.classList.add('up-first'); if (go) go.classList.add('up-go');
  box.classList.toggle('ld-bad', !!d.sym && !d.run); box.append(make('p', 'un-h', d.run ? 'Do this first' : d.sym ? 'Fix this first' : 'Do this next' + (n > 1 ? ', step ' + n + ' of your plan' : '')), c);
  const fn = d.sym ? null : focusNote([d]); if (fn) box.append(make('p', 'pg-note', fn)); if (p) window.guideProg(box);
});
/** the same step in one line, over the gear and the tree. Not where the page's own list has it on top */
dash.draw('lead_bar', (box) => {
  box.replaceChildren(); const d = rowsOf('c_run') && window.leadUp(), tree = !!box.closest('[data-tab="tree"]'); if (!d || (tree && !d.sym && isTreeUp(d) && (rowsOf('c_treemap') || []).length)) { box.classList.add('nj-off'); return; }
  const b = make('button', 'co-lb', d.run ? 'Analyse' : 'Show me'), g = d.sym ? make('span', 'gts', d.have || '') : gainTags(d, d.scen === 'estimate' ? '\u2248' : ''); b.type = 'button'; b.setAttribute('aria-label', b.textContent + ': ' + d.upgrade);
  b.addEventListener('click', () => { if (d.run) { const x = document.getElementById('char-analyse'); if (x) x.click(); } else if (d.sym) { selectTab('overview'); } else goStep(d); });
  box.classList.remove('nj-off'); box.append(make('span', 'lb-h', d.sym ? 'First' : 'Do this next'), make('b', null, String(d.upgrade).replace(/ \(\d+ points?\)$/, '')), g, b);
});
// ----- Home: your place first. The character you play, its next step, and the way in (index.html, #home-hero)
function heroChar() { const r = rowsOf('roster') || []; return startChar() || r.find((c) => c.sample) || null; }
window.homeHero = () => (heroChar() || {}).id || null;
dash.draw('home_hero', (box) => {
  box.replaceChildren(); const c = heroChar(), H = document.getElementById('view-home'); if (H) H.classList.toggle('has-hero', !!c); if (!c) return;
  const art = make('div', 'hh-art'), b = make('div', 'hh-b'), a = make('div', 'hh-a'), open = (tab) => { if (c.id !== 'main' && !c.has_detail) { openSaved(c.id); return; } openChar(c.id === 'main' ? null : c.id); if (tab) selectTab(tab); }, now = (window.nowOf && window.nowOf(c.id)) || {}, dps = now.dps || bossNow(c.id, c.id === 'main' ? c.dps_boss : c.sus_dps), ehp = now.ehp || c.ehp;
  art.innerHTML = ascArtHTML(c.asc, c.cls) || ''; if (!art.firstChild) box.classList.add('hh-none'); else box.classList.remove('hh-none');
  const h = make('h1', 'hh-n'), nb = make('button', null, c.name); nb.type = 'button'; nb.addEventListener('click', () => open()); h.append(nb); b.append(h, make('p', 'hh-s', ['Level ' + (c.level || '?') + ' ' + (c.asc || c.cls || ''), c.main_skill, c.sample ? 'a sample' : ''].filter(Boolean).join(', ')));
  const big = (v) => (v >= 1e6 ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)), figs = [[dps, 'DPS'], [ehp, 'EHP']].filter(([v]) => v > 0); if (figs.length) { const f = make('p', 'hh-f'); figs.forEach(([v, k]) => { const s = make('span'); s.append(make('b', null, big(v)), ' ' + k); f.append(s); }); b.append(f); }
  const nx = cardNext(c.id), go = make('button', 'nj-btn hh-go'); go.type = 'button'; const s = make('div', 'hh-x');
  if (c.running || c.requested) { const slot = make('div', 'nj-progslot'); slot.dataset.cid = c.id; slot.append(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); s.append(make('p', 'un-h', 'Now'), make('p', 'hh-t', c.running ? 'Being analysed' : 'Analysis requested'), slot); go.textContent = 'Open it'; go.addEventListener('click', () => open()); }
  else if (nx) { s.classList.toggle('ld-bad', nx.fix); s.append(make('p', 'un-h', nx.fix ? 'Fix this first' : 'Do this next'), make('p', 'hh-t', nx.text)); if (nx.gain) s.append(make('p', 'hh-g', nx.gain)); go.textContent = 'Show me'; go.addEventListener('click', () => open('upgrades')); }
  else if (!c.has_detail && c.id !== 'main') { s.append(make('p', 'un-h', 'Do this next'), make('p', 'hh-t', 'Analyse this character')); go.textContent = 'Open it'; go.addEventListener('click', () => open()); }
  else { s.append(make('p', 'un-h', 'Do this next'), make('p', 'hh-t', 'Nothing left on the list'), make('p', 'pg-note', 'Changed your build in game? Update its code and analyse again.')); go.textContent = 'Open it'; go.addEventListener('click', () => open()); }
  if (c.failed || c.changed || (c.has_detail && !c.basic && !c.sample && adviceOld(c.analysed_at))) s.append(make('p', 'pg-note', c.failed ? 'The last analysis did not finish.' : c.changed ? 'You changed its code or config after the last analysis.' : 'Analyse it again: the advice has got better since.'));
  a.append(go); if (nx) { const l = make('button', 'co-lb', 'Open the character'); l.type = 'button'; l.addEventListener('click', () => open()); a.append(l); }
  if (!c.sample && (c.id !== 'main' || ownerView())) { const l = make('button', 'co-lb', 'Rename'); l.type = 'button'; l.addEventListener('click', () => { renaming = c.id; renameMsg = ''; dash.draw('home_cards'); }); a.append(l); } s.append(a); b.append(s); box.append(art, b);
});
