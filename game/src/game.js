// Match flow and input: aim → charge → deliver → sweep → score.
// You are RED, the AI is YELLOW. 4 ends, 8 stones per team per end.

import { HOUSE, PHYSICS, SHEET, STONES_PER_TEAM, TOTAL_ENDS } from './constants.js';
import { applyHogLineRule, createStone, launchStone, predictPath, stepPhysics, stoneSpeed } from './physics.js';
import { nextHammer, otherTeam, scoreEnd } from './scoring.js';
import { planAiShot } from './ai.js';
import { CURL_BUTTONS, drawScene } from './render.js';
import { applyShotScene } from './scenes.js';
import { ensureAudio, playStoneClick, setSlideSound } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

function speedForPower(power) {
  return PHYSICS.minThrowSpeed + power * (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
}

// Power whose throw, with no sweeping, stops on the button.
function drawWeightPower() {
  const distance = HOUSE.centerX - SHEET.hackX;
  const speed = Math.sqrt(2 * PHYSICS.friction * distance);
  return (speed - PHYSICS.minThrowSpeed) / (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
}

const state = {
  end: 1,
  hammer: 'yellow',
  scores: { red: 0, yellow: 0 },
  thrown: { red: 0, yellow: 0 },
  turn: 'red',
  phase: 'aim', // aim | charging | sliding | aiWait | endSummary | matchEnd
  stones: [],
  delivered: null,
  sweeping: false,
  brushMarks: [],
  highlightStones: [],
  message: '',
  overlay: null,
  aim: { angle: 0, curl: 1, power: 0.5, drawPower: 0.5, predicted: null },
  speedForPower,
};
state.aim.drawPower = drawWeightPower();
state.aim.power = state.aim.drawPower;

let shotMode = new URLSearchParams(window.location.search).get('shot');
let aiTimer = 0;
let aiPlan = null;
let chargeDirection = 1;
let spaceHeld = false;
let mouseSweepUntil = 0;
let lastMouse = null;
let brushTimer = 0;
let pendingHammer = state.hammer;

function newMatch() {
  state.end = 1;
  state.hammer = 'yellow';
  state.scores = { red: 0, yellow: 0 };
  startEnd();
}

function startEnd() {
  state.thrown = { red: 0, yellow: 0 };
  state.stones = [];
  state.brushMarks = [];
  state.highlightStones = [];
  state.overlay = null;
  state.turn = otherTeam(state.hammer); // hammer throws last
  beginTurn();
}

function beginTurn() {
  const stone = createStone(state.turn, SHEET.hackX, SHEET.centerY);
  stone.spinAngle = state.turn === 'red' ? -0.6 : 0.9;
  state.stones.push(stone);
  state.delivered = stone;
  state.sweeping = false;
  if (state.turn === 'red') {
    state.phase = 'aim';
    state.aim.power = state.aim.drawPower;
    state.message = `Your throw (${state.thrown.red + 1} of ${STONES_PER_TEAM}) — aim, pick curl, hold click for power`;
  } else {
    state.phase = 'aiWait';
    aiTimer = 1.0;
    aiPlan = planAiShot(state.stones.filter((s) => s !== stone), STONES_PER_TEAM - state.thrown.yellow);
    state.message = `YELLOW skip calls: ${aiPlan.call}`;
  }
}

function throwCurrentStone(angle, speed, curl) {
  const stone = state.delivered;
  state.thrown[stone.team] += 1;
  launchStone(stone, angle, speed, curl);
  state.phase = 'sliding';
  state.message =
    stone.team === 'red'
      ? 'Stone away — hold SPACE or wave the mouse to sweep!'
      : 'YELLOW stone sliding…';
}

function finishDelivery() {
  const stone = state.delivered;
  const hogged = applyHogLineRule(stone);
  setSlideSound(0, false);
  state.sweeping = false;

  if (state.thrown.red >= STONES_PER_TEAM && state.thrown.yellow >= STONES_PER_TEAM) {
    finishEnd();
    return;
  }
  if (hogged) {
    state.message = 'Hogged! Stone never crossed the hog line — removed.';
  } else {
    const standing = scoreEnd(state.stones);
    if (standing.scoringTeam === 'red') {
      state.message = `You hold shot stone — counting ${standing.points} if the end stopped now.`;
    } else if (standing.scoringTeam === 'yellow') {
      state.message = `YELLOW holds shot stone — counting ${standing.points}.`;
    } else {
      state.message = 'House is empty — draw one in!';
    }
  }
  state.turn = otherTeam(state.turn);
  beginTurn();
  // Keep the result message visible until the next delivery.
  if (state.phase === 'aim' && !hogged) {
    state.message += ` Your throw ${state.thrown.red + 1} of ${STONES_PER_TEAM}.`;
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.scoringTeam) state.scores[result.scoringTeam] += result.points;
  state.highlightStones = result.countingStones;
  pendingHammer = nextHammer(state.hammer, result.scoringTeam);

  const scoreLine = `Score: RED ${state.scores.red} — ${state.scores.yellow} YELLOW`;
  const resultLine = result.scoringTeam
    ? `${result.scoringTeam === 'red' ? '🔴 RED' : '🟡 YELLOW'} scores ${result.points} point${result.points === 1 ? '' : 's'}`
    : 'Blank end — nobody scores';

  if (state.end >= TOTAL_ENDS) {
    state.phase = 'matchEnd';
    const winner =
      state.scores.red === state.scores.yellow
        ? '🤝 MATCH TIED'
        : state.scores.red > state.scores.yellow
          ? '🏆 RED WINS THE MATCH!'
          : '🏆 YELLOW WINS THE MATCH';
    state.overlay = {
      title: winner,
      lines: [resultLine, scoreLine, 'Press R or click to play again'],
    };
    state.message = 'Match over — press R for a rematch';
  } else {
    state.phase = 'endSummary';
    state.overlay = {
      title: `END ${state.end} COMPLETE`,
      lines: [
        resultLine,
        scoreLine,
        `🔨 Hammer to ${pendingHammer.toUpperCase()} for End ${state.end + 1}`,
        'Press SPACE or click for the next end',
      ],
    };
    state.message = `End ${state.end} done — ${resultLine.toLowerCase()}`;
  }
}

function advanceFromSummary() {
  if (state.phase === 'endSummary') {
    state.end += 1;
    state.hammer = pendingHammer;
    startEnd();
  } else if (state.phase === 'matchEnd') {
    newMatch();
  }
}

function update(dt, nowMs) {
  if (shotMode) return; // showcase scenes stay frozen and complete

  if (state.phase === 'charging') {
    state.aim.power += chargeDirection * dt * 0.85;
    if (state.aim.power >= 1) { state.aim.power = 1; chargeDirection = -1; }
    if (state.aim.power <= 0) { state.aim.power = 0; chargeDirection = 1; }
  }

  if (state.phase === 'aiWait') {
    aiTimer -= dt;
    if (aiTimer <= 0 && aiPlan) {
      throwCurrentStone(aiPlan.angle, aiPlan.speed, aiPlan.curl);
      aiPlan = null;
    }
  }

  if (state.phase === 'aim' || state.phase === 'charging') {
    state.aim.predicted = predictPath(
      SHEET.hackX, SHEET.centerY, state.aim.angle, speedForPower(state.aim.power), state.aim.curl,
    );
  }

  if (state.phase === 'sliding') {
    const stone = state.delivered;
    state.sweeping =
      stone.team === 'red' && (spaceHeld || nowMs < mouseSweepUntil) && stoneSpeed(stone) > 30;
    const events = stepPhysics(state.stones, stone, state.sweeping, dt);
    for (const event of events) playStoneClick(event.strength);
    for (const s of state.stones) {
      if (s.moving) s.spinAngle = (s.spinAngle ?? 0) + s.curl * dt * 1.1;
    }
    setSlideSound(stoneSpeed(stone), state.sweeping);

    if (state.sweeping) {
      brushTimer -= dt;
      if (brushTimer <= 0) {
        brushTimer = 0.09;
        const speed = stoneSpeed(stone) || 1;
        state.brushMarks.push({
          x: stone.x + (stone.vx / speed) * 34,
          y: stone.y + (stone.vy / speed) * 34,
          angle: Math.atan2(stone.vy, stone.vx),
          alpha: 1,
        });
        if (state.brushMarks.length > 90) state.brushMarks.shift();
      }
    }

    if (!state.stones.some((s) => s.moving)) finishDelivery();
  }

  for (const mark of state.brushMarks) mark.alpha = Math.max(0, mark.alpha - dt / 7);
  state.brushMarks = state.brushMarks.filter((mark) => mark.alpha > 0.02);
}

// ---- Input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  if (lastMouse && state.phase === 'sliding') {
    const moved = Math.hypot(point.x - lastMouse.x, point.y - lastMouse.y);
    if (moved > 26) mouseSweepUntil = performance.now() + 420; // fast waving = sweeping
  }
  lastMouse = point;
  if ((state.phase === 'aim' || state.phase === 'charging') && point.x > SHEET.hackX + 30) {
    const angle = Math.atan2(point.y - SHEET.centerY, point.x - SHEET.hackX);
    state.aim.angle = Math.max(-0.19, Math.min(0.19, angle));
  }
});

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  if (shotMode) return;
  const point = canvasPoint(event);
  const button = CURL_BUTTONS.find(
    (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h,
  );
  if (button) {
    state.aim.curl = button.curl;
    return;
  }
  if (state.phase === 'endSummary' || state.phase === 'matchEnd') {
    advanceFromSummary();
    return;
  }
  if (state.phase === 'aim') {
    state.phase = 'charging';
    state.aim.power = 0;
    chargeDirection = 1;
    state.message = 'Charging… release to deliver!';
  }
});

window.addEventListener('mouseup', () => {
  if (shotMode || state.phase !== 'charging') return;
  throwCurrentStone(state.aim.angle, speedForPower(state.aim.power), state.aim.curl);
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  if (event.code === 'Space') event.preventDefault();
  if (event.repeat) return;
  if (event.code === 'KeyR') {
    shotMode = null;
    newMatch();
    return;
  }
  if (shotMode) return;
  if (event.code === 'Space') {
    spaceHeld = true;
    if (state.phase === 'endSummary' || state.phase === 'matchEnd') advanceFromSummary();
  }
  if (event.code === 'Digit1') state.aim.curl = -1;
  if (event.code === 'Digit2') state.aim.curl = 0;
  if (event.code === 'Digit3') state.aim.curl = 1;
  if (event.code === 'ArrowUp') state.aim.angle = Math.max(-0.19, state.aim.angle - 0.0035);
  if (event.code === 'ArrowDown') state.aim.angle = Math.min(0.19, state.aim.angle + 0.0035);
  if (event.code === 'Enter' && state.phase === 'aim') {
    state.phase = 'charging';
    state.aim.power = 0;
    chargeDirection = 1;
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') spaceHeld = false;
  if (event.code === 'Enter' && !shotMode && state.phase === 'charging') {
    throwCurrentStone(state.aim.angle, speedForPower(state.aim.power), state.aim.curl);
  }
});

// ---- Boot + main loop ------------------------------------------------------

if (shotMode && applyShotScene(state, shotMode)) {
  // Deterministic showcase; R starts a real match.
} else {
  shotMode = null;
  newMatch();
}

let lastFrame = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  update(dt, nowMs);
  drawScene(ctx, state, nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
