// ----- Setup checklist (Settings): what someone needs before Analyse works for them
const SETUP_KEYS = ['pob', 'pc'];
let setupTicks = {}, setupEdit = null, setupLoaded = false, setupOwn = null, setupOwner = null;
async function setupLoad() {
  try {
    const user = await claude.use('user');
    // no user here: the dashboard is open from its public link (signed out, or not shared with this person by name)
    window.__njPublic = !user;
    if (user) {
      let w = null;
      try { w = await user.can('data.write'); } catch (e) { w = null; }
      setupEdit = w === null ? (user.canEdit ? !!(await user.canEdit()) : null) : !!w;
      try { setupOwner = user.isOwner ? !!(await user.isOwner()) : null; } catch (e) { setupOwner = null; }
      const db = await claude.use('db');
      if (db && user.id) {
        const id = await user.id();
        const d = await db.doc('data/users/' + id + '/setup').get();
        const v = d && (d.data ? (typeof d.data === 'function' ? d.data() : d.data) : d);
        if (v && typeof v === 'object') SETUP_KEYS.forEach((k) => { setupTicks[k] = !!v[k]; });
        // can this person save in their own space? (people the dashboard is shared with view-only cannot)
        try { await db.doc('data/users/' + id + '/setup').set(Object.assign({}, setupTicks, { seen_at: new Date().toISOString() })); setupOwn = true; } catch (e2) { setupOwn = false; }
      }
    }
  } catch (e) { /* the checklist still shows, unticked */ }
  setupLoaded = true;
  dash.draw('setup_list');
  dash.draw('own_copy');
  if (ownerView()) { try { dash.refresh('maindoc'); } catch (e) { /* the Duelist shows on the next refresh */ } }
  else if (VIEW === 'char' && !activeChar()) showView('home');
}
setupLoad();
async function setupSave() {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return false;
    await db.doc('data/users/' + (await user.id()) + '/setup').set(Object.assign({}, setupTicks));
    return true;
  } catch (e) { return false; }
}
dash.draw('setup_list', (box) => {
  box.replaceChildren();
  const row = (state, title, help) => {
    const r = make('div', 'nj-setuprow');
    const mark = make('span', 'nj-setupmark ' + (state === true ? 'pg-good' : state === false ? 'pg-bad' : 'pg-note'), state === true ? '\u2713' : state === false ? '\u2717' : '?');
    const t = make('div', 'nj-setupinfo');
    t.append(make('b', null, title), make('p', 'nj-sethelp', help));
    r.append(mark, t);
    return r;
  };
  const e = setupEdit;
  const ok = setupEdit === true || setupOwn === true, no = setupLoaded && !ok && setupOwn === false;
  box.append(row(setupLoaded ? (ok ? true : no ? false : null) : null, 'Can save your own characters (checked for you)',
    ok ? 'You can add characters, paste codes and press Analyse. Your list is yours alone: nobody else sees it on this page.' : no ? 'This dashboard is shared with you to look at only. Ask its owner to share it with you so you can use it (not just view), then reload.' : 'Checking\u2026'));
  box.append(row(true, 'The analysis guide (built in)', 'Nothing to install on your Claude: the Analyse message tells Claude where this dashboard keeps the guide and its scripts. It runs on your own Claude account.'));
  const manual = [
    ['pob', 'Path of Building (PoE2) app', 'Used only to copy your build code: Import/Export Build, then Generate. Free from the Path of Building Community GitHub page. Nothing else needs installing: the analysis downloads Path of Building and poe2brain itself.'],
    ['pc', 'Analysis set up on my PC (optional)', 'Follow the steps below once if you want analyses to run on your own PC. Skip it and they run in Claude\u2019s cloud instead.'],
  ];
  manual.forEach(([k, title, help]) => {
    const r = row(!!setupTicks[k], title, help);
    const lab = make('label', 'nj-setuptick');
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!setupTicks[k];
    cb.addEventListener('change', async () => { setupTicks[k] = cb.checked; dash.draw('setup_list'); if (!(await setupSave())) { const m = document.querySelector('#setup-msg'); if (m) m.textContent = 'That tick wasn\u2019t saved.'; } });
    lab.append(cb, ' I have this');
    r.append(lab);
    box.append(r);
  });
  box.append(pcGuide());
  box.append(make('p', 'nj-sethelp', 'Your ticks are saved just for you. A page cannot see what is installed on your computer, so those are yours to tick.'));
});

/* Optional: run analyses on your own PC (faster, nothing to set up per run). Without it they run in Claude's cloud. */
const PC_STEPS = [
  ['Open PowerShell', 'Press Start, type PowerShell and open it. Paste each line below with a right-click and press Enter. Wait for one to finish before the next.', null],
  ['Install Git', 'Skip if you already have it (typing git --version prints a version).', 'winget install --id Git.Git -e --source winget'],
  ['Install uv', 'uv installs Python and poe2brain\u2019s other parts for you. Skip if uv --version prints a version.', 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"'],
  ['Close PowerShell and open it again', 'So it finds Git and uv.', null],
  ['Download poe2brain', 'It goes in a poe2-analysis folder in your user folder, where the analysis looks for it.', 'git clone https://github.com/lifan-builds/poe2brain.git $HOME\\poe2-analysis\\poe2brain; cd $HOME\\poe2-analysis\\poe2brain; uv sync'],
  ['Set it up', 'The first line sets the international realm in English. The second line downloads the Path of Building engine; no compiler needed.', 'uv run poe2 init international --lang en; uv run poe2 bootstrap pob2'],
  ['Check it works', 'It lists what is ready. Path of Building and the game data should show as ready.', 'uv run poe2 doctor'],
  ['Let Claude use it', 'In the Claude desktop app, open a chat, choose Add folder from the + menu and pick the poe2-analysis folder in your user folder. When an analysis first asks to run commands on your computer, allow it. Your PC needs to be on, with the desktop app open, when you press Analyse.', null],
];
function pcGuide() {
  const d = document.createElement('details'); d.className = 'nj-pcguide';
  const sm = document.createElement('summary'); sm.textContent = 'Run analyses on your own PC (optional, Windows, about 10 minutes once)';
  d.append(sm, make('p', 'nj-sethelp', 'Without this, analyses run in Claude\u2019s cloud and set themselves up each time (about a minute). With it, they run on your PC and start straight away. On a Mac use Terminal: install uv with  curl -LsSf https://astral.sh/uv/install.sh | sh  then the same poe2brain lines with ~/poe2-analysis/poe2brain as the folder.'));
  const ol = document.createElement('ol'); ol.className = 'nj-pcsteps';
  PC_STEPS.forEach(([t, help, cmd]) => {
    const li = document.createElement('li');
    li.append(make('b', null, t), make('p', 'nj-sethelp', help));
    if (cmd) {
      const row = make('div', 'nj-pccmd'); const code = make('code', null, cmd);
      const b = make('button', 'nj-btn nj-ghost', 'Copy'); b.type = 'button';
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cmd); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Select and copy it'; } setTimeout(() => { b.textContent = 'Copy'; }, 2000); });
      row.append(code, b); li.append(row);
    }
    ol.append(li);
  });
  d.append(ol);
  return d;
}

// ----- Ask for advice: a short chat about the character on screen -----
// Answers on the page when this dashboard may ask Claude (the "sample" capability); otherwise it opens a Claude chat
// with the question and the character's numbers already written, the way Analyse does.
const ASK = { char: null, turns: [], busy: false, note: '', ctrl: null, sample: undefined };
function askCharName() {
  const r = rowsOf('c_run');
  return (r && r[0] && r[0].name) || 'this character';
}
function askContext() {
  const run = (rowsOf('c_run') || [])[0] || {}, up = rowsOf('c_upgrades') || [], ck = rowsOf('c_checks') || [], sk = rowsOf('c_skills') || [];
  const f = (v) => (v == null || v === '' ? '?' : typeof v === 'number' ? fmtInt(v) : String(v));
  const lines = [];
  lines.push('Character: ' + f(run.name) + ' (' + f(run.class_line) + ').');
  lines.push('Sustainable boss DPS ' + f(run.sus_dps) + ', sheet DPS ' + f(run.sheet_dps) + ', life ' + f(run.life) + ', EHP ' + f(run.ehp) + ', max Spirit ' + f(maxSpirit()) + '.');
  if (run.basis) lines.push('How the numbers were measured: ' + String(run.basis).slice(0, 400));
  lines.push('Divine budget: ' + f(budgetDiv()) + ' div. Gear advice must be cost-effective for that budget, and trade caps are caps, not prices.');
  const warn = ck.filter((c) => c.status === 'warn' || c.status === 'bad').map((c) => c.check + ' ' + f(c.value) + (c.unit || '') + (c.target != null ? ' of ' + f(c.target) : '') + (c.note ? ' (' + String(c.note).slice(0, 90) + ')' : ''));
  if (warn.length) lines.push('Health checks to watch: ' + warn.join('; ') + '.');
  const spirit = sk.filter((s) => (s.spirit_saved || 0) > 0).map((s) => s.skill + ' ' + s.spirit_saved);
  if (spirit.length) lines.push('Spirit buffs running: ' + spirit.join(', ') + '.');
  const main = sk.find((s) => /main/i.test(String(s.kind || '')));
  if (main && main.supports) lines.push('Main skill ' + main.skill + ' with ' + main.supports + '.');
  const top = up.filter((u) => !/^(Done|Skip|Keep)$/.test(String(u.cost))).slice(0, 8).map((u) => '#' + u.rank + ' ' + u.upgrade + ' [' + u.cost + '] ' + (u.gain_boss != null ? '+' + fmtDec(u.gain_boss) + '% DPS' : '') + (u.gain_ehp ? ', ' + fmtDec(u.gain_ehp) + '% EHP' : ''));
  if (top.length) lines.push('Ranked upgrades from the analysis: ' + top.join('; ') + '.');
  return lines.join('\n');
}
const ASK_RULES = 'You are helping a Path of Exile 2 player with the character below, using the numbers from their dashboard (Path of Building through poe2brain). '
  + 'Answer the question directly and briefly, in plain words, using these numbers. Count a combat condition only if the build reliably keeps it up in boss fights. '
  + 'Do not call a passive, gem or line useless just because Path of Building shows no change: it may be conditional. When you name auras or Spirit skills, check them against the max Spirit and say which to run. '
  + 'Keep gear picks inside the divine budget and say what to keep on the item. Never quote a price as fact: the dashboard has no live prices. If the numbers cannot answer it, say what would need measuring (press Analyse).';
async function askSample() {
  if (ASK.sample !== undefined) return ASK.sample;
  try { ASK.sample = await claude.use('sample'); } catch (e) { ASK.sample = null; }
  return ASK.sample;
}
function askChatUrl(q) {
  const text = 'Advice for ' + askCharName() + ' from my PoE2 characters dashboard.\n\n' + q + '\n\n' + askContext();
  return 'https://claude.ai/new?q=' + encodeURIComponent(text.slice(0, 3500));
}
async function askSend() {
  const box = document.querySelector('#ask-q');
  const q = box ? box.value.trim() : '';
  if (!q || ASK.busy) return;
  if (ASK.char !== charKey()) { ASK.char = charKey(); ASK.turns = []; }
  const sample = await askSample();
  if (!sample) {
    // no Claude calls from this page: hand the question to a Claude chat, with the character's numbers in it
    let w = null;
    try { w = window.open(askChatUrl(q), '_blank', 'noopener'); } catch (e) { w = null; }
    ASK.note = w ? 'Opened a Claude chat with your question and this character\u2019s numbers in it.' : 'Your browser blocked the new tab. Allow pop-ups for this page and press Ask again.';
    dash.draw('ask_note');
    return;
  }
  ASK.turns.push({ role: 'user', content: q, shown: q });
  ASK.turns.push({ role: 'assistant', content: '', shown: 'Thinking\u2026', live: true });
  ASK.busy = true; ASK.note = ''; if (box) { box.value = ''; box.style.height = 'auto'; }
  dash.draw('ask_log'); dash.draw('ask_note');
  const msgs = ASK.turns.slice(0, -1).map((t, i) => ({ role: t.role, content: i === 0 ? ASK_RULES + '\n\n' + askContext() + '\n\nQuestion: ' + t.content : t.content }));
  const last = ASK.turns[ASK.turns.length - 1];
  ASK.ctrl = new AbortController();
  try {
    const r = await sample(msgs, { modelTier: 'default', cache: false, signal: ASK.ctrl.signal, onText: ({ text }) => { last.shown = text; dash.draw('ask_log'); } });
    last.content = last.shown = r.text + (r.truncated ? '\n\n(The answer was cut short.)' : '');
  } catch (e) {
    const code = e && e.code;
    last.content = last.shown = (e && e.text) || '';
    if (!last.shown) ASK.turns.splice(-2, 2);
    ASK.note = code === 'not_granted' ? 'This dashboard is not allowed to ask Claude here. Press Ask again to open a Claude chat instead.'
      : code === 'rate_limited' ? 'Claude is busy for you right now. Try again in a minute.'
      : code === 'cancelled' ? 'Stopped.' : 'No answer: ' + ((e && e.message) || 'unknown error');
    if (code === 'not_granted') ASK.sample = null;
    if (box && !box.value && !last.shown) box.value = q;
  }
  last.live = false; ASK.busy = false; ASK.ctrl = null;
  dash.draw('ask_log'); dash.draw('ask_note');
}
dash.draw('ask_log', (el) => {
  el.replaceChildren();
  const mine = ASK.char === charKey(); // another character's chat is not shown here
  if (mine) ASK.turns.forEach((t) => {
    const b = make('div', 'nj-ask-msg nj-ask-' + t.role + (t.live ? ' nj-ask-live' : ''));
    b.append(make('span', 'nj-ask-who', t.role === 'user' ? 'You' : 'Claude'), make('div', 'nj-ask-text', t.shown));
    el.append(b);
  });
  document.querySelectorAll('.nj-ask-hello').forEach((h) => { h.hidden = mine && ASK.turns.length > 0; });
  el.scrollTop = el.scrollHeight;
});
function askOpen(open) {
  document.querySelectorAll('#ask-panel').forEach((p) => { p.hidden = !open; });
  document.querySelectorAll('#ask-open').forEach((b) => b.setAttribute('aria-expanded', open ? 'true' : 'false'));
  if (open) { const q = document.querySelector('#ask-q'); if (q) setTimeout(() => q.focus(), 0); }
  else { const b = document.querySelector('#ask-open'); if (b) b.focus(); }
}
document.querySelectorAll('#ask-open').forEach((b) => b.addEventListener('click', () => askOpen(true)));
document.querySelectorAll('#ask-close').forEach((b) => b.addEventListener('click', () => askOpen(false)));
document.querySelectorAll('#ask-panel').forEach((p) => p.addEventListener('keydown', (e) => { if (e.key === 'Escape') askOpen(false); }));
document.querySelectorAll('#ask-q').forEach((q) => q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; }));
dash.draw('ask_note', (el) => {
  el.textContent = ASK.note || (ASK.sample === null ? 'Ask opens a Claude chat with your question and this character\u2019s numbers in it.' : 'Answers use the numbers on this page; nothing is measured again. Press Analyse for new numbers.');
});
document.querySelectorAll('#ask-go').forEach((b) => b.addEventListener('click', () => { askSend(); }));
document.querySelectorAll('#ask-clear').forEach((b) => b.addEventListener('click', () => {
  if (ASK.ctrl) ASK.ctrl.abort();
  ASK.turns = []; ASK.note = ''; dash.draw('ask_log'); dash.draw('ask_note');
  const q = document.querySelector('#ask-q'); if (q) q.focus();
}));
// Enter sends, Shift+Enter makes a new line, as in a chat
document.querySelectorAll('#ask-q').forEach((q) => q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); askSend(); } }));
askSample().then(() => dash.draw('ask_note'));
// Keep the Ask bubble in the corner of the screen. Something above it can stop position: fixed from working (it then
// scrolls with the page), so after every scroll, resize or open/close it measures where it is and moves back by the
// difference. When fixed positioning works the difference is 0 and nothing moves.
(function keepAskDock() {
  let raf = 0;
  function place() {
    raf = 0;
    document.querySelectorAll('.nj-askdock').forEach((d) => {
      const cs = getComputedStyle(d);
      d.style.transform = '';
      const r = d.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight || document.documentElement.clientHeight;
      const dx = Math.round((vw - (parseFloat(cs.right) || 0)) - r.right), dy = Math.round((vh - (parseFloat(cs.bottom) || 0)) - r.bottom);
      if (dx || dy) d.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    });
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(place); };
  document.addEventListener('scroll', soon, { capture: true, passive: true });
  window.addEventListener('resize', soon, { passive: true });
  if (window.ResizeObserver) document.querySelectorAll('.nj-askdock').forEach((d) => new ResizeObserver(soon).observe(d));
  document.addEventListener('click', () => setTimeout(soon, 0), true);
  soon(); setTimeout(soon, 500);
})();

