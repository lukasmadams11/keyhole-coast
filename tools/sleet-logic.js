// Sleet bands: the proof.
//   node logic.js <html>        (the harness is found in ../tools, or in $TOOLS)
// 1. What is laid: over 3,000 legs every sweep keeps the lane rules, leaves 0.6 s of breather, and shares its breather
//    with no skua. The same seed lays the same lanes and times at W=360 and W=1400. Bare flights lay none.
// 2. What it does: in open sky at the stage's own pace, a puffin parked in a swept lane is hit on the first step of
//    the sweep and not before; one in a safe lane, hard against the swept edge, is untouched; a second wind inside a
//    sweep survives it; the sea eagle flies through; the warning and the sweep last the same on both screens.
const path = require('path');
const { load } = require(path.join(process.env.TOOLS || __dirname, 'harness.js'));
const file = process.argv[2];
if (!file) { console.log('usage: node logic.js <html>'); console.log('FAIL'); process.exit(1); }
let ok = true;
const say = (good, text) => { if (!good) ok = false; console.log((good ? 'ok   ' : 'BAD  ') + text); };

// ---- 1. the lay ----
function survey(W, seed, legs, bare) {
  const k = load(file, { W, H: 640 }), S = k.S;
  k.hooks.bare = !!bare;
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(seed);
  const sleets = new Set(), skuas = new Set(), stacks = new Map();
  let steps = 0;
  while (S.threaded < legs && steps < 400000) {
    S.ghost = 5; S.pickup = null; S.camX += 240;                       // carried along the course, never hit
    k.step(1); steps++;
    if (S.mode !== 'playing') throw new Error('the survey flight ended: ' + S.cause);
    for (const q of S.sleet) sleets.add(q);
    for (const q of S.skuas) skuas.add(q);
    for (const st of S.stacks) if (!stacks.has(st.n)) stacks.set(st.n, { x: st.x, w: st.w, rest: st.rest, n: st.n });
  }
  return { k, sleets: [...sleets], skuas: [...skuas], stacks };
}
// (distances are measured from the puffin: the course is laid from where it stands, which differs with the screen)
const brief = (q, x0 = 0) => [q.leg, (q.at - x0).toFixed(3), (q.open - x0).toFixed(3), (q.until - x0).toFixed(3), q.n, q.mask, q.mask2, q.warn.toFixed(4), q.len.toFixed(4), q.len2.toFixed(4)].join(' ');
{
  let legs = 0, laid = 0, restsInSquall = 0, pairs = 0, shared = 0, leastAfter = 99, leastWarn = 99, mostWarn = 0, mostLead = 0, leastLen = 99, mostLen = 0, worstAway = 0, bad = '';
  const byLanes = {}, kinds = { alternate: 0, two: 0, three: 0 };
  for (let s = 0; s < 12; s++) {
    const r = survey(900, 3000 + s * 7919, 260), k = r.k;
    legs += 260;
    for (const st of r.stacks.values()) if (st.rest && st.n < 260 && k.squallAt(st.n)) restsInSquall++;
    const locks = new Set(r.skuas.map((q) => q.lockAt.toFixed(2)));
    for (const q of r.sleets) {
      if (q.leg >= 260) continue;
      laid++;
      const f = k.forceAt(q.leg), st = r.stacks.get(q.leg), pace = f.speed * 1.2, full = (1 << q.n) - 1;
      const total = q.warn + q.len + (q.mask2 ? k.sleetGap + q.len2 : 0), after = (st.x - q.at) / pace - total, lead = (q.open - q.at) / pace;
      const count = (m) => { let c = 0; for (let i = 0; i < q.n; i++) c += m >> i & 1; return c; };
      const away = Math.max(k.sleetAway(q.mask, q.n), q.mask2 ? k.sleetAway(q.mask2, q.n) : 0);
      const alt = q.mask === 5 || q.mask === 10;
      const rules = k.squallAt(q.leg) && st.rest && q.n === (f.n >= 10 ? 5 : 4) && count(q.mask) === (q.n === 5 ? 3 : 2) && (f.n >= 8 || alt)
        && (!q.mask2 || (f.n >= 10 && q.mask2 === (full & ~q.mask))) && away <= 2 && q.warn >= k.sleetWarn(f) - 1e-9 && q.warn >= (f.n >= 12 ? 0.75 : 0.9) - 1e-9
        && q.len >= 0.8 - 1e-9 && q.len <= 1 + 1e-9 && (!q.mask2 || (q.len2 >= 0.8 - 1e-9 && q.len2 <= 1 + 1e-9)) && lead <= 0.5 + 1e-9 && lead >= -1e-9 && after >= 0.6 - 1e-6;
      if (!rules && !bad) bad = `seed ${3000 + s * 7919}: ${brief(q)} after ${after.toFixed(3)} lead ${lead.toFixed(3)} away ${away}`;
      if (locks.has(q.open.toFixed(2))) shared++;
      if (q.mask2) pairs++;
      leastAfter = Math.min(leastAfter, after); leastWarn = Math.min(leastWarn, q.warn); mostWarn = Math.max(mostWarn, q.warn); mostLead = Math.max(mostLead, lead);
      leastLen = Math.min(leastLen, q.len); mostLen = Math.max(mostLen, q.len); worstAway = Math.max(worstAway, away);
      byLanes[q.n] = (byLanes[q.n] || 0) + 1; kinds[q.n === 5 ? 'three' : alt ? 'alternate' : 'two']++;
    }
  }
  console.log(`laid: ${laid} sweeps over ${legs} legs (12 seeds), in ${restsInSquall} squall breathers; lanes ${JSON.stringify(byLanes)}; ${JSON.stringify(kinds)}; second sweeps ${pairs}`);
  console.log(`      warning ${leastWarn.toFixed(2)} to ${mostWarn.toFixed(2)} s, of it at most ${mostLead.toFixed(2)} s before the breather opens; sweep ${leastLen.toFixed(2)} to ${mostLen.toFixed(2)} s; least breather left after a sweep ${leastAfter.toFixed(3)} s; furthest safe lane ${worstAway} lanes`);
  say(laid > 100, `sweeps are laid (${laid})`);
  say(!bad, 'every sweep keeps the lane rules, the times and 0.6 s of breather after it' + (bad ? ': ' + bad : ''));
  say(leastAfter >= 0.6 - 1e-6, `at least 0.6 s left after every sweep (least ${leastAfter.toFixed(3)} s)`);
  say(worstAway <= 2, `the nearest safe lane is never more than two lanes off (most ${worstAway})`);
  say(shared === 0, `never a hunt and a sweep in one breather (${shared})`);
}
{
  let same = true, n = 0, first = '';
  for (const seed of [4242, 90210, 777]) {
    const list = (W) => { const r = survey(W, seed, 150); return r.sleets.filter((q) => q.leg < 150).map((q) => brief(q, r.k.V.birdX)); };
    const a = list(360), b = list(1400);
    n += a.length;
    if (a.join('|') !== b.join('|')) { same = false; if (!first) first = `seed ${seed}: ${a.length} against ${b.length}`; }
  }
  say(same && n > 20, `the same lanes and times at W=360 and W=1400 (${n} sweeps over 3 seeds)${first ? ': ' + first : ''}`);
  const bare = survey(900, 4242, 150, true);
  say(bare.sleets.length === 0, `a bare flight has no sleet (${bare.sleets.length})`);
}
{
  // a second sweep, where a breather is long enough for it: the planner, asked directly
  const k = load(file, { W: 900, H: 640 }), S = k.S;
  S.mode = 'over'; S.overShown = true; k.startFlight(5);
  const n = k.squallSpan(60)[0] + 1, pace = k.forceAt(n).speed * 1.2;
  let pairs = 0, tried = 0, good = true, longest = 0;
  for (let s = 1; s <= 400; s++) {
    const prev = { x: 1000, w: 40, line: 100 + (s * 37) % 400 }, st = { n, seed: (s * 2654435761) >>> 0, x: 1040 + 16 + 3.4 * pace, line: 300 };
    const q = k.sleetPlan(st, prev, { rest: true, pace });
    tried++;
    if (!q || !q.mask2) continue;
    pairs++;
    const after = (st.x - q.at) / pace - q.warn - q.len - k.sleetGap - q.len2;
    longest = Math.max(longest, q.warn + q.len + k.sleetGap + q.len2);
    if (q.mask2 !== (31 & ~q.mask) || k.sleetAway(q.mask2, 5) > 2 || after < 0.6 - 1e-6 || q.len2 < 0.8 - 1e-9) good = false;
  }
  say(pairs > 50 && good, `in a 3.4 s breather at leg ${n}: ${pairs} of ${tried} plans have a second sweep of the other lanes, each within the rules (longest ${longest.toFixed(2)} s)`);
}

// ---- 2. the sweep itself, in open sky at the stage's own pace ----
function arena(W, stageLeg, secs, seed, want) {
  const k = load(file, { W, H: 640 }), S = k.S, V = k.V;
  k.hooks.bare = false;
  for (const u of k.UPGRADES) S.levels[u.id] = 0;
  S.mode = 'over'; S.overShown = true;
  k.startFlight(99);
  const clear = () => { S.stacks.length = 0; S.lastEdge = 1e12; S.eels.length = 0; S.skuas.length = 0; S.bubbles.length = 0; S.pickup = null; S.sleet.length = 0; };
  clear();
  const n = k.squallSpan(stageLeg)[0] + 1;
  S.threaded = n;                                                    // the stage's pace, and its squall
  const park = (y) => { S.bird.y = S.bird.prevY = y; S.bird.vy = 0; };
  for (let i = 0; i < 600; i++) { park(300); S.ghost = 1; k.step(1); }
  S.ghost = 0; S.ghostStack = null; S.ride = null;
  const pace = k.forceAt(n).speed * 1.2, wx = S.camX + V.birdX;
  let q = null;
  for (let s = seed; s < seed + 4000 && !q; s++) {
    const prev = { x: wx + 20, w: 40, line: 300 }, st = { n, seed: (s * 2654435761) >>> 0, x: wx + 60 + 16 + secs * pace, line: 300 };
    const p = k.sleetPlan(st, prev, { rest: true, pace });
    if (p && (!want || want(p))) q = p;
  }
  if (!q) throw new Error('no plan');
  S.sleet.push(q);
  return { k, S, V, q, park, n };
}
const mid = (k, q, i) => Math.max(k.TUNE.ceiling, Math.min(k.V.seaY - k.TUNE.floor, (k.laneY(i, q.n) + k.laneY(i + 1, q.n)) / 2));
const lanesOf = (q, m) => { const out = []; for (let i = 0; i < q.n; i++) if (m >> i & 1) out.push(i); return out; };
// fly parked at y until the sweep is done; returns what happened and when
function run(a, y, o = {}) {
  const { k, S, q, park } = a;
  if (o.winds) S.windLeft = o.winds;
  if (o.ride) k.ride(o.ride);
  const out = { warnSteps: 0, sweepSteps: 0, hitStep: -1, firstHot: -1, hitBefore: false, ghostAtHit: 0, leftAtHit: 0, mode: '', cause: '', winds: 0, steps: 0 };
  const winds0 = S.windLeft;
  while (!q.done && out.steps < 2400 && S.mode === 'playing') {
    park(y);
    const hot = q.hot, state = q.state, left = q.left;
    k.step(1); out.steps++;
    if (state === 1) out.warnSteps++;
    if (state === 2) out.sweepSteps++;
    if (hot && out.firstHot < 0) out.firstHot = out.steps;
    const hit = S.mode !== 'playing' || S.windLeft < winds0;
    if (hit && out.hitStep < 0) { out.hitStep = out.steps; out.hitBefore = !hot; out.ghostAtHit = S.ghost; out.leftAtHit = left; }
  }
  out.mode = S.mode; out.cause = S.cause; out.winds = S.windLeft; out.ride = S.ride ? S.ride.kind : '';
  return out;
}
for (const [W, leg, label] of [[360, 8, 'early'], [1400, 8, 'early'], [360, 30, 'gale'], [900, 60, 'storm']]) {
  const a0 = arena(W, leg, 2.6, 1), q0 = a0.q, swept = lanesOf(q0, q0.mask), safe = lanesOf(q0, ((1 << q0.n) - 1) & ~q0.mask);
  let hitOk = true, safeOk = true, detail = '';
  for (const i of swept) {
    const a = arena(W, leg, 2.6, 1), r = run(a, mid(a.k, a.q, i));
    if (!(r.hitStep === r.firstHot && r.firstHot > 0 && !r.hitBefore && r.mode !== 'playing' && r.cause === 'sleet')) { hitOk = false; detail = `lane ${i}: hit at step ${r.hitStep}, sweep from step ${r.firstHot}, cause ${r.cause}`; }
  }
  for (const i of safe) for (const from of [-1, 1]) {
    // hard against whichever swept lane is next door: 12 units from its edge
    const a = arena(W, leg, 2.6, 1), y = a.k.sleetClear(a.q.mask, a.q.n, mid(a.k, a.q, i) + from * 400, 12), r = run(a, y);
    if (!(r.hitStep < 0 && r.mode === 'playing' && r.sweepSteps > 0)) { safeOk = false; detail = `safe lane ${i} at y ${y.toFixed(0)}: hit at step ${r.hitStep}`; }
  }
  say(hitOk, `W=${W} ${label} (leg ${a0.n}, ${q0.n} lanes, swept ${swept.join(',')}): parked in each swept lane, hit on the first step of the sweep and not before${detail && !hitOk ? ' — ' + detail : ''}`);
  say(safeOk, `W=${W} ${label}: parked in each safe lane, 12 units from the swept edge, untouched${detail && !safeOk ? ' — ' + detail : ''}`);
}
{
  const a = arena(360, 8, 2.6, 1), b = arena(1400, 8, 2.6, 1);
  const safeA = lanesOf(a.q, 15 & ~a.q.mask)[0], ra = run(a, mid(a.k, a.q, safeA)), rb = run(b, mid(b.k, b.q, safeA));
  const same = brief(a.q).split(' ').slice(4).join(' ') === brief(b.q).split(' ').slice(4).join(' ');   // lanes and times
  say(same && ra.warnSteps === rb.warnSteps && ra.sweepSteps === rb.sweepSteps && Math.abs(ra.warnSteps / 120 - a.q.warn) < 0.02 && Math.abs(ra.sweepSteps / 120 - a.q.len) < 0.02,
    `flown at W=360 and W=1400: warning ${(ra.warnSteps / 120).toFixed(3)} and ${(rb.warnSteps / 120).toFixed(3)} s (laid ${a.q.warn.toFixed(3)}), sweep ${(ra.sweepSteps / 120).toFixed(3)} and ${(rb.sweepSteps / 120).toFixed(3)} s (laid ${a.q.len.toFixed(3)})`);
}
{
  const a = arena(900, 8, 2.6, 1), i = lanesOf(a.q, a.q.mask)[0], r = run(a, mid(a.k, a.q, i), { winds: 1 });
  say(r.hitStep === r.firstHot && r.winds === 0 && r.mode === 'playing' && r.ghostAtHit >= r.leftAtHit + 0.1 - 2 / 120,
    `a second wind inside a sweep: spent on the first step, the ghost held ${r.ghostAtHit.toFixed(2)} s with ${r.leftAtHit.toFixed(2)} s of sweep left, and the puffin sat out the rest of it in the lane (${r.mode})`);
  const e = arena(900, 8, 2.6, 1), j = lanesOf(e.q, e.q.mask)[0];
  e.S.windLeft = 0;
  const re = run(e, mid(e.k, e.q, j), { ride: 'flare' });
  say(re.hitStep < 0 && re.mode === 'playing' && re.sweepSteps > 0, `the sea eagle flies through a swept lane untouched (${re.sweepSteps} steps of sweep, still ${re.ride || 'flying'})`);
  const m = arena(900, 8, 2.6, 1), jm = lanesOf(m.q, m.q.mask)[0];
  m.k.ride('kite');
  const hits0 = m.S.ride.hits, rm = run(m, mid(m.k, m.q, jm));
  say(rm.mode === 'playing' && (!m.S.ride || m.S.ride.hits === hits0 - 1), `a mount takes the knock once and the sweep does not hurt again (mode ${rm.mode}, ${m.S.ride ? 'hits left ' + m.S.ride.hits + ' of ' + hits0 : 'the ride knocked off'})`);
}
{
  // a second sweep: safe through the first in a lane it leaves alone, then hit on the first step of the second
  const a = arena(900, 60, 3.6, 1, (p) => p.mask2), q = a.q, i = lanesOf(q, q.mask2)[0];
  const { k, S, park } = a;
  let hitAt = -1, first4 = -1, steps = 0, coldSeen = 0, firstSweepSteps = 0, gapSteps = 0;
  while (!q.done && steps < 2400 && S.mode === 'playing') {
    park(mid(k, q, i));
    const state = q.state, hot = q.hot;
    if (state === 2) firstSweepSteps++; if (state === 3) gapSteps++;
    if ((state === 2 || state === 3) && q.cold === q.mask2) coldSeen++;
    k.step(1); steps++;
    if (state === 4 && hot && first4 < 0) first4 = steps;
    if (S.mode !== 'playing' && hitAt < 0) hitAt = steps;
  }
  say(hitAt === first4 && first4 > 0 && S.cause === 'sleet' && Math.abs(gapSteps / 120 - k.sleetGap) < 0.02,
    `a second sweep (lanes ${lanesOf(q, q.mask).join(',')} then ${lanesOf(q, q.mask2).join(',')}): untouched through the first (${(firstSweepSteps / 120).toFixed(2)} s) in a lane it leaves, ${(gapSteps / 120).toFixed(2)} s between, marked for ${(coldSeen / 120).toFixed(2)} s, hit on the first step of the second`);
}
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
