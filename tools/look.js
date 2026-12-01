// node look.js <html> <outdir> [scene ...]        (env: CALM=1 reduced motion; WIDTHS=360,900; JOBS=4 sheets at once (one headless browser each: never more than JOBS alive); LIST=1 prints the scene names; LABELS=1 prints every tile's label under its sheet; FAR=1 adds to each leaving label how far from the mount's centre the furthest differing pixel is, 'furthest N u')
// Contact sheets to judge motion by eye (a person, or an agent with the Read tool): crops round the puffin at the canvas's own
// size (device scale 2), 8 to 30 frames a sheet, each labelled with what happened and how many 120 Hz steps on it is. One sheet
// per scene and width: <outdir>/<scene>-<width>[-calm].png. With no scene named, all 21 of them (42 sheets, about 26 s with JOBS=4 on 2026-12-01, beside other work):
//   title, lift-off, climb-crest-dive, touchdown, crash, second-wind, catch,
//   mount-kite, mount-float, mount-flare, mount-bubble, mount-flock, mount-cloud   (each: arriving, then leaving spent and knocked off),
//   mount-leaves-over-flock   (a sea eagle's time runs out INSIDE a swarm, by day and by night: is the leaving mount under the flock?),
//   hit-flock, hit-skua, hit-sleet, hit-sea, hit-on-mount,   skua (warning to streak),   sleet (warning to sweep)
// EVERY SCENE HAS A WORLD OF ITS OWN: a fresh pinned page (kc-world.js) per scene and width, so a sheet is the same bytes
// whatever other scenes were asked for, in whatever order, and the same build gives the same sheets every time. Every frame
// is rendered on the way (a render every other step), so springs and trails are alive. Sheets are a page of small images
// photographed by a second browser: no big evals.
//
// A SCENE CHECKS ITS PREMISE where it can: page code calls need(condition, 'what is wrong') and a frame whose premise does not
// hold is labelled in red, the sheet gets a red 'PREMISE FAILED' header, and look.js exits 1. Scenes that check:
//   mount-*           THE GAME'S FLOATING TEXT IS TAKEN AWAY in every frame after 'before' ('The puffer drifts off' and the like
//                     were drawn over the mount they announce: a player sees that text, these sheets do not).
//                     On every leaving frame, BY GAME STATE: no ride is aboard (so the frame cannot be showing the NEXT mount: the stowaway
//                     and any conch are taken away first, and kept away while the exit runs) and the flight is still on;
//                     for the albatross, sea eagle and puffer (kite, flare, float), the terns (flock) and the pelican (cloud):
//                     k.gone.kind is still that kind, which is the record the game draws the leaving mount from; for the flying
//                     fish (bubble): the same until the game's own end of it (it has dived under the sea, or 0.6 s after a knock).
//                     AND BY PIXELS, in each leaving frame whose record says a mount is drawn: the frame is painted again as it
//                     is and once with the record cleared (k.gone.kind = '' for that paint only, then put back: it is
//                     drawn-only state), and the pixels that differ are counted.
//                     'SEEN' MEANS THE ANIMAL: a pixel counts towards the label's 'N px seen' only when it lies within a set
//                     distance of where the game's own geometry puts the mount's centre (the centres, for the terns):
//                     90 units for the albatross, 80 for the sea eagle, 60 for the pelican, 35 for the puffer, 64 for the flying
//                     fish, 20 round each tern. Each is the furthest pixel of the REAL drawing from that centre, measured on
//                     the shipped build at 360 and 900 wide (86, 77, 56, 32, 60 and 18 units), and a little more. FAR=1 prints
//                     that distance on every leaving label ('furthest N u'): run it when a mount is redrawn, and if a real
//                     animal then shows 'px elsewhere', its drawing has outgrown the distance set in NEARBY below.
//                     The spent puffer's string of bubbles never counts, however near the centre a bubble is: each ring is worked
//                     out from the game's own formula and the pixels within 2 units of it are left out. Every other pixel
//                     that differs is printed apart, 'M px elsewhere': something is drawn there, but it is not the animal where
//                     the game says the animal is. (As first built every differing pixel counted, and a build whose puffer
//                     was painted off the screen was 'seen' in 9 of its 10 spent tiles: the tool was counting its bubbles.)
//                     Fewer than 40 px seen (ten square units) and the mount cannot be seen: the tile is labelled 'NOT VISIBLE'
//                     in red and the premise fails. These labels are the exceptions, and none of them is a failure:
//                       'off screen (N px)'     the game's own geometry puts the mount's centre off the screen (every tern's,
//                                               for the terns), so there is little or nothing to see and that is right.
//                                               NOT IN THE FIRST LEAVING FRAME: a mount that was under the puffin a step ago
//                                               cannot have flown away, so a leaving frame under 0.05 s old whose mount is off
//                                               the screen is NOT VISIBLE and fails the premise (a build whose own formula threw
//                                               the spent albatross 600 units aside at once used to pass, every tile excused).
//                       'under the sea (N px)'  the flying fish's centre is below the waterline, where the game clips it.
//                       ', gone under'          the flying fish has dived more than 30 units under the sea: the game's own end of it.
//                       ', faded out'           0.6 s have passed since the flying fish was knocked off: the game's own end of it.
//                       ', no record'           the game's record of a leaving mount was already empty when the frame was painted:
//                                               nothing is said to be drawn, so nothing is counted. Whether that is RIGHT is the
//                                               check by game state above (where it is not, the premise has failed there).
//                     Other words on a label: ', centre off screen' = 40 px or more ARE seen although the centre is off the
//                     screen (part of the animal still shows at the edge); '(faint)' = fewer than 40 of the seen pixels differ by
//                     32 of 255 or more; 'crop N u' = the tile shows N units a side, not 340; 'alpha' = the game's own fade.
//                     THE COUNT IS MADE WITH THE TAIL FEATHERS PUT AWAY. Painting one frame twice used to change about 2,000
//                     pixels just behind the puffin (296 to 2,301 at 360 wide in the frames after an albatross left). Earlier versions of this tool called that 'the unsteady patch', did not
//                     know its cause, and left a box round it out of the count. It is the tail upgrade's fan (S.fx.tail): it
//                     eases on every PAINT. The tile is still cut from the FIRST paint, fan and all; the three counting paints
//                     are made with S.fx.tail = 0 (put back afterwards, whatever happens), so nothing is left out of the count
//                     any more and the extra paints leave nothing behind. THE TOOL CHECKS ITSELF: two of those paints are of
//                     the frame as it is, and if they differ by one pixel the premise fails ('two paints of this frame
//                     differ'): something else in that build moves on with every paint, and no count there is to be believed.
//                     What follows from putting the fan away: a part of the mount that the fan covers in the real frame is counted.
//                     A crop that cuts off any pixel that differs fails too.
//                     THE CROP FOLLOWS THE LEAVING: a square holding the puffin and every pixel on the screen that differs (the
//                     animal's or not), 340 units a side, more when they are further apart (the label then says 'crop N u').
//                     What it does not show: that the mount LOOKS right, or that enough of it shows (40 pixels is a wingtip).
//                     Under CALM=1 the premise is the opposite one: the game draws no exit, so k.gone.kind must be ''
//                     (no pixel check is made there: there is no record to clear).
//                     The sea eagle's 'knocked off' frames are labelled NOT IN PLAY: rideHit() returns early for it, so nothing
//                     in the game can knock it off and no player sees that animation.
//                     THE TERNS ARRIVE DIFFERENTLY (mount-flock): they fall in from behind the left edge of the screen, one after
//                     another, over 0.5 to 0.8 s, so with the other mounts' crop and timing the arriving row showed no tern.
//                     Its arriving frames are 16 steps apart (to +96, 0.8 s; the other mounts' are 3 apart, to +18) and every
//                     frame that shows the terns riding is cropped to hold the puffin and every tern whose centre is on the
//                     screen: the label says 'N of 12 terns on the screen' and 'crop N u' when that is more than 128 units.
//                     ON A BUILD FROM BEFORE THE EXITS WERE DRAWN (before.html: the albatross, the sea eagle and the puffer
//                     simply vanished when a ride ended) mount-kite, mount-float and mount-flare fail the premise on every
//                     leaving frame ('k.gone.kind is "", not "kite": the leaving mount is not being drawn') and look.js exits 1.
//                     The tool is right: that build draws no leaving mount for those three.
//   mount-leaves-over-flock   the leg is a swarm; the ride ended with the mount's centre inside the swarm's circle; on every
//                     frame k.gone.kind is 'flare' and no ride is aboard. Each label says how far the mount is from the swarm.
//                     (Reduced motion draws no exit: under CALM=1 the scene only checks that nothing is drawn.)
//   catch             a fish really was caught between 'before' and each 'caught' frame (S.foam rose)
//   crash, hit-flock, hit-skua, hit-sleet, hit-sea    the blow really ended the flight (S.mode left 'playing', S.cause is the cause).
//                     These are flown with NO ride aboard (arriveBare in the page code): as first built, the stowaway tern flock
//                     took the blow in five of the eight hit sheets, which then showed a ride shaken, not a puffin struck.
//   second-wind       no ride was aboard, the flight goes on under the ghost, and exactly one second wind was spent
//   hit-on-mount      the blow did NOT end the flight and the ghost is on (the label says whether the ride held or went)
//   skua, sleet, hit-*, second-wind    the hazard asked for really was reached
//   lift-off          the press registered (S.hold)
// Scenes that check nothing: title, climb-crest-dive, touchdown. No check looks at pixels: whether a thing LOOKS right is
// for the eye (the one exception is the mount-* count above, which says only that something of the mount is on the picture
// where the game puts it).
// A PAGE THAT THROWS IS A FAIL, whatever its pictures: every uncaught error the game's page throws while a sheet is made (from
// a timer, an event, a promise: the 'EXCEPTION ...' lines shot.js keeps in page.logs) is counted, the sheet's line says
// 'THE PAGE THREW N', and the last line is a FAIL that names those sheets and the count. Not counted: an error the page catches
// itself; anything said with console.error (the first five lines of the page's log are printed under the sheet, not judged);
// and an error thrown after the sheet's page has closed. A quick sheet's page is open for little more than a second: a test
// copy that threw once, 1.5 s after loading, was counted in mount-kite at both widths and in catch at 900 wide and missed
// by catch at 360 wide, in both runs made (each run was a FAIL). The mount-* sheets are open longest: ask for one of them
// as well when a slow throw is what you are looking for.
// PASS (exit 0): every sheet asked for was written with all its frames, every premise held and no page threw; the last line
// is 'LOOK: N sheets ...' and nothing after the seconds. Otherwise 'LOOK: ... FAIL: ...' (exit 1) naming the sheets and why:
// a sheet missing or short, a premise failed, a page threw.
//
// TO ADD A SCENE: add a row to SCENES. half = the crop's half-size in game units (30 shows the puffin, 60 a mount, 120+ the
// air ahead); zoom scales the tile (1 = native pixels); cols = tiles a row; ahead = shift the crop forward by that many units;
// frames() returns [label, page code] pairs: the code runs, then the frame is taken. A third item { half, zoom } gives one
// frame its own crop size, and a plain string starts a new row under that heading. In page code: go(n) = n steps of the
// careful pilot, each rendered every other step; raw(n) = n steps with no pilot (the title, a tumble); hold(n) = go(n) with
// every waiting ride and conch taken away first; need(ok, why) = the premise; crop(dx, dy) = from now on the crop is fixed
// to the screen, centred dx, dy from where the ride ended (uncrop() goes back to following the puffin); window.__note = text
// for the label; everything in kc-world.js (begin, arrive, FIND, k, S, V). seq(label, count, steps, code) makes `count`
// frames `steps` apart.
const fs = require('fs'), os = require('os'), path = require('path');
const { world, open, pool } = require(__dirname + '/kc-world.js');
const [file, outArg, ...asked] = process.argv.slice(2);
const seq = (label, count, steps, code) => Array.from({ length: count }, (_, i) => [`${label} +${(i + 1) * steps}`, code || `go(${steps})`]);
const START = `begin(222, { levels: 'all' }); go(150);`;
const BARE = `begin(222, { levels: 'none' }); go(150);`;
const ENDED = (cause) => `need(S.mode !== 'playing' && S.cause === '${cause}', 'the blow did not end the flight: mode ' + S.mode + ', cause ' + JSON.stringify(S.cause) + (S.ride ? ', riding ' + S.ride.kind : ''))`;
const LIVED = `need(S.mode === 'playing' && S.ghost > 0, 'the blow was not taken: mode ' + S.mode + ', ghost ' + S.ghost)`;
const REACH = (find) => `{ const at = arrive('${find}', 222, 45, 120); need(at.found, 'the script never reached ${find}'); }`;
// the same, on a flight with no ride aboard (see arriveBare below): what strikes next strikes the puffin itself
const REACH_BARE = (find) => `{ const at = arriveBare('${find}'); need(at.found, 'the script never reached ${find} with no ride aboard'); }`;
const WIND = `need(!window.__rode && S.mode === 'playing' && S.ghost > 0 && S.windLeft === window.__w0 - 1, 'the second wind did not take the blow: mode ' + S.mode + ', ghost ' + S.ghost + ', second winds ' + window.__w0 + ' -> ' + S.windLeft + (window.__rode ? ', and the puffin was riding ' + window.__rode : ''))`;
// where the crop sits while a mount leaves, in units from where the ride ended: [spent, knocked off]. Each mount goes
// its own way (the albatross, sea eagle and puffer up and behind by 100 to 200 units; the fish ahead and down), so the crop
// is worked out frame by frame in the page (leaving() below): a square round the puffin and the mount's own pixels, 340
// units a side at least. At 360 wide a fixed crop of 260 units lost the puffer in the last frames; this one cannot.
const WIDE = { half: 170, zoom: 0.5 };
const leaving = (kind, knocked) => { const word = (kind === 'flare' && knocked ? 'NOT IN PLAY: ' : '') + (knocked ? 'knocked off' : 'spent'), chk = `leaving('${kind}', ${knocked})`;
  return [[`${word} +0`, `S.aboard.length = 0; S.pickup = null; k.rideOver(${knocked}); ${chk}`, WIDE], ...Array.from({ length: 9 }, (_, i) => [`${word} +${(i + 1) * 8}`, `hold(8); ${chk}`, WIDE])]; };
const mount = (kind) => ({ half: 64, cols: 8, frames: () => [
  "arriving (with every upgrade the flight opens on the tailwind, and the stowaway waits aboard). The game's floating text is taken away in every frame after 'before'" + (kind === 'flock' ? '. THE TERNS fall in from behind the left edge over 0.5 to 0.8 s: frames 16 steps apart (other mounts: 3), cropped to hold every tern on the screen' : ''),
  ['before', `${START} window.__note = S.ride ? 'riding ' + S.ride.kind : ''`], [`${kind} taken +0`, `k.ride('${kind}'); go(0); riding('${kind}')`], ...seq(`${kind} taken`, 6, kind === 'flock' ? 16 : 3, `go(${kind === 'flock' ? 16 : 3}); riding('${kind}')`),
  "its time runs out: k.rideOver(false) with nothing waiting aboard, followed for 0.6 s (an exit lasts 0.85 s and fades over its second half). No floating text. The crop follows the puffin AND the leaving mount (340 units a side, or 'crop N u'). 'N px seen' = pixels that change when the frame is painted without the leaving mount, counted only near where the game puts the animal; the rest are 'px elsewhere'",
  ['riding', `go(40); riding('${kind}')`], ...leaving(kind, false),
  'knocked off: k.rideOver(true), followed for 0.6 s' + (kind === 'flare' ? '. NOT IN PLAY: nothing in the game can knock the sea eagle off (rideHit returns early for it), so no player sees this animation' : ''),
  ['riding again', `uncrop(); ${START} k.ride('${kind}'); go(60); riding('${kind}')`], ...leaving(kind, true)] });
const hit = (find, cause, st) => ({ half: 64, cols: 8, frames: () => [['before', `${REACH_BARE(find)} S.windLeft = 0;`], [`hit by ${cause} +0`, `k.crash('${cause}', ${st ? 'S.stacks.find((s) => !s.threaded)' : 'null'}); go(0); ${ENDED(cause)}`],
  ...seq(`hit by ${cause}`, 6, 2, 'raw(2)'), ...seq(`hit by ${cause} +12`, 8, 8, 'raw(8)')] });
// a sea eagle is flown into the heart of a swarm and its time runs out there; the crop follows the LEAVING MOUNT
const NEAR = { half: 80, zoom: 1 };
const overFlock = (night) => [
  `the sea eagle's time runs out inside a swarm, ${night ? 'at night (S.tod = 3.2)' : 'by day'}: the crop follows the leaving mount (the game's pop text is taken away so it cannot cover it). The swarm's birds and markings should be drawn OVER the mount`,
  ['riding, in the swarm', `uncrop(); intoSwarm(${night})`, NEAR], ['spent +0', `S.aboard.length = 0; S.pickup = null; k.rideOver(false); overLeg(true)`, NEAR],
  ...[2, 4, 6, 8, 12, 16, 20, 24, 32, 40].map((n, i, a) => [`spent +${n}`, `hold(${n - (i ? a[i - 1] : 0)}); overLeg(false)`, NEAR])];
const SCENES = {
  'title': { half: 30, cols: 8, frames: () => [['title', 'raw(1)'], ...seq('title', 15, 12, 'raw(12)')] },
  'lift-off': { half: 30, cols: 8, frames: () => [['run', `begin(222, { levels: 'none' }); raw(40)`], ['press +0', `k.down('t'); raw(0); need(S.hold, 'the press did not register')`], ...seq('press', 6, 2, 'raw(2)'), ...seq('press +12', 8, 6, 'raw(6)')] },
  'climb-crest-dive': { half: 30, cols: 8, frames: () => [['climb', `begin(222, { levels: 'none' }); raw(40); k.down('t'); raw(50)`], ['let go +0', `k.up('t'); raw(0)`], ...seq('let go', 14, 6, 'raw(6)')] },
  'touchdown': { half: 30, cols: 8, frames: () => [['falling', `begin(222, { levels: 'none' }); raw(40); k.down('t'); raw(40); k.up('t'); let n = 0; while (!S.bird.skim && n++ < 900) raw(1); const at = n; begin(222, { levels: 'none' }); raw(40); k.down('t'); raw(40); k.up('t'); raw(Math.max(0, at - 16))`],
    ...seq('falling', 7, 2, 'raw(2)'), ...seq('down', 8, 3, 'raw(3)')] },
  'crash': { half: 64, cols: 8, frames: () => [['before', BARE], ['crash +0', `k.crash('skein', null); raw(0); ${ENDED('skein')}`], ...seq('crash', 6, 3, 'raw(3)'), ...seq('crash +18', 8, 24, 'raw(24)')] },
  'second-wind': { half: 64, cols: 8, frames: () => [['before', `${REACH_BARE('skein')} window.__w0 = S.windLeft; window.__rode = S.ride ? S.ride.kind : ''; need(S.windLeft > 0, 'there is no second wind to spend')`], ['struck +0', `k.crash('skein', S.stacks.find((s) => !s.threaded)); go(0); ${WIND}`], ...seq('struck', 6, 2), ...seq('struck +12', 8, 8)] },
  'catch': { half: 48, cols: 8, frames: () => [['before', `begin(222, { levels: 'all', startAt: 45 }); let n = 0, f = S.foam; while (S.foam === f && S.mode === 'playing' && n < 4000) { pilot(); n++; } const at = n; begin(222, { levels: 'all', startAt: 45 }); for (let i = 0; i < at - 130; i++) pilot(); go(120); window.__f0 = S.foam;`],
    ...seq('to the catch', 5, 2), ...seq('caught', 10, 3, `go(3); need(S.foam > __f0, 'no fish was caught: S.foam is still ' + S.foam)`)] },
  'mount-kite': mount('kite'), 'mount-float': mount('float'), 'mount-flare': mount('flare'), 'mount-bubble': mount('bubble'), 'mount-flock': mount('flock'), 'mount-cloud': mount('cloud'),
  'mount-leaves-over-flock': { half: 80, cols: 6, frames: () => [...overFlock(false), ...overFlock(true)] },
  'hit-flock': hit('skein', 'skein', true), 'hit-skua': hit('skua3', 'skua', false), 'hit-sleet': hit('sleetSweep', 'sleet', false),
  'hit-sea': { half: 64, cols: 8, frames: () => [['before', BARE], ['hit the sea +0', `k.crash('sea', null); raw(0); ${ENDED('sea')}`], ...seq('hit the sea', 6, 2, 'raw(2)'), ...seq('hit the sea +12', 8, 8, 'raw(8)')] },
  'hit-on-mount': { half: 64, cols: 8, frames: () => [['riding', `${REACH('skein')} k.ride('kite'); go(30)`], ['hit +0', `k.crash('skein', S.stacks.find((s) => !s.threaded)); go(0); ${LIVED}; window.__note = S.ride ? 'the ride held' : 'the ride went'`], ...seq('hit', 6, 2), ...seq('hit +12', 8, 8)] },
  'skua': { half: 150, zoom: 0.5, cols: 4, ahead: 90, frames: () => [['warning', REACH('skua1')], ...seq('skua', 15, 14).map(([l, c]) => [l, c + `; window.__note = 'state ' + S.skuas.map((q) => q.state).join('')`])] },
  'sleet': { half: 150, zoom: 0.5, cols: 4, ahead: 90, frames: () => [['warned', REACH('sleetWarn')], ...seq('sleet', 15, 14).map(([l, c]) => [l, c + `; window.__note = S.sleet.filter((q) => !q.done).map((q) => (q.hot ? 'sweeping' : q.cold ? 'warned' : 'laid')).join(' ')`])] },
};
if (process.env.LIST) { console.log(Object.keys(SCENES).join('\n')); process.exit(0); }
if (!file || !outArg) { console.error('usage: node look.js <html> <outdir> [scene ...]     (LIST=1 node look.js  prints the scenes)'); process.exit(2); }
const names = asked.length ? asked : Object.keys(SCENES), unknown = names.filter((n) => !SCENES[n]);
if (unknown.length) { console.error('no such scene: ' + unknown.join(', ') + '\nscenes: ' + Object.keys(SCENES).join(', ')); process.exit(1); }
const out = path.resolve(outArg), CALM = !!process.env.CALM, widths = (process.env.WIDTHS || '360,900').split(',').map(Number).filter(Boolean), JOBS = +process.env.JOBS || 4;
const LIB = `(() => {
  window.go = (n) => { for (let i = 0; i < n; i++) { if (S.mode === 'playing') tick(true); else raw(1); } };
  let rawN = 0; window.raw = (n) => { for (let i = 0; i < n; i++) { k.step(1); if (++rawN % 2) k.render(); } };
  window.hold = (n) => { for (let i = 0; i < n; i++) { S.aboard.length = 0; S.pickup = null; go(1); } };
  window.__bad = []; window.need = (ok, why) => { if (!ok && __bad.indexOf(why) < 0) __bad.push(why); };
  // arrive(find, 222, 45, 120) for a blow that must land on the PUFFIN: with every upgrade a stowaway ride boards after the
  // tailwind and would take the blow instead, so it is put ashore at take-off, every conch is taken off the course, and the
  // moment is not counted as reached while any ride (the opening tailwind) is still on.
  window.arriveBare = (find) => { let sd = 222, n = 0, tries = 0; const start = () => { begin(sd, { levels: 'all', startAt: 45 }); S.aboard.length = 0; }, bare = (paint) => { S.aboard.length = 0; S.pickup = null; if (paint) tick(true); else pilot(); };
    start(); while (!(S.mode === 'playing' && n > 240 && !S.ride && FIND[find]())) { if (S.mode !== 'playing' || n > 30000) { if (++tries > 8) return { found: false }; sd++; start(); n = 0; continue; } bare(false); n++; }
    start(); for (let i = 0; i < n - 120; i++) bare(false); for (let i = 0; i < 120; i++) bare(true);
    return { found: S.mode === 'playing' && !S.ride && FIND[find](), seed: sd, steps: n }; };
  window.__crop = null; window.uncrop = () => { __crop = null; };
  window.crop = (dx, dy) => { __crop = { x: V.birdX + S.bird.xOff + dx, y: k.gone.y + dy }; };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!k.hooks.calm;
  // THE TERNS fall in from behind the left edge of the screen, one after another: a frame that shows them riding is cropped to hold the puffin and every tern whose centre is on the screen
  const ternCrop = () => { const b = S.bird, px = V.birdX + b.xOff, py = b.y, N = k.gone.tx.length; let bx0 = px - 34, bx1 = px + 34, by0 = py - 34, by1 = py + 34, on = 0;
    for (let i = 0; i < N; i++) { const p = k.ternAt(i, S.ride, px, py, still), tx = p[0], ty = p[1]; if (tx < 0 || tx > V.W || ty < 0 || ty > V.H) continue; on++; bx0 = Math.min(bx0, tx - 14); bx1 = Math.max(bx1, tx + 14); by0 = Math.min(by0, ty - 14); by1 = Math.max(by1, ty + 14); }
    const half = Math.min(Math.max(64, Math.ceil(Math.max(bx1 - bx0, by1 - by0) / 2)), Math.max(V.W, V.H) / 2);
    __crop = { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2, half }; window.__note = on + ' of ' + N + ' terns on the screen' + (half > 64 ? ', crop ' + Math.round(2 * half) + ' u' : ''); };
  window.riding = (kind) => { S.pops.length = 0; const ok = !!S.ride && S.ride.kind === kind; need(ok, 'the puffin is not riding ' + kind + ' (it rides ' + (S.ride ? S.ride.kind : 'nothing') + ')'); if (ok && kind === 'flock' && k.ternAt) ternCrop(); };
  // a leaving frame: is what the label says really what the game is drawing?
  window.leaving = (kind, knocked) => { const g = k.gone, a = S.t - g.at;
    need(!S.ride, 'a ride is aboard (' + (S.ride && S.ride.kind) + '): this frame shows the NEXT mount being taken, not ' + kind + ' leaving');
    need(S.mode === 'playing', 'the flight is over (' + S.mode + ')');
    S.pops.length = 0;                                // the game's floating text ('The puffer drifts off') is taken away: it was drawn over the mount
    if (still) { need(g.kind === '', 'reduced motion draws no leaving mount, yet k.gone.kind is ' + JSON.stringify(g.kind)); window.__note = 'no exit drawn'; __crop = { x: V.birdX + S.bird.xOff, y: S.bird.y, half: 0 }; return; }
    if (kind === 'bubble') {                          // the game's own end of the fish: under the sea, or 0.6 s after a knock
      const fy = g.y + 17 + (knocked ? -80 * a + 450 * a * a : (Math.min(g.vy, 0) * 0.5 - 150) * a + 750 * a * a), over = fy > V.seaY + 30 || (knocked && a > 0.599);
      if (!over) need(g.kind === kind, 'k.gone.kind is ' + JSON.stringify(g.kind) + ' while the fish should still be in the air');
      window.__note = a.toFixed(2) + ' s' + (over ? (fy > V.seaY + 30 ? ', gone under' : ', faded out') : ''); seen(kind, a, over); return; }
    need(g.kind === kind, 'k.gone.kind is ' + JSON.stringify(g.kind) + ', not ' + JSON.stringify(kind) + ': the leaving mount is not being drawn');
    window.__note = a.toFixed(2) + ' s' + (kind === 'kite' || kind === 'flare' || kind === 'float' ? ', alpha ' + Math.max(0, Math.min(1, 2 - a / k.exitT * 2)).toFixed(2) : ''); seen(kind, a, false); };
  // Where the game's own geometry puts the leaving mount's centre, in screen units: [x, lowest y, highest y] for each part.
  // The albatross, sea eagle and puffer come from the game's own exitAt(); the fish, the pelican and the terns are COPIED
  // from paintGone (a tern's rise has a hashed part the tool cannot read, so it is given both ends of it).
  const mountAt = (kind, g, a) => { const x = V.birdX + S.bird.xOff, hit = g.knocked;
    if (kind === 'kite' || kind === 'flare' || kind === 'float') { if (!k.exitAt) return [[x, g.y, g.y]]; const o = k.exitAt(kind, hit, x, g.y, a); return [[o[0], o[1], o[1]]]; }
    if (kind === 'bubble') { const y = g.y + 17 + (hit ? -80 * a + 450 * a * a : (Math.min(g.vy, 0) * 0.5 - 150) * a + 750 * a * a); return [[x - 2 + (hit ? -240 * a : 170 * a), y, y]]; }
    if (kind === 'cloud') { const y = g.y + g.lift + (hit ? -110 * a : 50 * a + 90 * a * a); return [[x - 6 - (hit ? 250 : 130) * a, y, y]]; }
    const pts = []; for (let i = 0; i < g.tx.length; i++) { const dx = g.tx[i] - V.birdX, dy = g.ty[i] - g.y, d = Math.hypot(dx, dy) || 1, ai = Math.max(0, a - (hit ? 0 : i * 0.035)), vx = hit ? dx / d * 250 - 60 : (i & 1 ? -80 : -230);
      const y1 = g.ty[i] + (hit ? dy / d * 250 - 40 : -150) * ai - (hit ? 0 : 160 * ai * ai), y0 = hit ? y1 : y1 - 120 * ai; pts.push([g.tx[i] + vx * ai, y0, y1]); }
    return pts; };
  // the crop a tile is cut from, in canvas pixels: the scene's own half-size, or the crop's own when it has one
  const cropRect = (half, ahead) => { const u = cv.width / V.W, b = S.bird, h = (__crop && __crop.half) || half, fit = (v, max) => (2 * h > max ? max / 2 : Math.max(h, Math.min(max - h, v)));
    return { x: (__crop ? fit(__crop.x, V.W) : V.birdX + b.xOff + ahead) * u - h * u, y: (fit(__crop ? __crop.y : b.y, V.H) - h) * u, s: 2 * h * u, h }; };
  const paintAll = () => { reseed(4242); k.render(); return new Uint32Array(cx.getImageData(0, 0, cv.width, cv.height).data.buffer); };
  // NEARBY: how far from the mount's centre (units) a differing pixel may be and still count as the animal: the furthest pixel of the real drawing (measured with FAR=1: 86, 77, 56, 32, 60, 18) and a little more
  const HALF = 170, SEEN = 40, NEARBY = { kite: 90, flare: 80, cloud: 60, float: 35, bubble: 64, flock: 20 }, FAR = ${process.env.FAR ? 'true' : 'false'};
  let __frame = null, __kept = false;                // a leaving frame keeps its first paint: the tile is cut from that, not from a later paint
  // the spent puffer's string of bubbles, COPIED from the game's exitPaint: [x, y, reach] of each ring on show (its radius, half its line, and 2 units more)
  const bubblesAt = (g, a) => { const rings = [], x = V.birdX + S.bird.xOff; if (g.knocked || !k.exitAt) return rings;
    for (let i = 0; i < 5; i++) { const ti = 0.03 + i * 0.1, d = a - ti; if (d <= 0 || d >= 0.5) continue; const m = k.exitAt('float', false, x, g.y, ti); rings.push([m[0] + 16 * m[3] - 46 * d, m[1] + 4 - 30 * d, 1.8 + (i % 3) * 0.8 + 4 * d + 0.8 + 2]); }
    return rings; };
  // a leaving frame, by pixels: is the ANIMAL the record speaks of on the picture, where the game's own geometry puts it, and inside the crop?
  const seen = (kind, a, over) => { const g = k.gone, u = cv.width / V.W, b = S.bird, px = V.birdX + b.xOff, py = b.y, w = cv.width, h = cv.height;
    const A = paintAll(), rec = g.kind;                // THE FRAME as the game paints it (a paint may itself end the record). The tile is cut from this paint, kept in __frame
    if (!__frame) __frame = document.createElement('canvas'); __frame.width = w; __frame.height = h; __frame.getContext('2d').drawImage(cv, 0, 0); __kept = true;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, big = 0, drift = 0, far = 0; const at = [], near = [], R = NEARBY[kind];
    const pts = rec ? mountAt(kind, g, a) : [], rings = rec && kind === 'float' ? bubblesAt(g, a) : [];
    if (rec) { const fx = S.fx || {}, tail = fx.tail; let A1, B, A2; fx.tail = 0;                 // THE COUNTING PAINTS are made with the tail feathers put away: their fan eases on every PAINT, so two paints of one frame differed behind the puffin
      try { A1 = paintAll(); g.kind = ''; B = paintAll(); g.kind = rec; A2 = paintAll(); } finally { g.kind = rec; fx.tail = tail; }   // as it is, with the record cleared (for that paint only), and as it is once more: the tool's check on itself
      for (let i = 0, y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const p = A1[i], q = B[i]; if (p !== A2[i]) drift++; if (p === q) continue;
        at.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const ux = (x + 0.5) / u, uy = (y + 0.5) / u; let d = 1e9, ring = false;
        for (const c of pts) { const dy = uy < c[1] ? c[1] - uy : uy > c[2] ? uy - c[2] : 0, dd = Math.hypot(ux - c[0], dy); if (dd < d) d = dd; }
        for (const r of rings) if (Math.hypot(ux - r[0], uy - r[1]) <= r[2]) { ring = true; break; }
        if (!ring && d > far) far = d;
        if (ring || d > R) { near.push(0); continue; }                                           // drawn, but not where the animal is: 'elsewhere'
        near.push(1);
        if (Math.max(Math.abs((p & 255) - (q & 255)), Math.abs((p >>> 8 & 255) - (q >>> 8 & 255)), Math.abs((p >>> 16 & 255) - (q >>> 16 & 255))) >= 32) big++; } }
    let bx0 = px - 34, bx1 = px + 34, by0 = py - 34, by1 = py + 34;                        // the puffin stays in the picture
    if (at.length) { bx0 = Math.min(bx0, x0 / u - 8); bx1 = Math.max(bx1, (x1 + 1) / u + 8); by0 = Math.min(by0, y0 / u - 8); by1 = Math.max(by1, (y1 + 1) / u + 8); }   // and so does every differing pixel, the animal's or not
    const half = Math.min(Math.max(HALF, Math.ceil(Math.max(bx1 - bx0, by1 - by0) / 2)), Math.max(V.W, V.H) / 2);
    __crop = { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2, half };
    const r = cropRect(half, 0), cx0 = Math.floor(r.x), cy0 = Math.floor(r.y), cx1 = Math.ceil(r.x + r.s), cy1 = Math.ceil(r.y + r.s); let n = 0, m = 0;
    for (let j = 0; j < at.length; j++) { const i = at[j], x = i % w, y = (i - x) / w; if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) { if (near[j]) n++; else m++; } }
    const cut = at.length - n - m, wide = half > HALF ? ', crop ' + Math.round(2 * half) + ' u' : '', t = window.__note;
    const more = (m ? ', ' + m + ' px elsewhere' : '') + (FAR && rec ? ', furthest ' + Math.round(far) + ' u' : '');
    window.__seen = { n, elsewhere: m, onScreen: at.length, faintOnes: n - big, drift, far: Math.round(far) };
    if (!rec) { window.__note = t + (over ? '' : ', no record') + wide; return; }           // nothing is said to be drawn: the fish's own end (leaving() has judged the record)
    const sea = kind === 'bubble' ? V.seaY : V.H, off = pts.every((p) => p[0] < 0 || p[0] > V.W || p[2] < 0 || p[1] > sea), under = kind === 'bubble' && pts[0][1] > V.seaY;
    if (drift) need(false, 'two paints of this frame differ by ' + drift + ' pixels even with the tail feathers put away: something else in this build moves on with every paint, so no count on this tile is to be believed');
    if (cut > 0) need(false, 'the crop cuts what is drawn: ' + cut + ' of the ' + at.length + ' differing pixels on the screen are outside the tile');
    const aside = m ? '; ' + m + ' more pixels change elsewhere in the crop' + (kind === 'float' ? ' (the string of bubbles is always counted there)' : '') + ": something is drawn, but not where the game's own geometry puts the animal" : '';
    if (n >= SEEN) window.__note = n + ' px seen' + (big < SEEN ? ' (faint)' : '') + more + ', ' + t + (off ? ', centre off screen' : '') + wide;
    else if (over) window.__note = n + ' px' + more + ', ' + t + wide;                       // the game's own end of the fish
    else if (off && a < 0.05) { window.__flag = 'NOT VISIBLE'; window.__note = n + ' px' + more + ', ' + t + wide;   // off the screen is no excuse in the first leaving frame
      need(false, 'NOT VISIBLE: the mount has only just left (' + a.toFixed(2) + ' s) and the game already puts its centre off the screen, a step after it was under the puffin; painting the frame without it changes only ' + n + ' pixels within ' + R + ' units of that centre' + aside); }
    else if (off) window.__note = (under ? 'under the sea' : 'off screen') + ' (' + n + ' px)' + more + ', ' + t + wide;
    else { window.__flag = 'NOT VISIBLE'; window.__note = n + ' px' + more + ', ' + t + wide;
      need(false, 'NOT VISIBLE: the record says a ' + kind + ' is leaving and the game puts its centre on the screen, yet painting the frame without it changes only ' + n + ' pixels within ' + R + ' units of that centre (40 would be a wingtip)' + aside); } };
  // mount-leaves-over-flock: fly the sea eagle at the swarm's heart, and stop with the puffin there
  const swarmAhead = () => { const wx = S.camX + V.birdX; return S.stacks.find((q) => !q.threaded && q.form === 'swarm' && q.x - wx > 180 && q.x - wx < 700); };
  window.intoSwarm = (night) => {                     // found on a flight of its own (as arrive() does), then flown again with the last 120 steps painted
    let n = 0; begin(232, { levels: 'all', startAt: 45 }); while (S.mode === 'playing' && n < 30000 && !(n > 240 && swarmAhead())) { pilot(); n++; }
    begin(232, { levels: 'all', startAt: 45 }); for (let i = 0; i < n - 120; i++) pilot(); for (let i = 0; i < 120; i++) tick(true);
    const st = window.__leg = swarmAhead(); need(S.mode === 'playing' && !!st, 'the script never came to a swarm 180 to 700 units ahead'); if (!st) return;
    if (night) S.tod = 3.2; S.aboard.length = 0; S.pickup = null; k.ride('flare');
    for (let i = 0; i < 900 && S.mode === 'playing'; i++) { const c = k.legAt(st, S.camX + V.birdX); if (S.camX + V.birdX >= c[0]) break;
      if (S.bird.y + S.bird.vy * 0.1 > c[1]) k.down('pilot'); else k.up('pilot'); S.aboard.length = 0; S.pickup = null; reseed(7000 + i); k.step(1); if (i % 2) { reseed(8000 + i); k.render(); } }
    unhold(); riding('flare'); __crop = { x: V.birdX + S.bird.xOff, y: S.bird.y }; };
  window.overLeg = (first) => { const g = k.gone, a = S.t - g.at, st = __leg; S.pops.length = 0;
    need(!S.ride, 'a ride is aboard (' + (S.ride && S.ride.kind) + ')'); need(S.mode === 'playing', 'the flight is over (' + S.mode + ')');
    if (still) { need(g.kind === '', 'reduced motion draws no leaving mount, yet k.gone.kind is ' + JSON.stringify(g.kind)); window.__note = 'no exit drawn'; return; }
    need(g.kind === 'flare', 'k.gone.kind is ' + JSON.stringify(g.kind) + ", not 'flare': the leaving sea eagle is not being drawn");
    const c = k.legAt(st, S.camX + V.birdX), o = k.exitAt('flare', false, V.birdX + S.bird.xOff, g.y, a), mx = o[0], my = o[1]; let d = 1e9;
    for (let i = 0; i < c.length; i += 3) d = Math.min(d, Math.hypot(mx - (c[i] - S.camX), my - c[i + 1]) - c[i + 2]);
    if (first) need(d < 0, 'the ride did not end inside the swarm: the mount is ' + d.toFixed(0) + ' units outside its circle');
    __crop = { x: mx, y: my }; window.__note = a.toFixed(2) + ' s, mount ' + Math.abs(d).toFixed(0) + (d < 0 ? ' u inside the swarm' : ' u outside it'); };
  window.tile = (half, zoom, ahead) => { let cv0 = cv; if (__kept) { cv0 = __frame; __kept = false; } else { reseed(4242); k.render(); } const u = cv.width / V.W, r = cropRect(half, ahead), x = r.x, y = r.y, s = r.s;   // a crop with a half-size of its own is drawn to the same tile: it shows more, smaller
    const t = document.createElement('canvas'); t.width = t.height = Math.round(2 * half * u * zoom); const c = t.getContext('2d'); c.fillStyle = '#222'; c.fillRect(0, 0, t.width, t.height); c.drawImage(cv0, x, y, s, s, 0, 0, t.width, t.height); return t.toDataURL('image/png'); };
  return 'lib';
})()`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// one sheet: a world of its own, its frames, and a page of them photographed
async function sheet(name, W, tmp) {
  const sc = SCENES[name], items = [], bad = []; let frames = 0, u = 2, logs = [], threw = 0;
  const page = await world(file, { width: W, height: 640, scale: 2, reduce: CALM });
  try {
    await page.eval(LIB); u = await page.eval('cv.width / V.W');
    for (const fr of sc.frames()) {
      if (typeof fr === 'string') { items.push({ head: fr }); continue; }
      const [label, code, own] = fr, half = (own && own.half) || sc.half, zoom = (own && own.zoom) || sc.zoom || 1;
      const got = JSON.parse(await page.eval(`(() => { window.__note = ''; window.__flag = ''; __bad.length = 0; ${code}; return JSON.stringify({ note: window.__note + (S.mode === 'playing' || S.mode === 'ready' ? '' : ' [' + S.mode + ']'), bad: __bad.slice(), flag: window.__flag }); })()`));
      for (const b of got.bad) bad.push(`frame ${frames + 1} '${label}': ${b}`);
      items.push({ label: label + (got.note ? ' ' + got.note : ''), bad: got.bad.length > 0, flag: got.flag || '', size: Math.round(2 * half * u * zoom), url: await page.pull(`tile(${half}, ${zoom}, ${sc.ahead || 0})`) }); frames++;
    }
    logs = page.logs.slice(0, 5); threw = page.logs.filter((l) => String(l).startsWith('EXCEPTION')).length;   // every uncaught error the game's page threw while this sheet was made (shot.js keeps them as 'EXCEPTION ...')
  } finally { await page.close(); }
  // lay the tiles out: `cols` of the scene's own size to a row; a heading starts a new row
  const base = Math.round(2 * sc.half * u * (sc.zoom || 1)), cols = sc.cols || 8, width = Math.max(cols * (base + 4) + 8, ...items.filter((t) => t.size).map((t) => t.size + 8));
  let x = 4, y = 26, rowH = 0, html = '';
  for (const t of items) {
    if (t.head !== undefined) { if (rowH) { y += rowH + 18; rowH = 0; } x = 4; html += `<div style="position:absolute;left:6px;top:${y}px;height:14px;white-space:nowrap;color:#fd6">${esc(t.head)}</div>`; y += 16; continue; }
    if (x > 4 && x + t.size + 4 > width) { y += rowH + 18; x = 4; rowH = 0; }
    html += `<img src="${t.url}" width="${t.size}" height="${t.size}" style="position:absolute;left:${x}px;top:${y}px"><div style="position:absolute;left:${x}px;top:${y + t.size}px;width:${t.size}px;height:14px;overflow:hidden;white-space:nowrap${t.bad ? ';color:#f55' : ''}">${esc((t.flag ? t.flag + ' ' : t.bad ? 'PREMISE FAILED ' : '') + t.label)}</div>`;
    x += t.size + 4; rowH = Math.max(rowH, t.size);
  }
  const height = y + (rowH ? rowH + 18 : 0) + 4;
  const title = `${name}, ${W} wide, ${CALM ? 'reduced motion' : 'lively'}: ${path.basename(file)}` + (bad.length ? `   PREMISE FAILED in ${bad.length} frame(s): ${bad[0]}` : '');
  const f = path.join(tmp, `${name}-${W}.html`), png = path.join(out, `${name}-${W}${CALM ? '-calm' : ''}.png`);
  fs.writeFileSync(f, `<body style="margin:0;background:#222;font:11px/14px monospace;color:#fff"><div style="padding:4px 6px;white-space:nowrap${bad.length ? ';background:#a00' : ''}">${esc(title)}</div>${html}</body>`);
  const p = await open(f, { width, height, scale: 1 });
  try { await p.shot(png); } finally { await p.close(); }
  return { name, W, png, frames, bad, logs, threw, said: items.map((t) => (t.head !== undefined ? '  -- ' + t.head : (t.flag ? t.flag + ' ' : t.bad ? 'PREMISE FAILED ' : '') + t.label)) };
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'look-')), t0 = Date.now(); let all = [];
  try { all = await pool(widths.flatMap((W) => names.map((name) => () => sheet(name, W, tmp))), JOBS); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  for (const s of all) { console.log(`sheet ${s.png}   ${s.frames} frames${s.bad.length ? '   PREMISE FAILED' : ''}${s.threw ? '   THE PAGE THREW ' + s.threw + ' uncaught error' + (s.threw > 1 ? 's' : '') : ''}`); for (const b of s.bad) console.log('    ' + b); if (process.env.LABELS) for (const l of s.said) console.log('      ' + l); if (s.logs.length) console.log('    page log: ' + s.logs.join(' | ')); }
  const short = all.filter((s) => s.frames < 8 || fs.statSync(s.png).size <= 2000), failed = all.filter((s) => s.bad.length), thrown = all.filter((s) => s.threw);
  const ok = all.length === names.length * widths.length && !short.length && !failed.length && !thrown.length;
  console.log(`LOOK: ${all.length} sheets in ${out}, ${CALM ? 'reduced motion' : 'lively'}, ${((Date.now() - t0) / 1000).toFixed(1)} s` + (ok ? '' : '   FAIL:' + (short.length || all.length !== names.length * widths.length ? ' a sheet is missing or short;' : '') + (failed.length ? ' the premise failed in ' + failed.map((s) => path.basename(s.png)).join(', ') + (thrown.length ? ';' : '') : '') + (thrown.length ? ' the page threw ' + thrown.reduce((n, s) => n + s.threw, 0) + ' uncaught error(s) while these were made: ' + thrown.map((s) => path.basename(s.png) + ' (' + s.threw + ')').join(', ') + ' (a page that throws is not the game: its pictures are not to be judged)' : '')));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); console.log('LOOK: FAIL (' + e.message + ')'); process.exit(1); });
