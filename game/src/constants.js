// Shared geometry and rule constants for the curling sheet.
// The sheet is drawn horizontally: hack on the left, house on the right.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56,
  right: 1224,
  top: 92,
  bottom: 628,
  centerY: 360,
  hackX: 150, // delivery point
  hogLineX: 430, // stone must cross this to stay in play
  backLineX: 1196,
};

export const HOUSE = {
  centerX: 1018,
  centerY: SHEET.centerY,
  // Outer ring to button, in pixels.
  rings: [
    { radius: 152, color: '#2b5ea7' }, // blue 12-foot
    { radius: 104, color: '#f4f8fb' }, // white 8-foot
    { radius: 58, color: '#c8332b' }, // red 4-foot
    { radius: 20, color: '#f4f8fb' }, // button
  ],
};

export const STONE_RADIUS = 19;
export const STONES_PER_TEAM = 8;
export const TOTAL_ENDS = 4;

export const TEAMS = {
  red: { id: 'red', name: 'RED', label: 'You', color: '#d42a22', dark: '#8f1710', light: '#ff7a6e' },
  yellow: { id: 'yellow', name: 'YELLOW', label: 'AI', color: '#f2b705', dark: '#9a7300', light: '#ffe066' },
};

export const PHYSICS = {
  friction: 34, // px/s^2 deceleration on clean ice
  sweptFrictionFactor: 0.52, // sweeping roughly halves friction
  curlAccel: 6.5, // max sideways acceleration from rotation, px/s^2
  sweptCurlFactor: 0.35, // sweeping also straightens the line
  restitution: 0.94, // stone-on-stone elasticity
  stopSpeed: 4, // below this a stone is considered at rest
  minThrowSpeed: 90,
  maxThrowSpeed: 390,
};

export const COLORS = {
  iceLight: '#eaf3f9',
  iceMid: '#d7e8f3',
  iceDeep: '#bcd6e9',
  panel: '#10233f',
  panelEdge: '#1d3a63',
  gold: '#e8b93c',
  textLight: '#f2f6fb',
  textMuted: '#9fb6cf',
};
