// Stone physics: friction, curl from rotation, sweeping, collisions.
// A stone is { x, y, vx, vy, team, curl, moving, out, trail: [] }.

import { HOUSE, PHYSICS, SHEET, STONE_RADIUS } from './constants.js';

export function createStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curl: 0, // -1 bends up, 0 straight, +1 bends down
    moving: false,
    out: false,
    trail: [],
  };
}

export function launchStone(stone, angle, speed, curl) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.centerX, stone.y - HOUSE.centerY);
}

export function isInHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE.rings[0].radius + STONE_RADIUS * 0.4;
}

// Advance every moving stone by dt seconds. `sweeping` applies to the
// delivered stone only. Returns collision events for sound/feedback.
export function stepPhysics(stones, deliveredStone, sweeping, dt) {
  const events = [];
  // Sub-step so fast stones cannot tunnel through each other.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let s = 0; s < steps; s += 1) {
    for (const stone of stones) {
      if (!stone.moving || stone.out) continue;
      integrateStone(stone, stone === deliveredStone && sweeping, h);
    }
    resolveCollisions(stones, events);
  }
  for (const stone of stones) {
    if (stone.moving && stoneSpeed(stone) < PHYSICS.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    }
    markOutOfPlay(stone);
  }
  return events;
}

function integrateStone(stone, sweeping, dt) {
  const speed = stoneSpeed(stone);
  if (speed === 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Curl: sideways acceleration perpendicular to travel. It bites harder
  // as the stone slows, which produces the classic bending finish.
  const slowFactor = Math.max(0, 1 - speed / PHYSICS.maxThrowSpeed);
  const curlAmount =
    stone.curl * PHYSICS.curlAccel * (0.35 + 0.95 * slowFactor) *
    (sweeping ? PHYSICS.sweptCurlFactor : 1);
  stone.vx += -uy * curlAmount * dt;
  stone.vy += ux * curlAmount * dt;

  // Friction opposes motion; sweeping warms the ice and cuts it down.
  const friction = PHYSICS.friction * (sweeping ? PHYSICS.sweptFrictionFactor : 1);
  const newSpeed = Math.max(0, stoneSpeed(stone) - friction * dt);
  const dirX = stone.vx / (stoneSpeed(stone) || 1);
  const dirY = stone.vy / (stoneSpeed(stone) || 1);
  stone.vx = dirX * newSpeed;
  stone.vy = dirY * newSpeed;

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;

  const last = stone.trail[stone.trail.length - 1];
  if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 14) {
    stone.trail.push({ x: stone.x, y: stone.y });
    if (stone.trail.length > 90) stone.trail.shift();
  }
}

// Equal-mass elastic collisions: swap the velocity components along the
// line of centres, scaled by restitution. This gives real take-outs,
// guards nudging, and freeze shots.
function resolveCollisions(stones, events) {
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      if (!a.moving && !b.moving) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relativeNormalSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relativeNormalSpeed >= 0) continue; // already separating
      const impulse = (-(1 + PHYSICS.restitution) * relativeNormalSpeed) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = stoneSpeed(a) >= PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) >= PHYSICS.stopSpeed;
      // A struck stone keeps a little of the striker's rotation.
      b.curl = a.curl * 0.4;
      events.push({ type: 'collision', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.abs(relativeNormalSpeed) });
    }
  }
}

function markOutOfPlay(stone) {
  if (stone.out) return;
  const beyondBack = stone.x - STONE_RADIUS > SHEET.backLineX;
  const offSide = stone.y < SHEET.top - 6 || stone.y > SHEET.bottom + 6;
  const offEnd = stone.x > SHEET.right + 30 || stone.x < SHEET.left - 30;
  if (beyondBack || offSide || offEnd) {
    stone.out = true;
    stone.moving = false;
    stone.vx = 0;
    stone.vy = 0;
  }
}

// A delivered stone that never crosses the hog line is removed.
export function applyHogLineRule(stone) {
  if (stone && !stone.out && stone.x + STONE_RADIUS < SHEET.hogLineX) {
    stone.out = true;
    return true;
  }
  return false;
}

// Predict the resting point of a throw (used for the aim guide dots).
export function predictPath(startX, startY, angle, speed, curl) {
  const ghost = createStone('red', startX, startY);
  launchStone(ghost, angle, speed, curl);
  const points = [];
  for (let t = 0; t < 14 && ghost.moving; t += 1 / 60) {
    integrateStone(ghost, false, 1 / 60);
    if (stoneSpeed(ghost) < PHYSICS.stopSpeed) ghost.moving = false;
    if (points.length === 0 || t % 0.22 < 1 / 60) points.push({ x: ghost.x, y: ghost.y });
  }
  return { points, restX: ghost.x, restY: ghost.y };
}
