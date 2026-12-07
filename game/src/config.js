// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Teams are fictional: the Ember Foxes (red) host
// the Azure Waves (blue) in a 2-minute, 5-a-side match.
export const FIELD = { width: 1280, height: 720 };

// The pitch itself, inside the stands. Goals sit on the left and right ends.
export const PITCH = { x: 64, y: 84, width: 1152, height: 576 };
export const GOAL = { depth: 26, halfHeight: 72 };
export const HUD_HEIGHT = 64;

export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.6;

export const TEAMS = [
  {
    id: 'foxes',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8533f',
    shirtDark: '#b23224',
    shorts: '#ffffff',
    attack: 1, // attacks the right-hand goal
    formation: [
      // [x, y] as fractions of the pitch, measured from this team's own goal.
      { role: 'GK', x: 0.05, y: 0.5 },
      { role: 'DF', x: 0.24, y: 0.26 },
      { role: 'DF', x: 0.24, y: 0.74 },
      { role: 'MF', x: 0.48, y: 0.5 },
      { role: 'FW', x: 0.68, y: 0.5 },
    ],
    numbers: [1, 4, 5, 8, 9],
  },
  {
    id: 'waves',
    name: 'Azure Waves',
    short: 'WAV',
    shirt: '#2f7fe0',
    shirtDark: '#1d5cb0',
    shorts: '#ffffff',
    attack: -1, // attacks the left-hand goal
    formation: [
      { role: 'GK', x: 0.05, y: 0.5 },
      { role: 'DF', x: 0.24, y: 0.26 },
      { role: 'DF', x: 0.24, y: 0.74 },
      { role: 'MF', x: 0.48, y: 0.5 },
      { role: 'FW', x: 0.68, y: 0.5 },
    ],
    numbers: [1, 3, 6, 7, 10],
  },
];

export const PLAYER = {
  radius: 17,
  accel: 2600,
  maxSpeed: 265,
  sprintSpeed: 345,
  sprintDrain: 34, // stamina points per second while sprinting
  sprintRegen: 22, // stamina points per second otherwise
  kickPower: 520, // ball speed given by a touch at full run
  shootPower: 880,
  passPower: 640,
};

export const BALL = {
  radius: 10,
  friction: 0.985, // velocity kept per step at 60 steps a second
  stopSpeed: 6,
  maxSpeed: 1150,
};

export const PALETTE = {
  backdrop: '#0d1f14',
  backdropTop: '#0a1a28',
  backdropBottom: '#0d1f14',
  stand: '#12291b',
  standRow: '#1b3a28',
  standRowB: '#16301f',
  crowdA: '#f2c94c',
  crowdB: '#e8533f',
  crowdC: '#2f7fe0',
  crowdD: '#eef1f5',
  crowdE: '#ff9f43',
  crowdF: '#9b59d0',
  pitchA: '#3da33d',
  pitchB: '#359235',
  pitchWorn: 'rgba(210,190,120,0.10)',
  pitchDark: 'rgba(0,60,0,0.12)',
  line: 'rgba(255,255,255,0.92)',
  goalNet: 'rgba(255,255,255,0.85)',
  goalShade: 'rgba(0,0,0,0.25)',
  ball: '#f8f8f2',
  ballPatch: '#20242a',
  shadow: 'rgba(0,0,0,0.28)',
  hud: '#0c1a10',
  hudPill: '#12291b',
  hudText: '#f4f7f2',
  hudMuted: '#9db3a4',
  banner: '#f2c94c',
  panel: 'rgba(10,22,14,0.92)',
  panelEdge: '#f2c94c',
  text: '#f4f7f2',
  muted: '#c3d2c7',
  controlRing: '#ffd94d',
  stamina: '#7ee081',
  staminaLow: '#e8533f',
  skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'],
  hair: ['#1a1a1a', '#3b2a1a', '#6b4a2a', '#8a8a8a', '#2a1a0a'],
  adFox: '#e8533f',
  adWave: '#2f7fe0',
  adGold: '#f2c94c',
  adGreen: '#27ae60',
};

/** Fictional sponsors on the advertising boards (no real brands). */
export const ADS = [
  { text: 'EMBER COLA', bg: '#e8533f', fg: '#ffffff' },
  { text: 'AZURE AIR', bg: '#2f7fe0', fg: '#ffffff' },
  { text: 'FOX ENERGY', bg: '#f2c94c', fg: '#1a1a1a' },
  { text: 'WAVE SPORTS', bg: '#27ae60', fg: '#ffffff' },
  { text: 'MAKEFUN CUP', bg: '#1a2a4a', fg: '#f2c94c' },
  { text: 'EMBER COLA', bg: '#e8533f', fg: '#ffffff' },
  { text: 'AZURE AIR', bg: '#2f7fe0', fg: '#ffffff' },
  { text: 'FOX ENERGY', bg: '#f2c94c', fg: '#1a1a1a' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-foxes.best';
