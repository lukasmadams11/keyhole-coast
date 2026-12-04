// node mountbox.js <html> [width ...]      How far does the puffin's drawing, and each mount's, reach from the puffin's centre?
// FROM PIXELS. A real flight (every upgrade, the careful pilot) is flown 150 steps; then, for the puffin alone and for
// each mount in turn (k.ride(kind)), 60 moments 4 steps apart are each painted twice in one eval:
//   A  the frame as it is (the calls taken away, the tail feathers' fan put away, the wake's trail emptied for both paints);
//   B  the same frame with the thing measured taken out of that paint only: for a mount, S.ride = null (the puffin is
//      then drawn in its own pose, so the passenger's pixels differ too: the box holds mount AND passenger); for the
//      puffin alone, the puffin put 3000 units up, off the screen.
// Every pixel that differs by more than 8 levels in some channel and lies within 140 units of the puffin's centre is
// the drawing. Printed per kind: the furthest such pixel BEHIND the centre, AHEAD of it, ABOVE and BELOW, in units (the
// most over the 60 moments, and the moment's median in brackets), and how many moments were counted.
// What it does not see: a part of the drawing the same colour as what is behind it; anything further than 140 units.
const { world } = require(__dirname + '/kc-world.js');
const [file, ...ws] = process.argv.slice(2);
if (!file) { console.error('usage: node mountbox.js <html> [width ...]'); process.exit(2); }
const WIDTHS = ws.length ? ws.map(Number) : [360, 900];
const KINDS = ['', 'kite', 'flare', 'cloud', 'float', 'bubble', 'flock', 'launch'];
const PAGE = (kind) => `(() => {
  begin(222, { levels: 'all' }); fly(150);
  if (S.mode !== 'playing') return JSON.stringify({ skip: 'the flight ended' });
  S.aboard.length = 0; S.pickup = null;
  if (${JSON.stringify(kind)}) { k.ride(${JSON.stringify(kind)}); if (!S.ride || S.ride.kind !== ${JSON.stringify(kind)}) return JSON.stringify({ skip: 'no such ride: ' + (S.ride && S.ride.kind) }); }
  const u = cv.width / V.W, out = { n: 0, back: [], front: [], top: [], bottom: [] };
  const HALFU = 140, SZ = Math.round(2 * HALFU * u), heat = new Uint8Array(SZ * SZ);
  const grab = () => { reseed(4242); window.__flat(0.5); k.render(); return new Uint32Array(cx.getImageData(0, 0, cv.width, cv.height).data.buffer.slice(0)); };
  const far = (a, b) => Math.max(Math.abs((a & 255) - (b & 255)), Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)));
  for (let m = 0; m < 60 && S.mode === 'playing'; m++) {
    for (let i = 0; i < 4; i++) { S.aboard.length = 0; S.pickup = null; tick(true); if (${JSON.stringify(kind)} && S.ride) S.ride.t = Math.max(S.ride.t, 3); }
    if (S.mode !== 'playing' || (${JSON.stringify(kind)} && (!S.ride || S.ride.kind !== ${JSON.stringify(kind)}))) break;
    const b = S.bird, pops = S.pops.slice(), tail = S.fx.tail, tn = k.trail.n, ride = S.ride, y0 = b.y, p0 = b.prevY, wl = S.windLeft;
    S.pops.length = 0; S.fx.tail = 0; k.trail.n = 0; S.windLeft = 0;
    let A, B;
    try {
      A = grab(); A = grab();
      if (${JSON.stringify(kind)}) S.ride = null; else { b.y = y0 - 3000; b.prevY = p0 - 3000; }
      B = grab();
    } finally { S.ride = ride; b.y = y0; b.prevY = p0; S.pops.push(...pops); S.fx.tail = tail; k.trail.n = tn; S.windLeft = wl; }
    const px = (V.birdX + b.xOff) * u, py = b.y * u, R = 140 * u, w = cv.width, h = cv.height;
    let x0 = 1e9, x1 = -1e9, yA = 1e9, yB = -1e9, n = 0;
    for (let y = Math.max(0, Math.floor(py - R)); y < Math.min(h, py + R); y++) for (let x = Math.max(0, Math.floor(px - R)); x < Math.min(w, px + R); x++) {
      const i = y * w + x; if (A[i] === B[i] || far(A[i], B[i]) <= 8) continue;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < yA) yA = y; if (y > yB) yB = y;
      const hx = Math.round(x - px + SZ / 2), hy = Math.round(y - py + SZ / 2); if (hx >= 0 && hy >= 0 && hx < SZ && hy < SZ && heat[hy * SZ + hx] < 255) heat[hy * SZ + hx]++;
    }
    if (n < 20) continue;
    out.n++; out.back.push((px - x0) / u); out.front.push((x1 + 1 - px) / u); out.top.push((py - yA) / u); out.bottom.push((yB + 1 - py) / u);
  }
  // the SOLID reach: the furthest column (row) of the heat mask in which at least 3 units' worth of pixels differed in at least 3 moments;
  // the HALF reach: the same, counting only pixels that differed in at least half of the moments (what is covered most of the time, not what a wingtip sweeps once a beat)
  const need = Math.round(3 * u), c = SZ / 2;
  const reach = (min) => { const r = { back: 0, front: 0, top: 0, bottom: 0 };
    for (let x = 0; x < SZ; x++) { let n = 0; for (let y = 0; y < SZ; y++) if (heat[y * SZ + x] >= min) n++; if (n >= need) { r.back = Math.max(r.back, (c - x) / u); r.front = Math.max(r.front, (x + 1 - c) / u); } }
    for (let y = 0; y < SZ; y++) { let n = 0; for (let x = 0; x < SZ; x++) if (heat[y * SZ + x] >= min) n++; if (n >= need) { r.top = Math.max(r.top, (c - y) / u); r.bottom = Math.max(r.bottom, (y + 1 - c) / u); } }
    return r; };
  const solid = reach(3); out.half = reach(Math.max(3, Math.ceil(out.n / 2))); out.most = reach(Math.max(3, Math.ceil(out.n * 0.2)));
  out.solid = solid;
  const cn = document.createElement('canvas'); cn.width = cn.height = SZ; const c2 = cn.getContext('2d'), im = c2.createImageData(SZ, SZ);
  for (let i = 0; i < SZ * SZ; i++) { const h = heat[i], v = h ? Math.min(255, 60 + h * 12) : 0; im.data[i * 4] = v; im.data[i * 4 + 1] = h >= 3 ? v : 0; im.data[i * 4 + 2] = h >= 3 ? v : 0; im.data[i * 4 + 3] = 255; }
  c2.putImageData(im, 0, 0);
  c2.strokeStyle = '#4af'; c2.lineWidth = 1; for (let r = 20; r <= 120; r += 20) { c2.strokeRect(c - r * u, c - r * u, 2 * r * u, 2 * r * u); }
  c2.strokeStyle = '#fd4'; c2.beginPath(); c2.moveTo(c, 0); c2.lineTo(c, SZ); c2.moveTo(0, c); c2.lineTo(SZ, c); c2.stroke();
  out.png = cn.toDataURL('image/png');
  return JSON.stringify(out);
})()`;
(async () => {
  for (const W of WIDTHS) {
    console.log(W + ' wide: reach from the centre of the puffin in units, most (median): back, front, top, bottom');
    for (const kind of KINDS) {
      const page = await world(file, { width: W, height: 640, scale: 2 });
      try {
        const r = JSON.parse(await page.eval(PAGE(kind), 240000));
        if (r.skip) { console.log('  ' + (kind || 'alone').padEnd(8) + 'skipped (' + r.skip + ')'); continue; }
        const f = (a) => { const s = a.slice().sort((p, q) => p - q); return s.length ? (s[s.length - 1].toFixed(1) + ' (' + s[s.length >> 1].toFixed(1) + ')').padStart(14) : '   -'; };
        console.log('  ' + (kind || 'alone').padEnd(8) + f(r.back) + f(r.front) + f(r.top) + f(r.bottom) + '   ' + r.n + ' moments;  SOLID reach: back ' + r.solid.back.toFixed(1) + ', front ' + r.solid.front.toFixed(1) + ', top ' + r.solid.top.toFixed(1) + ', bottom ' + r.solid.bottom.toFixed(1) + ';  in a FIFTH of the moments or more: ' + [r.most.back, r.most.front, r.most.top, r.most.bottom].map((v) => v.toFixed(1)).join(', ') + ';  in HALF or more: ' + [r.half.back, r.half.front, r.half.top, r.half.bottom].map((v) => v.toFixed(1)).join(', '));
        if (process.env.OUT) { require('fs').mkdirSync(process.env.OUT, { recursive: true }); require('fs').writeFileSync(process.env.OUT + '/mask-' + (kind || 'alone') + '-' + W + '.png', Buffer.from(r.png.split(',')[1], 'base64')); }
      } finally { await page.close(); }
    }
  }
})().catch((e) => { console.error(e); process.exit(1); });
