// ----- Setup checklist (Settings): what someone needs before Analyse works for them
const SETUP_KEYS = ['pob', 'pc'];
let setupTicks = {}, setupEdit = null, setupLoaded = false, setupOwn = null, setupOwner = null;
/* The live dashboard runs each script file in a scope of its own, so main.js cannot read this file's variables: what it needs
   (ownerView in characters.js: is this the owner?) goes on window. Without it the owner's main character was hidden (27 Dec 2026). */
function setupShare() { try { window.__dashSetup = { loaded: true, owner: setupOwner, edit: setupEdit }; } catch (e) { /* no window: nothing reads it */ } }
/* The loading screen waits for one thing here: is this the owner? The six questions went one after the other, a save among them, and each is a trip to the server on the live dashboard. Now those that do not
   need each other's answer go together, and the checklist (its ticks, and whether a save works) follows when the page is already there. */
async function setupLoad() {
  const ask = async (f) => { try { return await f(); } catch (e) { return null; } };   // one that fails is not known, and does not hold up the rest
  // no user here: the dashboard is open from its public link (signed out, or not shared with this person by name)
  const [user, mine] = await Promise.all([ask(() => claude.use('user')), ask(() => userDoc('setup'))]);
  const ticks = mine && ask(() => mine.get());
  if (user) {
    const yes = (v) => (v === null || v === undefined ? null : !!v);
    [setupEdit, setupOwner] = await Promise.all([
      ask(() => user.can('data.write')).then(async (w) => (yes(w) !== null ? yes(w) : yes(await ask(() => (user.canEdit ? user.canEdit() : null))))),
      ask(() => (user.isOwner ? user.isOwner() : null)).then(yes)]);
  }
  setupShare();
  dash.draw('app_panel');
  try { dash.draw('game_moved'); } catch (e) { /* guide.js is not there yet and draws it itself */ }   // its hint is for the owner, who is only known now
  // the list of characters was made without knowing whose it is: made again, unless the main character is still on its way and it has yet to be made
  if (ownerView()) { try { if (dash.data('maindoc').status !== 'loading') dash.refresh('maindoc'); } catch (e) { /* the Duelist shows on the next refresh */ } }
  else if (VIEW === 'char' && !activeChar()) showView('home');
  if (window.bootCheck) window.bootCheck();   // the loading screen waited for this (motion.js)
  if (user && mine) {
    const d = await ticks, v = d && (d.data ? (typeof d.data === 'function' ? d.data() : d.data) : d);
    if (v && typeof v === 'object') SETUP_KEYS.forEach((k) => { setupTicks[k] = !!v[k]; });
    // can this person save in their own space? (people the dashboard is shared with view-only cannot). Not when the ticks could not be read: it would save them all as unticked
    if (d) { try { await mine.set(Object.assign({}, setupTicks, { seen_at: new Date().toISOString() })); setupOwn = true; } catch (e) { setupOwn = false; } }
  }
  setupLoaded = true;
  dash.draw('setup_list');
}
setupLoad();
async function setupSave() {
  try { await (await userDoc('setup')).set(Object.assign({}, setupTicks)); return true; } catch (e) { return false; }
}
let setupDone = false;
dash.draw('setup_meta', (el) => { el.textContent = !setupLoaded ? '' : setupDone ? 'all set' : 'something still to do'; });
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
  const ok = setupEdit === true || setupOwn === true;
  box.append(row(setupLoaded && ok ? true : null, 'Can save your own characters (checked for you)',
    ok ? 'Your list is yours alone.' : setupLoaded ? 'This could not be checked. Reload the page to try again.' : 'Checking\u2026'));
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
  // folded once everything needed is in place (the PC setup is optional); opened while something is missing
  const done = ok && !!setupTicks.pob, sec = box.closest('details');
  if (sec && setupLoaded && setupAuto !== done) { setupAuto = done; sec.open = !done; }
  setupDone = done; dash.draw('setup_meta');
});
let setupAuto = null;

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

// ----- the Ask bubble (live.js) stays in the screen's corner -----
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

