// The polish gate: proves a build changed nothing but pixels. It replays the 30 recorded flights six ways on the build
// from BEFORE a change and on the build AFTER it, and every flight must come out identical.
//   node gate.js <before.html> <after.html>
// The six ways: the plain course; with reduced motion; with the scene rendered as it flies; with a different stream of
// cosmetic random numbers; the full game (rides, squalls, sleet, stores); and the full game with reduced motion.
// Ends with GATE PASS or GATE FAIL. Baselines for <before> are kept beside it in a folder named after its checksum.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');
const [before, after] = process.argv.slice(2).map((p) => path.resolve(p));
if (!before || !after) { console.log('usage: node gate.js <before.html> <after.html>'); process.exit(2); }
const WAYS = [
  ['plain', {}], ['reduced-motion', { CALM: '1' }], ['rendering', { RENDER: '1' }], ['other-random', { RND: '7' }],
  ['full-game', { FULL: '1' }], ['full-game-reduced', { FULL: '1', CALM: '1' }],
];
const sum = crypto.createHash('sha1').update(fs.readFileSync(before)).digest('hex').slice(0, 12);
const dir = path.join(path.dirname(before), '.gate-' + sum);
fs.mkdirSync(dir, { recursive: true });
const run = (file, env) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(__dirname, 'traces-variants.js'), file], { env: Object.assign({}, process.env, env) });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out }));
});
(async () => {
  const res = await Promise.all(WAYS.map(async ([name, env]) => {
    const base = path.join(dir, name + '.txt');
    if (!fs.existsSync(base)) await run(before, Object.assign({}, env, { EXPECT: base, WRITE: '1' }));
    const r = await run(after, Object.assign({}, env, { EXPECT: base }));
    const last = r.out.trim().split('\n').pop();
    return { name, ok: r.code === 0 && /PASS 30\/30/.test(last), last, diff: (r.out.match(/DIFF/g) || []).length };
  }));
  let bad = 0;
  for (const r of res) { if (!r.ok) bad++; console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name.padEnd(20) + r.last + (r.diff ? '  (' + r.diff + ' flights differ)' : '')); }
  console.log(bad ? 'GATE FAIL (' + bad + ' of ' + res.length + ' ways differ)' : 'GATE PASS: all ' + res.length + ' ways identical, 180 flights');
  process.exit(bad ? 1 : 0);
})();
