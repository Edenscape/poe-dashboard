/* ===== src/guide.js ===== */
/* ===================== guide.js: the guidance around the advice (29 Dec 2026) =====================
Three things, all worked out on the page from what an analysis already wrote, so no build has to be analysed again:
- how sure each suggestion is, and what makes one unsure (sureOf); more.js puts the unsure ones below the others
- how to do it in game, step by step, in the fold of each card (howTo)
- where the build stands and whether the plan followed fits it (coach)
main.js and pics.js cannot see this file's names on the live dashboard: what they call is on window. */

const guideA = () => (whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).a || {});
function topShare(d) {
const T = ((guideA().detail || {}).top_players || {}).list || [], t = T.find((x) => x.rank != null && Number(x.rank) === Number(d.rank)), m = /(\d+)% of (?:the level|top players)/.exec(d.why || '');
return t ? t.pct : m ? +m[1] : null;
}
function sureOf(d) {
const no = [], no2 = [], yes = [], pct = topShare(d), basic = !!guideA().basic;
if (basic) return { n: 0, word: 'A rule', no: ['A rule of thumb, not measured. The deep analysis measures it on your build.'], yes: [] };
if (d.clash) no.push(d.clash === 'pob' ? 'Top players take it, but it gains next to nothing here in Path of Building.' : 'It gains in Path of Building, but few top players take it.');
if (d.unsure) no.push(d.unsure);   // from the analysis, or read from its text for an older one (doubtOf in core.js)
const seen = /PoB-measured|measured in path of building/i.test(d.confidence || '');
if (!seen && !no.length) no.push('Not measured in Path of Building.');
if (seen) yes.push(/stacked in plan order/.test(d.confidence) || d.ord ? 'Measured on your build in Path of Building, on top of the steps before it.' : 'Measured on your build in Path of Building.');
if (d.alone) no2.push('Only Path of Building backs it: nobody has read the trees of top players of this build yet.');
if (pct != null && pct >= 35) yes.push(pct + '% of top players of this build use it.');
return no.length ? { n: 1, word: 'Unsure', no: no.concat(no2), yes } : pct != null && pct >= 50 ? { n: 3, word: 'Very sure', no, yes } : { n: 2, word: 'Sure', no: no2, yes };
}
function sureTag(d) {
const s = sureOf(d), t = make('span', 'gt sure sure-' + s.n), p = make('span', 'sure-p'); if (!s.n) return null;
p.setAttribute('aria-hidden', 'true'); for (let i = 1; i < 4; i++) p.append(make('i', i <= s.n ? 'on' : '')); t.append(p, s.word); t.title = s.no.concat(s.yes).join(' '); return t;
}
function whyLine(d) {
const g = Math.max(d.gain_map || 0, d.gain_ehp || 0), pct = topShare(d), hit = /The biggest (\w+) hit you survive goes from ([\d,]+) to ([\d,]+)\./.exec(d.tradeoff || ''), n = (s) => Number(String(s).replace(/,/g, ''));
if (d.clash || d.back) return '';
if (g < 0.5 && hit && n(hit[3]) > n(hit[2]) * 1.1) return 'It closes a gap the EHP figure does not show: the biggest ' + hit[1] + ' hit you survive goes from ' + hit[2] + ' to ' + hit[3] + '.';
if (/^(It swaps the lines? that helps? you least|One of the best \w+ gains per point)/.test(d.why || '') || (pct >= 50 && d.cost === 'Points')) {
const lose = /You lose: ([^.]+?)\.(?:\s|$)/.exec(d.tradeoff || ''), per = d.cost === 'Points' && d.nodes && d.nodes.add && d.nodes.add.length;
if (pct >= 50) return pct + '% of top players of this build take it, and it gains on yours too.';
if (lose && d.slot) return 'The least useful line on your ' + String(d.slot).toLowerCase().replace(/ (\d)$/, ' $1') + ' is ' + lose[1].split(';')[0].trim() + '. This does more in its place.';
if (per && g >= 0.5) return 'About ' + fmtDec(Math.round(g / per * 10) / 10) + '% a point: one of the best you can still reach.';
}
if (/^[^.]{1,40} is used in weapon set \d, so this only/.test(d.why || '')) { const st = /^(.+?)\.\s+[+\u2212-]?\d/.exec(d.detail || ''); if (st) return 'Gives ' + st[1].split(';')[0].trim() + '.'; }
return '';
}

const listNames = (t) => { const m = new Map(); String(t).split(/,\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return Array.from(m, ([k, n]) => k + (n > 1 ? ' \u00d7' + n : '')).join(', '); };
function howTo(d) {
const up = String(d.upgrade || ''), out = [], swap = /^(.+?) in place of (.+?)(?: \(.*)?$/.exec(up), slot = String(d.slot || '').toLowerCase(), pay = d.pay || (d.cost === 'Points' ? pointsSource(d) : '') || '', set = /weapon set (\d)/.exec(up), code = 'Back here, press Update code under More so the next advice knows about it.';
if (d.cost === 'Points' || /^passive/.test(slot)) {
const drop = /dropping ([^.]+)\./.exec(pay), name = up.replace(/ in weapon set \d/, '').replace(/ \(\d+ points?\)$/, '').replace(/ in place of .*/, ''), n = d.nodes && d.nodes.add ? d.nodes.add.length : 0;
if (drop) out.push('In town, talk to the Hooded One and choose Refund Passives. Refund ' + listNames(drop[1]) + '. Each point costs gold.');
else if (/level/.test(pay)) out.push('Wait for the points: ' + pay.replace(/^Paid for by /, '').replace(/\.$/, '') + '.');
if (set) out.push('Open the passive tree and pick weapon set ' + set[1] + ', so the points only count with those weapons out.');
out.push('Take ' + name + (n > 1 ? ' and the ' + (n > 2 ? n - 1 + ' passives' : 'passive') + ' on the way. Show me lights the path up' : '') + '.');
out.push('Look at your resistances and attributes before you leave town. Nothing you wear should turn red.');
return out;
}
if (/already corrupted/.test(up)) return ['Nothing to do today.', 'When you next replace your ' + slot + ', pay a little more for one that already has this line.', 'Do not use a Vaal Orb on the one you wear: it can change or ruin its mods.'];
if (/rune|soul core|idol/i.test(up) && swap) return ['Get ' + swap[1] + ' from the Currency Exchange or trade.', 'Put it in the socket that holds ' + swap[2] + '. The old one is destroyed, so be sure first.', 'Check your resistances: a rune often carries some.'];
if (d.cost === 'Spirit' || /skill gem|support/.test(slot)) {
if (swap) out.push('Turn ' + swap[2] + ' off or take it out' + (d.cost === 'Spirit' ? ', which frees its Spirit' : '') + '.');
out.push('Get ' + (swap ? swap[1] : up.replace(/^Add /, '')) + ': cut it from an uncut gem, or buy it.');
out.push(d.cost === 'Spirit' ? 'Put it in and switch it on. Your Spirit figure should not go red.' : 'Put it in' + (swap ? ' the same place' : ' a free skill slot') + '. If it stays red, you are short of an attribute.');
return out;
}
if (safeTradeUrl(d.link1_url)) {
const lose = /You lose: ([^.]+?)\.(?:\s|$)/.exec(d.tradeoff || '');
out.push('Open the trade search on this step. It lists what helps your build most' + (noTrade() ? '' : ', inside your budget') + '.');
out.push('Compare it with yours before you buy. Fire, cold and lightning resistance have to stay at 75% with it on' + (lose && /resist/i.test(lose[1]) ? ': yours gives ' + lose[1].split(';').map((x) => x.trim()).filter((x) => /resist/i.test(x)).join(' and ') : '') + '.');
if (/random/.test(d.tradeoff || '') && /jewel/.test(slot)) out.push('Its lines are random. Buy only one that has the lines named above.');
out.push(safeTradeUrl(d.link2_url) ? 'Nothing you can afford? Use the looser search, or leave this step and do the next.' : 'Nothing you can afford? Leave this step and do the next.');
out.push(code); return out;
}
return out;
}
function guideFold(d, s, H, more, first) {
const two = make('div', 'how2'); if (H.length) { const b = make('div', 'how'), ol = make('ol'); b.append(make('b', 'how-h', 'How to do it')); H.forEach((x) => ol.append(make('li', null, x))); b.append(ol); two.append(b); }
if (s.n) { const b = make('div', 'how how-s'); b.append(make('b', 'how-h', 'How sure is this?')); const ul = make('ul'); s.yes.forEach((x) => { const li = make('li'); li.append(sy('ok'), x); ul.append(li); }); s.no.forEach((x) => { const li = make('li', 'no'); li.append(sy('warn'), x); ul.append(li); });
const c = /^(Gear|Cheap|Gems)$/.test(d.cost) ? /Price[^.]*:.*$/.exec(evidenceOf(d) || '') : null; if (c) { const li = make('li', 'inf'); li.append(sy('coin'), c[0] + '.'); ul.append(li); }
b.append(ul); two.append(b); }
if (two.children.length) more.insertBefore(two, first);
}
window.guideRow = (d, gains, det) => { const t = sureTag(d); if (t) gains.append(t); guideFold(d, sureOf(d), howTo(d), det, det.children[1] || null);
const w = whyLine(d), li = gains.closest('li'); if (li && w && Math.max(d.gain_map || 0, d.gain_ehp || 0) < 0.5) li.append(make('p', 'pg-note rm-why', w)); };   // a step that gains nothing on paper says what it is for
window.guideCard = (d, card, gains, more) => {
const s = sureOf(d), t = sureTag(d); if (t) gains.append(t);
const l = card.querySelector('.upc-l:not(.upc-get, .sure-l)'), w = whyLine(d); if (l && w) { l.textContent = w; if (d.why && firstSentence(d.why) === String(d.why).trim()) { const p = make('p'); p.append(make('b', null, 'Why: '), d.why); more.append(p); } }
const H = howTo(d); guideFold(d, s, H, more, more.children[1] || null);
const sm = more.querySelector('summary'); if (sm && H.length) sm.replaceChildren(sy('why'), 'How and why');
};

const LANE = { good: ['Strong', 'ok'], mid: ['Fair', 'scales'], low: ['Weak', 'warn'], none: ['', 'info'] };
function standing() {
const A = guideA(), D = A.detail; if (!D || A.basic) return null;
const C = rowsOf('c_checks') || [], parts = ((D.mapping || {}).parts || []), part = (k) => parts.find((p) => p.key === k), boss = focusKey() === 'boss', by = (v) => (v == null ? 'none' : v >= 75 ? 'good' : v >= 55 ? 'mid' : 'low'), L = [];
const el = C.filter((c) => /^(fire|cold|lightning) resist/i.test(c.check) && typeof c.value === 'number'), un = el.filter((c) => c.value < (c.target || 75)), ch = C.find((c) => /^chaos resist/i.test(c.check) && typeof c.value === 'number'), hit = C.find((c) => /hit survived/i.test(c.check) && typeof c.value === 'number' && c.target);
const kill = part('kill'), safe = part('safe'), move = part('speed'), live = (rowsOf('c_live') || [])[0] || {};
L.push({ k: 'dmg', sym: 'swords', name: 'Damage', s: !boss && kill ? by(kill.score) : 'none', v: live.dps ? shortNum(live.dps) + ' boss DPS' : '', why: !boss && kill ? kill.value + ', ' + Math.round(kill.score) + ' of 100 for killing in a tier 15 map' : 'A boss has no pass mark here: compare it with how long your fights take' });
const r = hit ? hit.value / hit.target : null, sv = r != null ? (r >= 1 ? 'good' : r >= 0.7 ? 'mid' : 'low') : by(safe && safe.score);
if (hit || safe) L.push({ k: 'safe', sym: 'shield', name: 'Survival', s: sv, v: hit ? 'biggest ' + (/physical|fire|cold|lightning|chaos/i.exec(hit.check) || [''])[0].toLowerCase() + ' hit ' + fmtInt(hit.value) : safe ? safe.value : '', why: hit ? 'The hardest hits want ' + fmtInt(hit.target) + ' or more' : '' });
if (el.length) L.push({ k: 'res', sym: 'ward', name: 'Resistances', s: un.length ? 'low' : ch && ch.value < 50 ? 'mid' : 'good', v: un.length ? un.map((c) => c.check.split(' ')[0] + ' ' + c.value + '%').join(', ') : 'elements capped' + (ch ? ', chaos ' + ch.value + '%' : ''), why: un.length ? 'Fire, cold and lightning should all be 75% in maps' : ch && ch.value < 50 ? 'Chaos is not a must, but it is the next one to raise' : 'Nothing to do here' });
if (move && !boss) L.push({ k: 'speed', sym: 'boots', name: 'Speed', s: by(move.score), v: String(move.value).replace(' movement speed', ''), why: 'Movement speed saves the time between packs' });
const g = (k) => (L.find((x) => x.k === k) || {}).s;
const broke = C.filter((c) => /^(strength|dexterity|intelligence)$/i.test(c.check) && c.value < c.target).map((c) => fmtInt(c.target - c.value) + ' ' + c.check).concat(C.filter((c) => /^spirit used/i.test(c.check) && c.value > c.target).map((c) => fmtInt(c.value - c.target) + ' Spirit'));
const focus = broke.length ? 'broke' : g('res') === 'low' ? 'res' : g('safe') === 'low' ? 'safe' : g('dmg') === 'low' ? 'dmg' : g('safe') === 'mid' && g('dmg') !== 'mid' ? 'safe' : g('dmg') === 'mid' ? 'dmg' : g('speed') === 'low' ? 'speed' : '';
return { L, focus, un, hit, D, broke, all: L.every((x) => x.s !== 'none') };
}
const COACH = {
broke: ['Fix what does not work first', 'Until then a gem, a buff or a piece of gear may do nothing, so every other figure here can be wrong in game.'],
res: ['Cap your resistances first', 'Every percent under 75% makes each hit of that type hurt more. It is the cheapest safety there is, so it comes before damage.'],
safe: ['Survival is what to fix next', 'You will gain more from not dying than from killing faster.'],
dmg: ['Damage is what to fix next', 'You survive well enough. Killing faster now also means fewer hits taken.'],
speed: ['Speed is what to fix next', 'You hit hard and live. Moving faster is where the time goes now.'],
'': ['Nothing is holding you back', 'No weak area stands out, so follow the plan in order and take what is cheap first.']
};
function planFit(S) {
const u = planUnit(), P = u && u.analysis && u.analysis.detail && u.analysis.detail.plans, cur = planPicked(u); if (!P || !cur || P.list.length < 2) return null;
const L = P.list.map((q) => planFocus(u, q)), nm = (p) => (PLAN_ABOUT[p.id] || [p.name])[0], pc = (v) => fmtDec(Math.abs(v)) + '%';
if (S.focus === 'safe' && cur.ehp_pct < 0) {
const b = L.filter((p) => p.id !== cur.id && p.ehp_pct > 0 && p.dps_pct > 0).sort((x, y) => y.dps_pct - x.dps_pct)[0]; if (!b) return null;
return { to: b, text: 'You follow the ' + nm(cur) + ' plan, which takes ' + pc(cur.ehp_pct) + ' off your EHP. ' + nm(b) + ' adds ' + pc(b.ehp_pct) + ' instead and still gives about ' + pc(b.dps_pct) + ' more damage.', stay: 'Rarely die? Then staying on ' + nm(cur) + ' is fine.' };
}
if (S.focus === 'dmg' && cur.id === 'ehp') {
const b = L.find((p) => p.id === 'balanced') || L.find((p) => p.id === 'dps'); if (!b || b.dps_pct < cur.dps_pct + 5) return null;
return { to: b, text: 'You follow the ' + nm(cur) + ' plan. ' + nm(b) + ' gives about ' + pc(b.dps_pct) + ' more damage against ' + pc(cur.dps_pct) + '.', stay: 'Still dying a lot? Then stay on ' + nm(cur) + '.' };
}
return null;
}
async function planFollow(p) {
const u = planUnit(), P = u.analysis.detail.plans, nm = (PLAN_ABOUT[p.id] || [p.name])[0]; passLocal = null; const mine = planLocal2(u.id, p.id);
try { await saveChar({ plan: p.id === P.default ? null : p.id, up_sort: null }, u.id); toast(nm + ' plan: the steps, the tree and the totals follow it.'); } catch (e) { toast('Not saved: ' + ((e && e.message) || 'the dashboard refused the write')); }
mine(); ['plan_pick', 'coach', 'simple_view'].concat(UP_DRAWS).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
}
function planLocal2(key, v) { const m = planLocal = { key, v }; return () => { if (planLocal === m) planLocal = null; }; }
function coachBox(box) {
const S = standing(); if (!S) return false;
const [head, line] = S.focus || S.all ? COACH[S.focus] : ['No weak spot in what could be judged', 'Not everything has a word here, so follow the plan in order and take what is cheap first.'], h = make('h2', 'co-h', head), row = make('div', 'co-l'); row.setAttribute('role', 'list');
box.append(h, make('p', 'co-p', S.focus === 'broke' ? 'You are short of ' + S.broke.join(' and ') + '. ' + line : S.focus === 'safe' && S.hit ? 'A ' + (/physical|fire|cold|lightning|chaos/i.exec(S.hit.check) || ['single'])[0].toLowerCase() + ' hit over ' + fmtInt(S.hit.value) + ' kills you from full life. ' + line : line));
S.L.forEach((x) => {
const c = make('div', 'co-i co-' + x.s + (x.k === S.focus ? ' co-now' : '')), t = make('div', 'co-t'), [w, i] = LANE[x.s]; c.setAttribute('role', 'listitem');
t.append(sy(x.sym), x.name); c.append(t, make('b', 'co-w', w || x.v)); if (w) c.append(make('span', 'co-v', x.v)); if (x.why) c.append(make('small', null, x.why)); row.append(c);
});
box.append(row);
const F = planFit(S);
if (F) { const f = make('div', 'co-f'), b = make('button', 'pg-btn co-b', 'Follow ' + (PLAN_ABOUT[F.to.id] || [F.to.name])[0]); b.type = 'button'; b.addEventListener('click', () => { b.disabled = true; planFollow(F.to); }); f.append(make('p', null, F.text), b, make('span', 'pg-note', F.stay)); box.append(f); }
return true;
}
window.coachBox = coachBox;
dash.draw('coach', (el) => { el.replaceChildren(); const on = !(typeof svSimple === 'function' && svSimple()) && coachBox(el); el.classList.toggle('nj-off', !on); });
window.guideBuild = () => {
const c = startChar(); if (!c) return null;
const u = c.id === 'main' ? mainU(rowsOf('maindoc') || []) : (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === c.id), M = u && u.analysis && u.analysis.detail && u.analysis.detail.mapping;
if (!M || !Array.isArray(M.parts) || !M.parts.length) return null;
const score = {}; M.parts.forEach((p) => { if (typeof p.score === 'number') score[p.key] = p.score; }); return { name: c.name, score };
};

window.craftWhy = (x) => {
const n = x.open, slots = n === 1 ? 'one open slot' : n + ' open slots', keep = x.good ? 'the ' + (x.good === 1 ? 'good mod' : x.good + ' good mods') + ' on it ' + (x.good === 1 ? 'is' : 'are') + ' safe' : 'nothing on it is lost';
const W = {
exalt: x.two && n >= 2 ? 'It has ' + slots + '. With the omen one orb adds two mods, so you get two chances at a good one, and ' + keep + '.' : n > 0 ? 'It has ' + slots + ', and this orb only adds, so ' + keep + '.' : '',
desecration_bone: n > 0 ? 'It adds a hidden mod, and at the Well of Souls you pick one of three. Three choices beat one blind roll, and ' + keep + '.' : 'Every slot is taken, so it swaps one mod for a hidden one. At the Well of Souls you then pick the best of three.',
reveal: 'It costs nothing, and you choose the best of three before anything else is spent.',
regular_essence: 'An essence adds the mod it names every time. Take the sure one first, then roll for the rest.',
perfect_essence_or_alloy: 'It adds the mod it names every time, in place of one the item has.',
transmute: 'A white item cannot take most orbs. This is the cheapest way in: see what the first mod is before you spend more.',
augment: 'It has room for a second mod, and this is the cheapest way to fill it.',
regal: 'It turns the item rare and keeps what is on it, which opens the other slots.',
alchemy: 'It makes the item rare in one go, for less than doing it mod by mod.',
chaos: 'No slot is free, so a mod has to go before a better one can come. This does both in one orb, but it picks which one goes.',
annul: 'It takes one mod off to open a slot. Only do it when the odds favour losing a bad one.',
forgemark: 'It rolls only what you mark, so ' + keep + '. An item can be reforged once, so it is worth doing well.'
};
const t = W[x.kind]; if (!t) return '';
return t + (x.alt != null && x.p > x.alt + 0.05 ? ' The next best way gets there ' + Math.round(100 * x.alt) + '% of the time, this one ' + Math.round(100 * x.p) + '%.' : '');
};
UP_DRAWS.concat(['coach', 'simple_view', 'rm_list']).forEach((n) => { try { dash.draw(n); } catch (e) { /* not on this page */ } });
window.guideAsk = (n, d) => {
if (d && /\bhow (do|can|should|would) i (do|get|take|make|buy|use|go about) (that|this|it)\b|\b(show|tell) me how\b|^how$/.test(n)) {
const H = howTo(d); if (!H.length) return null;
return { say: 'How to do it: **' + d.upgrade + '**.', rows: H.map((t, i) => ({ t: (i + 1) + '. ' + t, long: true })), next: ['How sure is that?', 'What else?'], ref: { t: 'up', d } };
}
if (d && /\bhow sure\b|\bare you sure\b|\bcan i trust\b|\bis (that|this|it) (right|true|certain|reliable)\b/.test(n)) {
const s = sureOf(d); return { say: '**' + s.word + '**: ' + d.upgrade + '.', notes: s.yes.concat(s.no), next: ['How do I do that?', 'What else?'], ref: { t: 'up', d } };
}
if (/\bwhere (does|do|is) (my|the|this) (build|character)?.*\bstand\b|\bwhats? (is )?wrong with my (build|character)\b|\bhow (good|strong) is my (build|character)\b|\b(im|i am) (new|a beginner)\b|\bwhere (do|should) i (start|begin)\b/.test(n)) {
const S = standing(); if (!S) return null; const F = planFit(S), [head, line] = COACH[S.focus];
return { say: '**' + head + '.** ' + (S.broke.length ? 'You are short of ' + S.broke.join(' and ') + '. ' : '') + line, rows: S.L.map((x) => ({ t: x.name + (LANE[x.s][0] ? ': ' + LANE[x.s][0].toLowerCase() : ''), sub: x.v })), notes: [F && F.text], acts: F ? [['Follow ' + (PLAN_ABOUT[F.to.id] || [F.to.name])[0], () => planFollow(F.to)]] : [], next: ['What should I do next?', 'What is most likely to kill me?'] };
}
return null;
};

/* ===== src/motion.js ===== */
/* ===================== motion.js: movement that says what changed (29 Dec 2026) =====================
live.js already rolls the headline numbers and folds a ticked step. This adds three more, each after something the player pressed:
- the mark of the chosen tab or option glides from the old one to the new one
- when another plan or sort is picked, the steps move from where they were to where they are now, so you see what went up or down
- on the crafting page the next move steps in when it is a new one
Nothing moves on load, or for someone who asked their system for less motion. */
const mvStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MV_EASE = 'cubic-bezier(.2,.8,.2,1)';
const MV_ON = '.nj-fsw, .nj-tabbtn, .gn-b';
const mvOn = (b) => b.classList.contains('on') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true';
document.addEventListener('click', (e) => {
const b = e.target.closest && e.target.closest(MV_ON); if (!b || mvStill() || mvOn(b)) return;
const g = b.parentElement, was = g && Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)); if (!was) return;
const r = was.getBoundingClientRect(); if (!r.width) return;
let n = 0; const wait = () => {
if (!g.isConnected || n++ > 20) return;
const now = Array.from(g.children).find((x) => x.matches(MV_ON) && mvOn(x)), q = now && now !== was && now.getBoundingClientRect();
if (!q || !q.width || Math.abs(q.left - r.left) + Math.abs(q.top - r.top) < 2) { requestAnimationFrame(wait); return; }
const cs = getComputedStyle(now), solid = !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor); if (!solid) return;   // the underlined tabs keep their line
now.style.setProperty('--mv-bg', cs.backgroundColor); now.classList.add('mv-g');
const a = now.animate([{ transform: `translate(${r.left - q.left}px, ${r.top - q.top}px)`, width: r.width + 'px', height: r.height + 'px' }, { transform: 'none', width: q.width + 'px', height: q.height + 'px' }], { duration: 260, easing: MV_EASE, pseudoElement: '::after' });
const end = () => { now.classList.remove('mv-g'); now.style.removeProperty('--mv-bg'); }; a.onfinish = end; a.oncancel = end;
};
requestAnimationFrame(wait);
}, true);
const MV_LISTS = '.nj-nextlist, .upc-list'; let mvUntil = 0, mvAt = new Map(), mvAct = new Map(), mvT = 0;
const mvPlaces = () => {
const m = new Map();
document.querySelectorAll(MV_LISTS).forEach((l) => {
if (!l.getClientRects().length) return; const own = l.closest('[data-draw]'), id = (own ? own.dataset.draw + (own.dataset.kind || '') : '') + (l.closest('.nj-panel') && l.closest('.nj-panel').previousElementSibling ? 'b' : 'a');
const L = l.querySelectorAll(':scope > .upc[data-rank]'); if (L.length) { const t = L[0].offsetTop; L.forEach((c) => m.set(id + '|' + c.dataset.rank, { y: c.offsetTop - t, c })); }
}); return m;
};
document.addEventListener('click', (e) => {
if (!e.target.closest || mvStill() || !e.target.closest('.pl3-b, .co-b, .nj-fsw')) return;
mvAt = mvPlaces(); mvAct.clear(); mvUntil = performance.now() + 1800;
}, true);
new MutationObserver(() => {
if (mvT || performance.now() > mvUntil || !mvAt.size) return;
mvT = requestAnimationFrame(() => {
mvT = 0; const t = performance.now(), now = mvPlaces(); let k0 = 0;
now.forEach((n, k) => {
const w = mvAt.get(k), a = mvAct.get(k), going = a && t - a.t < 440; if ((w && w.c === n.c) || k0++ > 24) return;   // the same element: still on its way, or never moved
const from = going ? a.y : w ? w.y : null, dy = from == null ? null : from - n.y; if (dy != null && (Math.abs(dy) < 4 || Math.abs(dy) > 1600)) return;
if (!going) mvAct.set(k, { y: from, t });
const an = n.c.animate(dy == null ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: MV_EASE }); if (going) an.currentTime = t - a.t;
});
mvAt = now;
});
}).observe(document.querySelector('.pg') || document.body, { subtree: true, childList: true });
let mvMove = '';
new MutationObserver(() => {
const on = document.querySelector('#craft .cr.trk-on'), t = document.querySelector(on ? '#craft .cr #trk .moves' : '#craft .cr #results .top1 .moves'); if (!t) { if (!document.querySelector('#craft .cr #results > *')) mvMove = ''; return; }
const li = t.querySelector('li') || t, k = (li.textContent || '').replace(/\s+/g, ' ').slice(0, 90); if (k === mvMove) return;
const had = mvMove; mvMove = k; if (!had || mvStill()) return;
li.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: MV_EASE });
}).observe(document.querySelector('#craft') || document.body, { subtree: true, childList: true });
