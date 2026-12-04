# Keyhole Coast

A hold-to-fly endless runner in a single HTML file. A puffin runs along the sea; you hold to fly and let go to drop back to the water.

**Play it:** https://lukasmadams11.github.io/keyhole-coast/

## How to play

- **Hold** (mouse, touch or Space) to fly. **Let go** to fall back to the sea and run.
- **Dodge** what floats in your way: lines of seabirds at every angle, pairs to squeeze between, lines that wheel, and swarms of starlings that swell and shrink. They come in bursts with breathers between.
- **Skuas** hunt you in the breathers. A skua's head appears at the right edge and follows your height, locks, then streaks across. Step aside after the lock.
- **Squalls** bring sleet: marked lanes of the sky are swept after a warning, so be in a clean lane.
- **Catch the silver fish.** They are the currency for the shop: upgrades, stores and things to wear.
- **Conch shells** call a friend to ride: an albatross, a puffer fish, a sea eagle, a flying fish, a tern flock or a pelican. Each flies differently, and takes a knock for you.
- **Distance is the score.** Three missions are always on the go.
- "Reset progress" on the title screen wipes the save (it asks twice).

## What is in here

- `index.html` is the whole game: markup, styles, script, drawing, sound effects and the soundtrack. There is no build step, nothing to install and no asset file: the art is drawn in canvas code and the music is synthesised in the browser. The one thing the page fetches is its typefaces (Caprasimo, DM Mono and Schibsted Grotesk, from Google Fonts); each has a system font to fall back on.
- `tools/` holds headless tests that run in Node against the HTML file:

  | Command | What it checks |
  |---|---|
  | `node tools/check.js index.html` | syntax, no name declared twice, smoke flights, the shop |
  | `node tools/traces.js index.html` | 30 recorded flights still come out exactly the same |
  | `node tools/gate.js before.html after.html` | a change meant to touch only drawing or sound left 180 recorded flights identical, six ways |
  | `node tools/course-pilot.js index.html` | a perfect autopilot is never forced into a hit |
  | `node tools/human-pilots.js index.html 40` | how long pilots that fly like people last |
  | `node tools/feel-logic.js index.html` | the readouts, the bank, missions, mounts on the water, the crash |
  | `node tools/reset-logic.js index.html` | saves and the reset button |
  | `node tools/sleet-logic.js index.html` | the sleet bands |
  | `node tools/mounts-a.js index.html`, `node tools/mounts-b.js index.html` | each mount can follow the course |
  | `node tools/upgrades-logic.js index.html` | every upgrade and store does what its text says |
  | `node tools/scores-logic.js index.html` | the best-flights list, Home and End flight |
  | `node tools/characters-logic.js index.html` | the characters in the scene change nothing in a flight |

  Picture checks, for a change that is meant to touch only how the game looks. They fly two builds to the same moments in a headless Chromium and compare pixels:

  | Command | What it checks |
  |---|---|
  | `node tools/calm-parity.js before.html after.html` | under reduced motion every canvas is pixel for pixel what it was (5,672 moments at four screen widths) |
  | `node tools/hazard-footprint.js before.html after.html` | nothing new hides, covers or recolours a flock, a skua or the sleet, and nothing new is drawn in the lane ahead (828 pictures at three widths, each also under other random numbers and other beats of the music) |
  | `node tools/frame-profile.js before.html after.html` | a frame costs no more to draw than it did, with the cost split by painter |
  | `node tools/look.js index.html out/` | contact sheets of every animation (take-off, crash, each mount arriving and leaving, each hazard) to judge motion by eye |
  | `node tools/controls.js index.html` | the picture checks still catch deliberately damaged copies of the game (a hazard one shade off, a mark in the lane ahead, a veil over the canvas and so on), and still miss the few things they are known to miss |
  | `node tools/shot-selftest.js index.html` | the browser driver gives the same picture every time and leaves nothing running |
  | `node tools/scene3.js index.html out/` | whole pictures of the scene at four hours of the day by four kinds of weather, to judge light and weather by eye |
  | `node tools/ab3.js index.html` | what the light and weather cost a frame, switched on against switched off |

  Interface checks, for a change that is meant to touch only how the page round the canvas moves (panels, buttons, readouts). They put the page on a clock of their own, so a moment in an animation can be asked for by name:

  | Command | What it checks |
  |---|---|
  | `node tools/ui4-look.js index.html out/` | contact sheets of the interface in motion: every panel arriving and leaving, the flight-over card being written, buttons under a real pointer, each readout reacting |
  | `node tools/ui4-rest.js before.html after.html` | once every animation has ended, every screen is pixel for pixel what it was (26 screens at six window sizes, light and dark, three of them screens left and come back to) |
  | `node tools/ui4-input.js before.html after.html` | nothing changed WHEN anything works: the same real clicks and keys at the same moments give the same account from both builds (panels just arrived, panels just gone, the keyboard, presses, hovers). On this build it names 7 acts of 3,242 (2 of 832 with `QUICK=1`), all known and all of one family: a second click within 70 ms of the click that opened or closed a drawer, aimed where a button stood before that change. In that first moment the new panel's buttons are not where the old sliding ones were, so such a click now lands on a price button or on the shop's Done where it fell just short before, and no longer brushes the card's Missions button on its way up. So its last line on this build reads `UI4 INPUT FAIL`; the tool's header lists the seven |
  | `node tools/ui4-envelope.js before.html after.html` | while a panel arrives, every button covers all of its resting place that the old build's button covered at that moment, and is never further from it or on the other side of it (so a click that landed on a button before still lands) |
  | `node tools/ui4-box.js before.html after.html` | every button's own box moves exactly as it did, frame by frame, under hover, press, release, click and drag (so a press lands or is lost exactly where and when it did before) |
  | `node tools/ui4-smoke.js index.html` | a real session under the game's own loop and clock: clicks and keys through every screen, nothing thrown, nothing left behind |
  | `node tools/calls4-probe.js before.html after.html` | the floating calls hide no pixel of a flock or a skua (under sleet, no more than they did), and painting a frame twice changes no more pixels than it did before |
  | `node tools/ab4.js index.html`, `node tools/cost4.js index.html` | what the floating calls cost a frame, and what the interface costs the main thread in flight, switched on against switched off |

  Most tools' headers say what they do not see. `tools/ui4.js` is the interface checks' test world (the page's clock, timers and animations held and moved by the tool). `tools/shot.js` drives the headless Chromium (it looks for the headless shell that one Playwright release puts in an Apple-silicon Mac's cache; set `CHROME_BIN` to use any other), and `tools/kc-world.js` is the pinned world the picture checks share: no frame loop of the page's own, seeded random numbers, a still clock.

  Where a command takes `before.html` and `after.html`, `before.html` is the game from the commit before the change being checked (`git show <commit>:index.html > before.html`). For the interface checks that is the commit before the interface pass, "Polish pass 3: light and weather": its test hooks already export the page's own writers, which those checks call. `hazard-footprint.js` in its default form lets a change through only on pixels the puffin or its mount already drew on, so it is the check for a pass that leaves the rest of the scene alone. Passes 3 and 4 change the scene on purpose (the light and the weather; the floating calls), and against the commit before them it reports that, as it should; `gate.js` and `calm-parity.js` pass for both.

  A few measuring probes from the making of the passes are kept beside the checks: `tools/mountbox.js` (how far each mount's drawing reaches from the puffin), `tools/calls-geo.js` (where the floating calls are really drawn), `tools/anim-probe.js` (a census of everything that moves on the page), `tools/ui4-probe6.js` (how far each readout's reaction reaches outside its resting place) and `tools/abcalls.js` (what the calls' painter costs against variants of itself). Each one's header says what it prints.

## Run it locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Notes

- Everything in it is original: the creatures, the hazards, the mounts, and the soundtrack ("Leviathan Skip": a guitar wall, low brass, a string ostinato, big drums and a choir, all synthesised in the page).
- The game was built with Claude Code. It has been flown mostly by autopilots so far; the sounds and the difficulty have had little tuning by ear and hand.
