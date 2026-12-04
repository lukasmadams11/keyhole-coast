// node scene3.js <html> <outdir> [set ...]        Pass 3 (light and weather): whole pictures of the scene, to judge by eye.
// One PNG a set and width: <outdir>/<set>-<width>[-plain].png, a grid of labelled tiles. Sets (all of them when none is named):
//   moods   four hours (dawn, day, dusk, night) x four weathers (calm; storm; squall; squall with lightning): the whole frame
//   build   by day: a squall building (S.squall 0, 0.15, 0.3, 0.5, 0.75, 1), then lightning dying (S.bolt 1, 0.7, 0.4, 0.15)
//   low     the bottom 240 units at twice the size, the puffin put low over the water, four hours, calm and squall: the sea,
//           the rocks' feet, the light on the water, the puffin's shadow
//   high    the top 300 units at twice the size, four hours, calm and squall with lightning: the sky and the weather in it
//   time    eight frames ten steps apart, by day in a storm, then at dusk: what moves, and whether it flickers
// env: WIDTHS=360,900   PLAIN=1 (hooks.plain3 on: the picture as it was before Pass 3)   SEED=222   LEG=45
//      NOROCK=1 takes whatever is on the screen; by default the flight is flown on until a near rock is on show.
// One headless page a width, one at a time. Each tile: a real flight is flown to a flock (so hazards are in the picture), then
// the hour, the storm, the squall and the lightning are SET for that paint (S.tod, S.storm, S.squall, S.bolt), and the frame
// is painted with Math.random seeded. A forced mood is not a flown one: rain and the like that the step lays are only there
// if the flight had them. Nothing here edits a build.
const path = require('path'), fs = require('fs');
const { world } = require(__dirname + '/kc-world.js');
const [file, out, ...want] = process.argv.slice(2);
if (!file || !out) { console.error('usage: node scene3.js <html> <outdir> [moods|build|low|high|time ...]'); process.exit(2); }
const WIDTHS = (process.env.WIDTHS || '360,900').split(',').map(Number), PLAIN = !!process.env.PLAIN, SEED = +process.env.SEED || 222, LEG = +process.env.LEG || 45;
const HOURS = [[0.02, 'dawn'], [1, 'day'], [2, 'dusk'], [3.2, 'night']];
const WEATHER = [['calm', 0, 0, 0], ['storm', 0.9, 0, 0], ['squall', 0.9, 1, 0], ['squall, lightning', 0.9, 1, 0.8]];
const SETS = {
  moods: { scale: 1, cols: 4, crop: null, tiles: () => HOURS.flatMap(([h, hn]) => WEATHER.map(([wn, storm, squall, bolt]) => ({ label: hn + ', ' + wn, tod: h, storm, squall, bolt }))) },
  build: { scale: 1, cols: 5, crop: null, tiles: () => [0, 0.15, 0.3, 0.5, 0.75, 1].map((q) => ({ label: 'day, squall ' + q, tod: 1, storm: 0.3 + 0.6 * q, squall: q, bolt: 0 })).concat([1, 0.7, 0.4, 0.15].map((b) => ({ label: 'day, squall 1, bolt ' + b, tod: 1, storm: 0.9, squall: 1, bolt: b }))) },
  low: { scale: 2, cols: 2, crop: 'low', tiles: () => HOURS.flatMap(([h, hn]) => [['calm', 0, 0], ['squall', 0.9, 1]].map(([wn, storm, squall]) => ({ label: hn + ', ' + wn + ', puffin low', tod: h, storm, squall, bolt: 0, low: true }))) },
  high: { scale: 2, cols: 2, crop: 'high', tiles: () => HOURS.flatMap(([h, hn]) => [['calm', 0, 0, 0], ['squall, lightning', 0.9, 1, 0.8]].map(([wn, storm, squall, bolt]) => ({ label: hn + ', ' + wn, tod: h, storm, squall, bolt }))) },
  time: { scale: 1, cols: 4, crop: null, tiles: () => [[1, 'day, storm', 0.9, 0.5], [2, 'dusk', 0, 0]].flatMap(([h, n, storm, squall]) => Array.from({ length: 8 }, (_, i) => ({ label: n + ' +' + i * 10 + ' steps', tod: h, storm, squall, bolt: 0, steps: i ? 10 : 0 }))) },
};
const names = want.length ? want : Object.keys(SETS);
for (const n of names) if (!SETS[n]) { console.error('no such set: ' + n + ' (sets: ' + Object.keys(SETS).join(', ') + ')'); process.exit(2); }
const PAGE = (set, tiles, plain, seed, leg, norock) => `(() => {
  const set = ${JSON.stringify({ cols: set.cols, crop: set.crop })}, tiles = ${JSON.stringify(tiles)};
  k.hooks.plain3 = ${plain ? 'true' : 'false'};
  const at = arrive('any', ${seed}, ${leg}, 120);
  if (!at.found) throw new Error('scene3: the flight never came to a flock');
  // fly on until a near rock is on the screen too (their place is the camera's alone: see paintNearRocks), 40 steps at a time
  const hash = (n) => { let x = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };   // the game's own hash, copied: where its near rocks stand
  const rockOn = () => { const off = S.camX * 0.42, cell = 360; for (let c = Math.floor((off + 40) / cell); c <= Math.floor((off + V.W - 80) / cell); c++) { if (hash(c * 71 + 3) > 0.62) continue; const x = c * cell + 40 + hash(c * 13 + 8) * 220 - off; if (x > 30 && x < V.W - 30) return true; } return false; };
  let more = 0; if (!${norock ? 'true' : 'false'}) while (S.mode === 'playing' && more < 80 && !rockOn()) { fly(20); more++; }
  const u = cv.width / V.W, H = V.H, crop = set.crop === 'low' ? [0, H - 240, V.W, 240] : set.crop === 'high' ? [0, 0, V.W, 300] : [0, 0, V.W, H];
  const shrink = set.crop ? 1 : (V.W > 500 ? 0.5 : 1), tw = Math.round(crop[2] * u * shrink), th = Math.round(crop[3] * u * shrink), pad = 22;
  const rows = Math.ceil(tiles.length / set.cols);
  let G = document.getElementById('kc3grid'); if (!G) { G = document.createElement('canvas'); G.id = 'kc3grid'; document.body.appendChild(G); }
  G.width = set.cols * (tw + 4) + 4; G.height = rows * (th + pad + 4) + 4;
  const c = G.getContext('2d'); c.fillStyle = '#202020'; c.fillRect(0, 0, G.width, G.height); c.font = '13px monospace'; c.textBaseline = 'top';
  const b = S.bird, said = [];
  tiles.forEach((o, i) => {
    for (let j = 0; j < (o.steps || 0) && S.mode === 'playing'; j++) tick(true);
    const keep = { tod: S.tod, storm: S.storm, squall: S.squall, bolt: S.bolt, y: b.y, py: b.prevY };
    S.tod = o.tod; S.storm = o.storm; S.squall = o.squall;
    if (o.bolt) { reseed(7); if (k.skyStrike) k.skyStrike(); S.bolt = o.bolt; } else S.bolt = 0;
    if (o.low) b.y = b.prevY = V.seaY - 34;
    reseed(99); k.render();
    const x = 4 + (i % set.cols) * (tw + 4), y = 4 + Math.floor(i / set.cols) * (th + pad + 4);
    c.drawImage(cv, crop[0] * u, crop[1] * u, crop[2] * u, crop[3] * u, x, y, tw, th);
    c.fillStyle = '#F2F2F2'; c.fillText(o.label + (S.mode === 'playing' ? '' : ' [' + S.mode + ']'), x + 2, y + th + 4);
    said.push(o.label);
    S.tod = keep.tod; S.storm = keep.storm; S.squall = keep.squall; S.bolt = keep.bolt; b.y = keep.y; b.prevY = keep.py;
  });
  return JSON.stringify({ tiles: said.length, grid: [G.width, G.height], mode: S.mode, flock: at.steps, more });
})()`;
(async () => {
  const t0 = Date.now(); let made = 0;
  for (const W of WIDTHS) for (const name of names) {
    const set = SETS[name], page = await world(file, { width: W, height: 640, scale: set.scale });
    try {
      const r = JSON.parse(await page.eval(PAGE(set, set.tiles(), PLAIN, SEED, LEG, !!process.env.NOROCK), 120000));
      const png = path.join(out, name + '-' + W + (PLAIN ? '-plain' : '') + '.png');
      await page.saveCanvas(png, '#kc3grid'); made++;
      const bad = page.logs.filter((l) => /^EXCEPTION/.test(l));
      console.log(png + '  ' + r.tiles + ' tiles, ' + r.grid.join('x') + ' px' + (r.mode === 'playing' ? '' : '  [the flight is ' + r.mode + ']') + (bad.length ? '  THE PAGE THREW: ' + bad[0].slice(0, 200) : ''));
      if (bad.length) process.exitCode = 1;
    } finally { await page.close(); }
  }
  console.log('SCENE3: ' + made + ' pictures in ' + path.resolve(out) + (PLAIN ? ' (PLAIN: Pass 3 off)' : '') + ', ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
})().catch((e) => { console.error(e); console.log('SCENE3: FAIL (' + e.message + ')'); process.exit(1); });
