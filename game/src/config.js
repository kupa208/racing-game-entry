// Neon Ridge GP: every tuning number for the game in one place.
// The world is a fixed 1280x720 stage, so the whole circuit fits on one
// screen and no camera work is needed; the renderer scales the stage to
// whatever window the player has.

/** Logical stage size in pixels. */
export const STAGE = { width: 1280, height: 720 };

/** Fixed simulation step in seconds: 120 small steps a second feel smooth and stay deterministic. */
export const STEP = 1 / 120;

/** How far the asphalt reaches to each side of the centre line, in pixels. */
export const TRACK_HALF_WIDTH = 47;

/** Race format: laps to win, and how many rival cars share the grid. */
export const RACE = { laps: 3, rivals: 3 };

/** Player car handling. Speeds are pixels per second; 340 px/s reads as about 218 km/h on the dial. */
export const CAR = {
  length: 36,
  width: 19,
  engineForce: 265,
  brakeForce: 340,
  reverseForce: 120,
  topSpeed: 342,
  topReverse: 92,
  drag: 0.55,
  rollingDrag: 14,
  grip: 7.5,
  driftGrip: 2.1,
  steerRate: 2.65,
  steerFade: 0.62,
};

/** What the grass does to a car that leaves the asphalt. */
export const GRASS = { topSpeed: 118, drag: 2.6, grip: 4.2 };

/** How fast the dial claims the car is going: pixels per second to km/h. */
export const SPEEDO = 0.64;

/** Countdown length in seconds before the lights go out. */
export const COUNTDOWN_SECONDS = 3.2;

/** Colours for the four cars on the grid, player first. */
export const CAR_PAINTS = [
  { body: '#e63b2e', trim: '#ffd9d2', name: 'You' },
  { body: '#2e7de6', trim: '#d6e9ff', name: 'Vex' },
  { body: '#f2a81d', trim: '#fff0d0', name: 'Mara' },
  { body: '#37b24d', trim: '#d8f5de', name: 'Ondo' },
];

/** Palette for the world. */
export const PAINT = {
  grassDark: '#2c6e31',
  grassLight: '#35853c',
  asphalt: '#3d4148',
  asphaltEdge: '#2e3138',
  kerbRed: '#d64541',
  kerbWhite: '#f2f2ee',
  lineWhite: '#e8e8e2',
  sand: '#c9b078',
  tyre: 'rgba(20,20,22,0.35)',
};
