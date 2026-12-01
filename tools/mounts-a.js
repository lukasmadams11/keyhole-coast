// Can the albatross, the puffer and the sea eagle follow the course?
//   node mount-course.js <html> [seeds=6]        (the harness is found in ../tools, or in $TOOLS)
// Each mount is forced on, one ride after another, and flown through 40 legs from leg 10 and from leg 45 by a pilot
// that steers it as its how-line says (the course pilot's own steering: follow each leg's line, step aside from a
// locked skua). Printed: knocks per 100 legs (a ride knocked away, or the flight ended), and how far from the line
// it was as it passed each leg. The sea eagle cannot be knocked: for it, the legs it ploughed through are counted.
// PASS when the albatross and the puffer take no more than 3 knocks per 100 legs from leg 10.
const path = require('path');
const { load } = require(path.join(process.env.TOOLS || __dirname, 'harness.js'));
const file = process.argv[2], SEEDS = +process.argv[3] || 6;
if (!file) { console.log('usage: node mount-course.js <html> [seeds]'); console.log('FAIL'); process.exit(1); }

function fly(k, seed, kind, from, legsToFly) {
  const S = k.S, V = k.V, T = k.TUNE;
  k.hooks.bare = !process.env.FULL;        // the plain course by default: this test is about following the line (FULL=1 adds squalls and their sleet, which this pilot is not taught)
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  S.spawned = from; S.threaded = from;
  const out = { knocks: 0, downs: 0, legs: 0, through: 0, off: 0, offN: 0, offMax: 0, vyMax: 0 };
  let held = false, steps = 0, prevLeg = null, broken = S.tally.broken | 0, lastBroke = null;
  const press = (v) => { if (v !== held) { if (v) k.down('pilot'); else k.up('pilot'); held = v; } };
  const sides = new Map(), seen = new Set();
  while (S.mode === 'playing' && S.threaded < from + legsToFly && steps < 400 * 120) {
    if (!S.ride || S.ride.kind !== kind) { if (S.ride) k.rideOver(false); k.ride(kind); held = !!S.hold; }
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY;
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    let target = sea * 0.46;
    if (next) {
      const was = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null;
      target = !was ? next.line : wx > was.x + was.w + 16 ? next.line : was.line;
      if (!seen.has(next.n) && wx >= next.x + next.w / 2) {       // passing the middle of a leg: how far off its line?
        seen.add(next.n);
        const d = Math.abs(b.y - next.line); out.off += d; out.offN++; out.offMax = Math.max(out.offMax, d);
      }
    }
    const hunting = S.skuas.filter((q) => q.state >= 2 && !q.passed && !q.away && !q.done).sort((p, q) => (q.warn - q.age) - (p.warn - p.age));
    for (const q of hunting) {
      if (!sides.has(q)) {
        const way = next ? next.line : target, lo = T.ceiling + 2, hi = sea - T.floor;
        const want = (way < q.my ? -1 : way > q.my ? 1 : b.y <= q.my ? -1 : 1);
        const fits = (sd) => { const y = q.my + sd * 46; return y >= lo && y <= hi; };
        sides.set(q, fits(want) ? want : fits(-want) ? -want : want);
      }
      const sd = sides.get(q), y = q.my + sd * 46;
      if (sd < 0 ? target > y : target < y) target = y;
    }
    if (process.env.HANDS === 'off') press(false);                 // a check on the test itself: nobody steering must be knocked
    else if (kind === 'float') press(b.y + b.vy * 0.14 < target);  // hold to squeeze it down
    else press(b.y + b.vy * 0.14 > target);                       // hold to climb
    k.step(1); steps++;
    out.vyMax = Math.max(out.vyMax, Math.abs(b.vy));
    if ((S.tally.broken | 0) > broken) { out.knocks += (S.tally.broken | 0) - broken; broken = S.tally.broken | 0; }
    if (S.ride && S.ride.broke && S.ride.broke !== lastBroke) { lastBroke = S.ride.broke; out.through++; }
  }
  if (S.mode !== 'playing') { out.downs++; out.knocks++; out.cause = S.cause; }
  press(false);
  out.legs = S.threaded - from;
  return out;
}

let ok = true;
for (const kind of ['kite', 'float', 'flare']) for (const from of [10, 45]) {
  const sum = { knocks: 0, downs: 0, legs: 0, through: 0, off: 0, offN: 0, offMax: 0, vyMax: 0 };
  for (const W of [360, 900]) for (let s = 0; s < SEEDS; s++) {
    const k = load(file, { W, H: 640 }), r = fly(k, 1000 + s * 7919, kind, from, 40);
    for (const f of ['knocks', 'downs', 'legs', 'through', 'off', 'offN']) sum[f] += r[f];
    sum.offMax = Math.max(sum.offMax, r.offMax); sum.vyMax = Math.max(sum.vyMax, r.vyMax);
  }
  const per = sum.knocks / Math.max(1, sum.legs) * 100, name = { kite: 'albatross', float: 'puffer fish', flare: 'sea eagle' }[kind];
  const pass = kind === 'flare' ? sum.downs === 0 : from > 10 || per <= 3;
  if (!pass) ok = false;
  console.log(`${name.padEnd(11)} from leg ${String(from).padEnd(2)}: ${sum.legs} legs, ${kind === 'flare' ? 'ploughed through ' + (sum.through / Math.max(1, sum.legs) * 100).toFixed(1) + ' legs per 100' : sum.knocks + ' knocks = ' + per.toFixed(1) + ' per 100 legs'}` +
    `, flights ended ${sum.downs}, off the line by ${(sum.off / Math.max(1, sum.offN)).toFixed(1)} mean, ${sum.offMax.toFixed(0)} most, fastest climb or sink ${sum.vyMax.toFixed(0)}  ${pass ? 'ok' : 'NOT OK'}`);
}
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
