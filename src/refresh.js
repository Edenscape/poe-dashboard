/* ===================== Analyse panel: smart refresh, chosen sections or a full analysis =====================
   After the first full analysis, Analyse opens this panel. Smart refresh compares the build code with the one the
   last analysis measured (in this browser) and says which sections the change touches; Claude checks it again with
   changes.py before it starts. The choice is saved on the character as analysis.refresh {mode, sections, slots}. */
const AN_SECS = [
  { id: 'gear', label: 'Gear and upgrades' }, { id: 'skills', label: 'Skills and supports' }, { id: 'passives', label: 'Passives' },
  { id: 'bosses', label: 'Bosses and what-ifs' }, { id: 'risks', label: 'Risks' },
];
const AN_WORD = { overview: 'Overview', gear: 'Gear', skills: 'Skills', passives: 'Passives', bosses: 'Bosses', risks: 'Risks' };
const SMART = { key: '', busy: false, res: null };
function canRefresh(M) { return !!(M && M.analysed_at && M.has_plan && M.prev_code); }
function defaultRefresh(M) {
  if (!canRefresh(M)) return { mode: 'full', sections: null, slots: null, preview: '' };
  const r = SMART.key === smartKey(M) && SMART.res ? SMART.res : null;
  return { mode: 'smart', sections: r ? r.sections : null, slots: r ? r.slots : null, preview: r ? r.text : '' };
}
function smartKey(M) { return M ? M.id + ':' + fnv(String(M.code || '')) + ':' + fnv(String(M.prev_code || '')) + ':' + (M.config_changed ? 1 : 0) + (M.buffs_changed ? 1 : 0) + (M.have_changed ? 1 : 0) + ':' + (noTrade() ? 'none' : savedBudget()) : ''; }
function secAges(M) { return (M && asObj(M.sections_at)) || {}; }

/* Build-to-build comparison, the same rules as the analysis kit's changes.py */
function buildFacts(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('unreadable build');
  const b = doc.querySelector('Build') || { getAttribute: () => '' };
  const norm = (t) => String(t || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(Unique ID|UniqueID|Item Level|Quality|LevelReq):/.test(l)).sort().join('\n');
  const text = {}, slots = {};
  doc.querySelectorAll('Items > Item').forEach((it) => { text[it.getAttribute('id')] = norm(it.textContent); });
  doc.querySelectorAll('Items > ItemSet').forEach((set) => set.querySelectorAll(':scope > Slot').forEach((s) => {
    const n = s.getAttribute('name') || '', id = s.getAttribute('itemId');
    if (!n || /^(Arm|Leg) \d/.test(n)) return;
    (slots[n] = slots[n] || []).push(id && id !== '0' ? text[id] || '' : '');
  }));
  Object.keys(slots).forEach((k) => { slots[k] = slots[k].slice().sort().join('\u0001'); });
  const spec = doc.querySelector('Tree > Spec');
  const tree = [spec ? ['nodes', 'masteryEffects', 'ascendClassId', 'classId'].map((k) => spec.getAttribute(k) || '').join('|') : '']
    .concat(Array.from(doc.querySelectorAll('Tree WeaponSet1, Tree WeaponSet2, Tree WeaponSet3')).map((w) => w.tagName + ':' + (w.getAttribute('nodes') || '')).sort())
    .concat(Array.from(doc.querySelectorAll('Tree Override')).map((o) => Array.from(o.attributes).map((a) => a.name + '=' + a.value).sort().join(',')).sort()).join('\n');
  const attrs = (e) => Array.from(e.attributes).map((a) => a.name + '=' + a.value).sort().join(',');
  const gems = Array.from(doc.querySelectorAll('Skills Skill')).map((s) => attrs(s) + '[' + Array.from(s.querySelectorAll(':scope > Gem')).map(attrs).join(';') + ']').sort().join('\n');
  return { slots, tree, gems, level: b.getAttribute('level') || '', cls: (b.getAttribute('className') || '') + '/' + (b.getAttribute('ascendClassName') || ''), main: b.getAttribute('mainSocketGroup') || '' };
}
function compareBuilds(o, n, M) {
  const out = { sections: [], slots: [], why: [], full: false, unchanged: false };
  const add = (s, w) => { if (out.sections.indexOf(s) < 0) out.sections.push(s); out.why.push(w); };
  if (o.cls !== n.cls) { out.full = true; out.why.push('class or ascendancy changed'); }
  else if (o.main !== n.main) { out.full = true; out.why.push('main skill changed'); }
  if (!out.full && M.safety_built && safetyKey() !== M.safety_built) { out.full = true; out.why.push('Damage or defence set to ' + safeWord(safetyKey())); }   // what defence is worth decides every pick
  if (!out.full && M.trade_built && (noTrade() ? 'none' : 'yes') !== M.trade_built) { out.full = true; out.why.push(noTrade() ? 'you play without trade now' : 'you trade now'); }
  if (out.full) { out.sections = AN_SECS.map((s) => s.id); return out; }
  const ch = Array.from(new Set(Object.keys(o.slots).concat(Object.keys(n.slots)))).filter((k) => o.slots[k] !== n.slots[k]).sort();
  if (ch.length) { add('gear', 'new item' + (ch.length === 1 ? '' : 's') + ' in ' + ch.join(', ')); out.slots = ch.length > Math.max(4, Object.keys(n.slots).length * 0.4) ? [] : ch; }
  const bud = noTrade() ? 0 : savedBudget();
  if (bud && M.budget_built && bud !== M.budget_built) { add('gear', 'budget ' + M.budget_built + ' to ' + bud + ' divine'); out.slots = []; }
  if (o.tree !== n.tree) add('passives', 'passive tree changed');
  if (o.level !== n.level) add('passives', 'level ' + o.level + ' to ' + n.level);
  if (o.gems !== n.gems) add('skills', 'gems or supports changed');
  if (M.buffs_changed) add('skills', 'Spirit buffs switched on or off');
  if (M.have_changed) add('passives', 'passives you marked on the tree');
  if (M.config_changed) add('bosses', 'config settings changed');
  const ra = secAges(M).risks;
  if (out.sections.length && ra && Date.now() - Date.parse(ra) > 7 * 86400000) add('risks', 'risks last checked ' + ageText(ra));
  if (!out.sections.length) out.unchanged = true;
  return out;
}
function smartText(r) {
  if (r.full) return 'This change (' + r.why.join('; ') + ') touches everything, so Smart refresh runs a full analysis.';
  if (r.unchanged) return 'Nothing in the build changed since the last analysis. Smart refresh updates the overview and measures the plan again (a couple of minutes).';
  const secs = ['overview'].concat(r.sections).map((s) => AN_WORD[s] + (s === 'gear' && r.slots.length ? ' (' + r.slots.join(', ') + ')' : ''));
  return 'Refreshes ' + secs.join(', ') + ': ' + r.why.join('; ') + '.';
}
function runSmart(M) {
  const k = smartKey(M);
  if (!M || !canRefresh(M) || SMART.busy || SMART.key === k) return;
  SMART.busy = true; SMART.key = k; SMART.res = null;
  Promise.all([decodeBuild(M.prev_code), decodeBuild(M.code)])
    .then(([a, b]) => { const r = compareBuilds(buildFacts(a), buildFacts(b), M); r.text = smartText(r); SMART.res = r; })
    .catch(() => { SMART.res = { sections: null, slots: null, full: false, unchanged: false, text: 'The codes could not be compared here; Claude works out what changed when it starts.' }; })
    .then(() => { SMART.busy = false; dash.draw('an_est'); });
}

// "refreshed 2 hours ago" beside each section box
dash.draw('an_age', (el) => {
  const M = metaRow(), at = secAges(M)[el.dataset.sec];
  el.textContent = at ? 'refreshed ' + ageText(at) : M && M.analysed_at ? 'analysed ' + ageText(M.analysed_at) : '';
});
function anRuns(M) { try { const r = JSON.parse((M && M.runs) || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
function minText(s) { return s == null ? '' : s < 90 ? Math.round(s) + ' seconds' : Math.round(s / 60) + ' minutes'; }
dash.draw('an_est', (el) => {
  const M = metaRow(), mode = anMode();
  runSmart(M);   // works out which sections a smart refresh needs; only the time estimate shows it
  const runs = anRuns(M).filter((r) => r && r.seconds);
  const same = runs.find((r) => r.mode === mode);
  const guess = { smart: SMART.res && (SMART.res.full) ? 'about 10 to 20 minutes' : 'usually a few minutes', custom: 'a few minutes, more with Passives or every gear slot', full: 'about 10 to 20 minutes' }[mode];
  el.textContent = same ? 'Your last ' + (mode === 'smart' ? 'smart refresh' : mode === 'full' ? 'full analysis' : 'chosen refresh') + ' took ' + minText(same.seconds) + '.' + (mode === 'smart' && SMART.res && !SMART.res.unchanged ? ' More changes take longer.' : '') : 'Expect ' + guess + '.';
});
dash.draw('an_runs', (el) => {
  const runs = anRuns(metaRow());
  el.replaceChildren();
  if (!runs.length) { el.append(make('li', null, 'No timed runs yet: the next analysis records one.')); return; }
  runs.forEach((r) => {
    const m = r.modules || {};
    const bits = [(r.mode === 'smart' ? 'Smart refresh' : r.mode === 'custom' ? 'Chosen sections' : 'Full analysis') + ', ' + (r.at ? ageText(r.at) : ''),
      (r.sections || []).map((s) => AN_WORD[s] || s).join(', ') + (Array.isArray(r.slots) && r.slots.length ? ' (' + r.slots.join(', ') + ')' : ''),
      r.seconds ? minText(r.seconds) + ' in all' : '', m.seconds != null ? 'Path of Building ' + minText(m.seconds) + (m.reused ? ', ' + m.reused + ' results reused' : '') : ''];
    el.append(make('li', null, bits.filter(Boolean).join(' \u00b7 ')));
  });
});

// The code is a picture of the build on the day it was copied. Say how old it is before an analysis runs on it (26 Dec 2026: advice came
// back for a passive he had already taken, because the code was from before he took it)
const CODE_OLD = 45 * 60000;
function codeAge(M) { const t = M && M.code_at ? Date.parse(M.code_at) : NaN; return isFinite(t) ? Date.now() - t : null; }
function clockText(iso) { const d = new Date(iso), day = d.toDateString() === new Date().toDateString(); return (day ? '' : d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) + ', ') + d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' }); }
dash.draw('an_code', (el) => {
  const M = metaRow(), age = codeAge(M); el.replaceChildren(); el.classList.remove('an-old');
  if (!M || !M.code) return;
  if (age != null && age < CODE_OLD) { el.append(make('p', 'pg-note', 'Build code saved ' + ageText(M.code_at) + '.')); return; }
  el.classList.add('an-old');
  const t = make('p'); t.append(make('b', null, age == null ? 'Your build code has no date.' : 'Your build code is from ' + ageText(M.code_at) + ' (' + clockText(M.code_at) + ').'), ' Changed any gear, gems or passives since? Paste a new code first, or the advice will be for your old build.');
  const b = make('button', 'pg-btn', 'Paste a new code'); b.type = 'button';
  b.addEventListener('click', () => {
    document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; }); document.querySelectorAll('#sec-code').forEach((s) => { s.hidden = false; });
    const i = document.getElementById('code-in'); if (i) { i.focus(); if (i.scrollIntoView) i.scrollIntoView({ block: 'center' }); }
  });
  el.append(t, b);
});
function anMode() { const r = document.querySelector('#sec-analyse input[name="an-mode"]:checked'); return r ? r.value : 'smart'; }
function anSyncMode() {
  const M = metaRow(), ok = canRefresh(M);
  document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach((r) => { if (r.value !== 'full') r.disabled = !ok; if (!ok && r.value === 'full') r.checked = true; });
  const mode = anMode();
  document.querySelectorAll('#an-secs').forEach((f) => { f.hidden = mode !== 'custom'; });
  document.querySelectorAll('#an-msg').forEach((m) => { m.hidden = true; });
}
function openAnalysePanel() {
  document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = false; });
  anSyncMode();
  dash.draw('main_ask'); dash.draw('an_code'); dash.draw('an_est'); dash.draw('an_age'); dash.draw('an_runs');
  const p = document.querySelector('#sec-analyse'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' });
}
document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach((r) => r.addEventListener('change', () => { anSyncMode(); dash.draw('an_est'); }));
document.querySelectorAll('#an-cancel').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; }); }));
document.querySelectorAll('#an-start').forEach((btn) => btn.addEventListener('click', async () => {
  const M = metaRow();
  if (!M) return;
  if (!budgetReady()) { budFirst('Enter how many divines you have first, then press Start.'); return; } // the analysis plans around it
  const mode = anMode();
  let R;
  if (mode === 'custom') {
    const secs = Array.from(document.querySelectorAll('#an-secs input[type="checkbox"]:checked')).map((c) => c.value).filter((v) => v !== 'overview');
    if (!secs.length) { document.querySelectorAll('#an-msg').forEach((m) => { m.hidden = false; }); return; }
    R = { mode: 'custom', sections: secs, slots: null, preview: 'Refreshes ' + ['Overview'].concat(secs.map((s) => AN_WORD[s])).join(', ') + '.' };
  } else if (mode === 'smart' && canRefresh(M)) R = defaultRefresh(M);
  else R = { mode: 'full', sections: null, slots: null, preview: '' };
  openChat(M.id, M.name || (M.id === 'main' ? 'Eviscerate Duelist' : ''), R.mode);  // before any await, or the new tab may be blocked
  document.querySelectorAll('#sec-analyse').forEach((s) => { s.hidden = true; });
  await mainAskSave();
  await analyseNow(M, btn, R);
}));

// Added 21 Dec 2026: Analyse opens the panel in smart mode; saving a new code starts its analysis; the version note; the welcome for friends
// no divines saved yet: the Analyse panel asks first (before any Claude chat opens), then Start runs it
function budFirst(msg) {
    budAskOpen = true; budAskMsg = msg; openAnalysePanel(); dash.draw('bud_ask');
    setTimeout(() => { const i = document.querySelector('#sec-analyse .ba-in'); if (i) i.focus(); }, 0);
}
document.querySelectorAll("#char-analyse").forEach(btn => btn.addEventListener("click", ev => {
    const M = metaRow();
    if (M && M.code && M.status !== "running" && !budgetReady()) { ev.stopImmediatePropagation(); ev.preventDefault(); budFirst('Enter how many divines you have, then press Start.'); return; }
    if (!M || !M.code || M.status === "running" || !canRefresh(M) && !(codeAge(M) > CODE_OLD)) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    document.querySelectorAll('#sec-analyse input[name="an-mode"]').forEach(r => {
        r.checked = r.value === "smart";
    });
    openAnalysePanel();
}, true));

// read as it is pasted, so a code that cannot be read never opens a chat, starts an analysis or gets called saved
let codeSeen = { t: "", bad: false };
document.querySelectorAll("#code-in").forEach(t => t.addEventListener("input", () => {
    const seen = codeSeen = { t: t.value.trim(), bad: false };
    if (seen.t) readCode(seen.t).catch(() => { seen.bad = true; });
}));
document.querySelectorAll("#code-save").forEach(btn => btn.addEventListener("click", () => {
    const M = metaRow(), t = document.querySelector("#code-in");
    if (!M || !t || !t.value.trim() || M.status === "running") return;
    if (codeSeen.bad && codeSeen.t === t.value.trim()) return; // character.js says what is wrong with it
    if (!budgetReady()) { budFirst('Your code is saved. Enter how many divines you have, then press Start.'); return; }
    const mode = canRefresh(M) ? "smart" : "full";
    openChat(M.id, M.name || (M.id === "main" ? "Eviscerate Duelist" : ""), mode);
    const R = mode === "smart" ? {
        mode: "smart",
        sections: null,
        slots: null,
        preview: "Claude works out what changed when it starts."
    } : {
        mode: "full",
        sections: null,
        slots: null,
        preview: ""
    };
    const t0 = Date.now();
    const wait = () => {
        if (btn.disabled && Date.now() - t0 < 6e4) {
            setTimeout(wait, 300);
            return;
        }
        if (typeof codeMsg === "string" && codeMsg.indexOf("Saved:") === 0) analyseNow(metaRow() || M, null, R);
    };
    setTimeout(wait, 300);
}, true));

// someone else the dashboard is shared with: their own characters belong in the Windows app
const APP_URL = "https://github.com/Edenscape/poe-dashboard/releases/latest";

function appLink(text) {
    const a = make("a", "pg-btn nj-btn", text);
    a.href = APP_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
}

let welcomeTries = 0;

dash.draw("welcome", el => {
    el.replaceChildren();
    el.classList.add("nj-off"); // a class, not the hidden attribute: the page never draws inside a hidden element
    if (!setupLoaded) {
        if (welcomeTries++ < 40) setTimeout(() => dash.draw("welcome"), 500);
        return;
    }
    if (ownerView()) return;
    el.classList.remove("nj-off");
    el.append(make("h2", "pg-h2", "Get the Windows app"), make("p", "nj-setnote", "It keeps your own characters on your PC, reads your Path of Building saves, and updates itself. Download it, open it, and add a character."));
    const row = make("div", "nj-setctl");
    row.append(appLink("Download the app"));
    el.append(row);
});

// Settings: the app, for the owner to pass on
dash.draw("app_panel", el => {
    el.replaceChildren();
    el.append(make("p", "pg-sub", ownerView() ? "Friends use the Windows app. It starts empty, keeps their characters on their own PC and updates itself. Send them this link." : "It keeps your own characters on your PC and updates itself."));
    const row = make("div", "nj-setctl"), b = make("button", "pg-btn", "Copy the link");
    b.type = "button";
    b.addEventListener("click", () => copyText(APP_URL, "Link copied."));
    row.append(appLink("Download the app"), b);
    el.append(row);
});

document.querySelectorAll("#char-settings").forEach(b => b.addEventListener("click", () => selectTab("settings")));

document.querySelectorAll("#go-tree").forEach(b => b.addEventListener("click", () => selectTab("treeups")));
