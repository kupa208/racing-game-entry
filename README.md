# Neon Ridge GP

An original top-down circuit racer that runs entirely in the browser, offline. Three laps of the Neon Ridge circuit against three rival cars: brake early for the hairpin, hold Space to drift, keep off the grass, and chase the chequered flag. The whole track fits on one screen, with a live lap counter, position, race clock and speed readout.

Entered in the make.fun bounty [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

![Competition badge](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![Rank badge](https://make.fun/badge/best-racing-game-20261202-2000/rank.svg)
![Repo rank badge](https://make.fun/badge/best-racing-game-20261202-2000/kupa208/racing-game-entry/rank.svg)
![Repo reward badge](https://make.fun/badge/best-racing-game-20261202-2000/kupa208/racing-game-entry/reward.svg)

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step and no network: the game is the static files under `game/`.

## Controls

- Drive: WASD or the arrow keys
- Handbrake (drift): Space
- Start / race again: Enter
- Pause: P

## How it is built

- `game/src/track.js` defines the circuit once, as a smoothed spline baked into centre-line samples that the physics, the AI and the drawing all share.
- `game/src/cars.js` is one arcade physics step (engine, grip, drift, grass) used by the player and the three AI rivals alike; the AI brakes for the bend ahead and minds the car in front.
- `game/src/game.js` owns the race: grid, countdown, lap timing, positions and the results.
- `game/src/render.js` draws the world and the HUD on a single canvas; `game/src/audio.js` synthesises the engine, beeps and chimes with WebAudio, no audio files.
- `main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes the dossier with the kit's vendored library.
