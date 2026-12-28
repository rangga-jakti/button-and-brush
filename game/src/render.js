// All drawing: a Nordic club sheet seen from above, warm wood boards,
// glacier-blue pebbled ice, painted house, granite stones with team
// handles, sweepers with brooms, and a broadcast scoreboard that always
// shows the end, the hammer and the score.

import { SHEET, TEAMS, VIEW, WEIGHTS, weightNameFor } from "./config.js";
import { distToButton, inHouse } from "./scoring.js";

const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, colour, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// Deterministic pebble and scratch field so the ice looks worked-in.
const pebbles = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 2600; i++) {
    pebbles.push({ x: SHEET.left + rand() * (SHEET.right - SHEET.left), y: SHEET.top + rand() * (SHEET.bottom - SHEET.top), r: 0.7 + rand() * 1.5, a: 0.05 + rand() * 0.13 });
  }
}

export function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, "#13273c");
  g.addColorStop(1, "#0a1624");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawSheet(ctx, state) {
  const { left, right, top, bottom, centreY } = SHEET;
  // Wood boards around the ice.
  ctx.fillStyle = "#6d4a2f";
  rr(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.fillStyle = "#7d5836";
  rr(ctx, left - 10, top - 10, right - left + 20, bottom - top + 20, 14);
  ctx.fill();
  // Ice.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#cfe6f2");
  ice.addColorStop(0.55, "#e8f4fa");
  ice.addColorStop(1, "#d7ecf6");
  ctx.fillStyle = ice;
  rr(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();
  ctx.save();
  rr(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  // Pebble.
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Free guard zone tint between hog line and house.
  if (state.fgzActive) {
    ctx.fillStyle = "rgba(87,183,232,0.10)";
    ctx.fillRect(SHEET.hogX, top, SHEET.teeX - SHEET.houseR - SHEET.hogX, bottom - top);
    ctx.strokeStyle = "rgba(31,111,168,0.35)";
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(SHEET.hogX, top); ctx.lineTo(SHEET.hogX, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Faint lane bands, a painted club crest and distance ticks.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? "rgba(87,183,232,0.05)" : "rgba(255,255,255,0.05)";
    ctx.fillRect(left + i * ((right - left) / 6), top, (right - left) / 6, bottom - top);
  }
  ctx.strokeStyle = "rgba(32,54,94,0.20)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(540, centreY, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(540, centreY, 52, 0, Math.PI * 2); ctx.stroke();
  text(ctx, "B&B", 540, centreY - 8, 34, "rgba(32,54,94,0.28)", "center", 900);
  text(ctx, "EST. CLUB NIGHT", 540, centreY + 24, 12, "rgba(32,54,94,0.32)", "center", 800);
  text(ctx, "GUARD ZONE", 620, top + 18, 12, "rgba(31,111,168,0.55)", "center", 800);
  text(ctx, "THE HOUSE", SHEET.teeX, bottom - 16, 12, "rgba(32,54,94,0.55)", "center", 800);
  // Centre line and side lines.
  ctx.strokeStyle = "rgba(31,111,168,0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left + 8, centreY); ctx.lineTo(right - 8, centreY); ctx.stroke();
  ctx.strokeStyle = "rgba(31,111,168,0.25)";
  for (const y of [top + 26, bottom - 26]) {
    ctx.beginPath(); ctx.moveTo(left + 8, y); ctx.lineTo(right - 8, y); ctx.stroke();
  }
  // Hog line, tee line, back line.
  ctx.fillStyle = "#c0392b";
  ctx.fillRect(SHEET.hogX - 3, top + 6, 6, bottom - top - 12);
  ctx.fillStyle = "rgba(31,111,168,0.55)";
  ctx.fillRect(SHEET.teeX - 1.5, top + 6, 3, bottom - top - 12);
  ctx.fillStyle = "#20365e";
  ctx.fillRect(SHEET.backX - 2, top + 6, 4, bottom - top - 12);
  // Hack.
  ctx.fillStyle = "#33475e";
  rr(ctx, SHEET.hackX - 26, centreY - 22, 12, 44, 4); ctx.fill();
  rr(ctx, SHEET.hackX - 26, centreY - 22, 30, 9, 4); ctx.fill();
  rr(ctx, SHEET.hackX - 26, centreY + 13, 30, 9, 4); ctx.fill();
  drawHouse(ctx);
  // Line labels.
  text(ctx, "HOG LINE", SHEET.hogX, top + 18, 12, "#8f2b20", "center", 800);
  text(ctx, "BACK LINE", SHEET.backX, top + 18, 12, "#20365e", "center", 800);
  text(ctx, "BUTTON & BRUSH CURLING CLUB", (left + SHEET.hogX) / 2 + 60, bottom - 16, 13, "rgba(32,54,94,0.5)", "center", 800);
  ctx.restore();
}

function drawHouse(ctx) {
  const { x, y } = SHEET.button;
  const rings = [
    { r: SHEET.houseR, fill: "#2e6fb7" },
    { r: SHEET.houseR * 0.66, fill: "#f4f9fc" },
    { r: SHEET.houseR * 0.4, fill: "#c0392b" },
    { r: SHEET.houseR * 0.16, fill: "#f4f9fc" },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath(); ctx.arc(x, y, ring.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(20,40,66,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, SHEET.houseR, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#20365e";
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
}

// Glossy frost streak the brushes leave behind a swept stone.
export function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [width, style] of [[30, "rgba(120,190,230,0.20)"], [17, "rgba(210,240,255,0.55)"], [7, "rgba(255,255,255,0.85)"]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const p of trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, stone, highlight) {
  const r = SHEET.stoneR;
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow and granite body.
  ctx.fillStyle = "rgba(18,38,58,0.28)";
  ctx.beginPath(); ctx.ellipse(3, 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-5, -6, 3, 0, 0, r);
  body.addColorStop(0, "#9fb2c0");
  body.addColorStop(0.6, "#64798c");
  body.addColorStop(1, "#43586c");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(20,34,50,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, r - 3.4, Math.PI * 0.9, Math.PI * 1.55); ctx.stroke();
  // Handle, rotated by the stone's spin so the turn reads on screen.
  ctx.rotate(stone.spin);
  ctx.fillStyle = team.handleDark;
  rr(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.handle;
  rr(ctx, -11, -4.5, 22, 6, 3); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = "#f7c948";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Two sweepers skating beside the stone, brooms working the ice ahead.
export function drawSweepers(ctx, stone, sweep, time, team) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8 && sweep <= 0) return;
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  const px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 26 + px * side * 30;
    const by = stone.y + uy * 26 + py * side * 30;
    const scrub = Math.sin(time * 26 + side * 2) * (4 + sweep * 9);
    const hx = stone.x + ux * (30 + scrub) + px * side * 10;
    const hy = stone.y + uy * (30 + scrub) + py * side * 10;
    // Broom shaft and head.
    ctx.strokeStyle = "#7d5836";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = sweep > 0.05 ? "#f7c948" : "#c9a86a";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hx - px * 9, hy - py * 9);
    ctx.lineTo(hx + px * 9, hy + py * 9);
    ctx.stroke();
    // Skater: cloth body, head, trailing leg.
    ctx.fillStyle = "rgba(18,38,58,0.25)";
    ctx.beginPath(); ctx.ellipse(bx + 2, by + 4, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAMS[team].cloth;
    ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath(); ctx.arc(bx + ux * 4, by + uy * 4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#20365e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx - ux * 8, by - uy * 8);
    ctx.lineTo(bx - ux * 22 + px * side * 6, by - uy * 22 + py * side * 6);
    ctx.stroke();
  }
  if (sweep > 0.05) {
    text(ctx, "SWEEP!", stone.x, stone.y - 44, 19, "#b4232a", "center", 900);
  }
}

// The skip stands at the house with the broom down as the aiming target.
export function drawSkip(ctx, team, targetY) {
  const x = SHEET.teeX + 196, y = targetY;
  ctx.fillStyle = "rgba(18,38,58,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAMS[team].cloth;
  ctx.beginPath(); ctx.arc(x, y, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2c9a0";
  ctx.beginPath(); ctx.arc(x - 3, y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7d5836";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - 8, y + 6); ctx.lineTo(x - 34, y + 16); ctx.stroke();
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 34, y + 8); ctx.lineTo(x - 34, y + 24); ctx.stroke();
}

export function drawPath(ctx, path, style, width, dashed) {
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  if (dashed) ctx.setLineDash([3, 11]);
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (const p of path) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = path[path.length - 1];
  ctx.fillStyle = style;
  ctx.beginPath(); ctx.arc(end.x, end.y, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Stopping bands for the four called weights, painted while aiming.
export function drawWeightBands(ctx, angle, turn) {
  const labels = ["GUARD", "DRAW", "HIT", "PEEL"];
  WEIGHTS.forEach((w, i) => {
    const stopDist = (w.speed * w.speed) / (2 * 56);
    const x = SHEET.hackX + Math.cos(angle) * stopDist;
    const y = SHEET.centreY + Math.sin(angle) * stopDist + turn * i * 6;
    if (x > SHEET.right - 30) return;
    ctx.fillStyle = w.colour + "33";
    ctx.beginPath(); ctx.ellipse(x, y, 34, 20, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, labels[i], x, y - 30, 11, "#33506e", "center", 800);
  });
}

function stonePips(ctx, x, y, team, left, total) {
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < left ? TEAMS[team].handle : "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.arc(x + i * 17, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function hammerIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = "#c9a86a";
  ctx.fillRect(-2.5, -2, 5, 17);
  ctx.fillStyle = "#f7c948";
  rr(ctx, -10, -11, 20, 10, 3); ctx.fill();
  ctx.restore();
}

// Top broadcast bar: end, hammer, score, stones left, the skip's call.
export function drawScoreboard(ctx, state) {
  ctx.fillStyle = "rgba(10,24,40,0.92)";
  rr(ctx, 20, 14, VIEW.width - 40, 84, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,201,72,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, "BUTTON & BRUSH", 44, 42, 25, "#f4f9fc", "left", 900);
  text(ctx, "Club night", 44, 72, 14, "#9fc6de", "left", 600);
  // End and hammer.
  text(ctx, `END ${state.end} / ${state.endsTotal}`, 360, 42, 22, "#f7c948", "center", 900);
  hammerIcon(ctx, 308, 70);
  text(ctx, `HAMMER: ${TEAMS[state.hammer].name}`, 382, 71, 15, "#f4f9fc", "center", 800);
  if (state.fgzActive) {
    ctx.fillStyle = "rgba(87,183,232,0.22)";
    rr(ctx, 470, 58, 108, 26, 13); ctx.fill();
    text(ctx, `FGZ ${state.thrownThisEnd + 1}/5`, 524, 72, 14, "#bfe6fb", "center", 800);
  }
  // Score and stone pips per team.
  for (const team of [0, 1]) {
    const x = team === 0 ? 606 : 822;
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath(); ctx.arc(x, 40, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, TEAMS[team].name, x + 18, 41, 19, "#f4f9fc", "left", 900);
    text(ctx, String(state.score[team]), x + 128, 41, 30, "#f7c948", "center", 900);
    stonePips(ctx, x + 2, 72, team, state.stonesLeft[team], 8);
  }
  // The skip's call.
  text(ctx, state.call, VIEW.width - 44, 42, 18, "#f4f9fc", "right", 800);
  text(ctx, state.callSub, VIEW.width - 44, 71, 13.5, "#9fc6de", "right", 600);
}

// Bottom weight meter with the four called weights marked.
export function drawWeightMeter(ctx, chargeSpeed, turn, sweeping) {
  const x = 340, y = 678, w = 600, h = 20;
  ctx.fillStyle = "rgba(10,24,40,0.9)";
  rr(ctx, x - 16, y - 34, w + 32, 62, 12);
  ctx.fill();
  text(ctx, "WEIGHT", x, y - 20, 13, "#9fc6de", "left", 800);
  text(ctx, turn > 0 ? "IN-TURN  (Q/E)" : "OUT-TURN  (Q/E)", x + w, y - 20, 13, "#f7c948", "right", 800);
  const min = 196, max = 648;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#7fd4c1");
  grad.addColorStop(0.42, "#57b7e8");
  grad.addColorStop(0.72, "#f2b705");
  grad.addColorStop(1, "#e4572e");
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  rr(ctx, x, y, w, h, 9); ctx.fill();
  if (chargeSpeed > min) {
    ctx.save();
    rr(ctx, x, y, w, h, 9); ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, ((chargeSpeed - min) / (max - min)) * w, h);
    ctx.restore();
  }
  for (const wt of WEIGHTS) {
    const tx = x + ((wt.speed - min) / (max - min)) * w;
    ctx.fillStyle = "#f4f9fc";
    ctx.fillRect(tx - 1, y - 3, 2, h + 6);
    text(ctx, wt.name, tx, y + h + 1, 0.1, "transparent", "center", 800);
  }
  if (chargeSpeed > min) {
    text(ctx, weightNameFor(chargeSpeed), x + w / 2, y + h / 2 + 1, 14, "#0a1828", "center", 900);
  }
  if (sweeping) text(ctx, "SWEEPING: farther and straighter", x + w / 2, y - 20, 13, "#7fd4c1", "center", 800);
}

export function drawBanner(ctx, title, sub) {
  ctx.fillStyle = "rgba(10,24,40,0.82)";
  rr(ctx, VIEW.width / 2 - 260, 196, 520, 100, 18);
  ctx.fill();
  ctx.strokeStyle = "#f7c948";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, VIEW.width / 2, 236, 40, "#f4f9fc", "center", 900);
  text(ctx, sub, VIEW.width / 2, 274, 17, "#9fc6de", "center", 700);
}

export function drawCountingRings(ctx, counting) {
  counting.forEach((s, i) => {
    ctx.strokeStyle = "#f7c948";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#f7c948";
    ctx.beginPath(); ctx.arc(s.x + 20, s.y - 20, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), s.x + 20, s.y - 19, 14, "#0a1828", "center", 900);
  });
}

export function drawMenu(ctx, state) {
  drawBackdrop(ctx);
  drawSheet(ctx, state);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, false);
  ctx.fillStyle = "rgba(8,20,34,0.72)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, "BUTTON & BRUSH", VIEW.width / 2, 150, 74, "#f4f9fc", "center", 900);
  text(ctx, "A curling match on one club sheet: draw, guard, take out, sweep it home.", VIEW.width / 2, 202, 21, "#bfe6fb", "center", 600);
  const lines = [
    "Mouse aims the broom. Q / E sets the turn. Hold mouse or Space to charge weight, release to deliver.",
    "While your stone slides, hold mouse or S and scrub: sweeping carries it farther and straighter.",
    "Eight stones a side each end. Closest to the button scores. Win the end, lose the hammer.",
    "Guards are protected in the free guard zone until five stones are thrown.",
  ];
  lines.forEach((l, i) => text(ctx, l, VIEW.width / 2, 262 + i * 30, 17.5, "#e8f4fa", "center", 600));
  // Buttons.
  state.menuButtons.forEach((b) => {
    ctx.fillStyle = b.primary ? "#b4232a" : "rgba(244,249,252,0.12)";
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = b.primary ? "#f7c948" : "rgba(244,249,252,0.4)";
    ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, "#f4f9fc", "center", 800);
  });
  text(ctx, `Ends: ${state.endsTotal}   Rival: ${state.difficultyName}   (click to change)`, VIEW.width / 2, 648, 16, "#9fc6de", "center", 700);
}

export function drawEndPanel(ctx, state) {
  ctx.fillStyle = "rgba(8,20,34,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 560, h = 330, x = (VIEW.width - w) / 2, y = 170;
  ctx.fillStyle = "rgba(10,24,40,0.95)";
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "#f7c948"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.panelTitle, VIEW.width / 2, y + 48, 36, "#f4f9fc", "center", 900);
  text(ctx, state.panelSub, VIEW.width / 2, y + 88, 18, "#bfe6fb", "center", 600);
  // Per-end table.
  const cols = state.endsTotal;
  const tw = Math.min(44, (w - 170) / cols);
  const tx = VIEW.width / 2 - (tw * cols) / 2 + 58;
  for (let e = 0; e < cols; e++) {
    text(ctx, String(e + 1), tx + e * tw, y + 132, 14, "#9fc6de", "center", 700);
  }
  for (const team of [0, 1]) {
    const ry = y + 168 + team * 42;
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath(); ctx.arc(x + 58, ry, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, TEAMS[team].name, x + 76, ry, 16, "#f4f9fc", "left", 800);
    for (let e = 0; e < cols; e++) {
      const v = state.endScores[e] ? state.endScores[e][team] : null;
      text(ctx, v === null ? "-" : String(v), tx + e * tw, ry, 17, v ? "#f7c948" : "#5f7d94", "center", 800);
    }
    text(ctx, String(state.score[team]), x + w - 52, ry, 24, "#f4f9fc", "center", 900);
  }
  text(ctx, state.panelFoot, VIEW.width / 2, y + h - 42, 17, "#e8f4fa", "center", 700);
}

export { distToButton, inHouse };
