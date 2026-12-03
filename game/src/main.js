// Boot and the frame loop. Two ways in: a plain visit plays the game with a
// fixed-step simulation fed by requestAnimationFrame; a ?shot= visit stages
// one deterministic scene (see shots.js) and holds it still for a screenshot.

import { STAGE, STEP } from './config.js';
import { createInput, listen, consumePresses } from './input.js';
import { createGame, startRace, stepGame } from './game.js';
import { drawFrame } from './render.js';
import { createSound } from './audio.js';
import { stageShot } from './shots.js';
import { speedOf } from './cars.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

/** Fit the 1280x720 stage into the window, letterboxed, whole circuit always visible. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height);
  canvas.style.width = `${Math.floor(STAGE.width * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName !== null) {
  const staged = stageShot(shotName);
  drawFrame(ctx, staged);
  window.__game = staged;
  window.__shotReady = true;
} else {
  const input = createInput();
  listen(input, window);
  const sound = createSound();
  window.addEventListener('keydown', () => sound.unlock(), { once: false });
  const game = createGame();
  window.__game = game;

  let lastBumpAt = 0;
  function playEvents() {
    for (const event of game.events) {
      if (event === 'count') sound.countBeep(false);
      else if (event === 'go') sound.countBeep(true);
      else if (event === 'lap' || event === 'finish') sound.lapChime();
      else if (event === 'bump' && performance.now() - lastBumpAt > 180) {
        sound.bump();
        lastBumpAt = performance.now();
      }
    }
    game.events.length = 0;
  }

  let previous = performance.now();
  let accumulator = 0;
  function frame(now) {
    accumulator += Math.min(0.1, (now - previous) / 1000);
    previous = now;
    while (accumulator >= STEP) {
      if (input.pressed.confirm) {
        sound.unlock();
        if (game.state === 'title' || game.state === 'finished') startRace(game);
      }
      if (input.pressed.pause && (game.state === 'racing' || game.state === 'countdown')) {
        game.paused = !game.paused;
      }
      consumePresses(input);
      stepGame(game, input, STEP);
      accumulator -= STEP;
    }
    playEvents();
    if (game.state === 'racing' && !game.paused) {
      sound.drive(Math.min(1, speedOf(game.player) / 342), game.player.offTrack, game.player.drifting);
    } else {
      sound.idle();
    }
    drawFrame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
