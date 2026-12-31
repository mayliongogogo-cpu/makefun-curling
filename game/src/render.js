// Canvas rendering: ice sheet, house, stones, brooms, brush trail,
// scoreboard, power/curl controls and summary overlays.

import { COLORS, HOUSE, SHEET, STONE_RADIUS, STONES_PER_TEAM, TEAMS, TOTAL_ENDS, VIEW } from './constants.js';
import { distanceToButton, isInHouse } from './physics.js';

export const CURL_BUTTONS = [
  { curl: -1, x: 872, y: 664, w: 104, h: 38, label: '↖ OUT-TURN' },
  { curl: 0, x: 986, y: 664, w: 104, h: 38, label: '↑ STRAIGHT' },
  { curl: 1, x: 1100, y: 664, w: 104, h: 38, label: '↗ IN-TURN' },
];

// Deterministic ice speckle so every frame (and screenshot) matches.
const SPECKLES = (() => {
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return Array.from({ length: 900 }, () => ({
    x: SHEET.left + rand() * (SHEET.right - SHEET.left),
    y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
    r: 0.6 + rand() * 1.7,
    a: 0.05 + rand() * 0.16,
  }));
})();

export function drawScene(ctx, state, timeMs) {
  drawBackdrop(ctx);
  drawSheet(ctx);
  drawBrushMarks(ctx, state.brushMarks);
  drawStoneTrails(ctx, state.stones);
  if (state.phase === 'aim' || state.phase === 'charging') drawAimGuide(ctx, state);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, state);
  }
  if (state.sweeping && state.delivered && !state.delivered.out) {
    drawBrooms(ctx, state.delivered, timeMs);
  }
  drawScoreboard(ctx, state);
  drawBottomPanel(ctx, state);
  if (state.overlay) drawOverlay(ctx, state.overlay);
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a1830');
  grad.addColorStop(1, '#132c52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centerY } = SHEET;
  // Drop shadow + ice body with a soft sheen.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, COLORS.iceLight);
  ice.addColorStop(0.55, COLORS.iceMid);
  ice.addColorStop(1, COLORS.iceDeep);
  ctx.fillStyle = ice;
  roundedRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.clip();
  // Pebble texture + long skate sheen bands.
  for (const s of SPECKLES) {
    ctx.fillStyle = `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const sheen = ctx.createLinearGradient(left, top, right, top + 240);
  sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, bottom - top);

  drawHouse(ctx);

  // Sheet lines: centre, hog, tee, back.
  ctx.strokeStyle = 'rgba(43,94,167,0.55)';
  ctx.lineWidth = 2;
  line(ctx, left, centerY, right, centerY);
  ctx.strokeStyle = 'rgba(200,51,43,0.8)';
  ctx.lineWidth = 5;
  line(ctx, SHEET.hogLineX, top, SHEET.hogLineX, bottom);
  ctx.strokeStyle = 'rgba(43,94,167,0.7)';
  ctx.lineWidth = 3;
  line(ctx, HOUSE.centerX, top, HOUSE.centerX, bottom); // tee line
  line(ctx, SHEET.backLineX, top, SHEET.backLineX, bottom);

  // Hack (delivery footholds).
  ctx.fillStyle = '#274b73';
  roundedRect(ctx, SHEET.hackX - 26, centerY - 34, 14, 26, 4);
  ctx.fill();
  roundedRect(ctx, SHEET.hackX - 26, centerY + 8, 14, 26, 4);
  ctx.fill();

  ctx.fillStyle = 'rgba(39,75,115,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogLineX, top + 20);
  ctx.fillText('BACK LINE', SHEET.backLineX - 6, top + 20);
  ctx.fillText('HACK', SHEET.hackX - 18, centerY - 46);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  roundedRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.stroke();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawHouse(ctx) {
  for (const ring of HOUSE.rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(HOUSE.centerX, HOUSE.centerY, ring.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,35,63,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Button crosshair.
  ctx.strokeStyle = '#c8332b';
  ctx.lineWidth = 3;
  line(ctx, HOUSE.centerX - 14, HOUSE.centerY, HOUSE.centerX + 14, HOUSE.centerY);
  line(ctx, HOUSE.centerX, HOUSE.centerY - 14, HOUSE.centerX, HOUSE.centerY + 14);
}

// Fading polished streaks left where the brooms have swept.
function drawBrushMarks(ctx, marks) {
  for (const mark of marks) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${0.34 * mark.alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(120,170,215,${0.5 * mark.alpha})`;
    ctx.lineWidth = 1.4;
    for (let i = -2; i <= 2; i += 1) {
      line(ctx, -30, i * 5, 30, i * 5);
    }
    ctx.restore();
  }
}

function drawStoneTrails(ctx, stones) {
  for (const stone of stones) {
    if (stone.out || stone.trail.length < 2) continue;
    ctx.strokeStyle = stone.team === 'red' ? 'rgba(212,42,34,0.35)' : 'rgba(190,140,0,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const point of stone.trail) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const { x, y } = stone;
  // Shadow.
  ctx.fillStyle = 'rgba(20,45,75,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 5, y + 8, STONE_RADIUS + 2, STONE_RADIUS * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  // Granite body.
  const granite = ctx.createRadialGradient(x - 7, y - 8, 4, x, y, STONE_RADIUS + 2);
  granite.addColorStop(0, '#fdfefe');
  granite.addColorStop(0.55, '#cfd9e2');
  granite.addColorStop(1, '#8fa3b5');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(x, y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d7185';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Coloured top ring.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(x, y, STONE_RADIUS * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath();
  ctx.arc(x - 4, y - 5, STONE_RADIUS * 0.34, 0, Math.PI * 2);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Handle, rotated by the stone's spin.
  const angle = stone.spinAngle ?? -0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = team.dark;
  roundedRect(ctx, -11, -3.4, 22, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = '#e9eef4';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Gold halo on counting stones / shot stone.
  if (state.highlightStones && state.highlightStones.includes(stone)) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, STONE_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// Two sweepers' brooms working just ahead of the stone.
function drawBrooms(ctx, stone, timeMs) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const sway = Math.sin(timeMs / 55) * 13;
  for (const side of [-1, 1]) {
    const baseX = stone.x + ux * 40 - uy * side * 26;
    const baseY = stone.y + uy * 40 + ux * side * 26;
    const headX = baseX + (-uy) * sway * side;
    const headY = baseY + ux * sway * side;
    const handX = headX - ux * 58 - uy * side * 34;
    const handY = headY - uy * 58 + ux * side * 34;
    // Handle.
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    line(ctx, handX, handY, headX, headY);
    // Brush head.
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = '#1d3a63';
    roundedRect(ctx, -8, -17, 16, 34, 5);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(-8, -17, 16, 6);
    ctx.strokeStyle = 'rgba(240,220,160,0.9)';
    ctx.lineWidth = 1.6;
    for (let i = -14; i <= 14; i += 4) line(ctx, 8, i, 15, i);
    ctx.restore();
  }
  ctx.fillStyle = '#10233f';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', stone.x, stone.y - 52);
}

function drawAimGuide(ctx, state) {
  const { aim } = state;
  const startX = SHEET.hackX;
  const startY = SHEET.centerY;
  // Dashed aim line.
  ctx.strokeStyle = 'rgba(16,35,63,0.65)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  line(ctx, startX, startY, startX + Math.cos(aim.angle) * 760, startY + Math.sin(aim.angle) * 760);
  ctx.setLineDash([]);
  // Predicted curl path for the current power.
  if (aim.predicted) {
    ctx.fillStyle = 'rgba(212,42,34,0.75)';
    for (const point of aim.predicted.points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#d42a22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(aim.predicted.restX, aim.predicted.restY, STONE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function remainingStones(state, team) {
  return STONES_PER_TEAM - state.thrown[team];
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, VIEW.width, 80);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 80, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textLight;
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('🥌 CHAMPIONSHIP CURLING', 24, 38);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText(`End ${state.end} of ${TOTAL_ENDS}`, 26, 64);

  drawTeamScore(ctx, state, 'red', 470);
  drawTeamScore(ctx, state, 'yellow', 760);

  // Hammer indicator.
  const hammerTeam = TEAMS[state.hammer];
  ctx.textAlign = 'left';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('HAMMER (last stone)', 1046, 30);
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = hammerTeam.color === '#f2b705' ? COLORS.gold : '#ff7a6e';
  ctx.fillText(`🔨 ${hammerTeam.name}`, 1046, 62);
}

function drawTeamScore(ctx, state, teamId, x) {
  const team = TEAMS[teamId];
  const isTurn = state.turn === teamId && (state.phase === 'aim' || state.phase === 'charging' || state.phase === 'aiWait');
  ctx.fillStyle = isTurn ? 'rgba(232,185,60,0.16)' : 'rgba(255,255,255,0.05)';
  roundedRect(ctx, x, 10, 262, 60, 10);
  ctx.fill();
  if (isTurn) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    roundedRect(ctx, x, 10, 262, 60, 10);
    ctx.stroke();
  }
  // Mini stone icon.
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath();
  ctx.arc(x + 30, 40, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(x + 30, 40, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textLight;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`${team.name} (${team.label})`, x + 56, 36);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText(`${remainingStones(state, teamId)} stones left`, x + 56, 58);
  ctx.textAlign = 'right';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textLight;
  ctx.fillText(String(state.scores[teamId]), x + 244, 56);
}

function drawBottomPanel(ctx, state) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 640, VIEW.width, 80);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 640, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textLight;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(state.message, 24, 670);
  ctx.font = '500 13.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('Mouse aim · hold click = power · 1/2/3 curl · ↑↓ fine aim · SPACE sweep · R restart', 24, 696);

  // Power bar.
  const barX = 470;
  const barY = 664;
  const barW = 360;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundedRect(ctx, barX, barY, barW, 20, 9);
  ctx.fill();
  const power = state.aim.power;
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#3fae5a');
  grad.addColorStop(0.62, COLORS.gold);
  grad.addColorStop(1, '#d42a22');
  ctx.fillStyle = grad;
  if (power > 0.01) {
    roundedRect(ctx, barX, barY, Math.max(18, barW * power), 20, 9);
    ctx.fill();
  }
  // Draw-weight marker: the power that stops on the button.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(barX + barW * state.aim.drawPower - 1.5, barY - 5, 3, 30);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textLight;
  ctx.textAlign = 'center';
  ctx.fillText(`POWER ${Math.round(power * 100)}%  (white tick = draw to button)`, barX + barW / 2, barY + 40);

  // Curl selector buttons.
  for (const button of CURL_BUTTONS) {
    const selected = state.aim.curl === button.curl;
    ctx.fillStyle = selected ? COLORS.gold : 'rgba(255,255,255,0.1)';
    roundedRect(ctx, button.x, button.y, button.w, button.h, 9);
    ctx.fill();
    ctx.fillStyle = selected ? '#10233f' : COLORS.textLight;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 24);
  }
}

function drawOverlay(ctx, overlay) {
  ctx.fillStyle = 'rgba(8,20,40,0.52)';
  ctx.fillRect(0, 83, VIEW.width, 557);
  const w = 640;
  const h = 92 + overlay.lines.length * 34;
  const x = (VIEW.width - w) / 2;
  const y = 360 - h / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = 'rgba(16,35,63,0.96)';
  roundedRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  roundedRect(ctx, x, y, w, h, 18);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 38px system-ui, sans-serif';
  ctx.fillText(overlay.title, VIEW.width / 2, y + 56);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = '600 20px system-ui, sans-serif';
  overlay.lines.forEach((text, i) => {
    ctx.fillText(text, VIEW.width / 2, y + 102 + i * 34);
  });
}

export function shotStoneOf(stones) {
  const inHouse = stones.filter(isInHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return inHouse[0] ?? null;
}
