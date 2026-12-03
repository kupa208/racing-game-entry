// Rendering: the whole circuit on one canvas. The world is drawn from the
// track samples (grass, kerbs, asphalt, start line), then the cars, then
// the HUD and whichever screen the race state calls for. Text stays at the
// edges so the road is never covered while driving.

import { STAGE, RACE, PAINT, SPEEDO } from './config.js';
import { SAMPLES, START_INDEX } from './track.js';
import { lapOf, standings, playerPosition, formatTime } from './game.js';
import { speedOf } from './cars.js';

/** Hand-placed set dressing, clear of the asphalt: tree clusters and tyre stacks. */
const TREES = [
  [90, 90], [150, 620], [420, 300], [520, 420], [640, 300], [700, 470],
  [950, 130], [1180, 90], [1190, 640], [420, 545], [90, 380], [1150, 300],
];
const TYRE_STACKS = [[1010, 250], [760, 210], [300, 250], [1080, 590]];
const STAND = { x: 470, y: 492, w: 340, h: 44 };

/** Trace the closed centre-line path onto the context. */
function traceTrack(ctx) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
}

/** The infield and outfield: mowed stripes, sand traps at the hairpin, trees, the stand. */
function drawGround(ctx) {
  const tile = 90;
  for (let y = 0; y < STAGE.height / tile; y += 1) {
    for (let x = 0; x < STAGE.width / tile; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? PAINT.grassLight : PAINT.grassDark;
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }
  ctx.fillStyle = PAINT.sand;
  ctx.beginPath();
  ctx.ellipse(960, 430, 55, 70, 0.3, 0, Math.PI * 2);
  ctx.ellipse(110, 640, 55, 45, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, y] of TREES) drawTree(ctx, x, y);
  drawStand(ctx);
  for (const [x, y] of TYRE_STACKS) drawTyreStack(ctx, x, y);
}

function drawTree(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 5, y + 7, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d5223';
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a7031';
  ctx.beginPath(); ctx.arc(x - 4, y - 4, 11, 0, Math.PI * 2); ctx.fill();
}

function drawTyreStack(ctx, x, y) {
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#22242a' : PAINT.kerbWhite;
    ctx.beginPath(); ctx.arc(x, y - i * 5, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#101116';
    ctx.beginPath(); ctx.arc(x, y - i * 5, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStand(ctx) {
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(STAND.x - 6, STAND.y + STAND.h - 4, STAND.w + 12, 8);
  ctx.fillStyle = '#8d99ae';
  ctx.fillRect(STAND.x, STAND.y, STAND.w, STAND.h);
  const colours = ['#e63946', '#f1fa8c', '#457b9d', '#f4a261', '#e9ecef', '#2a9d8f'];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 42; i += 1) {
      ctx.fillStyle = colours[(i * 7 + row * 13) % colours.length];
      ctx.fillRect(STAND.x + 6 + i * 8, STAND.y + 6 + row * 9, 4, 5);
    }
  }
  ctx.fillStyle = '#22242a';
  ctx.fillRect(STAND.x, STAND.y - 12, STAND.w, 12);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEON RIDGE GRAND PRIX', STAND.x + STAND.w / 2, STAND.y - 3);
}

/** Kerbs, asphalt, edge lines and the chequered start/finish strip. */
function drawTrack(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceTrack(ctx);
  ctx.strokeStyle = PAINT.kerbRed;
  ctx.lineWidth = 2 * 47 + 14;
  ctx.setLineDash([30, 30]);
  ctx.stroke();
  traceTrack(ctx);
  ctx.strokeStyle = PAINT.kerbWhite;
  ctx.lineDashOffset = 30;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  traceTrack(ctx);
  ctx.strokeStyle = PAINT.asphalt;
  ctx.lineWidth = 2 * 47;
  ctx.stroke();
  traceTrack(ctx);
  ctx.strokeStyle = 'rgba(232,232,226,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 26]);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const s = SAMPLES[START_INDEX];
  const rows = 3;
  const cols = 8;
  const cell = (2 * 47) / cols;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f0' : '#17181c';
      ctx.fillRect(-8 + r * 6, -47 + c * cell, 6, cell);
    }
  }
  ctx.restore();
}

/** One car: shadow, wheels, body with a trim cabin so the nose reads at a glance. */
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(2, 3, 21, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14151a';
  for (const [wx, wy] of [[-11, -10.5], [11, -10.5], [-11, 10.5], [11, 10.5]]) {
    ctx.fillRect(wx - 4.5, wy - 2.6, 9, 5.2);
  }
  ctx.fillStyle = car.body;
  roundRect(ctx, -18, -9.5, 36, 19, 6);
  ctx.fill();
  ctx.fillStyle = car.trim;
  roundRect(ctx, -6, -7, 13, 14, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(16,20,28,0.9)';
  roundRect(ctx, -3, -5.6, 7, 11.2, 3);
  ctx.fill();
  ctx.fillStyle = car.trim;
  ctx.fillRect(14.5, -8, 3.4, 16);
  ctx.fillRect(-18, -8, 3, 16);
  ctx.restore();
  if (car.isPlayer) drawPlayerMarker(ctx, car);
}

/** A small bobbing triangle over the player's car so it is never lost in the pack. */
function drawPlayerMarker(ctx, car) {
  const bob = Math.sin(performance.now() / 280) * 2.5;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(car.x, car.y - 26 + bob);
  ctx.lineTo(car.x - 7, car.y - 35 + bob);
  ctx.lineTo(car.x + 7, car.y - 35 + bob);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The panel style shared by the HUD corners: dark glass, thin light border. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Lap counter, position, clocks and the speed readout, kept to the edges. */
function drawHud(ctx, game) {
  const player = game.player;
  const pos = playerPosition(game);
  ctx.textBaseline = 'alphabetic';

  panel(ctx, 14, 14, 128, 64);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`P${pos}`, 28, 56);
  ctx.fillStyle = '#cfd4dc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`/ ${game.cars.length}`, 84, 56);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  ctx.fillText('POSITION', 28, 30);

  panel(ctx, 14, STAGE.height - 78, 150, 64);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${lapOf(player)} / ${RACE.laps}`, 28, STAGE.height - 38);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  ctx.fillText('LAP', 28, STAGE.height - 56);

  panel(ctx, STAGE.width - 216, 14, 202, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatTime(game.raceTime), STAGE.width - 28, 44);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  ctx.fillText(`BEST ${formatTime(game.bestLap)}`, STAGE.width - 28, 64);
  ctx.textAlign = 'left';

  const kmh = Math.round(speedOf(player) * SPEEDO);
  panel(ctx, STAGE.width - 164, STAGE.height - 92, 150, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.offTrack ? '#ff8787' : '#f4f6f8';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(String(kmh), STAGE.width - 52, STAGE.height - 30);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  ctx.fillText('km/h', STAGE.width - 28, STAGE.height - 30);
  ctx.fillStyle = '#3ddc84';
  const barW = Math.min(1, kmh / 230) * 118;
  roundRect(ctx, STAGE.width - 148, STAGE.height - 22, barW, 5, 2.5);
  ctx.fill();
  ctx.textAlign = 'left';

  if (game.message && game.raceTime < game.messageUntil) banner(ctx, game.message, '#ffd166');
  if (game.wrongWay) banner(ctx, 'WRONG WAY', '#ff6b6b');
  if (game.state === 'racing' && game.raceTime < 0.9) banner(ctx, 'GO!', '#3ddc84');
}

/** A centred announcement banner (FINAL LAP, WRONG WAY, GO). */
function banner(ctx, text, colour) {
  ctx.font = 'bold 44px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 56;
  panel(ctx, (STAGE.width - w) / 2, 96, w, 62);
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.fillText(text, STAGE.width / 2, 140);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('NEON RIDGE GP', STAGE.width / 2, 218);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Three laps of the ridge. Four cars. One chequered flag.', STAGE.width / 2, 258);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfd4dc';
  ctx.fillText('Drive: WASD or arrow keys      Brake early for the hairpin', STAGE.width / 2, 316);
  ctx.fillText('Handbrake: SPACE (drift)      Pause: P      Grass is slow. Kerbs are not.', STAGE.width / 2, 344);
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race', STAGE.width / 2, 402);
  ctx.textAlign = 'left';
}

function drawCountdown(ctx, game) {
  const n = Math.min(3, Math.max(1, Math.ceil(game.countdownLeft)));
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < 4 - n ? '#ff3b30' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(STAGE.width / 2 - 44 + i * 44, 120, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText(String(n), STAGE.width / 2, 268);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#cfd4dc';
  ctx.fillText('ON THE GRID - WAIT FOR GREEN', STAGE.width / 2, 304);
  ctx.textAlign = 'left';
}

const ORDINALS = ['1st', '2nd', '3rd', '4th'];

function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(6,8,14,0.62)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const rows = standings(game);
  const place = rows.indexOf(game.player);
  panel(ctx, STAGE.width / 2 - 250, 128, 500, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = place === 0 ? '#ffd166' : '#f4f6f8';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(`YOU FINISH ${ORDINALS[place].toUpperCase()}`, STAGE.width / 2, 192);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  ctx.fillText('RESULTS - NEON RIDGE GP, 3 LAPS', STAGE.width / 2, 220);
  ctx.textAlign = 'left';
  rows.forEach((car, i) => {
    const y = 262 + i * 42;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.14)';
      roundRect(ctx, STAGE.width / 2 - 226, y - 24, 452, 34, 7);
      ctx.fill();
    }
    ctx.fillStyle = car.body;
    roundRect(ctx, STAGE.width / 2 - 214, y - 18, 26, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#f4f6f8';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${car.name}`, STAGE.width / 2 - 176, y);
    ctx.textAlign = 'right';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `lap ${lapOf(car)} of ${RACE.laps}`, STAGE.width / 2 + 214, y);
    ctx.textAlign = 'left';
  });
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#8d99ae';
  const lapsText = game.lapTimes.map((t, i) => `Lap ${i + 1}: ${formatTime(t)}`).join('    ');
  ctx.textAlign = 'center';
  ctx.fillText(lapsText, STAGE.width / 2, 262 + 4 * 42 + 16);
  ctx.fillStyle = '#3ddc84';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race again', STAGE.width / 2, 262 + 4 * 42 + 52);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,8,14,0.5)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', STAGE.width / 2, STAGE.height / 2);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P to keep racing', STAGE.width / 2, STAGE.height / 2 + 34);
  ctx.textAlign = 'left';
}

/** Draw the whole frame for the game's current state. */
export function drawFrame(ctx, game) {
  drawGround(ctx);
  drawTrack(ctx);
  ctx.fillStyle = PAINT.tyre;
  for (const mark of game.skids) ctx.fillRect(mark.x - 1.8, mark.y - 1.8, 3.6, 3.6);
  for (const car of game.cars) drawCar(ctx, car);
  if (game.state !== 'title') drawHud(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'countdown') drawCountdown(ctx, game);
  if (game.state === 'finished') drawResults(ctx, game);
  if (game.paused) drawPaused(ctx);
}
