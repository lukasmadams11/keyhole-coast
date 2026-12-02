// kc-world.js: the fixed world the picture tools share. The tools that require it: calm-parity.js, frame-profile.js,
// hazard-footprint.js, look.js and shot-selftest.js.
// Not a tool to run: a library.   const { world } = require(__dirname + '/kc-world.js');   const page = await world(file, { width, height, scale, reduce, pin });
// It exports: world (below);  open (shot.js's own open, passed on: a page with none of this file's helpers);
//   pool(jobs, limit)   runs jobs (functions that return promises) at most `limit` at a time and returns their results in order;
//   med(array)          the middle value of an array of numbers (the upper of the two middle ones when the count is even; NaN when empty);
//   SETUP               the page code world() installs, as a string (for a tool that opens its own pinned page with shot.js).
// world() opens the build with shot.js PINNED (no frame loop of the page's own, seeded random, still clock, no saves),
// then installs helpers in the page.
// ONE FRAME PAINTED TWICE. Under reduced motion a build painted twice gives the same pixels twice. With motion on it does
// not: the tail upgrade's fan (S.fx.tail) eases on every PAINT, so while the fan is opening or closing two paints of one
// frame differ just behind the puffin (about 2,000 pixels at 360 wide: 296 to 2,301 in nine of the ten frames after an
// albatross left, none in 60 moments of a plain flight, none anywhere under reduced motion) unless S.fx.tail is set to 0
// for those paints (look.js does that for its counting paints, and puts it back). Two BUILDS given the same sequence of
// paints still agree, which is what calm-parity.js and hazard-footprint.js rely on. The fan is not the only such thing:
// the FIRST paint of a frame can differ from the second by some tens of pixels, one or two levels each, along the sea
// line, and so can the first paint of a flight begun straight after a finished one, on any build (measured on the
// builds before and after polish pass 2: 30 to 38 pixels; the cause was not found). In every case the caller must
//   - render and read pixels in the SAME eval (a later eval can be a frame on in an unpinned page; here it is merely slower), and
//   - call reseed(n) before a render it will compare (the helpers below that hash or grab do).
// Helpers in the page (all globals):
//   k, S, V              window.__kc and its state and view;  cv, cx  the scene canvas and its context
//   reseed(n)            reseed Math.random
//   begin(seed, { startAt, levels: 'all' | 'none', zero })   start a flight from anywhere; zero (default true) puts S.t and the camera at 0
//   steer(kind)          the simple pilot, one step (kind 'float' inverts it);  steerN(kind, n)
//   pilot()              the careful pilot (reads legs and skuas), one step;    fly(n) = n careful steps with a render every other step
//   tick(paint)          one careful step (and, when paint, a render every other step), each from its own seed
//   FIND                 { skein, gate, wheel, swarm, any, skua1, skua2, skua3, sleetWarn, sleetSweep }: is that hazard on show now?
//   seek(find, seed, startAt)   fly (no painting: fast) until FIND[find]() holds; returns { found, seed, steps }. Mechanics only, so both builds agree.
//   arrive(find, seed, startAt, lead)   the same place again, but the last `lead` steps (default 120) are flown with a render every other step, so every spring is alive on arrival
//   hashAll()            reseed, render (and the wardrobe window when the shop is open), then a hash of every canvas: 'id:hash:WxH:inked pixels' each.
//                        A canvas with pixels but no 2D context (WebGL, a bitmap renderer) cannot be read: it appears as 'id:no-2d-context:WxH',
//                        so it is counted and a change of its size still shows, but its pixels are NOT compared. A canvas of no size is left out.
//   birdAt()             { x, y, u }: the puffin in units and the canvas pixels per unit
const { open } = require(__dirname + '/shot.js');
const SETUP = `(() => {
  if (window.kcw) return window.kcw;
  const k = window.__kc, S = k.S, V = k.V, T = k.TUNE; window.k = k; window.S = S; window.V = V;
  if (!V.ready && k.layout) k.layout();
  if (!window.__seed || !window.__flat) throw new Error('kc-world needs a pinned page: open it with pin: true (or pin: { clock: false })');
  k.hooks.manual = true; k.hooks.rings = false;
  k.hooks.beat = () => ({ on: true, bpm: 150, beat: 8, bar: 2, phase: 0.05, pulse: 0.85, energy: 0.8 });   // a fixed beat: the music's clock never reaches a picture
  const reseed = window.reseed = (n) => window.__seed(n);
  const cv = window.cv = document.getElementById('scene') || document.querySelector('canvas'), cx = window.cx = cv.getContext('2d');
  let held = false, prevLeg = null; const sides = new Map();
  window.steer = (kind) => { let ahead = null; for (const st of S.stacks) if (!st.threaded) { ahead = st; break; } const target = ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : V.seaY * 0.46; let want = S.bird.y + S.bird.vy * 0.1 > target; if (kind === 'float') want = !want; if (want !== held) { if (want) k.down('pilot'); else k.up('pilot'); held = want; } k.step(1); };
  window.steerN = (kind, n) => { for (let i = 0; i < n; i++) steer(kind); };
  window.unhold = () => { k.up('pilot'); held = false; };
  window.pilot = () => {
    const b = S.bird, wx = S.camX + V.birdX, sea = V.seaY; let next = null;
    for (const st of S.stacks) { if (st.threaded) { prevLeg = st; continue; } next = st; break; }
    let target = sea - T.floor - 40;
    if (next) { const from = prevLeg && prevLeg.n === next.n - 1 ? prevLeg : null;
      if (!from) target = next.line; else { const z = next.x - 26, a = Math.max(from.x + from.w + 17, z - Math.max(60, (Math.abs(next.line - from.line) + 20) / 250 * S.speed)); target = from.line + (next.line - from.line) * Math.max(0, Math.min(1, (wx - a) / Math.max(1, z - a))); } }
    for (const q of S.skuas) { if (!(q.state >= 2) || q.passed || q.away || q.done) continue;
      if (!sides.has(q)) { const want = next && next.line < q.my ? -1 : 1, y = q.my + want * 46; sides.set(q, y < T.ceiling + 2 ? 1 : y > sea - T.floor ? -1 : want); }
      const sd = sides.get(q), y = q.my + sd * 46; if (sd < 0 ? target > y : target < y) target = y; }
    const rest = b.vy < 0 ? b.y - b.vy * b.vy / (2 * T.gravity) : b.y + b.vy * 0.03 + (b.vy * T.check) ** 2 / (2 * (T.lift * T.snap - T.gravity));
    const want = rest > target; if (!S.hold) held = false;
    if (want !== held) { if (want) k.down('pilot'); else k.up('pilot'); held = want; }
    k.step(1);
  };
  let flown = 0;
  // on the way to a moment every step and every render starts from its own seed: a painter that draws more or fewer random
  // numbers than it did in another build cannot push the rest of the flight's sparkle out of step
  window.tick = (paint) => { flown++; reseed(flown * 2); pilot(); if (paint && flown % 2) { reseed(flown * 2 + 1); k.render(); } };
  window.fly = (n) => { for (let i = 0; i < n && S.mode === 'playing'; i++) tick(true); };
  window.begin = (seed, o) => { o = o || {}; reseed(seed);
    if (o.levels === 'all') for (const u of k.UPGRADES) S.levels[u.id] = u.prices.length; else if (o.levels === 'none') for (const id of Object.keys(S.levels)) delete S.levels[id];
    S.mode = 'over'; S.overShown = true; S.shopOpen = false; k.up('pilot'); k.up('t'); held = false; prevLeg = null; sides.clear(); flown = 0;
    if (o.zero !== false) { S.camX = S.prevCamX = 0; S.t = 0; }   // every build and every run starts a flight from the same place
    k.startFlight(seed || 222); if (o.startAt) S.spawned = S.threaded = o.startAt; };
  const flock = (form) => () => S.stacks.some((st) => !st.threaded && (!form || st.form === form) && st.x - S.camX > V.birdX + 30 && st.x - S.camX < V.W - 70);
  const skua = (state) => () => S.skuas.some((q) => q.state === state && !q.done && !q.away && (state < 3 || (q.x - S.camX > V.birdX + 40 && q.x - S.camX < V.W - 20)));
  const FIND = window.FIND = { skein: flock('skein'), gate: flock('gate'), wheel: flock('wheel'), swarm: flock('swarm'), any: flock(''),
    skua1: skua(1), skua2: skua(2), skua3: skua(3),
    sleetWarn: () => S.sleet.some((q) => !q.done && q.cold && !q.hot), sleetSweep: () => S.sleet.some((q) => !q.done && q.hot) };
  const sought = {};
  window.seek = (find, seed, startAt) => { const key = find + '/' + seed + '/' + startAt; if (sought[key]) return sought[key];
    let sd = seed || 222, steps = 0, tries = 0; begin(sd, { levels: 'all', startAt: startAt || 45 });
    while (!(S.mode === 'playing' && steps > 240 && FIND[find]())) { if (S.mode !== 'playing' || steps > 30000) { if (++tries > 8) return (sought[key] = { found: false }); begin(++sd, { levels: 'all', startAt: startAt || 45 }); steps = 0; } pilot(); steps++; }
    return (sought[key] = { found: true, seed: sd, steps }); };
  window.arrive = (find, seed, startAt, lead) => { const at = seek(find, seed, startAt); if (!at.found) return at; lead = Math.min(at.steps, lead === undefined ? 120 : lead);
    begin(at.seed, { levels: 'all', startAt: startAt || 45 }); for (let i = 0; i < at.steps - lead; i++) pilot(); for (let i = 0; i < lead; i++) tick(true);
    return { found: S.mode === 'playing' && FIND[find](), seed: at.seed, steps: at.steps }; };
  window.hashAll = () => { reseed(4242); k.render(); if (S.shopOpen) k.paintKit(); let out = '';
    for (const c of document.querySelectorAll('canvas')) { if (!c.width || !c.height) continue; const g2 = c.getContext('2d'); if (!g2) { out += (c.id || 'c') + ':no-2d-context:' + c.width + 'x' + c.height + ' '; continue; }   // a canvas it cannot read is named, never invisible
      const d = new Uint32Array(g2.getImageData(0, 0, c.width, c.height).data.buffer); let h = 2166136261, ink = 0;
      for (let i = 0; i < d.length; i++) { const v = d[i]; h = Math.imul(h ^ (v & 65535), 16777619); h = Math.imul(h ^ (v >>> 16), 16777619); if (v >>> 24) ink++; }
      out += (c.id || 'c') + ':' + (h >>> 0).toString(16) + ':' + c.width + 'x' + c.height + ':' + ink + ' '; }
    return out.trim(); };
  window.birdAt = () => ({ x: V.birdX + S.bird.xOff, y: S.bird.y, u: cv.width / V.W });
  return (window.kcw = 'world ready: canvas ' + cv.width + 'x' + cv.height + ', units ' + V.W.toFixed(0) + 'x' + V.H.toFixed(0) + ', mode ' + S.mode + ', t ' + S.t + ', reduced-motion query ' + window.matchMedia('(prefers-reduced-motion: reduce)').matches + ', pinned ' + !!window.__pinned);
})()`;
async function world(file, opts) {
  const page = await open(file, Object.assign({ pin: true, scale: 2 }, opts));
  try { page.info = await page.eval(SETUP); } catch (e) { await page.close(); throw e; }
  return page;
}
// run jobs (functions returning promises) at most `limit` at a time, keeping their order
async function pool(jobs, limit) { const out = new Array(jobs.length); let next = 0; await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, async () => { while (next < jobs.length) { const i = next++; out[i] = await jobs[i](); } })); return out; }
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
module.exports = { world, open, pool, med, SETUP };
