// node hazard-footprint.js <old.html> <new.html> [width ...] [--scene]                STRICT, the default
// PASS1=1 node hazard-footprint.js <before-pass-1.html> <pass-1.html> [width ...]      PASS1
// Does anything a pass draws hide, cover or recolour a hazard (a flock, a skua, a band of sleet)? Two modes:
//   STRICT  for a build against the build one step before it, when the puffin and its mounts are NOT being redrawn on purpose:
//           every pass from now on. The only changes that pass are on pixels the old puffin or mount already drew on, at or
//           behind the puffin's centre, on no hazard. (TIGHT=1 is accepted and means the same.)
//   PASS1   for ONE pair of builds: the build before pass 1 against pass 1, the pass that redrew the puffin and its mounts (and
//           for re-checking pass 1 if the puffin is ever touched again). It carries the allowances that redraw needed, as
//           measured, so it sees much less: above all it does NOT look for a wash, tint or blend over a hazard.
// One run covers 360, 480 and 900 wide (height 640, device scale 2) unless widths are given (or W=<one width>). Every moment is
// flown in a FRESH pair of headless pages (old, new), opened for it and closed after it, so a moment's numbers depend only on the
// two builds, the moment, the width and the settings: never on JOBS, QUICK, ONLY or the order of the run. Shown this round, the
// extra pictures included: a leaving moment's two lines are the same to the last digit taken alone with JOBS=1, alone with JOBS=3
// and inside a QUICK run with JOBS=3, both for the shipped build against the one before it (where every count of a difference
// is 0) and for a damaged copy whose extra pictures fail. (Earlier rounds, before the extra pictures: five moments, and the full run.)
// Time, with JOBS=3 (2 browsers a job: 6 alive at most) on an 18-core machine under a load of 11 to 14: one moment alone 3 s;
// QUICK at three widths (276 pictures, each with its four extra pictures) 121 to 124 s; QUICK at 480 wide 37 to 49 s; every
// moment at three widths (828 pictures, each with its four) 367 s. PASS1 (no extra pictures): every moment at three widths 390 s. The four extra
// pictures cost about 4 percent (QUICK at 480 wide with JOBS=1: 109.9 s with EXTRA=0, 113.9 s with them); the page check opens
// one more pair of pages a width, about 2 s a run.
// env: OUT=<dir> a marked picture of each failing moment (magenta: changed where it may not; yellow: on a hazard; cyan: lost) and
//      of each failing extra picture ('...-under-random-0.05.png');
//      JOBS=3 moments at once;  QUICK=1 a third of the moments;  ONLY=<text in a moment's name>[|<another>...];  W=<width>;  H=640;
//      VERBOSE=1 every moment's line;  FAINT=1 level;  FAINTCAP=2 percent;  WAIT=14 steps flown after a mount is let go;
//      LATER=24 steps on, each lively leaving moment is taken again (0 = not);
//      PAGE=0 the page round the canvas is not compared (only for a pass that changes the page on purpose; the run says so);
//      PROBE=x,y with VERBOSE=1: one canvas pixel's colour in each of a moment's pictures, both builds (to see what covers what);
//      STRICT only: EXTRA=0 the four extra pictures (other randoms, other beats) are not taken (the run says so);
//      STRICT only: BODY=0 units ahead of the puffin's centre within which its own old pixels may still change;
//      PASS1 only:  NEAR=<units> (REACH= is read as NEAR=)  ROUND=<units>  LEAD=<units>  LEAVE=0  WIDE=2 percent
// THE MOMENTS. A dozen kinds (a skein, a gate, a wheel, a swarm; a skua's warning, lock and streak; sleet warned and sweeping; a
// flock in fog, in a squall, at night), each 'as flown' (twice), on each of the six mounts and while each mount is leaving, lively
// and calm: 204 moments (QUICK: 68). Each lively leaving moment is taken once more, LATER steps on (72; QUICK: 24). That makes
// 276 pictures a width (QUICK: 92), 828 at the three widths (QUICK: 276). Both builds are flown
// to the same state in a pinned world (the last 120 steps and everything after with a render every other step, each from its own
// seed, so every spring is alive) and each paints the moment nine or ten ways in one eval, with Math.random held flat (so taking a
// thing away cannot shuffle another painter's sparkle):
//   F  the frame;   F0 the frame with no hazards;   F2, F3 the frame again, twice;   FG the frame with only the leaving mount's
//   record cleared;   NG (only while an albatross, sea eagle or puffer leaves) the puffin taken away, the leaving mount kept;
//   N  the frame with the puffin, its mount and any leaving mount taken away;   NX = N without skuas and
//   sleet;   NL = NX without the flocks that can still hurt (legs not yet threaded);   N0 = N with no hazard at all.
// 'as flown' is NOT a bare puffin: these flights have every upgrade, so a stowaway ride boards by itself a second after take-off
// (each line says which ride is 'aboard'; the summary counts them). The bare puffin is seen only while a mount is leaving.
// A leaving moment: nothing may board while the mount leaves (S.aboard is emptied and S.pickup cleared before the ride ends and at
// every step after: the game mounts the next ride at once, and mount() wipes the leaving mount's record). It is taken WAIT steps
// (0.117 s) after the ride ends and, when lively, LATER steps on (0.317 s) in the same two pages (the same flight flown on): two
// instants of an exit that lasts 0.85 s. Its line says what was leaving, whether a leaving mount was on record in each build's
// picture ('on show before/after'; the build before pass 1 never drew the albatross, the sea eagle or the puffer leaving: '-')
// and how many pixels are the leaving mount's own; another ride aboard in a leaving moment's picture is a FAIL.
// THE WORDS, pixel by pixel. 'Differs' = by more than FAINT levels of 255 in some channel. A 'hazard pixel' = one that taking
// every hazard away changes in either build's puffin-less scene (N != N0). 'The old drawing' = the pixels the old build's puffin,
// mount or leaving mount changes (F != N there).
//   nobird         the scene without the puffin (N) differs between the builds.   must be 0; with --scene only reported
//   outside        the frames differ at a pixel that neither build's puffin or mount touches.   must be 0 (not counted with --scene)
//   faint          a pixel at most FAINT (1) level out in every channel. Off hazards: reported, allowed. ON HAZARDS: reported per
//                  moment and per width, allowed on up to FAINTCAP (2) percent of the moment's hazard pixels, a FAIL above it.
//                  Why: pass 1 as first built painted the sky from a cached strip that, under a moving camera, could be one level
//                  off the direct gradient along a whole row, across sleet marks and all (proved then: with the cache off the
//                  differences vanished). The shipped build's strip no longer is (the build before pass 1 against it: 0 faint
//                  pixels at three widths), but the build one step before it differs from it by such rows (QUICK, 360 wide:
//                  246 on hazards in 3 pictures, 0.019 percent at worst).
//                  So a wash of ONE level over a hazard is NOT caught below the cap. FAINT=0 makes every level count.
//   lost           hazard pixels of the old scene that are no hazard pixel now.   must be 0; with --scene at most 2 percent
//   under calm     the two frames must be identical: 'calm frames differ' must be 0.
// STRICT adds three, each must be 0, in every direction, on every kind of hazard, ride or no ride:
//   off its own pixels            a pixel that differs, that the new puffin or mount draws on and the old one did not draw on
//   hazard drawn differently      a hazard pixel whose colour in the finished frame differs between the builds. The line says how
//                                 many are 'recoloured' (the hazard still shows through there: taking the hazards away changes
//                                 that pixel of the new frame and the painters held still, F != F0 and F == F2 == F3, or nearly still: see UNSTEADY PIXELS) and how
//                                 many 'hidden' (the rest)
//   changed ahead of the puffin   a pixel that differs and lies more than BODY (0) units ahead of the puffin's centre, in any row
//   (with --scene the last two are counted only where the two puffin-less scenes agree at that pixel)
// PASS1 has instead:
//   outside (beyond reach)   also counts a pixel the new puffin or mount draws where the old one drew nothing AND that is out of
//      reach of the old drawing's own pixels. Behind, above or below it is allowed at any distance (at or behind its foremost
//      pixel in the rows within ROUND (72) units: mounts arrive and leave that way). AHEAD of that front a pixel must lie within
//      NEAR units of an old pixel (the larger of across and down): 14 on the albatross, 9 on the sea eagle, 3 otherwise (pass 1's
//      albatross is drawn up to 12.5 units ahead of the old one, its sea eagle 7.9, nothing else more than 1.9: measured). While
//      an albatross, a sea eagle or a puffer leaves, THE LEAVING MOUNT'S OWN pixels may be LEAD (20) units ahead of the front:
//      those that clearing its record changes in the frame (F != FG) AND that it paints by itself with the puffin taken away
//      (NG, the puffin-less scene with the record kept, != N). Whatever else the puffin's painter draws ahead gets NEAR alone,
//      a mark that follows the puffin and shows only while a mount leaves included.
//      LEAVE=0 takes LEAD away; NEAR=, ROUND= and LEAD= replace the figures for every moment.
//   drawn on anew   a hazard pixel the old puffin left alone and the new puffin, its mount or a leaving mount draws on. One of:
//      showing through      the hazard still shows there (F != F0, and F == F2 == F3 or nearly: see UNSTEADY PIXELS): it lies over the puffin or blends at its rim.  allowed
//      hidden at the puffin's own edge   not showing through, on a flock, within NEAR units of the old drawing's own pixels and
//                           never more than 3 units, whatever the ride (no LEAD here), and NEVER a pixel the leaving mount itself
//                           paints (the pixels the LEAD rule marks: F != FG and NG != N): such a pixel counts as hidden ahead,
//                           and its line says how many there are and on how many of them the puffin's painter draws too.
//                           The puffin has always been painted over whatever it overlaps, and pass 1 lets its tail
//                           swing on a spring, so its rim moves a pixel or two.   reported with the largest distance, allowed
//      hidden ahead         the same but farther from the old drawing, at or ahead of the puffin (from 40 units behind it
//                           forward) or anywhere on a flock that can still hurt.   must be 0
//      hidden behind        on flock birds already passed, more than 40 units behind the puffin.   reported, allowed
//      under the sea eagle  hidden-ahead pixels while the sea eagle (or the tailwind) is ridden: every flock scatters before it
//                           (the game's own rule), so nothing it covers can hurt.   reported, allowed
//      on skua or sleet marks   not showing through, on a skua's or the sleet's marks (N != NX), which are as wide as the screen.
//                           allowed up to WIDE (2) percent of the moment's skua and sleet pixels, a FAIL above that
//      UNSTEADY PIXELS (both modes). 'Hidden' means 'not shown to show through'. One thing in the picture moves when the same
//      state is painted again: the tail upgrade's fan, which eases 30 percent of the way on every paint (see kc-world.js), so
//      under it a pixel can be a few levels different in two paints of one state (F != F2 or F != F3). Such a pixel still
//      counts as showing through when taking the hazards away changes it MORE THAN FOUR TIMES as much as painting it again does
//      (the largest difference in any channel: F against F0, and the larger of F against F2 and F against F3); otherwise it is
//      hidden. Why four: F0 is painted straight after F, and F2 and F3 after that, so the fan has moved further by F2 and F3
//      than by F0, and what it does to a pixel between F and F0 is as a rule no more than what it does between F and F2 or
//      F3; four leaves the hazard's own share at about three times the unsteadiness or more. Ruled on 2026-12-01 over one pixel
//      of the shipped build (360 wide, 'a swarm float +0 mount spent lively'): a swarm bird's pixel that the leaving puffer's
//      rim and the puffin's tail streamers both draw over thinly. It is #a2acaf in the frame, #707f83 with the hazards taken
//      away (50 levels), #a6afb1 painted again (4 levels); enlarged, the bird shows. Without this rule that pixel FAILED the
//      shipped build as 'hidden ahead 1'; with test copies of both builds whose fan does not ease it passed without the rule.
//      NOT SEEN because of it: a pixel that the moving fan covers in the F0 paint alone (a thin stroke that is on the pixel in
//      that one paint) counts as showing through, as it already did when F == F2 == F3. PROBE=x,y prints a pixel in every picture.
// THE PAGE ROUND THE CANVAS (both modes; PAGE=0 switches it off). A picture is the scene canvas's own pixels, read back in the
// same script that called render(): it cannot see CSS on the canvas, an element laid over it, or what the page's own frame loop
// does (that loop never runs in the pinned world). So once for each pair of builds and width, before any moment, each build
// starts a flight (the tool's begin() and six steps) and the tool compares between the builds:
//   styles     of the scene canvas and every element it sits in, up to the root: tag, id and the computed filter, backdrop-filter,
//              opacity, mix-blend-mode, transform, clip-path, mask-image, visibility and display
//   canvases   every canvas in the document: id, width, height, computed display
//   cover      what document.elementsFromPoint answers (tag, id and class of each element, top to bottom) at a 6 by 6 grid of
//              points over the scene canvas's box. Every element and every ::before and ::after is made to take pointer events
//              while it is asked, because hit-testing skips pointer-events: none, which is how a veil is laid over a game (and
//              how the game's own HUD lies over the canvas: the HUD is in these lists, so a pass that moves the HUD on purpose
//              needs PAGE=0). Before this (2026-12-01) a 35 percent black veil over the whole canvas PASSED.
//   loop       the source of the page's frame loop, String(window.__kc.frame)
// Any difference FAILS the run whatever the pixels say; the last line says which of the four differs, quotes the first difference
// and says 'the pictures cannot see this'. This check COMPARES, it does not judge what a style does to a hazard.
// OTHER RANDOMS AND OTHER BEATS (STRICT without --scene; EXTRA=0 switches them off). In every main picture Math.random() answers
// 0.5 and the beat is the fixed one of kc-world.js (beat 8, phase 0.05, pulse 0.85, energy 0.8), so a mark painted only on
// another answer or a louder beat is never in them. After a moment's main pictures each build paints the frame four more times:
// with Math.random() answering 0.05 throughout, answering 0.95, and (answering 0.5) under two other beats set through
// k.hooks.beat for that paint only: beat 9 (phase 0.55, pulse 0.1, energy 1) and beat 12 (phase 0, pulse 1, energy 0.2). Each
// page hashes two sets of that picture's pixels: the hazard pixels of its main picture, and every pixel ahead of the puffin's
// centre (a calm moment: the whole frame). Where a hash differs between the builds that picture is fetched from both in full and
// counted as STRICT counts the main one: hazard pixels drawn differently and pixels changed ahead of the puffin, by more than
// FAINT (calm: every pixel that differs). More than none FAILS the moment, named with its condition ('under random 0.05:
// changed ahead of the puffin 840'). One level out there is tallied ('EXTRA PICTURES ... faint') and each extra picture has the
// main picture's FAINTCAP on hazard pixels. The later instant of a leaving moment gets its four too. (These paints are part of
// the flight in both builds: the later instant is flown on from them.)
// ALSO A FAIL, in both modes: a moment that cannot be reached; a state that differs between the builds (then the GAME changed);
// taking the puffin away moving the camera; and any uncaught error thrown by either page (a page log line starting 'EXCEPTION'):
// the run then FAILS whatever the pixels say, and the last line quotes the first such line.
// THE VERDICT. A line for the page round the canvas ('the same in both builds' or 'THE PAGE ROUND THE CANVAS DIFFERS ...'), each
// width's line ('480 wide: PASS 0 of 92 pictures failed' or '480 wide: FAIL n of m pictures failed (the thinnest catch: k px,
// <moment>) [caught by: <each check that failed, in how many pictures, its fewest pixels>]: ...'), the time, then the last
// line: 'HAZARD PASS (STRICT): ...' or 'HAZARD PASS (PASS1): ...' (exit 0), or 'HAZARD FAIL (...): ...' naming the cause and the
// moments (exit 1). When the run fails for a page's error or for the page round the canvas, a width whose pictures all passed
// reads '480 wide: pixels: PASS ...', never a bare PASS.
// WHAT A STRICT PASS DOES NOT SHOW:
//   - changes on pixels the old puffin or mount already drew on, at or behind the puffin's centre and on no hazard: there the
//     puffin may be repainted in any colour. (BODY=<units> widens that ahead of the centre: never use it to make a run pass.)
//   - one-level changes: anywhere off hazards (no cap), and on up to FAINTCAP percent of a moment's hazard pixels.
//   - anything between the pictures: 276 pictures a width (QUICK: 92), 204 moments and 72 later instants, one seed per kind,
//     three widths, one height, device scale 2, one wardrobe; a leaving mount at two instants of its 0.85 s (not its first 0.1 s, nor its last
//     half second, when it fades); the bare puffin only while a mount is leaving. A change that shows only at another instant,
//     width or wardrobe is not seen.
//   - a pass that only changes HOW MANY random numbers a painter draws. Measured (a flock painter drawing one more number): it
//     fails, but only in the few pictures where a painter keeps state made from those numbers (7 of 92 at 480 wide in QUICK), as
//     'nobird' and 'outside', which names the wrong cause; the other pictures pass, because every step and every render on the
//     way starts from its own seed and the pictures themselves are painted with one flat answer.
//   - the clocks: performance.now and Date.now stand still in every picture and no timer or frame loop of the page runs, so
//     drawing that depends on the real clock is not seen.
//   - other randoms and beats than those tried: Math.random() answers 0.5, 0.05 or 0.95 to EVERY call of a paint (never a mixed
//     run of numbers) and there are three beats in all. A mark painted only when Math.random() < 0.04, only when two numbers
//     differ, or only on another beat, phase or energy, is not seen.
//   - in the four extra pictures: anything but hazard pixels and the pixels ahead of the puffin's centre. 'nobird', 'outside',
//     'off its own pixels' and 'lost' are judged in the main picture alone.
//   - anything the page's frame loop paints after render(), or a timer paints: caught only as a change of the frame loop's
//     source (or of the styles, canvases and cover compared round the canvas), never by what it does to the picture. A build
//     whose frame loop calls a changed helper, or that paints from a timer or an event, passes.
//   - round the canvas: an element or veil that lies between the 36 points; a style other than the nine compared; what an
//     element laid over the canvas LOOKS like (only that it is there at a point is seen: a HUD element that turns from clear
//     to dark passes); and anything the page changes later than a flight's first six steps.
//   - with --scene: whatever the scene's own painters do to a hazard (a recolour, a dimmer or thinner hazard) is NOT looked at,
//     only hazard pixels lost above 2 percent are, and the four extra pictures are not taken; a --scene PASS speaks for the
//     puffin's painter alone.
//   - mechanics beyond 'the state differs' at these moments (pair it with gate.js), frame time (frame-profile.js), the reduced-
//     motion picture beyond these moments (calm-parity.js), sound, the HUD outside the scene canvas, or how it looks.
// WHAT A PASS1 PASS DOES NOT SHOW (all of the above, and):
//   - a wash, tint, blend or recolour over a hazard: a pixel where the hazard still 'shows through' is allowed whatever its
//     colour (a column that inverts the colours of the flocks beside the puffin passes: controls.js, 'pass1 limit invert5').
//   - a new mark close ahead: anything within NEAR units of the old drawing's pixels, or on pixels the old puffin or mount (its
//     glow and swirl included) already paints, cannot be told from the puffin's own new drawing (a square 30 units ahead and a
//     grey dot 20 units ahead pass: 'pass1 limit ahead30', 'pass1 limit dot20').
//   - new drawing BEHIND, ABOVE or BELOW the puffin: allowed at any distance unless it wholly hides a flock that can still hurt.
//   - what a ridden sea eagle covers of a flock, and what is hidden within NEAR units of the old drawing: reported, never failed.
//   - other randoms and beats: the four extra pictures are STRICT's alone.
// To add a kind of moment: add a row to KINDS (find: a key of FIND in kc-world.js; set: a line of page code for the weather).
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { world, pool } = require(__dirname + '/kc-world.js');
const args = process.argv.slice(2), SCENE = args.includes('--scene'), pos = args.filter((a) => !a.startsWith('--')), [before, after] = pos;
if (!after) { console.error('usage: [PASS1=1] node hazard-footprint.js <old.html> <new.html> [width ...] [--scene]'); process.exit(2); }
const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
const WIDTHS = pos.slice(2).map(Number).filter(Boolean); if (!WIDTHS.length) WIDTHS.push(...(process.env.W ? [+process.env.W] : [360, 480, 900]));
const PASS1 = !!process.env.PASS1 && process.env.PASS1 !== '0', STRICT = !PASS1, MODE = STRICT ? 'STRICT' : 'PASS1';
const PAGE = process.env.PAGE !== '0', EXTRA = STRICT && !SCENE && process.env.EXTRA !== '0';
// STRICT's four extra pictures of every moment: what Math.random() answers throughout, and the beat (null: the fixed one of kc-world.js)
const CONDS = [{ name: 'random 0.05', flat: 0.05, beat: null }, { name: 'random 0.95', flat: 0.95, beat: null },
  { name: 'beat 9 (energy 1, pulse 0.1)', flat: 0.5, beat: { on: true, bpm: 150, beat: 9, bar: 2, phase: 0.55, pulse: 0.1, energy: 1 } },
  { name: 'beat 12 (energy 0.2, pulse 1)', flat: 0.5, beat: { on: true, bpm: 150, beat: 12, bar: 3, phase: 0, pulse: 1, energy: 0.2 } }];
const H = +process.env.H || 640, JOBS = +process.env.JOBS || 3, NEAR = num(process.env.NEAR, num(process.env.REACH, -1)), ROUND = num(process.env.ROUND, -1), LEAVE = process.env.LEAVE !== '0', FAINT = process.env.FAINT === undefined ? 1 : +process.env.FAINT, FAINTCAP = num(process.env.FAINTCAP, 2), BODY = num(process.env.BODY, 0), WIDE = +process.env.WIDE || 2, WAIT = +process.env.WAIT || 14, LATER = num(process.env.LATER, 24), OUT = process.env.OUT;
const RIDES = ['kite', 'float', 'flare', 'bubble', 'flock', 'cloud'];
// PASS1 only. How far new drawing may lie from the old puffin-and-mount's own pixels, in units, by the ride aboard: [NEAR in any direction,
// ROUND above, below or behind]. These are what pass 1 itself needs against the build before it (see the header); NEAR= and ROUND= replace them.
const REACHES = { kite: [14, 72], flare: [9, 72], other: [3, 72] }, NEWLEAVE = ['kite', 'flare', 'float'], LEAD = num(process.env.LEAD, 20), EDGE = 3;
const reachFor = (state, m) => { if (STRICT) return { near: 0, round: 0, lead: 0, pure: true, rocket: false }; const t = REACHES[state.ride] || REACHES.other; return { near: NEAR >= 0 ? NEAR : t[0], round: ROUND >= 0 ? ROUND : t[1], lead: LEAVE && !!m.leave && !m.calm && NEWLEAVE.includes(state.left) ? LEAD : 0, pure: false, rocket: state.ride === 'flare' || state.ride === 'launch' }; };
const KINDS = [['a skein', { find: 'skein' }], ['a gate', { find: 'gate' }], ['a wheel', { find: 'wheel' }], ['a swarm', { find: 'swarm' }],
  ["a skua's warning", { find: 'skua1', plain: 1 }], ["a skua's lock", { find: 'skua2', plain: 1 }], ["a skua's streak", { find: 'skua3', plain: 1 }],
  ['sleet warned', { find: 'sleetWarn', plain: 1 }], ['sleet sweeping', { find: 'sleetSweep', plain: 1 }],
  ['a flock in fog', { find: 'any', seed: 230, set: 'S.fog = 0.85;' }], ['a flock in a squall', { find: 'any', seed: 231, set: 'S.squall = 1; S.storm = 0.6;' }], ['a flock at night', { find: 'any', seed: 232, set: 'S.tod = 3.2;' }]];
const moments = [];
KINDS.forEach(([name, m], ki) => {
  const add = (o) => moments.push(Object.assign({ kind: name, ride: '', more: 0, leave: 0, calm: 0 }, m, o)), step = m.plain ? 20 : 0;
  add({ more: step }); add({ more: step + 16 });
  RIDES.forEach((ride, ri) => add({ ride, more: step + ((ri + ki) % 2 ? 16 : 0) }));
  RIDES.forEach((ride, ri) => add({ ride, more: step, leave: ride === 'flare' ? 1 : 1 + ((ri + ki) % 2) }));
  add({ more: step + 8, calm: 1 }); add({ ride: RIDES[ki % 6], more: step + 16, calm: 1 }); add({ ride: RIDES[(ki + 3) % 6], more: step, leave: 1, calm: 1 });
});
for (const m of moments) m.name = `${m.kind.padEnd(19)} ${(m.ride || 'as flown').padEnd(8)} +${String(m.more).padEnd(2)} ${m.leave ? (m.leave === 2 ? 'knocked off ' : 'mount spent ') : '            '} ${m.calm ? 'calm  ' : 'lively'}`;
let list = moments;
if (process.env.QUICK) list = list.filter((m, i) => i % 3 === 0);
if (process.env.ONLY) list = list.filter((m) => process.env.ONLY.split('|').some((t) => t && m.name.replace(/\s+/g, ' ').includes(t)));
const LIB = `(() => {
  const lead = () => { for (const st of S.stacks) if (!st.threaded) return st; return null; };
  window.moment = (m) => { k.hooks.calm = !!m.calm; if (k.ui4Sync) k.ui4Sync(true);   // (Pass 4's page-side switch follows the hook at once here: in the game it comes back on only with a change of screen, and the canvas's calls follow it)
    const at = arrive(m.find, m.seed || 222, 45, 120); if (!at.found) return JSON.stringify([{ found: false }, '-', 0]);
    const set = m.set ? new Function('S', m.set) : () => {}; set(S); let n = 0, left = '-';
    const one = () => { tick(true); set(S); n++; };
    const clear = () => { S.aboard.length = 0; S.pickup = null; };                     // nothing may board while a mount is leaving: mount() wipes the leaving mount's record
    const tell = () => { reseed(98); k.render();
      return JSON.stringify([{ found: true, seed: at.seed, steps: at.steps, n, mode: S.mode, t: +S.t.toFixed(4), camX: +S.camX.toFixed(2), y: +S.bird.y.toFixed(2), ang: +S.bird.angle.toFixed(3), ride: S.ride ? S.ride.kind : '-', left, ghost: +S.ghost.toFixed(2),
        legs: S.stacks.map((st) => st.form + (st.threaded ? '*' : '')).join(','), skuas: S.skuas.map((q) => q.state).join(''), sleet: S.sleet.filter((q) => !q.done).length, fog: +S.fog.toFixed(2), squall: +S.squall.toFixed(2), tod: +S.tod.toFixed(2) },
        k.gone ? k.gone.kind || '-' : '?', k.gone && k.gone.kind ? +(S.t - k.gone.at).toFixed(3) : 0]); };
    window.later = (steps) => { for (let i = 0; i < steps && S.mode === 'playing'; i++) { one(); clear(); } return tell(); };
    if (m.ride) k.ride(m.ride);
    if (!m.plain) while (S.mode === 'playing' && n < 2400) { const st = lead(); if (st && st.x - S.camX - V.birdX <= 16) break; if (m.ride && !S.ride) k.ride(m.ride); one(); }
    for (let i = 0; i < m.more && S.mode === 'playing'; i++) one();
    if (m.leave && S.ride) { clear(); left = S.ride.kind; k.rideOver(m.leave === 2); clear(); for (let i = 0; i < ${WAIT} && S.mode === 'playing'; i++) { one(); clear(); } }
    return tell(); };
  const pack = async (u8) => { const buf = new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32766) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32766)); return btoa(s); };
  window.grab = async () => { const b = S.bird, w = cv.width, h = cv.height;
    const shot = () => { reseed(99); __flat(0.5); k.render(); return new Uint32Array(cx.getImageData(0, 0, w, h).data.buffer); };   // flat: taking a hazard away must not shuffle the random numbers the painters after it draw
    const F = shot(), t1 = cx.getTransform(), all = S.stacks.slice(), sk = S.skuas.slice(), sl = S.sleet.slice();
    S.stacks.length = 0; S.skuas.length = 0; S.sleet.length = 0;
    const F0 = shot();                                                                 // the frame, puffin and all, with no hazards
    S.stacks.push(...all); S.skuas.push(...sk); S.sleet.push(...sl);
    const F2 = shot(), F3 = shot();                                                    // the frame again, twice: where these differ the painters will not hold still between renders
    const y = b.y, py = b.prevY, gk = k.gone ? k.gone.kind : undefined, rd = S.ride;
    let FG = F; if (k.gone && gk) { k.gone.kind = ''; FG = shot(); k.gone.kind = gk; }   // the frame with only the leaving mount's record cleared (drawn-only state): what it changes is the leaving mount's own drawing
    b.y = b.prevY = -4000; S.ride = null;                                              // the puffin and its mount: off the picture ...
    let NG = null; if (k.gone && ${JSON.stringify(NEWLEAVE)}.includes(gk)) NG = shot();   // ... with the leaving albatross, sea eagle or puffer still on record: it is drawn at its own place, whatever the puffin does
    if (k.gone) k.gone.kind = '';                                                      // ... and any leaving mount
    const N = shot(), t2 = cx.getTransform();
    S.skuas.length = 0; S.sleet.length = 0;
    const NX = shot();                                                                 // ... and no skuas or sleet
    S.stacks.length = 0; for (const st of all) if (st.threaded) S.stacks.push(st);
    const NL = shot();                                                                 // ... and no flock that can still hurt
    S.stacks.length = 0;
    const N0 = shot();                                                                 // ... and no hazard at all
    S.stacks.push(...all); S.skuas.push(...sk); S.sleet.push(...sl); b.y = y; b.prevY = py; if (k.gone) k.gone.kind = gk; S.ride = rd; reseed(97);
    const gap = (p, q) => Math.max(Math.abs((p & 255) - (q & 255)), Math.abs(((p >>> 8) & 255) - ((q >>> 8) & 255)), Math.abs(((p >>> 16) & 255) - ((q >>> 16) & 255)), Math.abs((p >>> 24) - (q >>> 24)));   // the largest difference in any channel, in levels
    const mask = new Uint8Array(w * h), X = new Uint32Array(w * h); let foot = 0, body = 0, shaky = 0, leaver = 0;
    for (let i = 0; i < mask.length; i++) { const n = N[i], f = F[i]; let v = 0; if (f !== n) { v |= 1; foot++; } if (n !== N0[i]) { v |= 2; body++; } if (f !== F0[i]) v |= 4; if (n !== NL[i]) v |= 8; if (f !== F2[i] || f !== F3[i]) { shaky++; if (!(gap(f, F0[i]) > 4 * Math.max(gap(f, F2[i]), gap(f, F3[i])))) v |= 16; } if (n !== NX[i]) v |= 32; if (f !== FG[i] && (!NG || NG[i] !== n)) { v |= 64; leaver++; } if (FG[i] !== n) v |= 128; mask[i] = v; X[i] = f ^ n; }
    window.__G = [await pack(new Uint8Array(F.buffer)), await pack(new Uint8Array(X.buffer)), await pack(mask)]; window.__M = mask;${process.env.PROBE ? ' window.__P = { F, F0, F2, FG, NG, N, NX, NL, N0 };' : ''}
    return JSON.stringify({ w, h, cam: [t1.a, t1.d, t1.e, t1.f], camSame: t1.a === t2.a && t1.d === t2.d && t1.e === t2.e && t1.f === t2.f, bx: V.birdX + b.xOff, by: y, foot, body, shaky, leaver }); };
  // STRICT's extra pictures: the frame of the moment just grabbed, painted again under each of CONDS (another answer from Math.random(),
  // another beat: set for that paint only, put back in the finally). Each is kept (window.__E) and answered as two hashes: of this
  // build's hazard pixels of the main picture (where, and what colour) and of every pixel from column x0 on (ahead of the puffin's
  // centre); for a calm moment one hash of the whole frame.
  const CONDS = ${JSON.stringify(CONDS.map((c) => [c.flat, c.beat]))};
  window.extra = (x0, calm) => { const w = cv.width, h = cv.height, M = window.__M, was = k.hooks.beat, out = []; window.__E = [];
    for (const [flat, beat] of CONDS) { let E;
      try { if (beat) k.hooks.beat = () => beat; reseed(99); __flat(flat); k.render(); E = new Uint32Array(cx.getImageData(0, 0, w, h).data.buffer); } finally { k.hooks.beat = was; }
      let a = 2166136261, b = 2166136261;
      if (calm) for (let i = 0; i < E.length; i++) { const v = E[i]; a = Math.imul(a ^ (v & 65535), 16777619); a = Math.imul(a ^ (v >>> 16), 16777619); }
      else for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = E[i];
        if (M[i] & 2) { a = Math.imul(a ^ i, 16777619); a = Math.imul(a ^ (v & 65535), 16777619); a = Math.imul(a ^ (v >>> 16), 16777619); }
        if (x >= x0) { b = Math.imul(b ^ (v & 65535), 16777619); b = Math.imul(b ^ (v >>> 16), 16777619); } }
      window.__E.push(E); out.push((a >>> 0).toString(16) + '/' + (b >>> 0).toString(16)); }
    reseed(97); return JSON.stringify(out); };
  window.extraPic = (i) => pack(new Uint8Array(window.__E[i].buffer));
  return 'lib';
})()`;
// THE PAGE ROUND THE CANVAS: what a picture (the scene canvas's own pixels) cannot see. Run in each build with a flight under way.
const PAGEJS = `(() => { begin(222, { levels: 'all', startAt: 45 }); for (let i = 0; i < 6; i++) tick(true);
  const props = ['filter', 'backdrop-filter', 'opacity', 'mix-blend-mode', 'transform', 'clip-path', 'mask-image', 'visibility', 'display'];
  const nm = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''), styles = [];
  for (let e = cv; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); styles.push(nm(e) + ' { ' + props.map((p) => p + ': ' + (s.getPropertyValue(p) || (p === 'mask-image' ? s.getPropertyValue('-webkit-mask-image') : '') || '-')).join('; ') + ' }'); }
  const canvases = Array.from(document.querySelectorAll('canvas'), (c) => 'canvas' + (c.id ? '#' + c.id : '') + ' ' + c.width + 'x' + c.height + ', display: ' + getComputedStyle(c).display);
  const hit = document.createElement('style'); hit.textContent = '*, *::before, *::after { pointer-events: auto !important; }'; document.head.appendChild(hit);   // hit-testing skips an element with pointer-events: none, which is how a veil is laid over a game
  const r = cv.getBoundingClientRect(), cover = [];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = r.left + (i + 0.5) * r.width / 6, y = r.top + (j + 0.5) * r.height / 6;
    cover.push('at ' + Math.round(x) + ',' + Math.round(y) + ': ' + document.elementsFromPoint(x, y).map((e) => nm(e) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(' ').filter(Boolean).join('.') : '')).join(' > ')); }
  hit.remove();
  return JSON.stringify({ styles, canvases, cover, loop: typeof k.frame === 'function' ? String(k.frame) : '' });
})()`;
const PAGEPARTS = [['styles', 'the styles of the scene canvas and the elements it sits in'], ['canvases', 'the canvases in the page'], ['cover', 'what lies over the scene canvas (elementsFromPoint)'], ['loop', "the source of the page's frame loop"]];
const pageBad = new Map(), pageSeen = new Map();          // by width: the differences found round the canvas; what was compared
const u32 = (buf) => new Uint32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
async function fetchG(page) { const out = []; for (let i = 0; i < 3; i++) out.push(zlib.inflateSync(Buffer.from(await page.pull(`window.__G[${i}]`), 'base64'))); await page.eval('window.__G = null; 0'); return { F: u32(out[0]), X: u32(out[1]), mask: out[2] }; }
function png(w, h, px) {                                  // px: Uint32Array of RGBA as the canvas gives it
  const src = Buffer.from(px.buffer), raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) src.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function judge(ga, gb, A, B, mark, reach) {               // A: the old build, B: the new one
  const { w, h } = gb, [sx, sy, ex, ey] = gb.cam, n = w * h, r = { differ: 0, outside: 0, beyond: 0, nobird: 0, ahead: 0, behind: 0, lost: 0, bodyB: gb.body, bodyA: ga.body, showing: 0, through: 0, rocket: 0, over: 0, wide: 0, faint: 0, fainthaz: 0, haz: 0, edge: 0, edgeFar: 0, hazdiff: 0, hidden: 0, recol: 0, fwd: 0, badpx: 0, aheadLeaver: 0, aheadBoth: 0, extra: [], xfaint: 0, xfainthaz: 0, xfetched: 0, leaver: gb.leaver || 0, far: 0, past: [0, 0], lead: 0, oldAhead: 0, reach, obox: null, nbox: null, nsample: [] };
  const px = sx * gb.bx + ex, py = sy * gb.by + ey, u = Math.min(sx, sy), roundPx = Math.round(reach.round * u);
  // the OLD puffin-and-mount footprint's own pixels (the puffin's own 40-unit box when the old build drew no puffin at all),
  // d: every pixel's distance from them (the larger of across and down, in pixels)
  const d = new Uint16Array(n); let any = 0, oldX = -1;
  for (let p = 0; p < n; p++) if (A.mask[p] & 1) { any++; const x = p % w; if (x > oldX) oldX = x; } else d[p] = 65535;
  if (!any) { for (let y = Math.max(0, Math.floor(py - 20 * sy)); y <= Math.min(h - 1, py + 20 * sy); y++) for (let x = Math.max(0, Math.floor(px - 20 * sx)); x <= Math.min(w - 1, px + 20 * sx); x++) { d[y * w + x] = 0; if (x > oldX) oldX = x; } }
  r.oldAhead = +((oldX + 0.5 - px) / sx).toFixed(1);
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) { let m = d[p]; if (!m) continue; if (x > 0 && d[p - 1] + 1 < m) m = d[p - 1] + 1; if (y > 0) { if (d[p - w] + 1 < m) m = d[p - w] + 1; if (x > 0 && d[p - w - 1] + 1 < m) m = d[p - w - 1] + 1; if (x < w - 1 && d[p - w + 1] + 1 < m) m = d[p - w + 1] + 1; } d[p] = m; }
  for (let y = h - 1, p = n - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, p--) { let m = d[p]; if (!m) continue; if (x < w - 1 && d[p + 1] + 1 < m) m = d[p + 1] + 1; if (y < h - 1) { if (d[p + w] + 1 < m) m = d[p + w] + 1; if (x < w - 1 && d[p + w + 1] + 1 < m) m = d[p + w + 1] + 1; if (x > 0 && d[p + w - 1] + 1 < m) m = d[p + w - 1] + 1; } d[p] = m; }
  // PASS1: front[y] is the foremost old-drawing pixel in the rows within ROUND units of row y (the foremost of all when those rows hold
  // none): a pixel at or behind it is beside, above, below or behind the old drawing, not ahead of it
  const rowMax = new Int32Array(h).fill(-1), front = new Int32Array(h);
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) if (A.mask[p] & 1) rowMax[y] = x;
  if (!any) for (let y = Math.max(0, Math.floor(py - 20 * sy)); y <= Math.min(h - 1, py + 20 * sy); y++) rowMax[y] = oldX;
  for (let y = 0; y < h; y++) { let m = -1; for (let q = Math.max(0, y - roundPx); q <= Math.min(h - 1, y + roundPx); q++) if (rowMax[q] > m) m = rowMax[q]; front[y] = m < 0 ? oldX : m; }
  const out = mark ? new Uint32Array(B.F) : null, MAGENTA = 0xffff00ff, YELLOW = 0xff00ffff, CYAN = 0xffffff00;
  const hex = (v) => (v >>> 0).toString(16), near = (p, q) => { for (let sh = 0; sh < 32; sh += 8) if (Math.abs(((p >>> sh) & 255) - ((q >>> sh) & 255)) > FAINT) return false; return true; };
  const grow = (box, x, y) => { if (!box) return [x, y, x, y]; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; return box; };
  for (let p = 0; p < n; p++) {
    const ma = A.mask[p], mb = B.mask[p], fa = ma & 1, fb = mb & 1, FA = A.F[p], FB = B.F[p];
    const na = FA ^ A.X[p], nb = FB ^ B.X[p], haz = (ma | mb) & 2;
    let ft = 0, bad = 0, sceneDiffers = 0;                // ft: this pixel is at most FAINT levels out; bad: it trips a rule that fails the moment
    if (haz) r.haz++;
    if (na !== nb) { if (near(na, nb)) ft = 1; else { sceneDiffers = 1; r.nobird++; if (!SCENE) bad = 1; r.nbox = grow(r.nbox, p % w, (p / w) | 0); if (r.nsample.length < 3) r.nsample.push(`${p % w},${(p / w) | 0} ${hex(na)}>${hex(nb)}`); } }
    if ((ma & 2) && !(mb & 2)) { r.lost++; if (out) out[p] = CYAN; }
    if (FA !== FB) { r.differ++;
      const x = p % w, y = (p / w) | 0, big = !near(FA, FB);
      if (!fa && !fb) { if (!big) ft = 1; else { r.outside++; if (!SCENE) { bad = 1; r.obox = grow(r.obox, x, y); if (out) out[p] = MAGENTA; } } }   // neither build's puffin or mount touches it
      else if (STRICT && !big) ft = 1;
      else if (fb && d[p]) {                              // the new puffin (or its mount) draws where the old one drew nothing: how far from the old drawing's own pixels?
        const units = d[p] / u, fwd = (x - front[y]) / u;     // fwd: how far ahead of the old drawing's foremost pixel in the rows around it
        const lead = mb & 64 ? reach.lead : 0;            // the LEAD allowance is the leaving mount's alone: only the pixels its record changes get it
        if (reach.pure || fwd > lead) { if (units > r.past[0]) r.past[0] = units; } else if (units > r.past[1]) r.past[1] = units;
        if (units > reach.near && fwd > 0 && fwd > r.lead) r.lead = fwd;
        if (units > reach.near && (reach.pure || fwd > lead)) { r.beyond++; bad = 1; r.obox = grow(r.obox, x, y); if (out) out[p] = MAGENTA; } }
      if (STRICT && big && !(SCENE && sceneDiffers)) {
        if ((x + 0.5 - px) / sx > BODY) { r.fwd++; bad = 1; r.obox = grow(r.obox, x, y); if (out) out[p] = MAGENTA; }       // changed ahead of the puffin's centre
        if (haz) { r.hazdiff++; bad = 1; if ((mb & 4) && !(mb & 16)) r.recol++; else r.hidden++; if (out) out[p] = YELLOW; } }   // a hazard pixel drawn differently: still showing through (recoloured) or not (hidden)
      const dd = Math.hypot((x + 0.5 - px) / sx, (y + 0.5 - py) / sy); if (dd > r.far) r.far = dd; }
    if (ft) { if (haz) r.fainthaz++; else r.faint++; }
    if ((mb & 2) && !fa) { r.showing++;                 // a hazard pixel the old puffin left alone ...
      if (fb) {                                         // ... and the new puffin, its mount or a leaving mount draws on
        if ((mb & 4) && !(mb & 16)) r.through++;        // but the hazard still shows there (taking the hazards away changes that pixel of the frame, and the painters held still): it lies over the puffin, or blends at its rim
        else { const ux = ((p % w) + 0.5 - ex) / sx - gb.bx;
          if (mb & 32) { r.wide++; if (out && PASS1) out[p] = YELLOW; }
          else if (ux < -40 && !(mb & 8)) r.behind++;
          else if (reach.rocket) r.rocket++;            // on the sea eagle no flock can hurt: it scatters them (the game's own rule), so what the eagle covers of them is reported, not failed
          else if (PASS1 && !(mb & 64) && d[p] / u <= Math.min(reach.near, EDGE)) { r.edge++; if (d[p] / u > r.edgeFar) r.edgeFar = d[p] / u; }   // at the puffin's own edge: within NEAR (and never more than EDGE) units of the old drawing's own pixels; no LEAD here, and never a pixel the leaving mount itself paints
          else { r.ahead++; if (mb & 64) { r.aheadLeaver++; if (mb & 128) r.aheadBoth++; } if (PASS1) { bad = 1; if (out) out[p] = YELLOW; } } } } }
    if (mb & 32) r.over++;
    if (bad) r.badpx++;
  }
  r.widePct = r.over ? +(100 * r.wide / r.over).toFixed(2) : 0; r.faintPct = r.haz ? +(100 * r.fainthaz / r.haz).toFixed(3) : 0;
  const units = (b) => b && [(b[0] - ex) / sx, (b[1] - ey) / sy, (b[2] - ex) / sx, (b[3] - ey) / sy].map((v) => Math.round(v)).join(',');
  r.far = +r.far.toFixed(1); r.past = r.past.map((v) => +v.toFixed(1)); r.edgeFar = +r.edgeFar.toFixed(1); r.obox = units(r.obox); r.nbox = units(r.nbox);
  return { r, out };
}
// One extra picture (another random, another beat) of a moment, the old build's (EA) against the new one's (EB), counted as STRICT
// counts the main picture: hazard pixels (of either build's main picture) drawn differently and pixels changed ahead of the
// puffin's centre, by more than FAINT; one level out there goes to the faint tallies. A calm moment: every pixel that differs.
function judgeExtra(gb, A, B, EA, EB, calm, mark) {
  const { w, h } = gb, [sx, , ex] = gb.cam, n = w * h, px = sx * gb.bx + ex, x = { differ: 0, fwd: 0, hazdiff: 0, bad: 0, faint: 0, fainthaz: 0 };
  const out = mark ? new Uint32Array(EB) : null;
  const near = (p, q) => { for (let sh = 0; sh < 32; sh += 8) if (Math.abs(((p >>> sh) & 255) - ((q >>> sh) & 255)) > FAINT) return false; return true; };
  for (let p = 0; p < n; p++) { if (EA[p] === EB[p]) continue; x.differ++;
    const haz = (A.mask[p] | B.mask[p]) & 2, fwd = ((p % w) + 0.5 - px) / sx > BODY;
    if (calm) { x.bad++; if (out) out[p] = 0xffff00ff; continue; }
    if (!haz && !fwd) continue;
    if (near(EA[p], EB[p])) { if (haz) x.fainthaz++; else x.faint++; continue; }
    x.bad++; if (fwd) { x.fwd++; if (out) out[p] = 0xffff00ff; } if (haz) { x.hazdiff++; if (out) out[p] = 0xff00ffff; } }
  return { x, out };
}
const thrown = [];                                        // every 'EXCEPTION ...' line either build's page logged, with where
const said = new Map();                                   // other page log lines, counted
// One moment at one width in a FRESH pair of worlds (opened here, closed here): nothing a page painted for another moment can reach
// this one. A lively leaving moment's later instant is the same flight flown on, so it stays in the same two pages.
async function one(W, m0, log) {
  const o = { width: W, height: H, scale: 2 }, rows = [];
  const got = await Promise.allSettled([world(before, o), world(after, o)]), no = got.find((x) => x.status === 'rejected');
  if (no) { for (const x of got) if (x.status === 'fulfilled') await x.value.close(); throw no.reason; }
  const [A, B] = got.map((x) => x.value);
  try {
    await A.eval(LIB); await B.eval(LIB);
    // a lively leaving moment is taken twice: WAIT steps after the ride ended, and LATER steps further on
    for (let again = 0; again < (m0.leave && !m0.calm && LATER > 0 ? 2 : 1); again++) {
      const m = again ? Object.assign({}, m0, { later: LATER, name: m0.name + ` +${(LATER / 120).toFixed(1)}s` }) : m0;
      const js = again ? `later(${LATER})` : `moment(${JSON.stringify(m)})`, [ta, tb] = await Promise.all([A.eval(js, 120000), B.eval(js, 120000)]), row = { m, W, why: [] };
      const [sa, goneA] = JSON.parse(ta), [sb, goneB, goneAge] = JSON.parse(tb);
      rows.push(row);
      if (!sa.found || !sb.found) { row.why.push('NOT REACHED'); log(row); break; }
      if (JSON.stringify(sa) !== JSON.stringify(sb)) { row.why.push('THE STATE DIFFERS (the game changed, not the picture)'); row.note = '\n      before ' + JSON.stringify(sa) + '\n      after  ' + JSON.stringify(sb); log(row); break; }
      const [ga, gb] = (await Promise.all([A.eval('grab()', 120000), B.eval('grab()', 120000)])).map((s) => JSON.parse(s));
      const [da, db] = await Promise.all([fetchG(A), fetchG(B)]);
      const { r, out } = judge(ga, gb, da, db, !!OUT, reachFor(sa, m)); row.r = r; row.state = sa; row.gone = [goneA, goneB, goneAge];
      if (!ga.camSame || !gb.camSame) row.why.push('taking the puffin away moved the camera');
      if (m.leave && sa.left === '-') row.why.push('no ride was aboard to leave');
      if (m.leave && sa.ride !== '-') row.why.push('another ride (' + sa.ride + ') was mounted while the mount was leaving: the picture is not of a leaving mount');
      if (!SCENE && r.nobird) row.why.push('nobird ' + r.nobird);
      if (STRICT) {
        if (!SCENE && r.outside) row.why.push('outside ' + r.outside);
        if (r.beyond) row.why.push('off its own pixels ' + r.beyond);
        if (r.hazdiff) row.why.push(`hazard drawn differently ${r.hazdiff} (hidden ${r.hidden}, recoloured ${r.recol})`);
        if (r.fwd) row.why.push('changed ahead of the puffin ' + r.fwd);
      } else {
        if (SCENE ? r.beyond : r.outside + r.beyond) row.why.push('outside ' + (SCENE ? r.beyond : r.outside + r.beyond));
        if (r.ahead) row.why.push('hidden ahead ' + r.ahead);
        if (r.widePct > WIDE) row.why.push('hidden ahead (skua or sleet) ' + r.wide + ' = ' + r.widePct + '% of the mark');
      }
      if (r.fainthaz > FAINTCAP / 100 * r.haz) row.why.push(`faint on hazards ${r.fainthaz} = ${r.faintPct}% of the hazard pixels`);
      if (SCENE ? r.lost > 0.02 * r.bodyA : r.lost) row.why.push('lost ' + r.lost);
      if (m.calm && r.differ) row.why.push('calm frames differ ' + r.differ);
      if (process.env.PROBE) { const [qx, qy] = process.env.PROBE.split(',').map(Number), q = qy * gb.w + qx, js3 = `(() => { const hx = (v) => '#' + [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, v >>> 24].map((c) => c.toString(16).padStart(2, '0')).join(''); return Object.entries(window.__P).map(([n, v]) => n + ' ' + (v ? hx(v[${q}]) : '-')).join(', '); })()`;
        row.probe = `\n      PROBE pixel ${qx},${qy} (rgba in each picture; mask bits old ${da.mask[q]}, new ${db.mask[q]}: 1 puffin or mount draws, 2 hazard, 4 hazard shows in the frame, 16 unsteady, 64 the leaving mount's own, 128 the puffin draws with the leaving mount's record cleared)\n        old build: ${await A.eval(js3)}\n        new build: ${await B.eval(js3)}`; }
      const mainFailed = row.why.length; let xbad = 0;
      if (EXTRA) {                                          // the same frame under two other randoms and two other beats: hashed in the pages, fetched in full only where the builds' hashes differ
        const x0 = Math.floor(gb.cam[0] * gb.bx + gb.cam[2] + BODY * gb.cam[0] - 0.5) + 1, js2 = `extra(${x0}, ${m.calm ? 1 : 0})`;
        const [ha, hb] = (await Promise.all([A.eval(js2, 120000), B.eval(js2, 120000)])).map((s) => JSON.parse(s));
        for (let i = 0; i < CONDS.length; i++) { if (ha[i] === hb[i]) { r.extra.push(null); continue; }
          const [ea, eb] = (await Promise.all([A.pull(`extraPic(${i})`), B.pull(`extraPic(${i})`)])).map((s) => u32(zlib.inflateSync(Buffer.from(s, 'base64'))));
          const { x, out: xout } = judgeExtra(gb, da, db, ea, eb, m.calm, !!OUT), name = CONDS[i].name; r.extra.push(x); r.xfetched++; r.xfaint += x.faint; r.xfainthaz += x.fainthaz; let failed = 0;
          if (m.calm) { if (x.bad) { row.why.push(`under ${name}: calm frames differ ${x.bad}`); failed = 1; } }
          else { if (x.hazdiff) { row.why.push(`under ${name}: hazard drawn differently ${x.hazdiff}`); failed = 1; }
            if (x.fwd) { row.why.push(`under ${name}: changed ahead of the puffin ${x.fwd}`); failed = 1; }
            if (x.fainthaz > FAINTCAP / 100 * r.haz) { row.why.push(`under ${name}: faint on hazards ${x.fainthaz} = ${(r.haz ? 100 * x.fainthaz / r.haz : 0).toFixed(3)}% of the hazard pixels`); failed = 1; if (!x.bad) x.bad = x.fainthaz; } }
          if (failed) { if (x.bad > xbad) xbad = x.bad; if (OUT) { fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, `hazard-${W}-` + m.name.trim().replace(/[^a-z0-9+.]+/gi, '-') + '-under-' + name.replace(/ \(.*/, '').replace(/[^a-z0-9.]+/gi, '-') + '.png'); fs.writeFileSync(f, png(gb.w, gb.h, xout)); row.xpng = (row.xpng ? row.xpng + ' ' : '') + f; } } }
        await Promise.all([A.eval('window.__E = null; 0'), B.eval('window.__E = null; 0')]);
      }
      row.px = mainFailed ? r.badpx || (r.fainthaz > FAINTCAP / 100 * r.haz ? r.fainthaz : 0) || r.wide || r.lost || r.differ : xbad || r.differ;   // how many pixels caught it: in the main picture, or (when only an extra picture failed) in the extra that shows most
      if (mainFailed && OUT) { fs.mkdirSync(OUT, { recursive: true }); row.png = path.join(OUT, `hazard-${W}-` + m.name.trim().replace(/[^a-z0-9+.]+/gi, '-') + '.png'); fs.writeFileSync(row.png, png(gb.w, gb.h, out)); }
      if (row.xpng) row.png = (row.png ? row.png + ' ' : '') + row.xpng;
      log(row);
    }
  } finally {
    for (const [P, who] of [[A, 'the old build'], [B, 'the new build']]) { for (const l of P.logs) { if (/^EXCEPTION/.test(l)) thrown.push({ who, W, at: m0.name.trim().replace(/\s+/g, ' '), line: String(l).split('\n')[0].slice(0, 200) }); else said.set(l, (said.get(l) || 0) + 1); } await P.close(); }
  }
  return rows;
}
// The page round the canvas at one width, in a fresh pair of worlds: the four things of PAGEJS, the old build's against the new one's.
async function pageCheck(W) {
  const o = { width: W, height: H, scale: 2 };
  const got = await Promise.allSettled([world(before, o), world(after, o)]), no = got.find((x) => x.status === 'rejected');
  if (no) { for (const x of got) if (x.status === 'fulfilled') await x.value.close(); throw no.reason; }
  const [A, B] = got.map((x) => x.value);
  try {
    const [a, b] = (await Promise.all([A.eval(PAGEJS, 120000), B.eval(PAGEJS, 120000)])).map((s) => JSON.parse(s)), diffs = [];
    const q = (s) => '"' + String(s).replace(/\s+/g, ' ').trim() + '"';
    for (const [key, words] of PAGEPARTS) { const x = a[key], y = b[key];
      if (key === 'loop') { if (!x || !y) { diffs.push({ key, words, first: `window.__kc.frame is not a function in ${!x && !y ? 'either build' : !x ? 'the old build' : 'the new build'}, so the frame loop cannot be compared` }); continue; }
        if (x === y) continue; let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++;
        diffs.push({ key, words, first: `old ${q(x.slice(Math.max(0, i - 40), i + 110))}, new ${q(y.slice(Math.max(0, i - 40), i + 110))}` }); continue; }
      let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; if (i === x.length && i === y.length) continue;
      let ox = x[i] === undefined ? 'nothing more' : x[i], oy = y[i] === undefined ? 'nothing more' : y[i];
      if (key === 'styles' && x[i] !== undefined && y[i] !== undefined) { const px = ox.split('; '), py = oy.split('; '), j = px.findIndex((v, n) => v !== py[n]); if (j > 0 && px.length === py.length) { const who = ox.split(' ')[0] + ' '; ox = who + px[j].replace(/ }$/, ''); oy = who + py[j].replace(/ }$/, ''); } }
      diffs.push({ key, words, first: `old ${q(ox.slice(0, 260))}, new ${q(oy.slice(0, 260))}` }); }
    pageSeen.set(W, `${a.styles.length} elements' styles, ${a.canvases.length} canvas${a.canvases.length === 1 ? '' : 'es'}, ${a.cover.length} points, ${a.loop.length} characters of frame loop`);
    if (diffs.length) pageBad.set(W, diffs);
  } finally {
    for (const [P, who] of [[A, 'the old build'], [B, 'the new build']]) { for (const l of P.logs) { if (/^EXCEPTION/.test(l)) thrown.push({ who, W, at: 'the page check', line: String(l).split('\n')[0].slice(0, 200) }); else said.set(l, (said.get(l) || 0) + 1); } await P.close(); }
  }
}
(async () => {
  const t0 = Date.now(), short = (row) => row.m.name.trim().replace(/\s+/g, ' '), againN = LATER > 0 ? list.filter((m) => m.leave && !m.calm).length : 0, perW = list.length + againN;
  console.log(`hazard-footprint ${MODE}  old ${path.resolve(before)}\n                        new ${path.resolve(after)}\n${list.length} moments, ${perW} pictures a width (each lively leaving moment is taken once more${LATER > 0 ? ', ' + (LATER / 120).toFixed(1) + ' s on: ' + againN + ' more' : ': LATER=0, not taken'}) at ${WIDTHS.map((W) => W + 'x' + H).join(', ')} @2: ${perW * WIDTHS.length} pictures, a fresh pair of worlds for every moment${SCENE ? ', --scene: the scene may differ' : ''}; the page round the canvas ${PAGE ? 'is compared once a width' : 'is NOT compared (PAGE=0)'}; ` + (STRICT ? `STRICT: a change of more than ${FAINT} level${FAINT === 1 ? '' : 's'} must lie on pixels the old puffin or mount drew on, no more than ${BODY} units ahead of the puffin's centre, on no hazard` : `PASS1: new drawing ahead of the old puffin-and-mount (of its foremost pixel in the rows within ${ROUND >= 0 ? ROUND : REACHES.other[1]} units) must lie within ${NEAR >= 0 ? NEAR : Object.entries(REACHES).map(([k2, v]) => v[0] + ' (' + k2 + ')').join(', ')} units of its own pixels${LEAVE ? `; a leaving albatross, sea eagle or puffer's own pixels may be ${LEAD} units ahead` : ''}`) + `; one level out on a hazard is allowed on up to ${FAINTCAP}% of a moment's hazard pixels` + (STRICT ? (EXTRA ? '; every picture is painted four more times (Math.random() answering 0.05, answering 0.95, and two other beats) and compared on hazard pixels and ahead of the puffin' : `; other randoms and beats are NOT tried (${SCENE ? '--scene' : 'EXTRA=0'})`) : ''));
  const fmt = (row) => { const r = row.r, st = row.state; if (!r) return `${String(row.W).padStart(4)} ${row.m.name.padEnd(64)} ` + '   <== FAIL: ' + row.why.join('; ') + (row.note || '');
    const head = `${String(row.W).padStart(4)} ${row.m.name.padEnd(64)} aboard ${st.ride.padEnd(6)}${row.m.leave ? ` leaving ${st.left}, on show before/after ${row.gone[0]}/${row.gone[1]}${row.gone[2] ? ' ' + row.gone[2] + ' s out' : ''} (its own px ${r.leaver})` : ''} | differ ${String(r.differ).padStart(6)} far ${String(r.far).padStart(5)}u | `;
    const scene = `nobird ${r.nobird}${r.nbox ? ' at ' + r.nbox + ' [' + r.nsample.join(' ') + ']' : ''} faint: off hazards ${r.faint}, on hazards ${r.fainthaz} = ${r.faintPct}% of ${r.haz}`;
    const body = STRICT ? `outside ${r.outside}, off its own pixels ${r.beyond} (${r.past[0]}u from them at most), changed ahead of the puffin ${r.fwd}${r.obox ? ' at ' + r.obox : ''}; the old one reaches ${r.oldAhead}u ahead of the puffin | ${scene} | hazard px ${r.bodyA}>${r.bodyB} lost ${r.lost}, drawn differently ${r.hazdiff} (hidden ${r.hidden}, recoloured ${r.recol})` + (EXTRA ? ' | extra pictures: ' + (r.extra.length ? r.extra.map((x, i) => 'under ' + CONDS[i].name.replace(/ \(.*/, '') + ' ' + (x ? (row.m.calm ? `calm frames differ ${x.bad}` : `hazard drawn differently ${x.hazdiff}, changed ahead ${x.fwd}, faint off hazards ${x.faint}, on hazards ${x.fainthaz}`) : 'the same')).join('; ') : 'not taken') : '')
      : `outside ${r.outside} beyond ${r.beyond}${r.obox ? ' at ' + r.obox : ''} new drawing ahead of the old one: ${r.past[0]}u from its pixels (may be ${r.reach.near}), ${r.lead.toFixed(1)}u ahead of its front and more than ${r.reach.near}u from it (the leaving mount's own pixels may be ${r.reach.lead}); not ahead: ${r.past[1]}u from its pixels; the old one reaches ${r.oldAhead}u ahead of the puffin | ${scene} | hazard px ${r.bodyA}>${r.bodyB} lost ${r.lost}, showing ${r.showing}, drawn on anew: still showing through ${r.through}, hidden at the puffin's own edge ${r.edge} (${r.edgeFar}u from the old drawing at most), hidden ahead ${r.ahead}${r.aheadLeaver ? ` (the leaving mount's own pixels ${r.aheadLeaver}, so no edge allowance; the puffin's painter draws on ${r.aheadBoth} of them even with the leaving mount's record cleared)` : ''} behind ${r.behind}${r.rocket ? ' under the sea eagle ' + r.rocket : ''}, on skua or sleet marks ${r.wide} of ${r.over} (${r.widePct}%)`;
    return head + body + (row.why.length ? '   <== FAIL: ' + row.why.join('; ') + (row.note || '') + (row.png ? '   ' + row.png : '') : '') + (row.probe || ''); };
  const log = (row) => { if (row.why.length || process.env.VERBOSE) console.log(fmt(row)); };
  if (PAGE) await pool(WIDTHS.map((W) => () => pageCheck(W)), JOBS);   // once a width, before any moment
  const jobs = [];
  for (const W of WIDTHS) for (const m of list) jobs.push(() => one(W, m, log));
  const all = (await pool(jobs, JOBS)).flat(), lines = [];
  for (const W of WIDTHS) {
    const rows = all.filter((r) => r.W === W), failed = rows.filter((r) => r.why.length), got = rows.filter((r) => r.r);
    const sum = (f, set) => (set || got).reduce((s, row) => s + f(row.r), 0), liv = got.filter((r) => !r.m.calm), calm = got.filter((r) => r.m.calm), max = (a) => (a.length ? Math.max(...a) : 0);
    if (PASS1) for (const ride of ['', ...RIDES]) { const g = liv.filter((r) => r.m.ride === ride); if (!g.length) continue;
      const aboard = {}; for (const x of g) if (!x.m.leave) aboard[x.state.ride] = (aboard[x.state.ride] || 0) + 1;
      console.log(`  ${String(W).padStart(4)} ${(ride || 'as flown').padEnd(8)} lively pictures ${String(g.length).padStart(3)}${ride ? '' : ' (aboard: ' + Object.entries(aboard).map(([k2, v]) => (k2 === '-' ? 'no ride' : k2) + ' ' + v).join(', ') + ')'}: differing px ${String(sum((r) => r.differ, g)).padStart(8)}, farthest ${max(g.map((x) => x.r.far))}u from the puffin, outside ${sum((r) => r.outside + r.beyond, g)}, new drawing ahead of the old one, units from its pixels: ${[...RIDES, '-'].map((k2) => [k2, g.filter((x) => x.state.ride === k2)]).filter(([, q]) => q.length).map(([k2, q]) => (k2 === '-' ? 'no ride' : 'on ' + k2) + ' ' + max(q.map((x) => x.r.past[0])) + (max(q.map((x) => x.r.lead)) ? ' (' + max(q.map((x) => x.r.lead)).toFixed(1) + ' ahead of its front)' : '')).join(', ')}; not ahead ${max(g.map((x) => x.r.past[1]))}, hidden ahead ${sum((r) => r.ahead, g)}, hidden behind ${sum((r) => r.behind, g)}`); }
    const lv = liv.filter((r) => r.m.leave), shown = lv.filter((r) => r.gone[1] !== '-' && r.gone[1] !== '?'), aboard = {}; for (const x of liv) if (!x.m.leave && !x.m.ride) aboard[x.state.ride] = (aboard[x.state.ride] || 0) + 1;
    const worst = got.slice().sort((a, b) => b.r.faintPct - a.r.faintPct)[0], edged = got.filter((x) => x.r.edge);
    console.log(`  ${String(W).padStart(4)} pictures ${rows.length} (lively ${liv.length}, calm ${calm.length}; 'as flown' aboard: ${Object.entries(aboard).map(([k2, v]) => (k2 === '-' ? 'no ride' : k2) + ' ' + v).join(', ') || 'none taken'}); lively leaving ${lv.length}, a leaving mount on record in the new build's picture in ${shown.length}${lv.length > shown.length ? ' (none: ' + [...new Set(lv.filter((r) => !shown.includes(r)).map((r) => r.state.left + (r.m.leave === 2 ? ' knocked' : ' spent') + (r.m.later ? ' later' : '')))].join(', ') + ')' : ''}; lively: differing px ${sum((r) => r.differ, liv)}, outside ${sum((r) => r.outside, liv)}, ${STRICT ? 'off its own pixels' : 'beyond reach'} ${sum((r) => r.beyond, liv)}, nobird ${sum((r) => r.nobird, liv)}; faint (at most ${FAINT}/255): off hazards ${sum((r) => r.faint)}, ON HAZARDS ${sum((r) => r.fainthaz)} in ${got.filter((x) => x.r.fainthaz).length} pictures, at worst ${worst ? worst.r.fainthaz + ' = ' + worst.r.faintPct + '% of the hazard pixels of ' + short(worst) : 0} (allowed up to ${FAINTCAP}%); ` +
      (STRICT ? `hazard px drawn differently ${sum((r) => r.hazdiff)} (hidden ${sum((r) => r.hidden)}, recoloured ${sum((r) => r.recol)}), changed ahead of the puffin ${sum((r) => r.fwd)}, lost ${sum((r) => r.lost)}`
        : `hazard px showing ${sum((r) => r.showing)}; drawn on anew by the puffin or a mount: still showing through ${sum((r) => r.through)}, HIDDEN AT THE PUFFIN'S OWN EDGE ${sum((r) => r.edge)} in ${edged.length} pictures, at most ${max(got.map((x) => x.r.edgeFar))}u from the old drawing (allowed), hidden ahead ${sum((r) => r.ahead)} (of them the leaving mount's own pixels: ${sum((r) => r.aheadLeaver)}; the puffin's painter draws on ${sum((r) => r.aheadBoth)} of those even with the leaving mount's record cleared), hidden behind ${sum((r) => r.behind)} (allowed), under a ridden sea eagle ${sum((r) => r.rocket)} (allowed: it scatters flocks), hidden on skua and sleet marks ${sum((r) => r.wide)}, at worst ${max(got.map((x) => x.r.widePct))}% of one moment's marks (allowed up to ${WIDE}%), lost ${sum((r) => r.lost)}`) + `; calm: differing px ${sum((r) => r.differ, calm)}` + (EXTRA ? `; EXTRA PICTURES (${got.length} x ${CONDS.length}): fetched in full because a hash differed ${sum((r) => r.xfetched)}, in ${got.filter((x) => x.r.xfetched).length} pictures; faint there (at most ${FAINT}/255, counted on hazard pixels and ahead of the puffin only): off hazards ${sum((r) => r.xfaint)}, ON HAZARDS ${sum((r) => r.xfainthaz)}; failed under ${CONDS.map((c, i) => c.name.replace(/ \(.*/, '') + ': ' + got.filter((x) => x.why.some((y) => y.startsWith('under ' + c.name + ':'))).length).join(', ')}` : ''));
    const thin = failed.filter((r) => r.r).sort((a, b) => a.px - b.px)[0], by = new Map();
    // by which check: every reason, in how many pictures, and the fewest pixels it counted in one of them
    for (const row of failed) for (const y of row.why) { const m2 = y.replace(/ \(the game.*/, '').match(/^(under [^:]+: )?(.*?)(?: (\d+).*)?$/), key = (m2[1] || '') + m2[2], e = by.get(key) || { n: 0, least: Infinity }; e.n++; if (m2[3] !== undefined && +m2[3] < e.least) e.least = +m2[3]; by.set(key, e); }
    const caught = [...by.entries()].map(([key, e]) => `${key} in ${e.n}` + (e.least < Infinity ? `, ${e.least} px at the least` : '')).join('; ');
    lines.push({ W, rows, failed, word: () => (!rows.length || failed.length ? 'FAIL' : thrown.length || pageBad.size ? 'pixels: PASS' : 'PASS'), text: ` ${failed.length} of ${rows.length} pictures failed` + (failed.length ? (thin ? ` (the thinnest catch: ${thin.px} px, ${short(thin)})` : '') + ` [caught by: ${caught}]` + ': ' + failed.slice(0, 12).map((r) => short(r) + ' [' + r.why.join('; ').replace(/ \(the game.*/, '') + ']').join(', ') + (failed.length > 12 ? ', and ' + (failed.length - 12) + ' more' : '') : '') });
  }
  const other = [...said.entries()]; for (const [l, c] of other.slice(0, 3)) console.log(`  page log (${c} times): ${String(l).slice(0, 300)}`); if (other.length > 3) console.log(`  page log: and ${other.length - 3} more different lines`);
  for (const t of thrown.slice(0, 3)) console.log(`  PAGE ERROR in ${t.who} at ${t.W} wide, ${t.at}: ${t.line}`);
  if (!PAGE) console.log('  the page round the canvas: NOT compared (PAGE=0)');
  else { for (const [W, ds] of pageBad) for (const d of ds) console.log(`  THE PAGE ROUND THE CANVAS DIFFERS at ${W} wide: ${d.words}: ${d.first}`);
    const same = WIDTHS.filter((W) => pageSeen.has(W) && !pageBad.has(W)); if (same.length) console.log(`  the page round the canvas: the same in both builds at ${same.join(', ')} wide (${pageSeen.get(same[0])})`); }
  for (const l of lines) console.log(`${l.W} wide: ${l.word()}` + l.text);
  const total = all.length, bad = lines.reduce((s, l) => s + l.failed.length, 0), clean = total > 0 && !bad && lines.every((l) => l.rows.length > 0), ok = clean && !thrown.length && !pageBad.size, secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`total ${secs} s for ${WIDTHS.length} width${WIDTHS.length > 1 ? 's' : ''}, ${total} pictures${EXTRA ? ' (each with its four extra pictures)' : ''}, JOBS=${JOBS}`);
  const which = lines.filter((l) => l.failed.length).map((l) => l.W + ' wide: ' + l.failed.slice(0, 4).map((r) => short(r) + ' [' + r.why.join('; ').replace(/ \(the game.*/, '') + ']').join(', ') + (l.failed.length > 4 ? ', and ' + (l.failed.length - 4) + ' more' : '')).join('; ');
  const threw = thrown.length ? `a page threw an error (${thrown.length} time${thrown.length > 1 ? 's' : ''}; the first, in ${thrown[0].who}: "${thrown[0].line}")` : '';
  const lv = `${FAINT === 1 ? 'one' : FAINT} level${FAINT === 1 ? '' : 's'}`, pageWord = PAGE ? "; round the canvas the styles of the canvas and of what it sits in, the list of canvases, what lies over it at 36 points and the frame loop's source are the same in both builds" : '; the page round the canvas was NOT compared (PAGE=0)';
  const shown = (STRICT ? `no hazard pixel drawn differently by more than ${lv}, nothing changed by more than ${lv} ahead of the puffin or off its own old pixels` + (EXTRA ? ', and the same holds on hazard pixels and ahead of the puffin with Math.random() answering 0.05 and 0.95 and under two other beats' : `; other randoms and beats were NOT tried (${SCENE ? '--scene' : 'EXTRA=0'})`) : `no hazard pixel shown to be wholly hidden beyond the puffin's own edge, a ridden sea eagle, and ${WIDE} percent of a skua's or the sleet's marks, nothing new drawn beyond reach; a wash, tint or blend over a hazard is NOT detected in this mode`) + pageWord;
  const paged = pageBad.size ? `the page round the canvas differs between the builds (${[...pageBad.entries()].slice(0, 1).map(([W, ds]) => 'at ' + W + ' wide: ' + ds.map((d) => d.words + ': ' + d.first).join('; and '))}${pageBad.size > 1 ? '; and at ' + [...pageBad.keys()].slice(1).join(', ') + ' wide' : ''}): the pictures cannot see this` : '';
  console.log(ok ? `HAZARD PASS (${MODE}): ${total} pictures at ${WIDTHS.join(', ')} wide, ${shown}` : `HAZARD FAIL (${MODE}): ` + [threw, paged, total === 0 ? 'no moment was run (nothing matches)' : clean ? (threw || paged ? `the pixels: 0 of ${total} pictures failed` : '') : `${bad} of ${total} pictures at ${lines.filter((l) => l.failed.length || !l.rows.length).map((l) => l.W + ' wide ' + l.failed.length + ' of ' + l.rows.length).join(', ')}: ` + which].filter(Boolean).join('; and '));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); console.log('HAZARD FAIL: the tool could not run (' + e.message + ')'); process.exit(1); });
