// ----- The next steps (28 Dec 2026): the top of the Overview and the Next line of a character's card. What is broken first, then what closes most of the missing resistance, then the plan in its order.
// A step has to be something to do today: passives that wait for levels, and steps that wait for another step, come after the rest.
const RES3 = ['fire', 'cold', 'lightning'];
const checkBad = (c) => typeof c.value === 'number' && typeof c.target === 'number' && c.status === 'bad';
function fixOf(c) {   // a check that means something in the build is not working right now. No upgrade row says it, so it is written here
  if (!checkBad(c)) return null;
  const nm = String(c.check), at = /^(strength|dexterity|intelligence)$/i.test(nm) && c.target > c.value, sp = /^spirit/i.test(nm) && c.value > c.target; if (!at && !sp) return null;
  const n = fmtInt(Math.abs(c.target - c.value)), used = sp && /^[^.]+ \d+(, [^.]+ \d+)*\.?$/.test(c.note || '') ? ' In use: ' + String(c.note).replace(/\.$/, '') + '.' : '';
  return { fix: c, rank: 'fix', sym: at ? nm.toLowerCase().slice(0, 3) : 'spirit', upgrade: at ? 'Get ' + n + ' more ' + nm : 'Free up ' + n + ' Spirit',
    have: fmtInt(c.value) + ' of ' + fmtInt(c.target) + (sp ? ' used' : ''),
    why: at ? 'Until then a gem or a piece of gear may do nothing. A ring, an amulet or an attribute passive (5 each) gives it.'
      : 'At least one of your always-on buffs is off. Turn off the one you can spare, or find more Spirit.' + used };
}
// how much of the missing Fire, Cold and Lightning Resistance a step gives back, counting only what its new lines add
function resGain(d, short) {
  const t = (String(d.upgrade || '') + '; ' + String(d.detail || '').split(/ instead of | in place of /)[0]).toLowerCase(), all = /\+(\d+)% to all elemental resist/.exec(t); let sum = 0;
  RES3.forEach((k) => { const m = new RegExp('\\+(\\d+)% to ' + k + ' (?:and \\w+ )?resist|\\+(\\d+)% to \\w+ and ' + k + ' resist').exec(t); sum += Math.min(short[k] || 0, (m ? +(m[1] || m[2]) : 0) + (all ? +all[1] : 0)); });
  return sum;
}
// the step that raises the biggest physical hit most, for a build that dies to one: under 70% of what the hardest hits want (Weak in standing(), guide.js). ups: what each step
// was measured to do ([damage, EHP, physical hit], in hundredths of a percent)
function hitStep(checks, plan, ups) {
  const c = checks.find((x) => /physical.*survived/i.test(String(x.check))); if (!ups || !c || !(c.value < 0.7 * c.target)) return null;
  const r = (d) => ((ups[d.rank] || {}).r || [])[2] || 0; return plan.filter((d) => r(d) >= 100).sort((a, b) => r(b) - r(a))[0] || null;
}
function nextSteps(checks, plan, done, n, ups) {   // plan: the open upgrades in their order
  const out = checks.map(fixOf).filter((f) => f && !done[doneKey(f)]), has = (r) => out.some((x) => Number(x.rank) === Number(r)), short = {};
  const ready = (d) => (d.needs || []).every((r) => has(r) || !plan.some((x) => Number(x.rank) === Number(r))), later = (d) => !!(d.nodes && d.nodes.from_levels);
  RES3.forEach((k) => { const c = checks.find((x) => String(x.check).toLowerCase() === k + ' resistance'); if (c && typeof c.value === 'number' && c.target - c.value >= 10) short[k] = c.target - c.value; });
  const best = plan.filter((d) => ready(d) && !later(d)).map((d) => ({ d, r: resGain(d, short) })).filter((x) => x.r >= 10).sort((a, b) => b.r - a.r)[0]; // the plan's order settles a tie
  if (best) out.push(Object.assign({}, best.d, { helps: RES3.filter((k) => short[k] && resGain(best.d, { [k]: short[k] })) }));
  if (!out.length && !Object.keys(short).length) { const h = hitStep(checks, plan.filter((d) => ready(d) && !later(d)), ups); if (h) out.push(Object.assign({}, h, { hit: true })); }   // it goes before the plan's order only when nothing above did
  [(d) => !later(d), () => true].forEach((ok) => plan.forEach((d) => { if (out.length < n && ok(d) && ready(d) && !has(d.rank)) out.push(d); }));
  return out.slice(0, n);
}
// The first step the player has not ticked off (Done or Got it), for a character card. Worked out when the card is
// drawn, from that character's own ticks, so ticking a step on its page moves the card on.
function cardNext(id) {
  const u0 = id === 'main' ? (rowsOf('maindoc') || [])[0] : (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id);
  const a = u0 ? asObj(u0.analysis) : null, u = u0 && Object.assign({}, u0, { id, analysis: a }), ups = a && a.detail && Array.isArray(a.detail.upgrades) ? a.detail.upgrades.filter((x) => !haveUp(u, x)) : [];
  if (!a || !a.detail) return null;   // not analysed yet
  const S = charSet(id), done = S.done && typeof S.done === 'object' ? S.done : {}, got = Array.isArray(S.got) ? S.got : [];
  // follows the character's Playing for switch: picks that only help in the other kind of play come last
  const fk = S.focus || settingsNow().focus || 'map', off = (x) => ((fk === 'map' && x.fits === 'boss') || (fk === 'boss' && x.fits === 'map') ? 1 : 0);
  const pl = planPicked(u), at = (x) => pl.steps.findIndex((s) => Number(s.rank) === Number(x.rank));   // the plan picked on its page
  const list = (pl ? ups.filter((x) => at(x) >= 0).sort((x, y) => at(x) - at(y)) : ups.slice().sort((x, y) => off(x) - off(y) || Number(x.rank) - Number(y.rank))).filter((x) => !DONE_COST[x.cost] && !done[doneKey(x)] && got.indexOf(gotKey(x)) < 0);
  const d = nextSteps(Array.isArray(a.detail.checks) ? a.detail.checks : [], list, done, 1, pl ? (a.detail.live || {}).ups : null)[0];
  if (!d) return null;
  const full = String(d.upgrade || ''), text = full;
  const ps = pl && pl.steps.find((s) => Number(s.rank) === Number(d.rank)), g = ps ? ps.dps : pctOf(d.gain_dps), e = ps ? ps.ehp : pctOf(d.gain_ehp);   // the plan's own figure, as on the character's page
  const gain = g != null && g > 0 && (e == null || g >= e) ? signPct(g) + ' DPS' : e != null && e > 0 ? signPct(e) + ' EHP' : '';
  const k = (window.nowOf && window.nowOf(id) || {}).next;   // with the settings on its page, once it has been opened
  return { text, full, gain: k && k.t === full ? k.g : gain, fix: !!d.fix };
}
// ---------- Characters: roster, upload box, views
/* Characters are personal: each person's list lives in their own space (data/users/<id>/dashboard/characters: a collection path needs an odd number of parts), so nobody
   sees anyone else's. STORE_PATH is filled in once the signed-in id is known; writes wait for it. */
/* true for the dashboard's owner and editors. Before the check has answered: false, or with whenUnknown true, true. */
// the owner is who owns this dashboard (user.isOwner()), not anyone who may save: every viewer may save their own characters
// setup.js is in more.js, which the live dashboard runs in another scope: its answer is read from window (setupShare), never from its variables
function ownerView(whenUnknown) { let s = null; try { s = window.__dashSetup || null; } catch (e) { s = null; } return s && s.loaded ? (s.owner !== null ? s.owner : s.edit === true) : !!whenUnknown; }
let STORE_PATH = 'data/users/me/dashboard/characters';
/* The signed-in person's own folder, asked for once: every save asked for the user and the id again, two answers to wait for one after the other. A failure is not kept. */
let USER_DIR = null;
function userDir() {
  if (!USER_DIR) USER_DIR = (async () => { const u = await claude.use('user'); if (!u || !u.id) throw new Error('Saving is not available in this view.'); return 'data/users/' + (await u.id()); })().catch((e) => { USER_DIR = null; throw e; });
  return USER_DIR;
}
const storeReady = userDir().then((d) => { STORE_PATH = d + '/dashboard/characters'; }, () => { /* stays on the store's own "me" path */ });
async function storePath() { await storeReady; return STORE_PATH; }
let VIEW = 'home', basicId = null, removeArm = null;
const profileCache = {};
// Pressing Analyse saves the request and opens a new Claude chat with the message already written, so it only needs sending.
const DASH_URL = 'https://claude.ai/artifact/Fa3Bx4ezu4ntCkEJmwDQeB';
/* The message works on anyone's Claude: the analysis guide and its scripts are stored in this dashboard
   (data/team/analysis_kit), so nobody has to install a skill, and an update to the guide reaches everyone at once. */
const MODE_WORD = { smart: 'a smart refresh (only what changed)', custom: 'a refresh of the sections I picked', full: 'a full analysis' };
function analyseText(id, name, mode) {
  return 'Analyse ' + (name || 'this character') + ' (id ' + id + ') in my PoE2 characters dashboard (' + DASH_URL + ')' + (MODE_WORD[mode] ? ', as ' + MODE_WORD[mode] : '') + '. ' +
    'Follow the analysis guide kept in it: read its document data/team/analysis_kit, write its files to a folder and follow its SKILL.md.';
}
function chatUrl(id, name, mode) { return 'https://claude.ai/new?q=' + encodeURIComponent(analyseText(id, name, mode)); }
let lastChat = null;
/* Call straight from the click, before any await, or the browser may block the new tab. */
function openChat(id, name, mode) {
  lastChat = chatUrl(id, name, mode);
  try { navigator.clipboard.writeText(analyseText(id, name, mode)).catch(() => {}); } catch (e) { /* copy is optional */ }
  let w = null;
  try { w = window.open(lastChat, '_blank', 'noopener'); } catch (e) { w = null; }
  return !!w;
}
function chatLink(label) {
  const a = make('a', 'nj-chatlink', label || 'Open the chat');
  a.href = lastChat || 'https://claude.ai/new'; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
// a refused save, in words (someone the dashboard is shared with who may only look)
function savedErr(e) { return ((e && e.message) || 'unknown error') + (ownerView(true) ? '' : '. To keep characters of your own, get the Windows app (Settings has the link)'); }
/* Built inside a drawing: what happens after Analyse is pressed. */
function analyseAsk() {
  const wrap = make('div', 'nj-ask');
  wrap.append(make('p', 'pg-note', 'A chat with Claude opened with the request already written: send it, and Claude runs the build through Path of Building and every poe2brain module. It takes about 10 minutes, and this page fills in by itself.'));
  wrap.append(chatLink('Open the chat again'));
  return wrap;
}

function showView(v) {
  if (v === 'char' && !activeChar() && !ownerView(true)) v = 'home';  // the Duelist page is the owner's
  VIEW = v;
  if (typeof svView === 'function') svView(v);
  removeArm = null; if (renaming) { renaming = null; renameMsg = ''; dash.draw('home_cards'); } // a half-done rename does not wait for you
  document.querySelectorAll('.nj-view').forEach((e) => { const on = e.dataset.view === v; e.classList.toggle('on', on); e.hidden = !on; });
  const pg = document.querySelector('.pg');
  if (pg && pg.scrollIntoView) pg.scrollIntoView({ block: 'start' });
  applyTheme();
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.go)));

// ----- the start page: your character first (home_hero in lead.js), then the four things people come to do (index.html, #home-start), then the other characters
function startChar() {   // the character used last, else the first one with a page of its own, else the first one
  const r = (rowsOf('roster') || []).filter((c) => !c.sample), l = lastChar();
  return r.find((c) => c.id === l) || r.find((c) => c.has_detail || c.id === 'main') || r[0] || null;
}
const START_DO = {
  drop: () => { showView('craft'); setTimeout(() => { const d = document.getElementById('filter-done'), t = document.getElementById('item-text'); if (d && d.offsetParent) d.click(); if (t && t.offsetParent) t.focus({ preventScroll: true }); }, 60); },
  up: () => openAdd(),
  farm: () => { showView('strats'); const t = document.getElementById('strat-t-maps'); if (t) t.click(); },
  filter: () => { showView('craft'); setTimeout(() => { const d = document.getElementById('filter-done'), b = document.getElementById('btn-filter'); if (b && !(d && d.offsetParent)) b.click(); }, 60); }
};
document.querySelectorAll('[data-hs]').forEach((b) => b.addEventListener('click', () => START_DO[b.dataset.hs]()));

dash.calc('roster', {
  inputs: ['uploads', 'maindoc'],
  title: 'Characters on the home page',
  description: 'The main character, then each one added with the upload box.',
  fn: (uploads, maindoc) => {
    const out = [];
    const m = (maindoc && maindoc[0]) || {}, ma = asObj(m.analysis) || {};
    if (maindoc && maindoc.length && ownerView()) {  // the owner's main character: nobody else sees it
      const mk = (ma.detail && ma.detail.kpis) || {};
      out.push({
        id: 'main', name: m.name || 'Main character', cls: m.cls, asc: m.asc, level: m.level || null, main_skill: m.main_skill, league: '', headline: ma.headline || '', status: 'Full dashboard',
        dps_map: mk.sheet_dps, dps_boss: mk.sustainable_dps, ehp: mk.ehp, life: mk.life, when: ma.done_at || null, code_at: m.code_at || null, analysed_at: ma.done_at || null,
        requested: ma.status === 'requested', running: ma.status === 'running', progress: ma.progress || null, failed: typeof ma.last_error === 'string' && !!ma.last_error,
        changed: (({ code, config }) => code || config)(changedSince(m, ma, ma.done_at || null))
      });
    }
    charRows(uploads).slice().sort((a, b) => String(a.added_at).localeCompare(String(b.added_at))).forEach((u) => {
      const k = (u.analysis && u.analysis.detail && u.analysis.detail.kpis) || {};
      const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
      out.push({
        id: u.id, name: u.name, cls: u.cls, asc: u.asc, level: u.level, main_skill: u.main_skill, league: '', sample: !!u.sample, status: u.sample ? 'Sample' : (u.analysis && u.analysis.status === 'requested') ? 'Analysis requested' : (u.analysis && Array.isArray(u.analysis.findings)) ? (u.analysis.basic ? 'Quick result' : 'Analysed') : 'Not analysed', headline: (u.analysis && u.analysis.headline) || '',
        dps_map: null, dps_boss: null, sus_dps: num(k.sustainable_dps), ehp: num(k.ehp), life: num(k.life), when: u.added_at,
        has_detail: !!(u.analysis && u.analysis.detail && u.analysis.detail.kpis), basic: !!(u.analysis && u.analysis.basic),
        code_at: u.code_at || u.added_at, analysed_at: (u.analysis && u.analysis.done_at) || null, requested: !!(u.analysis && u.analysis.status === 'requested'), running: !!(u.analysis && u.analysis.status === 'running'), progress: (u.analysis && u.analysis.progress) || null, failed: !!(u.analysis && typeof u.analysis.last_error === 'string' && u.analysis.last_error),
        changed: (({ code, config }) => code || config)(changedSince(u, u.analysis || {}, u.analysis && u.analysis.done_at))
      });
    });
    return out;
  }
});
dash.calc('roster_count', {
  inputs: ['roster'],
  title: 'Number of characters',
  description: 'How many characters are on the home page.',
  fn: (roster) => [{ n: roster.length }]
});

// ----- reading a Path of Building build in the browser
function parseItem(text) {
  const lines = String(text).split('\n').map((s) => s.trim()).filter(Boolean);
  const rar = ((/^Rarity:\s*(\w+)/i.exec(lines[0] || '') || [])[1] || 'NORMAL').toUpperCase();
  const rarity = { UNIQUE: 'unique', RARE: 'rare', MAGIC: 'magic' }[rar] || 'normal';
  const name = lines[1] || '';
  let i = 2, base = '';
  if (rarity === 'rare' || rarity === 'unique') { base = lines[2] || ''; i = 3; }
  const mods = [];
  let after = false, corrupted = false, sanctified = false, mirrored = false;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^Implicits:\s*\d+/.test(l)) { after = true; continue; }
    if (!after) continue;
    if (/^(Twice )?Corrupted$/i.test(l)) { corrupted = /^Twice/i.test(l) ? 2 : corrupted || true; continue; }
    if (/^Sanctified$/i.test(l)) { sanctified = true; continue; }
    if (/^Mirrored$/i.test(l)) { mirrored = true; continue; }
    if (/^(Unidentified|Split)$/i.test(l)) continue;
    const clean = l.replace(/\{[^}]*\}/g, '').trim();
    if (clean) mods.push(clean);
  }
  return { rarity, name, base, mods: mods.slice(0, 16), src: text, corrupted, sanctified, mirrored };
}
function parseProfile(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('That is not a valid Path of Building build.');
  const build = doc.querySelector('Build');
  if (!build) throw new Error('No build found in that code.');
  const P = { cls: build.getAttribute('className') || '', asc: build.getAttribute('ascendClassName') || '', level: parseInt(build.getAttribute('level'), 10) || null, items: {}, groups: [], nodes: 0, mainSkill: '', config: {}, gemNames: [] };
  P.stats = {}; build.querySelectorAll('PlayerStat').forEach((e) => { P.stats[e.getAttribute('stat')] = Number(e.getAttribute('value')); });
  const cfgEl = doc.querySelector('Config');
  if (cfgEl) {
    const sets = Array.from(cfgEl.querySelectorAll(':scope > ConfigSet'));
    const cs = sets.find((s) => s.getAttribute('id') === cfgEl.getAttribute('activeConfigSet')) || sets[0] || cfgEl;
    cs.querySelectorAll(':scope > Input').forEach((i) => {
      const n = i.getAttribute('name'); if (!n) return;
      const to = /^quest/.test(n) ? (P.quests = P.quests || {}) : P.config; // quest rewards are kept apart, for the Config tab only
      if (i.hasAttribute('boolean')) to[n] = i.getAttribute('boolean') === 'true';
      else if (i.hasAttribute('number')) to[n] = Number(i.getAttribute('number'));
      else if (i.hasAttribute('string')) to[n] = i.getAttribute('string');
    });
  }
  doc.querySelectorAll('Gem').forEach((g) => { const n = (g.getAttribute('nameSpec') || '').toLowerCase(); if (n && P.gemNames.indexOf(n) < 0) P.gemNames.push(n); });
  const tree = doc.querySelector('Tree');
  const specs = tree ? Array.from(tree.querySelectorAll(':scope > Spec')) : [];
  const spec = specs[(parseInt(tree && tree.getAttribute('activeSpec'), 10) || 1) - 1] || specs[0];
  P.nodeIds = spec ? (spec.getAttribute('nodes') || '').split(',').filter(Boolean) : [];
  if (spec) P.nodes = P.nodeIds.length;
  const itemsEl = doc.querySelector('Items');
  if (itemsEl) {
    const text = {};
    itemsEl.querySelectorAll(':scope > Item').forEach((it) => { text[it.getAttribute('id')] = it.textContent; });
    const sets = Array.from(itemsEl.querySelectorAll(':scope > ItemSet'));
    const active = sets.find((s) => s.getAttribute('id') === itemsEl.getAttribute('activeItemSet')) || sets[0];
    if (active) active.querySelectorAll(':scope > Slot').forEach((s) => {
      const id = s.getAttribute('itemId');
      if (id && id !== '0' && text[id] != null) P.items[s.getAttribute('name')] = parseItem(text[id]);
    });
  }
  const skills = doc.querySelector('Skills');
  if (skills) {
    const sets = Array.from(skills.querySelectorAll(':scope > SkillSet'));
    const active = sets.find((s) => s.getAttribute('id') === skills.getAttribute('activeSkillSet')) || sets[0] || skills;
    const mainIdx = (parseInt(build.getAttribute('mainSocketGroup'), 10) || 1) - 1;
    let mainGroup = null;
    Array.from(active.querySelectorAll(':scope > Skill')).forEach((s, idx) => {
      const gems = Array.from(s.querySelectorAll(':scope > Gem')).map((g) => ({
        name: g.getAttribute('nameSpec') || '', level: (parseInt(g.getAttribute('level'), 10) || 0) + (parseInt(g.getAttribute('corruptLevel'), 10) || 0), cor: g.getAttribute('corrupted') === 'true', // a 21 is saved as 20 with corruptLevel 1
         quality: parseInt(g.getAttribute('quality'), 10) || 0,
        support: /support/i.test(g.getAttribute('skillId') || '') || /SupportGem/.test(g.getAttribute('gemId') || '')
      })).filter((g) => g.name);
      if (!gems.length) return;
      const act = gems.filter((g) => !g.support);
      const grp = { label: s.getAttribute('label') || (act[0] && act[0].name) || gems[0].name, active: act, supports: gems.filter((g) => g.support), main: idx === mainIdx, src: s.getAttribute('source') || (/Ascendancy/.test((s.querySelector(':scope > Gem') || s).getAttribute('gemId') || '') ? 'asc' : ''), on: s.getAttribute('enabled') !== 'false' };
      P.groups.push(grp);
      if (idx === mainIdx) mainGroup = grp;
    });
    // PoB's selected group, unless it has no supports (often an ascendancy skill): then the most supported group
    const pm = typeof pickMain === 'function' ? pickMain(P.groups, mainGroup) : null; P.mainTies = (pm && pm.ties) || [];
    let mg = pm ? pm.g : mainGroup && mainGroup.supports.length ? mainGroup : null;
    if (!mg) P.groups.forEach((g) => { if (g.active.length && (!mg || g.supports.length > mg.supports.length)) mg = g; });
    if (!mg) mg = P.groups[0];
    P.groups.forEach((g) => { g.main = false; });
    if (mg) { mg.main = true; P.mainSkill = (mg.active[0] && mg.active[0].name) || mg.label; }
  }
  return P;
}
function defaultName(P) { return [P.mainSkill, P.cls || P.asc].filter(Boolean).join(' ') || 'New character'; }
async function encodeBuild(xml) {
  const stream = new Blob([new TextEncoder().encode(xml)]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_');
}

// ----- Add a character: a three-step guide (copy the build, check it, analyse)
const upEl = (id) => document.querySelector('#' + id);
// UP is the guide's state. step: 1 copy, 2 check, 3 saved. P: the build as read; code: it re-encoded; dup: a saved character with the same code.
let UP = { step: 1 };
let upTimer = null;
function upGo(step) {
  UP.step = step;
  document.querySelectorAll('[data-obpane]').forEach((p) => { p.hidden = Number(p.dataset.obpane) !== step; });
  document.querySelectorAll('[data-obstep]').forEach((li) => {
    const n = Number(li.dataset.obstep);
    li.classList.toggle('on', n === step); li.classList.toggle('done', n < step);
    if (n === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  ['up_msg', 'upload_preview', 'up_save_msg', 'up_done'].forEach((n) => dash.draw(n));
  const first = step === 1 ? upEl('up-code') : step === 2 ? upEl('up-name') : null;
  if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ } }, 0);
}
function upReset() {
  UP = { step: 1 };
  const ta = upEl('up-code'); if (ta) ta.value = '';
  const nm = upEl('up-name'); if (nm) nm.value = '';
  const fi = upEl('up-file'); if (fi) fi.value = '';
  upGo(1);
}
function openAdd() {
  const panel = upEl('add-panel');
  if (!panel) return;
  if (UP.step === 3) upReset(); else upGo(UP.step);
  panel.hidden = false;
  document.dispatchEvent(new CustomEvent('nj:add-open')); // the Windows app reads Path of Building when this opens
  panel.scrollIntoView({ block: 'nearest' });
}
function closeAdd() {
  const panel = upEl('add-panel');
  if (panel) panel.hidden = true;
  if (UP.step === 3) upReset();
}
// A build counts as already saved when its build XML matches a saved character's, however the code was compressed.
const XML_HASH = new Map();
async function findDup(xml, code) {
  const h = fnv(xml.trim());
  for (const r of charRows(rowsOf('uploads')) || []) {
    if (!r.code) continue;
    if (r.code === code) return r;
    if (!XML_HASH.has(r.code)) { try { XML_HASH.set(r.code, fnv((await decodeBuild(r.code)).trim())); } catch (e) { XML_HASH.set(r.code, null); } }
    if (XML_HASH.get(r.code) === h) return r;
  }
  return null;
}
const UP_HELP = 'In Path of Building press Import/Export Build, then Generate, then Copy, and paste the whole code here.';
async function upRead(text) {
  const txt = String(text || '').trim();
  if (!txt) { UP = { step: 1, err: 'Paste the code first, or choose a saved build file.' }; upGo(1); return; }
  UP = { step: 1, busy: true }; dash.draw('up_msg');
  try {
    let xml;
    try { xml = await decodeBuild(txt); } catch (e) { throw new Error(/link/.test(String(e && e.message)) ? e.message : 'That doesn\u2019t look like a Path of Building code. ' + UP_HELP); }
    const P = parseProfile(xml);
    const code = await encodeBuild(xml);
    if (code.length > 200000) throw new Error('That build is too large to save.');
    const dup = await findDup(xml, code);
    UP = { step: 2, xml, P, code, dup };
    const nm = upEl('up-name'); if (nm) nm.value = defaultName(P).slice(0, 60);
    upGo(2);
  } catch (e) {
    UP = { step: 1, err: (e && e.message) || 'Could not read that.' };
    upGo(1);
  }
}
document.querySelectorAll('#up-cancel').forEach((btn) => btn.addEventListener('click', closeAdd));
document.querySelectorAll('#up-back').forEach((btn) => btn.addEventListener('click', () => { UP = { step: 1 }; upGo(1); }));
document.querySelectorAll('#up-read').forEach((btn) => btn.addEventListener('click', () => { const ta = upEl('up-code'); upRead(ta ? ta.value : ''); }));
document.querySelectorAll('#up-code').forEach((ta) => {
  // read as soon as a code is pasted, or shortly after typing stops
  ta.addEventListener('paste', () => { clearTimeout(upTimer); upTimer = setTimeout(() => upRead(ta.value), 50); });
  ta.addEventListener('input', () => { clearTimeout(upTimer); if (ta.value.trim().length > 200) upTimer = setTimeout(() => upRead(ta.value), 700); });
});
document.querySelectorAll('#up-file').forEach((inp) => {
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    if (f.size > 2000000) { UP = { step: 1, err: 'That file is too big to be a build.' }; upGo(1); return; }
    let t = '';
    try { t = await f.text(); } catch (e) { UP = { step: 1, err: 'Could not open that file.' }; upGo(1); return; }
    upRead(t);
  });
});
document.querySelectorAll('#up-save').forEach((btn) => btn.addEventListener('click', async () => {
  if (UP.step !== 2 || !UP.P || UP.dup) return;
  btn.disabled = true; UP.saveErr = ''; UP.saving = true; dash.draw('up_save_msg');
  try {
    const db = await claude.use('db');
    if (!db) throw new Error('Saving is not available in this view.');
    const P = UP.P, nm = upEl('up-name');
    const name = ((nm && nm.value.trim()) || defaultName(P)).slice(0, 60);
    const ref = await db.collection(await storePath()).add({ name, cls: P.cls, asc: P.asc, level: P.level, main_skill: P.mainSkill, items: Object.keys(P.items).length, groups: P.groups.length, code: UP.code, added_at: new Date().toISOString() });
    const id = ref && (ref.id || String(ref.path || '').split('/').pop());
    UP = { step: 3, id, name, P, code: UP.code };
    btn.disabled = false;
    upGo(3);
    return;
  } catch (e) {
    UP.saving = false; UP.saveErr = 'Not saved: ' + savedErr(e) + '.';
  }
  btn.disabled = false;
  dash.draw('up_save_msg');
}));

dash.draw('up_msg', (el) => {
  el.classList.toggle('pg-bad', !!UP.err);
  el.textContent = UP.busy ? 'Reading the build\u2026' : UP.err || '';
});
dash.draw('upload_preview', (box) => {
  box.replaceChildren();
  if (UP.step !== 2 || !UP.P) return;
  const P = UP.P;
  const card = make('div', 'nj-prev ob-card');
  const top = make('div', 'ob-ctop');
  const ic = make('div', 'nj-cicon'); ic.innerHTML = ascArtHTML(P.asc, P.cls) || '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
  const idb = make('div');
  idb.append(make('div', 'nj-pname', defaultName(P)), make('div', 'nj-psub', ['Level ' + (P.level || '?'), P.asc || P.cls].filter(Boolean).join(' ')));
  top.append(ic, idb);
  card.append(top);
  const facts = make('dl', 'ob-facts');
  [['Main skill', (P.mainSkill || 'None set') + (P.mainTies && P.mainTies.length > 1 ? ' (or ' + P.mainTies.filter((n) => n !== P.mainSkill).join(', ') + ': the analysis measures them and takes the strongest)' : '')], ['Gear', Object.keys(P.items).length + ' pieces'], ['Gem groups', String(P.groups.length)], ['Passive points', String(P.nodes || 0)]].forEach(([k, v]) => {
    const d = make('div'); d.append(make('dt', null, k), make('dd', null, v)); facts.append(d);
  });
  card.append(facts);
  box.append(card);
  const warn = [];
  if (UP.dup) warn.push(['pg-bad', 'This build is already on your list as \u201c' + UP.dup.name + '\u201d, so it can\u2019t be saved twice.']);
  if (!P.cls) warn.push(['ob-warn', 'No class found. Check this is the build you meant to copy.']);
  if (!Object.keys(P.items).length) warn.push(['ob-warn', 'No gear found. If the build has gear in PoB, copy the code again after the gear loads.']);
  if (!P.groups.length) warn.push(['ob-warn', 'No skill gems found. The analysis needs at least the main skill.']);
  else if (!P.mainSkill) warn.push(['ob-warn', 'No main skill is set, so the name falls back to the class. Set one in PoB for a clearer analysis.']);
  if (warn.length) { const ul = make('ul', 'ob-warns'); warn.forEach(([c, t]) => ul.append(make('li', c, t))); box.append(ul); }
  if (UP.dup) {
    const go = make('button', 'pg-btn', 'Open \u201c' + UP.dup.name + '\u201d');
    go.type = 'button';
    const dupId = UP.dup.id;
    go.addEventListener('click', () => { closeAdd(); openSaved(dupId); });
    box.append(go);
  }
  document.querySelectorAll('#up-save').forEach((b) => { b.disabled = !!UP.dup; });
});
dash.draw('up_save_msg', (el) => {
  el.classList.toggle('pg-bad', !!UP.saveErr);
  el.textContent = UP.saving ? 'Saving\u2026' : UP.saveErr || '';
});
// open a saved character: the full view once it has an analysis, its basic page until then
function openSaved(id) {
  const c = (rowsOf('roster') || []).find((x) => x.id === id);
  if (c && c.has_detail) { openChar(id); return; }
  setChar(null); basicId = id; dash.draw('basic_view'); showView('basic');
}
dash.draw('up_done', (box) => {
  box.replaceChildren();
  if (UP.step !== 3) return;
  const head = make('p', 'ob-done');
  head.append(make('span', 'ob-tick', '\u2713'), make('b', null, UP.name), ' is on your list.');
  box.append(head); if (window.quickPanel && UP.P) box.append(window.quickPanel(UP.id, UP.code));
  const btns = make('div', 'pg-btns');
  if (UP.id) {
    const a = make('a', 'nj-btn', UP.started ? 'Open the chat again' : 'Analyse in a Claude chat');
    a.href = chatUrl(UP.id, UP.name); a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.addEventListener('click', async () => {
      try { navigator.clipboard.writeText(analyseText(UP.id, UP.name)).catch(() => {}); } catch (e) { /* copy is optional */ }
      if (UP.started) return;
      UP.started = true; dash.draw('up_done');
      try {
        const db = await claude.use('db');
        if (db) await db.doc((await storePath()) + '/' + UP.id).update({ analysis: { status: 'requested', requested_at: new Date().toISOString(), last_error: null } });
      } catch (e) { /* the chat still opened; Analyse on its page marks it too */ }
    });
    btns.append(a);
  }
  const open = make('button', 'pg-btn', 'Open its page');
  open.type = 'button';
  open.addEventListener('click', () => { const id = UP.id; closeAdd(); if (id) openSaved(id); });
  const more = make('button', 'pg-btn', 'Add another');
  more.type = 'button';
  more.addEventListener('click', upReset);
  btns.append(open, more);
  box.append(btns);
  if (UP.started) box.append(make('p', 'pg-note', 'Send the message in the chat that opened (it is copied too). Its card on your list shows progress, and its full dashboard fills in by itself in about 10 minutes.'));
});

// ----- rename a character from its card (21 Dec 2026). The name is saved on the character itself: an added
// character's own document, or the Duelist's data/team/meta/main, so the analysis chat and every view use it too.
let renaming = null, renameMsg = '';
const PENCIL = '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
async function renameChar(c, name) {
  const db = await claude.use('db');
  if (!db) throw new Error('saving is not available here');
  const path = c.id === 'main' ? MAIN_DOC : (await storePath()) + '/' + c.id;
  await db.doc(path).update({ name: name });
  try { dash.refresh(c.id === 'main' ? 'maindoc' : 'uploads'); } catch (e) { /* the store updates the page by itself */ }
}
function renameForm(c) {
  const f = make('form', 'nj-char nj-renamecard');
  f.setAttribute('aria-label', 'Rename ' + c.name);
  const lab = make('label', 'nj-renamelab', 'Character name');
  const inp = document.createElement('input');
  inp.type = 'text'; inp.className = 'nj-renamein'; inp.value = c.name || ''; inp.maxLength = 60; inp.autocomplete = 'off'; inp.spellcheck = false;
  lab.append(inp);
  const msg = make('p', 'nj-sethelp', renameMsg || 'Shown on its card and its pages. Your Path of Building code keeps its own name.');
  msg.setAttribute('aria-live', 'polite');
  const row = make('div', 'nj-setctl');
  const save = make('button', 'pg-btn nj-btn', 'Save'); save.type = 'submit';
  const cancel = make('button', 'pg-btn', 'Cancel'); cancel.type = 'button';
  const close = () => { renaming = null; renameMsg = ''; dash.draw('home_cards'); };
  cancel.addEventListener('click', close);
  f.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inp.value.replace(/\s+/g, ' ').trim();
    if (!name || name === c.name) { close(); return; }
    save.disabled = cancel.disabled = inp.disabled = true; msg.textContent = 'Saving\u2026';
    try { await renameChar(c, name); renaming = null; renameMsg = ''; toast('Renamed to ' + name + '.'); dash.draw('home_cards'); }
    catch (err) { save.disabled = cancel.disabled = inp.disabled = false; renameMsg = 'Not saved: ' + ((err && err.message) || 'unknown error'); msg.textContent = renameMsg; }
  });
  row.append(save, cancel);
  f.append(lab, msg, row);
  setTimeout(() => { inp.focus(); inp.select(); }, 0);
  return f;
}

// ----- the home page
function buildHome(box) {
  const r = rowsOf('roster');
  box.replaceChildren();
  if (!r) {
    const d = dash.data('roster');
    if (d.status === 'error') box.append(loadFailBox('Your characters did not load, so this list is empty for now. Nothing has been deleted.', d.message || ''));
    else box.append(make('span', 'pg-note', 'Loading characters\u2026'));
    return;
  }
  // the one at the top of the page is not said again here, but for its name while it is being changed
  const top = window.homeHero ? window.homeHero() : null, H = document.getElementById('home-h'), V = document.getElementById('view-home'), rest = r.filter((c) => c.id !== top || renaming === c.id); if (H) H.textContent = top ? 'Your other characters' : 'Characters'; if (V) V.classList.toggle('home-one', !!top && !rest.length);
  rest.forEach((c) => {
    const full = c.status === 'Full dashboard';
    if (renaming === c.id) { const w = make('div', 'nj-cwrap'); w.append(renameForm(c)); box.append(w); return; }
    const card = make('button', 'nj-char' + (full ? ' nj-full' : ''));
    card.type = 'button';
    card.setAttribute('aria-label', 'Open ' + c.name);
    const top = make('div', 'nj-ctop');
    const ic = make('div', 'nj-cicon'); ic.innerHTML = ascArtHTML(c.asc, c.cls) || '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
    const id = make('div', 'nj-cid');
    id.append(make('div', 'nj-cname', c.name), make('div', 'nj-csub', ['Level ' + (c.level || '?'), c.asc || c.cls].filter(Boolean).join(' ')));
    top.append(ic, id, make('span', 'nj-cchip ' + (full || c.status === 'Analysed' ? 'nj-cchip-on' : ''), full ? 'Analysed' : c.status));
    card.append(top);
    if (c.main_skill) { const m = make('div', 'nj-cmeta'); m.append(pic(c.main_skill, null, 'swords', 'gem'), make('span', null, c.main_skill)); card.append(m); }
    const hasNums = (c.status === 'Analysed' || c.basic || c.sample) && (c.sus_dps != null || c.ehp != null || c.life != null);
    if (!full && !hasNums && !c.running && !c.requested) card.classList.add('nj-bare');   // nothing measured yet: a short row (pics.css)
    if (full || hasNums) {
      const st = make('div', 'nj-cstats');
      const now = (window.nowOf && window.nowOf(c.id)) || {}, bossFirst = !full || c.dps_boss != null; // the same sustainable boss number the character's Overview leads with
      [[bossFirst ? 'DPS' : 'Map DPS', bossFirst ? now.dps || bossNow(c.id, full ? c.dps_boss : c.sus_dps) : c.dps_map], ['EHP', now.ehp || c.ehp], ['Life', c.life]].forEach(([k, v]) => {
        const cell = make('div', 'nj-cs'); if (k === 'DPS') cell.title = 'Sustainable damage per second in a Pinnacle boss fight, with your config changes';
        // a million or more does not fit the card's small box: show 1.83M, with the exact figure on hover
        const big = v != null && Math.abs(v) >= 1e6;
        const num = make('b', null, v != null ? (big ? d3.format('.3~s')(v).replace('G', 'B') : fmtInt(v)) : '\u2014');
        if (big) num.title = fmtInt(v);
        const cap = make('i'); cap.append(sy(k === 'EHP' ? 'shield' : k === 'Life' ? 'heart' : 'swords'), k); cell.append(num, cap); st.append(cell);
      });
      card.append(st);
    }
    const nx = cardNext(c.id);
    if (nx) {
      const n = make('div', 'nj-cnext'); n.title = nx.full;
      n.append(make('span', 'nj-cnext-k', 'Next'), make('span', 'nj-cnext-t', nx.text));
      if (nx.gain) n.append(make('b', 'nj-cnext-g', nx.gain));
      card.append(n);
    }
    const foot = make('div', 'nj-cfoot', c.analysed_at ? 'Analysed ' + ageText(c.analysed_at) : 'Not analysed yet'); foot.title = 'Build code updated ' + (c.code_at ? ageText(c.code_at) : 'never');
    if (c.running) foot.append(' ', chip('Analysing', 'pg-c-check'));
    else if (c.requested) foot.append(' ', chip('Analysis requested', 'pg-c-check'));
    else if (c.failed) foot.append(' ', chip('Last analysis did not finish', 'pg-c-check'));
    else if (c.changed) foot.append(' ', chip('Changed since analysis', 'pg-c-check'));
    else if (c.has_detail && !c.basic && !c.sample && adviceOld(c.analysed_at)) foot.append(' ', chip('Analyse again: better advice now', 'pg-c-check'));
    card.append(foot);
    if (c.running || c.requested) { const slot = make('div', 'nj-progslot'); slot.dataset.cid = c.id; slot.append(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); card.append(slot); }
    card.addEventListener('click', () => {
      if (full) { openChar(null); }
      else if (c.has_detail) { openChar(c.id); }
      else { setChar(null); basicId = c.id; dash.draw('basic_view'); showView('basic'); }
    });
    const wrap = make('div', 'nj-cwrap');
    const own = charSet(c.id).accent;
    if (own) setAccentVars(wrap, own);
    wrap.append(card);
    if (full || c.has_detail) {
      const gear = make('button', 'nj-cgear');
      gear.type = 'button';
      gear.title = 'Settings for ' + c.name;
      gear.setAttribute('aria-label', 'Settings for ' + c.name);
      gear.innerHTML = '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M10.3 2h3.4l.5 2.6c.6.2 1.2.5 1.7.9l2.5-.9 1.7 2.9-2 1.7c.1.6.1 1.2 0 1.8l2 1.7-1.7 2.9-2.5-.9c-.5.4-1.1.7-1.7.9l-.5 2.6h-3.4l-.5-2.6c-.6-.2-1.2-.5-1.7-.9l-2.5.9-1.7-2.9 2-1.7c-.1-.6-.1-1.2 0-1.8l-2-1.7 1.7-2.9 2.5.9c.5-.4 1.1-.7 1.7-.9zM12 7.1a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" transform="translate(0 1.5)"/></svg>';
      gear.addEventListener('click', () => { const id = full ? null : c.id; rememberChar(id); setChar(id); selectTab('settings'); showView('char'); });
      wrap.append(gear);
    }
    if (c.id !== 'main' || ownerView()) {
      const pen = make('button', 'nj-cgear nj-cren' + (full || c.has_detail ? ' nj-cren2' : ''));
      pen.type = 'button';
      pen.title = 'Rename ' + c.name;
      pen.setAttribute('aria-label', 'Rename ' + c.name);
      pen.innerHTML = PENCIL;
      pen.addEventListener('click', () => { renaming = c.id; renameMsg = ''; dash.draw('home_cards'); });
      wrap.append(pen);
      wrap.classList.add(full || c.has_detail ? 'nj-has2' : 'nj-has1');
    }
    box.append(wrap);
  });
  const add = make('button', 'nj-char nj-addcard');
  add.type = 'button';
  const first = !r.some((c) => !c.sample);   // the main character counts: its owner was told to add a first one (30 Dec 2026)
  add.append(make('span', 'nj-plus', '+'), (() => { const t = make('span', 'nj-addt'); t.append(make('b', null, first ? 'Add your first character' : 'Add a character')); if (first) t.append(make('span', 'nj-addhint', 'Paste a Path of Building code. About a minute, then Claude can analyse it.')); return t; })());
  add.addEventListener('click', openAdd);
  if (!top) box.append(add);   // with a character there it is one of the four above
}
function tickHome(box) {
  if (VIEW !== 'home') return;
  const slots = box.querySelectorAll('.nj-progslot');
  if (!slots.length) return;
  const rows = rowsOf('roster') || [];
  slots.forEach((slot) => { const c = rows.find((x) => x.id === slot.dataset.cid); if (c && (c.running || c.requested)) slot.replaceChildren(progBar(c.running ? 'running' : 'requested', c.progress, c.id)); });
}
dash.draw('home_cards', {
  mount: () => ({ t: setInterval(() => document.querySelectorAll('[data-draw="home_cards"], #home-hero').forEach(tickHome), 1000) }),
  update: (box) => buildHome(box),
  unmount: (box, m) => { if (m) clearInterval(m.t); },
});

// ----- the basic view of an uploaded character
const SLOTMAP = { 'Helmet': 'Helmet', 'Body Armour': 'Body armour', 'Gloves': 'Gloves', 'Boots': 'Boots', 'Belt': 'Belt', 'Amulet': 'Amulet', 'Ring 1': 'Ring 1', 'Ring 2': 'Ring 2', 'Flask 1': 'flask0', 'Flask 2': 'flask1', 'Charm 1': 'charm0', 'Charm 2': 'charm1', 'Charm 3': 'charm2', 'Weapon 1': 'w1', 'Weapon 2': 'w2', 'Weapon 1 Swap': 'w1s', 'Weapon 2 Swap': 'w2s', 'Weapon 1 Set 3': 'w1t', 'Weapon 2 Set 3': 'w2t' };
const HANDS_UP = { 1: ['w1', 'w2'], 2: ['w1s', 'w2s'], 3: ['w1t', 'w2t'] };
const ICON_BY = { 'Helmet': 'helm', 'Body armour': 'body', 'Gloves': 'gloves', 'Boots': 'boots', 'Belt': 'belt', 'Amulet': 'amulet', 'Ring 1': 'ring', 'Ring 2': 'ring' };
function itemsFromProfile(P) {
  const out = {};
  let ji = 0;
  Object.keys(P.items).forEach((slot) => {
    const it = P.items[slot];
    let key = SLOTMAP[slot], icon;
    if (!key && /^Jewel/i.test(slot)) { key = 'jewel' + (ji++); icon = 'jewel'; }
    if (!key) return;
    if (key.startsWith('charm')) icon = ['charmA', 'charmB', 'charmC'][Number(key.slice(5)) % 3];
    else if (key.startsWith('flask')) icon = 'flask';
    else if (/^w\d/.test(key)) icon = /talisman/i.test(it.base + ' ' + it.name) ? 'talisman' : 'sword';
    else icon = icon || ICON_BY[key] || 'jewel';
    out[key] = { key, slot, name: it.name, base: it.base, mods: it.mods, src: it.src, flag: '', rarity: it.rarity, priority: '', icon, corrupted: it.corrupted, sanctified: it.sanctified, mirrored: it.mirrored };
  });
  return out;
}

// no search is offered to a character that does not trade, whatever its analysis holds
function safeTradeUrl(u) { return !(VIEW === 'char' && noTrade()) && typeof u === 'string' && u.indexOf('https://www.pathofexile.com/trade2/search/') === 0; }
dash.draw('basic_view', (box) => {
  const rows = charRows(rowsOf('uploads'));
  box.replaceChildren();
  if (!rows) { box.append(make('span', 'pg-note', 'Loading\u2026')); return; }
  const row = rows.find((x) => x.id === basicId);
  if (!row) { box.append(make('p', 'pg-note', basicId ? 'That character is no longer saved.' : 'Pick a character on the home page.')); return; }
  let c = profileCache[row.id];
  if (!c || c.code !== row.code) {
    box.append(make('p', 'pg-note', 'Reading the saved build\u2026'));
    const id = row.id, code = row.code;
    decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
      .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
      .then(() => dash.draw('basic_view'));
    return;
  }
  const head = make('header', 'nj-head fr-band');
  const band = make('div', 'fr'), ba = make('div', 'fr-art'); band.setAttribute('aria-hidden', 'true'); ba.innerHTML = ascArtHTML(row.asc, row.cls) || ''; band.append(ba, make('div', 'fr-sheet')); head.classList.toggle('fr-none', !ba.firstChild);
  if (window.frostFor) window.frostFor(row.asc, row.cls);
  const pt = make('div', 'nj-portrait'); pt.innerHTML = ascArtHTML(row.asc, row.cls) || '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' + ICONS.swords + '</svg>';
  const idb = make('div', 'nj-id');
  idb.append(make('p', 'nj-league', (row.analysis && Array.isArray(row.analysis.findings)) ? 'Analysed' : 'Quick result'), make('h1', 'nj-name', row.name),
    make('p', 'nj-class', ['Level ' + (row.level || '?'), row.asc || row.cls].filter(Boolean).join(' ')),
    make('p', 'nj-meta', 'Added ' + fmtDate(row.added_at)));
  const act = make('div', 'nj-hcols');
  const rm = make('button', 'pg-btn nj-remove' + (removeArm === row.id ? ' nj-armed' : ''), removeArm === row.id ? 'Click again to delete' : 'Delete character');
  rm.type = 'button';
  rm.addEventListener('click', async () => {
    if (removeArm !== row.id) { removeArm = row.id; dash.draw('basic_view'); return; }
    rm.disabled = true;
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('no db');
      await db.doc((await storePath()) + '/' + row.id).delete();
      basicId = null; showView('home');
    } catch (e) { removeArm = null; dash.draw('basic_view'); }
  });
  const asked = !!(row.analysis && row.analysis.status === 'requested');
  const an = make('button', 'pg-btn nj-analyse', (row.analysis && Array.isArray(row.analysis.findings)) ? 'Analyse again' : 'Analyse');
  an.type = 'button';
  an.title = 'Opens a Claude chat with the analysis request written: send it and this page fills in by itself';
  const anMsg = make('span', 'pg-note nj-anmsg', asked ? 'Analysis requested.' : '');
  anMsg.setAttribute('aria-live', 'polite');
  an.addEventListener('click', async () => {
    openChat(row.id, row.name);
    an.disabled = true;
    anMsg.textContent = 'Saving\u2026';
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('Saving is not available in this view.');
      await db.doc((await storePath()) + '/' + row.id).update({ analysis: Object.assign({}, row.analysis || {}, { status: 'requested', requested_at: new Date().toISOString(), last_error: null }) });
      anMsg.textContent = 'Send the message in the chat that opened. ';
      anMsg.append(chatLink());
    } catch (e) {
      anMsg.textContent = 'Could not start it: ' + savedErr(e);
    }
    an.disabled = false;
  });
  act.append(an, rm, anMsg);
  head.append(band, pt, idb, act);
  box.append(head);

  const A = (row.analysis && Array.isArray(row.analysis.findings)) ? row.analysis : null;
  if (A) {
    const ap = make('section', 'nj-panel');
    ap.append(make('h2', 'pg-h2', 'Analysis'));
    const ab = make('div', 'nj-pb');
    if (A.headline) ab.append(make('p', 'pg-lede', String(A.headline)));
    const how = [A.engine, A.budget_used ? 'Budget: ' + A.budget_used : '', A.done_at ? 'Done ' + fmtDate(A.done_at) : ''].filter(Boolean).map(String).join(' \u00b7 ');
    if (how) ab.append(make('p', 'pg-sub', how));
    if (asked) ab.append(make('p', 'pg-sub', 'A new analysis was requested. This is the previous result.'));
    const ul = make('ul', 'nj-findings');
    A.findings.forEach((f) => ul.append(make('li', null, String(f))));
    ab.append(ul);
    if (Array.isArray(A.upgrades) && A.upgrades.length) {
      ab.append(make('div', 'nj-uph', 'Upgrades within budget'));
      const ups = make('div', 'nj-ups');
      const sg = (n) => (Number(n) > 0 ? '+' : '') + n;
      A.upgrades.forEach((u) => {
        const r = make('div', 'nj-up');
        r.append(make('b', null, u.slot + ': ' + u.title), make('span', null, u.budget_div + ' div'), make('span', null, 'DPS ' + sg(u.dps_pct) + '%, EHP ' + sg(u.ehp_pct) + '%'));
        if (typeof u.url === 'string' && u.url.indexOf('https://www.pathofexile.com/trade2/search/') === 0) {
          const a = make('a', null, 'Trade search');
          a.href = u.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          r.append(a);
        }
        ups.append(r);
      });
      ab.append(ups);
    }
    ap.append(ab);
    box.append(ap);
  } else if (window.quickPanel && !c.err) box.append(window.quickPanel(row.id, row.code)); // dashboard/quick.js
  if (asked) box.append(analyseAsk());

  if (c.err) { box.append(make('p', 'pg-bad', 'Could not read the saved build: ' + c.err)); return; }
  const P = c.P;
  const items = itemsFromProfile(P);
  const main = make('div', 'nj-main');
  const eq = make('section', 'nj-panel');
  eq.append(make('h2', 'pg-h2', 'Equipment'));
  const eqb = make('div', 'nj-pb');
  eqb.append(make('p', 'pg-sub', 'Hover or click an item to read it. I, II and III switch weapon set.'));
  const gbox = make('div');
  eqb.append(gbox); eq.append(eqb);
  const col = make('div', 'nj-col');
  const fp = make('section', 'nj-panel');
  fp.append(make('h2', 'pg-h2', 'Build'));
  const fb = make('div', 'nj-pb');
  const line = (k, v) => { const r = make('div', 'nj-kv'); r.append(make('span', 'nj-k', k)); const vv = make('span', 'nj-v'); vv.append(String(v)); r.append(vv); fb.append(r); };
  line('Class', P.cls || '\u2014'); line('Ascendancy', P.asc || '\u2014'); line('Level', P.level || '\u2014');
  line('Main skill', P.mainTies && P.mainTies.length > 1 ? P.mainTies.join(' or ') : P.mainSkill || '\u2014'); line('Gem groups', P.groups.length); line('Gear pieces', Object.keys(items).length);
  fp.append(fb); col.append(fp);
  main.append(eq, col);
  box.append(main);
  renderGear(gbox, items, [], GS.basic, HANDS_UP, Object.keys(items).filter((k) => /^jewel/.test(k)), () => dash.draw('basic_view'));

  const sk = make('section', 'nj-panel');
  sk.append(make('h2', 'pg-h2', 'Skills'));
  const sb = make('div', 'nj-pb');
  const grid = make('div', 'nj-skills');
  P.groups.forEach((g, i) => {
    const cd = make('div', 'nj-skill' + (g.main ? ' nj-v-use' : ''));
    const top = make('div', 'nj-skill-top');
    const dot = make('i', 'nj-sdot'); dot.style.background = SEGCOL[i % SEGCOL.length];
    const a0 = g.active[0];
    top.append(dot, make('span', 'nj-sname', g.label), make('span', 'nj-slvl', a0 ? a0.level + ' / ' + a0.quality : ''));
    cd.append(top);
    cd.append(make('div', 'nj-skind', (g.main ? 'Main skill \u00b7 ' : '') + (g.supports.length ? g.supports.length + ' supports' : 'no supports')));
    const list = make('div', 'nj-sups');
    g.active.slice(1).concat(g.supports).forEach((s) => { const r = make('div', 'nj-sup'); r.append(make('i'), make('span', null, s.name)); list.append(r); });
    cd.append(list);
    grid.append(cd);
  });
  if (!P.groups.length) grid.append(make('span', 'pg-note', 'No gem groups in this build.'));
  sb.append(grid); sk.append(sb);
  box.append(sk);
});


// ----- delete an added character (Build tab, this character's settings). Two clicks, so one slip deletes nothing.
let delArm = null, delMsg = '';
dash.draw('char_delete', (box) => {
  box.replaceChildren();
  const id = activeChar();
  if (!id) { box.append(make('p', 'nj-sethelp', 'Your main character comes from your Path of Building file and stays on the dashboard.')); return; }
  const row = (charRows(rowsOf('uploads') || []) || []).find((x) => x.id === id);
  if (!row) return;
  const info = make('div', 'nj-setinfo');
  info.append(make('span', 'nj-setname', 'Delete this character'), make('p', 'nj-sethelp', 'Removes ' + (row.name || 'this character') + ' and its analysis from your list for good. It cannot be undone; you can add the build again from its code.'));
  const ctl = make('div', 'nj-setctl');
  const armed = delArm === id;
  const b = make('button', 'pg-btn nj-remove' + (armed ? ' nj-armed' : ''), armed ? 'Click again to delete' : 'Delete character');
  b.type = 'button';
  b.addEventListener('click', async () => {
    if (delArm !== id) { delArm = id; delMsg = ''; dash.draw('char_delete'); setTimeout(() => { if (delArm === id) { delArm = null; dash.draw('char_delete'); } }, 5000); return; }
    b.disabled = true;
    try {
      const db = await claude.use('db');
      if (!db) throw new Error('Saving is not available in this view.');
      await db.doc((await storePath()) + '/' + id).delete();
      delArm = null; delMsg = '';
      rememberChar(null); setChar(null); showView('home');
    } catch (e) { delArm = null; delMsg = 'Not deleted: ' + ((e && e.message) || 'unknown error'); dash.draw('char_delete'); }
  });
  ctl.append(b);
  if (delMsg) ctl.append(make('p', 'pg-bad nj-sethelp', delMsg));
  const r = make('div', 'nj-setrow nj-dangerrow'); r.append(info, ctl); box.append(r);
});
