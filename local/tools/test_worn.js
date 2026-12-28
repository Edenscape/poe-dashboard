// test_worn.js: read_worn.js and worn.py --add end to end, with a made-up builds page (no network to poe.ninja, about 10 seconds).
//   node local/tools/test_worn.js
// The page: every ascendancy's share as on 27 Dec 2026. Master at Arms, Acolyte of Chayula and Knight (45 of 101.5) wear a ring with
// life, everyone else one with mana. Known answers: the read takes more characters of the bigger ascendancies, the counts leave
// per ascendancy, a new read sits beside the saved counts until it is whole, and life then reads 44% of rings (it was 3 of 27, 11%,
// when every ascendancy counted the same). worn.py needs poe2brain's build index (GitHub).
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const HERE = __dirname, bad = [], must = (ok, what) => { console.log((ok ? 'ok    ' : 'WRONG ') + what); if (!ok) bad.push(what); };
const PLAY = { 'Master at Arms': 23, 'Acolyte of Chayula': 13, Knight: 9, Infiltrator: 7, Infernalist: 6, 'Gemling Legionnaire': 5, Ritualist: 5, Deadeye: 5, Assassin: 5, Titan: 4, 'Blood Mage': 3, Stormweaver: 2, Shaman: 2, Pathfinder: 2, Lich: 2, 'Spirit Walker': 2, Tactician: 1, 'Smith of Kitava': 1, 'Martial Artist': 0.9, 'Disciple of Varashta': 0.8, Chronomancer: 0.8, Amazon: 0.4, Oracle: 0.4, Invoker: 0.4, Witchhunter: 0.3, Warbringer: 0.3, 'Abyssal Lich': 0.2 };
const LG = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'data', 'cr_prices.json'), 'utf8')).league;   // the league is named in one place
const LIFE = ['Master at Arms', 'Acolyte of Chayula', 'Knight'];
const code = (asc) => zlib.deflateSync(Buffer.from('<PathOfBuilding><Items activeItemSet="1"><Item id="1">\nRarity: RARE\nTest Loop\nSapphire Ring\nImplicits: 1\n+25% to Cold Resistance\n' + (LIFE.includes(asc) ? '+80 to maximum Life' : '+90 to maximum Mana') + '\n</Item><ItemSet id="1"><Slot name="Ring 1" itemId="1"/></ItemSet></Items></PathOfBuilding>')).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
function page(picked) {   // what read_worn.js touches of a browser
  const el = (tag) => tag === 'textarea' ? { set innerHTML(v) { this.value = v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } } : {
    style: {}, remove() {}, set src(u) { const a = decodeURIComponent(u.split('class=')[1]); this.contentDocument = { querySelector: () => ({ innerText: 'Found ' + (PLAY[a] * 1000).toLocaleString('en-US') + ' characters.' }), querySelectorAll: () => Array.from({ length: 100 }, (_, i) => ({ getAttribute: () => '/poe2/builds/x/character/acc-' + i + '/' + encodeURIComponent(a) + '#i=' + i })) }; } };
  return { window: {}, location: { pathname: '/poe2/builds/testleague' }, document: { createElement: el, body: { append() {} }, querySelectorAll: () => Object.keys(PLAY).map((a) => ({ textContent: a + ' ' + (picked ? (a === picked ? 100 : 0) : PLAY[a]) + '%' })).concat([{ textContent: 'Huntress 0.0%' }]) },
    fetch: async (u) => /index-state/.test(u) ? { json: async () => ({ buildLeagues: [{ name: LG, url: 'testleague' }] }) } : ({ ok: true, status: 200, headers: { get: () => null }, text: async () => code(decodeURIComponent(u.split('name=')[1])) }) };
}
async function visit(start, per, picked) {
  const src = fs.readFileSync(path.join(HERE, 'read_worn.js'), 'utf8').replace('START = [0, 0], PER0 = null', 'START = ' + JSON.stringify(start) + ', PER0 = ' + JSON.stringify(per)).replace('setTimeout(r, ms)', 'setTimeout(r, 0)');
  const g = page(picked); const ret = new Function('window', 'document', 'fetch', 'location', 'return ' + src.slice(src.indexOf('(() => {')))(g.window, g.document, g.fetch, g.location);
  for (let i = 0; i < 4000 && !g.window.__W.done; i++) await new Promise((r) => setTimeout(r, 5));
  return Object.assign(g.window.__W, { ret });
}
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worn-')), counts = path.join(dir, 'worn_counts.json'), env = Object.assign({}, process.env, { WORN_COUNTS: counts });
  const py = (...a) => execFileSync('python3', ['-X', 'utf8', path.join(HERE, 'worn.py'), ...a], { env, encoding: 'utf8' });
  must(/^stopped/.test((await visit([0, 0], null, 'Knight')).ret), 'with a class picked the page gives no shares, and the read stops before it reads anything');
  let w = await visit([0, 0], null); const per = w.out.per;
  must(per[15] === 24 && per[1] === 14 && per[0] === 1 && per.every((n) => n >= 1) && Math.abs(per.reduce((a, b) => a + b, 0) - 108) <= 6, 'an ascendancy is read by its share of players (24 of the biggest, 1 of the smallest): ' + JSON.stringify(per));
  must(w.builds === 18 && w.text.split('\n')[1].startsWith('#ring|') && /\|\d+:\d+/.test(w.text.split('\n')[2]), 'a visit stops at 18 reads and the counts leave per ascendancy');
  // the saved counts of the first read (masks only): a new read goes beside them
  const old = { league: w.out.league, asc: Object.keys(PLAY).sort(), builds: 108, visits: 6, next: [27, 0], count: { ring: 108 }, share: { ring: { 'to maximum life': [12, 0b1001000000000010], 'to maximum mana': [96, 0x7ffffff ^ 0b1001000000000010] } }, at: '2026-12-27', play: PLAY };
  fs.writeFileSync(counts, JSON.stringify(old));
  const est = JSON.parse(py('--check', '--dump').split('DUMP ')[1]);
  must(est.by === 'play-est' && Math.abs(est.share.ring['to maximum life'] - 44.3) < 0.2, 'counts with no ascendancy in them are spread over the ascendancies that wore the mod: life on ' + est.share.ring['to maximum life'] + '% of rings');
  let n = 0, out = '';
  for (;;) {
    const f = path.join(dir, 'v' + n + '.txt'); fs.writeFileSync(f, w.text); out = py('--add', f); n++;
    const saved = JSON.parse(fs.readFileSync(counts, 'utf8'));
    if (w.out.next[0] >= 27) { must(!saved.redo && saved.by && saved.builds === per.reduce((a, b) => a + b, 0) && /replaces/.test(out), 'the new read replaces the saved counts once it has every ascendancy (' + n + ' visits, ' + saved.builds + ' builds)'); break; }
    if (n === 1) must(saved.redo && saved.builds === 108 && !saved.by && saved.redo.builds === 18, 'a new read is kept beside the saved counts until it is whole');
    if (n > 12) { must(false, 'the read never ends'); break; }
    w = await visit(w.out.next, per);
  }
  const got = JSON.parse(py('--check', '--dump').split('DUMP ')[1]), life = got.share.ring['to maximum life'], mana = got.share.ring['to maximum mana'];
  must(got.by === 'play' && Math.abs(life - 44.3) < 0.2 && Math.abs(mana - 55.7) < 0.2, 'rings with life: ' + life + '% (45 of 101.5 play those three), with mana ' + mana + '%');
  let refused = ''; try { fs.writeFileSync(path.join(dir, 'again.txt'), (await visit([3, 0], per.map((x) => x + 1))).text); py('--add', path.join(dir, 'again.txt')); } catch (e) { refused = String(e.stderr || e.message); }
  must(/does not carry on/.test(refused), 'a visit that does not carry on from the saved counts is refused');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(bad.length ? bad.length + ' wrong' : 'all known answers hold'); process.exit(bad.length ? 1 : 0);
})();
