// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The pitch, inset so the stands and floodlights frame it.
export const PITCH = { x: 84, y: 100, w: 1112, h: 520 };
export const GOAL = { mouth: 176, depth: 36 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes; a draw goes to golden goal (next goal wins). */
export const MATCH_SECONDS = 120;

export const TEAM_DEFS = [
  { name: 'GARUDA', short: 'GRD', color: '#e63946', dark: '#8f1d27', trim: '#ffffff', gk: '#ffd60a', attack: 1 },
  { name: 'KOMODO', short: 'KMD', color: '#2a9d8f', dark: '#14655c', trim: '#e9ff70', gk: '#ff8500', attack: -1 },
];

export const PLAYER = {
  radius: 16,
  speed: 255,
  sprint: 335,
  accel: 2600,
  gkSpeed: 215,
};

export const BALL = {
  radius: 9,
  friction: 1.05,
  maxSpeed: 980,
  shootPower: 900,
  passPower: 560,
  dribbleGap: 24,
};

export const PALETTE = {
  nightTop: '#0a1128',
  nightBottom: '#101d42',
  stand: '#16224a',
  standEdge: '#0d1530',
  stripeA: '#2f9e4f',
  stripeB: '#2a8f47',
  line: 'rgba(255,255,255,0.88)',
  net: 'rgba(255,255,255,0.55)',
  post: '#f8f9fa',
  text: '#f1f5f9',
  muted: '#94a3b8',
  gold: '#ffd60a',
  panel: 'rgba(8, 15, 35, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.18)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'garuda-strikers.best';
