// Regression: 30 deterministic hold-to-fly autopilot flights (the pilot follows each leg's line and steps aside from a
// locked skua) must come out exactly as they were recorded.
// (Crash builder's copy. Two differences from tools/traces.js, both so that it reads the FLIGHT and not the tumble after it:
//  the metres column is the distance at the hit (see hitMetres), and no sample is hashed on the step of the hit itself.
//  Its baseline, expected-flight.txt beside it, was written by this script from the untouched base.html.)
// node traces.js <html>     Sets hooks.bare (no rides, no launch, no squalls, no streak, no stores) so only the plain
// course and the flight itself are measured. EXPECT=<file> names the baseline (default: expected.txt beside this script).
const fs = require('fs');
const { load } = require(__dirname + '/harness');
const k = load(process.argv[2], { W: 900, H: 640 });
k.hooks.bare = !process.env.FULL; if (process.env.CALM) k.hooks.calm = true; if (process.env.RND) { let s = +process.env.RND; Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const S = k.S, V = k.V, base = process.env.EXPECT || __dirname + '/expected.txt';
const fnv = (h, n) => { n = n | 0; h ^= n & 0xffff; h = Math.imul(h, 16777619); h ^= (n >>> 16) & 0xffff; return Math.imul(h, 16777619) >>> 0; };
const str = (h, s) => { for (let i = 0; i < s.length; i++) h = fnv(h, s.charCodeAt(i)); return h; };
function run(cfg) {
  const { seed, levels = {}, startAt = 0, maxSteps = 120 * 240, lead = 0.1 } = cfg;
  for (const id of Object.keys(S.levels)) delete S.levels[id];
  Object.assign(S.levels, levels);
  S.mode = 'over'; S.paused = false; S.shopOpen = false; S.overShown = true;
  S.t = 0; S.camX = 0; S.prevCamX = 0; S.chop = 1; S.earned = 0; S.best = 0; S.far = 0;
  k.up('pilot');
  k.startFlight(seed);
  if (startAt) { S.spawned = startAt; S.threaded = startAt; }
  let h = 2166136261, hc = 2166136261, seen = -1, steps = 0, presses = 0, winds = 0, lastWind = S.windLeft, held = false, prevLeg = null;
  const T = k.TUNE, sides = new Map();
  while (S.mode === 'playing' && steps < maxSteps) {
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY;
    // the way: hold the last leg's line until it is time to leave for the next one's
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    let target = sea - T.floor;
    if (next) {
      const from = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null;
      if (!from) target = next.line;
      else { const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(60, (Math.abs(next.line - from.line) + 20) / 250 * S.speed)); target = from.line + (next.line - from.line) * Math.max(0, Math.min(1, (wx - a) / Math.max(1, z - a))); }
    }
    // a skua that has fixed its height: pick a side once, and stay beyond its lane on that side until it has gone by
    for (const q of S.skuas) {
      if (!(q.state >= 2) || q.passed || q.away || q.done) continue;
      if (!sides.has(q)) { const want = next && next.line < q.my ? -1 : 1, y = q.my + want * 46; sides.set(q, y < T.ceiling + 2 ? 1 : y > sea - T.floor ? -1 : want); }
      const sd = sides.get(q), y = q.my + sd * 46;
      if (sd < 0 ? target > y : target < y) target = y;
    }
    const rest = b.vy < 0 ? b.y - b.vy * b.vy / (2 * T.gravity) : b.y + b.vy * lead * 0.3 + (b.vy * T.check) ** 2 / (2 * (T.lift * T.snap - T.gravity));
    const want = rest > target;                    // hold while letting go now would leave the puffin under its way
    if (!S.hold) held = false;
    if (want !== held) { if (want) { k.down('pilot'); presses++; } else k.up('pilot'); held = want; }
    k.step(1); steps++;
    if (process.env.RENDER && steps % 2 === 0) k.render();
    if (S.windLeft < lastWind) { winds++; lastWind = S.windLeft; }
    for (const st of S.stacks) if (st.n > seen) {
      seen = st.n;
      hc = fnv(hc, Math.round(st.x * 8)); hc = fnv(hc, Math.round(st.gapY * 8)); hc = fnv(hc, Math.round(st.gap * 8));
      hc = fnv(hc, Math.round((st.line === undefined ? 0 : st.line) * 8)); hc = str(hc, String(st.form || ''));
      hc = fnv(hc, st.w * 16 + (st.fog ? 1 : 0) + (st.close ? 2 : 0) + st.pay * 4);
    }
    if (steps % 6 === 0 && S.mode === 'playing') {   // the flight only: a sample on the very step of the hit would read the knocked puffin (its first tumbling vy), which is the crash, not the flight
      h = fnv(h, Math.round(b.y * 64)); h = fnv(h, Math.round(b.vy * 16) + 100000); h = fnv(h, Math.round(S.camX * 16));
      h = fnv(h, S.score * 1000 + S.threaded); h = fnv(h, S.eels.length * 100 + S.skuas.length * 10 + S.gusts.length);
      h = fnv(h, S.windLeft * 10 + (S.ghost > 0 ? 1 : 0)); h = fnv(h, Math.round(S.dist * 4));
    }
  }
  k.up('pilot');
  let tail = 0;
  while (S.mode !== 'over' && tail < 3000) { k.step(1); tail++; }
  // The tumble build: the recorded metres are the FLIGHT's, as they stood at the hit (S.tumble.hitDist). The skid after it adds more and is not part of the trace.
  const hitMetres = Math.round(S.mode !== 'playing' && S.tumble ? S.tumble.hitDist : S.dist);
  return [seed, startAt, Object.values(levels).join('') || '-', steps, presses, S.threaded, hitMetres, S.caught, S.score, winds, S.cause || 'alive', k.forceAt(S.threaded).n, h.toString(16), hc.toString(16)].join(' ');
}
const L3 = { eye: 3, waters: 3, beak: 3, stone: 3, wind: 3, tail: 3 };
const cfgs = [];
for (const seed of [11, 222, 3333, 44444, 555555, 7, 90210, 31337]) cfgs.push({ seed });
for (const seed of [11, 222, 3333, 7]) cfgs.push({ seed, startAt: 26 }, { seed, startAt: 56 }, { seed, startAt: 98 }, { seed, startAt: 130 });
for (const seed of [11, 222, 3333]) cfgs.push({ seed, levels: L3 }, { seed, levels: L3, startAt: 45 });
// WRITE=1 re-baselines on purpose, after a change that is MEANT to alter the course or the flight. Never use it to make a failure go away.
if (process.env.WRITE) { const rows = cfgs.map(run); fs.writeFileSync(base, rows.join('\n') + '\n'); console.log('wrote a new baseline of ' + rows.length + ' flights to ' + base); process.exit(0); }
const want = fs.readFileSync(base, 'utf8').trim().split('\n');
let same = 0;
cfgs.forEach((cfg, i) => { const got = run(cfg); if (got === want[i]) same++; else console.log('DIFF\n  now:', got, '\n  was:', want[i]); });
console.log('head: seed startAt levels steps presses legs metres eels score winds cause force trace course');
console.log(same === cfgs.length ? `TRACES PASS ${same}/${cfgs.length}` : `TRACES FAIL ${same}/${cfgs.length}`);
process.exit(same === cfgs.length ? 0 : 1);
