// Deterministic showcase scenes for ?shot=start / ?shot=play / ?shot=end.
// Each scene is complete on the first frame: scoreboard, stones, house,
// brush trail and message all tell the story without any input.

import { HOUSE, SHEET } from './constants.js';
import { createStone, predictPath } from './physics.js';

function placedStone(team, x, y, spinAngle) {
  const stone = createStone(team, x, y);
  stone.spinAngle = spinAngle;
  return stone;
}

function removedStone(team) {
  const stone = createStone(team, SHEET.right + 80, SHEET.centerY);
  stone.out = true;
  return stone;
}

function brushTrailAlong(points) {
  const marks = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const segments = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 42));
    for (let s = 0; s < segments; s += 1) {
      const t = s / segments;
      marks.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        alpha: 0.45 + 0.55 * ((i + t) / (points.length - 1)),
      });
    }
  }
  return marks;
}

export function applyShotScene(state, shot) {
  if (shot === 'start') return startScene(state);
  if (shot === 'play') return playScene(state);
  if (shot === 'end') return endScene(state);
  return false;
}

function startScene(state) {
  state.end = 1;
  state.hammer = 'yellow';
  state.scores = { red: 0, yellow: 0 };
  state.thrown = { red: 0, yellow: 0 };
  state.turn = 'red';
  state.phase = 'aim';
  state.stones = [
    placedStone('red', SHEET.hackX, SHEET.centerY, -0.6),
    placedStone('yellow', 96, 150, 0.8),
    placedStone('yellow', 96, 196, 2.1),
    placedStone('red', 96, 524, 1.4),
    placedStone('red', 96, 570, -2.0),
  ];
  state.delivered = state.stones[0];
  state.aim.angle = Math.atan2(HOUSE.centerY - 66 - SHEET.centerY, HOUSE.centerX - SHEET.hackX);
  state.aim.curl = 1;
  state.aim.power = state.aim.drawPower;
  state.aim.predicted = predictPath(
    SHEET.hackX, SHEET.centerY, state.aim.angle, state.speedForPower(state.aim.power), state.aim.curl,
  );
  state.message = 'Your throw — aim with the mouse, hold click for power';
  state.overlay = {
    title: '🥌 CHAMPIONSHIP CURLING',
    lines: [
      'You are RED · AI is YELLOW · 4 ends, 8 stones each',
      'Closest stone to the button scores — hammer throws last',
      'Aim · choose curl · charge power · sweep it home!',
    ],
  };
  return true;
}

function playScene(state) {
  state.end = 2;
  state.hammer = 'yellow';
  state.scores = { red: 3, yellow: 2 };
  state.thrown = { red: 5, yellow: 4 };
  state.turn = 'red';
  state.phase = 'sliding';
  state.sweeping = true;

  const delivered = placedStone('red', 812, 306, 0.9);
  delivered.moving = true;
  delivered.vx = 196;
  delivered.vy = 26;
  delivered.curl = 1;
  delivered.trail = [
    { x: 150, y: 360 }, { x: 300, y: 338 }, { x: 470, y: 318 },
    { x: 640, y: 306 }, { x: 812, y: 306 },
  ];

  const shotStone = placedStone('red', 1004, 340, -0.4);
  state.stones = [
    delivered,
    shotStone,
    placedStone('yellow', 1042, 354, 1.9),
    placedStone('red', 1066, 394, 2.6),
    placedStone('yellow', 984, 404, -1.7),
    placedStone('red', 946, 296, 0.3), // guard
    placedStone('yellow', 1092, 314, -2.8),
    placedStone('red', 1118, 420, 1.1),
    removedStone('yellow'),
  ];
  state.delivered = delivered;
  state.highlightStones = [shotStone];
  state.brushMarks = brushTrailAlong([
    { x: 520, y: 316 }, { x: 660, y: 304 }, { x: 812, y: 306 },
  ]);
  state.aim.power = 0.68;
  state.aim.curl = 1;
  state.message = 'SWEEP! Holding SPACE — stone curling toward the house';
  state.overlay = null;
  return true;
}

function endScene(state) {
  state.end = 2;
  state.hammer = 'yellow';
  state.scores = { red: 5, yellow: 2 };
  state.thrown = { red: 8, yellow: 8 };
  state.turn = 'yellow';
  state.phase = 'endSummary';

  const counting1 = placedStone('red', 1006, 344, -0.4);
  const counting2 = placedStone('red', 1046, 382, 2.2);
  state.stones = [
    counting1,
    counting2,
    placedStone('yellow', 972, 402, 1.6),
    placedStone('red', 1090, 330, -2.4),
    placedStone('yellow', 1078, 428, 0.7),
    placedStone('yellow', 928, 318, -1.2),
    removedStone('red'),
    removedStone('yellow'),
  ];
  state.highlightStones = [counting1, counting2];
  state.brushMarks = brushTrailAlong([
    { x: 700, y: 330 }, { x: 860, y: 338 }, { x: 1006, y: 344 },
  ]);
  state.aim.power = state.aim.drawPower;
  state.message = 'End 2 complete — RED scores 2 · YELLOW keeps the hammer';
  state.overlay = {
    title: 'END 2 COMPLETE',
    lines: [
      '🔴 RED scores 2 points (gold-ringed stones count)',
      'Score: RED 5 — 2 YELLOW',
      '🔨 Hammer passes to YELLOW for End 3',
      'Press SPACE or click for the next end',
    ],
  };
  return true;
}
