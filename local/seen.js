/* seen.js: what the app saw work while the game was being played, and what went wrong (2 Jan 2027). The Windows app only; loaded after local.js, before app.js.
   Nobody is asked to test anything: the items that are copied anyway, the box over the game, the analyses and the updates say by themselves whether a part did what it should. docs/app.md, Seen while you play.
   - A part counts as seen only when luck does not explain it: where one try could come out right by chance, DEF asks for several, each of another item or step.
   - A copy that contradicts the app is a possible fault, kept with the item's text: the player may have used something else in between, so it says possible, and a chat decides.
   - It looks at nothing new: no screen, no game, no key. It stays in this window's storage, and leaves it only in what the player copies with the button. Nothing pops up. */
(() => {
  // id, how many times before it counts, what was seen. The same ids stand in docs/not-tried.md and docs/release-test.md (test_units.py holds them to each other)
  const DEF = [
    ['box', 5, 'The box came up for a copied item, whole and on the screen'], ['edge', 1, 'It stayed whole beside an item near the edge of the screen'], ['large', 1, 'The large box came up'],
    ['key', 1, 'The box key took the box away and brought it back'], ['same', 5, 'The box and the crafting page gave the same call'], ['glance', 3, 'The box had level and free slots at once, and the good mods with the answer'],
    ['yours', 1, 'A drop better than what you wear was called so, first as an estimate, then measured'], ['marks', 1, 'A step with several Forgemarks named the mods, without odds or cost'],
    ['follow', 3, 'A crafting step was taken from the copied item and the next one came up'], ['between', 1, 'A craft went on after another drop was copied'], ['reopen', 1, 'A craft went on after the app was closed'],
    ['steps', 10, 'A step did what the app says it can do'], ['goalbase', 1, 'A base with a mod of the goal was copied and the goal stayed'],
    ['tradewhite', 1, 'The search for a white base found one that fits'], ['trademagic', 1, 'The search for a magic base with a mod on it found one that fits'], ['tradefrac', 1, 'The search for a fractured base found one that fits'],
    ['listing', 3, 'An item with a price on it was read whole'], ['hybrid', 1, 'An item with two hybrid mods was read right'], ['dps', 2, 'A weapon\u2019s DPS was the one of the game\u2019s figures'],
    ['card', 3, 'Armour, Evasion and Energy Shield came out as in the game'], ['block', 1, 'Block came out as in the game'], ['spirit', 1, 'A sceptre\u2019s Spirit came out as in the game'],
    ['twice', 1, 'An item took a second bone after its reforge'], ['serle', 1, 'Serle\u2019s Triumph opened a suffix'], ['bloodstone', 1, 'Raw Bloodstone worked on a jewel of item level 65 or more'],
    ['sacrifice', 1, 'An Orb of Sacrifice made the enchantment the app said'], ['perfect', 1, 'A Perfect Transmutation, Augmentation or Regal was followed'], ['vial', 1, 'A Bloodvial gave a suffix the app knows'],
    ['infuser', 1, 'A first Vaal Infuser added quality and did not corrupt'], ['flux', 2, 'A Flux changed the element and kept the tier'], ['voidflux', 2, 'Void Flux gave the tier the app said'],
    ['astrid', 1, 'Astrid\u2019s Creativity was followed'], ['emotion', 1, 'A Liquid Emotion gave the mod the app said'], ['alloy', 1, 'An alloy over a bad reveal gave its mod, and a bone fits again'],
    ['mark', 3, 'The bone after Essence of the Abyss took the Mark and nothing else'], ['aldur', 1, 'A rune of Aldur kept tier and roll'],
    ['early', 1, 'The plan shown while analysing was the plan of the result'], ['plan', 1, 'The next analysis saw which step of the plan was taken'], ['rare', 1, 'A rare bought for the plan was recognised and measured'],
    ['weights', 1, 'Check the weights ran to the end'], ['update', 1, 'The update button installed the new version, with every character there'],
    ['levelplan', 1, 'A levelling plan made here opened by itself'], ['level', 1, 'A levelling plan was followed: the character\u2019s own tree has its steps'],
  ];
  const NEED = new Map(DEF.map(([id, n]) => [id, n])), DAY = 864e5, KEY = 'poe2app.seen', VER = LV.version || '0';
  const arr = (v) => (Array.isArray(v) ? v : []), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  /* D: { ok: { id: { n, k: [what it was seen on], at, ver, note } }, bad: [{ id, key, t, x: [[name, text]], n, at, ver }], lv: [levelling plans against a tree], up: an update on its way } */
  const read = () => { let d = {}; try { d = obj(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* damaged: from the start */ } return { ok: obj(d.ok), bad: arr(d.bad).filter((b) => b && b.t && Date.now() - b.at < (b.ver === VER ? 90 : 21) * DAY), lv: arr(d.lv), up: d.up || null }; };
  let D = read(); const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* no room or no storage: it is only a note */ } show(); try { dash.draw('seen_list'); dash.draw('seen_sub'); } catch (e) { /* not on this page yet */ } };
  /** The section is there once there is something in it. A hidden one is not drawn, so this is not left to its own drawing. */
  const show = () => { const s = document.getElementById('sec-seen'); if (s) s.hidden = !D.bad.length && !Object.keys(D.ok).length; };
  // when this run of the app began: a page that loads again is still the same run
  let run = 0; try { run = Number(sessionStorage.getItem('poe2app.run')) || 0; if (!run) sessionStorage.setItem('poe2app.run', String(run = Date.now())); } catch (e) { run = Date.now(); } window.APP_RUN = run;

  const hash = (t) => { let h = 5381; for (const c of String(t)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
  /** Seen to work, on this: the same item or step never counts twice. */
  function ok(id, on, note) { const o = D.ok[id] = obj(D.ok[id]), k = hash(on); o.k = arr(o.k); if (o.k.includes(k)) return; o.k.push(k); if (o.k.length > 20) o.k.shift(); o.n = (o.n || 0) + 1; o.at = Date.now(); o.ver = VER; if (note) o.note = String(note).slice(0, 160); save(); }
  /** It did something else than the app says: kept once for each kind, with the newest texts, and no more than five of one part. */
  function bad(id, key, t, ...x) { const k = id + ':' + key, was = D.bad.find((b) => b.key === k); let same = 0; D.bad = [{ id, key: k, t: String(t).slice(0, 400), x: x.map(([n, s]) => [n, String(s).trim().slice(0, 2500)]), n: (was ? was.n : 0) + 1, at: Date.now(), ver: VER }].concat(D.bad.filter((b) => b !== was)).filter((b) => b.id !== id || ++same <= 5).slice(0, 25); save(); }

  /* ---------- items: a copy by itself, and two copies of one item ---------- */
  const nameOfItem = (i) => (i && (i.rarity !== 'normal' && i.name || i.base && i.base.n)) || 'an item', heads = (t) => String(t).match(/^\s*\{[^}\n]*(?:Prefix|Suffix) Modifier[^}\n]*\}/gm) || [], num = (t, re) => { const m = re.exec(t); return m ? Number(m[1]) : null; };
  const unread = (i) => i.mods.filter((x) => x.unk);
  /** What the item says of itself against what the app works out from its mods. */
  function figures(text, i) {
    if (!window.gearProps || !window.gearBase(i.base.n) || i.rarity === 'unique' || /^(Sanctified)$/mi.test(text)) return;
    const q = num(text, /^Quality:\s*\+?(\d+)%/m) || 0, L = i.implicits.map((x) => x.text).concat(i.extras.map((x) => (x.kind === 'rune' ? '{rune}' : '{enchant}') + x.text), i.mods.flatMap((x) => x.parts || [x.text])).map((t) => String(t).replace(/\(-?[\d.]+[-\u2013]-?[\d.]+\)/g, ''));
    const P = window.gearProps({ base: i.base.n, name: i.name || i.base.n, src: 'Quality: ' + q + '\nImplicits: ' + i.implicits.length + '\n' + L.join('\n') });
    const held = [], off = []; P.forEach(([k, v]) => { const id = k === 'Spirit' ? 'spirit' : /^Block/.test(k) ? 'block' : /^(Armour|Evasion Rating|Energy Shield)$/.test(k) ? 'card' : null; if (!id) return; const g = num(text, new RegExp('^' + k + ':\\s*\\+?([\\d.]+)', 'mi')), a = parseFloat(v); if (g == null) return; (Math.abs(a - g) <= Math.max(1, g * 0.005) ? held : off).push([id, k, g, a]); });
    off.forEach(([id, k, g, a]) => bad(id, k + i.base.n, k + ' of ' + nameOfItem(i) + ': the game says ' + g + ', the app ' + a, ['The item', text]));
    if (!off.length) new Set(held.map((h) => h[0])).forEach((id) => ok(id, text, nameOfItem(i)));
  }
  /** The game's own DPS of a weapon, from the lines over its mods. Only where the page reads the same thing: at 20% quality, and with nothing but its mods on it. */
  function dps(text, i, W) {
    if (!W || i.rarity === 'unique' || i.extras.length || i.corrupted || num(text, /^Quality:\s*\+?(\d+)%/m) !== 20) return; const aps = num(text, /^Attacks per Second:\s*([\d.]+)/m); if (!aps) return;
    const mid = (re) => (String(text).match(re) || []).reduce((s, l) => s + (l.match(/\d+\s*[-\u2013]\s*\d+/g) || []).reduce((q, r) => { const [a, b] = r.split(/[-\u2013]/).map(Number); return q + (a + b) / 2; }, 0), 0);
    const g = [mid(/^Physical Damage:.*$/gm) * aps, mid(/^(?:Elemental|Fire|Cold|Lightning|Chaos) Damage:.*$/gm) * aps], a = [W.p, W.e], t = (v) => Math.round(v[0]) + ' physical and ' + Math.round(v[1]) + ' elemental'; if (g[0] + g[1] < 1) return;
    if (g.every((v, k) => Math.abs(v - a[k]) <= Math.max(2, v * 0.025))) ok('dps', text, nameOfItem(i)); else bad('dps', i.base.n, 'DPS of ' + nameOfItem(i) + ': the game\u2019s figures come to ' + t(g) + ', the page says ' + t(a), ['The item', text]);
  }
  /** Is every mod known, and is its tier the one the game names? */
  function readWhole(text, i) {
    const U = unread(i); U.forEach((x) => bad('read', String(x.text).replace(/\d+/g, '#'), 'A mod the app does not know: ' + x.text, ['The item', text]));
    const H = heads(text).filter((h) => !/Unrevealed/i.test(h)), M = i.mods.filter((x) => !x.placeholder); let wrong = 0;
    if (H.length && H.length === M.length) H.forEach((h, k) => { const t = num(h, /Tier:\s*(\d+)/i), x = M[k]; if (t == null || !x.m || x.unk || x.m.p !== 'normal' || /Desecrated|Crafted|Fractured/i.test(h) || x.m.tier === t) return; wrong++; bad('tier', i.slug + x.m.id, 'The game says tier ' + t + ' of ' + x.text + ', the app tier ' + x.m.tier, ['The item', text]); });
    return !U.length && !wrong && (!H.length || H.length === M.length);
  }
  const usable = (i) => !!(i && i.slug && i.base && !i.unsure && i.rarity !== 'normal' && i.rarity !== 'unique');
  function copy({ text, i, W }) {
    if (!usable(i)) return; const whole = readWhole(text, i); if (!whole) return;
    if (heads(text).length && i.mods.filter((x) => (x.parts || []).length > 1).length > 1) ok('hybrid', text, nameOfItem(i));
    figures(text, i); dps(text, i, W);
  }

  // the last Find one that was pressed on the crafting page, and what it asked the trade site for
  let asked = null;
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('#craft a[href*="/trade2/search/"]'); if (!a || !/^Find one$/.test(a.textContent.trim())) return;
    try { const q = JSON.parse(new URL(a.href).searchParams.get('q')).query, f = q.filters || {}, T = obj((f.type_filters || {}).filters), p = obj(obj((f.trade_filters || {}).filters).price); asked = { at: Date.now(), base: q.type, rarity: (T.rarity || {}).option, ilvl: (T.ilvl || {}).min || 0, max: p.option === 'exalted' ? p.max : null }; } catch (x) { asked = null; }
  }, true);
  function listing({ S, text, i, ask }) {
    if (!i || !i.slug || i.unsure) return; if (i.rarity !== 'unique' && i.rarity !== 'normal' && readWhole(text, i)) ok('listing', text, nameOfItem(i));
    const q = asked; if (!q || Date.now() - q.at > 30 * 6e4 || !i.base || i.base.n !== q.base || i.rarity !== q.rarity || i.ilvl < q.ilvl || i.corrupted || (q.max != null && ask > q.max * 1.05)) return;   // another search, or an older one: it says nothing
    if (q.rarity === 'normal') { ok('tradewhite', text, i.base.n); return; }
    const has = i.mods.find((x) => x.m && (q.rarity !== 'rare' || x.fr) && arr(S && S.targets).some((t) => t && t.fam === x.m.fam && x.m.tier <= (t.maxTier || 99))); if (has) ok(q.rarity === 'rare' ? 'tradefrac' : 'trademagic', text, i.base.n + ', ' + has.text);
  }

  const mSame = (x, y) => x.m.id === y.m.id && x.m.side === y.m.side;
  const diff = (a, b) => { const L = b.mods.slice(), gone = a.mods.filter((x) => { const k = L.findIndex((y) => mSame(x, y)); if (k < 0) return true; L.splice(k, 1); return false; }); return { gone, add: L }; };
  /** Two copies of one item as the engine reads them, or null when they are not one item or one of them cannot be read for sure. */
  function two(E, before, after) {
    const ia = E.parseItem(before), ib = E.parseItem(after); if (!ia.slug || ia.slug !== ib.slug || !E.G[ia.slug].loaded || ia.unsure || ib.unsure || unread(ia).length || unread(ib).length || ia.base.n !== ib.base.n || ia.ilvl !== ib.ilvl || (ia.rarity === 'rare' && ia.name !== ib.name)) return null;
    const a = E.stateFromInfo(ia), b = E.stateFromInfo(ib); return a && b ? Object.assign({ ia, ib, a, b }, diff(a, b)) : null;
  }
  const VOID = [0, 1, 2, 2, 3, 3, 4, 5, 6];   // the tier Void Flux makes of each, as the app has it from the wiki: the engine's own table moves with what the player's items showed (src/learn.js)
  const bones = (t) => (String(t).match(/^\s*\{[^}\n]*Desecrated[^}\n]*\}|^\s*Unrevealed Desecrated/gm) || []).length;   // desecrated mods the copy names as such, hidden or not
  const KNOWN = /^(exalt|augment|regal|transmute|chaos|annul|desecration_bone|perfect_essence_or_alloy|flux)$/;   // the steps whose outcome a copy settles (cannot in src/learn.js)
  /** The same orb with its omen left out explains it: the omen was forgotten, or not there to use. */
  const without = (E, d, o) => !!d && arr(o.omens).length > 0 && window.craftLearn.cannot(E, d.a, d.b, d.gone, d.add, { op: o.op, omens: [] }) === '';
  function pair({ E, S, before, after, step }) {
    if (step && step.op === 'New item') return; const now = Date.now(), T = [['Before', before], ['After', after]];
    // what the crafting page itself found out of this pair (src/learn.js): a step that did what cannot be, or a rule that does not hold
    const odd = arr(obj(S && S.learn).odd)[0], fresh = odd && now - odd.at < 5000, d = two(E, before, after); if (fresh && !without(E, d, odd)) bad('odd', odd.op + odd.t, [odd.op].concat(arr(odd.omens)).join(' with ') + ': ' + odd.t, ...T);
    if (window.craftLearn && S.learn) window.craftLearn.state(S, E).forEach(({ r, x }) => { const l = arr(S.learn.seen).filter((y) => y.q === r.id).pop(); if (x && x.st === 'wrong' && l && !l.said && now - l.at < 5000) bad('rule', r.id, r.q + ' ' + x.say, ...T); });
    if (!d) return; const { ia, ib, a, b, gone, add } = d, on = nameOfItem(ib), key = after, one = gone.length === 1 && add.length === 1, hid = E.isUnrevealed, line = (re) => (ia.corrupted ? '' : String(after).split('\n').find((l) => re.test(l) && !/^\s*\{/.test(l) && !String(before).split('\n').some((y) => re.test(y))) || '');
    const fits = !!step && !!step.op && E.stepFits(a, b, step), op = fits ? step.op : '', kind = (E.OPS.get(op) || {}).kind || '', told = (name) => { const o = E.OPS.get(name); return o ? E.forcedOptions(a.slug, o).map((m) => m.id) : []; };
    if (KNOWN.test(kind) && !fresh && !a.mods.some(hid)) ok('steps', key, op);
    // the runes: known by their own line
    const s4 = line(/Suffix Modifiers?\b.*allowed|additional Suffix/i), c2 = line(/additional Crafted Modifier/i), al = line(/transforms all .*modifiers/i);
    if (s4 && !gone.length) { if (E.openOn(b).suffix === E.openOn(a).suffix + 1) ok('serle', key, on); else bad('serle', a.slug, 'The rune is on it (' + s4.trim() + ') and the app counts no suffix more', ...T); }
    if (c2 && !gone.length) { if (!b.xc) bad('astrid', a.slug, 'The rune is on it (' + c2.trim() + ') and the app does not see it', ...T); else if (op === E.ASTRID) ok('astrid', key, on); }
    if (al && gone.length && gone.length === add.length) {
      const L = add.slice(), off = gone.filter((g) => { const k = L.findIndex((x) => /^LocalAdded/.test(x.m.id) && x.m.lvl === g.m.lvl && (x.at == null || g.at == null || Math.abs(x.at - g.at) <= 0.12)); if (k < 0) return true; L.splice(k, 1); return false; });
      if (!off.length) ok('aldur', key, on); else bad('aldur', a.slug, 'Turned into another tier or another roll than the one it had', ...T);
    }
    // a Forgemark on a jewel: nothing else puts a fractured mod in place of another there
    if (one && add[0].fr && !gone[0].fr && add[0].m.p !== 'blood' && E.JEWEL.test(a.slug) && a.ilvl >= 65) ok('bloodstone', key, on);
    if (add.some((x) => x.m.p === 'blood') && !a.mods.some((x) => x.m.p === 'blood')) ok('vial', key, add.find((x) => x.m.p === 'blood').m.txt);
    if (bones(after) > 1 && bones(before) === 1) ok('twice', key, on);
    if (kind === 'flux' && one && op !== E.FLUX) { if (add[0].m.tier === gone[0].m.tier) ok('flux', key, op); else bad('flux', op + gone[0].m.tier, op + ' made tier ' + add[0].m.tier + ' of a tier ' + gone[0].m.tier, ...T); }
    if (op === E.FLUX && one && VOID[gone[0].m.tier] === add[0].m.tier) ok('voidflux', key, 'T' + gone[0].m.tier + ' to T' + add[0].m.tier);
    if (E.isEmotion(op) && add.length === 1) { if (told(op).includes(add[0].m.id)) ok('emotion', key, op); else bad('emotion', op, op + ' gave ' + add[0].m.txt + ', which the app does not have for it', ...T); }
    if (op && step.k === 'over' && op !== E.ABYSS && !E.isEmotion(op) && add.length === 1) {
      const B = E.defaultBone(a.slug), r = B && E.applyOp(b, B, [], PoE2Craft.mulberry32(5)); if (!told(op).includes(add[0].m.id)) bad('alloy', op, op + ' gave ' + add[0].m.txt + ', which the app does not have for it', ...T); else if (r && r.ok) ok('alloy', key, op);
    }
    const mk = a.mods[E.markIdx(a)]; if (mk && add.length === 1 && add[0].de && gone.length < 2) { if (gone[0] === mk) ok('mark', key, on); else bad('mark', a.slug, 'A bone on an item with the Mark left the Mark where it was', ...T); }
    sacrifice(E, d, key, T); infuser(before, after, d, key, T);
  }
  /** An Orb of Sacrifice: one enchantment of a corrupted rare changed and one mod went. */
  function sacrifice(E, { ia, ib, gone, add }, key, T) {
    if (!ia.corrupted || !ib.corrupted || gone.length !== 1 || add.length) return; const ca = E.corruptOf(ia), cb = E.corruptOf(ib); if (!ca || !cb || !ca.orb) return;
    const en = (i) => i.extras.filter((x) => x.kind === 'enchant').map((x) => x.text), A = en(ia), B = en(ib), out = A.filter((t) => !B.includes(t)), into = B.filter((t) => !A.includes(t)); if (out.length !== 1 || into.length !== 1) return;
    const was = ca.list.find((x) => x.text === out[0]), is = cb.list.find((x) => x.text === into[0]); if (gone[0].fr) bad('sacrifice', 'fractured', 'An Orb of Sacrifice took a fractured mod off', ...T);
    if (was && was.u && is && is.up && is.i === was.i) ok('sacrifice', key, into[0]); else bad('sacrifice', out[0].replace(/\d+/g, '#'), out[0] + ' became ' + into[0] + (was && was.u ? '. The app says ' + was.u : '. The app does not know that one'), ...T);
  }
  /** The first Vaal Infuser at the item's own maximum: nothing else lifts quality past it. */
  function infuser(before, after, { ia, ib, gone, add }, key, T) {
    const q = (t) => num(t, /^Quality[^:\n]*:\s*\+?(\d+)%/m), a = q(before), b = q(after), max = 20 + (num(before, /\+(\d+)% to Maximum Quality/i) || 0); if (ia.corrupted || gone.length || add.length || a !== max || !(b > a)) return;
    if (ib.corrupted) bad('infuser', 'locks', 'The first Vaal Infuser at ' + a + '% corrupted it', ...T); else if (b - a < 3) ok('infuser', key, a + '% to ' + b + '%'); else bad('infuser', 'more', 'A Vaal Infuser added ' + (b - a) + ' points', ...T);
  }

  /** A copy that was taken as the craft's next step, and the answer that came after it. */
  function followed({ E, before, text, nx, a, back }) {
    const d = two(E, before, text); if (!d || !a || !a.title || !nx || !nx.op || !E.stepFits(d.a, d.b, nx)) return; const on = nameOfItem(d.ib) + ', ' + nx.op;
    if (/^Perfect (Orb of Transmutation|Orb of Augmentation|Regal Orb)$/.test(nx.op)) ok('perfect', text, on);
    if (d.ia.rarity !== 'rare') return;   // a white or magic item has no name of its own: a drop that looks like it would pass
    ok('follow', text, on); if (back) ok(back === 'app' ? 'reopen' : 'between', text, on);
  }
  function goalbase({ E, text, a, goal }) { const i = E.parseItem(text); if (i.rarity !== 'magic' && !(i.rarity === 'rare' && i.mods.some((x) => x.fr))) return; if (!goal) bad('goalbase', 'lost', 'A base with a mod of the goal was copied, and the goal went: ' + a.title, ['The item', text]); else if (/^(Next step|Start from a white base|Craft|Done)/.test(a.title)) ok('goalbase', text, a.title); }

  /* ---------- the box over the game: what was sent, and what Windows says became of it (boxCount in app/clip.go) ---------- */
  let last = null, asking = Promise.resolve(); const WAITED = new Map(), EST = new Set();
  const boxAsk = () => (asking = asking.then(async () => { let c; try { c = await (await fetch('/api/box')).json(); } catch (e) { return null; } const was = last || c, d = {}; Object.keys(c).forEach((k) => { d[k] = Math.max(0, (c[k] || 0) - (was[k] || 0)); }); last = c; return d; }));
  function boxGot(d, text) {
    if (!d) return; const at = Date.now();
    if (d.edge) ok('edge', at); if (d.big) ok('large', at); if (d.wrong) bad('box', 'up', 'The box should have come up and did not, or not whole', ...(text ? [['The item', text]] : []));
    if (d.keyOff) D.off = 1; if (d.keyOn && D.off) { delete D.off; ok('key', at); } if (d.keyBad) bad('key', 'press', 'The box key was pressed and the box did not follow');
  }
  /** One answer, after it was sent: t is what the box was given. */
  async function toast(text, t) {
    await new Promise((r) => setTimeout(r, 400)); const d = await boxAsk(); boxGot(d, text); if (t.kind === 'wait') { if (arr(t.facts).length) { WAITED.set(text, 1); if (WAITED.size > 20) WAITED.delete(WAITED.keys().next().value); } return; }
    if (!d) return; const up = d.shown > 0;
    if (up) ok('box', text); if (up && WAITED.has(text) && arr(t.facts).length && arr(t.good).length) ok('glance', text, t.title);
    if (up && /^\d+ \u00d7 /.test(t.step || '') && /^Put one on each: /.test(t.text || '')) { if (t.odds) bad('marks', 'odds', 'A step with several Forgemarks has odds or a cost in the box: ' + t.step + ', ' + t.odds, ['The item', text]); else ok('marks', text, t.step); }
    if (t.yours && /measuring it now\.$/.test(t.gain || '')) EST.add(text); if (t.yours && /Measured\.$/.test(t.gain || '') && EST.has(text) && (d.late || up) && /^(Better|Stronger|A trade-off)/.test(t.yours)) ok('yours', text, t.yours + ', ' + t.gain);
  }
  /** The call in the box and the one over the same item on the page. Only where both are one of four plain words. */
  function same(text, v) {
    const box = document.querySelector('#craft .cr #item-text'), h = document.querySelector('#craft .cr #triage h3'); if (!box || !h || box.value.trim() !== String(text).trim()) return;
    const word = (t) => (/^vendor\b/i.test(t) ? 'vendor' : /^sell\b/i.test(t) ? 'sell' : /^(check (its )?price|look up its price)/i.test(t) ? 'check' : /^(craft\b|keep going)/i.test(t) ? 'craft' : ''), a = word(v.title || ''), b = word(h.textContent.trim()); if (!a || !b) return;
    if (a === b) ok('same', text, a); else bad('same', a + b, 'The box said \u201c' + v.title + '\u201d, the page \u201c' + h.textContent.trim() + '\u201d', ['The item', text]);
  }
  setInterval(() => { if (typeof CLIP !== 'undefined' && CLIP.on && CLIP.over) boxAsk().then((d) => boxGot(d)); }, 15000);   // its key is pressed at any time

  /* ---------- analyses, levelling plans, updates ---------- */
  function analysed({ doc, res }) {
    const A = res.analysis, X = A.detail || {}, p = obj(obj(doc.analysis).progress), e = obj(obj(p.early).plan).steps;
    if (Array.isArray(e) && p.by === 'app') { const got = arr(X.upgrades).filter((u) => /stacked in plan order/.test(u.evidence || '')).sort((a, b) => a.rank - b.rank).map((u) => u.upgrade), was = e.map((s) => s.n); if (was.join('\n') === got.join('\n')) ok('early', A.done_at, was.length + ' steps'); else bad('early', 'steps', 'The plan shown while analysing was not the one of the result', ['Shown', was.join('\n')], ['The result', got.join('\n')]); }
    const t = arr(A.track).slice(-1)[0]; if (!t || t.at !== A.done_at || !arr(t.took).length) return;
    ok('plan', t.at, t.took.map((x) => x.n).join(', ')); const r = t.took.find((x) => x.kind === 'rare' && arr(x.gave).some((g) => g != null)); if (r) ok('rare', t.at, r.n + ': said ' + (r.dps == null ? '?' : r.dps) + '% DPS, gave ' + (r.gave[0] == null ? '?' : r.gave[0]) + '%');
  }
  const mine = () => arr(rowsOf('uploads')).filter((c) => c && !c.sample).map((c) => c.id);
  function updating({ to }) { D.up = { from: VER, to, had: mine(), at: Date.now() }; save(); }
  function updateFailed({ why }) { if (/failed to fetch|networkerror|load failed/i.test(why || '')) return; D.up = null; if (!/could not reach|already have the latest/i.test(why || '')) bad('update', 'failed', 'The update did not install: ' + why); else save(); }
  /** The first start after the button was pressed. Once the characters are there. */
  function updated() {
    const u = D.up; if (!u || u.at > run || !Array.isArray(rowsOf('uploads'))) return; D.up = null; const gone = arr(u.had).filter((id) => !mine().includes(id));
    if (VER !== u.to) bad('update', 'old', 'Update was pressed for ' + u.to + ', and the app opened again as ' + VER); else if (gone.length) bad('update', 'lost', gone.length + ' of ' + u.had.length + ' characters were not there after the update to ' + VER); else ok('update', VER, u.from + ' to ' + VER);
  }
  /** Was a levelling plan followed? The tree of a character made since, of that Ascendancy, against the steps due by its level. Pure: test_seen.js. */
  function levelled(plan, level, nodes) {
    const N = new Set(nodes.map(Number)), from = plan.have ? plan.first : 1, had = new Set(arr(plan.have).map(Number)), acts = arr(plan.acts).filter((a) => a.act >= from && a.lvl <= level); if (!acts.length || level > arr(plan.acts).slice(-1)[0].lvl + 5) return null;
    const due = acts.flatMap((a) => a.tree.concat(a.ascend || [])).filter((s) => !had.has(Number(s.id))), missed = due.filter((s) => !N.has(Number(s.id))), all = new Set(arr(plan.acts).flatMap((a) => arr(a.small).concat(a.tree.concat(a.ascend || []).flatMap((s) => s.ids))).map(Number).concat([...had]));
    return { act: acts[acts.length - 1].act, level, due: due.length, done: due.length - missed.length, missed: missed.map((s) => s.name).slice(0, 12), other: [...N].filter((n) => !all.has(n)).length, kept: due.length >= 5 && (due.length - missed.length) / due.length >= 0.7 };
  }
  const readAt = new Map(); let looking = false;
  async function levels() {
    if (looking || typeof parseProfile !== 'function') return; looking = true;
    try {
      const todo = arr(rowsOf('uploads')).filter((c) => c && !c.sample && c.code && readAt.get(c.id) !== (c.code_at || c.added_at || '')); if (!todo.length) return;
      const doc = await (await userDoc('level_plans')).get(), plans = obj(obj(doc && doc.data).plans);
      for (const c of todo) {
        const at = c.code_at || c.added_at || ''; readAt.set(c.id, at); const mineOf = Object.keys(plans).filter((id) => plans[id] && plans[id].asc && c.asc === plans[id].asc && parseInt(id.slice(1), 36) < (Date.parse(at) || 0)); if (!mineOf.length) continue;
        const P = parseProfile(await decodeBuild(c.code)); mineOf.forEach((id) => { const r = P.level && levelled(plans[id], P.level, P.nodeIds); if (!r || (!r.kept && r.done < 3)) return; const t = plans[id].asc + ' with ' + plans[id].skill, k = id + r.level; D.lv = [Object.assign({ k, t, at: Date.now() }, r)].concat(D.lv.filter((x) => x.k !== k)).slice(0, 8); if (r.kept) ok('level', k, t + ', level ' + r.level + ': ' + r.done + ' of ' + r.due + ' steps'); else save(); });
      }
    } catch (e) { console.error('seen, levelling', e); } finally { looking = false; }
  }
  let soon = 0; dash.onData(() => { clearTimeout(soon); soon = setTimeout(() => { updated(); levels(); }, 3000); });

  /* ---------- something broke in the page itself ---------- */
  const broke = (m, where) => { m = String(m || ''); if (!m || /ResizeObserver|^Script error|fetch|network|abort|load failed|play\(\)|NotAllowed|clipboard/i.test(m)) return; bad('script', m.slice(0, 120), 'The page had an error: ' + m + (where ? ' (' + where + ')' : '')); };
  window.addEventListener('error', (e) => { if (e.message) broke(e.message, (String(e.filename || '').split('/').pop() || '') + ':' + e.lineno + ':' + e.colno); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; broke((r && r.message) || r, String((r && r.stack) || '').split('\n').slice(1, 2).join('').trim().replace(/https?:\/\/[^/]+\//, '').slice(0, 120)); });

  const ON = { pair, copy, listing, followed, goalbase, toast, analysed, updating, updateFailed, same: ({ text, v }) => same(text, v), weights: ({ id }) => ok('weights', id + Date.now()), levelplan: ({ plan }) => ok('levelplan', plan.asc + plan.skill + plan.made + Date.now(), plan.asc + ' with ' + plan.skill + (obj(plan.goal).checked ? ', checked against top players first' : '')) };
  let SX = null;   // the crafting page's memory, for what it settled of the unsure rules
  /** Every part of the app that can say something says it here. Never in the way: an error stays here. */
  window.appSaw = (what, o) => { try { if (o && o.S && o.E) SX = { S: o.S, E: o.E }; const r = ON[what] && (what === 'toast' ? toast(o.text, o.t) : ON[what](o)); if (r && r.catch) r.catch((e) => console.error('seen', what, e)); } catch (e) { console.error('seen', what, e); } };

  /* ---------- Settings, Seen while you play ---------- */
  const done = (id) => obj(D.ok[id]).n >= NEED.get(id), day = (t) => new Date(t).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' });
  /** The list as a chat reads it: docs/release-check.md says what to do with it. */
  function words() {
    const L = ['Exile Desk ' + VER + ', seen while playing. For Claude: docs/release-check.md, What the app saw by itself.', ''], rule = []; const line = ([id, n, t]) => { const o = obj(D.ok[id]); return '- ' + id + ': ' + t + (o.n ? ' (' + (o.n < n ? o.n + ' of ' + n + ' times' : o.n === 1 ? 'once' : o.n + ' times') + ', last ' + day(o.at) + ' on ' + o.ver + (o.note ? ', ' + o.note : '') + ')' : n > 1 ? ' (asks for ' + n + ')' : ''); };
    L.push('POSSIBLE FAULTS: ' + (D.bad.length || 'none')); D.bad.forEach((b) => { L.push('', '[' + b.id + '] ' + b.t + ' (' + (b.n > 1 ? b.n + ' times, last ' : '') + day(b.at) + ' on ' + b.ver + ')'); b.x.forEach(([n, s]) => L.push(n + ':', s)); });
    const some = DEF.filter((d) => !done(d[0]) && obj(D.ok[d[0]]).n); L.push('', 'SEEN TO WORK', ...DEF.filter((d) => done(d[0])).map(line), '', 'SEEN, NOT OFTEN ENOUGH TO RULE OUT LUCK', ...some.map(line), '', 'NOT SEEN YET', ...DEF.filter((d) => !obj(D.ok[d[0]]).n).map(line));
    if (D.lv.length) L.push('', 'LEVELLING PLANS AGAINST THE CHARACTER\u2019S OWN TREE', ...D.lv.map((x) => '- ' + x.t + ', level ' + x.level + ' (act ' + x.act + ' done): ' + x.done + ' of ' + x.due + ' steps taken, ' + x.other + ' passives the plan does not have' + (x.missed.length ? '. Not taken: ' + x.missed.join(', ') : '')));
    try { if (SX && window.craftLearn) window.craftLearn.state(SX.S, SX.E).forEach(({ r, x }) => { if (x) rule.push('- ' + r.q + ' ' + x.say); }); } catch (e) { /* the crafting page is not ready */ } if (rule.length) L.push('', 'UNSURE RULES OF CRAFTING', ...rule); return L.join('\n') + '\n';
  }
  { const at = document.getElementById('app-panel'); if (at) { const d = make('details', 'nj-panel nj-log'), s = make('summary', 'nj-log-sum'), i = make('i', 'sy sy-checks'), m = make('span', 'nj-log-meta'), b = make('div', 'nj-pb'); d.id = 'sec-seen'; d.hidden = true; i.setAttribute('aria-hidden', 'true'); m.dataset.draw = 'seen_sub'; b.dataset.draw = 'seen_list'; s.append(i, make('span', 'nj-log-title', 'Seen while you play'), ' ', m); d.append(s, b); at.after(d); show(); } }
  dash.draw('seen_sub', (el) => { const n = DEF.filter((d) => done(d[0])).length, k = D.bad.length; el.textContent = n + ' of ' + DEF.length + ' parts seen to work' + (k ? ', ' + k + ' to look at' : ''); });
  dash.draw('seen_list', (el) => {
    const b = make('button', 'pg-btn', 'Copy the list'), list = (t, L) => { if (!L.length) return []; const u = make('ul', 'sn-l'); L.forEach(([a, n]) => { const li = make('li', null, a); if (n) li.append(make('span', 'pg-note', n)); u.append(li); }); return [make('h3', 'pg-h3', t), u]; };
    b.type = 'button'; b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(words()); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Not copied'; } setTimeout(() => { b.textContent = 'Copy the list'; }, 2500); });
    const row = make('div', 'pg-btns'); row.append(b); const left = DEF.filter((d) => !done(d[0])).length;
    el.replaceChildren(make('p', 'pg-sub', 'The app notes this by itself. It stays on this PC. Paste the list in a chat with Claude when something looks wrong.'), row,
      ...list('To look at', D.bad.map((x) => [x.t, x.x.length ? 'The item is in the copied list.' : ''])), ...list('Seen to work', DEF.filter((d) => done(d[0])).map((d) => [d[2], ''])), ...(left ? [make('p', 'pg-note', left + (left === 1 ? ' part has' : ' parts have') + ' not come up often enough yet.')] : []));
  });
  window.SEEN = { DEF, words, levelled, state: () => D, clear: () => { D = { ok: {}, bad: [], lv: [], up: null }; save(); } };
})();
