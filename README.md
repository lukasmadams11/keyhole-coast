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

- `index.html` is the whole game: markup, styles, script, drawing, sound effects and the soundtrack. There is no build step, no dependency and no asset file. The art is drawn in canvas code and the music is synthesised in the browser.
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

  Each tool's header says what it does not see. `tools/shot.js` drives the headless Chromium (it looks for the one Playwright installs on a Mac; set `CHROME_BIN` to use another), and `tools/kc-world.js` is the pinned world the picture checks share: no frame loop of the page's own, seeded random numbers, a still clock.

## Run it locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Notes

- Everything in it is original: the creatures, the hazards, the mounts, and the soundtrack ("Leviathan Skip": a guitar wall, low brass, a string ostinato, big drums and a choir, all synthesised in the page).
- The game was built with Claude Code. It has been flown mostly by autopilots so far; the sounds and the difficulty have had little tuning by ear and hand.
