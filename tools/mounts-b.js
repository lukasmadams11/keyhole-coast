// Can each animal follow the course? One ride is forced again and again and flown as its how-line says, through
// 40 legs from leg 10 and from leg 45, at W=360 and W=900, and the knocks are counted per 100 legs.
//   node mount-pilot.js <html> [seeds=6]        (TOOLS=<folder with harness.js>; KINDS=bubble,cloud,flock; LIMIT=3)
// The steering is the course pilot's own (tools/course-pilot.js): the fish is tapped over, the pelican is held to climb.
// It also counts, for the tern flock, the fish that came within its reach and still got away, and the pelican's scoops.
const path = require('path');
const { load } = require(path.join(process.env.TOOLS || __dirname, 'harness.js'));
const file = process.argv[2], SEEDS = +process.argv[3] || 6, LIMIT = +process.env.LIMIT || 3;
if (!file) { console.log('usage: node mount-pilot.js <html> [seeds]'); console.log('FAIL'); process.exit(1); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KINDS = (process.env.KINDS || 'bubble,cloud,flock').split(',');

function fly(k, seed, kind, startAt, legsWanted, bare) {
  const S = k.S, V = k.V, T = k.TUNE;
  k.hooks.bare = bare;
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  S.spawned = startAt; S.threaded = startAt;
  const out = { knocks: 0, legs: 0, near: 0, missed: 0, scoops: 0, secs: 0, vyMost: 0, where: [], ternIn: 0, ternOff: 0, ternAhead: 0, ternN: 0 };
  const near = new Set();
  let held = false, steps = 0, winds = S.windLeft, broken = S.tally.broken, lastRide = null, lastHits = 0, prevLeg = null, zapAt = -9;
  const press = (v) => { if (v !== held) { if (v) k.down('pilot'); else k.up('pilot'); held = v; } };
  const sides = new Map();
  while (S.mode === 'playing' && S.threaded < startAt + legsWanted && steps < 240 * 120) {
    if (!S.ride) { k.ride(kind); held = !!S.hold; zapAt = -9; }
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY;
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    let target = sea * 0.46;
    if (next) {
      const from = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null, look = wx + S.speed * 0.02;
      const riding = S.ride && S.ride.kind !== 'flock' && S.ride.kind !== 'launch';
      if (!from) target = next.line;
      else if (riding) target = wx > from.x + from.w + 16 ? next.line : from.line;
      else {
        const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(60, (Math.abs(next.line - from.line) + 20) / 250 * S.speed));
        target = from.line + (next.line - from.line) * clamp((look - a) / Math.max(1, z - a), 0, 1);
      }
    }
    const hunting = S.skuas.filter((q) => q.state >= 2 && !q.passed && !q.away && !q.done).sort((p, q) => (q.warn - q.age) - (p.warn - p.age));
    for (const q of hunting) {
      if (!sides.has(q)) {
        const way = next ? next.line : target, lo = T.ceiling + 2, hi = sea - T.floor;
        const want = (way < q.my ? -1 : way > q.my ? 1 : b.y <= q.my ? -1 : 1);
        const fits = (sd) => { const y = q.my + sd * 46; if (y < lo || y > hi) return false; for (const [z, sz] of sides) { if (z === q || z.passed || z.done || z.away) continue; const yz = z.my + sz * 46; if (sz < 0 ? y > yz : y < yz) return false; } return true; };
        sides.set(q, fits(want) ? want : fits(-want) ? -want : want);
      }
      const sd = sides.get(q), y = q.my + sd * 46;
      if (sd < 0 ? target > y : target < y) target = y;
    }
    const ride = S.ride;
    if (ride && ride.kind === 'bubble') {                          // a tap turns it over
      const off = b.y + b.vy * 0.08 - target;
      if ((ride.dir > 0 && off > 10) || (ride.dir < 0 && off < -10)) { k.down('pilot'); k.up('pilot'); held = false; }
    } else if (ride && ride.kind !== 'flock' && ride.kind !== 'launch') press(b.y + b.vy * 0.14 > target);
    else {
      const pull = T.gravity;
      const rest = b.vy < 0 ? b.y - b.vy * b.vy / (2 * pull) : b.y + b.vy * 0.03 + (b.vy * T.check) ** 2 / (2 * (T.lift * T.snap - pull));
      if (!S.hold && held) held = false;
      press(rest > target);
    }
    const t0 = S.threaded;
    k.step(1); steps++;
    out.vyMost = Math.max(out.vyMost, Math.abs(S.bird.vy));
    let hit = 0;
    if (S.windLeft < winds) { hit++; winds = S.windLeft; }
    if (S.tally.broken > broken) { hit += S.tally.broken - broken; broken = S.tally.broken; }
    if (S.ride && S.ride === lastRide && S.ride.hits < lastHits) hit++;
    lastRide = S.ride; lastHits = S.ride ? S.ride.hits : 0;
    if (hit) { out.knocks += hit; out.where.push(`seed ${seed} leg ${t0} ${next ? next.form : 'skua?'}${next && next.rest ? ' (after a breather)' : ''}`); }
    if (S.ride && S.ride.kind === 'cloud' && S.ride.zapAt !== zapAt && S.ride.zapAt > 0) { zapAt = S.ride.zapAt; out.scoops++; }
    // the terns: is any drawn through a bird of a formation, ahead of the puffin, or far off its path beside a leg?
    if (S.ride && S.ride.kind === 'flock' && S.ride.age > 0.9 && steps % 3 === 0) {
      for (let i = 0; i < 12; i++) {
        const p = k.ternAt(i, S.ride, V.birdX, S.bird.y, false), tx = p[0] + S.camX, ty = p[1];
        out.ternN++;
        if (p[0] > V.birdX - 2) out.ternAhead++;
        for (const st of S.stacks) {
          if (tx < st.x - 12 || tx > st.x + st.w + 12) continue;
          out.ternOff = Math.max(out.ternOff, Math.abs(ty - k.trailY(tx, S.bird.y)));
          const c = k.legAt(st, S.camX + V.birdX);
          for (let j = 0; j < c.length; j += 3) if (Math.hypot(c[j] - tx, c[j + 1] - ty) < c[j + 2] + 4) { out.ternIn++; break; }
        }
      }
    }
    // fish that came within the ride's reach: did any get away?
    const wx2 = S.camX + V.birdX;
    for (const q of S.bubbles) { if (q.x - wx2 > 230) break; if (!near.has(q) && !q.done && Math.hypot(q.x - wx2 - 2, q.y - S.bird.y) < 200) near.add(q); }
    if (steps % 30 === 0) for (const q of near) if (q.done) { out.near++; near.delete(q); } else if (q.x < S.camX - 20) { out.near++; out.missed++; near.delete(q); }
  }
  if (S.mode !== 'playing') { out.knocks++; out.where.push(`seed ${seed} down at leg ${S.threaded} (${S.cause})`); }
  press(false);
  out.legs = S.threaded - startAt; out.secs = steps / 120;
  return out;
}

let ok = true;
const bare = !process.env.FULL;
console.log(`${file}\n${bare ? 'bare course (no squalls)' : 'full flights (squalls and all)'}, ${SEEDS} seeds a cell, 40 legs a flight, no upgrades`);
for (const kind of KINDS) for (const startAt of [10, 45]) {
  let knocks = 0, legs = 0, near = 0, missed = 0, scoops = 0, secs = 0, vy = 0, ternIn = 0, ternOff = 0, ternAhead = 0, ternN = 0; const where = [];
  for (const W of [360, 900]) for (let s = 0; s < SEEDS; s++) {
    const r = fly(load(file, { W, H: 640 }), 2000 + s * 7919, kind, startAt, 40, bare);
    knocks += r.knocks; legs += r.legs; near += r.near; missed += r.missed; scoops += r.scoops; secs += r.secs; vy = Math.max(vy, r.vyMost); ternIn += r.ternIn; ternOff = Math.max(ternOff, r.ternOff); ternAhead += r.ternAhead; ternN += r.ternN;
    for (const w of r.where) if (where.length < 4) where.push(`W=${W} ${w}`);
  }
  const per = knocks / Math.max(1, legs) * 100;
  const pass = kind === 'flock' ? missed <= near * 0.02 && ternIn <= ternN * 0.002 && !ternAhead && ternOff <= 44 : startAt > 10 || per <= LIMIT;
  if (!pass || vy >= 480) ok = false;
  console.log(`${kind.padEnd(6)} from leg ${String(startAt).padEnd(2)}: ${knocks} knocks in ${legs} legs = ${per.toFixed(1)} per 100; fastest climb or sink ${vy.toFixed(0)}; fish in reach ${near}, got away ${missed}` +
    `${kind === 'cloud' ? `; ${scoops} scoops in ${secs.toFixed(0)} s` : ''}${kind === 'flock' ? `; terns drawn through a hazard ${ternIn} of ${ternN} looks, ahead of the puffin ${ternAhead}, furthest off its path beside a leg ${ternOff.toFixed(0)}` : ''}  ${startAt > 10 && kind !== 'flock' ? '(for the record)' : pass ? 'ok' : 'NOT OK'}${where.length ? '\n    ' + where.join('; ') : ''}`);
}
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
