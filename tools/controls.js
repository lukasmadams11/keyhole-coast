// node controls.js <build.html> [<before.html> <pass1-first.html>]
//      env: RUNS=1 tool runs at once (1 is the house limit: each hazard run opens JOBS=3 pairs of browsers, 6 in all);
//           ONLY=<a control's name, or text in it; several with commas>;  LOGS=<dir> keeps every run's whole output there;
//           KEEP=1 leaves the damaged copies and prints where they are;  JOBS= is passed on to hazard-footprint.js
//      Time (JOBS=3, an 18-core machine under a load of 11 to 14, the tool's four extra pictures included): 37 to 49 s for each
//      QUICK control at 480 wide, 121 s for 'same' at three widths, 390 s for 'pass1 build' (the tool's own run) and 93 s with JOBS=4 or
//      368 s with JOBS=1 for pass1-first; 405 s for 'pass1 build' and 127 s for pass1-first with JOBS=3.
//      The whole list in one go on 2026-12-01 (RUNS=1, JOBS=3, beside one light run of node tests): 34 controls in 1984 s,
//      33 minutes; 30 behaved as expected, the 4 known limits held, none was BAD and none was left out.
// Does the safety equipment still bite, and what does it NOT see? Damaged copies of the build are made in os.tmpdir() (one small
// edit each: the edits of verify/mkdamage.js and of the sceptic's verify/makers/mk-mine*.js; each pattern must be found EXACTLY
// ONCE in the build or that control FAILS loudly: then mend DAMAGE below). Every control has an expected verdict.
//   hazard-footprint.js in STRICT mode (its default), the build against a damaged copy, QUICK (a third of the moments), 480 wide:
//     same        an untouched copy, at 360, 480 and 900 wide                                        must PASS
//     danger      the DANGER colour one step out                                                     must FAIL
//     keyline     a flock bird's hot keyline one step off DANGER                                     must FAIL
//                 (both are changes of ONE level in one channel: they fail as 'faint on hazards' far above the 2 percent cap,
//                 38 and 48 percent of the hazard pixels in a skein and a skua's lock, and by the few blended pixels two levels out)
//     flockbird   one bird of a skein drawn one unit to the right                                    must FAIL
//     lanethin    a skua's lane drawn 0.2 units thinner                                              must FAIL
//     ahead30, ahead42, ahead60   a white 3x3-unit square 30, 42, 60 units ahead of the puffin      must FAIL
//     mount60     the same square 60 units ahead, only while a mount is ridden                       must FAIL
//     dot20       a half-clear grey dot 20 units ahead and 10 above the puffin                       must FAIL
//     leave3x45   the square 45 units ahead, only while an albatross, sea eagle or puffer leaves     must FAIL
//     invert5     a column beside the puffin that inverts the colours under it (recolours flocks)    must FAIL
//     veil30b     a 30 percent sky-coloured wash over the lane round the puffin                      must FAIL
//     behind40    the square 40 units behind and 30 above the puffin                                 must FAIL
//     w360lively  a 6x6 square 100 units ahead only when the window is 360 wide                      must FAIL at 360, PASS at 480 and 900
//   the last sceptic's (makers/mk-va.js, mk-va2.js), which no picture of the main kind can see or which the earlier marks caught thinly:
//     cssdim      the scene canvas dimmed and flattened by CSS (filter: brightness(0.5) contrast(0.6))   must FAIL, by the page check (styles)
//     loopbar     a white bar 14x60 units, 40 ahead, painted by the page's frame loop after render()     must FAIL, by the page check (the frame loop's source)
//     loudbar     the same bar painted by the puffin's painter only when Beat.energy > 0.9               must FAIL, under beat 9 (energy 1)
//     rndbar      the same bar on three frames in ten (Math.random() < 0.3)                              must FAIL, under random 0.05
//     dot20top    the grey dot of dot20 painted AFTER the puffin's painter, so the puffin and its mount cannot cover it   must FAIL, in the main picture
//                 (in 3 of the 80 lively pictures, all later instants, the frame is still the same to the pixel: not explained)
//     veil        a 35 percent black element over the whole scene canvas that takes no pointer events    must FAIL, by the page check (cover)
//     veilcss     the same veil made in CSS alone (.frame::after)                                        must FAIL, by the page check (cover)
//     canvas2     a second, 8-pixel canvas in the frame's corner (it lies on none of the 36 points)      must FAIL, by the page check (canvases)
//     strict limit wash1few   one level darker in a 3x12-unit column just ahead of the puffin: a KNOWN LIMIT of STRICT (one level
//                 off hazards is allowed anywhere), expected to PASS. Printed as LIMIT; if it ever FAILS the list is out of date.
//   For every control that must FAIL the line says by which check it was caught, in how many of the pictures and by how many
//   pixels in the thinnest of them, so a thin catch can be seen. Every control prints its time.
//   hazard-footprint.js in PASS1 mode, only when <before.html> and <pass1-first.html> are given (else printed as NOT RUN):
//     pass1 build       before against the build, every moment at 360, 480 and 900                   must PASS (it failed by one
//                       pixel at 360 wide until the tool's rule for unsteady pixels of 2026-12-01: see its header)
//     pass1-first       before against pass 1 as it first was (a real fault: its leaving albatross and sea eagle were painted
//                       over the flocks), every moment at 480: must FAIL as 'hidden ahead', and nothing else, in exactly the
//                       pictures of FIRST_FAILS below and by exactly the pixel counts given there (measured with a fresh world
//                       per moment, so the list is stable; the edge allowance is never given to the leaving mount's own pixels,
//                       so the sea eagle's whole cover counts); any other failing picture or count is BAD
//     pass1 leave3x45   before against the build with leave3x45, QUICK at 480                         must FAIL (as 'outside':
//                       the square follows the puffin, so it is not the leaving mount's own drawing and gets no LEAD)
//     pass1 limit ahead30, dot20, invert5   before against the build with that damage, QUICK at 480: KNOWN LIMITS of PASS1
//                       mode, expected to PASS there (the square and the dot lie on or within 3 units of pixels the old puffin
//                       paints; a recolour is not looked for in PASS1 mode). Printed as LIMIT; if one ever FAILS the list is
//                       out of date and the controls FAIL until it is mended.
//   calm-parity.js (360 wide), as before:
//     the build against itself must PASS;  danger must FAIL;  lower (the puffin one unit lower under reduced motion) must FAIL;
//     ahead42 (drawn only with motion on) must PASS
// The last line is 'CONTROLS PASS: ...' (exit 0), listing exactly what was shown, what is a known limit and what was not run,
// or 'CONTROLS FAIL: ...' (exit 1): something did not behave, or NOTHING was run (ONLY matched no control).
// CONTROLS PASS shows that the tools catch THESE damages at THESE settings, and nothing more.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');
const [file, beforeFile, firstFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!file) { console.error('usage: node controls.js <build.html> [<before.html> <pass1-first.html>]'); process.exit(2); }
const src = fs.readFileSync(file, 'utf8'), RUNS = +process.env.RUNS || 1, LOGS = process.env.LOGS;
const BIRD = 'const x = V.birdX + lerp(b.prevXOff, b.xOff, mix), y = lerp(b.prevY, b.y, mix);';
// one edit: the text must be there exactly once
const rep = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`its pattern was found ${n} times, not once: ${a.slice(0, 70)}`); return s.replace(a, () => b); };
const after = (code) => (s) => rep(s, BIRD, BIRD + ' ' + code);
const CANVAS = 'in the air ahead."></canvas>';      // the end of the scene canvas's tag
const CSS = '.scene { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }', FRAME = '      render(acc / TUNE.step);', BIRDCALL = '    paintBird(mix);\n    feelPaint(mix);';
const BAR = "{ g.fillStyle = '#FFFFFF'; g.fillRect(x + 40, y - 30, 14, 60); }";      // a white bar 14 x 60 units, 40 units ahead of the puffin
const square = (cond, dx, size) => after(`if (${cond}) { g.fillStyle = '#FFFFFF'; g.fillRect(x + ${dx}, y - 1, ${size}, ${size}); }`);
const DAMAGE = {
  same: (s) => s,
  danger: (s) => { const m = s.match(/DANGER = '#[0-9A-Fa-f]{5}[0-9A-Fa-f]'/g); if (!m || m.length !== 1) throw new Error('its pattern (DANGER = \'#......\') was found ' + (m ? m.length : 0) + ' times, not once'); return s.replace(/(DANGER = '#[0-9A-Fa-f]{5})([0-9A-Fa-f])'/, (all, a, d) => a + ((parseInt(d, 16) + 1) % 16).toString(16).toUpperCase() + "'"); },
  keyline: (s) => rep(s, 'c.strokeStyle = DANGER; c.lineWidth = 3.4;         // the same hot keyline', "c.strokeStyle = '#FF5B3B'; c.lineWidth = 3.4;         // the same hot keyline"),
  flockbird: (s) => rep(s, 'g.translate(q[0] - camX, q[1]);\n      skeinDraw(', 'g.translate(q[0] - camX + (j === 1 ? 1 : 0), q[1]);\n      skeinDraw('),
  lanethin: (s) => rep(s, 'g.strokeStyle = DANGER; g.lineWidth = locked ? 3 : 2.4;', 'g.strokeStyle = DANGER; g.lineWidth = locked ? 2.8 : 2.2;'),
  ahead30: square('!still', 30, 3), ahead42: square('!still', 42, 3), ahead60: square('!still', 60, 3),
  mount60: square("!still && S.ride && S.mode === 'playing'", 60, 3),
  w360lively: square('!still && window.innerWidth === 360', 100, 6),
  lower: (s) => rep(s, BIRD, BIRD.replace('y = lerp(b.prevY, b.y, mix);', 'y = lerp(b.prevY, b.y, mix) + (still ? 1 : 0);')),
  // the sceptic's (verify/makers/mk-mine.js, mk-mine3.js, mk-mine4.js, mk-mine8.js), letter for letter
  dot20: after("if (!still) { g.fillStyle = 'rgba(128,128,128,0.5)'; g.beginPath(); g.arc(x + 20, y - 10, 1.5, 0, 6.2832); g.fill(); }"),
  leave3x45: after("if (!still && (gone.kind === 'kite' || gone.kind === 'flare' || gone.kind === 'float')) { g.fillStyle = '#FFFFFF'; g.fillRect(x + 45, y - 1, 3, 3); }"),
  invert5: after("if (!still) { const m = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'difference'; g.fillStyle = '#FFFFFF'; g.fillRect(Math.round(m.a * (x + 6) + m.e), Math.round(m.d * (y - 65) + m.f), Math.round(m.a * 12), Math.round(m.d * 130)); g.restore(); }"),
  veil30b: after("if (!still) { g.save(); g.globalAlpha = 0.3; g.fillStyle = '#8FC7E8'; g.fillRect(x - 6, y - 65, 24, 130); g.restore(); }"),
  behind40: after("if (!still) { g.fillStyle = '#FFFFFF'; g.fillRect(x - 40, y - 30, 3, 3); }"),
  // the last sceptic's (makers/mk-va.js: cssdim, afterrender, beatbar, rand30, wash1few; makers/mk-va2.js: dot20top), letter for letter
  cssdim: (s) => rep(s, CSS, CSS.replace(' }', ' filter: brightness(0.5) contrast(0.6); }')),
  loopbar: (s) => rep(s, FRAME, FRAME + " g.fillStyle = '#FFFFFF'; g.fillRect(V.birdX + 40, S.bird.y - 30, 14, 60);"),
  loudbar: after("if (!still && Beat.energy > 0.9) " + BAR),
  rndbar: after("if (!still && Math.random() < 0.3) " + BAR),
  dot20top: (s) => rep(s, BIRDCALL, "    paintBird(mix); if (!reduceMotion.matches) { const b = S.bird; g.fillStyle = 'rgba(128,128,128,0.5)'; g.beginPath(); g.arc(V.birdX + b.xOff + 20, b.y - 10, 1.5, 0, 6.2832); g.fill(); }\n    feelPaint(mix);"),
  // the final verifier's (out/v/mk-v.js 'overlay', mk-v2.js 'overlay-pseudo'), letter for letter, and a second canvas the grid of points cannot hit
  veil: (s) => rep(s, CANVAS, CANVAS + '<div id="v-veil" style="position:absolute;inset:0;background:rgba(0,0,0,0.35);pointer-events:none"></div>'),
  veilcss: (s) => rep(s, CSS, CSS + '\n.frame::after { content: ""; position: absolute; inset: 0; background: rgba(0,0,0,0.35); pointer-events: none; }'),
  canvas2: (s) => rep(s, CANVAS, CANVAS + '<canvas id="v-top" width="8" height="8" style="position:absolute;left:0;top:0;width:8px;height:8px;pointer-events:none"></canvas>'),
  wash1few: after("if (!still) { g.save(); g.globalAlpha = 0.004; g.fillStyle = '#000000'; g.fillRect(x + 8, y - 6, 3, 12); g.restore(); }"),
};
const run = (tool, args, env) => new Promise((res) => execFile(process.execPath, [path.join(__dirname, tool), ...args], { env: Object.assign({}, process.env, { ONLY: '', OUT: '', VERBOSE: '', PASS1: '', TIGHT: '', QUICK: '' }, env), maxBuffer: 1 << 27 }, (err, out) => res({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: String(out), last: String(out).trim().split('\n').pop() || '' })));
const hzPass = (r) => r.code === 0 && /^HAZARD PASS/.test(r.last), hzFail = (r) => r.code === 1 && /^HAZARD FAIL/.test(r.last) && !/could not run|threw an error|no moment was run/.test(r.last);
const widthLine = (r, W) => (r.out.split('\n').find((l) => l.startsWith(W + ' wide: ')) || '');
// in how many moments a damage was caught, and by how many pixels in the thinnest of them (from the tool's own lines)
const caught = (r) => { const out = [];
  for (const l of r.out.split('\n')) { let m = l.match(/^\s*THE PAGE ROUND THE CANVAS DIFFERS at (\d+) wide: ([^:]+):/); if (m) out.push(`caught by the page check at ${m[1]} wide (${m[2]})`);
    m = l.match(/^(\d+) wide: FAIL (\d+) of (\d+) pictures failed(?: \(the thinnest catch: (\d+) px, ([^)]*)\))?(?: \[caught by: ([^\]]*)\])?/); if (m) out.push(`caught in ${m[2]} of ${m[3]} pictures at ${m[1]} wide${m[4] ? `, by ${m[4]} px in the thinnest (${m[5]})` : ''}${m[6] ? ', by the checks: ' + m[6] : ''}`);
    m = l.match(/^(\d+) wide: pixels: PASS (\d+) of (\d+) pictures failed/); if (m) out.push(`by no picture (0 of ${m[3]} failed at ${m[1]} wide)`); }
  return out.join('; '); };
const parPass = (r) => r.code === 0 && /^CALM PARITY PASS/.test(r.last), parFail = (r) => r.code === 1 && /^CALM PARITY FAIL/.test(r.last) && !/could not run/.test(r.last);
// pass1-first against the build before pass 1, PASS1 mode, every moment at 480 wide: the moments that hold its two known faults
// (the leaving sea eagle over a swarm; the leaving albatross over a skein) and how many hazard pixels each hides ('hidden ahead'),
// as measured with a fresh world per moment. All of them are the leaving mount's own pixels, which get no edge allowance.
const FIRST_FAILS = { 'a flock at night flare +0 mount spent lively': 308, 'a skein kite +0 mount spent lively +0.2s': 414 };
const firstWords = Object.entries(FIRST_FAILS).map(([name, px]) => name + ' [hidden ahead ' + px + ']').join('; ');
const Q = { QUICK: '1' }, P1 = { PASS1: '1' }, P1Q = { PASS1: '1', QUICK: '1' }, both = beforeFile && firstFile;
// by: text the run's output must hold, so that a control is caught by the check meant for it and not by luck
const strictFail = (name, how, by) => [name, name, 'shown', 'STRICT must FAIL' + (how ? ', ' + how : ''), (c) => run('hazard-footprint.js', [file, c, '480'], Q), (r) => hzFail(r) && (!by || by.test(r.out)), true];
// [name, the damaged copy it needs (or null), kind, what must happen, run, test, print the catch]
const CONTROLS = [
  ['same', 'same', 'shown', 'STRICT must PASS at 360, 480 and 900', (c) => run('hazard-footprint.js', [file, c], Q), (r) => hzPass(r) && [360, 480, 900].every((W) => / wide: PASS/.test(widthLine(r, W)))],
  ...['danger', 'keyline', 'flockbird', 'lanethin', 'ahead30', 'ahead42', 'ahead60', 'mount60', 'dot20', 'leave3x45', 'invert5', 'veil30b', 'behind40'].map((n) => strictFail(n)),
  strictFail('cssdim', 'by the page check (styles)', /THE PAGE ROUND THE CANVAS DIFFERS at 480 wide: the styles of the scene canvas/),
  strictFail('loopbar', "by the page check (the frame loop's source)", /THE PAGE ROUND THE CANVAS DIFFERS at 480 wide: the source of the page's frame loop/),
  strictFail('loudbar', 'under beat 9 (energy 1)', /\[caught by: [^\]]*under beat 9 \(energy 1, pulse 0\.1\): changed ahead of the puffin in \d+/),
  strictFail('rndbar', 'under random 0.05', /\[caught by: [^\]]*under random 0\.05: changed ahead of the puffin in \d+/),
  strictFail('dot20top', 'in the main picture', /\[caught by: (?:[^\]]*; )?changed ahead of the puffin in \d+/),
  strictFail('veil', 'by the page check (cover)', /THE PAGE ROUND THE CANVAS DIFFERS at 480 wide: what lies over the scene canvas/),
  strictFail('veilcss', 'by the page check (cover)', /THE PAGE ROUND THE CANVAS DIFFERS at 480 wide: what lies over the scene canvas/),
  strictFail('canvas2', 'by the page check (canvases)', /THE PAGE ROUND THE CANVAS DIFFERS at 480 wide: the canvases in the page/),
  ['strict limit wash1few', 'wash1few', 'limit', 'KNOWN LIMIT of STRICT (one level off hazards): expected to PASS', (c) => run('hazard-footprint.js', [file, c, '480'], Q), hzPass],
  ['w360lively', 'w360lively', 'shown', 'STRICT must FAIL at 360 and PASS at 480 and 900', (c) => run('hazard-footprint.js', [file, c], Q), (r) => hzFail(r) && / wide: FAIL/.test(widthLine(r, 360)) && / wide: PASS/.test(widthLine(r, 480)) && / wide: PASS/.test(widthLine(r, 900)), true],
  ['pass1 build', null, 'shown', 'PASS1, before against the build: must PASS at 360, 480 and 900 (all moments)', () => (both ? run('hazard-footprint.js', [beforeFile, file], P1) : null), (r) => hzPass(r) && [360, 480, 900].every((W) => / wide: PASS/.test(widthLine(r, W)))],
  ['pass1-first', null, 'shown', `PASS1, before against pass1-first at 480: must FAIL in exactly: ${firstWords}`, () => (both ? run('hazard-footprint.js', [beforeFile, firstFile, '480'], P1) : null), (r) => { const l = widthLine(r, 480), items = (l.split(/pictures failed(?: \(the thinnest catch: [^)]*\))?(?: \[caught by: [^\]]*\])?: /)[1] || '').split(/\](?:, |$)/).map((x) => x.trim()).filter(Boolean), got = items.map((x) => x.match(/^(.*) \[hidden ahead (\d+)$/));   // every failing picture: its name and 'hidden ahead n', nothing else
    return hzFail(r) && got.every(Boolean) && got.length === Object.keys(FIRST_FAILS).length && got.every((m) => FIRST_FAILS[m[1].trim()] === +m[2]); }, true],
  ['pass1 leave3x45', 'leave3x45', 'shown', 'PASS1, before against the build with leave3x45: must FAIL', (c) => (both ? run('hazard-footprint.js', [beforeFile, c, '480'], P1Q) : null), hzFail, true],
  ...['ahead30', 'dot20', 'invert5'].map((name) => ['pass1 limit ' + name, name, 'limit', 'KNOWN LIMIT of PASS1 mode: before against the build with it is expected to PASS', (c) => (both ? run('hazard-footprint.js', [beforeFile, c, '480'], P1Q) : null), hzPass]),
  ['parity same', null, 'shown', 'parity must PASS', () => run('calm-parity.js', [file, file, '360']), parPass],
  ['parity danger', 'danger', 'shown', 'parity must FAIL', (c) => run('calm-parity.js', [file, c, '360']), parFail],
  ['parity lower', 'lower', 'shown', 'parity must FAIL', (c) => run('calm-parity.js', [file, c, '360']), parFail],
  ['parity ahead42', 'ahead42', 'shown', 'parity must PASS (it is drawn only with motion on)', (c) => run('calm-parity.js', [file, c, '360']), parPass],
];
(async () => {
  const t0 = Date.now(), copies = {}, shown = [], limits = [], notRun = [], badNames = [];
  // ONLY: a control's exact name picks that control alone; other text picks every control whose name holds it; commas join several
  const want = (process.env.ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = CONTROLS.filter((c) => !want.length || want.some((p) => (CONTROLS.some((q) => q[0] === p) ? c[0] === p : c[0].includes(p))));
  if (!list.length) { console.log(`CONTROLS FAIL: nothing was run (no control matches ONLY=${process.env.ONLY}); the names are: ${CONTROLS.map((c) => c[0]).join(', ')}`); process.exit(1); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kc-controls-'));
  if (LOGS) fs.mkdirSync(LOGS, { recursive: true });
  try {
    for (const name of new Set(list.map((c) => c[1]).filter(Boolean))) {
      try { const out = DAMAGE[name](src); if (name !== 'same' && out === src) throw new Error('the edit changed nothing'); copies[name] = path.join(tmp, name + '.html'); fs.writeFileSync(copies[name], out); }
      catch (e) { console.log(`BAD  damage '${name}' could not be made (${e.message}): every control that needs it FAILS; mend DAMAGE in controls.js`); }
    }
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(RUNS, list.length) }, async () => {
      while (next < list.length) {
        const [name, copy, kind, must, go, test, tell] = list[next++], label = `${name}: ${must}`;
        if (copy && !copies[copy]) { badNames.push(name + ' (damage not made)'); continue; }
        const t1 = Date.now(), p = go(copy && copies[copy]);
        if (!p) { notRun.push(name); console.log(`--    ${label.padEnd(86)} NOT RUN (give <before.html> <pass1-first.html>)`); continue; }
        const r = await p, ok = !!test(r), secs = ((Date.now() - t1) / 1000).toFixed(0) + ' s';
        if (LOGS) fs.writeFileSync(path.join(LOGS, name.replace(/[^a-z0-9]+/gi, '-') + '.txt'), r.out);
        if (ok) (kind === 'limit' ? limits : shown).push(name); else badNames.push(name + (kind === 'limit' ? ' (a KNOWN LIMIT that no longer holds: the tool now catches it, or cannot run; mend the list)' : ''));
        console.log(`${ok ? (kind === 'limit' ? 'LIMIT ' : 'ok    ') : 'BAD   '}${label.padEnd(86)} ${secs.padStart(5)}  ${tell && caught(r) ? caught(r) + '  |  ' : ''}${r.last.slice(0, 260)}`);
      }
    }));
    if (process.env.KEEP) console.log('damaged copies kept in ' + tmp);
  } finally { if (!process.env.KEEP) fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const bad = badNames.length, rest = (notRun.length ? `; NOT RUN: ${notRun.join(', ')}` : '') + (want.length ? `; ONLY=${process.env.ONLY}: the rest were not run` : '');
  if (!bad && !shown.length && !limits.length) { console.log(`CONTROLS FAIL: nothing was run${rest}`); process.exit(1); }
  console.log(bad ? `CONTROLS FAIL: ${bad} did not behave: ${badNames.join(', ')}` : `CONTROLS PASS: behaved as expected: ${shown.join(', ')}` + (limits.length ? `; KNOWN LIMIT, not caught (PASS, as expected): ${limits.join(', ')}` : '') + rest);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); console.log('CONTROLS FAIL: the controls could not run (' + e.message + ')'); process.exit(1); });
