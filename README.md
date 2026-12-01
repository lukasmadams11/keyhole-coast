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
  | `node tools/course-pilot.js index.html` | a perfect autopilot is never forced into a hit |
  | `node tools/human-pilots.js index.html 40` | how long pilots that fly like people last |
  | `node tools/feel-logic.js index.html` | the readouts, the bank, missions, mounts on the water, the crash |
  | `node tools/reset-logic.js index.html` | saves and the reset button |
  | `node tools/sleet-logic.js index.html` | the sleet bands |
  | `node tools/mounts-a.js index.html`, `node tools/mounts-b.js index.html` | each mount can follow the course |

  `tools/shot.js` takes screenshots through a headless Chromium (it looks for the one Playwright installs).

## Run it locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Notes

- Everything in it is original: the creatures, the hazards, the mounts, and the soundtrack ("Falling Glass").
- The game was built with Claude Code. It has been flown mostly by autopilots so far; the sounds and the difficulty have had little tuning by ear and hand.
