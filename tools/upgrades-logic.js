// Every upgrade and store, at every level: what its text says against what the code does, measured.
//   node logic.js <html>        (TOOLS=<folder> names where harness.js and human-pilots.js are; QUICK=1 flies fewer seeds)
// Each line reads 'id level: text / what the code does / TRUE or FALSE'. Ends with one PASS or FAIL line.
const path = require('path'), fs = require('fs');
const TOOLS = process.env.TOOLS || __dirname;
const { load } = require(path.join(TOOLS, 'harness.js'));
const file = process.argv[2], QUICK = !!process.env.QUICK;
let bad = 0;
const line = (id, lvl, text, does, ok) => { console.log(`${id} ${lvl}: ${text} / ${does} / ${ok ? 'TRUE' : 'FALSE'}`); if (!ok) bad++; };
const note = (s) => console.log('     ' + s);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
const near = (v, want, tol) => Math.abs(v - want) <= tol * Math.abs(want);
const f1 = (v) => (+v).toFixed(1), f2 = (v) => (+v).toFixed(2);

// The test's own windows into the game: a flight that cannot end, and counters on two painters.
const patch = (src) => {
  const sub = (a, b) => { if (src.includes(a)) src = src.replace(a, b); };
  sub('function crash(cause, st) {', 'function crash(cause, st) { if (hooks.immortal) return;');
  sub('function eyeLane(y, locked, t, still) {', 'function eyeLane(y, locked, t, still) { if (locked) hooks.laneLocked = (hooks.laneLocked | 0) + 1; else hooks.lane = (hooks.lane | 0) + 1;');
  sub('if (!st.fog || sx > V.W + 20 || sx - V.birdX < 150) continue;', 'if (!st.fog || sx > V.W + 20 || sx - V.birdX < 150) continue; hooks.fogSight = (hooks.fogSight | 0) + 1;');
  return src;
};
const fresh = (W) => load(file, { W: W || 900, H: 640, patch });
const SEEDS = [11, 222, 3333, 44444, 555555, 7];

function take(k, seed, lv, o) {
  o = o || {};
  const S = k.S; k.hooks.bare = !!o.bare; k.hooks.immortal = !!o.immortal;
  for (const u of k.UPGRADES) S.levels[u.id] = (lv && lv[u.id]) | 0;
  for (const w of k.storeWares) S.stock[w.id] = (o.stock && o.stock[w.id]) | 0;
  S.mode = 'over'; S.paused = false; S.shopOpen = false; S.overShown = true;
  k.up('p'); k.startFlight(seed);
}
// A plain pilot: it follows each leg's line and steps aside from a locked skua. With `immortal` nothing ends the flight.
function cruise(k, secs, each) {
  const S = k.S, V = k.V, T = k.TUNE, sides = new Map();
  let prev = null, held = false;
  for (let n = 0; n < secs * 120 && S.mode === 'playing'; n++) {
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY;
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prev = st; continue; } next = st; break; }
    let target = sea - T.floor;
    if (next) {
      const from = prev && prev.n === next.n - 1 ? prev : null;
      if (!from) target = next.line;
      else { const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(60, (Math.abs(next.line - from.line) + 20) / 250 * S.speed)); target = from.line + (next.line - from.line) * Math.max(0, Math.min(1, (wx - a) / (z - a))); }
    }
    for (const q of S.skuas) {
      if (!(q.state >= 2) || q.passed || q.away || q.done) continue;
      if (!sides.has(q)) { const want = next && next.line < q.my ? -1 : 1, y = q.my + want * 46; sides.set(q, y < T.ceiling + 2 ? 1 : y > sea - T.floor ? -1 : want); }
      const sd = sides.get(q), y = q.my + sd * 46;
      if (sd < 0 ? target > y : target < y) target = y;
    }
    const ride = S.ride;
    let want;
    if (ride && ride.kind === 'float') want = b.y + b.vy * 0.14 < target;
    else if (ride && ride.kind !== 'flock' && ride.kind !== 'launch' && ride.kind !== 'bubble') want = b.y + b.vy * 0.14 > target;
    else want = (b.vy < 0 ? b.y - b.vy * b.vy / (2 * T.gravity) : b.y + b.vy * 0.03 + (b.vy * T.check) ** 2 / (2 * (T.lift * T.snap - T.gravity))) > target;
    if (!S.hold) held = false;
    if (want !== held) { if (want) k.down('p'); else k.up('p'); held = want; }
    k.step(1);
    if (each) each(n);
  }
}
// What is laid before each leg of a flight: fish, the row on the water, golden fish, eels, and the leg's own birds.
function laid(lv, seeds, secs, o) {
  const legs = [];
  for (const seed of seeds) {
    const k = fresh(), S = k.S, V = k.V;
    take(k, seed, lv, Object.assign({ bare: true, immortal: true }, o));
    let seen = -1, edge = null; const runY = V.seaY - 22;
    cruise(k, secs, () => {
      for (const st of S.stacks) if (st.n > seen) {
        seen = st.n;
        if (edge !== null) {
          const r = { seed, n: st.n, rest: !!st.rest, fog: !!st.fog, form: st.form, birds: st.birds | 0, birds2: st.birds2 | 0, r1: st.r1 || 0, fish: 0, field: 0, gold: 0, row: 0, low: 0, eels: 0 };
          for (const q of S.bubbles) if (q.x > edge && q.x <= st.x) { r.fish++; if (q.gold) r.gold++; if (q.str.big) { r.field++; if (Math.abs(q.y - runY) < 0.5) r.low++; } else if (st.rest && Math.abs(q.y - runY) < 0.5) r.row++; }
          for (const e of S.eels) if (e.x > edge && e.x <= st.x) r.eels++;
          legs.push(r);
        }
        edge = st.x + st.w;
      }
    });
  }
  return legs;
}
const says = (k, id, n) => k.UPGRADES.find((u) => u.id === id).says(n);
const fxAt = (k, lv) => { for (const u of k.UPGRADES) k.S.levels[u.id] = (lv && lv[u.id]) | 0; return k.effects(); };
const K = fresh(), has = (id) => K.UPGRADES.some((u) => u.id === id);
const flySeeds = QUICK ? SEEDS.slice(0, 2) : SEEDS;

/* ---------- Keen eye ---------- */
{
  const seen = {};
  for (const lvl of [0, 1, 2, 3]) {
    const k = fresh(), S = k.S; take(k, 222, { eye: lvl }, { bare: true, immortal: true });
    const c = { follow: 0, locked: 0, fog: 0, hunts: 0 };
    cruise(k, QUICK ? 60 : 110, (n) => {
      if (n % 4) return;
      const hunting = S.skuas.some((q) => q.state === 1 && q.age > 0 && !q.done), locked = S.skuas.some((q) => q.state >= 2 && !q.passed && !q.done && !q.away);
      const foggy = S.fog > 0.3;
      if (!hunting && !locked && !foggy) return;
      k.hooks.lane = k.hooks.laneLocked = k.hooks.fogSight = 0;
      k.render();
      if (hunting) { c.hunts++; if (k.hooks.lane) c.follow++; }
      if (locked && k.hooks.laneLocked) c.locked++;
      if (foggy && k.hooks.fogSight) c.fog++;
    });
    seen[lvl] = c;
  }
  note('frames with a skua hunting: ' + seen[0].hunts + '. Frames that drew the lane broken / whole / the fog sight, at levels 0 to 3: ' + [0, 1, 2, 3].map((l) => `${seen[l].follow}/${seen[l].locked}/${seen[l].fog}`).join('  '));
  line('eye', 0, 'nothing bought', `the lane is drawn in ${seen[0].follow + seen[0].locked} frames, the fog sight in ${seen[0].fog}`, seen[0].follow + seen[0].locked + seen[0].fog === 0);
  line('eye', 1, says(K, 'eye', 1), `lane drawn broken in ${seen[1].follow} of ${seen[1].hunts} hunting frames, whole in ${seen[1].locked} locked frames`, seen[1].hunts > 0 && seen[1].follow === seen[1].hunts && seen[1].locked > 0 && seen[1].fog === 0);
  // sleet: the same flight with and without level 2; each sweep's warning and when it began to blow
  const bands = {};
  for (const lvl of [0, 2]) for (const seed of flySeeds.slice(0, 3)) {
    const k = fresh(), S = k.S; take(k, seed, { eye: lvl }, { immortal: true });
    cruise(k, QUICK ? 100 : 170, () => { for (const q of S.sleet) { const id = seed + ':' + q.leg, r = bands[id] || (bands[id] = {}); const m = r[lvl] || (r[lvl] = { warn: q.warn, air: q.air, at: q.at, t1: -1, t2: -1 }); if (m.t1 < 0 && q.state >= 1) m.t1 = S.t; if (m.t2 < 0 && q.state >= 2) m.t2 = S.t; } });
  }
  const both = Object.values(bands).filter((r) => r[0] && r[2] && r[0].t2 > 0 && r[2].t2 > 0);
  const dWarn = both.map((r) => r[2].warn - r[0].warn), dMark = both.map((r) => r[0].t1 - r[2].t1), dBlow = both.map((r) => Math.abs(r[2].t2 - r[0].t2)), air = both.map((r) => Math.abs(r[2].air - r[0].air));
  line('eye', 2, says(K, 'eye', 2), `${both.length} sweeps: warning longer by ${f2(Math.min(...dWarn))} to ${f2(Math.max(...dWarn))} s, lanes marked ${f2(Math.min(...dMark))} to ${f2(Math.max(...dMark))} s sooner (mean ${f2(mean(dMark))}), the sweep itself moved by at most ${f2(Math.max(...dBlow))} s; lane drawn at level 2: ${seen[2].follow}/${seen[2].hunts}`,
    both.length >= 3 && dWarn.every((d) => near(d, 0.5, 0.01)) && dMark.every((d) => d > 0.38 && d < 0.62) && Math.max(...dBlow) <= 0.1 && Math.max(...air) < 1e-9 && seen[2].follow === seen[2].hunts);
  line('eye', 3, says(K, 'eye', 3), `fog sight drawn in ${seen[3].fog} foggy frames at level 3, ${seen[2].fog} at level 2; lane ${seen[3].follow}/${seen[3].hunts}; sleet warning +${K.effects && fxAt(K, { eye: 3 }).sleetSoon} s`, seen[3].fog > 0 && seen[2].fog === 0 && seen[3].follow === seen[3].hunts && fxAt(K, { eye: 3 }).sleetSoon === 0.5);
}

/* ---------- Running tide, and the sand eels it no longer touches ---------- */
const tideSeeds = QUICK ? flySeeds : SEEDS.concat([90210, 31337]);
const base = laid({}, tideSeeds, QUICK ? 80 : 150);
{
  const rests0 = base.filter((r) => r.rest), eel0 = mean(base.map((r) => r.eels));
  note(`no upgrades: ${base.length} legs, ${rests0.length} breathers, ${f1(mean(rests0.map((r) => r.fish)))} fish in a breather (${f1(mean(rests0.filter((r) => !r.fog).map((r) => r.field)))} in a field out of fog), a sand eel before ${(eel0 * 100).toFixed(0)}% of legs, never more than ${Math.max(...base.map((r) => r.eels))} at once`);
  const rowLen = {};
  for (const lvl of [1, 2, 3]) {
    const got = laid({ waters: lvl }, tideSeeds, QUICK ? 80 : 150), rests = got.filter((r) => r.rest), rows = rests.filter((r) => r.row > 0), wet = rests.filter((r) => r.row > 0 || r.low > 0);
    const share = rows.length / rests.length, len = mean(rows.map((r) => r.row)), more = mean(rests.map((r) => r.fish)) - mean(rests0.map((r) => r.fish)), eels = mean(got.map((r) => r.eels));
    rowLen[lvl] = len;
    const want = [0, 1 / 3, 2 / 3, 1][lvl];
    line('waters', lvl, says(K, 'waters', lvl), `${rests.length} breathers: a row in ${(share * 100).toFixed(0)}% (fish on the water in ${(wet.length / rests.length * 100).toFixed(0)}%), ${f1(len)} fish in a row${lvl === 3 ? ', ' + f2(len / rowLen[1]) + ' times level 1' : ''}; ${f1(mean(rests.map((r) => r.fish)))} fish in a breather against ${f1(mean(rests0.map((r) => r.fish)))} without (+${f1(more)}); eels before ${(eels * 100).toFixed(0)}% of legs, as without`,
      rests.length >= (QUICK ? 25 : 200) && (lvl === 3 ? wet.length === rests.length && near(len / rowLen[1], 1.5, 0.12) : Math.abs(share - want) < 0.09) && len >= 10 && Math.abs(eels - eel0) < 1e-9 && Math.max(...got.map((r) => r.eels)) === 1);
  }
  line('eels', '-', 'a sand eel leaps before 58 legs in 100, one at a time, whatever is bought', `${(eel0 * 100).toFixed(1)}% of ${base.length} legs`, Math.abs(eel0 - 0.58) < 0.06 && Math.max(...base.map((r) => r.eels)) === 1);
}

/* ---------- Bigger beak: what an eel pays, the beakful, and the reach ---------- */
{
  const eelAt = (k, d) => { const S = k.S, V = k.V, wx = S.camX + V.birdX + S.speed / 120; S.eels.unshift({ x: wx + 9 + d, apexY: S.bird.y - 3, y: S.bird.y - 3, seed: 0.3, k: 0, up: true, done: false, free: false, vy: 0, g: 0, v0: 150 }); const f = S.foam; k.step(1); return S.foam - f; };
  for (const lvl of [0, 1, 2, 3]) {
    const k = fresh(), S = k.S; take(k, 7, { beak: lvl }, { bare: true, immortal: true });
    k.step(40);
    const pays = [eelAt(k, 0), eelAt(k, 0), eelAt(k, 0)], cap = S.fx.beakCap, far = eelAt(k, 47), close = eelAt(k, 41);
    const text = lvl ? says(K, 'beak', lvl) : 'nothing bought: an eel pays 5 fish', nums = (text.match(/\d+/g) || []).map(Number);
    const wantPay = lvl ? nums[0] : 5, wantBonus = lvl ? nums[2] : 0;
    line('beak', lvl, text, `three eels paid ${pays.join(', ')} fish; the beak holds ${cap || 'no count'}; beakfuls ${S.beakfuls}; an eel 47 away paid ${far}, one 41 away paid ${close} (reach ${S.fx.reach})`,
      pays[0] === wantPay && pays[1] === wantPay && pays[2] === wantPay + wantBonus && S.beakfuls === (lvl ? 1 : 0) && (lvl ? cap === 3 : !cap) && far === 0 && close === wantPay && S.fx.reach === 44);
  }
}

/* ---------- Skipping stone ---------- */
if (has('skid')) {
  const words = { 'half as far again': 1.5, 'twice as far': 2, 'two and a half times as far': 2.5 }, rows = {};
  const skid = (lvl, speed, yFrac) => {
    const k = fresh(), S = k.S, V = k.V; take(k, 7, { skid: lvl }, { bare: true });
    k.down('p'); k.step(30);
    S.speed = speed; S.bird.y = k.TUNE.ceiling + (V.seaY - k.TUNE.floor - k.TUNE.ceiling) * yFrac; S.bird.vy = 0;
    S.bubbles.length = 0;
    for (let x = S.camX + V.birdX + 60; x < S.camX + V.birdX + 2400; x += 40) S.bubbles.push({ x, y: V.seaY - 12, str: { n: 99, got: 0 }, gold: false, ph: 0, done: false });
    k.up('p'); const d0 = S.dist, f0 = S.foam; k.crash('skua', null);
    let n = 0; while (S.mode === 'dying' && n < 2000) { k.step(1); n++; }
    return { m: S.dist - d0, secs: n / 120 + 0.07, skips: S.tumble.skips, fish: S.foam - f0, mode: S.mode };
  };
  const cases = [[300, 0.5], [390, 0.5], [390, 0], [230, 1], [440, 0.3]];
  for (const lvl of [0, 1, 2, 3]) rows[lvl] = cases.map((c) => skid(lvl, c[0], c[1]));
  note('skid in metres at pace/height ' + cases.map((c) => c[0] + '/' + c[1]).join(', ') + ': ' + [0, 1, 2, 3].map((l) => 'L' + l + ' ' + rows[l].map((r) => f1(r.m)).join(' ')).join(' | '));
  for (const lvl of [1, 2, 3]) {
    const text = says(K, 'skid', lvl), want = words[Object.keys(words).find((w) => text.includes(w))], ratios = rows[lvl].map((r, i) => r.m / rows[0][i].m), r = rows[lvl][1], r0 = rows[0][1];
    line('skid', lvl, text, `at 390 units a second from mid height: ${f1(r.m)} m in ${f2(r.secs)} s and ${r.skips} skips, against ${f1(r0.m)} m in ${f2(r0.secs)} s and ${r0.skips} skips with none; ${f2(ratios[1])} times as far (${ratios.map(f2).join(', ')} over five hits); longest tumble ${f2(Math.max(...rows[lvl].map((x) => x.secs)))} s; fish rolled through ${r.fish}`,
      !!want && near(mean(ratios), want, 0.12) && ratios.every((x) => near(x, want, 0.25)) && rows[lvl].every((x) => x.secs <= 4.2 && x.mode === 'over') && r.skips > r0.skips && r.fish > 0);
  }
}

/* ---------- Lucky charm, and the four-leaf thrift ---------- */
const conches = (lv, stock) => {
  const first = [], gaps = [];
  for (const seed of flySeeds.slice(0, 4)) {
    const k = fresh(), S = k.S, V = k.V; take(k, seed, lv, { immortal: true, stock });
    const x0 = S.camX + V.birdX; let last = null, lastX = 0;
    cruise(k, QUICK ? 120 : 220, () => { if (S.pickup && S.pickup !== last) { last = S.pickup; const m = (last.x - x0) / k.TUNE.metre; if (!lastX) first.push(m); else gaps.push(m - lastX); lastX = m; } });
  }
  return { first: mean(first), gap: mean(gaps), firsts: first.map((v) => Math.round(v)), n: gaps.length };
};
{
  const c0 = conches({});
  note(`no charm: the first conch after about ${Math.round(c0.first)} m (${c0.firsts.join(', ')}), then about every ${Math.round(c0.gap)} m (${c0.n} gaps)`);
  for (const lvl of [1, 2, 3]) {
    const c = conches({ charm: lvl }), text = says(K, 'charm', lvl), nums = (text.match(/\d[\d,]*/g) || []).map((s) => +s.replace(/,/g, ''));
    line('charm', lvl, text, `first conch after ${Math.round(c.first)} m (${c.firsts.join(', ')}), then every ${Math.round(c.gap)} m on average (${c.n} gaps); none bought: ${Math.round(c0.first)} m and ${Math.round(c0.gap)} m`,
      nums.length >= 4 && near(c.first, nums[0], 0.2) && near(c.gap, nums[2], 0.2) && near(c0.first, nums[1], 0.2) && near(c0.gap, nums[3], 0.2) && c.first < c0.first && c.gap < c0.gap);
  }
  const t = conches({}, { thrift: 1 }), w = K.storeWares.find((x) => x.id === 'thrift'), nums = (w.says().match(/\d[\d,]*/g) || []).map((s) => +s.replace(/,/g, ''));
  line('thrift', '-', w.says(), `first conch after ${Math.round(t.first)} m (${t.firsts.join(', ')}), then every ${Math.round(t.gap)} m; without: ${Math.round(c0.first)} m and ${Math.round(c0.gap)} m (${f2(c0.gap / t.gap)} times as often)`,
    t.first < c0.first && (nums.length ? near(t.first, nums[0], 0.25) : true) && c0.gap / t.gap > 1.6 && c0.gap / t.gap < 2.4);
}

/* ---------- Firm grip, Stowaway ---------- */
{
  const kinds = ['kite', 'float', 'bubble', 'flock', 'cloud'], names = { kite: 'albatross', float: 'puffer fish', flare: 'sea eagle', bubble: 'flying fish', flock: 'tern flock', cloud: 'pelican' };
  for (const lvl of [0, 1, 2, 3]) {
    const k = fresh(), S = k.S, durs = [], hits = [];
    for (const kind of kinds.concat('flare')) { take(k, 9, { sturdy: lvl }, { bare: true, immortal: true }); k.step(30); k.ride(kind); durs.push(S.ride ? S.ride.dur : -1); hits.push(S.ride ? S.ride.hits : -1); }
    const text = lvl ? says(K, 'sturdy', lvl) : 'nothing bought: 10 seconds, the sea eagle 3.5, one knock', nums = (text.match(/\d+(\.\d+)?/g) || []).map(Number), two = /two knocks/.test(text);
    line('sturdy', lvl, text, `the five friends last ${durs.slice(0, 5).join(', ')} s and take ${hits.slice(0, 5).join(', ')} knocks; the sea eagle lasts ${durs[5]} s`,
      durs.slice(0, 5).every((d) => d === nums[0]) && durs[5] === nums[1] && hits.slice(0, 5).every((h) => h === (two ? 2 : 1)) && (lvl === 3) === two);
  }
  for (const lvl of [1, 2, 3]) {
    const got = {}, ts = new Set();
    for (let seed = 1; seed <= 400; seed++) { const r = K.perkStow(lvl, seed * 7919); got[r.kind] = (got[r.kind] | 0) + 1; ts.add(r.t); }
    // and in a flight: how long each kind really carries the puffin
    const real = {};
    for (let seed = 1; seed <= (QUICK ? 30 : 90) && Object.keys(real).length < (lvl === 1 ? 2 : 6); seed++) {
      const k = fresh(), S = k.S; take(k, seed, { stowaway: lvl }, { immortal: true });
      for (let n = 0; n < 200 && !S.ride; n++) k.step(1);
      if (S.ride && real[S.ride.kind] === undefined) real[S.ride.kind] = S.ride.dur;
    }
    const text = says(K, 'stowaway', lvl), list = Object.keys(real).map((kd) => `${names[kd] || kd} ${real[kd]} s`).join(', ');
    const want = lvl === 1 ? Object.keys(got).sort().join() === 'float,kite' && Object.values(real).every((d) => d === 6) && /albatross or a puffer fish, for 6 seconds/.test(text)
      : lvl === 2 ? Object.keys(got).length === 6 && Object.keys(real).every((kd) => real[kd] === (kd === 'flare' ? 3.5 : 8)) && real.flare !== undefined && /8 seconds/.test(text) && /sea eagle for its own shorter time/.test(text)
        : Object.keys(got).length === 6 && Object.keys(real).every((kd) => real[kd] === (kd === 'flare' ? 3.5 : 10)) && /full time/.test(text);
    line('stowaway', lvl, text, `over 400 seeds it hides ${Object.keys(got).map((kd) => (names[kd] || kd) + ' ' + got[kd]).join(', ')}; in flight they last: ${list}`, want);
  }
}

/* ---------- Tailwind launch ---------- */
for (const lvl of [1, 2, 3]) {
  const ends = [];
  for (const seed of flySeeds) { const k = fresh(), S = k.S; take(k, seed, { launch: lvl }, { immortal: true }); let on = false, at = -1; cruise(k, 40, () => { const now = !!(S.ride && S.ride.kind === 'launch'); if (on && !now && at < 0) at = S.dist; on = on || now; }); ends.push(at); }
  const text = says(K, 'launch', lvl), num = +(text.match(/about (\d+) m/) || [0, 0])[1];
  line('launch', lvl, text, `the tailwind set the puffin down after ${ends.map((v) => Math.round(v)).join(', ')} m (mean ${Math.round(mean(ends))})`, ends.every((v) => v > 0) && near(mean(ends), num, 0.1));
}

/* ---------- Stragglers, Silver shoals ---------- */
{
  const seeds = flySeeds.slice(0, 3), secs = QUICK ? 60 : 100, b0 = laid({}, seeds, secs), by = (rows) => { const m = new Map(); for (const r of rows) m.set(r.seed + ':' + r.n, r); return m; }, m0 = by(b0);
  for (const lvl of [1, 2, 3]) {
    const got = laid({ stone: lvl }, seeds, secs); let long = 0, short1 = 0, short2 = 0, three = 0, threeSame = 0; const narrow = [];
    for (const r of got) {
      const o = m0.get(r.seed + ':' + r.n); if (!o || o.form !== r.form) continue;
      if (r.form === 'swarm') { narrow.push(1 - r.r1 / o.r1); continue; }
      for (const [a, b] of [[o.birds, r.birds], [o.birds2, r.birds2]]) { if (!a) continue; if (a > 3) { long++; if (a - b === 1) short1++; if (a - b === 2) short2++; } else { three++; if (a === b) threeSame++; } }
    }
    const text = says(K, 'stone', lvl), pct = +(text.match(/about (\d+) percent/) || [0, 0])[1];
    line('stone', lvl, text, `${long} lines of more than three: ${short1} fly one short, ${short2} two short, ${long - short1 - short2} as they were (upright lines are never longer than six); ${threeSame} of ${three} lines of three unchanged; ${narrow.length} swarms ${(mean(narrow) * 100).toFixed(1)}% narrower (${(Math.min(...narrow) * 100).toFixed(0)} to ${(Math.max(...narrow) * 100).toFixed(0)})`,
      long > 50 && short1 + short2 >= 0.95 * long && (lvl < 3 ? short2 === 0 : short2 > 0) && threeSame === three && narrow.length > 3 && near(mean(narrow) * 100, pct, 0.15));
  }
  for (const lvl of [1, 2, 3]) {
    const got = laid({ foam: lvl }, seeds, secs), ratio = [], golds = [];
    for (const r of got) { const o = m0.get(r.seed + ':' + r.n); if (!o || !r.rest || r.fog || o.field < 12) continue; ratio.push(r.field / o.field); golds.push(r.gold); }
    const k = fresh(), S = k.S; take(k, 7, { foam: lvl }, { bare: true, immortal: true }); k.step(20);
    const q = { x: S.camX + k.V.birdX + 400, y: 200, str: { n: 9, got: 0 }, gold: true, ph: 0, done: false }, f = S.foam; k.popBubble(q, S.camX + k.V.birdX);
    const goldPay = S.foam - f, text = says(K, 'foam', lvl), wantGrow = [0, 0.1, 0.2, 0.25][lvl], wantGold = [0, 0, 3, 5][lvl];
    line('foam', lvl, text, `${ratio.length} fields: ${f2(mean(ratio))} times the fish of the same fields with none; golden fish in a field: ${Math.min(...golds)} to ${Math.max(...golds)}; a golden fish pays ${goldPay}`,
      ratio.length > 20 && near(mean(ratio) - 1, wantGrow, 0.25) && (lvl === 1 ? Math.max(...golds) === 0 : Math.min(...golds) === 1 && Math.max(...golds) === 1 && goldPay === wantGold) && (lvl === 1 || text.includes('worth ' + wantGold)));
  }
}

/* ---------- the ones that are a number read at take-off ---------- */
{
  const k = fresh(), S = k.S, off = (lv, o) => { take(k, 7, lv, Object.assign({ immortal: true }, o)); k.step(5); return S.fx; };
  const d0 = off({}).pullR;
  for (const lvl of [1, 2, 3]) {
    let fx = off({ pull: lvl });
    line('pull', lvl, says(K, 'pull', lvl), `fish within ${fx.pullR} units stream in (none bought: ${d0}); ${f2(fx.pullR / 70)} times level 1`, fx.pullR > 0 && near(fx.pullR / 70, [1, 1.5, 2][lvl - 1], 0.08));
    fx = off({ wind: lvl });
    line('wind', lvl, says(K, 'wind', lvl), `${S.windLeft} second winds at take-off`, S.windLeft === lvl);
    fx = off({ tail: lvl }, { bare: true });
    const climb = (lv) => { take(k, 7, lv, { bare: true, immortal: true }); k.step(30); k.down('p'); k.step(90); const v = -S.bird.vy; k.up('p'); return v; };
    const v1 = climb({ tail: lvl }), v0 = climb({}), pct = +(says(K, 'tail', lvl).match(/(\d+) percent/) || [0, 0])[1];
    line('tail', lvl, says(K, 'tail', lvl), `held, the puffin climbs at ${f1(v1)} units a second against ${f1(v0)} with none: ${((v1 / v0 - 1) * 100).toFixed(1)}% faster`, near((v1 / v0 - 1) * 100, pct, 0.08));
    fx = off({ oilskin: lvl });
    let glanced = 0; for (let i = 0; i < 5; i++) if (k.perkGlance()) glanced++;
    line('oilskin', lvl, says(K, 'oilskin', lvl), `${glanced} skuas glanced off, then none`, glanced === lvl);
    fx = off({ gale: lvl });
    const g = (says(K, 'gale', lvl).match(/\d+/g) || []).map(Number);
    line('gale', lvl, says(K, 'gale', lvl), `the streak fills ${f2(fx.streakRate)} times as fast; a gale streak lasts ${fx.galeTime} s (none bought: 6)`, near((fx.streakRate - 1) * 100, g[0], 0.001) && fx.galeTime === g[1]);
    fx = off({ chaser: lvl });
    S.squallOn = true; const times = k.bubbleTimes(); S.squallOn = false;
    line('chaser', lvl, says(K, 'chaser', lvl), `a fish in a squall pays ${times} times (none bought: 2)`, times === lvl + 2 && says(K, 'chaser', lvl).includes(['three', 'four', 'five'][lvl - 1]));
    fx = off({ interest: lvl });
    line('interest', lvl, says(K, 'interest', lvl), `a flight's bank is raised by ${fx.interest} percent`, fx.interest === lvl * 10 && says(K, 'interest', lvl).includes(lvl * 10 + ' percent'));
  }
  // the stores
  const ware = (id) => k.storeWares.find((w) => w.id === id);
  take(k, 7, {}, { immortal: true, stock: { flare: 1 } }); for (let n = 0; n < 480 && !S.ride; n++) k.step(1);
  line('flare', '-', ware('flare').says(), `the flight began on: ${S.ride ? S.ride.kind + ' for ' + S.ride.dur + ' s' : 'nothing'}; left in hand ${k.storeHeld('flare')}`, !!S.ride && S.ride.kind === 'flare' && k.storeHeld('flare') === 0);
  take(k, 7, {}, { immortal: true, stock: { spare: 1 } });
  line('spare', '-', ware('spare').says(), `${S.windLeft} second wind at take-off with none bought`, S.windLeft === 1);
  const b0 = laid({}, [11, 222], 60, { bare: false }), b1 = laid({}, [11, 222], 60, { bare: false, stock: { bait: 1 } });
  take(k, 7, {}, { immortal: true, stock: { bait: 1 } });
  const grow = 1 + 0.1 * (S.fx.stringLen - 4), eels = mean(b1.map((r) => r.eels)), eels0 = mean(b0.map((r) => r.eels));
  line('bait', '-', ware('bait').says(), `fields are laid ${f2(grow)} times as big; a sand eel before ${(eels * 100).toFixed(0)}% of legs (${(eels0 * 100).toFixed(0)}% without)`, near(grow, 1.2, 0.001) && eels === 1 && /fifth bigger/.test(ware('bait').says()) && /every/.test(ware('bait').says()));
}

/* ---------- saves and the bank ---------- */
{
  const OLD = { eye: [25, 120, 500], waters: [40, 180, 700], beak: [60, 300, 1200], stone: [80, 350, 1400], wind: [150, 800, 3000], foam: [50, 250, 1000], pull: [70, 320, 1300], launch: [90, 420, 1600], charm: [120, 500, 2000], sturdy: [100, 450, 1800], tail: [70, 320, 1300], oilskin: [300, 1200, 4000], gale: [90, 400, 1500], chaser: [110, 480, 1800], stowaway: [200, 900, 3500], interest: [150, 700, 2600] };
  const ids = Object.keys(OLD), same = ids.every((id) => { const u = K.UPGRADES.find((x) => x.id === id); return u && u.prices.join() === OLD[id].join(); });
  line('save', '-', 'every upgrade there was keeps its id and its prices', ids.filter((id) => { const u = K.UPGRADES.find((x) => x.id === id); return !u || u.prices.join() !== OLD[id].join(); }).join(',') || 'all 16 as they were', same);
  const k = fresh(), levels = {}; let cost = 0;
  ids.forEach((id, i) => { levels[id] = 1 + i % 3; for (let j = 0; j < levels[id]; j++) cost += OLD[id][j]; });
  k.absorb({ v: 1, era: 3, earned: 60000, levels });
  const kept = ids.every((id) => k.levelOf(id) === levels[id]);
  line('save', '-', 'a save from before loads every upgrade at its old level, and the bank is what was earned less what was spent', `levels kept: ${kept}; bank ${k.bank()} = 60000 - ${cost}`, kept && k.bank() === 60000 - cost && k.levelOf('skid') === 0);
  if (has('skid')) {
    const before = k.bank(), did = k.buy('skid'), back = fresh(); back.absorb(k.progress());
    line('save', '-', 'Skipping stone is bought and saved like the rest', `bought: ${did}; bank ${before} -> ${k.bank()}; loaded again at level ${back.levelOf('skid')} with bank ${back.bank()}`, did === true && before - k.bank() === 60 && back.levelOf('skid') === 1 && back.bank() === k.bank());
  }
  const tabs = k.TABS.map((t) => t.id + ' (' + t.name + '): ' + t.has.join(' ')), placed = k.UPGRADES.filter((u) => k.TABS.some((t) => t.has.indexOf(u.id) >= 0)).length;
  note('tabs: ' + tabs.join(' | '));
  line('shop', '-', 'every upgrade sits on a tab, and the wardrobe is last', `${placed} of ${k.UPGRADES.length} placed; last tab ${k.TABS[k.TABS.length - 1].id}`, placed === k.UPGRADES.length && k.TABS[k.TABS.length - 1].id === 'wardrobe');
}

/* ---------- what a flight banks: the human pilots, with nothing bought and with everything ---------- */
{
  const src = fs.readFileSync(path.join(TOOLS, 'human-pilots.js'), 'utf8'), a = src.indexOf('const SKILLS'), b = src.indexOf('\nconst med');
  const body = src.slice(a, b).replace('for (const u of k.UPGRADES) S.levels[u.id] = 0;', 'for (const u of k.UPGRADES) S.levels[u.id] = FULL === true ? u.prices.length : FULL ? (FULL[u.id] | 0) : 0;');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const make = (FULL) => new Function('clamp', 'process', 'FULL', body + '; return { fly, SKILLS };')(clamp, process, FULL);
  const total = K.UPGRADES.reduce((s, u) => s + u.prices.reduce((x, y) => x + y, 0), 0);
  for (const skill of ['ordinary', 'good']) {
    const out = {};
    for (const FULL of [false, true, { eye: 3, waters: 3, beak: 3, skid: 3 }]) {
      const m = make(FULL), secs = [], fish = [], banked = [], dist = [];
      for (let s = 0; s < (QUICK ? 6 : 20); s++) {
        const k = load(file, { W: 900, H: 640 }), r = m.fly(k, 5000 + s * 104729, m.SKILLS[skill]);
        let n = 0; while (k.S.mode !== 'over' && n++ < 3000) k.step(1);
        secs.push(r.t); fish.push(k.S.foam); banked.push(k.S.banked / (k.TEST_PAY || 1)); dist.push(k.S.dist);
      }
      out[FULL === true ? 'true' : FULL ? 'four' : 'false'] = `${med(secs).toFixed(0)} s, ${med(dist).toFixed(0)} m, ${med(fish)} fish caught, ${med(banked).toFixed(0)} banked (mean ${mean(banked).toFixed(0)})`;
    }
    note(`income, ${skill} pilot, median flight of ${QUICK ? 6 : 20}: nothing bought: ${out.false}  |  only Keen eye, Running tide, Bigger beak and Skipping stone, all at 3: ${out.four}  |  everything bought: ${out.true}`);
    if (skill === 'good') note('(these pilots fly the line: they do not run the sea for a tide row or go after an eel, so a player who does will bank more from those two)');
  }
  note(`prices: every upgrade to the top costs ${total} fish; first levels cost ${K.UPGRADES.map((u) => u.prices[0]).sort((x, y) => x - y).join(', ')}` + (K.TEST_PAY > 1 ? `  (TEST_PAY is ${K.TEST_PAY}: the game banks that many times these figures while testing)` : ''));
}

console.log(bad ? `FAIL (${bad} lines false)` : 'PASS');
process.exit(bad ? 1 : 0);
