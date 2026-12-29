// ----- Tap a game term to read what it means (28 Dec 2026). A mouse could already hover anything (more.js); a finger could not.
// The words are found in the text already on the page and underlined with the browser's highlight ranges, so no drawing has to know about
// it and nothing is added to the page. .nj-rm-g is left out: a phone gives a tap there to the link just under it. Once in each panel, never in a heading, a button, a link or anything that does something when pressed.
// [what to look for, title, explanation, not inside this, only inside this]. The first that matches at a place wins, so longer phrases come first. xw: a line more.js already has.
const xw = (k) => X_MAP.get(k)[2];
const GLOSS = [
  [/\bover-?capp?(?:ed)?\b|\b(?:over|above) the cap\b/i, 'Overcapped', 'Resistance above the most that counts, normally 75%. It is a buffer: when a curse or Exposure lowers your resistance, you stay at the cap.'],
  [/\b(?:under|short of|below|at) the cap\b|\bresistances? (?:is|are) capped\b|\bresistance cap\b/i, 'Resistance cap', 'The most resistance that counts, normally 75%. At the cap you take a quarter of that damage, so every percent short hurts.'],
  [/\bsheet DPS\b/i, TERMS.sheet[0], TERMS.sheet[1]], [/\bboss DPS\b/i, TERMS.boss[0], TERMS.boss[1]], [/\bDPS\b/, TERMS.dps[0], TERMS.dps[1]], [/\bEHP\b/, TERMS.ehp[0], TERMS.ehp[1]],
  [/\bSpirit\b/, TERMS.spirit[0], TERMS.spirit[1]], [/\benergy shield\b/i, TERMS.es[0], TERMS.es[1]], [/\bRunic Ward\b/i, TERMS.ward[0], TERMS.ward[1]], [/\bdiv\b/, TERMS.div[0], TERMS.div[1]],
  [/\btiers?(?: [1-9])?\b(?! ?\d)|\bT[1-9]\b/i, 'Tier', 'How good a mod\u2019s roll is. Tier 1 has the highest numbers, and higher tier numbers are weaker.', '#view-strats'],
  [/\bdesecrat(?:ed|e|es|ion|ing)\b/i, 'Desecrated', xw('desecrated')], [/\bfractur(?:ed|e|es|ing)\b/i, 'Fractured', xw('fractured')],
  [/\bsanctif(?:ied|y)\b/i, 'Sanctified', xw('sanctified')], [/\bcorrupt(?:ed|s|ion)?\b/i, 'Corrupted', xw('corrupted')],
  [/\bprefix(?:es)?\b/i, 'Prefix', xw('prefix')], [/\bsuffix(?:es)?\b/i, 'Suffix', xw('suffix')], [/\bimplicit\b/i, 'Implicit', xw('implicit')],
  [/\bitem level\b/i, 'Item level', 'Set by how hard the area was where the item dropped. A higher item level lets stronger mods roll on it.'],
  [/\bkeystones?\b/i, 'Keystone', xw('keystone')], [/\bnotables?\b/i, 'Notable', xw('notable')], [/\bweapon[- ]sets?\b/i, 'Weapon set', xw('weapon set 1')],
  [/\bLineage\b/, 'Lineage support', 'Rare, named support gems with stronger effects than ordinary ones. The best of them cost a lot.'],
  [/\bstun threshold\b/i, 'Stun threshold', 'How hard a hit has to be to stun you. Higher is safer.'],
  [/\bExposure\b/, 'Exposure', 'A debuff that lowers a target\u2019s fire, cold and lightning resistance, so those hits land harder.'],
  [/\bShock(?:ed)?\b/, 'Shock', 'An ailment from lightning damage. A shocked target takes more damage from every hit.'],
  [/\bElemental Ailments?\b|\bailments?\b/i, 'Ailments', 'Effects that come with damage: bleeding, poison, ignite, chill, freeze, shock and electrocute.'],
  [/\bleech(?:es|ed)?\b/i, 'Leech', 'Gives back life, mana or energy shield from the damage of your hits, over one second.'],
  [/\bpenetrat(?:es|ion|ing|e)\b/i, 'Penetration', 'Your hits ignore part of the target\u2019s resistance.'],
  [/\bdeflect(?:s|ed|ion)?\b/i, 'Deflection', 'A chance to take a hit at less than full strength. Evasion avoids the hit altogether.'],
  [/\bpinnacle boss(?:es)?\b/i, 'Pinnacle boss', 'One of the hardest bosses, at the end of the game. Boss figures here are for a boss like that.'],
  [/\bcharms?\b/i, 'Charm', 'A small item on your belt that goes off by itself when its danger comes, such as being frozen or stunned.'],
  [/\bOmens? of (?:the )?[A-Z][a-z]+(?: [A-Z][a-z]+)*|\b[Oo]mens?\b/, 'Omen', xw('omens')],
  [/\bsoul cores?\b/i, 'Soul Core', 'Goes into an item\u2019s socket for a bonus, as a rune does.'], [/\brunes?\b/i, 'Rune', 'Goes into an item\u2019s socket for a bonus. The bonus depends on the kind of item.'],
  [/\bwaystones?\b/i, 'Waystone', xw('waystone')], [/\btablets?\b/i, 'Tablet', xw('tablet')],
  // on the item card only: these words are all over the page
  [/\bQuality\b/, 'Quality', 'Raises what the item is for: damage on a weapon, defences on armour, some mods on a ring or amulet. Normally up to 20%.', '', '.nj-tbody'],
  [/(?<!Body )\bArmour\b/, 'Armour', 'Lowers the physical damage you take from hits. It works best against many small hits.', '', '.nj-tbody'],
  [/\bEvasion(?: Rating)?\b/, 'Evasion', 'A chance for enemy hits to miss you altogether.', '', '.nj-tbody'],
  [/\bAccuracy(?: Rating)?\b/, 'Accuracy', 'How often your attacks land. It drops the further away the target is.', '', '.nj-tbody'],
  [/\bRage\b/, 'Rage', 'Built up by hitting. Each point gives 1% more attack damage, and it drains when you stop.', '', '.nj-tbody'],
  [/\bElemental Damage\b/, 'Elemental damage', 'Fire, cold and lightning damage.', '', '.nj-tbody'],
  [/\bPath of Building\b/, 'Path of Building', 'A free program that works out a build\u2019s numbers. The code you paste here comes from it.']
];
const GL_ANY = new RegExp(GLOSS.map((g) => '(' + g[0].source + ')').join('|'), 'gi');
const GL_NOT = 'button, a, summary, label, input, textarea, select, option, svg, h1, h2, h3, h4, th, dt, dl, pre, code, kbd, [role=button], [role=tab], [role=dialog], .term, .term-pop, .tour, .nj-nav, .nj-cards, .nj-name, .nj-rm-g, .gm-tag, .nj-th, .pt';
let glAt = [], glT = 0;   // glAt: [{ range, g }], what is underlined now
const glOn = () => settingsNow().terms !== 'off';
function glScan() {
  glT = 0; glAt = [];
  const view = document.querySelector('.nj-view.on');
  if (view && glOn()) {
    const seen = new Map(), w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue, el = n.parentElement; if (t.length < 3 || !el) continue;
      GL_ANY.lastIndex = 0; let m, ok = null, panel;
      while ((m = GL_ANY.exec(t))) {
        const i = m.slice(1).findIndex((x) => x != null), g = GLOSS[i]; if (!g || !new RegExp('^(?:' + g[0].source + ')', g[0].flags).test(t.slice(m.index)) || (g[3] && el.closest(g[3])) || (g[4] && !el.closest(g[4]))) continue;
        if (ok === null) { ok = !el.closest(GL_NOT) && el.checkVisibility() && getComputedStyle(el).cursor !== 'pointer'; panel = el.closest('.nj-panel') || view; if (!seen.has(panel)) seen.set(panel, new Set()); }
        if (!ok) break; const S = seen.get(panel); if (S.has(g[1])) continue; S.add(g[1]);
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); glAt.push({ range: r, g });
      }
    }
  }
  if (window.Highlight && window.CSS && CSS.highlights) { if (glAt.length) CSS.highlights.set('gloss', new Highlight(...glAt.map((x) => x.range))); else CSS.highlights.delete('gloss'); }
}
function glSoon() { if (!glT) glT = setTimeout(glScan, 250); }
// the underlined word at a point, with some room around it for a finger; the nearest one when two are close
function glHit(x, y, pad) {
  let best = null, far = 1e9;
  glAt.forEach((a) => { for (const r of a.range.getClientRects()) { const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom); if (dx <= pad && dy <= pad && dx + dy < far) { far = dx + dy; best = { g: a.g, r, t: a.range.toString() }; } } });
  return best;
}
document.addEventListener('click', (e) => {
  if (e.detail === 0 || !e.target.closest || !e.target.closest('.nj-view.on') || e.target.closest(GL_NOT)) return;   // a real press, not one a script or a key made
  if (String(getSelection() || '')) return;   // selecting text is not asking about it
  const h = glHit(e.clientX, e.clientY, e.pointerType === 'mouse' ? 1 : 12); if (!h) return;
  e.stopPropagation(); xHide(); xLoad();
  const f = h.g[1] === 'Omen' && / of /.test(h.t) && xFind(h.t), def = f ? [0, f[0], f[2]] : h.g;   // a named omen: what that one does
  const same = termAt && termAt.def && termAt.def[1] === def[1] && termAt.x === h.r.left; termAt = same ? null : { def, x: h.r.left, y: h.r.bottom + 6, at: Date.now() }; dash.draw('term_pop');
}, true);
new MutationObserver(glSoon).observe(document.querySelector('.pg') || document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
document.querySelectorAll('#set-terms').forEach((el) => el.addEventListener('change', () => saveSettings({ terms: el.checked ? null : 'off' }).then(glSoon)));
dash.onData(() => { document.querySelectorAll('#set-terms').forEach((el) => { el.checked = glOn(); }); glSoon(); });
glSoon();
