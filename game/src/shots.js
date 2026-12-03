// Screenshot scenes behind ?shot=title|start|play|end. Each scene runs the
// real race forward with the AI driving every car (the player's included),
// so a still frame is a moment a real race passes through, and the same
// scene always lands on the same frame because the simulation is fixed-step
// and nothing in it is random.

import { STEP } from './config.js';
import { createGame, startRace, stepGame } from './game.js';
import { aiControls } from './cars.js';

const IDLE_INPUT = { up: false, down: false, left: false, right: false, drift: false, pressed: { confirm: false, pause: false } };

/** Run the staged race for `seconds` of game time with the autopilot at the wheel. */
function driveFor(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, IDLE_INPUT, STEP, (car) => aiControls(car, game.cars, car.unwrapped));
    game.events.length = 0;
    if (game.state === 'finished') break;
  }
}

/**
 * Build the named scene and return the game to draw. The staged player is a
 * touch braver than the pack (skill raised for the scene) so the end scene
 * reaches the results screen with the player in the fight.
 */
export function stageShot(name) {
  const game = createGame();
  if (name === 'title') return game;
  game.player.skill = 1.03;
  startRace(game);
  if (name === 'start') {
    driveFor(game, 4.6); // through the countdown and the first rush off the grid
    return game;
  }
  if (name === 'play') {
    driveFor(game, 30); // lap 2, the pack spread around the ridge, race still live
    return game;
  }
  if (name === 'end') {
    driveFor(game, 300); // however long it takes, the race is run to the flag
    return game;
  }
  return game;
}
