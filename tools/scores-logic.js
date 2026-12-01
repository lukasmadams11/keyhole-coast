// Best flights, the way home and End flight, in the node harness.   node logic.js <html>
const path = require('path');
const { load } = require(path.join(__dirname, 'harness'));
const file = process.argv[2] || process.env.FILE;
let bad = 0;
const ok = (cond, name, info) => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (info === undefined ? '' : '  ' + JSON.stringify(info))); };
let clock = 1.8e12;                                   // the game and this test share one Date: the test owns the time
Date.now = () => clock;
const fresh = (calm) => { const k = load(file, { W: 900, H: 640 }); if (calm) k.hooks.calm = true; return k; };
const pilotWants = (k) => {
  const S = k.S, V = k.V, b = S.bird; let ahead = null;
  for (const st of S.stacks) if (!st.threaded) { ahead = st; break; }
  const target = ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : V.seaY * 0.46;
  return b.y + b.vy * 0.1 > target;
};
const hit = (k, cause) => { for (let i = 0; i < 4000 && k.S.mode === 'playing'; i++) { k.crash(cause || 'skua', null); if (k.S.mode === 'playing') k.step(1); } };
const rest = (k) => { for (let i = 0; i < 3000 && !(k.S.mode === 'over' && k.S.overShown); i++) k.step(1); for (let i = 0; i < 140; i++) k.step(1); };
// a quick flight of a chosen length: taken off, set down the coast, knocked down, and run out to its rest
const flightOf = (k, metres, cause) => { clock += 60000; k.startFlight(7); k.step(30); k.S.dist = metres; hit(k, cause); rest(k); return Math.floor(k.S.dist); };
// Cloud.behind compares the page with a cleaned copy, and a mission's carried count can be a fraction that cleaning
// floors (so in the game as it stood a page can be 'behind' its own save). Whole counts keep that out of these tests.
const wholeMis = (k) => k.setMissions(k.S.mis.n.slice(), k.S.mis.have.map(Math.floor));
const keys = (list) => list.map((e) => e.m + ':' + e.t);
const sorted = (list) => list.every((e, i) => i === 0 || list[i - 1].m >= e.m);

{ // 1. recorded at rest, not at the hit
  const k = fresh(), S = k.S;
  k.startFlight(4242);
  let held = false;
  for (let n = 0; n < 1500 && S.mode === 'playing'; n++) { const w = pilotWants(k); if (w !== held) { if (w) k.down('pilot'); else k.up('pilot'); held = w; } k.step(1); }
  k.up('pilot');
  hit(k, 'skua');
  const atHit = S.dist, during = S.scores.length, modeAtHit = S.mode;
  for (let i = 0; i < 20; i++) k.step(1);
  const midTumble = S.scores.length;
  rest(k);
  const e = S.scores[0] || {};
  ok(modeAtHit === 'dying' && during === 0 && midTumble === 0 && S.scores.length === 1, 'nothing is recorded at the hit or in the tumble; one flight is recorded at rest', { modeAtHit, during, midTumble, after: S.scores.length });
  ok(e.m === Math.floor(S.dist) && e.m >= Math.floor(atHit) && S.dist > atHit && e.f === S.foam && e.k === S.threaded && e.c === 'skua' && e.t === clock,
    'and it holds the metres at rest (the skid counted), the fish, the flocks, the cause and the time', { entry: e, atHit: +atHit.toFixed(2), atRest: +S.dist.toFixed(2), foam: S.foam, flocks: S.threaded });
  ok(S.far === e.m && k.progress().scores.length === 1 && k.progress().scores[0].m === e.m, 'the furthest flight and the save agree with it', { far: S.far, saved: k.progress().scores });
  { const z = fresh(); z.startFlight(3); hit(z, 'sea'); const d0 = z.S.dist; rest(z); ok(Math.floor(z.S.dist) >= 1 || z.S.scores.length === 0, 'a flight of under a metre is not recorded', { dist: +z.S.dist.toFixed(2), from: +d0.toFixed(2), n: z.S.scores.length }); }
}

let TWELVE = null;
{ // 2. sorted, ten at most, the worst dropped; the page's rows
  const k = fresh(), S = k.S, want = [300, 50, 900, 12000, 700, 40, 1000, 20, 650, 480, 10, 2000], got = [];
  for (let i = 0; i < 10; i++) got.push(flightOf(k, want[i], ['sea', 'skua', 'skein', 'swarm', 'sleet'][i % 5]));
  ok(S.scores.length === 10 && sorted(S.scores), 'ten flights: ten kept, furthest first', S.scores.map((e) => e.m));
  const worst = S.scores[9].m;
  got.push(flightOf(k, want[10], 'sea'));              // the eleventh is the shortest of all: it does not get on
  ok(S.scores.length === 10 && !S.scores.some((e) => e.m === got[10]) && S.scores[9].m === worst, 'an eleventh and worst flight is not kept', { eleventh: got[10], last: S.scores[9].m });
  got.push(flightOf(k, want[11], 'skua'));             // the twelfth is a good one: it gets on, and the old worst goes
  ok(S.scores.length === 10 && sorted(S.scores) && S.scores.some((e) => e.m === got[11]) && !S.scores.some((e) => e.m === worst), 'a better twelfth goes on in its place and the old worst is dropped', { twelfth: got[11], dropped: worst, list: S.scores.map((e) => e.m) });
  const top = got.slice().sort((a, b) => b - a).slice(0, 10);
  ok(S.scores.map((e) => e.m).join() === top.join(), 'the list is exactly the ten furthest of the twelve', top);
  ok(S.scores.every((e) => Number.isInteger(e.m) && Number.isInteger(e.f) && Number.isInteger(e.k) && Number.isInteger(e.t) && ['sea', 'skua', 'skein', 'swarm', 'sleet', ''].includes(e.c)), 'every entry is whole numbers and a known cause');
  // the page: on the card the flight just flown is marked; on the title nothing is
  k.scoreOpen(null);
  const rows = k.scoreRead(), mineAt = S.scores.findIndex((e) => e.m === got[11]);
  ok(S.scoresOpen && rows.length === 10 && rows[0].place === '1' && rows[9].place === '10' && rows[0].m === k.distFmt(S.scores[0].m) && rows[mineAt].when === 'This flight' && rows.filter((r) => r.when === 'This flight').length === 1,
    'the page shows ten ranked rows and marks the flight just flown', rows.slice(0, 3));
  ok(/^\d[\d,]* fish · \d[\d,]* flocks? · (Splashdown|Skua|Flock|Starlings|Sleet)$/.test(rows[0].how) && rows.filter((r) => r.when === 'Today').length === 9, 'each row says its fish, its flocks and what ended it, and when', rows.map((r) => r.how + ' | ' + r.when).slice(0, 5));
  k.openShop(null); ok(!S.scoresOpen || !S.shopOpen, 'the page and the shop are never up together', { scores: S.scoresOpen, shop: S.shopOpen }); k.closeShop(); k.scoreClose();
  k.scoreOpen(null); k.openMissions(null); k.step(1); ok(!(S.scoresOpen && S.missionsOpen), 'nor the page and the missions', { scores: S.scoresOpen, missions: S.missionsOpen }); k.closeMissions(); k.scoreClose();
  k.startFlight(5); k.step(60); k.scoreOpen(null); const flying = S.scoresOpen; k.setPaused(true); k.scoreOpen(null); const paused = S.scoresOpen; k.setPaused(false);
  ok(!flying && !paused, 'it does not open in flight or while paused', { flying, paused });
  hit(k, 'sea'); rest(k);
  TWELVE = k;
  // 3. saved and loaded
  wholeMis(k);
  const text = JSON.stringify(k.keepsake()), back = fresh(); back.absorb(JSON.parse(text));
  ok(JSON.stringify(back.S.scores) === JSON.stringify(S.scores) && back.S.far === S.far, 'saved and loaded, the list comes back as it was', { n: back.S.scores.length, far: back.S.far });
  ok(k.behind(JSON.parse(text)) === false && back.absorb(JSON.parse(text)) === false, 'a copy that has every flight is not behind, and reading it again changes nothing');
  // 4. merged without doubles
  const a = fresh(), b = fresh();
  for (const m of [500, 800, 150]) flightOf(a, m, 'skua');
  b.absorb(JSON.parse(JSON.stringify(a.progress())));
  flightOf(a, 1200, 'sleet'); flightOf(b, 300, 'swarm'); flightOf(b, 2500, 'sea');
  const lacking = a.behind(b.progress());
  const grew = a.absorb(JSON.parse(JSON.stringify(b.progress())));
  ok(grew === true && a.S.scores.length === 6 && new Set(keys(a.S.scores)).size === 6 && sorted(a.S.scores), 'two copies merge into the flights of both, none twice, furthest first', a.S.scores.map((e) => e.m));
  ok(lacking === true && a.behind(b.progress()) === true && a.absorb(b.progress()) === false, 'a copy lacking one of our flights is behind; merging the same copy again adds nothing', { lacking });
  b.absorb(a.progress()); wholeMis(a); wholeMis(b); a.absorb(b.progress()); b.absorb(a.progress());
  ok(JSON.stringify(b.S.scores) === JSON.stringify(a.S.scores) && a.behind(b.progress()) === false && a.S.far === b.S.far, 'after both have read each other they agree and neither is behind', { far: a.S.far });
  for (let i = 0; i < 8; i++) flightOf(b, 3000 + i * 100, 'sea');
  a.absorb(b.progress());
  ok(a.S.scores.length === 10 && sorted(a.S.scores) && JSON.stringify(a.S.scores) === JSON.stringify(b.S.scores), 'a merge keeps the ten furthest of both', a.S.scores.map((e) => e.m));
}

{ // 5. a reset empties it, and an older copy brings none of it back
  const k = TWELVE, S = k.S, old = JSON.parse(JSON.stringify(k.progress())), other = fresh();
  other.absorb(old);
  const did = k.resetGame();
  ok(did === true && S.scores.length === 0 && k.progress().scores.length === 0 && S.far === 0, 'Reset progress empties the best flights', { n: S.scores.length, far: S.far, gen: S.gen });
  const took = k.absorb(old);
  ok(took === false && S.scores.length === 0 && S.far === 0, 'a copy from before the reset brings none of them back', { took, n: S.scores.length });
  ok(k.behind(old) === true, 'that older copy is behind: the reset has to reach it');
  ok(other.S.scores.length === 10 && other.absorb(k.progress()) === true && other.S.scores.length === 0, 'and a copy that reads the reset one is emptied too', { n: other.S.scores.length });
  k.scoreOpen(null); ok(S.scoresOpen && k.scoreRead().length === 0, 'the page with no flights shows no rows', k.scoreRead().length); k.scoreClose();
  flightOf(k, 220, 'sea'); other.absorb(k.progress());
  ok(S.scores.length === 1 && other.S.scores.length === 1 && other.S.far === S.far, 'after a reset the list grows and merges again', { n: S.scores.length, far: S.far });
}

{ // 6. a save from before today
  const k = fresh();
  k.absorb({ v: 1, era: 3, far: 1900, earned: 40 });
  ok(JSON.stringify(k.S.scores) === JSON.stringify([{ m: 1900, f: 0, k: 0, c: '', t: 0 }]), 'an old save starts with one undated entry made from its furthest flight', k.S.scores);
  k.scoreOpen(null); const row = k.scoreRead()[0]; k.scoreClose();
  ok(row && row.m === '1,900' && row.when === '' && row.how === 'From an earlier save', 'and its row shows no date', row);
  const none = fresh(); none.absorb({ v: 1, era: 3, earned: 40 });
  ok(none.S.scores.length === 0, 'an old save that never flew starts with none');
  k.absorb({ v: 1, era: 3, far: 1900 });
  ok(k.S.scores.length === 1, 'reading the old copy again does not double it', k.S.scores.length);
  k.absorb({ v: 1, era: 3, far: 1900, scores: [{ m: 1900, f: 31, k: 12, c: 'skua', t: 1.79e12 }] });
  ok(k.S.scores.length === 1 && k.S.scores[0].t === 1.79e12, 'and the same flight with its date, from a newer copy, takes its place rather than sitting beside it', k.S.scores);
  // 7. nothing is trusted
  const junk = [{ m: -5, t: 1 }, { m: 1e12, f: 'x', k: 1.7, c: 'evil', t: 5.5 }, null, 'x', { m: 0.4 }, { m: 77, f: NaN, k: Infinity, c: 7, t: -3 }, { m: 77, f: 1, k: 1, c: 'sea', t: 9 }, { m: 77, f: 2, k: 2, c: 'sea', t: 9 }];
  for (let i = 0; i < 30; i++) junk.push({ m: 100 + i, f: i, k: i, c: 'sleet', t: 1000 + i });
  const c = k.cleanSave({ far: 9, scores: junk }).scores;
  ok(c.length === 10 && sorted(c) && c[0].m === 1e9 && c[0].f === 0 && c[0].k === 1 && c[0].c === '' && c[0].t === 5 && c.every((e) => Number.isInteger(e.m) && e.m >= 1 && Number.isInteger(e.f) && Number.isInteger(e.k) && Number.isInteger(e.t) && e.t >= 0), 'a bad list is cleaned: whole numbers of a sane size, known causes, ten at most, sorted', c.slice(0, 3));
  ok(k.cleanSave({ far: 9, scores: 'no' }).scores.length === 1 && k.cleanSave({ scores: {} }).scores.length === 0 && k.cleanSave(null).scores.length === 0, 'and something that is not a list is treated as no list');
  // when
  const noon = new Date(2026, 11, 1, 12, 0, 0).getTime();
  const w = [k.scoreWhen(0, noon), k.scoreWhen(noon - 3600e3, noon), k.scoreWhen(noon - 20 * 3600e3, noon), k.scoreWhen(noon - 9 * 864e5, noon), k.scoreWhen(noon - 400 * 864e5, noon)];
  ok(w[0] === '' && w[1] === 'Today' && w[2] === 'Yesterday' && w[3].length > 3 && w[3].length < 9 && /2025/.test(w[4]), 'when: nothing, Today, Yesterday, a short date, and the year for an old one', w);
}

{ // 8. End flight: banks what a crash at the same moment would have, and records the same distance less the skid
  const interestId = (() => { const k = fresh(); for (const u of k.UPGRADES) { k.S.levels[u.id] = 1; const on = k.effects().interest > 0; k.S.levels[u.id] = 0; if (on) return u.id; } return null; })();
  let twin = null;
  for (const [seed, N] of [[4242, 2400], [77, 1800], [5, 3000], [90001, 2000], [4242, 3600], [77, 3000]]) {
    const run = () => {
      const k = fresh(), S = k.S;
      if (interestId) S.levels[interestId] = 2;
      k.setMissions([0, 0, 0], [0, 0, 0]);
      k.startFlight(seed);
      return k;
    };
    const a = run(), b = run(), holds = [];
    let held = false;
    for (let n = 0; n < N && a.S.mode === 'playing'; n++) { const w = pilotWants(a); holds.push(w); if (w !== held) { if (w) a.down('pilot'); else a.up('pilot'); held = w; } a.step(1); }
    if (a.S.mode !== 'playing') continue;
    held = false;
    for (const w of holds) { if (w !== held) { if (w) b.down('pilot'); else b.up('pilot'); held = w; } b.step(1); }
    const same = a.S.dist === b.S.dist && a.S.foam === b.S.foam && b.S.mode === 'playing';
    const foam0 = a.S.foam, dist0 = a.S.dist, flocks0 = a.S.threaded, bank0 = a.S.earned;
    a.setPaused(true);
    const ended = a.homeEnd(false);
    const payA = a.Missions.view().paid, interestA = a.S.earned - bank0 - (foam0 + payA) * a.TEST_PAY;
    b.up('pilot'); hit(b, 'skua'); rest(b);
    const payB = b.Missions.view().paid, tumbleFish = b.S.foam - foam0;
    const r = { seed, N, same, ended, foam0, payA, payB, tumbleFish, interestA, interestPct: a.effects().interest, bankedA: a.S.earned - bank0, bankedB: b.S.earned, mA: a.S.scores[0] && a.S.scores[0].m, mB: b.S.scores[0] && b.S.scores[0].m, dist0: +dist0.toFixed(2), restB: +b.S.dist.toFixed(2), a, b, flocks0 };
    if (!twin || (tumbleFish === 0 && payA === payB && foam0 > 0 && !(twin.tumbleFish === 0 && twin.payA === twin.payB && twin.foam0 > 0))) twin = r;
  }
  const { a, b } = twin, show = Object.assign({}, twin); delete show.a; delete show.b;
  ok(twin.same && twin.ended === true, 'twin flights reach the same moment, and End flight takes one of them', { seed: twin.seed, N: twin.N });
  ok(twin.bankedA === (twin.foam0 + twin.payA) * a.TEST_PAY + Math.floor((twin.foam0 + twin.payA) * a.TEST_PAY * twin.interestPct / 100) && twin.bankedA > 0, 'End flight banks the fish and the mission pay, plus interest', show);
  ok(twin.tumbleFish === 0 && twin.payA === twin.payB && twin.bankedA === twin.bankedB, 'which is exactly what a crash at the same moment banks (a tumble that caught nothing more)', { ended: twin.bankedA, crashed: twin.bankedB, interestOn: interestId });
  ok(twin.mA === Math.floor(twin.dist0) && twin.mB === Math.floor(twin.restB) && twin.mB >= twin.mA && a.S.far === twin.mA, 'and it records the same distance less the skid', { ended: twin.mA, crashed: twin.mB, skid: +(twin.restB - twin.dist0).toFixed(2) });
  const e = a.S.scores[0];
  ok(e.f === twin.foam0 && e.k === twin.flocks0 && e.c === '' && a.S.mode === 'ready' && a.S.paused === false && a.progress().scores.length === 1 && a.progress().earned === a.S.earned, 'its entry has the fish and flocks, no cause, and is in the save; the player is home and not paused', { e, mode: a.S.mode });
  a.scoreOpen(null); const row = a.scoreRead()[0]; a.scoreClose();
  ok(row && / · Landed$/.test(row.how) && row.when === 'Today', 'on the page it reads as landed, today, and is not marked as this flight', row);
  ok(a.homeEnd(false) === false && a.homeGo(false) === false && b.homeEnd(false) === false, 'End flight does nothing off the pause card, and Home nothing off the flight-over card');
}

{ // 9. home, then take off, twice running: nothing left over, and the flight is a fresh page's flight
  const SEED = 4242, TITLE = 240, MAX = 5000;
  const state = (k, cam0) => { const S = k.S, b = S.bird; return [b.y, b.vy, S.speed, S.dist, S.camX - cam0, S.threaded, S.foam, S.caught, S.stacks.length, S.skuas.length, S.sleet.length, S.bubbles.filter((q) => !q.done && q.x > S.camX).length, S.eels.length, S.mode, S.ride ? S.ride.kind : '', b.skim, S.windLeft]; };
  const near = (x, y) => (typeof x === 'number' ? Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x)) : x === y);
  const ref = fresh(), holds = [], trace = [];
  ref.step(TITLE); ref.startFlight(SEED);
  { const cam0 = ref.S.camX; let held = false; for (let n = 0; n < MAX && ref.S.mode === 'playing'; n++) { const w = pilotWants(ref); holds.push(w); if (w !== held) { if (w) ref.down('pilot'); else ref.up('pilot'); held = w; } ref.step(1); trace.push(state(ref, cam0)); } ref.up('pilot'); }
  const replay = (k) => {                             // the same presses on another page; returns the first step that differs, or -1
    k.step(TITLE); k.startFlight(SEED);
    const cam0 = k.S.camX; let held = false, at = -1;
    for (let n = 0; n < holds.length; n++) { const w = holds[n]; if (w !== held) { if (w) k.down('pilot'); else k.up('pilot'); held = w; } k.step(1); const s = state(k, cam0); if (at < 0 && !s.every((v, i) => near(v, trace[n][i]))) { at = n; replay.why = { step: n, got: s, want: trace[n] }; } }
    k.up('pilot');
    return at;
  };
  const left = (k) => { const S = k.S, b = S.bird; return { mode: S.mode, stacks: S.stacks.length, skuas: S.skuas.length, sleet: S.sleet.length, bubbles: S.bubbles.length, eels: S.eels.length, ride: S.ride, ghost: S.ghost, dazed: b.dazed, afloat: b.afloat, dist: S.dist, hold: S.hold, paused: S.paused, onWater: Math.abs(b.y - (k.V.seaY - k.TUNE.floor)) < 1e-9, xOff: b.xOff, mist: S.mist, scoresOpen: S.scoresOpen }; };
  const clean = (o, mist) => o.mode === 'ready' && !o.stacks && !o.skuas && !o.sleet && !o.bubbles && !o.eels && o.ride === null && o.ghost === 0 && o.dazed === false && o.afloat === false && o.dist === 0 && o.hold === false && o.paused === false && o.onWater && o.xOff === 0 && o.mist === mist;
  ok(holds.length > 600, 'the reference flight from a fresh page is a real one', { steps: holds.length, metres: Math.round(ref.S.dist), flocks: ref.S.threaded });
  const k = fresh(), S = k.S;
  k.step(90); k.startFlight(77);
  { let held = false; for (let n = 0; n < 4200 && S.mode === 'playing'; n++) { const w = pilotWants(k); if (w !== held) { if (w) k.down('pilot'); else k.up('pilot'); held = w; } k.step(1); } }
  const mess = { stacks: S.stacks.length, bubbles: S.bubbles.length };
  hit(k, 'skua'); rest(k);                             // a key still held through the crash
  const went1 = k.homeGo(false), l1 = left(k);
  ok(went1 === true && clean(l1, 1) && mess.stacks > 0, 'Home from the card: the title, the puffin on the water, and nothing of the flight left', Object.assign({ before: mess }, l1));
  const d1 = replay(k);
  ok(d1 === -1, 'a flight from there is step for step a fresh page\'s flight on the same seed', d1 === -1 ? { steps: holds.length } : replay.why);
  if (S.mode === 'playing') hit(k, 'sea'); rest(k);
  const went2 = k.homeGo(false), l2 = left(k);
  const d2 = replay(k);
  ok(went2 === true && clean(l2, 1) && d2 === -1, 'and the same again, twice running', d2 === -1 ? l2 : replay.why);
  if (S.mode === 'playing') hit(k, 'sea'); rest(k);
  k.startFlight(77);
  { let held = false; for (let n = 0; n < 1500 && S.mode === 'playing'; n++) { const w = pilotWants(k); if (w !== held) { if (w) k.down('pilot'); else k.up('pilot'); held = w; } k.step(1); } }
  k.ride('cloud'); k.step(40);                       // ended on a ride, with sleet and skuas wherever they are
  S.sleet.push({ done: false, x: S.camX + 400, fake: true });
  const live3 = { mode: S.mode, ride: S.ride && S.ride.kind, stacks: S.stacks.length, held: S.hold };
  k.setPaused(true);
  const went3 = k.homeEnd(false), l3 = left(k), d3 = replay(k);
  ok(went3 === true && clean(l3, 1) && d3 === -1, 'End flight (on a ride, sleet laid) leaves nothing either, and the next flight is a fresh page\'s too', d3 === -1 ? Object.assign({ before: live3 }, l3) : replay.why);
  const c = fresh(true); c.startFlight(77); c.step(600); hit(c, 'sea'); rest(c); c.homeGo(false);
  ok(clean(left(c), 0), 'under reduced motion there is no wipe of mist', { mist: c.S.mist });
  ok(S.scores.length >= 3 && sorted(S.scores), 'every one of those flights was offered to the list', S.scores.map((e) => e.m));
}

console.log(bad ? `FAIL (${bad})` : 'PASS');
process.exit(bad ? 1 : 0);
