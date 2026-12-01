// node calm-parity.js <before.html> <after.html> [width ...]        (env: JOBS=2 pairs of browsers at once, ONLY=media or ONLY=hook (any other word is read as media), VERBOSE=1)
// Under reduced motion the picture must stay EXACTLY as it was. Both builds are flown through the same script of moments in a
// pinned world (kc-world.js: no frame loop of the page's own, seeded random, still clock) and EVERY canvas is hashed at each:
//   the title; two flights (run, press, climb, crest, dive, the fall, touchdown); each of the six mounts (taken, held, let go,
//   steered, its last second, spent, knocked off, hit), undressed and dressed; a dressed flight; a crash through the tumble to the
//   card; Home; the shop with every tab and every wardrobe item tried on and worn; and each hazard (four flock forms, a skua's
//   warning, lock and streak, sleet warned and sweeping, fog, a squall, night); and last a NIGHT section, every moment of it
//   hashed with S.tod = 3.2: a whole flight, the albatross and the sea eagle through all of a mount's moments, and six hazards
//   (104 of a run's 709 moments, where night used to be two: 18 of a flight, 34 for each of the two mounts, 18 of hazards).
//   A width is two runs of each build, 1418 moments; the four default widths are 5672 moments on today's builds.
// It runs at each width (360, 390, 900 and 1400 when none is given: a small phone, a common phone, a tablet and a desktop;
// height 640, device scale 2) twice: with the real media query (prefers-reduced-motion: reduce) and again with hooks.calm.
// About 50 s for the four widths (8 runs of each build, JOBS pairs of browsers at once).
// PASS (exit 0): the last line is 'CALM PARITY PASS: N moments identical'. Any differing moment, or a different list of
// moments, is a FAIL (exit 1) and the differing moments are named. Hashes are of pixels only: pair it with gate.js for mechanics.
// A PAGE THAT THROWS IS A FAIL, whatever its pixels: every uncaught error either build throws while it is flown (from a timer,
// an event, a promise: the 'EXCEPTION ...' lines shot.js keeps in page.logs) is counted, and a run with any ends
// 'CALM PARITY FAIL: the page threw N errors (first: ...)', exit 1, naming the build, width and mode of the first. The
// moments are still compared and printed. What a PASS does not show: an error the page catches itself, or one thrown
// later than the run lasts (each page is open five to twenty seconds: 5.2 to 18.8 s over the 16 pages of a default run on
// the machine it was proved on, half of them under ten), or anything said with console.error (printed, not judged); nor
// the pixels of a canvas that has no 2D context (it is counted and its size compared, its pixels are not).
// To add moments: add a section to SECTIONS below; snap(label) hashes every canvas now.
const path = require('path');
const { world, pool } = require(__dirname + '/kc-world.js');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), [before, after] = args;
if (!after) { console.error('usage: node calm-parity.js <before.html> <after.html> [width ...]'); process.exit(2); }
const widths = args.slice(2).map(Number).filter(Boolean); if (!widths.length) widths.push(360, 390, 900, 1400);
const JOBS = +process.env.JOBS || 2;
const KINDS = ['kite', 'float', 'flare', 'bubble', 'flock', 'cloud'];
const LIB = `(() => {
  window.out = []; window.snap = (l) => out.push(l + ' | ' + hashAll()); window.take = () => { const o = JSON.stringify(out); out.length = 0; return o; };
  window.go = (seed) => begin(seed, { zero: false });
  window.flight = (tag, seed) => { go(seed); k.step(80); snap(tag + ' run'); k.down('t'); k.step(1); snap(tag + ' press+1'); k.step(4); snap(tag + ' press+5'); k.step(45); snap(tag + ' climb'); k.up('t'); k.step(22); snap(tag + ' crest'); k.step(50); snap(tag + ' dive');
    let n = 0; while (!S.bird.skim && n < 900) { k.step(1); n++; if (n % 5 === 0) snap(tag + ' fall' + n); } snap(tag + ' touch'); k.step(1); snap(tag + ' touch+1'); k.step(3); snap(tag + ' touch+4'); k.step(12); snap(tag + ' touch+16'); };
  window.ride1 = (tag, kind) => { const T = tag + kind + ' ';
    go(222); unhold(); steerN('', 150); snap(T + 'pre');
    k.ride(kind); snap(T + 'taken+0'); k.step(1); snap(T + 'taken+1'); k.step(3); snap(T + 'taken+4'); k.step(11); snap(T + 'taken+15'); k.step(30); snap(T + 'taken+45');
    k.down('t'); k.step(2); snap(T + 'held+2'); k.step(31); snap(T + 'held+33'); k.up('t'); k.step(2); snap(T + 'let go+2'); k.step(39); snap(T + 'let go+41'); unhold(); steerN(kind, 30); snap(T + 'steered');
    if (S.ride) S.ride.t = 0.6; for (let i = 0; i < 8 && S.ride; i++) { steerN(kind, 9); snap(T + 'last second ' + i); }
    let n = 0; while (S.ride && n++ < 300) k.step(1); snap(T + 'spent+0'); k.step(1); snap(T + 'spent+1'); k.step(5); snap(T + 'spent+6'); k.step(15); snap(T + 'spent+21'); k.step(60); snap(T + 'spent+81');
    go(222); unhold(); steerN('', 150); k.ride(kind); steerN(kind, 60); snap(T + 'before knock'); k.rideOver(true); snap(T + 'knocked+0'); k.step(1); snap(T + 'knocked+1'); k.step(5); snap(T + 'knocked+6'); k.step(6); snap(T + 'knocked+12'); k.step(50); snap(T + 'knocked+62'); k.step(60); snap(T + 'knocked+122');
    go(222); unhold(); steerN('', 150); k.ride(kind); k.step(40); k.crash('skein', null); snap(T + 'hit+0'); k.step(8); snap(T + 'hit+8'); k.step(40); snap(T + 'hit+48'); };
  // night(fn): every moment fn snaps is hashed at night. The game eases S.tod back towards day on every step, so it is set
  // again before each hash; it is drawn-only state, so the flight itself is the one the day sections fly.
  window.night = (fn) => { const snap0 = window.snap; window.snap = (l) => { S.tod = 3.2; snap0(l); }; try { fn(); } finally { window.snap = snap0; } };
  window.dress = (a) => { for (const s of Object.keys(S.worn)) S.worn[s] = null; Object.assign(S.worn, a || {}); };
  return 'lib';
})()`;
// each section is one eval (so none runs long enough to time out) and returns the moments it snapped
const SECTIONS = [
  ['title', `for (let i = 0; i < 4; i++) { k.step(11); snap('title ' + i); }`],
  ['flights', `flight('flight A', 222); flight('flight B', 31);`],
  ...KINDS.map((kind) => ['mount ' + kind, `dress(); ride1('', ${JSON.stringify(kind)});`]),
  ...KINDS.map((kind) => ['dressed mount ' + kind, `dress({ head: 'corsair', eyes: 'goggles', neck: 'stripes' }); ride1('dressed ', ${JSON.stringify(kind)});`]),
  ['dressed flight', `dress({ head: 'bobble', eyes: 'monocle', neck: 'buoy', wake: 'ribbon' }); flight('dressed flight', 222); dress();`],
  ['hazards', `for (const f of ['skein', 'gate', 'wheel', 'swarm', 'skua1', 'skua2', 'skua3', 'sleetWarn', 'sleetSweep']) { const at = arrive(f, 222, 45, 0); if (!at.found) { out.push('hazard ' + f + ' NOT REACHED'); continue; } snap('hazard ' + f); for (let i = 0; i < 12; i++) pilot(); snap('hazard ' + f + ' +12'); for (let i = 0; i < 24; i++) pilot(); snap('hazard ' + f + ' +36'); }
    for (const [name, seed, set] of [['fog', 230, () => { S.fog = 0.85; }], ['squall', 231, () => { S.squall = 1; S.storm = 0.6; }], ['night', 232, () => { S.tod = 3.2; }]]) { const at = arrive('any', seed, 45, 0); if (!at.found) { out.push('hazard ' + name + ' NOT REACHED'); continue; } set(); snap('hazard in ' + name); for (let i = 0; i < 12; i++) pilot(); set(); snap('hazard in ' + name + ' +12'); }`],
  ['crash to card, home', `dress(); begin(222, { zero: false, levels: 'none' }); k.step(60); k.down('t'); k.step(70); k.up('t'); k.crash('skein', null); out.push('crash took ' + (S.cause === 'skein')); snap('crash+0'); k.step(1); snap('crash+1'); k.step(16); snap('crash+17'); k.step(45); snap('crash+62');
    let n = 0; while (!S.bird.afloat && n < 3000) { k.step(1); n++; if (n % 20 === 0) snap('tumble ' + n); } snap('afloat'); k.step(170); snap('afloat+170'); k.step(260); snap('afloat+430');
    while (S.mode !== 'over' && n < 9000) { k.step(1); n++; } snap('over+0'); k.step(30); snap('card+30'); k.step(100); snap('card+130');
    out.push('home went ' + k.homeGo(false) + ' mode ' + S.mode); snap('home+0'); k.step(1); snap('home+1'); k.step(30); snap('home+31'); k.step(120); snap('home+151');`],
  ['shop and wardrobe', `S.earned = 50000; k.openShop(null); out.push('shop open ' + S.shopOpen); snap('shop');
    for (const t of k.TABS) { k.shopTab(t.id); snap('shop tab ' + t.id); }
    for (const w of k.WARDROBE) { k.kit.peek = w.id; snap('shop try on ' + w.id); }
    k.kit.peek = null;
    for (const w of k.WARDROBE) { dress({ [w.slot]: w.id }); snap('shop wearing ' + w.id); k.step(7); snap('shop wearing ' + w.id + ' +7'); }
    dress(); k.closeShop(); snap('shop closed');
    for (const w of k.WARDROBE) { dress({ [w.slot]: w.id }); k.step(5); snap('title wearing ' + w.id); } dress();`],
  // last, so that nothing above is flown or hashed any differently than before this section existed
  ['night', `dress(); night(() => { flight('night flight', 222); ride1('night ', 'kite'); ride1('night ', 'flare');
    for (const f of ['skein', 'gate', 'wheel', 'swarm', 'skua3', 'sleetSweep']) { const at = arrive(f, 222, 45, 0); if (!at.found) { out.push('night hazard ' + f + ' NOT REACHED'); continue; } snap('night hazard ' + f); for (let i = 0; i < 12; i++) pilot(); snap('night hazard ' + f + ' +12'); for (let i = 0; i < 24; i++) pilot(); snap('night hazard ' + f + ' +36'); } });`],
];
async function run(file, W, hook) {
  const page = await world(file, { width: W, height: 640, scale: 2, reduce: !hook });
  try {
    const calm = await page.eval(`(() => { ${hook ? 'k.hooks.calm = true;' : ''} return window.matchMedia('(prefers-reduced-motion: reduce)').matches + '/' + !!k.hooks.calm; })()`);
    if (calm !== (hook ? 'false/true' : 'true/false')) throw new Error('reduced motion is not as asked in ' + file + ': query/hook ' + calm);
    await page.eval(LIB);
    const moments = [];
    for (const [name, js] of SECTIONS) { const got = JSON.parse(await page.eval(`(() => { ${js} return take(); })()`, 300000)); for (const m of got) moments.push(m); }
    return { moments, logs: page.logs.slice(0, 5), threw: page.logs.filter((l) => String(l).startsWith('EXCEPTION')) };   // threw: every uncaught error of the page, not only the five printed
  } finally { await page.close(); }
}
(async () => {
  const t0 = Date.now(), configs = [];
  for (const W of widths) for (const hook of [false, true]) { if (process.env.ONLY && (process.env.ONLY === 'hook') !== hook) continue; configs.push({ W, hook }); }
  console.log(`calm-parity  before ${path.resolve(before)}\n             after  ${path.resolve(after)}`);
  const results = await pool(configs.map((c) => async () => { const [a, b] = await Promise.all([run(before, c.W, c.hook), run(after, c.W, c.hook)]); return { c, a, b }; }), JOBS);
  let total = 0, bad = 0, threw = 0, first = ''; const named = [];
  for (const { c, a, b } of results) {
    const tag = `${c.W} wide, ${c.hook ? 'hooks.calm' : 'the real media query'}`; let differ = 0; const groups = {};
    const n = Math.max(a.moments.length, b.moments.length);
    for (let i = 0; i < n; i++) {
      const la = (a.moments[i] || '(missing)').split(' | '), lb = (b.moments[i] || '(missing)').split(' | '), g = la[0].split(' ').slice(0, 2).join(' ').replace(/[ +0-9]+$/, '');
      groups[g] = groups[g] || [0, 0]; groups[g][0]++;
      if (a.moments[i] !== b.moments[i]) { differ++; groups[g][1]++; named.push(`${tag}: ${la[0]}${la[0] !== lb[0] ? ' (after: ' + lb[0] + ')' : ''}`); if (process.env.VERBOSE) console.log('  DIFF ' + la.join(' | ') + '\n    vs ' + lb.join(' | ')); }
      else if (/NOT REACHED|went false|open false|took false/.test(la[0])) { differ++; named.push(`${tag}: ${la[0]} (the script could not get there)`); }
    }
    total += n; bad += differ;
    console.log(`${tag}: ${a.moments.length} moments before, ${b.moments.length} after, differing ${differ}` + (differ ? '   in: ' + Object.entries(groups).filter(([, v]) => v[1]).map(([g, v]) => `${g} ${v[1]}/${v[0]}`).join(', ') : ''));
    for (const l of a.logs.concat(b.logs)) console.log('  page log: ' + l);
    for (const [who, r] of [['before', a], ['after', b]]) { if (!r.threw.length) continue; threw += r.threw.length; if (!first) first = `${String(r.threw[0]).split('\n')[0]}, in '${who}' at ${tag}`; console.log(`  THE PAGE THREW: '${who}' threw ${r.threw.length} uncaught error${r.threw.length === 1 ? '' : 's'} at ${tag}`); }
  }
  if (bad) { console.log('differing moments:'); for (const l of named.slice(0, 60)) console.log('  ' + l); if (named.length > 60) console.log('  ... and ' + (named.length - 60) + ' more (VERBOSE=1 prints the hashes)'); }
  console.log(`${configs.length} runs, ${total} moments, ${bad} differing, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const ok = bad === 0 && total > 0 && threw === 0;
  console.log(ok ? `CALM PARITY PASS: ${total} moments identical` : threw ? `CALM PARITY FAIL: the page threw ${threw} error${threw === 1 ? '' : 's'} (first: ${first})` + (bad ? `, and ${bad} of ${total} moments differ` : `; the ${total} moments hashed were identical all the same`) : `CALM PARITY FAIL: ${bad} of ${total} moments differ`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); console.log('CALM PARITY FAIL: the tool could not run (' + e.message + ')'); process.exit(1); });
