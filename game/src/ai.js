// AI opponent (yellow). Chooses between a draw into the house and a
// take-out of the player's shot stone, then throws with human-like error.

import { HOUSE, PHYSICS, SHEET, STONE_RADIUS } from './constants.js';
import { distanceToButton, isInHouse } from './physics.js';
import { scoreEnd } from './scoring.js';

function gaussianError(sigma) {
  // Box–Muller, clamped so the AI never throws a wild stone.
  const u = Math.max(1e-9, Math.random());
  const v = Math.random();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.max(-2.4, Math.min(2.4, z)) * sigma;
}

// Speed needed to travel `distance` px against friction, plus a little
// extra so the stone still has life when it arrives (for take-outs).
function speedForDistance(distance, arrivalSpeed = 0) {
  return Math.sqrt(arrivalSpeed * arrivalSpeed + 2 * PHYSICS.friction * distance);
}

// Plan one AI delivery. Returns { angle, speed, curl, call } where `call`
// is the skip's call shown to the player ("Draw to the button", ...).
export function planAiShot(stones, stonesLeftForAi) {
  const result = scoreEnd(stones);
  const playerShot = result.scoringTeam === 'red' ? result.shotStone : null;
  const yellowInHouse = stones.filter((s) => s.team === 'yellow' && isInHouse(s)).length;

  const wantsTakeout =
    playerShot &&
    distanceToButton(playerShot) < 120 &&
    (yellowInHouse === 0 || Math.random() < 0.72);

  if (wantsTakeout) return planTakeout(playerShot);
  return planDraw(stones, stonesLeftForAi, result);
}

function planTakeout(target) {
  // Aim straight at the target stone with hitting weight. Curl is kept
  // small and the aim point is offset to cancel the bend.
  const curl = Math.random() < 0.5 ? -1 : 1;
  const aimY = target.y - curl * 26;
  const angle = Math.atan2(aimY - SHEET.centerY, target.x - SHEET.hackX);
  const distance = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centerY);
  const speed = speedForDistance(distance, 95) * (1 + gaussianError(0.022));
  return {
    angle: angle + gaussianError(0.0045),
    speed: clampSpeed(speed),
    curl,
    call: 'Take-out weight — hitting your shot stone',
  };
}

function planDraw(stones, stonesLeftForAi, result) {
  // Draw toward the button, biased to the side away from the player's
  // best stone; late in the end, draw for shot stone behind cover.
  const playerBest = stones
    .filter((s) => s.team === 'red' && isInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const side = playerBest && playerBest.y < HOUSE.centerY ? 1 : -1;
  const targetX = HOUSE.centerX + gaussianError(26);
  const targetY = HOUSE.centerY + side * (18 + Math.random() * 42) + gaussianError(14);
  const curl = targetY >= SHEET.centerY ? 1 : -1;
  // Start wide of the centre line so the curl brings it back in.
  const aimY = targetY - curl * 64;
  const angle = Math.atan2(aimY - SHEET.centerY, targetX - SHEET.hackX);
  const distance = Math.hypot(targetX - SHEET.hackX, targetY - SHEET.centerY);
  // Curling stones travel a curved, slightly longer path.
  const speed = speedForDistance(distance * 1.015, 0) * (1 + gaussianError(0.02));
  const call =
    result.scoringTeam === 'yellow'
      ? 'Guarding the house — draw behind cover'
      : stonesLeftForAi <= 2
        ? 'Last stones — drawing for shot'
        : 'Drawing into the house';
  return {
    angle: angle + gaussianError(0.004),
    speed: clampSpeed(speed),
    curl,
    call,
  };
}

function clampSpeed(speed) {
  return Math.max(PHYSICS.minThrowSpeed, Math.min(PHYSICS.maxThrowSpeed, speed));
}

export { STONE_RADIUS };
