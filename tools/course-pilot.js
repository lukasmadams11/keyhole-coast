// (The sleet builder's copy: it knows sleet. Out in the open air it leaves a marked lane for the nearest clear height
// on the way to its target, and stays out until the sweep is over. FULL=90 sets how far the full flights go; NOSLEET=1
// flies it untaught. Sleet hits are counted beside the rest.)
// The course's fairness proof: a pilot that presses and lets go, steering along the legs' lines.
//   node pilot.js <html> [seeds=30]        (the harness is found in ../tools, or in $TOOLS; LEGS=120 SECS=150)
// Bare flights (hooks.bare on) at W=360 and W=900, with no upgrades and with all of them: the pilot is never hit.
// For each it prints the forms seen, the least clear air round a line, the least the pilot had, the mean time
// between legs inside bursts and the mean breather. Then: a puffin that never presses and one that only holds
// must both be down inside 6 seconds on every seed. Full flights (rides, squalls) are flown too, for the record.
const path = require('path');
const { load } = require(path.join(process.env.TOOLS || __dirname, 'harness.js'));
const file = process.argv[2], SEEDS = +process.argv[3] || 30;
if (!file) { console.log('usage: node pilot.js <html> [seeds]'); console.log('FAIL'); process.exit(1); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fly(k, seed, o) {
  const S = k.S, V = k.V, T = k.TUNE, HIT = k.HIT;
  k.hooks.bare = o.bare;
  for (const u of k.UPGRADES) S.levels[u.id] = o.max ? u.prices.length : 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  const legs = new Map(), out = { sleet: 0, hits: 0, forms: {}, air: 999, lineAir: 999, reachOver: -999, gate: 999, beatT: 0, beatN: 0, restT: 0, restN: 0, burst: 0, bursts: 0, idle: 0 };
  let dodged = -1, held = false, steps = 0, winds = S.windLeft, lastRide = null, lastHits = 0, prevLeg = null;
  const press = (v) => { if (v !== held) { if (v) k.down('pilot'); else k.up('pilot'); held = v; } };
  const sides = new Map();
  while (S.mode === 'playing' && S.threaded < o.legs && steps < o.secs * 120) {
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY;
    // note each leg once, as the course lays it
    for (const st of S.stacks) {
      if (legs.has(st.n)) continue;
      legs.set(st.n, st);
      out.forms[st.form] = (out.forms[st.form] || 0) + 1;
      // the clear air round its line: to every place a circle can be while the puffin is anywhere over the leg
      let room = 999;
      for (let x = st.x - 24; x <= st.x + st.w + 24; x += 3) {
        const c = k.legAt(st, x);
        for (let j = 0; j < c.length; j += 3) if (Math.abs(c[j] - x) < 30 + c[j + 2]) room = Math.min(room, Math.abs(c[j + 1] - st.line) - c[j + 2]);
      }
      out.lineAir = Math.min(out.lineAir, room);
      if (st.form === 'gate') out.gate = Math.min(out.gate, st.gap - 2 * k.forceAt(st.n).room);     // the squeeze: never less than twice the stage's room
      // every circle inside the leg's boxes, wherever the puffin is
      const boxes = k.legBoxes(st);
      for (let x = st.x - 300; x <= st.x + st.w + 300; x += 7) {
        const c = k.legAt(st, x);
        for (let j = 0; j < c.length; j += 3) if (!boxes.some((q) => c[j] - c[j + 2] >= q[0] - 0.01 && c[j] + c[j + 2] <= q[2] + 0.01 && c[j + 1] - c[j + 2] >= q[1] - 0.01 && c[j + 1] + c[j + 2] <= q[3] + 0.01)) out.boxBad = `seed ${seed} leg ${st.n} ${st.form}`;
      }
      if (st.line < T.ceiling - 1e-6 || st.line > sea - T.floor + 1e-6) out.reachOver = 999;
      const was = legs.get(st.n - 1);
      if (was) {                                                   // the reach rule: what 250 units a second covers in the open air between them, less 20
        const free = st.x - (was.x + was.w), pace = k.forceAt(st.n).speed * (k.squallAt(st.n) || k.squallAt(st.n - 1) ? 1.2 : 1);
        out.reachOver = Math.max(out.reachOver, Math.abs(st.line - was.line) - Math.max(0, (free - 36) / pace * 250 - 20));
        if (st.n >= 3) {
          if (st.rest) { out.restT += free / pace; out.restN++; out.bursts++; } else { out.beatT += free / pace; out.beatN++; }
          out.burst++;
          if (!st.rest) out.idle = Math.max(out.idle, free / pace);
        }
      }
    }
    // where the course expects the puffin, a little ahead of where it is
    let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    let target = sea * 0.46;
    if (next) {
      const from = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null, look = wx + S.speed * 0.02;
      const riding = S.ride && S.ride.kind !== 'flock' && S.ride.kind !== 'launch';
      if (!from) target = next.line;
      else if (riding) target = wx > from.x + from.w + 16 ? next.line : from.line;
      else {                                                       // hold the last line until it must leave for the next, as a player does through a breather
        const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(60, (Math.abs(next.line - from.line) + 20) / 250 * S.speed));
        target = from.line + (next.line - from.line) * clamp((look - a) / Math.max(1, z - a), 0, 1);
      }
    }
    // A skua that has fixed its height: pick a side once (towards the way ahead where there is room), then stay beyond
    // its lane on that side until it has gone by. With two, the one that arrives first has the last word.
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
    // Sleet: once clear of the last leg, make for the clear height nearest the target if there is time to reach it,
    // else the one nearest the bird; while a sweep blows, never cross a swept lane.
    let inSleet = false;
    if (next && dodged === next.n) target = next.line;             // out of its way for a sweep: straight on to the next line, not back to the last
    for (const q of S.sleet || []) {
      if (q.done || !(q.hot | q.cold)) continue;
      if (q.hot && k.sleetHits(q.hot, q.n, b.y + 2, b.y - 6.8)) inSleet = true;
      if (process.env.NOSLEET || wx < q.open) continue;              // the warning may begin while the last leg of the burst is still passing: hold its line until the breather opens
      const m = q.hot ? q.hot : q.cold, top = k.laneTop(), h = (k.laneBot() - top) / q.n, lane = (y) => clamp(Math.floor((y - top) / h), 0, q.n - 1);
      if (next) dodged = next.n;
      // the way ahead: the next line once the sweep is all there is to mind, else wherever the pilot was already going
      const way = next && wx > q.open - 1 ? next.line : target;
      const A = k.sleetClear(m, q.n, way, 20), B = k.sleetClear(m, q.n, b.y, 20);
      let crosses = false;
      for (let i = Math.min(lane(A), lane(b.y)); i <= Math.max(lane(A), lane(b.y)); i++) if (m >> i & 1) crosses = true;
      const left = q.hot ? 0 : q.state === 1 ? q.warn - q.age : (1 - q.u) * 2 * k.sleetGap;
      // in the warning: the safe lanes that cost least from here to the next line; in the sweep: stay in these ones
      target = q.hot ? (crosses ? B : A) : !crosses || Math.abs(A - b.y) / 380 + 0.2 < left ? k.sleetRoute(m, q.n, b.y, way, 20) : B;
    }
    const ride = S.ride;
    if (ride && ride.kind === 'bubble') {                          // a tap turns it over
      const off = b.y + b.vy * 0.08 - target;
      if ((ride.dir > 0 && off > 10) || (ride.dir < 0 && off < -10)) { k.down('pilot'); k.up('pilot'); held = false; }
    } else if (ride && ride.kind === 'float') press(b.y + b.vy * 0.14 < target);       // hold to sink
    else if (ride && ride.kind !== 'flock' && ride.kind !== 'launch') press(b.y + b.vy * 0.14 > target);
    else {
      // its own wings: hold while letting go now would leave it under the line once the climb or the fall is spent
      const pull = T.gravity;
      const rest = b.vy < 0 ? b.y - b.vy * b.vy / (2 * pull) : b.y + b.vy * 0.03 + (b.vy * T.check) ** 2 / (2 * (T.lift * T.snap - pull));
      if (!S.hold && held) held = false;                           // a ride that ran out let go of the thumb: press again
      press(rest > target);
    }
    const hits0 = out.hits;
    k.step(1); steps++;
    // hits: a second wind spent, a ride knocked, or the flight ended
    if (S.windLeft < winds) { out.hits++; winds = S.windLeft; }
    if (S.ride && S.ride === lastRide && S.ride.hits < lastHits) out.hits++;
    if (out.hits > hits0 && inSleet) out.sleet++;
    if (process.env.DEBUG && out.hits > hits0 && !inSleet) console.log(`  other hit: seed ${seed} W=${V.W} leg ${S.threaded} ${next ? next.form : ''} ${next && next.rest ? 'after a breather' : 'in a burst'}${next && dodged === next.n ? ', after a sweep' : ''}${k.squallAt(S.threaded) ? ', squall' : ''} bird y ${b.y.toFixed(0)} target ${target.toFixed(0)} line ${next ? next.line.toFixed(0) : '-'}`);
    if (process.env.DEBUG && ((out.hits > hits0 && inSleet) || (S.mode !== 'playing' && S.cause === 'sleet'))) {
      const q = S.sleet.find((z) => z.hot) || {}, top = k.laneTop(), h = (k.laneBot() - top) / (q.n || 4);
      console.log(`  sleet hit: seed ${seed} W=${V.W} leg ${S.threaded} lanes ${q.n} mask ${q.mask} state ${q.state} v ${(q.v || 0).toFixed(2)} warn ${(q.warn || 0).toFixed(2)} lead ${(((q.open - q.at) / (k.forceAt(q.leg || 0).speed * 1.2)) || 0).toFixed(2)} bird y ${b.y.toFixed(0)} (lane ${((b.y - top) / h).toFixed(2)}) vy ${b.vy.toFixed(0)} target ${target.toFixed(0)} last line ${prevLeg ? prevLeg.line.toFixed(0) : '-'} next line ${next ? next.line.toFixed(0) : '-'} ride ${S.ride ? S.ride.kind : lastRide ? 'was ' + lastRide.kind : '-'} speed ${S.speed.toFixed(0)}`);
    }
    lastRide = S.ride; lastHits = S.ride ? S.ride.hits : 0;
    // the clear air it really had: from its two hit circles to the circles of the leg it is passing
    if (S.mode === 'playing' && S.ghost <= 0 && !(ride && (ride.kind === 'launch' || ride.kind === 'flare'))) {
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle), wx2 = S.camX + V.birdX;
      const cs = [[wx2 + HIT.body.x * ca - HIT.body.y * sa, b.y + HIT.body.x * sa + HIT.body.y * ca, HIT.body.r], [wx2 + HIT.head.x * ca - HIT.head.y * sa, b.y + HIT.head.x * sa + HIT.head.y * ca, HIT.head.r]];
      for (const st of S.stacks) {
        if (wx2 + 40 < st.x || wx2 - 40 > st.x + st.w) continue;
        const c = k.legAt(st, wx2);
        for (const q of cs) for (let j = 0; j < c.length; j += 3) {
          const air = Math.hypot(c[j] - q[0], c[j + 1] - q[1]) - c[j + 2] - q[2];
          if (air < out.air) {
            const was = legs.get(st.n - 1);
            out.air = air; out.where = `seed ${seed} leg ${st.n} ${st.form}${st.rest ? ' (after a breather)' : ''}${st.fog ? ' (fog)' : ''}, line ${was ? (st.line - was.line).toFixed(0) : '?'} from the last, speed ${S.speed.toFixed(0)}${ride ? ', on ' + ride.kind : ''}`;
          }
        }
      }
    }
  }
  if (S.mode !== 'playing') { if (S.cause === 'sleet') out.sleet++; out.hits++; out.died = `seed ${seed} at leg ${S.threaded} (${S.cause}) after ${(steps / 120).toFixed(1)} s`; }
  press(false);
  out.legs = S.threaded; out.secs = steps / 120; out.cause = S.mode === 'playing' ? '' : S.cause; out.dist = S.dist;
  return out;
}

// A puffin that never presses, and one that only holds: how long each lasts.
function lasts(k, seed, hold) {
  const S = k.S;
  k.hooks.bare = true;
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  if (hold) k.down('pilot');
  let steps = 0;
  while (S.mode === 'playing' && steps < 30 * 120) { k.step(1); steps++; }
  return { t: steps / 120, cause: S.cause };
}

let ok = true;
const line = (s) => console.log(s);
for (const bare of [true, false]) for (const W of [360, 900]) for (const max of [false, true]) {
  const o = { bare, max, legs: bare ? +process.env.LEGS || 120 : +process.env.FULL || 90, secs: +process.env.SECS || 150 };
  let sleet = 0, where = '', clean = 0, made = 0, hits = 0, air = 999, lineAir = 999, reachOver = -999, gate = 999, legsSum = 0, secs = 0, dist = 0, boxBad = '', died = '';
  let beatT = 0, beatN = 0, restT = 0, restN = 0, burst = 0, bursts = 0, idle = 0;
  const forms = {}, causes = {};
  for (let s = 0; s < SEEDS; s++) {
    const k = load(file, { W, H: 640 }), r = fly(k, 1000 + s * 7919, o);
    if (!r.hits) clean++;
    if (r.legs >= o.legs || !r.cause) made++;
    if (r.air < air) where = r.where;
    if (r.boxBad) boxBad = r.boxBad;
    if (r.died && !died) died = r.died;
    sleet += r.sleet; hits += r.hits; air = Math.min(air, r.air); lineAir = Math.min(lineAir, r.lineAir); reachOver = Math.max(reachOver, r.reachOver); gate = Math.min(gate, r.gate);
    legsSum += r.legs; secs += r.secs; dist += r.dist;
    beatT += r.beatT; beatN += r.beatN; restT += r.restT; restN += r.restN; burst += r.burst; bursts += r.bursts; idle = Math.max(idle, r.idle);
    for (const f in r.forms) forms[f] = (forms[f] || 0) + r.forms[f];
    if (r.cause) causes[r.cause] = (causes[r.cause] || 0) + 1;
  }
  const pass = !bare || (hits === 0 && made === SEEDS && lineAir >= 40 - 1e-6 && reachOver <= 0.01 && gate >= -0.01 && !boxBad);
  if (!pass) ok = false;
  line(`${bare ? 'bare' : 'full'} W=${W} upgrades=${max ? 'max ' : 'none'}: ${made}/${SEEDS} flights reached leg ${o.legs} or ${o.secs} s, ${hits} hits (${sleet} of them sleet), ${clean} untouched, mean ${(legsSum / SEEDS).toFixed(0)} legs in ${(secs / SEEDS).toFixed(0)} s (${(dist / SEEDS).toFixed(0)} m)` +
    `${died ? ', first down: ' + died : ''}, ended by ${JSON.stringify(causes)}\n    forms ${JSON.stringify(forms)}\n    least clear air round a line ${lineAir.toFixed(1)}, least the pilot had ${air.toFixed(1)} (${where}), most over the reach rule ${reachOver.toFixed(2)}, narrowest gate less twice the room ${gate.toFixed(1)}` +
    `${boxBad ? ', A CIRCLE OUTSIDE legBoxes: ' + boxBad : ''}\n    in bursts: mean ${(beatT / beatN).toFixed(2)} s of open air between legs (most ${idle.toFixed(2)} s), mean ${(burst / bursts).toFixed(1)} legs a burst; mean breather ${(restT / restN).toFixed(2)} s  ${bare ? (pass ? 'ok' : 'NOT OK') : '(for the record)'}`);
}
for (const W of [360, 900]) for (const hold of [false, true]) {
  let most = 0, least = 99, slow = '';
  const causes = {};
  for (let s = 0; s < SEEDS; s++) {
    const seed = 1000 + s * 7919, r = lasts(load(file, { W, H: 640 }), seed, hold);
    if (r.t > most) { most = r.t; slow = 'seed ' + seed; }
    least = Math.min(least, r.t);
    causes[r.cause] = (causes[r.cause] || 0) + 1;
  }
  const pass = most < 6;
  if (!pass) ok = false;
  line(`W=${W} a puffin that ${hold ? 'only holds  ' : 'never presses'}: lasts ${least.toFixed(2)} to ${most.toFixed(2)} s (${slow}), ended by ${JSON.stringify(causes)}  ${pass ? 'ok' : 'NOT OK'}`);
}
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
