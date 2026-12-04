// node tools/calls-geo.js <html> [scene ...]     env: WIDTHS=360,900  SKY=day|night|squall  VERBOSE=1  PIX=0 (skip the pixel count)
// (the look reviewer's own probe) WHERE THE FLOATING CALLS ARE REALLY DRAWN. The scene canvas's fillText and save are
// wrapped, so every call's own transform is read as the game draws it (old build or new): its place, size and tilt in
// the game's units, and its ink box (the text's own measured box plus the 2.5 unit outline). A scene pushes calls where
// the game pushes them and flies on; at EVERY 120 Hz step it measures:
//   AHEAD   how far the call's leading (right) end is beyond where that end would be with the call at rest on its push
//           (p.x - camX), and how far its centre is right of its push;
//   OVERLAP the deepest overlap of two calls' ink boxes once the younger is 6 steps old (both at least 30 percent opaque);
//   EDGE    ink beyond the left edge, the top, or the waterline;
//   JUMP    the furthest a call moves on the screen in one step, beyond its drift (the camera) and its float;
//   HUD     the area of calls' ink (weighted by their opacity) lying under the page's top-left readouts, summed over the steps;
//   HIDDEN  (every 3rd step, by pixels) the calls are painted again ON TOP of the same frame: the ink pixels that do not
//           show in the real frame are hidden under something drawn after the calls (the puffin, its mount, a flock);
//           those within 95 units of the puffin are counted as 'under the puffin or its mount'.
const { world } = require(__dirname + '/kc-world.js');
const [file, ...asked] = process.argv.slice(2);
const WIDTHS = (process.env.WIDTHS || '360,900').split(',').map(Number), SKY = process.env.SKY || 'day', VERBOSE = process.env.VERBOSE === '1', PIX = process.env.PIX !== '0';
const INSTALL = `(() => {
  if (window.G) return 1;
  const rec = []; let base = null, on = false;
  const oSave = cx.save, oFill = cx.fillText;
  cx.save = function () { if (on) base = cx.getTransform(); return oSave.apply(cx, arguments); };
  cx.fillText = function (t, x, y) { if (on) { const w = cx.measureText(t); rec.push({ t: String(t), y: +y || 0, m: cx.getTransform(), b: base, w: w.width, asc: w.actualBoundingBoxAscent, desc: w.actualBoundingBoxDescent, al: cx.globalAlpha, font: cx.font, fill: cx.fillStyle }); } return oFill.apply(cx, arguments); };
  let rawN = 0; window.raw = (n) => { for (let i = 0; i < n; i++) { k.step(1); if (++rawN % 2) k.render(); } };
  window.go = (n) => { for (let i = 0; i < n; i++) { if (S.mode === 'playing') tick(true); else raw(1); } };
  window.hold = (n) => { for (let i = 0; i < n; i++) { S.aboard.length = 0; S.pickup = null; go(1); } };
  window.pop = (dx, dy, text, s, gold, life) => { const o = { x: S.camX + V.birdX + dx, y: S.bird.y + dy, text, age: 0, s }; if (gold) o.gold = true; if (life) o.life = life; S.pops.push(o); };
  const G = window.G = {};
  const match = () => { const out = [], L = S.pops; let j = 0;
    for (let i = 0; i < L.length; i++) { const p = L[i]; let found = null;
      for (let q = j; q < rec.length; q++) { const r = rec[q]; if (r.t === p.text) { found = [r]; j = q + 1; break; } if (q + 1 < rec.length && p.text === r.t + ' ' + rec[q + 1].t) { found = [r, rec[q + 1]]; j = q + 2; break; } }
      if (!found) { out.push({ i, text: p.text, age: p.age, missing: true }); continue; }
      const lines = found.map((r) => { const u = r.b.inverse().multiply(r.m), sc = Math.hypot(u.a, u.b); return { x: u.c * r.y + u.e, y: u.d * r.y + u.f, sc, tilt: Math.atan2(u.b, u.a), hw: r.w * sc / 2, up: r.asc * sc, dn: r.desc * sc, al: r.al }; });
      const o = 2.5 * lines[0].sc, x0 = Math.min(...lines.map((l) => l.x - l.hw)) - o, x1 = Math.max(...lines.map((l) => l.x + l.hw)) + o, y0 = Math.min(...lines.map((l) => l.y - l.up)) - o, y1 = Math.max(...lines.map((l) => l.y + l.dn)) + o;
      out.push({ i, text: p.text, age: p.age, life: p.life || 0.8, s: p.s || 1, push: p.x - S.camX, pushY: p.y, x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, x1, y0, y1, sc: lines[0].sc, tilt: lines[0].tilt, al: lines[0].al, lines: lines.length, restHW: Math.max(...found.map((r) => r.w)) * (p.s || 1) / 2 + 2.5 * (p.s || 1) }); }
    return out; };
  const hud = () => { const cr = cv.getBoundingClientRect(), ux = V.W / cr.width, uy = V.H / cr.height, out = [];
    for (const id of ['score', 'hud-best', 'foam', 'catch', 'streak', 'squall-chip', 'winds']) { const e = document.getElementById(id); if (!e || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(); out.push({ id, x0: (r.left - cr.left) * ux, y0: (r.top - cr.top) * uy, x1: (r.right - cr.left) * ux, y1: (r.bottom - cr.top) * uy }); }
    return out; };
  G.hud = hud;
  G.frame = (pix) => {
    const tail = S.fx.tail; if (pix) S.fx.tail = 0;
    const grab = () => { reseed(4242); window.__flat(0.5); k.render(); return pix ? new Uint32Array(cx.getImageData(0, 0, cv.width, cv.height).data.buffer.slice(0)) : null; };
    rec.length = 0; on = true; const F = grab(); on = false;
    const b = S.bird, out = { calls: match(), bird: { x: V.birdX + (b.xOff || 0), y: b.y }, ride: S.ride ? S.ride.kind : '', W: V.W, H: V.H, sea: V.seaY, mode: S.mode, hud: hud() };
    if (pix && S.pops.length) {
      const draws = rec.slice(), keep = S.pops.slice(); S.pops.length = 0; const N = grab(); S.pops.push(...keep);
      cx.save(); cx.lineJoin = 'round'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 5; cx.strokeStyle = '#0F2438';
      for (const r of draws) { if (!keep.some((p) => p.text === r.t || p.text.indexOf(r.t + ' ') === 0 || p.text.endsWith(' ' + r.t))) continue; cx.setTransform(r.m); cx.font = r.font; cx.globalAlpha = r.al; cx.fillStyle = r.fill; cx.strokeText(r.t, 0, r.y); cx.fillText(r.t, 0, r.y); }
      cx.restore();
      const T = new Uint32Array(cx.getImageData(0, 0, cv.width, cv.height).data.buffer.slice(0)), w = cv.width, u = w / V.W, bx = out.bird.x * u, by = out.bird.y * u, R = 95 * u;
      const far = (a, c) => Math.max(Math.abs((a & 255) - (c & 255)), Math.abs(((a >> 8) & 255) - ((c >> 8) & 255)), Math.abs(((a >> 16) & 255) - ((c >> 16) & 255)));
      let ink = 0, hid = 0, near = 0, hx0 = 1e9, hx1 = -1e9, hy0 = 1e9, hy1 = -1e9;
      for (let i = 0; i < T.length; i++) { if (far(T[i], N[i]) <= 24) continue; ink++; if (far(F[i], N[i]) > 2) continue; hid++; const x = i % w, y = (i / w) | 0; if (Math.abs(x - bx) < R && Math.abs(y - by) < R) { near++; if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; if (y < hy0) hy0 = y; if (y > hy1) hy1 = y; } }
      out.pix = { ink: ink / (u * u), hid: hid / (u * u), near: near / (u * u), box: near ? [(hx0 - bx) / u, (hy0 - by) / u, (hx1 - bx) / u, (hy1 - by) / u].map((v) => Math.round(v)) : null };
      k.render();
    }
    S.fx.tail = tail; return JSON.stringify(out); };
  return 1; })()`;
const BARE = `begin(222, { levels: 'none' }); go(150); S.pops.length = 0;`, START = `begin(222, { levels: 'all' }); go(150); S.pops.length = 0;`;
const PILE = [[0, `pop(-44, -92, 'Gale streak!', 0.9, true, 1.2)`], [3, `pop(-30, -30, 'Clean +12', 0.95, true, 1)`], [6, `pop(-16, -26, '+4', 0.9, true)`], [9, `pop(-34, -30, 'Dodged', 0.85, false, 0.9)`], [12, `pop(-30, 30, 'Streak lost', 0.75, false, 0.9)`]];
const SIX = [[0, `pop(-20, -30, 'New best', 1.1, true, 1.1); pop(-30, -30, 'Clean +6', 0.9, true, 1); pop(-16, -26, '+2', 0.9, true); pop(-34, -30, 'Dodged', 0.85, false, 0.9); pop(-44, S.bird.y - 92 >= 96 ? -92 : 92, 'Gale streak!', 0.9, true, 1.2); pop(-24, -34, 'Squall passed', 0.9, true, 1.1)`]];
const RUN = Array.from({ length: 6 }, (_, i) => [i * 8, `pop(-16, -26, '+2', 0.9, true)`]);
const MIX = [[0, `pop(-10, -34, 'Held on tight', 0.9, true, 1.1)`], [8, `pop(-16, -26, '+2', 0.9, true)`], [16, `pop(-30, -30, 'Clean +6', 0.9, true, 1)`], [24, `pop(-34, -30, 'Dodged', 0.85, false, 0.9)`], [32, `pop(-30, 30, 'Streak lost', 0.75, false, 0.9)`]];
// scene: [about, setup, events [[step, code]], steps, how the puffin is flown: 'pilot' | 'up' | 'down' | 'hold' (the pilot, with the ride kept)]
const SCENES = {
  'high-run': ['flying high and level (full kit, a best on the page): six +2, the stack under the readouts?', `S.far = 1243; begin(222, { levels: 'all' }); go(150); k.down('t'); while (S.bird.y > 185) raw(1); S.pops.length = 0;`, RUN, 150, 'level'],
  'high-pile': ['flying high and level (full kit): the pile', `S.far = 1243; begin(222, { levels: 'all' }); go(150); k.down('t'); while (S.bird.y > 185) raw(1); S.pops.length = 0;`, PILE, 160, 'level'],
  'high-six': ['flying high and level (full kit): six calls in one step', `S.far = 1243; begin(222, { levels: 'all' }); go(150); k.down('t'); while (S.bird.y > 185) raw(1); S.pops.length = 0;`, SIX, 150, 'level'],
  'clean-climb': ['THE COMMON CASE: a row cleared on a streak (the game pushes +2 and Clean +6 in ONE step), flying level for 10 steps, then the thumb goes down and the puffin climbs', BARE, [[0, `pop(-16, -26, '+2', 0.9, true); pop(-30, -30, 'Clean +6', 0.9, true, 1)`]], 110, 'late-up'],
  'clean-level': ['the same row cleared, the pilot flying on level', BARE, [[0, `pop(-16, -26, '+2', 0.9, true); pop(-30, -30, 'Clean +6', 0.9, true, 1)`]], 110, 'pilot'],
  'clean-climb-mid': ['the same, mid-screen at 900 wide matters: nothing is clamped there', BARE, [[0, `pop(-16, -26, '+2', 0.9, true); pop(-30, -30, 'Clean +6', 0.9, true, 1)`]], 110, 'late-up'],
  real: ['A REAL FLIGHT, every upgrade, the careful pilot, 2400 steps: the game\'s own calls only', `begin(222, { levels: 'all' }); S.pops.length = 0;`, [], 2400, 'pilot'],
  one: ['one Clean +6', BARE, [[0, `pop(-30, -30, 'Clean +6', 0.9, true, 1)`]], 125, 'pilot'],
  run: ['six +2, one every 8 steps (a gale streak of catches)', BARE, RUN, 150, 'pilot'],
  pile: ['the worst pile the game makes inside twelve steps', BARE, PILE, 160, 'pilot'],
  six: ['SIX CALLS IN ONE STEP', BARE, SIX, 150, 'pilot'],
  'top-run': ['held against the top of the sky: Second wind, Gale streak!, then six +2', `${BARE} k.down('t'); raw(150); S.pops.length = 0;`, [[0, `pop(4, -24, 'Second wind', 1.25, true, 1.1); pop(-44, S.bird.y - 92 >= 96 ? -92 : 92, 'Gale streak!', 0.9, true, 1.2)`], ...RUN.map(([t, c]) => [t + 6, c])], 160, 'up'],
  'top-six': ['held against the top of the sky: six calls in one step', `${BARE} k.down('t'); raw(150); S.pops.length = 0;`, SIX, 150, 'up'],
  'climb': ['the puffin alone, climbing hard from low down through its own calls (the pile)', `${BARE} k.up('t'); raw(50); S.pops.length = 0;`, PILE, 150, 'up'],
  'dive': ['the puffin alone, falling from high up onto Streak lost and its own stack', `${BARE} k.down('t'); raw(70); S.pops.length = 0;`, PILE, 150, 'down'],
  'eel': ['an eel +16 pushed level with the puffin (y - 14 at its nose), seven heights, the pilot flying', BARE, [[0, `pop(6, -14, '+16', 1.3)`], [20, `pop(0, -6, '+16', 1.3)`], [40, `pop(8, 2, '+16', 1.3)`], [60, `pop(2, -10, '+16', 1.3)`], [80, `pop(10, -18, '+16', 1.3)`], [100, `pop(4, -2, '+16', 1.3)`]], 200, 'pilot'],
  'eel-up': ['the same eel calls with the puffin climbing', `${BARE} k.up('t'); raw(40); S.pops.length = 0;`, [[0, `pop(6, -14, '+16', 1.3)`], [20, `pop(0, -6, '+16', 1.3)`], [40, `pop(8, 2, '+16', 1.3)`], [60, `pop(2, -10, '+16', 1.3)`]], 150, 'up'],
  ...Object.fromEntries(['kite', 'flare', 'cloud', 'float', 'bubble'].flatMap((kind) => [
    ['mount-' + kind, [`on the ${kind}: Held on tight, +2, Clean +6, Dodged, Streak lost; the pilot flies, the ride is kept`, `${START} k.ride('${kind}'); hold(50); S.pops.length = 0;`, MIX, 150, 'hold']],
    ['mount-' + kind + '-up', [`on the ${kind}, the thumb held down throughout`, `${START} k.ride('${kind}'); hold(50); S.pops.length = 0;`, MIX, 150, 'up']],
    ['mount-' + kind + '-bye', [`the ${kind} leaves and says so (the game's own call), a Clean +6 six steps before, a +2 eight steps after`, `${START} k.ride('${kind}'); hold(60); S.pops.length = 0;`, [[0, `pop(-30, -30, 'Clean +6', 0.9, true, 1)`], [6, `S.aboard.length = 0; S.pickup = null; k.rideOver(false)`], [14, `pop(-16, -26, '+2', 0.9, true)`]], 170, 'pilot']],
  ])),
};
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
(async () => {
  const names = asked.length ? asked : Object.keys(SCENES);
  for (const W of WIDTHS) for (const name of names) {
    const [about, setup, events, steps, how] = SCENES[name];
    const page = await world(file, { width: W, height: 640, scale: 2 });
    try {
      await page.eval(INSTALL);
      const sky = SKY === 'night' ? 'S.tod = S.todTarget = 3.2;' : SKY === 'squall' ? 'S.squall = 1; S.squallOn = true; if (k.paintHeat) k.paintHeat();' : '';
      await page.eval(`(() => { ${setup} ${sky} if (k.syncUI) k.syncUI(); return 0; })()`, 120000);
      const frames = [];
      for (let n = 0; n <= steps; n++) {
        const ev = events.filter((e) => e[0] === n).map((e) => e[1]).join('; ');
        const stepCode = n === 0 ? '' : how === 'late-up' ? (n <= 10 ? 'go(1);' : `k.down('t'); raw(1);`) : how === 'level' ? `if (S.bird.vy > 0) k.down('t'); else k.up('t'); raw(1);` : how === 'up' ? `k.down('t'); raw(1);` : how === 'down' ? `k.up('t'); raw(1);` : how === 'hold' ? 'hold(1);' : 'go(1);';
        frames.push(JSON.parse(await page.eval(`(() => { ${stepCode} ${sky} ${ev}; return G.frame(${PIX && n % 3 === 0}); })()`, 60000)));
        if (process.env.SHOT && process.env.SHOT.split(',').map(Number).includes(n)) { const f = frames[frames.length - 1], half = +(process.env.HALF || 110), x = Math.max(0, f.bird.x - half - 30), y = Math.max(0, f.bird.y - half - 40); await page.eval('k.render(); 0'); await page.shot(`${process.env.SHOTDIR || 'out'}/${name}-${W}-${String(n).padStart(3, '0')}.png`, { x, y, width: Math.min(W - x, 2 * half), height: 2 * half, scale: 1 }); }
      }
      // analysis
      let ahead = { v: -1e9 }, aheadC = { v: -1e9 }, past = { v: -1e9 }, birth = new Map(), over = { v: 0 }, left = { v: 0 }, top = { v: 0 }, sea = { v: 0 }, jump = { v: 0 }, hudA = 0, hudMax = { v: 0 }, near = { v: 0 }, hid = { v: 0 }, missing = 0, worstTilt = 0, modeEnd = frames[frames.length - 1].mode, most = 0;
      const prev = new Map(), seenTexts = new Set(), hudIds = new Set();
      frames.forEach((f, n) => {
        const cs = f.calls.filter((c) => !c.missing); missing += f.calls.length - cs.length; most = Math.max(most, f.calls.length); for (const h of f.hud) hudIds.add(h.id);
        for (const c of cs) { seenTexts.add(c.text);
          const bk = c.text + '@' + Math.round(c.pushY * 10); if (!birth.has(bk)) birth.set(bk, c.push + c.age * 0); const p0 = birth.get(bk), a = c.x1 - (p0 + c.restHW), ac = c.x - p0; if (c.al > 0.05 && c.x1 - f.bird.x > past.v) past = { v: c.x1 - f.bird.x, n, text: c.text, age: c.age };
          if (c.al > 0.05) { if (a > ahead.v) ahead = { v: a, n, text: c.text, age: c.age, push: c.push }; if (ac > aheadC.v) aheadC = { v: ac, n, text: c.text, age: c.age, push: c.push };
            if (-c.x0 > left.v) left = { v: -c.x0, n, text: c.text }; if (-c.y0 > top.v) top = { v: -c.y0, n, text: c.text }; if (c.y1 - f.sea > sea.v) sea = { v: c.y1 - f.sea, n, text: c.text }; }
          const key = c.text + '@' + Math.round(c.pushY * 10), p = prev.get(key);
          if (p && p.n === n - 1 && c.age > p.age) { const dx = (c.x - p.x) - (c.push - p.push), dy = (c.y - p.y) + 22 / 120, d = Math.hypot(dx, dy); if (d > jump.v && c.al > 0.05) jump = { v: d, n, text: c.text, age: c.age, dx, dy }; }
          prev.set(key, { n, x: c.x, y: c.y, push: c.push, age: c.age });
          for (const h of f.hud) { const ox = Math.min(c.x1, h.x1) - Math.max(c.x0, h.x0), oy = Math.min(c.y1, h.y1) - Math.max(c.y0, h.y0); if (ox > 0 && oy > 0) { hudA += ox * oy * c.al; if (ox * oy * c.al > hudMax.v) hudMax = { v: ox * oy * c.al, n, text: c.text, id: h.id }; } } }
        for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const a = cs[i], b = cs[j]; if (Math.min(a.age, b.age) < 6 / 120 - 1e-9 || a.al < 0.3 || b.al < 0.3) continue;
          const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), d = Math.min(ox, oy); if (d > over.v) over = { v: d, n, a: a.text, b: b.text, ages: [a.age, b.age], ox, oy }; }
        if (f.pix) { if (f.pix.near > near.v) near = { v: f.pix.near, n, ink: f.pix.ink, box: f.pix.box, calls: cs.map((c) => c.text + ' ' + c.age.toFixed(2)).join(', ') }; if (f.pix.hid > hid.v) hid = { v: f.pix.hid, n, ink: f.pix.ink }; }
      });
      const at = (o) => (o.n === undefined ? '' : ` (step ${o.n}${o.text ? ', ' + o.text : ''}${o.age !== undefined ? ', age ' + o.age.toFixed(3) : ''}${o.push !== undefined ? ', pushed at x ' + f1(o.push) : ''})`);
      console.log(`${W} ${SKY} ${name}: ${about}`);
      console.log(`    calls ${[...seenTexts].join(' | ')}; most at once ${most}; flight ${modeEnd}${missing ? '; NOT MATCHED ' + missing : ''}; readouts on show: ${[...hudIds].join(' ')}`);
      console.log(`    AHEAD of where it was pushed (screen x at birth): leading end ${f1(ahead.v)} u${at(ahead)}; centre ${f1(aheadC.v)} u${at(aheadC)}; leading end past the puffin's centre by ${f1(past.v)} u${at(past)}`);
      console.log(`    OVERLAP after 6 steps: ${f1(over.v)} u${over.n !== undefined ? ` (step ${over.n}: '${over.a}' age ${over.ages[0].toFixed(3)} and '${over.b}' age ${over.ages[1].toFixed(3)}; ${f1(over.ox)} wide, ${f1(over.oy)} deep)` : ''}`);
      console.log(`    EDGE left ${f1(left.v)} u${at(left)}; top ${f1(top.v)} u${at(top)}; under the waterline ${f1(sea.v)} u${at(sea)}`);
      console.log(`    JUMP ${f1(jump.v)} u in one step${jump.n !== undefined ? ` (step ${jump.n}, ${jump.text}, age ${jump.age.toFixed(3)}, dx ${f1(jump.dx)} dy ${f1(jump.dy)})` : ''}`);
      console.log(`    HUD ${Math.round(hudA)} u2 x steps; worst ${Math.round(hudMax.v)} u2${hudMax.n !== undefined ? ` (step ${hudMax.n}, ${hudMax.text} under #${hudMax.id})` : ''}`);
      if (PIX) console.log(`    HIDDEN under the puffin or its mount: at most ${f1(near.v)} u2 of ink${near.n !== undefined ? ` (step ${near.n}, of ${f1(near.ink)} u2 of ink on the screen; box from the puffin ${JSON.stringify(near.box)}; ${near.calls})` : ''}; hidden anywhere at most ${f1(hid.v)} u2`);
      if (VERBOSE) for (const [n, f] of frames.entries()) if (n % 6 === 0 || (process.env.VERBOSE_FROM && n >= +process.env.VERBOSE_FROM && n <= +process.env.VERBOSE_TO)) console.log('      ' + n + ': ' + f.calls.map((c) => c.missing ? c.text + ' MISSING' : `${c.text} x${f1(c.x)} y${f1(c.y)} [${f1(c.x0)},${f1(c.y0)},${f1(c.x1)},${f1(c.y1)}] sc${c.sc.toFixed(2)} al${c.al.toFixed(2)} push${f1(c.push)}`).join(' ; ') + `  bird ${f1(f.bird.x)},${f1(f.bird.y)}` + (f.pix ? ` near ${f1(f.pix.near)}` : ''));
    } catch (e) { console.log(`${W} ${name}: PROBE FAILED ${String(e.message || e).slice(0, 300)}`); }
    finally { await page.close(); }
  }
})();
