// The race itself: a small state machine (title, countdown, racing,
// finished) that owns the cars, the clock, lap timing, positions and the
// skid marks the tyres leave. Rendering and sound only read what is here.

import { RACE, COUNTDOWN_SECONDS } from './config.js';
import { TRACK_LENGTH } from './track.js';
import { createCar, placeOnGrid, playerControls, aiControls, stepCar, collideCars } from './cars.js';

/** Build a fresh game with four cars on the grid, waiting at the title screen. */
export function createGame() {
  const game = {
    state: 'title',
    cars: [],
    player: null,
    raceTime: 0,
    countdownLeft: 0,
    lastCountBeat: 4,
    lapTimes: [],
    lapStartedAt: 0,
    bestLap: 0,
    message: '',
    messageUntil: 0,
    wrongWay: false,
    wrongWayCheckAt: 0,
    wrongWayFrom: 0,
    skids: [],
    events: [],
    paused: false,
  };
  for (let i = 0; i < RACE.rivals + 1; i += 1) {
    const car = createCar(i, i === 0);
    game.cars.push(car);
    if (car.isPlayer) game.player = car;
  }
  resetGrid(game);
  return game;
}

/** Put every car back on the grid and clear the clocks, ready for a countdown. */
export function resetGrid(game) {
  game.cars.forEach((car, i) => placeOnGrid(car, i));
  game.raceTime = 0;
  game.lapTimes = [];
  game.lapStartedAt = 0;
  game.bestLap = 0;
  game.skids = [];
  game.events = [];
  game.wrongWay = false;
  game.message = '';
}

/** The lap a car is on, 1-based, from its race distance. */
export function lapOf(car) {
  if (car.unwrapped < 0) return 1;
  return Math.min(RACE.laps, Math.floor(car.unwrapped / TRACK_LENGTH) + 1);
}

/** Standings, best first: finishers by time, then everyone else by distance covered. */
export function standings(game) {
  return [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.unwrapped - a.unwrapped;
  });
}

/** The player's place, 1..4. */
export function playerPosition(game) {
  return standings(game).indexOf(game.player) + 1;
}

/** Begin the countdown; the race starts when it runs out. */
export function startRace(game) {
  resetGrid(game);
  game.state = 'countdown';
  game.countdownLeft = COUNTDOWN_SECONDS;
  game.lastCountBeat = 4;
  game.paused = false;
}

/** Advance the whole game one fixed step. `drivePlayer` may replace the keyboard for the player car (screenshot staging). */
export function stepGame(game, input, dt, drivePlayer) {
  if (game.paused) return;

  if (game.state === 'countdown') {
    game.countdownLeft -= dt;
    const beat = Math.ceil(game.countdownLeft);
    if (beat < game.lastCountBeat && beat >= 1) {
      game.lastCountBeat = beat;
      game.events.push('count');
    }
    if (game.countdownLeft <= 0) {
      game.state = 'racing';
      game.raceTime = 0;
      game.lapStartedAt = 0;
      game.events.push('go');
    }
    return;
  }

  if (game.state !== 'racing') return;

  game.raceTime += dt;
  const player = game.player;
  const wasLap = lapOf(player);

  for (const car of game.cars) {
    if (car.finished) {
      // A finished car rolls to a stop off the racing line.
      stepCar(car, { throttle: 0, steer: 0, drift: false }, dt);
      continue;
    }
    const controls = car.isPlayer
      ? (drivePlayer ? drivePlayer(car) : playerControls(input))
      : aiControls(car, game.cars, player.unwrapped);
    stepCar(car, controls, dt);
    if (car.unwrapped >= RACE.laps * TRACK_LENGTH && !car.finished) {
      car.finished = true;
      car.finishTime = game.raceTime;
      if (car.isPlayer) game.events.push('finish');
    }
  }
  if (collideCars(game.cars)) game.events.push('bump');

  // Lap bookkeeping for the player: chime and record each time the line is crossed.
  const nowLap = lapOf(player);
  if (nowLap > wasLap && !player.finished) {
    const lapTime = game.raceTime - game.lapStartedAt;
    game.lapTimes.push(lapTime);
    if (game.bestLap === 0 || lapTime < game.bestLap) game.bestLap = lapTime;
    game.lapStartedAt = game.raceTime;
    game.message = nowLap === RACE.laps ? 'FINAL LAP' : `LAP ${nowLap}`;
    game.messageUntil = game.raceTime + 2.2;
    game.events.push('lap');
  }
  if (player.finished && game.lapTimes.length < RACE.laps) {
    game.lapTimes.push(game.raceTime - game.lapStartedAt);
    if (game.bestLap === 0 || game.lapTimes[game.lapTimes.length - 1] < game.bestLap) {
      game.bestLap = game.lapTimes[game.lapTimes.length - 1];
    }
    game.state = 'finished';
    game.events.push('results');
  }

  // Wrong way: the race distance shrinking while the car is moving means trouble.
  if (game.raceTime >= game.wrongWayCheckAt) {
    game.wrongWay = player.unwrapped < game.wrongWayFrom - 26 && !player.finished;
    game.wrongWayFrom = player.unwrapped;
    game.wrongWayCheckAt = game.raceTime + 0.6;
  }

  recordSkids(game);
}

/** Leave two dark streaks behind any car whose tyres are sliding hard. */
function recordSkids(game) {
  for (const car of game.cars) {
    if (!(car.drifting || (car.slip > 44 && !car.offTrack)) || car.finished) continue;
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const backX = car.x - cos * 13;
    const backY = car.y - sin * 13;
    const sideX = -sin * 7;
    const sideY = cos * 7;
    game.skids.push({ x: backX + sideX, y: backY + sideY });
    game.skids.push({ x: backX - sideX, y: backY - sideY });
    if (game.skids.length > 1400) game.skids.splice(0, game.skids.length - 1400);
  }
}

/** Format seconds as m:ss.t for the HUD and the results table. */
export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
