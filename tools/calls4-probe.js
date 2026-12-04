// node calls4-probe.js <old.html> <new.html> [width ...]
// DO THE FLOATING CALLS COVER A HAZARD? Both builds are flown to the same moments (a flock alongside and behind the
// puffin, a ball of starlings, a skua streaking, sleet sweeping), the game's own calls are pushed where the game pushes
// them (and a few steps flown, so they are in mid air), and each build paints the moment four ways in one eval:
//   F  with the hazards and the calls;   H  the hazards, no calls;   C  the calls, no hazards;   N  neither.
// A hazard pixel is one the hazards change by more than 12 levels of 255 in some channel (H against N: less than that
// is not seen). For each build it counts the hazard pixels the calls change at all (F != H: 'touched'), and of those the
// ones where the hazard no longer shows (F within a level of C: 'hidden'). The old build draws
// its calls over everything; the new one must hide none of a flock or a skua, and under sleet no more than the old one
// did (a call drawn under a see-through part of a hazard, the pale sleet or the rim of a wing, still tints what is seen
// through it: that is counted as 'touched' and printed; where it leaves a pixel of sleet too faint to tell, as 'hidden').
// It also paints F twice in each build and says whether the two paints are the same to the pixel.
// PASS: the new build hides no hazard pixel of a flock or a skua at any moment (under sleet, a see-through veil, no more than
// the old build did), and a frame painted twice differs in no more pixels than the old build's does.
// In a wide window the flock beside the puffin is not always of the kind a row names: the flight is flown until that kind
// is on show, and then the first flock not yet passed is measured, whatever its kind (at 360 wide every name is right).
const { world } = require(__dirname + '/kc-world.js');
const [oldF, newF, ...ws] = process.argv.slice(2);
if (!oldF || !newF) { console.error('usage: node calls4-probe.js <old.html> <new.html> [width ...]'); process.exit(2); }
const WIDTHS = ws.length ? ws.map(Number) : [360, 900];
const POPS = `[[-30, -30, 'Clean +12', 0.95, true, 1], [-16, -26, '+4', 0.9, true, 0.8], [-44, -92, 'Gale streak!', 0.9, true, 1.2], [-34, -30, 'Dodged', 0.85, false, 0.9], [-30, 30, 'Streak lost', 0.75, false, 0.9], [4, -24, 'Second wind', 1.25, true, 1.1], [-10, -34, 'Held on tight', 0.9, true, 1.1]]`;
const MOMENTS = [['a skein alongside', 'skein', 0], ['a skein behind', 'skein', 40], ['a gate alongside', 'gate', 0], ['a wheel alongside', 'wheel', 0], ['a swarm alongside', 'swarm', 0], ['a swarm behind', 'swarm', 40], ['a skua streaking', 'skua3', -1], ['sleet sweeping', 'sleetSweep', -1]];
const PAGE = (find, lag) => `(() => {
  const at = arrive(${JSON.stringify(find)}, 222, 45, 120); if (!at.found) return JSON.stringify({ skip: 'never reached' });
  if (${lag} >= 0) { let n = 0; const st = S.stacks.find((q) => !q.threaded); while (S.mode === 'playing' && n++ < 900 && st && !(st.x - S.camX < V.birdX - ${lag})) tick(true); }
  if (S.mode !== 'playing') return JSON.stringify({ skip: 'the flight ended on the way' });
  S.pops.length = 0; const wx = S.camX + V.birdX, y0 = S.bird.y;
  for (const c of ${POPS}) S.pops.push({ x: wx + c[0], y: y0 + c[1], text: c[2], age: 0, s: c[3], gold: c[4], life: c[5] });
  for (let i = 0; i < 14; i++) tick(true);
  const tail = S.fx.tail; S.fx.tail = 0;              // the tail feathers' fan eases on every PAINT (kc-world.js says so): put away, one frame painted twice is one frame
  const grab = () => { reseed(4242); window.__flat(0.5); k.render(); return new Uint32Array(cx.getImageData(0, 0, cv.width, cv.height).data.buffer.slice(0)); };
  const keep = { stacks: S.stacks.slice(), skuas: S.skuas.slice(), sleet: S.sleet.slice(), pops: S.pops.slice() };
  const set = (haz, calls) => { S.stacks.length = 0; S.skuas.length = 0; S.sleet.length = 0; S.pops.length = 0; if (haz) { S.stacks.push(...keep.stacks); S.skuas.push(...keep.skuas); S.sleet.push(...keep.sleet); } if (calls) S.pops.push(...keep.pops); };
  set(true, true); const F = grab(), F2 = grab(); set(true, false); const H = grab(); set(false, true); const C = grab(); set(false, false); const N = grab(); set(true, true); S.fx.tail = tail;
  const far = (a, b) => Math.max(Math.abs((a & 255) - (b & 255)), Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)));
  let haz = 0, touched = 0, hidden = 0, calls = 0, twice = 0;
  for (let i = 0; i < F.length; i++) { if (F[i] !== F2[i]) twice++; if (C[i] !== N[i]) calls++; if (far(H[i], N[i]) <= 12) continue; haz++; if (F[i] !== H[i]) { touched++; if (far(F[i], C[i]) <= 1) hidden++; } }
  return JSON.stringify({ haz, calls, touched, hidden, twice, n: keep.pops.length });
})()`;
(async () => {
  let bad = 0, seen = 0;
  for (const W of WIDTHS) for (const [name, find, lag] of MOMENTS) {
    const row = [];
    for (const f of [oldF, newF]) { const page = await world(f, { width: W, height: 640, scale: 2 }); try { row.push(JSON.parse(await page.eval(PAGE(find, lag), 120000))); } finally { await page.close(); } }
    const [o, n] = row;
    if (o.skip || n.skip) { console.log(`${W} wide, ${name}: skipped (${o.skip || n.skip})`); continue; }
    seen++; const veil = find === 'sleetSweep', fail = (veil ? n.hidden > o.hidden : n.hidden > 0) || n.twice > o.twice; if (fail) bad++;   // sleet is a see-through veil over a wide lane: a cream word under it can leave a pixel of it too faint to tell, so there the new build need only hide no more than the old
    console.log(`${W} wide, ${name}: ${n.haz} hazard pixels, ${n.calls} call pixels (${n.n} calls).  old build: ${o.touched} touched, ${o.hidden} HIDDEN.  new build: ${n.touched} touched, ${n.hidden} hidden; one frame painted twice differs in ${n.twice} pixels (old: ${o.twice})` + (fail ? '   FAIL' : ''));
  }
  console.log(bad ? `CALLS PROBE FAIL: ${bad} of ${seen} moments` : `CALLS PROBE PASS: at ${seen} moments the new build's calls hide no pixel of a flock or a skua (under sleet, no more than the old build's), and a frame painted twice differs no more than the old build's`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
