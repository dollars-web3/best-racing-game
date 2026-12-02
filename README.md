# Sunset Coast GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/dollars-web3/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/dollars-web3/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original pseudo-3D racing game for the make.fun
**best-racing-game-20261202-2000** bounty. You are the last car on the
grid of a three-lap race down a coastal highway at golden hour — a low sun
over the sea, palms and grandstands flashing past, seven rivals ahead of
you and slow traffic to thread through. Everything is drawn in code on a
canvas — no image files, no libraries, no network requests — and every
sound is synthesised with WebAudio, over a quiet synthwave bass pulse.

## How to play

Open the game by serving this folder (`node serve.ts`, then
http://localhost:8080) — ES modules need an http origin, they do not load
from file:// — or drop `game/` on any static host.

- **↑ / W** — accelerate. **↓ / S** — brake.
- **← → / A D** — steer. **SPACE** — nitro boost.
- **Mouse** — hold and drag to steer, click to start.
- **ENTER** — launch / race again. **P** — pause. **M** — sound on/off.
- **Demo mode** — open `?drive=auto` and the game drives itself, the
  same autopilot that stages the screenshots.

## The game

- **A real race, not a time trial.** Three laps of a winding coastal
  circuit with climbs, dips and a hairpin, against seven rivals who race
  their own race — pass one and your position changes on the board, and
  the finish line pays a bonus by where you come home.
- **Traffic to thread.** Sixteen slower cars cruise the highway. Slip
  past one for +100, past a rival for +250; clip one and you bounce off
  slower, sparks flying, the combo of your nerve gone with it.
- **Corners reward braking early.** The road pushes you outward on every
  bend, the sand off the edge drags your speed down, and nitro is fastest
  spent on the straights — hold it through a bend and you will meet the
  scenery.
- **Speed you can see.** The road rushes under a low sun, the speed lines
  come out past 230 km/h, the exhaust flames when the nitro is lit, and
  the engine note climbs with the speedometer.
- **A race that reads at a glance.** Position, lap, race time and best
  lap across the top, a big speedometer and nitro gauge at the bottom
  right, a live track map with every car on it at the bottom left — and a
  countdown that feels like a start, then a results board with your total
  time, best lap, overtakes and final score.

## Layout of this repository

- `game/index.html` + `game/style.css` — the page.
- `game/src/` — the game, one job per file:
  `config.js` (every tunable number, the track sections and the palette),
  `random.js` (the seedable RNG and small helpers), `track.js` (the loop
  of road segments and its roadside scenery), `input.js` (keyboard and
  mouse intents), `audio.js` (WebAudio synth: engine, skid, effects and
  the bass pulse), `world.js` (the simulation: the player car, rivals,
  traffic, laps, timing and scoring), `render.js` (all canvas art: the
  pseudo-3D road, the sunset coast, the cars, the HUD and the screens),
  `shots.js` (the reproducible screenshot scenes), `main.js` (boot and
  the frame loop).
- `screenshots/` — four real renders of the game's own code: the title
  screen, mid-race action, a nitro overtake, and the finish board.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
