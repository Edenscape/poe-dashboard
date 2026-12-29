// ===== The Overview, one page for everyone (29 Dec 2026, laid out anew on the 30th): the figure that holds the build back (coach), the step to do first beside the rest of the plan, its figures, and everything else closed =====
// ----- The headline: the one figure that holds this build back, as wide as the part of its scale that it fills, so the number ends where the build does
const HL_EM = { ',': 0.278, '.': 0.278, '%': 0.889 }, hlWide = (s) => Array.from(s).reduce((w, c) => w + (HL_EM[c] || 0.556), 0);   // how wide the bold figures are, in em
// what to show: n the figure, at and max its place, marks what it is held against (key: one that has to stay, up: above the line), k the area it speaks for
function bigOf(S) {
  const kind = (c) => (/physical|fire|cold|lightning|chaos/i.exec(c.check) || ['single'])[0].toLowerCase(), part = (k) => ((S.D.mapping || {}).parts || []).find((p) => p.key === k), C = rowsOf('c_checks') || [];
  if (S.focus === 'broke') {
    const c = C.find((x) => /^(strength|dexterity|intelligence)$/i.test(x.check) && x.value < x.target), s = c || C.find((x) => /^spirit used/i.test(x.check) && x.value > x.target); if (!s) return null;
    return { k: '', n: fmtInt(s.value), at: s.value, max: Math.max(s.value, s.target), label: c ? 'Your ' + s.check : 'Spirit your buffs ask for', marks: [{ at: s.target, t: fmtInt(s.target), l: c ? 'Needed' : 'You have', key: true, up: !!c }] };
  }
  if (S.focus === 'res' && S.un.length) {
    const L = S.un.slice().sort((a, b) => a.value - b.value), c = L[0], cap = c.target || 75;
    return { k: 'res', n: c.value + '%', at: Math.max(0, c.value), max: cap, label: c.check, marks: [{ at: cap, t: cap + '%', l: 'Cap', key: true, up: true }].concat(L.slice(1).map((x) => ({ at: Math.max(0, x.value), t: x.value + '%', l: x.check.split(' ')[0] }))) };
  }
  if (S.focus === 'dmg' && part('kill')) { const v = Math.round(part('kill').score); return { k: 'dmg', n: String(v), at: v, max: 100, label: 'Killing score in a tier 15 map', marks: [{ at: 75, t: '75', l: 'Strong from here', key: true }, { at: 100, t: '100', l: 'Full marks', up: true }] }; }
  if (S.focus === 'speed' && part('speed')) { const v = parseFloat(String(part('speed').value).replace('\u2212', '-')); if (v >= 0) return { k: 'speed', n: fmtDec(v).replace(/\.0$/, '') + '%', at: v, max: Math.max(75, v), label: 'Your movement speed', marks: [{ at: 75, t: '75%', l: 'Full marks', key: true, up: true }] }; }
  const c = S.hit; if (!c) return null;
  const t = kind(c), B = ((extraRow() || {}).bosses || []).find((b) => b.slam_target && String(b.slam_type || '').toLowerCase() === t), slam = B ? B.slam_target : 0, max = Math.max(slam, 2 * c.target, c.value), by = new Map();
  (rowsOf('c_defence') || []).forEach((d) => { const v = d.max_boss || d.max_map; if (v > 0 && v <= max && d.type.toLowerCase() !== t) by.set(v, (by.get(v) || []).concat(d.type)); });
  const say = (L) => (L.length === 3 && !L.includes('Chaos') && !L.includes('Physical') ? 'Elements' : L.join(' and '));
  return { k: 'safe', hit: t, n: fmtInt(c.value), at: c.value, max, label: 'The biggest ' + t + ' hit you survive', marks: [{ at: c.target, t: fmtInt(c.target), l: c.value < c.target ? 'Aim for this' : 'Enough for the hardest hits', key: true }].concat(slam ? [{ at: slam, t: fmtInt(slam), l: 'Boss slam', key: true, up: true }] : [], Array.from(by, ([v, L]) => ({ at: v, t: fmtInt(v), l: say(L) }))) };
}
// what the sentence beside it adds: how far the best plan for it gets, from the figure the plan was measured with
function headLine(S, big) {
  const [, line] = S.focus || S.all ? COACH[S.focus] : ['', 'Not everything has a word here, so follow the plan in order and take what is cheap first.'];
  if (S.focus === 'broke') return 'You are short of ' + S.broke.join(' and ') + '. ' + line;
  if (S.focus !== 'safe' || !S.hit) return line;
  const P = (S.D.plans || {}), p = big.hit === 'physical' && P.base && P.base.phys === S.hit.value && (P.list || []).find((x) => x.id === 'ehp'), v = p && p.phys;
  return 'A bigger ' + big.hit + ' hit kills you from full life. ' + (v > S.hit.value ? (v < S.hit.target ? 'Even the Survival plan only takes it to ' : 'The Survival plan takes it to ') + fmtInt(v) + '.' : line);
}
function scaleBox(big) {
  const s = make('div', 'hl-s'), pc = (v) => Math.min(100, 100 * v / big.max), bar = make('i', 'hl-bar'); bar.style.width = pc(big.at) + '%'; s.append(make('i', 'hl-line'), bar);
  s.setAttribute('role', 'img'); s.setAttribute('aria-label', big.label + ': ' + big.n + '. ' + big.marks.map((m) => m.l + ' ' + m.t).join(', ') + '.');
  big.marks.forEach((m) => { const x = pc(m.at), i = make('i', 'hl-m' + (m.key ? ' hl-key' : '')), p = make('span', 'hl-t' + (m.up ? ' hl-up' : '') + (x > 88 ? ' hl-r' : m.key || x < 4 ? '' : ' hl-c')); i.style.left = x + '%'; if (x > 88) p.style.right = 100 - x + '%'; else p.style.left = x + '%'; p.dataset.key = m.key ? 1 : 0; p.append(make('b', null, m.t), m.l); s.append(i, p); });
  return s;
}
// words that would run into each other: what the figure is held against stays, the rest gives way
function scaleFit(s) {
  const T = Array.from(s.querySelectorAll('.hl-t')).sort((a, b) => b.dataset.key - a.dataset.key), on = []; T.forEach((p) => p.classList.remove('hl-off'));
  T.forEach((p) => { const r = p.getBoundingClientRect(), hit = on.some((q) => r.left < q.right + 10 && r.right + 10 > q.left && r.top < q.bottom && r.bottom > q.top); if (hit) p.classList.add('hl-off'); else on.push(r); });
}
const hlSize = window.ResizeObserver ? new ResizeObserver((L) => L.forEach((e) => scaleFit(e.target))) : null;
dash.draw('coach', (el) => {
  el.replaceChildren(); nowKeep(); const S = standing(); el.classList.toggle('nj-off', !S); if (!S) return;
  const big = bigOf(S), a = make('div', 'hl-a'), b = make('div', 'hl-b'), low = S.focus === 'broke' || (S.L.find((x) => x.k === S.focus) || {}).s === 'low';
  el.className = 'co' + (low ? ' hl-low' : S.focus ? ' hl-mid' : ''); b.append(make('h2', 'co-h', S.focus || S.all ? COACH[S.focus][0] : 'No weak spot in what could be judged'), make('p', 'co-p', headLine(S, big || {})));
  if (!big) { el.append(b); return; }
  const n = make('p', 'hl-n', big.n); n.style.setProperty('--hl', Math.max(8, Math.min(13.5, 101.4 * big.at / big.max / hlWide(big.n))).toFixed(2));
  a.append(make('p', 'hl-l', big.label), n); const s = scaleBox(big), top = make('div', 'hl-g'); top.append(a, b); el.append(top, s); if (hlSize) { hlSize.disconnect(); hlSize.observe(s); }
});
// ----- The other areas, one quiet line each. One that is not strong says so, and names the step that helps
function areaBox(S) {
  const big = bigOf(S), low1 = (t) => String(t).replace(/^./, (c) => c.toLowerCase()), up1 = (t) => String(t).replace(/^./, (c) => c.toUpperCase()), kill = ((S.D.mapping || {}).parts || []).find((p) => p.key === 'kill'), L = S.L.filter((x) => x.k !== (big && big.k) && x.k !== S.focus && x.v); if (!L.length) return null;
  const box = make('section', 'ar'), dl = make('dl'); box.append(make('h2', 'pg-h2', 'Everything else'), dl);
  L.forEach((x) => {
    const d = make('dd'), weak = x.s === 'low' || x.s === 'mid', fx = weak && x.c ? weakFix(x.c) : null; if (weak) d.append(make('b', 'ar-' + x.s, LANE[x.s][0]), ', ');
    d.append(weak ? (x.k === 'res' ? x.v.toLowerCase() : low1(x.v)) : up1(x.v), x.k === 'dmg' && kill && x.s !== 'none' ? ', ' + low1(kill.value) : x.k === 'speed' ? ' movement speed' : '');
    if (fx && fx.no) { const b = make('button', 'co-lb', 'Step ' + fx.no + (x.k === 'safe' ? ' helps most' : ' helps')); b.type = 'button'; b.title = fx.d.upgrade; b.addEventListener('click', () => goStep(fx.d)); d.append('. ', b); }
    dl.append(make('dt', null, x.name), d);
  });
  return box;
}
// why a failing check matters, in plain words
const SV_WHY = [[/resist/i, 'Every percent short means more damage from each hit of that type.'], [/max hit|hit survived/i, 'One big hit can kill you from full life. More life, armour or resistances raise it.'], [/spirit/i, 'Your always-on buffs need more Spirit than you have, so one of them will not start.'], [/strength|dexterity|intelligence|attribute/i, 'Too low to use something you have equipped, so it may stop working.'], [/mana/i, 'You can run out of mana in a long fight and stop attacking.'], [/life regen|recover|leech/i, 'You get little life back during a fight, so damage adds up.']];
// ----- What to do first. nextSteps (characters.js) picks it, the same way for the card on the Characters screen, the Upgrades tab and the Ask box (leadUp)
function topSteps(n) {
  const M = metaRow() || {}, run = M.code_changed && !M.basic, ups = planPicked(planUnit()) ? (((guideA().detail || {}).live) || {}).ups : null, out = nextSteps(rowsOf('c_checks') || [], openAll(), doneMap(), n, ups);
  if (run) out.unshift({ run: true, sym: 'spark', upgrade: 'Analyse your new build', why: 'Your build code changed after the last analysis, so the steps below are for the old one.' });
  return out.slice(0, n);
}
window.leadUp = () => (rowsOf('c_upgrades') ? topSteps(9).find((d) => !d.sym) || null : null);
// under a weak spot: which of the steps above deals with it, else the upgrade that helps most
function weakStep(p, c, next) {
  const k = (/^(\w+) resist/i.exec(c.check) || [])[1], at = next.findIndex((d) => k && (d.helps || []).indexOf(k.toLowerCase()) >= 0);
  if (at >= 0) { p.append(make('p', 'sv-at', at ? 'Step ' + stepNo(next[at]) + ' above helps with this.' : 'The first step above helps with this.')); return; }
  const f = weakFix(c); if (!f) return;
  const b = f.btn(), h = b.querySelector('b'); if (h) { h.textContent = 'See'; if (h.nextSibling) h.nextSibling.textContent = ' what ' + h.nextSibling.textContent.trim(); } p.append(b);
}
function fixCard(d, i) {   // the same row as an upgrade, for a step that is not one
  const card = make('article', 'upc'), p = make('div', 'upc-p'), b = make('div', 'upc-b'), t = make('div', 'upc-t'), h = make('b'), a = make('div', 'upc-a'); card.dataset.rank = d.rank || 'run';
  p.append(pic('', 'px-l', d.sym)); if (i) h.append(make('span', 'upc-n', i + '\u2002')); h.append(d.upgrade); t.append(h); b.append(t);
  if (d.have) { const g = make('div', 'gts'), s = make('span', 'gt'); s.append(sy('warn'), d.have); g.append(s); b.append(g); }
  b.append(make('p', 'upc-l', d.why));
  if (d.run) { const r = make('button', 'pg-btn up-run', 'Analyse'); r.type = 'button'; r.addEventListener('click', () => { const x = document.getElementById('char-analyse'); if (x) x.click(); }); a.append(r); }
  else { const x = make('button', 'nj-donebtn'); x.type = 'button'; x.append(sy('ring0'), 'Done'); x.addEventListener('click', async () => { x.disabled = true; await setDone(d, true); SV_DRAWS.forEach((k) => dash.draw(k)); }); a.append(x); }
  b.append(a); card.append(p, b); card.classList.add('upq'); return card;
}
// ----- The rest of the plan as a table: what each step gives and costs, under one another. A press on a step opens it on the Upgrades tab
const PT_MAX = 8;
function costCell(d) {
  if (d.cost === 'Points') { const m = /(\d+) points?/.exec(d.upgrade), n = m ? +m[1] : (d.nodes && d.nodes.add || []).length; return [n ? n + (n === 1 ? ' point' : ' points') : 'Points', '']; }
  if (noTrade() && !FREE_COST[d.cost]) return ['find or craft', 'You do not trade, so nothing here has a price'];
  const c = costOf(d); return c && c.div ? [(c.real ? '' : 'up to ') + divTxt(c.div), c.how] : [d.cost === 'Gear' || d.cost === 'Cheap' ? '' : d.cost, ''];
}
function planTable(fixes, L, p) {
  const t = make('table', 'pt'), h = make('thead'), b = make('tbody'), row = (a, cls) => { const r = make('tr', cls || null); a.forEach((c) => r.append(c)); return r; }, th = (s, cls) => { const e = make('th', cls || null, s); e.scope = 'col'; return e; };
  const gain = (v, est) => { const e = make('td', v <= -0.05 ? 'pt-neg' : null); if (typeof v === 'number' && Math.abs(v) >= 0.05) e.textContent = (est || '') + signPct(v); return e; }, name = (x) => { const e = make('th', 'pt-n'); e.scope = 'row'; e.append(x); return e; }, cost = ([s, tip]) => { const e = make('td', 'pt-c'), m = /^up to (.*)$/.exec(s || ''); if (m) e.append(make('span', 'pt-up', 'up to '), m[1]); else e.textContent = s || ''; if (tip) e.title = tip; return e; };
  const no = th('', 'pt-i'), nm = th(''); no.append(make('span', 'sr', 'Step')); nm.append(make('span', 'sr', 'What to do')); h.append(row([no, nm, th('DPS'), th('EHP'), th('Cost')]));
  fixes.forEach((d) => b.append(row([make('td', 'pt-i'), name(d.upgrade), gain(), gain(), cost([d.have || '', ''])], 'pt-neg')));
  L.forEach((d) => {
    const x = make('button', 'pt-b', String(d.upgrade).replace(/ \(\d+ points?\)$/, '')), w = needOf(d).map(stepNo).filter(Boolean), est = d.scen === 'estimate' ? '\u2248' : ''; x.type = 'button'; x.addEventListener('click', () => goStep(d));
    const n = name(x); if (w.length) n.append(make('small', null, 'after step ' + w.join(' and '))); else if (d.nodes && d.nodes.from_levels) n.append(make('small', null, 'when you level')); if (apart(d)) n.append(make('small', null, 'unsure'));
    b.append(row([make('td', 'pt-i', String(stepNo(d))), n, gain(d.gain_map, est), gain(d.gain_ehp, est), cost(costCell(d))]));
  });
  t.append(h, b); if (p) { const f = make('tfoot'), e = p.est ? '\u2248' : ''; f.append(row([make('td', 'pt-i'), name('Whole plan'), gain(p.dps_pct, e), gain(p.ehp_pct, e), cost([!noTrade() && p.cost ? 'up to ' + fmtDiv(p.cost) + ' div' : '', 'The search limits of its steps added up, not checked prices'])])); t.append(f); }
  return t;
}
// under the table: a plan that suits the build better than the one followed, and what the next levels are for
function planNotes(box, S) {
  const F = S && planFit(S), U = levelUps(), link = (t, fn) => { const b = make('button', 'co-lb', t); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; };
  if (F) { const nm = (PLAN_ABOUT[F.to.id] || [F.to.name])[0]; box.append((() => { const p = make('p', 'co-lv'); p.append(F.text + ' ', link('Follow ' + nm, (b) => { b.disabled = true; planFollow(F.to); }), '. ' + F.stay); return p; })()); }
  if (U.length) {
    const v = make('p', 'co-lv'), one = (x) => v.append(x.jewel ? 'a jewel socket for ' : x.n > 1 ? x.n + ' points towards ' : '', link(upLvName(x), () => goStep(x.d)), ' (' + upLvGain(x) + ')'); v.append(make('b', null, 'At level ' + U[0].from + ': '));
    one(U[0]); if (U[1]) { v.append(U[0].jewel ? '. Without that jewel: ' : '. With the right jewel: '); one(U[1]); } v.append('.'); box.append(v);
  }
}
const helpLine = (d) => (d.hit ? 'Of the steps in your plan, this one raises the biggest hit you survive the most.' : d.helps && d.helps.length ? 'Your ' + (d.helps.length > 1 ? d.helps.slice(0, -1).join(', ') + ' and ' : '') + d.helps[d.helps.length - 1] + ' resistance ' + (d.helps.length > 1 ? 'are' : 'is') + ' under the cap, and this closes more of the gap than any other step.' : '');
dash.draw('ov_steps', (box) => {
  box.replaceChildren();
  const R = (rowsOf('c_run') || [])[0], ups = rowsOf('c_upgrades');
  if (!ups || !R) { box.append(make('p', 'pg-note', dash.data('c_upgrades').status === 'error' ? 'The upgrade list did not load.' : 'Loading\u2026')); return; }
  const basic = !!guideA().basic, S = standing(), todo = openAll(), next = topSteps(9), d = next[0], left = make('div', 'os-l'), first = make('section', 'os-1'), right = make('section', 'os-r'), p = basic || upGoal() ? null : planPicked(planUnit()); first.setAttribute('aria-label', 'Do this first');
  if (!d) first.append(make('h2', 'pg-h2', 'Your next steps'), make('p', 'pg-note', basic ? 'The quick result found nothing urgent. The deep analysis finds and measures your upgrades.' : 'Nothing left on your list. Change your build in game, press Update code under More, and analyse again.'));
  else if (d.sym) first.append(fixCard(d, ''));
  else {
    const c = window.quietCard(svCard(d, '', svShow), d), l = c.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = helpLine(d), rep = shortWhy(d); if (l && w) l.textContent = w + (d.hit && /^Replaces /.test(rep) ? ' ' + rep + '.' : ''); first.append(c);
    const fn = focusNote([d]); if (fn) first.append(make('p', 'pg-note', fn));
  }
  { const c = first.querySelector('.upc'), go = c && c.querySelector(':is(.upc-link, .up-run)'); if (c) c.classList.add('up-first'); if (go) go.classList.add('up-go'); }   // its button is the page's filled one
  if (p) window.guideProg(first);
  left.append(first); { const a = S && areaBox(S); if (a) left.append(a); } box.append(left);
  const rest = todo.filter((x) => !d || d.sym || Number(x.rank) !== Number(d.rank)), fixes = next.slice(1).filter((x) => x.sym && !x.run); box.classList.toggle('os-one', !rest.length && !fixes.length); if (!rest.length && !fixes.length) return;
  right.append(make('h2', 'pg-h2', p ? 'Then the rest of your ' + (PLAN_ABOUT[p.id] || [p.name])[0] + ' plan' : 'Then the rest'), planTable(fixes, rest.slice(0, PT_MAX), p && p.steps.length ? p : null));
  if (rest.length > PT_MAX) { const b = make('button', 'pg-btn up-morebtn', 'See all ' + todo.length + ' upgrades'); b.type = 'button'; b.addEventListener('click', () => selectTab('upgrades')); right.append(b); }
  if (!basic) planNotes(right, S); box.append(right);
});
// a failing check that neither the four words nor a step above already says. With only the quick result there are no four words, so all of them
function weakLeft() {
  const C = rowsOf('c_checks'); if (!C || !rowsOf('c_upgrades')) return [];
  const ord = { bad: 0, warn: 1 }, next = topSteps(9), said = standing() ? /resist|hit survived|^(strength|dexterity|intelligence)$|^spirit used/i : /$^/;
  return C.filter((c) => c.status in ord && !said.test(c.check) && !next.some((d) => d.fix && d.fix.check === c.check || /^empty gear/i.test(c.check) && /\bempty\b/i.test(d.upgrade))).sort((a, b) => ord[a.status] - ord[b.status]);
}
dash.draw('ov_weak', (box) => {
  box.replaceChildren(); const L = weakLeft(); box.hidden = !L.length; if (!L.length) return;
  const b = make('div', 'nj-pb'), next = topSteps(9), four = !!standing(); box.append(make('h2', 'pg-h2', four ? 'Also look at' : 'Weak spots'), b);
  L.slice(0, 4).forEach((c) => {
    const p = make('div', 'sv-fix'), h = make('div'), u = c.unit || '', val = (v) => (typeof v === 'number' ? fmtInt(v) : String(v)) + u, why = SV_WHY.find(([re]) => re.test(c.check));
    h.append(statSym(c.check) || sy('warn'), make('b', null, c.check));
    if (c.value != null && c.target != null) h.append(make('span', null, /spirit/i.test(c.check) && c.value > c.target ? 'your buffs need ' + val(c.value) + ', you have ' + val(c.target) : val(c.value) + ', aim for ' + val(c.target)));
    p.append(h, make('p', null, why ? why[1] : firstSentence(c.note || ''))); weakStep(p, c, next); b.append(p);
  });
  if (L.length > 4) b.append(make('p', 'pg-note', (L.length - 4) + ' more under Checks.'));
});
// the build's figures in one row. Energy shield, Runic Ward and mana only when there is enough to matter
dash.draw('ov_figs', (box) => {
  box.replaceChildren();
  const L = (rowsOf('c_live') || [])[0] || {}, R = (rowsOf('c_run') || [])[0]; if (!R) return;
  const basic = !!guideA().basic, n = (v) => typeof v === 'number' && v > 0;
  const put = (key, label, v, sub, tip) => { const c = make('div', 'ov-fig'), h = make('div', 'ov-fl'), b = make('div', 'ov-fn', v); h.append(key ? termBtn(key, label) : label); if (tip) b.title = tip; c.append(h, b); if (sub) c.append(make('p', null, sub)); box.append(c); return c; };
  const moved = (k) => { const v = L[k], w = L['was_' + k]; return n(v) && n(w) && v !== w ? (L.mode === 'estimate' ? '\u2248 ' : '') + signPct(pctChange(v, w)) + ' since the analysis' : ''; };   // you ticked something off or changed a setting
  const boss = basic ? null : L.dps || R.sus_dps, sheet = L.sheet || R.sheet_dps, ehp = L.ehp || R.ehp, life = R.life > 1 ? R.life : 0, pl = pools();   // a build on 1 life lives off its energy shield
  if (n(boss)) {
    const c = put('boss', 'Boss DPS', shortNum(boss), moved('dps'), fmtInt(boss)); if (n(sheet)) { const p = make('p'); p.append(termBtn('sheet', 'Sheet'), ' ' + shortNum(sheet)); c.append(p); }
    if (n(L.top) && L.top_vs >= 0.5) put('', 'After your plan', shortNum(L.top), signPct(L.top_vs) + ' boss DPS', fmtInt(L.top)).classList.add('ov-up');
  } else put('sheet', 'Sheet DPS', n(sheet) ? shortNum(sheet) : '\u2014', n(sheet) ? 'Path of Building\u2019s number' : 'Not in this build code', n(sheet) ? fmtInt(sheet) : '');
  if (n(ehp)) put('ehp', 'EHP', fmtInt(ehp), moved('ehp'));
  if (life) put('life', 'Life', fmtInt(life));
  if (pl) POOLS.filter(([k]) => pl[k] > (k === 'mana' ? 0 : 0.1 * (life + (pl.es || 0)))).forEach(([k, , label]) => put(k, label, fmtInt(pl[k]), poolSub(k, pl)));
  const S = rowsOf('c_skills'), max = maxSpirit(), rec = (S || []).reduce((s, x) => s + (x.spirit_rec || 0), 0), saved = (S || []).reduce((s, x) => s + (x.spirit_saved || 0), 0);
  const use = rec || saved;   // what to run, or what you run when nothing was recommended
  if (use) put('spirit', 'Spirit', use + ' / ' + max, use > max ? (use - max) + ' too many' : rec && rec !== saved ? 'recommended; you run ' + saved : max > use ? (max - use) + ' spare' : 'all used');
});
// beside the name of each closed section: its answer in a few words. A section with nothing to say for this build is not there at all
const riskSaid = (d) => (rowsOf('c_checks') || []).some((c) => (c.status === 'warn' || c.status === 'bad') && (/^chaos resist/i.test(c.check) ? /chaos/i.test(d.title) : /hit survived/i.test(c.check) ? /slam|max hit/i.test(d.title) && new RegExp((/physical|fire|cold|lightning|chaos/i.exec(c.check) || ['physical'])[0].slice(0, 4), 'i').test(d.title) : false));
window.riskSaid = riskSaid;
const OV_META = {
  mapping: (D) => { const M = D.mapping; if (!M || !(M.parts || []).length) return null; const low = M.parts.find((p) => p.key === M.weakest); return typeof M.score === 'number' ? M.score + ' of 100' + (low && low.score < 80 ? ', ' + low.label.toLowerCase() + ' holds it back' : '') : ''; },
  waystones: (D) => { const W = D.waystones, n = W && Array.isArray(W.avoid) ? W.avoid.length : null; return n == null ? null : n ? n + (n === 1 ? ' modifier is' : ' modifiers are') + ' dangerous for you' : 'none are dangerous for you'; },
  breaks: () => (window.breakTop ? window.breakTop() : null),
  progress: () => { const h = historyOf(charDoc()).filter((p) => typeof p.sus_dps === 'number'), a = h[0], b = h[h.length - 1]; if (!h.length) return null; return h.length < 2 || !a.sus_dps ? 'one analysis so far' : 'boss DPS ' + signPct(pctChange(b.sus_dps, a.sus_dps)) + ' since ' + new Date(a.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); },
  checks: () => { const C = rowsOf('c_checks'); if (!C || !C.length) return null; const n = C.filter((c) => c.status === 'warn' || c.status === 'bad').length + (rowsOf('c_risks') || []).filter((d) => !riskSaid(d)).length; return n ? n + ' to look at' : 'all pass'; },
  boss: () => { const x = extraRow(), B = (x && x.bosses) || []; if (!B.length && !(x && x.sustainable)) return null; const b = B.find((y) => y.slam_target); return b ? (B.every((y) => y.meets) ? 'you survive' : 'you do not survive') + ' the ' + fmtInt(b.slam_target) + ' ' + (b.slam_type || '') + ' slam' : ''; },
  stats: () => { const r = (rowsOf('c_run') || [])[0], C = rowsOf('c_checks'); if (!r || !C) return null; const n = (v) => typeof v === 'number' && v > 0, L = [n(r.armour) && 'armour ' + fmtInt(r.armour), n(r.evasion) && 'evasion ' + fmtInt(r.evasion), n(r.es) && 'energy shield ' + fmtInt(r.es)].filter(Boolean); return L.join(', ') || 'attributes, resistances, speed'; },
  hits: () => { const r = rowsOf('c_defence'); if (!r || !r.length) return null; const m = r.reduce((a, b) => (b.max_map < a.max_map ? b : a)); return m.max_map > 0 ? m.type.toLowerCase() + ' kills you first, over ' + fmtInt(m.max_map) : ''; },
  uptime: (D) => { const U = (D.rotation && D.rotation.uptime) || []; return U.length ? U.length + (U.length === 1 ? ' buff or condition' : ' buffs and conditions') : null; },
  points: () => { const P = pointParts(); return P ? P.core.points + ' in the core' + (P.sets.length ? ', up to ' + P.big + ' in a weapon set' : '') : null; },
  carries: () => { const x = extraRow(); if (!x || !(x.contributions || []).length) return null; const L = x.contributions.filter((c) => c.kind === 'item').map((c) => String(c.label).split(':')[0]); return L.length ? L.slice(0, 2).join(', then ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : ''; }
};
// what is there at all is settled here and not in a drawing: a part that is hidden may not be drawn again when its data comes
function ovShow() {
  const A = guideA(), D = A.detail || {}, x = extraRow();
  document.querySelectorAll('.nj-log-meta[data-k]').forEach((el) => { const t = OV_META[el.dataset.k](D), s = el.closest('details'); if (el.textContent !== (t || '')) el.textContent = t || ''; if (s) s.hidden = t == null; });
  document.querySelectorAll('.ov-find').forEach((e) => { e.hidden = !(rowsOf('c_findings') || []).some((r) => r.kind === 'finding'); });
  document.querySelectorAll('.ov-runes').forEach((e) => { e.hidden = !(x && (x.runes || []).length); });
  document.querySelectorAll('#sec-weak').forEach((e) => { e.hidden = !weakLeft().length; });
  ['overview', 'skills', 'tree'].forEach(allMark);
}
// one press for someone who wants it all: every closed section of the page, and it stays that way in this browser
const ALL_KEY = (k) => 'open-all:' + k, allTab = (k) => document.querySelector(k === 'craft' ? '#view-craft' : '.nj-tab[data-tab="' + k + '"]');
const allSecs = (k) => { const t = allTab(k); return t ? Array.from(t.querySelectorAll('details.nj-log, details.nj-fold, details.nj-changes, details.chk-all, details.cr-f, #tri-why, details.nums')) : []; };
window.allOpen = (k) => { try { return localStorage.getItem(ALL_KEY(k)) === '1'; } catch (e) { return false; } };
function allMark(k) { document.querySelectorAll('.ov-all[data-all="' + k + '"]').forEach((b) => { const L = allSecs(k).filter((d) => d.matches('.nj-log, .cr-f') && !d.hidden), on = L.length > 0 && L.every((d) => d.open); b.textContent = on ? 'Close everything' : 'Open everything'; b.setAttribute('aria-pressed', String(on)); }); }
function allSet(k, on) { allSecs(k).forEach((d) => { d.open = on; }); allMark(k); }
function allWire(b) {
  const k = b.dataset.all; b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; allSet(k, on); try { if (on) localStorage.setItem(ALL_KEY(k), '1'); else localStorage.removeItem(ALL_KEY(k)); } catch (e) { /* no storage: it is only for now */ } });
  const t = allTab(k); if (t) t.addEventListener('toggle', () => allMark(k), true);
  if (window.allOpen(k)) allSet(k, true);
}
window.allWire = allWire;   // the crafting page is drawn later, and calls it for its own button
document.querySelectorAll('.ov-all[data-all]').forEach(allWire);   // Strats has its own (strats_maps.js)
window.ovShow = ovShow; dash.onData(ovShow); ovShow();
