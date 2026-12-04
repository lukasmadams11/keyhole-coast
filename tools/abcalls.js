// node abcalls.js <html> [width]      An A/B of the floating calls' painter that can tell 0.02 ms.
//   env: SET=four|long|seven|one   which calls are up (four: ab4's own four);   MODE=painter|frame|both (default painter)
//        BLOCKS=200 (ABBA quads a comparison)   N=50 (paints a block)   AGING=1 (every paint its own ages: each call's set age plus a fraction of 0.2 s that changes at every paint, never the same twice; the same spread for A and B)   AGING=life (anywhere in each call's life)
//        VARS=old,tilt0,...   which comparisons (each is "the block as it stands" against that variant; all when not given)
//        (tilt0, nocut and nohold were written for an earlier form of the block: their edits no longer apply to the final one, and the tool says so and skips them)
// ONE page, ONE frozen frame (a real flight flown to a flock, the calls SET at fixed ages, as ab4.js does). The calls' block
// of <html> is copied several times into a scratch build (out/ab/ab-<pid>.html beside <html>, removed when the run ends): once as it stands and once for each variant
// (the same text with one thing changed), all in the same page, chosen by a switch. So A and B run in the same process,
// on the same frame, with the same caches, and load on the machine lands on both alike.
//   MODE=painter   times THE PAINTER ALONE: the frame is painted once, the transform and the arguments the frame gave the
//                  painter are kept, and then the painter is called again and again exactly as the frame calls it
//                  (g.save, the painter, g.restore, popsWake), each call followed by a one-pixel read-back (so the
//                  rasteriser does its work inside the timing). 'old' is popsOld, called as the old frame calls it.
//                  The frame's other 4 ms and their noise are not in the measurement, so 200 quads of 50 settle it to
//                  about +-0.002 ms.
//   MODE=frame     times THE WHOLE FRAME (k.render and the read-back) the same way: 'old' is hooks.plain4 (the old place
//                  in the frame). Noisier by the frame's own noise: a check on the painter-only number, not a ruler.
// Blocks alternate A B B A. For each quad d = mean(A1, A2) - mean(B1, B2) in ms a paint; printed: A, B (medians), the
// mean of d, its error (2 standard errors of the mean of the quads' d) and the median of d. A is always the block as it
// stands; B the variant. So "new - old" is what the new calls cost over the old ones, and "new - notrail" what the trail costs.
const fs = require('fs'), path = require('path');
const { world } = require(__dirname + '/kc-world.js');
const [file, wArg] = process.argv.slice(2);
if (!file) { console.error('usage: node abcalls.js <html> [width]'); process.exit(2); }
const W = +(wArg || 360), BLOCKS = +process.env.BLOCKS || 200, N = +process.env.N || 50, MODE = process.env.MODE || 'painter', AGING = process.env.AGING || '';   // '' frozen; 'spring': every paint its own ages, base + [0, 0.2) s, never the same twice (the glyph cache is as cold as in play); 'life': every paint its own ages, anywhere in each call's life
const SETS = {
  one: [[-30, -30, 'Clean +12', 0.95, true, 1, 0.12]],
  four: [[-30, -30, 'Clean +12', 0.95, true, 1, 0.12], [-16, -26, '+4', 0.9, true, 0.8, 0.05], [-44, -92, 'Gale streak!', 0.9, true, 1.2, 0.3], [-34, -30, 'Dodged', 0.85, false, 0.9, 0.2]],
  long: [[-10, -34, 'The albatross soars on', 0.9, true, 1.2, 0.3], [-30, -30, 'Clean +12', 0.95, true, 1, 0.12], [-16, -26, '+4', 0.9, true, 0.8, 0.05], [-34, -30, 'Dodged', 0.85, false, 0.9, 0.2]],
  seven: [[-30, -30, 'Clean +12', 0.95, true, 1, 0.12], [-16, -26, '+4', 0.9, true, 0.8, 0.05], [-44, -92, 'Gale streak!', 0.9, true, 1.2, 0.3], [-34, -30, 'Dodged', 0.85, false, 0.9, 0.2], [-30, 30, 'Streak lost', 0.75, false, 0.9, 0.4], [-16, -26, '+2', 0.9, true, 0.8, 0.02], [-24, -34, 'Squall passed', 0.9, true, 1.1, 0.6]],
};
const SET = SETS[process.env.SET || 'four'];
// the variants: [name, [[text in the block, what replaces it] ...]]. An edit whose text is not in the block is reported and the variant skipped.
const VARIANTS = [
  ['tilt0', [[/tilt = \(hash\([^;]*;/, 'tilt = 0;']]],
  ['nomeasure', [[/g\.measureText\(([^)]*(?:\([^)]*\))?[^)]*)\)\.width/g, '(($1).length * 11.5)']]],
  ['nocut', [[/\(cut = callsFxCut\(p\.text\)\) > 0/, 'false']]],
  ['notrail', [[/for \(let k = 0, j = trail\.at; k < trail\.n;/, 'for (let k = 0, j = trail.at; k < 0;']]],
  ['nohold', [[/if \(hold > 0\) \{/, 'if (hold > 9) {']]],
  ['nodraw', [[/g\.lineWidth = 5; g\.strokeStyle = '#0F2438';/, "g.lineWidth = 5; g.strokeStyle = '#0F2438'; if (g) { g.globalAlpha = 1; return; }"]]],
];
const src = fs.readFileSync(file, 'utf8'), a = src.indexOf('//<calls>'), b = src.indexOf('//</calls>');
if (a < 0 || b < 0) { console.error('no calls block in ' + file); process.exit(2); }
const block = src.slice(a + '//<calls>'.length, b);
const want = process.env.VARS ? process.env.VARS.split(',') : ['old', ...VARIANTS.map((v) => v[0])];
const copies = [block.replace(/\bcallsFx/g, 'cf0_')], names = ['new'];
for (const [name, edits] of VARIANTS) {
  if (!want.includes(name)) continue;
  let t = block, ok = true;
  for (const [from, to] of edits) { const u = t.replace(from, to); if (u === t) ok = false; t = u; }
  if (!ok) { console.log('  (variant ' + name + ': its edit does not apply to this block; skipped)'); continue; }
  copies.push(t.replace(/\bcallsFx/g, 'cf' + copies.length + '_')); names.push(name);
}
if (process.env.REF) { const r = fs.readFileSync(process.env.REF, 'utf8'), ra = r.indexOf('//<calls>'), rb = r.indexOf('//</calls>'); copies.push(r.slice(ra + '//<calls>'.length, rb).replace(/\bcallsFx/g, 'cf' + copies.length + '_')); names.push('ref'); if (!want.includes('ref')) want.push('ref'); }   // (added by the third pass) REF=<another build>: its calls block as the variant 'ref', so "new - ref" is this block against that one
const glue = `
  const callsFxOn = true;
  let cfV = 0, cfArgs = null;
  const cfList = [${copies.map((_, i) => 'cf' + i + '_Under').join(', ')}];
  function callsFxUnder(camX, mix) { cfArgs = [camX, mix, g.getTransform()]; cfList[cfV](camX, mix); }
  const cfNotes = [${copies.map((_, i) => 'typeof cf' + i + "_Note === 'function' ? cf" + i + '_Note : null').join(', ')}];
  function callsFxNote() { for (const f of cfNotes) if (f) f(); }   // the frame's own call (it notes the ride under the puffin): every copy notes it, so each has the state the block as it stands has, alike for A and B (a block from before the note has none)
  window.__cf = { set: (v) => { cfV = v; }, paint: (v, dx) => { g.setTransform(cfArgs[2]); g.save(); cfList[v](cfArgs[0] + (dx || 0), cfArgs[1]); g.restore(); popsWake(); }, old: (dx) => { g.setTransform(cfArgs[2]); popsOld(cfArgs[0] + (dx || 0)); } };
`;
const outDir = path.join(path.dirname(path.resolve(file)), 'out', 'ab'); fs.mkdirSync(outDir, { recursive: true });
const ab = path.join(outDir, 'ab-' + process.pid + '.html');
fs.writeFileSync(ab, src.slice(0, a) + '//<calls>' + copies.join('\n') + glue + src.slice(b));
const PAGE = (mode, v) => `(() => {
  if (!window.__abReady) {
    const at = arrive('any', 222, 45, 120);
    if (!at.found) throw new Error('abcalls: the flight never came to a flock');
    const CALLS = ${JSON.stringify(SET)};
    S.pops.length = 0;
    for (const c of CALLS) S.pops.push({ x: S.camX + V.birdX + c[0], y: S.bird.y + c[1], text: c[2], age: c[6], s: c[3], gold: c[4], life: c[5] });
    window.__ages = CALLS.map((c) => c[6]);
    k.hooks.plain4 = false; __cf.set(0); reseed(1); k.render();
    window.__abReady = true;
  }
  const now = window.__real.now, N = ${N}, aging = ${JSON.stringify(AGING)};
  let blockNo = window.__blockNo || 0;
  const jit = (i) => ${process.env.JIT === '1'} ? ((blockNo * 1000 + i) * 0.7548776662) % 1 : 0;   // JIT=1: the camera a different fraction of a unit along at every paint (painter mode), so the lettering falls on every sub-pixel place, as in play
  const age = (i) => { if (!aging) return; const c = blockNo * 1000 + i; for (let j = 0; j < S.pops.length; j++) { const f = (c * 0.6180339887 + j * 0.31) % 1; S.pops[j].age = aging === 'life' ? f * (S.pops[j].life || 0.8) : __ages[j] + f * 0.2; } };
  const one = ${mode === 'painter'
    ? `(v) => { blockNo++; const t0 = now(); if (v < 0) for (let i = 0; i < N; i++) { age(i); __cf.old(jit(i)); cx.getImageData(0, 0, 1, 1); } else for (let i = 0; i < N; i++) { age(i); __cf.paint(v, jit(i)); cx.getImageData(0, 0, 1, 1); } return (now() - t0) / N; }`
    : `(v) => { blockNo++; if (v < 0) k.hooks.plain4 = true; else { k.hooks.plain4 = false; __cf.set(v); } const t0 = now(); for (let i = 0; i < N; i++) { age(i); reseed(i); k.render(); cx.getImageData(0, 0, 1, 1); } return (now() - t0) / N; }`};
  const A = 0, B = ${v};
  one(A); one(B); one(A); one(B);
  const as = [], bs = [], d = [];
  for (let q = 0; q < ${BLOCKS}; q++) {
    let a1, b1, b2, a2;
    if (q % 2) { b1 = one(B); a1 = one(A); a2 = one(A); b2 = one(B); } else { a1 = one(A); b1 = one(B); b2 = one(B); a2 = one(A); }
    as.push((a1 + a2) / 2); bs.push((b1 + b2) / 2); d.push((a1 + a2) / 2 - (b1 + b2) / 2);
  }
  for (let j = 0; j < S.pops.length; j++) S.pops[j].age = __ages[j];
  window.__blockNo = blockNo;
  k.hooks.plain4 = false; __cf.set(0);
  const med = (x) => x.slice().sort((p, q) => p - q)[x.length >> 1];
  const mean = d.reduce((x, y) => x + y, 0) / d.length, sd = Math.sqrt(d.reduce((x, y) => x + (y - mean) * (y - mean), 0) / Math.max(1, d.length - 1));
  return JSON.stringify({ a: med(as), b: med(bs), mean, err: 2 * sd / Math.sqrt(d.length), med: med(d) });
})()`;
(async () => {
  const page = await world(ab, { width: W, height: 640, scale: 2, pin: { clock: false } });
  try {
    console.log(`ABCALLS ${path.basename(file)}, ${W} wide, ${SET.length} call(s) up (${process.env.SET || 'four'})${AGING ? ', every paint its own ages (' + AGING + ')' : ', frozen'}${process.env.JIT === '1' ? ', the camera at its own fraction of a unit every paint' : ''}: ${BLOCKS} ABBA quads of ${N} paints. A is the block as it stands; ms a paint`);
    for (const mode of MODE === 'both' ? ['painter', 'frame'] : [MODE]) {
      for (const name of want) {
        const v = name === 'old' ? -1 : names.indexOf(name);
        if (v === 0 || (v < 0 && name !== 'old')) continue;
        const r = JSON.parse(await page.eval(PAGE(mode, v), 900000));
        const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(4);
        console.log(`  ${mode.padEnd(8)} new - ${name.padEnd(10)} A ${r.a.toFixed(4)}  B ${r.b.toFixed(4)}  difference ${f(r.mean)} +-${r.err.toFixed(4)} (median ${f(r.med)})`);
      }
    }
    const bad = page.logs.filter((l) => /^EXCEPTION/.test(l)); if (bad.length) { console.log('  THE PAGE THREW: ' + bad[0].slice(0, 300)); process.exitCode = 1; }
  } finally { await page.close(); try { fs.unlinkSync(ab); } catch (e) { /* gone already */ } }
})().catch((e) => { console.error(e); try { fs.unlinkSync(ab); } catch (e2) { /* gone already */ } process.exit(1); });
