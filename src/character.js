/* ===================== One layout for every character ===================== */
function setChar(id) {
  const cur = activeChar();
  if ((id || null) === cur) return;
  GS.main.selKey = null; GS.main.wset = 1; TM.trace = null; staleOpen = false;
  dash.setParams({ char: id || null });
}
function openChar(id) { if (id && (rowsOf('roster') || []).some((c) => c.id === id && !c.has_detail)) { openSaved(id); return; } rememberChar(id); setChar(id); const t = charSet(id || 'main').tab; selectTab(TAB_KEYS.indexOf(t) >= 0 ? t : 'overview'); showView('char'); if (typeof svReset === 'function') svReset(); }
// sections only some analyses fill
dash.onData(() => {
  const rk = dash.data('c_risks'), pk = dash.data('c_picks');
  document.querySelectorAll('#sec-risks').forEach((s) => { s.hidden = !(rk.status === 'ok' && rk.data.length); });
  document.querySelectorAll('#sec-passpicks').forEach((s) => { s.hidden = !(pk.status === 'ok' && pk.data.length); });
});
dash.draw('char_name', (el) => {
  const r = rowsOf('c_run');
  el.textContent = r && r[0] && r[0].name ? r[0].name : '\u2014';
});
dash.draw('char_basis', (el) => {
  const r = rowsOf('c_run');
  if (!r || !r[0]) { el.textContent = ''; return; }
  const x = r[0];
  el.textContent = [x.basis, x.pob_data ? 'Engine: ' + x.pob_data + '.' : '', x.budget_used ? 'Budget used: ' + x.budget_used + '.' : '', x.built_at ? 'Analysed ' + fmtDate(x.built_at) + '.' : ''].filter(Boolean).join(' ');
});
dash.draw('risk_list', (box) => {
  const r = rowsOf('c_risks');
  box.replaceChildren();
  if (!r) return;
  r.forEach((d) => {
    const c = make('div', 'rk rk-' + d.severity), b = make('div'), t = make('div', 'rk-t');
    t.append(make('b', null, d.title), make('span', null, String(d.severity || '').replace(/^./, (x) => x.toUpperCase())));
    b.append(t, make('p', null, d.summary));
    if (d.mitigation) { const m = make('p', 'rk-do'); m.append(sy('ok'), make('span', null, d.mitigation)); b.append(m); }
    c.append(sy(d.severity === 'critical' ? 'skull' : d.severity === 'info' ? 'info' : 'warn'), b); box.append(c);
  });
});
dash.draw('pass_list', (box) => {
  const r = rowsOf('c_picks');
  box.replaceChildren();
  if (!r) return;
  let kind = '', col = box;
  r.forEach((d) => {
    if (d.kind !== kind) { kind = d.kind; col = make('div'); const h = make('div', 'pk-h'); h.append(sy(/surv|def/i.test(kind) ? 'shield' : 'swords'), kind); col.append(h); box.append(col); }
    const c = make('div', 'pk'), g = make('div', 'gts'), n = make('span', 'gt gt-cost');
    n.append(sy('point'), d.points == null ? '\u2014' : String(d.points)); n.title = d.points + ' points'; if (d.gold != null) n.title += ', ' + fmtInt(d.gold) + ' gold to respec';
    const v = make('span', 'gt ' + (/surv|def/i.test(kind) ? 'gt-ehp' : 'gt-dps')); v.append(make('b', null, String(d.gain || '\u2014').replace(/ per point on the sheet$/, ' a point').replace(/ per point$/, ' a point').replace(/ \(sustainable\)$/, ''))); v.title = d.gain || '';
    g.append(n, v);
    c.append(pic(d.name, 'px-m', 'tree', 'node'), make('b', null, d.name), g, make('small', null, d.stats)); col.append(c);
  });
});
// every passive change of the plan, as cards
dash.draw('tree_ups', (box) => {
  const r = rowsOf('c_upgrades');
  box.replaceChildren();
  if (!r) return;
  if (typeof passBox === 'function') {   // DPS, Balanced or EHP (more.js), then what is ticked off or skipped
    passBox(box, { key: 'ups', show: 4, redraw: () => dash.draw('tree_ups'), card: (d, n) => upCard(d, n, { actions: (a) => { svShow(a, d); a.append(gotBtn(d)); } }) });
    if (!hideDone()) r.filter((d) => isTreeUp(d) && (DONE_COST[d.cost] || isGot(d))).sort(byRank).forEach((d) => box.append(upCard(d, '', { off: true, actions: (a) => { if (!DONE_COST[d.cost]) a.append(gotBtn(d)); } })));
    laterList(box, true); return;
  }
  const rows = r.filter((d) => !d.off && isTreeUp(d) && !(hideDone() && (d.cost === 'Done' || d.cost === 'Skip'))).sort(byRank);
  if (!rows.length) { box.append(make('p', 'pg-note', 'No passive tree changes left to make.')); return; }
  if (typeof focusNote === 'function' && !(typeof upGoal === 'function' && upGoal())) { const fn = focusNote(rows); if (fn) box.append(make('p', 'pg-note up-fnote', fn)); }
  rows.forEach((d, i) => box.append(upCard(d, isGot(d) ? '' : stepNo(d) || i + 1, { off: isGot(d) || d.cost === 'Skip' || d.cost === 'Done', actions: (a) => { if (d.cost !== 'Done' && d.cost !== 'Skip' && d.cost !== 'Keep') a.append(gotBtn(d)); } })));
  laterList(box, true);
});
// a character's gear: read from its saved build code (as the home page's basic view does), flagged from its upgrade list
function addedGear(box) {
  box.replaceChildren();
  const row = metaRow();
  if (!row || !row.code) { box.append(make('span', 'pg-note', row ? 'No build code is saved yet: use Update code at the top.' : 'Loading\u2026')); return; }
  const id = row.id;
  const c = profileCache[row.id];
  if (!c || c.code !== row.code) {
    box.append(make('p', 'pg-note', 'Reading the saved build\u2026'));
    const code = row.code;
    decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
      .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
      .then(() => dash.draw('gear_cards'));
    return;
  }
  if (c.err) { box.append(make('span', 'pg-err', 'The saved build could not be read: ' + c.err)); return; }
  if (!c.P) { box.append(make('p', 'pg-note', 'Reading the saved build\u2026')); return; }
  const items = itemsFromProfile(c.P);
  const up = rowsOf('c_upgrades') || [];
  const words = (s) => String(s || '').toLowerCase();
  Object.keys(items).forEach((k) => {
    const it = items[k], sl = words(it.slot);
    const word = sl.split(' ')[0];
    const hit = up.filter((u) => u.slot && (words(u.slot) === sl || (!/^ring|^weapon|\d$/.test(sl) && words(u.slot).indexOf(word) >= 0) || (/^weapon/.test(sl) && /weapon(?! \d)/.test(words(u.slot)))));
    const todo = hit.find((u) => !DONE_COST[u.cost] && u.cost !== 'Done');
    const keep = hit.find((u) => DONE_COST[u.cost]);
    if (todo) { it.flag = todo.upgrade + (todo.gain_map != null ? ': ' + signPct(todo.gain_map) + ' DPS' + (todo.gain_ehp != null ? ', ' + signPct(todo.gain_ehp) + ' EHP' : '') : '') + '.'; it.priority = todo.do_now ? 'High' : 'Low'; }
    else if (keep) { it.flag = keep.upgrade + '.'; it.priority = 'Keep'; }
  });
  renderGear(box, items, up, GS.main, HANDS_UP, Object.keys(items).filter((k) => /^jewel/.test(k)), () => dash.draw('gear_cards'));
}

/* ===================== Build code, analysis status and PoB config, per character ===================== */
const MAIN_DOC = 'data/team/meta/main';
function cfgHash(o) { const x = o || {}; return fnv(JSON.stringify(Object.keys(x).sort().map((k) => [k, x[k]]))); }
function cfgOf(v) { const o = asObj(v); return o || {}; }
// One rule for "changed since the last analysis", used by the home cards and the character view.
// doc = the character's saved document, a = its analysis, analysedAt = when it was analysed (null if never).
function changedSince(doc, a, analysedAt) {
  if (!analysedAt) return { code: false, config: false };
  const code = !!doc.code && (a.code_hash ? fnv(String(doc.code)) !== a.code_hash : !!(doc.code_at && doc.code_at > analysedAt));
  const config = cfgHash(cfgOf(doc.config_json)) !== (a.config_hash || cfgHash({}));
  // Spirit buffs switched on or off since the analysis (Skills tab) also need a new Analyse
  const buffs = JSON.stringify(buffsOff(doc).slice().sort()) !== JSON.stringify((Array.isArray(a.buffs_off) ? a.buffs_off : []).slice().sort());
  const have = !code && marksKey(marksOf(doc)) !== marksKey(marksIn(a.tree_marks));   // passives marked on the tree
  return { code, config: config || buffs || have, cfg: config, buffs, have };
}
// one row about the character on screen: its code, when it changed, when it was analysed, and what differs since
dash.calc('c_meta', {
  inputs: ['maindoc', 'uploads'],
  title: 'Build code and analysis status',
  description: 'When the character\u2019s build code was last updated and analysed, and whether its code or config settings changed since.',
  fn: (maindoc, uploads) => {
    const id = activeChar();
    if (!id) {
      const m = maindoc[0] || {}, a = asObj(m.analysis) || {}, cfg = cfgOf(m.config_json);
      const analysed = a.done_at || null;
      const ch = changedSince(m, a, analysed);
      return [{ id: 'main', path: MAIN_DOC, exists: !!maindoc[0], code: m.code || '', code_at: m.code_at || null, analysed_at: analysed || null,
        status: a.status === 'requested' || a.status === 'running' ? a.status : 'done', requested_at: a.requested_at || null, progress: a.progress || null, last_error: typeof a.last_error === 'string' ? a.last_error : null,
        code_changed: ch.code, config_json: JSON.stringify(cfg), config_n: Object.keys(cfg).length,
        config_changed: ch.cfg, buffs_changed: ch.buffs, have_changed: !!ch.have, ...refreshInfo(a) }];
    }
    const u = (charRows(uploads) || []).find((x) => x.id === id);
    if (!u) return [];
    const a = u.analysis || {}, cfg = cfgOf(u.config_json), ch = changedSince(u, a, a.done_at || null);
    return [{ id: u.id, path: STORE_PATH + '/' + u.id, exists: true, code: u.code || '', code_at: u.code_at || u.added_at || null, analysed_at: a.done_at || null,
      status: a.status === 'requested' || a.status === 'running' ? a.status : a.status === 'done' ? 'done' : 'none', requested_at: a.requested_at || null, progress: a.progress || null, last_error: typeof a.last_error === 'string' ? a.last_error : null,
      code_changed: ch.code, config_json: JSON.stringify(cfg), config_n: Object.keys(cfg).length,
      config_changed: ch.cfg, buffs_changed: ch.buffs, have_changed: !!ch.have, ...refreshInfo(a) }];
  }
});
// what the Analyse panel needs to offer a partial refresh: the code the last analysis measured, its saved plan, when
// each section was last refreshed, and the last runs (mode, sections, how long)
function refreshInfo(a) {
  const plan = a.plan && typeof a.plan === 'object' ? a.plan : null;
  return { prev_code: typeof a.code_analysed === 'string' ? a.code_analysed : '', has_plan: !!(plan && (Array.isArray(plan.steps) || Array.isArray(plan.rows))),
    sections_at: JSON.stringify(asObj(a.sections_at) || {}), runs: JSON.stringify(Array.isArray(a.runs) ? a.runs.slice(0, 5) : []),
    budget_built: divOf(a.budget_used), trade_built: a.trade === 'none' ? 'none' : a.trade || a.budget_used ? 'yes' : '', safety_built: a.safety === 'glass' || a.safety === 'tank' ? a.safety : 'even', basic: !!a.basic, refresh_mode: a.refresh && a.refresh.mode ? String(a.refresh.mode) : '' };
}
function metaRow() { const r = rowsOf('c_meta'); return r && r[0] ? r[0] : null; }
async function writeCharDoc(M, patch) {
  const db = await claude.use('db');
  if (!db) throw new Error('Saving is not available in this view.');
  if (M.exists) await db.doc(M.path).update(patch);
  else await db.doc(M.path).set(patch);
}
let codeMsg = '', cfgMsg = '';
dash.draw('code_status', (el) => {
  const M = metaRow();
  el.replaceChildren();
  if (!M) { el.textContent = '\u2014'; return; }
  el.append(make('span', null, M.analysed_at ? 'Analysed ' + ageText(M.analysed_at) : 'Not analysed yet')); el.title = 'Build code updated ' + (M.code_at ? ageText(M.code_at) : 'never');
  const what = [M.code_changed ? 'new code' : '', M.buffs_changed && !(typeof lvData === 'function' && lvData()) ? 'Spirit buffs switched on or off' : '', M.have_changed ? 'passives you marked on the tree' : ''].filter(Boolean);
  if (M.status === 'running') { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Analysing now')); }
  else if (M.status === 'requested') { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Analysis requested: send the message in the Claude chat')); }
  else if (typeof oodBtn === 'function' && staleText()) el.append(make('span', 'nj-sep', ' \u00b7 '), oodBtn(staleText(), staleOpen, () => { staleOpen = !staleOpen; dash.draw('stale'); dash.draw('code_status'); }));
  else if (what.length) { el.append(make('span', 'nj-sep', ' \u00b7 '), make('b', 'nj-warn', 'Changed since the analysis: ' + what.join(', '))); }
});
let showChatLink = false;
dash.draw('code_msg', (el) => { const M = metaRow(); el.textContent = codeMsg || (M && M.last_error && M.status !== 'running' ? 'Last analysis did not finish: ' + M.last_error : ''); if (showChatLink && lastChat) el.append(' ', chatLink()); });
document.querySelectorAll('#code-open').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = !s.hidden; });
  document.querySelectorAll('#code-in').forEach((t) => { t.value = ''; });
  codeMsg = ''; showChatLink = false; dash.draw('code_msg');
}));
document.querySelectorAll('#code-cancel').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = true; });
}));
// A cut-off or wrong code fails somewhere inside the browser's own decoder, whose words ("Failed to fetch") help nobody
async function readCode(txt) {
  try { const xml = await decodeBuild(txt); return { xml, P: parseProfile(xml) }; }
  catch (e) { throw new Error(/link|build/i.test((e && e.message) || '') ? e.message : 'that is not a whole Path of Building code. Copy it again (Import/Export Build, Generate, Copy) and paste all of it.'); }
}
document.querySelectorAll('#code-save').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow(), t = document.querySelector('#code-in');
  const txt = t ? t.value.trim() : '';
  if (!M || !txt) { codeMsg = 'Paste a Path of Building code first.'; dash.draw('code_msg'); return; }
  btn.disabled = true;
  try {
    const P0 = await readCode(txt), xml = P0.xml, P = P0.P;
    const code = /^</.test(txt) ? await encodeBuild(xml) : txt.replace(/\s+/g, '');
    const now = new Date().toISOString();
    const cur = typeof charDoc === 'function' ? charDoc() : null; // two skills with as many supports: keep the one already known to be the main one
    if (cur && (P.mainTies || []).indexOf(cur.main_skill) >= 0) P.mainSkill = cur.main_skill;
    const patch = M.id === 'main' ? { code, code_at: now }
      : { code, code_at: now, cls: P.cls, asc: P.asc, level: P.level, main_skill: P.mainSkill, items: Object.keys(P.items).length, groups: P.groups.length };
    await writeCharDoc(M, patch);
    codeMsg = 'Saved: level ' + (P.level || '?') + ' ' + (P.asc || P.cls) + '. Send the message in the Claude chat that opens to start the analysis.';
    document.querySelectorAll('#code-in').forEach((x) => { x.value = ''; });
  } catch (e) {
    codeMsg = 'Not saved: ' + (e && e.message ? e.message : 'that code could not be read');
  }
  btn.disabled = false;
  dash.draw('code_msg');
}));
document.querySelectorAll('#char-analyse').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow();
  if (!M) return;
  if (M.code && typeof canRefresh === 'function' && canRefresh(M) && !(M.status === 'running' || M.status === 'requested')) { openAnalysePanel(); return; }
  if (M.code) openChat(M.id, M.name || (M.id === 'main' ? 'Eviscerate Duelist' : ''), 'full');
  await analyseNow(M, btn, { mode: 'full', sections: null, slots: null, preview: '' });
}));
async function analyseNow(M, btn, refresh) {
  if (!M.code) { codeMsg = 'Paste a Path of Building code with Update code first, then press Analyse.'; document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; }); dash.draw('code_msg'); return; }
  if (M.status === 'running' && M.progress && M.progress.updated_at && Date.now() - Date.parse(M.progress.updated_at) < 45 * 60000) { codeMsg = 'Claude is already analysing this character.'; dash.draw('code_msg'); return; }
  if (btn) btn.disabled = true;
  if (!lastChat) lastChat = chatUrl(M.id, M.name, refresh ? refresh.mode : (typeof defaultRefresh === 'function' ? defaultRefresh(M).mode : 'full'));
  try {
    const R = refresh || (typeof defaultRefresh === 'function' ? defaultRefresh(M) : { mode: 'full', sections: null, slots: null, preview: '' });
    await writeCharDoc(M, { analysis: { status: 'requested', requested_at: new Date().toISOString(), last_error: null, refresh: R } });
    codeMsg = 'Send the message in the Claude chat that opened (it is also copied). ' + (R.mode === 'full' ? 'A full analysis takes about 10 to 20 minutes' : 'A refresh takes a few minutes') + ', and this page fills in by itself.';
    showChatLink = true;
  } catch (e) {
    codeMsg = 'Could not save the request: ' + (e && e.message ? e.message : 'unknown error');
  }
  if (btn) btn.disabled = false;
  document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; });
  dash.draw('code_msg');
}

// ----- the PoB Configuration tab, per character
const CFG = { all: false, q: '', changed: null }; // changed: null = only the changed settings when there are any
const DECODING = new Set();
function cfgFile(M) {
  // the settings saved in the build itself, read from its code in this browser
  if (!M || !M.code) return { ok: true, cfg: {}, gems: [], none: true };
  const c = profileCache[M.id];
  if (!c || c.code !== M.code) {
    const id = M.id, code = M.code, k = id + ':' + code.length + ':' + fnv(code);
    if (!DECODING.has(k)) {
      DECODING.add(k);
      decodeBuild(code).then((xml) => { profileCache[id] = { code, P: parseProfile(xml) }; })
        .catch((e) => { profileCache[id] = { code, err: e && e.message ? e.message : 'unknown error' }; })
        .then(() => { DECODING.delete(k); dash.draw('cfg_panel'); dash.draw('gear_cards'); dash.draw('quest_sum'); });
    }
    return { ok: false };
  }
  if (c.err) return { ok: true, cfg: {}, gems: [], err: c.err };
  return { ok: true, cfg: Object.assign({}, c.P.config || {}, c.P.quests || {}), gems: c.P.gemNames || [] };
}
// PoB's Quest Rewards section (Modules/ConfigOptions.lua and Data/QuestRewards.lua in PathOfBuilding-PoE2): a tick for each fixed
// reward, on by default, and a list for each choice, Nothing by default. Option text is PoB's own, so a saved value loads in PoB.
const QUEST_SECTION = 'Quest Rewards';
const QUEST_RAW = [
  ['Act 1', 'Clearfell', 'Beira', '+10% to Cold Resistance'],
  ['Act 1', 'Freythorn', 'King In The Mists', '+30 to Spirit'],
  ['Act 1', 'Ogham Manor', 'Candlemass', '+20 to maximum Life'],
  ['Act 2', 'Valley of the Titans', 'Medallion', ['30% increased Charm Charges Gained\n\t+1 Charm Slot', '30% increased Charm Effect Duration\n\t+1 Charm Slot']],
  ['Act 2', 'Spires of Deshar', 'Sisters of Garukhan Shrine', '+10% to Lightning Resistance'],
  ['Act 3', 'Azak Bog', 'Ignagduk', '+30 to Spirit'],
  ['Act 3', 'Venom Crypts', 'Venom Draught', ['25% increased Stun Threshold', '30% increased Elemental Ailment Threshold', '25% increased Mana Regeneration Rate']],
  ['Act 3', 'Jiquani\'s Machinarium', 'Blackjaw', '+10% to Fire Resistance'],
  ['Act 4', 'Eye of Hinekora', 'Silent Hall', '5% increased Maximum Mana'],
  ['Act 4', 'Eye of Hinekora', 'Tribal Medicine', ['30% increased Global Armour, Evasion and Energy Shield', '+15% of Armour also applies to Elemental Damage\n\tGain Deflection Rating equal to 12% of Evasion Rating\n\t12% faster start of Energy Shield Recharge']],
  ['Act 4', 'Halls Of The Dead', 'Tawhoa\'s Test', ['+5 to Dexterity', '+5% to Lightning Resistance']],
  ['Act 4', 'Halls Of The Dead', 'Tasalio\'s Test', ['+5 to Intelligence', '+5% to Cold Resistance']],
  ['Act 4', 'Halls Of The Dead', 'Ngamahu\'s Test', ['+5 to Strength', '+5% to Fire Resistance']],
  ['Act 4', 'Abandoned Prison', 'Goddess of Justice', ['30% increased Life Recovery from Flasks', '30% increased Mana Recovery from Flasks']],
  ['Interlude 2', 'Khari Crossing', 'Molten Shrine', '5% increased maximum Life'],
  ['Interlude 2', 'Qimah', 'Seven Pillars', ['+5% to all Elemental Resistances', '3% increased Movement Speed', '15% increased Global Armour, Evasion and Energy Shield', '20% increased Presence Area Of Effect', '12% increased Cooldown Recovery Rate', '+5 to all Attributes', '5% increased Experience Gain\n\t-5% to all Elemental Resistances\n\t3% reduced Movement Speed\n\t15% reduced Global Armour, Evasion and Energy Shield\n\t20% reduced Presence Area Of Effect\n\t12% reduced Cooldown Recovery Rate\n\t5% reduced Attributes']],
  ['Interlude 3', 'Kriar Village', 'Lythara', '+40 to Spirit']
];
const oneLine = (t) => String(t).replace(/\s*\n\s*/g, ', ');
const QUEST_OPTS = QUEST_RAW.map(([act, area, info, r]) => {
  const o = { var: 'quest' + act + area + info, label: act + ': ' + area + ' \u2013 ' + info, section: QUEST_SECTION, shown_if: '', placeholder: null };
  if (Array.isArray(r)) return Object.assign(o, { type: 'list', default_index: 1, choices: JSON.stringify([{ label: 'Nothing', val: 'None' }].concat(r.map((x) => ({ label: oneLine(x), val: x })))) });
  return Object.assign(o, { type: 'check', default: true, label: o.label + ' (' + r + ')' });
});
// The picks the Duelist's analysis measured (+6.1% EHP, cold capped, +5 Strength); the medallion keeps what the build already has.
const QUEST_PICKS = {
  'questAct 3Venom CryptsVenom Draught': '25% increased Stun Threshold',
  'questAct 4Eye of HinekoraTribal Medicine': '30% increased Global Armour, Evasion and Energy Shield',
  'questAct 4Halls Of The DeadTawhoa\'s Test': '+5% to Lightning Resistance',
  'questAct 4Halls Of The DeadTasalio\'s Test': '+5% to Cold Resistance',
  'questAct 4Halls Of The DeadNgamahu\'s Test': '+5 to Strength',
  'questAct 4Abandoned PrisonGoddess of Justice': '30% increased Life Recovery from Flasks',
  'questAct 2Valley of the TitansMedallion': '30% increased Charm Charges Gained\n\t+1 Charm Slot'
};
const questInfo = (o) => o.label.split(' \u2013 ')[1].replace(/ \(.*$/, '');
const squash = (t) => String(t).replace(/\s+/g, ' ').trim();
function listVal(o, x) {
  // a saved choice can differ from PoB's text only in spacing; show it as the matching choice
  const ch = JSON.parse(o.choices || '[]');
  if (ch.some((c) => c.val === x)) return x;
  const m = ch.find((c) => typeof c.val === 'string' && typeof x === 'string' && squash(c.val) === squash(x));
  return m ? m.val : x;
}
// what each quest reward is set to now (saved change, else the build file, else PoB's default), and whether it counts as taken
function questState(M) {
  const F = cfgFile(M), file = F.ok ? F.cfg : {}, saved = cfgNow(M);
  const rows = QUEST_OPTS.map((o) => {
    const x = o.var in saved ? saved[o.var] : o.var in file ? file[o.var] : cfgDefault(o);
    return { o, x, taken: o.type === 'check' ? x !== false : (x != null && x !== '' && x !== 'None') };
  });
  // What the switch covers: every campaign choice (Acts 1 to 4, which poe2brain checks), and a fixed reward only where this
  // character's analysis flags it ("Quest reward: Molten Shrine"). A fixed reward the file has off can already be counted
  // another way (the Duelist's file has every one off but PoB still gives it 100 Spirit and capped resistances), so the switch
  // never ticks one the analysis did not flag.
  const flagged = new Set((rowsOf('c_checks') || []).map((c) => (/^Quest reward:\s*(.+)$/i.exec(String(c.check)) || [])[1]).filter(Boolean).map((t) => t.trim().toLowerCase()));
  rows.forEach((r) => { r.target = r.o.type === 'list' ? !/^questInterlude/.test(r.o.var) : flagged.has(questInfo(r.o).toLowerCase()); });
  const tg = rows.filter((r) => r.target);
  return { ready: F.ok, rows, saved, target: tg, on: tg.every((r) => r.taken), changed: rows.filter((r) => r.o.var in saved).length };
}
async function questsAll(on) {
  const M = metaRow(); if (!M) return;
  const Q = questState(M), next = Object.assign({}, Q.saved);
  // off goes back to the quest rewards the last analysis used (the build file plus any it set), so nothing else moves
  const used = whatifOf(rowsOf('uploads') || [], rowsOf('maindoc') || []).base || {};
  QUEST_OPTS.forEach((o) => { if (o.var in used) next[o.var] = used[o.var]; else delete next[o.var]; });
  if (on) Q.target.forEach((r) => {
    if (r.o.var in next) return; // a choice the analysis used stays
    if (r.o.type === 'check') { if (!r.taken) next[r.o.var] = true; }
    else if (!r.taken) next[r.o.var] = QUEST_PICKS[r.o.var] || JSON.parse(r.o.choices)[1].val;
  });
  await writeCfg(M, next); dash.draw('quest_sum');
}
dash.draw('quest_sum', (el) => {
  const M = metaRow();
  const sw = document.querySelectorAll('#cfg-quests');
  if (!M) { el.textContent = '\u2014'; return; }
  const Q = questState(M);
  if (!Q.ready) { el.textContent = 'Reading the build\u2019s quest rewards\u2026'; return; }
  sw.forEach((i) => { i.checked = Q.on; i.disabled = !Q.target.length; });
  const ch = Q.rows.filter((r) => r.o.type === 'list' && r.target), chLeft = ch.filter((r) => !r.taken).map((r) => questInfo(r.o));
  const fxOff = Q.rows.filter((r) => r.o.type === 'check' && !r.taken), fxFix = fxOff.filter((r) => r.target).map((r) => questInfo(r.o));
  const fxRest = fxOff.filter((r) => !r.target).length;
  el.textContent = 'Campaign choices: ' + (ch.length - chLeft.length) + ' of ' + ch.length + ' picked' + (chLeft.length ? ' (not: ' + chLeft.join(', ') + ')' : '') + '.'
    + (fxFix.length ? ' Fixed rewards the analysis says are missing: ' + fxFix.join(', ') + '.' : '')
    + (fxRest ? ' ' + fxRest + ' fixed reward' + (fxRest === 1 ? ' is' : 's are') + ' off in the build file but not flagged, so PoB is likely counting ' + (fxRest === 1 ? 'it' : 'them') + ' another way; the switch leaves ' + (fxRest === 1 ? 'it' : 'them') + ' alone.' : '')
    + (Q.changed ? ' ' + Q.changed + ' changed from the build file.' : '');
});
document.querySelectorAll('#cfg-quests').forEach((i) => i.addEventListener('change', () => { i.disabled = true; questsAll(i.checked); }));

function cfgDefault(o) {
  if (o.type === 'check') return o.default === true;
  if (o.type === 'list') { const ch = JSON.parse(o.choices || '[]'); const i = (o.default_index || 1) - 1; return ch[i] ? ch[i].val : (ch[0] ? ch[0].val : ''); }
  return o.default != null ? o.default : null;
}
function cfgShown(o, val, gems) {
  if (!o.shown_if) return true;
  return o.shown_if.split('; ').every((c) => {
    const [k, v] = [c.slice(0, c.indexOf(':')), c.slice(c.indexOf(':') + 1)];
    const any = v.split('|');
    if (k === 'ifOption') return any.some((x) => !!val(x));
    if (k === 'ifSkill') return any.some((x) => gems.indexOf(x.toLowerCase()) >= 0);
    return false;
  });
}
async function cfgSave(v, value, o) {
  const M = metaRow(); if (!M) return;
  const F = cfgFile(M), file = F.ok ? F.cfg : {}, saved = cfgNow(M);
  const next = Object.assign({}, saved);
  const fileV = v in file ? file[v] : cfgDefault(o);
  if (value === fileV || (value === '' && fileV == null) || (value === false && fileV == null && o.type === 'check')) delete next[v]; else next[v] = value;
  await writeCfg(M, next);
}
dash.draw('cfg_status', (el) => {
  const M = metaRow();
  if (cfgMsg) { el.textContent = cfgMsg; return; }
  if (!M) { el.textContent = '\u2014'; return; }
  const n = M.config_n;
  el.textContent = (n ? n + ' setting' + (n === 1 ? '' : 's') + ' changed from the build file. ' : 'Using the settings saved in the build file. ')
    + (M.config_changed ? (cfgCovered() ? 'Your figures and upgrade gains already include this. No new analysis needed.' : '') : 'The numbers on the other tabs use these settings.');
});
dash.draw('cfg_panel', {
  mount: (el) => ({ key: '', inputs: new Map() }),
  update: (el, S) => {
    const M = metaRow(), od = dash.data('configopts');
    if (!M || od.status !== 'ok') { el.replaceChildren(make('span', od.status === 'error' ? 'pg-err' : 'pg-note', od.status === 'error' ? 'The config options did not load.' : 'Loading\u2026')); S.key = ''; return; }
    const F = cfgFile(M);
    if (!F.ok) { el.replaceChildren(make('span', 'pg-note', 'Reading the build\u2019s settings\u2026')); S.key = ''; return; }
    const saved = cfgNow(M), file = F.cfg;
    const opts = od.data.filter((o) => o.section !== QUEST_SECTION).concat(QUEST_OPTS);
    const byVar = new Map(opts.map((o) => [o.var, o]));
    const val = (v) => (v in saved ? saved[v] : v in file ? file[v] : byVar.has(v) ? cfgDefault(byVar.get(v)) : null);
    const q = CFG.q.toLowerCase();
    const onlyCh = CFG.changed == null ? Object.keys(saved).length > 0 && !CFG.all : CFG.changed;
    document.querySelectorAll('#cfg-changed').forEach((i) => { i.checked = onlyCh; });
    const show = (o) => (q ? (o.label + ' ' + o.var).toLowerCase().indexOf(q) >= 0 : onlyCh ? o.var in saved : (CFG.all || o.var in saved || o.var in file || cfgShown(o, val, F.gems)));
    const list = opts.filter(show);
    const TE0 = toggleEffects();
    const key = [M.id, M.code.length, CFG.all, onlyCh, q, list.map((o) => o.var).join(','), TE0.W ? TE0.map.size + ':' + TE0.W.base.dps : ''].join('|');
    if (key === S.key) {
      // only refresh values, and never under the reader's cursor
      S.inputs.forEach((inp, v) => {
        if (document.activeElement === inp) return;
        const x = val(v), o = byVar.get(v);
        if (o.type === 'check') inp.checked = !!x; else if (o.type === 'list') inp.value = JSON.stringify(listVal(o, x)); else inp.value = x == null ? '' : String(x);
        const row = inp.closest('.cfg-row'); if (row) row.classList.toggle('cfg-set', v in saved);
      });
      return;
    }
    S.key = key; S.inputs = new Map();
    el.replaceChildren();
    if (F.none) el.append(make('p', 'pg-note', 'No build code is saved for this character yet, so these are PoB\u2019s defaults. Use Update code at the top to load the settings from your file.'));
    if (F.err) el.append(make('p', 'pg-err', 'The build code could not be read: ' + F.err));
    const hidden = opts.length - list.length;
    const secs = ['General', 'Skill Options', 'When In Combat', 'For Effective DPS', 'Enemy Stats', QUEST_SECTION];
    secs.forEach((sn, si) => {
      const items = list.filter((o) => o.section === sn);
      if (!items.length) return;
      const det = make('details', 'cfg-sec'); det.open = !!q || si === 0 || sn === 'For Effective DPS' || sn === 'Enemy Stats';
      det.append(make('summary', null, sn + ' (' + items.length + ')'));
      items.forEach((o) => {
        const row = make('label', 'cfg-row' + (o.var in saved ? ' cfg-set' : ''));
        let inp;
        if (o.type === 'check') { inp = make('input'); inp.type = 'checkbox'; inp.checked = !!val(o.var); inp.addEventListener('change', () => cfgSave(o.var, inp.checked, o)); row.append(inp, make('span', 'cfg-l', o.label)); }
        else if (o.type === 'list') {
          inp = make('select', 'dash-select cfg-sel');
          JSON.parse(o.choices || '[]').forEach((c) => { const op = new Option(c.label, JSON.stringify(c.val)); inp.append(op); });
          inp.value = JSON.stringify(listVal(o, val(o.var)));
          inp.addEventListener('change', () => cfgSave(o.var, JSON.parse(inp.value), o));
          row.append(make('span', 'cfg-l', o.label), inp);
        } else {
          inp = make('input', 'nj-input cfg-num'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.step = o.type === 'float' ? '0.1' : '1';
          const x = val(o.var); inp.value = x == null ? '' : String(x);
          if (o.placeholder != null) inp.placeholder = String(o.placeholder);
          inp.addEventListener('change', () => { const s = inp.value.trim(); cfgSave(o.var, s === '' ? '' : Number(s), o); });
          row.append(make('span', 'cfg-l', o.label), inp);
        }
        row.title = o.var + (o.shown_if ? ' \u00b7 PoB shows this when: ' + o.shown_if : '');
        const TE = toggleEffects();
        if (TE.W) {
          const ts = (TE.W.toggles || []).filter((t) => t.var === o.var);
          if (ts.length) {
            const lab = row.querySelector('.cfg-l');
            const txt = ts.slice(0, 3).map((t) => (ts.length > 1 || o.type !== 'check' ? String(t.value) + ': ' : '') + signPct((t.dps / TE.W.base.dps - 1) * 100) + ' DPS' + (Math.abs(t.ehp / TE.W.base.ehp - 1) >= 0.0005 ? ', ' + signPct((t.ehp / TE.W.base.ehp - 1) * 100) + ' EHP' : '')).join(' \u00b7 ');
            if (lab) lab.append(make('small', 'cfg-eff', txt));
          }
        }
        S.inputs.set(o.var, inp);
        det.append(row);
      });
      el.append(det);
    });
    if (!q && !CFG.all && hidden > 0) el.append(make('p', 'tm-pnote', hidden + ' more options only apply with certain skills, passives or items, which PoB checks against the whole build. Tick \u201cShow every option\u201d to see them all.'));
    if (!list.length) el.append(make('p', 'pg-note', 'No option matches that.'));
  }
});
document.querySelectorAll('#cfg-find').forEach((inp) => inp.addEventListener('input', () => { CFG.q = inp.value.trim(); dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-all').forEach((inp) => inp.addEventListener('change', () => { CFG.all = inp.checked; if (inp.checked) CFG.changed = false; dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-changed').forEach((inp) => inp.addEventListener('change', () => { CFG.changed = inp.checked; dash.draw('cfg_panel'); }));
document.querySelectorAll('#cfg-reset').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow(); if (!M) return;
  btn.disabled = true;
  await writeCfg(M, {}, 'Not reset: ');
  btn.disabled = false; dash.draw('cfg_panel');
}));

