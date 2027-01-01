/* quick.js: the quick result, worked out in the page from the build code alone, with no Claude and no Path of Building run.
   Two uses: quickPanel shows it for a character with no analysis yet (the app and the live dashboard), and runBasic saves it as the
   character's first analysis (the Windows app only). In the code it is called basic; players read "quick result".
   It reads the numbers Path of Building already wrote into the exported build (its <PlayerStat> lines: DPS, life,
   resistances, max hits, Spirit...), the gear, gems and passives, and checks them against fixed rules:
   resistance caps, attribute requirements, Spirit, mana sustain, empty slots, gem levels, movement speed.
   Upgrades are rule-based trade searches capped by the player's divine budget. Nothing is measured: the deep analysis
   (the player's own Claude with the analysis kit) runs the build through Path of Building and poe2brain for that.
   The result is written in the same shape the deep analysis writes (analysis/references/detail-schema.md), so every
   tab of the character page fills in. It is marked basic: true. */
(function () {
  'use strict';
  const num = (v) => { const n = Number(v); return isFinite(n) ? n : null; };
  const r0 = (v) => (v == null ? null : Math.round(v));
  const fmt = (v) => (v == null ? '?' : Math.round(v).toLocaleString('en-US'));
  const ELEM = ['Fire', 'Cold', 'Lightning'];
  const SLOT_CAT = {
    'Helmet': 'armour.helmet', 'Body Armour': 'armour.chest', 'Gloves': 'armour.gloves', 'Boots': 'armour.boots', 'Belt': 'accessory.belt',
    'Amulet': 'accessory.amulet', 'Ring 1': 'accessory.ring', 'Ring 2': 'accessory.ring', 'Ring 3': 'accessory.ring',
  };
  const ARMOUR_SLOTS = ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2'];
  const TRADE = 'https://www.pathofexile.com/trade2/search/poe2/';
  const PSEUDO = {
    Fire: 'pseudo.pseudo_total_fire_resistance', Cold: 'pseudo.pseudo_total_cold_resistance', Lightning: 'pseudo.pseudo_total_lightning_resistance',
    Chaos: 'pseudo.pseudo_total_chaos_resistance', life: 'pseudo.pseudo_total_life', ele: 'pseudo.pseudo_total_elemental_resistance',
    ms: 'explicit.stat_2250533757', spirit: 'explicit.stat_3981240776',
  };

  function readXml(xml) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const S = {};
    doc.querySelectorAll('Build > PlayerStat').forEach((p) => { const v = num(p.getAttribute('value')); if (v != null) S[p.getAttribute('stat')] = v; });
    const tree = doc.querySelector('Tree');
    const specs = tree ? Array.from(tree.querySelectorAll(':scope > Spec')) : [];
    const spec = specs[(parseInt(tree && tree.getAttribute('activeSpec'), 10) || 1) - 1] || specs[0];
    const sets = {};
    if (spec) [1, 2, 3].forEach((n) => { const w = spec.querySelector(':scope > WeaponSet' + n); if (w && w.getAttribute('nodes')) sets['set' + n] = w.getAttribute('nodes').split(',').filter(Boolean); });
    // skill groups with their enabled flag and gem levels (parseProfile drops these)
    const groups = [];
    const skills = doc.querySelector('Skills');
    if (skills) {
      const ss = Array.from(skills.querySelectorAll(':scope > SkillSet'));
      const active = ss.find((s) => s.getAttribute('id') === skills.getAttribute('activeSkillSet')) || ss[0] || skills;
      Array.from(active.querySelectorAll(':scope > Skill')).forEach((s) => {
        const gems = Array.from(s.querySelectorAll(':scope > Gem')).map((g) => ({
          name: g.getAttribute('nameSpec') || '', level: Math.max(1, (parseInt(g.getAttribute('level'), 10) || 1) + (parseInt(g.getAttribute('corruptLevel'), 10) || 0)), quality: parseInt(g.getAttribute('quality'), 10) || 0,
          enabled: g.getAttribute('enabled') !== 'false', support: /Support/.test(g.getAttribute('gemId') || '') || /^Support/.test(g.getAttribute('skillId') || ''),
        })).filter((g) => g.name);
        if (gems.length) groups.push({ enabled: s.getAttribute('enabled') !== 'false', slot: s.getAttribute('slot') || '', source: s.getAttribute('source') || '', gems });
      });
    }
    const attr = {}, over = spec && spec.querySelector(':scope > Overrides > AttributeOverride');   // which attribute each passive gives
    if (over) [['str', 'Str'], ['dex', 'Dex'], ['int', 'Int']].forEach(([k, a]) => (over.getAttribute(k + 'Nodes') || '').split(',').forEach((n) => { if (n) attr[n] = a; }));
    return { S, sets, groups, attr };
  }

  function tradeUrl(league, category, filters, capDiv, rarity) {
    const q = {
      query: {
        status: { option: 'securable' },
        stats: [{ type: 'and', filters: filters.filter((f) => f.id).map((f) => ({ id: f.id, value: f.min != null ? { min: Math.round(f.min) } : {}, disabled: false })) }],
        filters: {
          type_filters: { filters: Object.assign({ category: { option: category } }, rarity ? { rarity: { option: rarity } } : {}) },
          trade_filters: { filters: capDiv ? { price: { max: Math.max(1, Math.round(capDiv)), option: 'divine' } } : {} },
        },
      },
      sort: { price: 'asc' },
    };
    return TRADE + encodeURIComponent(league || 'Standard') + '?q=' + encodeURIComponent(JSON.stringify(q));
  }
  const hasLine = (it, rx) => !!(it && (it.mods || []).some((m) => rx.test(m)));
  const resOn = (it, el) => {
    let t = 0;
    (it && it.mods || []).forEach((m) => {
      const x = new RegExp('([+-]?\\d+)%\\s+to\\s+(?:all\\s+Elemental|[A-Za-z ,and]*\\b' + el + ')\\s+Resistances?', 'i').exec(m);
      if (x) t += Number(x[1]);
    });
    return t;
  };

  function dataRows(id) { try { const d = dash.data(id); return d.status === 'ok' ? d.data : null; } catch (e) { return null; } }

  /* The game's own export switches every campaign quest reward off, so its Spirit and resistances read too low (seen 24 Dec 2026:
     13 Spirit for a character with 113). From level 65 the campaign is done, so the fixed rewards the file has off are added
     back, and only where a total falls short: one that is already fine may have them counted another way. */
  const CAMPAIGN = [['Beira', 'Cold', 10], ['King In The Mists', 'Spirit', 30], ['Sisters of Garukhan Shrine', 'Lightning', 10], ['Ignagduk', 'Spirit', 30], ['Blackjaw', 'Fire', 10], ['Lythara', 'Spirit', 40]];
  function addCampaign(S, xml, level) {
    if (level < 65) return [];
    const off = (who) => (xml.match(/<Input\b[^>]*>/g) || []).some((t) => /name="quest/.test(t) && t.indexOf(who + '"') > 0 && /boolean="false"/.test(t)), used = [];
    CAMPAIGN.forEach(([who, what, n]) => {
      if (!off(who)) return;
      if (what === 'Spirit') { if (!(num(S.SpiritUnreserved) < 0) && !used.some((u) => /Spirit/.test(u))) return; if (num(S.Spirit) == null || num(S.SpiritUnreserved) == null) return; S.Spirit = num(S.Spirit) + n; S.SpiritUnreserved = num(S.SpiritUnreserved) + n; }
      else { const k = what + 'Resist', v = num(S[k]); if (v == null || v >= 75) return; S[k] = Math.min(75, v + n); if (v + n > 75) S[k + 'OverCap'] = v + n - 75; }
      used.push('+' + n + (what === 'Spirit' ? ' Spirit' : '% ' + what.toLowerCase() + ' resistance'));
    });
    return used;
  }

  /* Passives the player marked on the tree as taken or not (tree.js, marks), for a code that differs from the game: they change which
     passives are listed, the points and the attributes. Damage, life and the rest stay as the export saved them, and the page says so. */
  function addMarks(row, X, ids) {
    const m = marksOf(row), out = { ids, add: [], drop: {}, marks: null, moved: {} };
    if (!Object.keys(m.have).length && !m.gone.length) return out;
    const L = new Set(ids), setOf = (n) => ['set1', 'set2', 'set3'].findIndex((k) => (X.sets[k] || []).indexOf(n) >= 0) + 1;
    const give = (a, n) => { if (a && X.S[a] != null) { X.S[a] += n; out.moved[a] = (out.moved[a] || 0) + n; } };
    m.gone.concat(Object.keys(m.have).map(Number)).forEach((i) => {
      const n = String(i), on = m.have[i] != null, was = L.has(n) ? setOf(n) : null;
      if (on ? was === m.have[i] : was === null) return;
      if (was !== null) { out.drop[n] = was; L.delete(n); Object.keys(X.sets).forEach((k) => { X.sets[k] = X.sets[k].filter((x) => x !== n); }); if (!on) give(X.attr[n], -5); }
      if (on) { out.add.push(i); L.add(n); if (m.have[i]) { const k = 'set' + m.have[i]; X.sets[k] = (X.sets[k] || []).concat([n]); } if (was === null) give(m.attr[i], 5); }
    });
    out.ids = Array.from(L); out.marks = { have: m.have, gone: m.gone, attr: m.attr };
    return out;
  }

  /* the analysis itself: row = the character's saved document, xml = its build. Returns the analysis object. */
  function basicAnalysis(row, xml, P, opts) {
    opts = opts || {};
    const X = readXml(xml), S = X.S;
    const gemsDb = opts.gems || {};
    const prices = opts.prices || {};
    const league = prices.league || 'Standard';
    const budget = opts.budget || null;
    const focus = opts.focus === 'boss' ? 'boss' : 'map'; // both counts as mapping here: movement speed still matters
    const level = P.level || num(S.Level) || 1;
    const name = row.name || 'This character';
    const hasStats = Object.keys(S).length > 5;
    const MK = addMarks(row, X, (P.nodeIds || []).map(String));
    const campaign = hasStats ? addCampaign(S, xml, level) : [];

    /* ---------- numbers ---------- */
    const sheet = num(S.CombinedDPS) || num(S.FullDPS) || num(S.TotalDPS) || null;
    const spiritTotal = num(S.Spirit), spiritFree = num(S.SpiritUnreserved);
    const kpis = {
      sheet_dps: r0(sheet), sustainable_dps: r0(sheet), inflation_pct: 0,
      life: r0(num(S.Life)), es: r0(num(S.EnergyShield)), ehp: r0(num(S.TotalEHP)),
      evade: num(S.EvadeChance), deflect: num(S.DeflectChance), armour: r0(num(S.Armour)), evasion: r0(num(S.Evasion)),
      phys_reduction: num(S.PhysicalDamageReduction), move_pct: S.EffectiveMovementSpeedMod != null ? Math.round((S.EffectiveMovementSpeedMod - 1) * 1000) / 10 : null,
      attacks_per_s: S.Speed != null ? Math.round(S.Speed * 100) / 100 : null, crit_chance: num(S.CritChance), crit_multi: S.CritMultiplier != null ? Math.round(S.CritMultiplier * 100) : null,
      spirit_total: r0(spiritTotal), spirit_reserved: spiritTotal != null && spiritFree != null ? r0(spiritTotal - spiritFree) : null, spirit_unreserved: r0(spiritFree),
      mana_regen: num(S.ManaRegenRecovery), mana_cost_per_s: num(S.ManaPerSecondCost),
      points_allocated: null, points_expected: null,
    };
    const defence = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'].map((t) => ({ type: t, max_hit: r0(num(S[t + 'MaximumHitTaken'])) })).filter((d) => d.max_hit != null);

    /* ---------- passives: ascendancy nodes are not part of the point pool ---------- */
    let ascIds = new Set();
    const asc = dataRows('asctrees');
    if (Array.isArray(asc)) asc.forEach((r) => { if (r && r.id != null) ascIds.add(String(r.id)); });
    const tm = dataRows('treemap');
    const isStart = new Set();
    if (Array.isArray(tm)) tm.forEach((r) => { if (r && Number(r.asc) === 1) ascIds.add(String(r.id)); if (r && /start/i.test(String(r.kind || r.type || ''))) isStart.add(String(r.id)); });
    const onMap = Array.isArray(tm) && tm.length ? new Set(tm.map((r) => String(r.id))) : null;   // quest rewards are in the code as passives, cost no point and are not on the map
    const nodeIds = MK.ids;
    const setN = Object.values(X.sets).map((l) => l.length);   // a point spent in one weapon set is there for the others too: only the fullest set costs points
    const mainPts = nodeIds.filter((n) => !ascIds.has(n) && !isStart.has(n) && (!onMap || onMap.has(n))).length - setN.reduce((a, b) => a + b, 0) + Math.max(0, ...setN);
    const ascPts = nodeIds.filter((n) => ascIds.has(n)).length;
    kpis.points_allocated = mainPts;
    kpis.points_expected = Math.max(0, level - 1) + 24;
    const setPts = Object.keys(X.sets).map((k) => k.replace('set', 'Weapon set ') + ': ' + X.sets[k].length).join(', ');

    /* ---------- checks ---------- */
    const checks = [], risks = [], findings = [];
    const res = {};
    ELEM.concat('Chaos').forEach((el) => {
      const v = num(S[el + 'Resist']), over = num(S[el + 'ResistOverCap']) || 0;
      if (v == null) return;
      res[el] = v;
      const capped = v >= 75;
      const st = el === 'Chaos' ? (v >= 75 ? 'ok' : v > 0 ? 'info' : 'warn') : capped ? 'ok' : v >= 60 ? 'warn' : 'bad';
      checks.push({ check: el + ' resistance', area: 'Resistances', value: v, target: 75, unit: '%', status: st,
        note: capped ? (over > 0 ? over + '% over the cap: a buffer against curses and exposure, which is good.' : 'Capped.') : (75 - v) + '% short of the cap.' });
    });
    const eleGaps = ELEM.filter((el) => res[el] != null && res[el] < 75).map((el) => ({ el, gap: 75 - res[el] }));
    eleGaps.forEach((g) => { if (g.gap >= 15) risks.push({ severity: g.gap >= 30 ? 'critical' : 'high', title: g.el + ' resistance is ' + res[g.el] + '%', summary: 'Every ' + g.el.toLowerCase() + ' hit lands ' + g.gap + '% harder than on a capped character.', mitigation: 'Get ' + g.gap + '% more ' + g.el.toLowerCase() + ' resistance from gear or runes before raising damage.' }); });
    if (res.Chaos != null && res.Chaos <= 0) risks.push({ severity: 'medium', title: 'Chaos resistance is ' + res.Chaos + '%', summary: 'Chaos damage takes the full hit or more.', mitigation: 'Pick up chaos resistance on rings, amulet or belt when it costs nothing else.' });

    ['Str', 'Dex', 'Int'].forEach((a) => {
      const have = num(S[a]), need = num(S['Req' + a]);
      if (have == null || need == null || need <= 0) return;
      const ok = have >= need;
      checks.push({ check: { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' }[a], area: 'Attributes', value: have, target: need, unit: '', status: ok ? 'ok' : 'bad', note: ok ? 'Meets every requirement (' + (have - need) + ' spare).' : (need - have) + ' short: a gem or item that needs it may not work in game.' });
      if (!ok) risks.push({ severity: 'high', title: 'Not enough ' + { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' }[a], summary: 'Path of Building shows ' + have + ' of the ' + need + ' needed.', mitigation: 'Take an attribute passive on the way, or an item line with it. If the need comes from a weapon set you rarely use, check that set alone.' });
    });
    if (spiritTotal != null && spiritFree != null) {
      const over = spiritFree < 0;
      checks.push({ check: 'Spirit', area: 'Skills', value: spiritTotal - spiritFree, target: spiritTotal, unit: '', status: over ? 'bad' : 'ok', note: over ? 'Reserving ' + (-spiritFree) + ' more Spirit than you have: some buffs cannot be on at once.' : spiritFree + ' Spirit free.' });
      if (over) risks.push({ severity: 'high', title: 'Spirit over-reserved by ' + (-spiritFree), summary: 'Path of Building counts every buff as on, but in game the last one will not start.', mitigation: 'Switch off a buff (the Skills tab lists their costs) or get more Spirit.' });
    }
    const mcost = num(S.ManaPerSecondCost), mregen = num(S.ManaRegenRecovery), mleech = num(S.ManaLeechGainRate) || 0;
    if (mcost && mcost > 0 && !num(S.LifeCost)) {
      const ok = (mregen || 0) + mleech >= mcost * 0.6;
      checks.push({ check: 'Mana sustain', area: 'Resources', value: Math.round(((mregen || 0) + mleech) * 10) / 10, target: Math.round(mcost * 10) / 10, unit: '/s', status: ok ? 'ok' : 'warn', note: ok ? 'Regeneration and leech cover most of the cost while attacking.' : 'The main skill costs ' + fmt(mcost) + ' mana a second against ' + fmt((mregen || 0) + mleech) + ' recovered: long fights need flasks, leech or more regeneration.' });
    }
    if (kpis.move_pct != null) checks.push({ check: 'Movement speed', area: 'Mobility', value: kpis.move_pct, target: 25, unit: '%', status: kpis.move_pct >= 25 ? 'ok' : 'info', note: kpis.move_pct >= 25 ? 'Good for mapping.' : 'Boots with 25% or more help mapping most.' });
    const phys = num(S.PhysicalMaximumHitTaken);
    if (phys != null) {
      const want = level >= 90 ? 5000 : level >= 75 ? 3500 : 2000;
      checks.push({ check: 'Largest physical hit', area: 'Defence', value: r0(phys), target: want, unit: '', status: phys >= want ? 'ok' : 'warn', note: phys >= want ? 'A reasonable buffer for this level.' : 'Below a rough ' + fmt(want) + ' guide for level ' + level + ': big slams can one-shot.' });
      if (phys < want * 0.7) risks.push({ severity: 'medium', title: 'Low physical max hit (' + fmt(phys) + ')', summary: 'Boss slams are mostly physical.', mitigation: 'More life or energy shield, armour, or physical damage reduction.' });
    }

    /* ---------- gear ---------- */
    const items = P.items || {};
    const empty = ARMOUR_SLOTS.filter((s) => !items[s] && !(s === 'Ring 2' && false));
    if (empty.length) checks.push({ check: 'Empty gear slots', area: 'Gear', value: empty.length, target: 0, unit: '', status: 'warn', note: empty.join(', ') });
    const charms = Object.keys(items).filter((s) => /^Charm/.test(s)), flasks = Object.keys(items).filter((s) => /^Flask/.test(s));

    /* ---------- skills and Spirit ---------- */
    const spiritOf = (g) => { const d = gemsDb[g.name]; if (!d || !d.sp) return 0; return d.sp[Math.min(d.sp.length, Math.max(1, g.level)) - 1] || d.sp[d.sp.length - 1] || 0; };
    const skills = [], byName = {};
    X.groups.forEach((grp) => {
      const act = grp.gems.filter((g) => !g.support), sup = grp.gems.filter((g) => g.support);
      act.forEach((g) => {
        const d = gemsDb[g.name] || {};
        const cost = spiritOf(g);
        const buff = !!d.buff || (cost > 0 && !d.minion);
        const on = grp.enabled && g.enabled;
        // an item-granted skill shows up as its own group too: one row per skill, supports combined
        const seen = byName[g.name];
        if (seen) {
          sup.forEach((s) => { if (seen._sup.indexOf(s.name) < 0) seen._sup.push(s.name); });
          seen.supports = seen._sup.join(', ');
          if (on && seen.verdict === 'Off') { seen.verdict = 'Keep'; seen.spirit_now = seen.spirit_rec = seen.spirit_cost; seen.buff_off = false; }
          if (grp.source) seen._item = true;
          return;
        }
        const row = {
          skill: g.name, kind: d.minion ? 'Minion' : buff ? 'Buff' : (d.tags || []).indexOf('spell') >= 0 ? 'Spell' : (d.tags || []).indexOf('attack') >= 0 ? 'Attack' : 'Skill',
          supports: sup.map((s) => s.name).join(', '), spirit_cost: cost, spirit_now: on ? cost : 0, spirit_rec: on ? cost : 0,
          verdict: on ? 'Keep' : 'Off', note: '', level: g.level, buff_off: !on && buff, _buff: buff, _sup: sup.map((s) => s.name), _item: !!grp.source,
        };
        byName[g.name] = row; skills.push(row);
      });
    });
    // the gem table gives base costs; Path of Building's total includes reservation modifiers, so scale to it
    const sumNow = skills.reduce((a, s) => a + s.spirit_now, 0);
    const pobReserved = spiritTotal != null && spiritFree != null ? spiritTotal - spiritFree : null;
    let scaled = false;
    if (pobReserved != null && sumNow > 0 && Math.abs(pobReserved - sumNow) > 2) {
      const f = pobReserved / sumNow; scaled = true;
      skills.forEach((s) => { if (s.spirit_cost) { s.spirit_cost = Math.round(s.spirit_cost * f); if (s.spirit_now) s.spirit_now = s.spirit_rec = s.spirit_cost; } });
    }
    // over-reserved: the buffs to switch off, the set that frees enough Spirit for the least (fewest buffs on a tie)
    if (spiritFree != null && spiritFree < 0) {
      const need = -spiritFree;
      const bufs = skills.filter((s) => s._buff && s.spirit_now > 0).slice(0, 12);
      let best = null;
      for (let m = 1; m < (1 << bufs.length); m++) {
        let sum = 0, n = 0; const pick = [];
        bufs.forEach((s, i) => { if (m & (1 << i)) { sum += s.spirit_now; n++; pick.push(s); } });
        if (sum >= need && (!best || sum < best.sum || (sum === best.sum && n < best.n))) best = { sum, n, pick };
      }
      (best ? best.pick : []).forEach((s) => { s.verdict = 'Drop'; s.spirit_rec = 0; s.note = 'Switch off to fit your ' + fmt(spiritTotal) + ' Spirit (frees ' + s.spirit_now + ').'; });
    }
    const mainGrp = (P.groups || []).find((g) => g.main);
    const mainName = mainGrp && mainGrp.active[0] ? mainGrp.active[0].name : '';
    skills.forEach((s) => {
      if (!s.note) {
        if (s._buff) s.note = s.verdict === 'Off' ? 'Switched off in the build.' : 'Costs ' + s.spirit_cost + ' of your ' + fmt(spiritTotal) + ' Spirit' + (scaled ? ' (scaled to Path of Building\u2019s total)' : '') + '.';
        else if (s.skill === mainName && s.level && level >= 80 && s.level < 18) s.note = 'Gem level ' + s.level + ' is low for your main skill at character level ' + level + '.';
        else if (s._item) s.note = 'Granted by an item.';
      }
      delete s._buff; delete s._sup; delete s._item;
    });
    const supports = mainGrp ? mainGrp.supports.map((s) => ({ name: s.name, contribution_pct: null, note: 'Not measured in the quick result.' })) : [];
    // the support table: plain rows rather than "no change in PoB", which the basic check did not test
    const gemRows = mainGrp ? mainGrp.supports.map((s, i) => ({
      order: i + 1, action: 'Keep', skill: s.name, now: 'Support on ' + mainName, advice: 'Its share of the damage is measured by the deep analysis.',
      gain_map: null, gain_boss: null, gain_ehp: null, evidence: 'Not measured in the quick result', link_label: null, link_url: null,
    })) : [];

    /* ---------- upgrades (rule-based) ---------- */
    const ups = [];
    const capFor = (share) => (budget ? Math.max(1, Math.round(budget * share)) : null);
    const capTxt = (c) => (c ? 'capped at ' + c + ' div' : 'no budget set, so no price cap');
    const lifeOk = (it) => hasLine(it, /to maximum (Life|Energy Shield)/i);
    // 1. Spirit
    const dropped = skills.filter((s) => s.verdict === 'Drop');
    if (dropped.length) ups.push({ upgrade: 'Switch off ' + dropped.map((s) => s.skill).join(' and '), slot: 'Skill gems', cost: 'Spirit', gain_dps: '\u2014', gain_ehp: '\u2014', evidence: 'Spirit total and reserved from the build', do_now: true,
      detail: 'Your buffs reserve ' + (-spiritFree) + ' more Spirit than the ' + fmt(spiritTotal) + ' you have, so in game one of them will not start.', why: 'Path of Building counts them all as on, so the sheet DPS assumes a buff you cannot run.', tradeoff: 'You lose that buff\u2019s effect until you find more Spirit (a body armour, amulet or sceptre line).', fits: 'both', links: [] });
    // 2. Elemental resistance gaps: the slot with the least resistance on it, searched for the missing amount and life
    eleGaps.sort((a, b) => b.gap - a.gap).forEach((g, i) => {
      const slot = ARMOUR_SLOTS.filter((s) => SLOT_CAT[s] && s !== 'Body Armour').map((s) => ({ s, r: resOn(items[s], g.el), life: lifeOk(items[s]), has: !!items[s] }))
        .sort((a, b) => (a.has - b.has) || (a.r - b.r) || (a.life - b.life))[0];
      if (!slot) return;
      const cap = capFor(0.25);
      const need = Math.min(45, g.gap + (slot.r > 0 ? slot.r : 0));
      ups.push({ upgrade: (slot.has ? 'Replace ' + slot.s.toLowerCase() : 'Fill the ' + slot.s.toLowerCase() + ' slot') + ' for ' + g.gap + '% ' + g.el.toLowerCase() + ' resistance', slot: slot.s, cost: 'Gear',
        gain_dps: '\u2014', gain_ehp: 'caps ' + g.el.toLowerCase(), evidence: 'Resistance from the build; rule-based search', do_now: i === 0,
        detail: (slot.has ? 'The current ' + slot.s.toLowerCase() + ' carries ' + (slot.r || 'no') + (slot.r ? '%' : '') + ' ' + g.el.toLowerCase() + ' resistance. ' : '') + 'The search asks for ' + need + '% ' + g.el.toLowerCase() + ' resistance' + (slot.life ? ' and keeps life' : ' and life') + ', ' + capTxt(cap) + ', cheapest first.',
        why: 'Uncapped resistance is the cheapest defence there is: each missing percent is more damage taken from every hit of that element.', tradeoff: 'Check the replacement keeps the attributes and Spirit lines the old item gave, or another check turns red.', fits: 'both',
        links: [{ label: need + '% ' + g.el.toLowerCase() + ' res + life', url: tradeUrl(league, SLOT_CAT[slot.s], [{ id: PSEUDO[g.el], min: need }, { id: PSEUDO.life, min: Math.min(90, 30 + level / 2) }], cap) }] });
    });
    // 3. Empty slots
    empty.filter((s) => !ups.some((u) => u.slot === s)).forEach((s) => {
      const cap = capFor(0.15);
      ups.push({ upgrade: 'Fill the empty ' + s.toLowerCase() + ' slot', slot: s, cost: 'Gear', gain_dps: '\u2014', gain_ehp: '\u2014', evidence: 'Gear slots in the build', do_now: true,
        detail: 'Nothing is equipped there. The search asks for life and elemental resistance, ' + capTxt(cap) + '.', why: 'An empty slot is free stats left on the table.', tradeoff: 'None: any decent rare is better than nothing.', fits: 'both',
        links: SLOT_CAT[s] ? [{ label: 'Life + resistances', url: tradeUrl(league, SLOT_CAT[s], [{ id: PSEUDO.life, min: 40 }, { id: PSEUDO.ele, min: 40 }], cap) }] : [] });
    });
    // 4. Low movement speed
    if (kpis.move_pct != null && kpis.move_pct < 25 && items.Boots && !hasLine(items.Boots, /movement speed/i)) {
      const cap = capFor(0.2);
      ups.push({ upgrade: 'Boots with movement speed', slot: 'Boots', cost: 'Gear', gain_dps: '\u2014', gain_ehp: '\u2014', evidence: 'Movement speed from the build', do_now: focus === 'map',
        detail: 'Your boots have no movement speed line. The search asks for 25% movement speed and resistance, ' + capTxt(cap) + '.', why: 'Mapping speed is mostly how fast you move between packs.', tradeoff: 'Keep the resistances the old boots gave, or a resistance check turns red.', fits: 'map',
        links: [{ label: '25% movement speed + res', url: tradeUrl(league, 'armour.boots', [{ id: PSEUDO.ms, min: 25 }, { id: PSEUDO.ele, min: 30 }], cap) }] });
    }
    // 5. Life on gear: armour slots without a life or energy shield line
    const noLife = ARMOUR_SLOTS.filter((s) => items[s] && !lifeOk(items[s]) && !/unique/.test(items[s].rarity) && !ups.some((u) => u.slot === s));
    if (noLife.length && (phys == null || phys < (level >= 90 ? 6000 : 4000))) {
      const s = noLife[0], cap = capFor(0.2);
      ups.push({ upgrade: 'Life on your ' + s.toLowerCase(), slot: s, cost: 'Gear', gain_dps: '\u2014', gain_ehp: 'more life', evidence: 'Item lines in the build', do_now: false,
        detail: noLife.join(', ') + ' have no life or energy shield line. The search starts with the ' + s.toLowerCase() + ', asking for life and resistance, ' + capTxt(cap) + '.', why: 'Raising the life pool raises every max hit at once.', tradeoff: 'The item may carry damage lines you would give up: the deep analysis measures what each line is worth.', fits: 'both',
        links: SLOT_CAT[s] ? [{ label: 'Life + resistances', url: tradeUrl(league, SLOT_CAT[s], [{ id: PSEUDO.life, min: Math.min(90, 30 + level / 2) }, { id: PSEUDO.ele, min: 30 }], cap) }] : [] });
    }
    // 6. Low main skill gem level
    const mainAct = mainGrp && mainGrp.active[0];
    const mainLv = mainAct ? (X.groups.flatMap((g) => g.gems).find((g) => g.name === mainAct.name) || {}).level : null;
    if (mainAct && mainLv && level >= 65 && mainLv < 20) {
      const uncut = Object.keys(prices.prices || {}).find((n) => /Uncut Skill Gem \(Level 20\)/.test(n));
      const pex = uncut ? prices.prices[uncut] : null, pdiv = pex && prices.divine_ex ? Math.round(pex / prices.divine_ex * 10) / 10 : null;
      ups.push({ upgrade: 'Level ' + mainAct.name + ' to 20', slot: 'Skill gems', cost: 'Gear', gain_dps: 'more damage', gain_ehp: '\u2014', evidence: 'Gem level in the build' + (pdiv != null ? '; uncut gem price from poe.ninja' : ''), do_now: true,
        detail: mainAct.name + ' is level ' + mainLv + '. ' + (pdiv != null ? 'A level 20 uncut skill gem costs about ' + pdiv + ' div on poe.ninja.' : 'An Uncut Skill Gem (Level 20) does it.'), why: 'The main skill\u2019s gem level scales its base damage, usually the biggest single damage step available.', tradeoff: 'Higher gem levels need more of their attribute: check the attribute rows after.', fits: 'both', links: [] });
    }
    // 7. No charms
    if (!charms.length && level >= 40) ups.push({ upgrade: 'Equip charms', slot: 'Charms', cost: 'Gear', gain_dps: '\u2014', gain_ehp: 'safety', evidence: 'Charm slots in the build', do_now: false,
      detail: 'No charms are equipped. Thawing, Grounding and Stone charms answer freeze, shock and stun.', why: 'Charms trigger on their own when the danger comes.', tradeoff: 'Belt charm slots come from the belt\u2019s own line.', fits: 'both', links: [] });
    ups.forEach((u, i) => { u.rank = i + 1; });
    if (opts.trade === 'none') ups.forEach((u) => {   // no trade: the same advice, with nothing to search for or pay
      u.links = [];
      u.evidence = u.evidence.replace(/; (rule-based search|uncut gem price from poe\.ninja)$/, '');
      u.detail = u.detail.replace(/,? ?(capped at \d+ div|no budget set, so no price cap)/g, '').replace(', cheapest first', '').replace(/The search asks for/g, 'Look for').replace(/The search starts with the (.+?), asking for/, 'Start with the $1: look for')
        .replace(/A level 20 uncut skill gem costs about [\d.]+ div on poe\.ninja\./, 'An Uncut Skill Gem (Level 20) does it.');
    });

    /* ---------- coverage: every slot and skill group ---------- */
    const coverage = [];
    Object.keys(SLOT_CAT).concat(['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap']).forEach((s) => {
      const it = items[s], up = ups.find((u) => u.slot === s);
      if (!it && /Swap|Ring 3|Weapon 2/.test(s)) return;
      coverage.push({ area: 'Gear', slot: s, item: it ? (it.name + (it.base && it.base !== it.name ? ', ' + it.base : '')) : '', verdict: !it ? 'Empty' : up ? 'Upgrade' : 'Keep',
        note: !it ? 'Nothing equipped.' : up ? up.upgrade + '.' : [ELEM.map((el) => resOn(it, el)).reduce((a, b) => a + b, 0) ? 'Has resistance' : 'No resistance', lifeOk(it) ? 'life or energy shield' : 'no life line'].join(', ') + '.', rank: up ? up.rank : null });
    });
    charms.concat(flasks).forEach((s) => coverage.push({ area: 'Charms and flasks', slot: s, item: items[s].name || items[s].base, verdict: 'Keep', note: 'Equipped.', rank: null }));
    if (!charms.length) coverage.push({ area: 'Charms and flasks', slot: 'Charms', item: '', verdict: 'Empty', note: 'No charms equipped.', rank: (ups.find((u) => u.slot === 'Charms') || {}).rank || null });
    skills.forEach((s) => coverage.push({ area: 'Skills', slot: s.kind, item: s.skill, verdict: s.verdict === 'Drop' ? 'Drop' : s.verdict === 'Off' ? 'Option' : 'Keep', note: s.note || (s.supports ? 'Supports: ' + s.supports + '.' : ''), rank: s.verdict === 'Drop' ? (ups.find((u) => u.cost === 'Spirit') || {}).rank : null }));

    /* ---------- words ---------- */
    const worst = eleGaps.sort((a, b) => b.gap - a.gap)[0];
    const head = hasStats
      ? name + ': ' + (sheet ? fmt(sheet) + ' DPS on the Path of Building sheet, ' : '') + fmt(kpis.ehp) + ' EHP, ' + fmt(kpis.life) + ' life' + (kpis.es ? ' and ' + fmt(kpis.es) + ' energy shield' : '') + '.'
      : name + ': this export has no Path of Building numbers, so only gear, gems and passives were checked.';
    const summary = [head];
    if (worst) summary.push(worst.el + ' resistance is ' + res[worst.el] + '%, ' + worst.gap + '% short of the cap: fix that first.');
    else if (hasStats) summary.push('Elemental resistances are capped.');
    if (spiritFree != null) summary.push(spiritFree < 0 ? 'Spirit is over-reserved by ' + (-spiritFree) + '.' : spiritFree + ' of ' + fmt(spiritTotal) + ' Spirit is free.');
    if (phys != null) summary.push('The largest physical hit you survive is ' + fmt(phys) + '.');
    summary.push('This is the quick result, read from the build code. The deep analysis runs the build through Path of Building and poe2brain to measure each upgrade.');
    checks.filter((c) => c.status === 'bad' || c.status === 'warn').forEach((c) => findings.push(c.check + ': ' + c.note));
    if (campaign.length) summary.push('Your build code leaves out campaign quest rewards, so ' + campaign.join(', ') + ' were added here.');
    if (MK.marks) {
      const d = Object.keys(MK.moved).filter((a) => MK.moved[a]).map((a) => (MK.moved[a] > 0 ? '+' : '') + MK.moved[a] + ' ' + ATTR_NAME[a]);
      summary.push('Your marks on the passive tree are counted in the passives and points' + (d.length ? ' and in your attributes (' + d.join(', ') + ')' : '') + '. DPS, life and resistances are still the ones in your build code: the deep analysis measures the marked tree.');
    }
    const sq = X.groups.find((g) => g.enabled && g.gems[0].name === 'Summon Squire'), his = sq ? sq.gems.slice(1).filter((g) => g.enabled && !g.support).map((g) => g.name) : [];
    if (his.length) summary.push('Your Squire uses ' + (his.length > 1 ? his.slice(0, -1).join(', ') + ' and ' + his[his.length - 1] : his[0]) + '. Path of Building has no damage for him and the build code does not hold his gear, so he is in none of these numbers.');
    if (!findings.length) findings.push('No caps or requirements are off.');

    const now = new Date().toISOString();
    const ladder = sheet ? [{ step: 0, label: 'Sheet DPS (as exported)', cost: '', dps: r0(sheet), ehp: kpis.ehp, note: 'The numbers Path of Building saved in the build.' }, { step: 1, label: 'Sustainable (not separated in the quick result)', cost: '', dps: r0(sheet), ehp: kpis.ehp, note: 'The deep analysis strips conditions a boss fight does not hold.' }] : [];
    return {
      status: 'done', basic: true, done_at: now, engine: 'Quick result (no Path of Building run)', budget_used: budget && opts.trade !== 'none' ? budget + ' div' : '', trade: opts.trade === 'none' ? 'none' : 'yes',
      headline: summary[0], findings: findings.slice(0, 8), code_analysed: row.code, tree_marks: MK.marks ? JSON.stringify(MK.marks) : '', refresh: 'full', requested_at: null, progress: null, last_error: null,
      detail: {
        built_at: now, basis: 'Numbers are the ones Path of Building saved in the export, with its own config; nothing was re-run. Upgrades are picked by rules, not measured.',
        summary: summary.slice(0, 7), kpis, defence, ladder, checks, risks, skills, supports, gems: gemRows, upgrades: ups, coverage,
        tree: { rows: [{ label: 'Points allocated', points: mainPts, note: 'Main tree, without ascendancy' }, { label: 'Ascendancy points', points: ascPts, note: '' }].concat(setPts ? [{ label: 'Weapon-set points', points: Object.values(X.sets).reduce((a, b) => a + b.length, 0), note: setPts }] : []), weapon_sets: setPts },
        passives_defence: [], passives_damage: [], tree_nodes: nodeIds.map(Number).filter(isFinite), tree_sets: X.sets, ...(MK.add.length || Object.keys(MK.drop).length ? { tree_marked: { add: MK.add, drop: MK.drop } } : {}),
      },
    };
  }

  /* run it for a saved character and save the result into its document */
  async function runBasic(id) {
    const db = await claude.use('db');
    const path = 'data/users/me/dashboard/characters/' + id;
    const got = await db.doc(path).get();
    const row = got && got.data;
    if (!row || !row.code) throw new Error('That character has no saved build code.');
    const xml = await decodeBuild(row.code);
    const P = parseProfile(xml);
    const waitData = (dsid) => new Promise((resolve) => {
      let n = 0; const t = () => { const d = dash.data(dsid); if (d.status === 'ok') resolve(d.data); else if (d.status === 'error' || d.status === 'missing' || n++ > 100) resolve(null); else setTimeout(t, 100); }; t();
    });
    const [gems, prices, budgetRows, settingsRows] = await Promise.all([waitData('gems_db'), waitData('cr_prices'), waitData('budget'), waitData('settings'), waitData('asctrees'), waitData('treemap')]);
    const budget = budgetRows && budgetRows[0] && Number(budgetRows[0].div) > 0 ? Number(budgetRows[0].div) : null;
    const st = (settingsRows && settingsRows[0]) || {};
    const focus = (st.chars && st.chars[id] && st.chars[id].focus) || st.focus || 'map';
    const A = basicAnalysis(Object.assign({ id }, row), xml, P, { gems: gems || {}, prices: prices || {}, budget, focus, trade: st.chars && st.chars[id] && st.chars[id].trade });
    // keep anything a deep analysis left (its runs history), replace the rest
    const prev = row.analysis || {};
    A.runs = (prev.runs || []).concat([{ at: A.done_at, mode: 'basic', took_s: 0 }]).slice(-10);
    // a deep analysis is kept beside the basic one, so its plan still drives the next smart refresh. By now the Analyse button has
    // already marked it "requested", so its state says nothing: what counts is that it finished once
    A.deep_prev = prev.done_at && !prev.basic && prev.detail ? Object.assign({}, prev, { deep_prev: null, status: 'done', requested_at: null, progress: null, last_error: null }) : (prev.deep_prev || null);
    await db.doc(path).update({ analysis: { __delete__: true } });
    await db.doc(path).update({ analysis: A });
    return A;
  }
  window.LOCAL_ANALYSE = { basicAnalysis, runBasic, readXml };

  /* ----- The quick result as a panel (28 Dec 2026): what the code itself says, there as soon as a build is saved. main.js calls
     window.quickPanel(id, code), for step 3 of Add a character and for the page of a character with no analysis yet. */
  const FULL = window.LOCAL_APP ? 'deep analysis' : 'analysis';   // what each version calls it
  const kept = new Map();   // code -> the build as read, so a redraw does not unpack it again
  const now0 = (k) => { try { const d = dash.data(k); return d.status === 'ok' ? d.data : null; } catch (e) { return null; } };
  // the gem table prices each buff in Spirit. It may still be on its way: the result does not wait more than 3 seconds for it
  const gemTable = () => new Promise((res) => { let n = 0; const t = () => { const d = now0('gems_db'); if (d || n++ > 30) res(d || {}); else setTimeout(t, 100); }; t(); });
  async function quickOf(id, code) {
    if (!kept.has(code)) { const xml = await decodeBuild(code); kept.set(code, { xml, P: parseProfile(xml) }); if (kept.size > 8) kept.delete(kept.keys().next().value); }
    const K = kept.get(code), st = (now0('settings') || [])[0] || {}, own = (st.chars && st.chars[id]) || {}, row = (now0('uploads') || []).find((x) => x.id === id) || { id, code };
    return basicAnalysis(row, K.xml, K.P, { gems: await gemTable(), budget: null, focus: own.focus || st.focus || 'map', trade: 'none' });   // no price or search here: a budget may not be set yet
  }
  const resName = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]);
  function quickDraw(box, A) {
    const D = A.detail, k = D.kpis, C = D.checks, some = (v) => typeof v === 'number' && v > 0;
    const stats = make('div', 'sv-stats'), stat = (sym, key, label, v, sub) => { if (!some(v)) return; const c = make('div', 'pg-card sv-stat'), h = make('div', 'sv-l'); h.append(sy(sym), termBtn(key, label)); c.append(h, make('div', 'sv-n', v >= 1e5 ? shortNum(v) : fmtInt(v)), make('p', null, sub)); stats.append(c); };
    stat('swords', 'sheet', 'Sheet DPS', k.sheet_dps, 'With every buff on, so higher than in a fight');
    stat('shield', 'ehp', 'EHP', k.ehp, 'How much damage you can take');
    if (some(k.es) && k.es > (k.life || 0)) stat('es', 'es', 'Energy shield', k.es, 'Your main pool'); else stat('heart', 'life', 'Life', k.life, 'What a hit has to get through');
    const low = D.defence.filter((d) => some(d.max_hit)).sort((a, b) => a.max_hit - b.max_hit)[0];
    if (low) stat('burst', 'hit', 'Biggest ' + low.type.toLowerCase() + ' hit', low.max_hit, 'Your weak spot: a bigger one kills you');
    if (stats.children.length) box.append(stats); else box.append(make('p', 'pg-note', 'This code came without Path of Building\u2019s numbers, so only the gear and gems were checked. Open the build in Path of Building and copy the code again to see them.'));

    // "Switch off X" says what "Free up N Spirit" leaves open, so only one of them is shown
    const off = D.upgrades.some((u) => u.cost === 'Spirit'), todo = nextSteps(C.filter((c) => !(off && c.check === 'Spirit')), D.upgrades, {}, 3), broken = C.filter((c) => c.status === 'bad').length;
    const s = make('div', 'qk-do'); s.append(make('h3', 'pg-h3', broken ? 'Fix first' : !C.some((c) => c.area !== 'Gear') ? 'Start here' : todo.length ? 'Nothing is broken. Start here' : 'Nothing is broken'));
    todo.forEach((d, i) => { const r = make('div', 'qk-step'), t = make('div'); t.append(make('b', null, d.upgrade), make('p', null, d.cost === 'Spirit' ? d.detail : d.why)); r.append(make('span', 'qk-n', String(i + 1)), t); s.append(r); });
    if (!todo.length) s.append(make('p', 'pg-note', 'Resistances, attributes, Spirit and gear slots are all fine. The ' + FULL + ' finds what to upgrade.'));
    const ok = C.filter((c) => c.status === 'ok'), res = ok.filter((c) => / resistance$/.test(c.check)).map((c) => c.check.replace(/ resistance$/, '')), rest = ok.filter((c) => !/ resistance$/.test(c.check)).map((c) => c.check);
    if (res.length) rest.unshift(resName(res) + ' resistance'); if (rest.length) { const p = make('p', 'qk-ok'); p.append(sy('ok'), make('span', null, 'Already fine: ' + rest.join(', ') + '.')); s.append(p); }
    box.append(s);
    const said = D.summary.find((x) => /^Your build code leaves out/.test(x)); if (said) box.append(make('p', 'pg-note', said));
  }
  window.quickPanel = function (id, code) {
    const p = make('section', 'nj-panel qk'), h = make('h2', 'pg-h2'), b = make('div', 'nj-pb'), body = make('div'); h.append(sy('bolt'), 'Quick result');
    b.append(make('p', 'pg-sub', 'Read straight from your build code. The ' + FULL + ' measures real boss damage and every upgrade.'), body); p.append(h, b); body.append(make('p', 'pg-note', 'Reading the build\u2026')); body.setAttribute('aria-live', 'polite');
    quickOf(id, code).then((A) => { body.replaceChildren(); quickDraw(body, A); }).catch((e) => { body.replaceChildren(make('p', 'pg-bad', 'Could not read this build: ' + ((e && e.message) || 'unknown error'))); });
    return p;
  };
})();
