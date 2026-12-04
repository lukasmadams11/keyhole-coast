// The characters are cosmetic: the same seed and inputs end the same with them and with npcStep and npcReset emptied.
// node characters-logic.js <html>
const fs = require('fs'), path = require('path');
const TOOLS = process.env.TOOLS || __dirname, { load } = require(TOOLS + '/harness.js');
const file = process.argv[2], src = fs.readFileSync(file, 'utf8');
const bare = src.replace('    npcStep(dt);  ', '    ;  ').replace('    npcReset();  ', '    ;  ');
if (bare === src || bare.split('npcStep(dt);').length !== 1 || bare.split('npcReset();').length !== 1) { console.log('could not empty the calls'); console.log('FAIL'); process.exit(1); }
const tmp = path.join(__dirname, '.npc-none.html'); fs.writeFileSync(tmp, bare);
function fly(html, seed, plain, calm) {
  const k = load(html, { W: 900, H: 640 }), S = k.S, V = k.V;
  k.hooks.manual = true; k.hooks.bare = plain; k.hooks.calm = calm;
  k.step(240); k.startFlight(seed);
  let r = seed >>> 0, held = false, n = 0, seen = 0, on = 0;
  const roll = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  while (S.mode !== 'over' && n < 40000) {          // a person's hand: aim for the gap ahead, with a wobble, and tire of it
    let ahead = null; for (const st of S.stacks) if (!st.threaded) { ahead = st; break; }
    const target = (ahead ? (ahead.line === undefined ? ahead.gapY : ahead.line) : V.seaY * 0.6) + (roll() - 0.5) * 30 + (n > 9000 ? 400 : 0);
    const want = S.bird.y + S.bird.vy * 0.1 > target;
    if (S.mode === 'playing' && want !== held) { if (want) k.down('t'); else k.up('t'); held = want; }
    k.step(1); n++;
    if (k.npc) for (const it of k.npc.list) { if (it.seen && !it.c) { it.c = 1; seen++; } if (it.on && !it.d) { it.d = 1; on++; } }
  }
  return { steps: n, dist: S.dist, foam: S.foam, y: S.bird.y, score: S.score, caught: S.caught, threaded: S.threaded, seen, on };
}
let ok = true, seenAll = 0, onAll = 0;
for (const [seed, plain, calm] of [[7, true, false], [222, false, false], [31337, false, false], [90210, true, true], [5, false, true], [123456, false, false]]) {
  const a = fly(file, seed, plain, calm), b = fly(tmp, seed, plain, calm);
  const same = a.steps === b.steps && a.dist === b.dist && a.foam === b.foam && a.y === b.y && a.score === b.score && a.caught === b.caught && a.threaded === b.threaded;
  ok = ok && same; seenAll += a.seen; onAll += a.on;
  console.log(`seed ${seed} bare=${plain} calm=${calm}: steps ${a.steps}/${b.steps} dist ${a.dist.toFixed(3)}/${b.dist.toFixed(3)} fish ${a.foam}/${b.foam} y ${a.y.toFixed(4)}/${b.y.toFixed(4)} met ${a.seen} scattered ${a.on} ${same ? 'same' : 'DIFFERENT'}`);
}
fs.unlinkSync(tmp);
if (!seenAll || !onAll) { ok = false; console.log('no characters were met or none scattered: the test proved nothing'); }
console.log(ok ? 'PASS' : 'FAIL');
process.exitCode = ok ? 0 : 1;
