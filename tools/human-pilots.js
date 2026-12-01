// (The sleet builder's copy: once a sleet warning has been up for the pilot's reaction time, and the bird is clear of
// the last leg, it makes for the nearest clear height on the way to its target and stays out. NOSLEET=1 flies untaught.)
// Human-like pilots, for pacing (after tools/human-pilots.js): a leg is known only once it is on screen, and then
// only after a reaction time; the aim wanders; the pilot sees its own bird late and cannot change its thumb faster
// than a person can. Everything on (rides, squalls), no upgrades.
//   node human.js <html> [seeds=40]      prints the median flight of each skill at W=360 and W=900. A study, so it ends PASS
//   whenever the three skills come out in order; the targets (beginner 15-25 s, ordinary 40-70 s, good 100-160 s) are printed beside.
const path = require('path');
const { load } = require(path.join(process.env.TOOLS || __dirname, 'harness.js'));
const file = process.argv[2], SEEDS = +process.argv[3] || 40;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SKILLS = {
  beginner: { react: 0.30, sigma: 25, lag: 0.10, toggle: 0.09, change: [0.30, 0.50], goal: [15, 25] },
  ordinary: { react: 0.26, sigma: 17, lag: 0.06, toggle: 0.06, change: [0.25, 0.45], goal: [40, 70] },
  good:     { react: 0.22, sigma: 10, lag: 0.035, toggle: 0.04, change: [0.20, 0.40], goal: [100, 160] },
};
function rng32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function fly(k, seed, P) {
  const S = k.S, V = k.V, T = k.TUNE;
  k.hooks.bare = false;
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  const r = rng32((seed ^ 0xC0FFEE) >>> 0), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / Math.sqrt(0.5); };
  const seen = new Map(), hist = [], sides = new Map();
  let dodged = -1, held = false, steps = 0, lastToggle = -9, noise = 0, noiseAt = 0, prevLeg = null;
  while (S.mode === 'playing' && steps < 300 * 120) {
    const b = S.bird, wx = S.camX + V.birdX, t = steps / 120;
    for (const st of S.stacks) if (!seen.has(st.n) && st.x - S.camX < V.W - 10) seen.set(st.n, t);
    if (t >= noiseAt) { noise = gauss() * P.sigma; noiseAt = t + P.change[0] + r() * (P.change[1] - P.change[0]); }
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    const known = next && seen.has(next.n) && t - seen.get(next.n) >= P.react;
    let target = prevLeg ? prevLeg.line : V.seaY - T.floor;      // nothing known ahead: stay on the last line (at the start, the run)
    if (known) {
      const from = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null;
      if (!from) target = next.line;
      else { const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(90, (Math.abs(next.line - from.line) + 60) / 250 * S.speed)); target = from.line + (next.line - from.line) * clamp((wx - a) / Math.max(1, z - a), 0, 1); }
    }
    // A skua that has fixed its height, once the player has had time to take it in: pick a side once (towards the way
    // ahead if it is known), then stay well beyond its lane on that side until it has gone by.
    const hunting = S.skuas.filter((q) => q.state >= 2 && !q.passed && !q.away && !q.done && q.age - q.warn >= P.react).sort((p, q) => (q.warn - q.age) - (p.warn - p.age));
    const berth = 46 + P.sigma * 0.5;
    for (const q of hunting) {
      if (!sides.has(q)) {
        const way = known ? next.line : target, lo = T.ceiling + 2, hi = V.seaY - T.floor;
        const want = (way < q.my - 8 ? -1 : way > q.my + 8 ? 1 : b.y <= q.my ? -1 : 1);
        const fits = (sd) => { const y = q.my + sd * berth; if (y < lo || y > hi) return false; for (const [z, sz] of sides) { if (z === q || z.passed || z.done || z.away) continue; const yz = z.my + sz * berth; if (sz < 0 ? y > yz : y < yz) return false; } return true; };
        sides.set(q, fits(want) ? want : fits(-want) ? -want : want);
      }
      const sd = sides.get(q), y = q.my + sd * berth;
      if (sd < 0 ? target > y : target < y) target = y;
    }
    let sleety = false;
    if (known && dodged === next.n) target = next.line;         // out of its way for a sweep: straight on to the next line
    for (const q of S.sleet || []) {
      if (q.done || !(q.hot | q.cold) || process.env.NOSLEET) continue;
      if (q.state === 1 && q.age < P.react) continue;
      if (wx < q.open) continue;                                    // hold the last leg's line until the breather opens
      const m = q.hot ? q.hot : q.cold, top = k.laneTop(), h = (k.laneBot() - top) / q.n, pad = Math.max(18 + P.sigma * 0.5, h * 0.38),   // a person makes for the middle of a clean lane, not its edge
        lane = (y) => clamp(Math.floor((y - top) / h), 0, q.n - 1);
      const way = known ? next.line : target;
      if (next) dodged = next.n;
      const A = k.sleetClear(m, q.n, way, pad), B = k.sleetClear(m, q.n, b.y, pad);
      let crosses = false;
      for (let i = Math.min(lane(A), lane(b.y)); i <= Math.max(lane(A), lane(b.y)); i++) if (m >> i & 1) crosses = true;
      const left = q.hot ? 0 : q.state === 1 ? q.warn - q.age : (1 - q.u) * 2 * k.sleetGap;
      target = q.hot ? (crosses ? B : A) : !crosses || Math.abs(A - b.y) / 380 + 0.25 < left ? k.sleetRoute(m, q.n, b.y, way, pad) : B;
      sleety = true;
    }
    target = clamp(target + (hunting.length || sleety ? noise * 0.4 : noise), T.ceiling, V.seaY - T.floor);
    hist.push([b.y, b.vy]); const old = hist[Math.max(0, hist.length - 1 - Math.round(P.lag * 120))];
    const y = old[0], vy = old[1], ride = S.ride;
    let want;
    if (ride && ride.kind === 'bubble') { want = held; const off = y + vy * 0.08 - target; if (t - lastToggle > 0.15 && ((ride.dir > 0 && off > 10) || (ride.dir < 0 && off < -10))) { k.down('p'); k.up('p'); lastToggle = t; } }
    else if (ride && ride.kind === 'float') want = y + vy * 0.14 < target;
    else if (ride && ride.kind !== 'flock' && ride.kind !== 'launch') want = y + vy * 0.14 > target;
    else want = (vy < 0 ? y - vy * vy / (2 * T.gravity) : y + vy * 0.03 + (vy * T.check) ** 2 / (2 * (T.lift * T.snap - T.gravity))) > target;
    if (!S.hold) held = false;
    if (want !== held && t - lastToggle >= P.toggle) { if (want) k.down('p'); else k.up('p'); held = want; lastToggle = t; }
    k.step(1); steps++;
  }
  if (process.env.DEBUG && S.cause === 'sleet') {
    const q = S.sleet.find((z) => !z.done) || {}, b = S.bird, top = k.laneTop(), h = (k.laneBot() - top) / (q.n || 4), pace = k.forceAt(q.leg || 0).speed * 1.2;
    console.log(`  sleet: seed ${seed} W=${V.W} leg ${S.threaded} lanes ${q.n} mask ${q.mask} v ${(q.v || 0).toFixed(2)} warn ${(q.warn || 0).toFixed(2)} lead ${((q.open - q.at) / pace).toFixed(2)} bird y ${b.y.toFixed(0)} (lane ${((b.y - top) / h).toFixed(2)}) last line ${prevLeg ? prevLeg.line.toFixed(0) : '-'} past it by ${prevLeg ? ((S.camX + V.birdX - prevLeg.x - prevLeg.w) / pace).toFixed(2) : '-'} s, ride ${S.ride ? S.ride.kind : '-'}`);
  }
  return { t: steps / 120, legs: S.threaded, dist: S.dist, cause: S.cause };
}
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
let ok = true; const meds = {};
for (const W of [360, 900]) for (const skill of Object.keys(SKILLS)) {
  const ts = [], legs = [], dist = [], causes = {};
  for (let s = 0; s < SEEDS; s++) { const r = fly(load(file, { W, H: 640 }), 5000 + s * 104729, SKILLS[skill]); ts.push(r.t); legs.push(r.legs); dist.push(r.dist); causes[r.cause] = (causes[r.cause] || 0) + 1; }
  const sorted = ts.slice().sort((a, b) => a - b), g = SKILLS[skill].goal;
  meds[W + skill] = med(ts);
  console.log(`W=${W} ${skill.padEnd(8)}: median ${med(ts).toFixed(1)} s (goal ${g[0]}-${g[1]}), quartiles ${sorted[SEEDS >> 2].toFixed(1)}-${sorted[(SEEDS * 3) >> 2].toFixed(1)} s, median ${med(legs)} legs, ${med(dist).toFixed(0)} m, ended by ${JSON.stringify(causes)}, down at leg ${JSON.stringify(Object.entries(legs.reduce((h, n) => (h[n] = (h[n] || 0) + 1, h), {})).sort((x, y) => y[1] - x[1]).slice(0, 6).map((e) => e[0] + 'x' + e[1]).join(' '))}`);
}
for (const W of [360, 900]) if (!(meds[W + 'beginner'] <= meds[W + 'ordinary'] && meds[W + 'ordinary'] <= meds[W + 'good'])) ok = false;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
