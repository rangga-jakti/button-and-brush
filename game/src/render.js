// All drawing: a Nordic club sheet seen from above, warm wood boards with
// sponsor boards, glacier-blue pebbled ice, painted house, granite stones
// with team handles, sweepers with brooms, a broadcast scoreboard, a
// house-cam inset that zooms the rings, call chips, a coach card for the
// first stones, and a replay bar for watching the last delivery back.

import { CALLS, SHEET, SKIPS, TEAMS, VIEW, WEIGHTS, weightNameFor } from "./config.js";
import { distToButton, inHouse, scoreHouse } from "./scoring.js";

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
const scratches = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 2600; i++) {
    pebbles.push({ x: SHEET.left + rand() * (SHEET.right - SHEET.left), y: SHEET.top + rand() * (SHEET.bottom - SHEET.top), r: 0.7 + rand() * 1.5, a: 0.05 + rand() * 0.13 });
  }
  for (let i = 0; i < 90; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    scratches.push({ x, y, len: 26 + rand() * 90, a: 0.04 + rand() * 0.07 });
  }
}

export function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, "#13273c");
  g.addColorStop(1, "#0a1624");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow over the house end of the sheet.
  const glow = ctx.createRadialGradient(SHEET.teeX, SHEET.centreY, 60, SHEET.teeX, SHEET.centreY, 560);
  glow.addColorStop(0, "rgba(190,225,250,0.16)");
  glow.addColorStop(1, "rgba(190,225,250,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawSheet(ctx, state) {
  const { left, right, top, bottom, centreY } = SHEET;
  // Wood boards around the ice, with painted sponsor boards on them.
  ctx.fillStyle = "#6d4a2f";
  rr(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.fillStyle = "#7d5836";
  rr(ctx, left - 10, top - 10, right - left + 20, bottom - top + 20, 14);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const bx = left + 30 + i * 172;
    ctx.fillStyle = i % 2 ? "rgba(32,54,94,0.85)" : "rgba(180,35,42,0.85)";
    rr(ctx, bx, top - 15, 158, 13, 4); ctx.fill();
    text(ctx, ["BUTTON & BRUSH", "CLUB NIGHT", "PEBBLE & CO", "HAMMER TIME", "EST. CLUB NIGHT", "SWEEP HARD", "THE BUTTON"][i],
      bx + 79, top - 8, 9.5, "rgba(244,249,252,0.92)", "center", 800);
  }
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
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = "round";
  for (const s of scratches) {
    ctx.strokeStyle = `rgba(90,130,165,${s.a})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.len, s.y + 3); ctx.stroke();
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
  drawHouse(ctx, SHEET.button.x, SHEET.button.y, SHEET.houseR);
  text(ctx, "HOG LINE", SHEET.hogX, top + 18, 12, "#8f2b20", "center", 800);
  text(ctx, "BACK LINE", SHEET.backX, top + 18, 12, "#20365e", "center", 800);
  text(ctx, "BUTTON & BRUSH CURLING CLUB", (left + SHEET.hogX) / 2 + 60, bottom - 16, 13, "rgba(32,54,94,0.5)", "center", 800);
  ctx.restore();
}

function drawHouse(ctx, x, y, houseR) {
  const rings = [
    { r: houseR, fill: "#2e6fb7" },
    { r: houseR * 0.66, fill: "#f4f9fc" },
    { r: houseR * 0.4, fill: "#c0392b" },
    { r: houseR * 0.16, fill: "#f4f9fc" },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath(); ctx.arc(x, y, ring.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(20,40,66,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, houseR, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#20365e";
  ctx.beginPath(); ctx.arc(x, y, Math.max(3, houseR * 0.033), 0, Math.PI * 2); ctx.fill();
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

export function drawStone(ctx, stone, highlight, scale = 1) {
  const r = SHEET.stoneR * scale;
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = "rgba(18,38,58,0.28)";
  ctx.beginPath(); ctx.ellipse(3 * scale, 5 * scale, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-5 * scale, -6 * scale, 3 * scale, 0, 0, r);
  body.addColorStop(0, "#aebfd0");
  body.addColorStop(0.6, "#64798c");
  body.addColorStop(1, "#3d5268");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(20,34,50,0.55)";
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();
  // Speckled granite band and a top specular streak.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath(); ctx.arc(0, 0, r - 3.4 * scale, Math.PI * 0.9, Math.PI * 1.55); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.48, r * 0.3, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
  // Handle, rotated by the stone's spin so the turn reads on screen.
  ctx.rotate(stone.spin);
  ctx.fillStyle = team.handleDark;
  rr(ctx, -11 * scale, -4.5 * scale, 22 * scale, 9 * scale, 4.5 * scale); ctx.fill();
  ctx.fillStyle = team.handle;
  rr(ctx, -11 * scale, -4.5 * scale, 22 * scale, 6 * scale, 3 * scale); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.arc(0, 0, 3.2 * scale, 0, Math.PI * 2); ctx.fill();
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
// Jackets, heads, both legs and a spray of ice when the brushes bite.
export function drawSweepers(ctx, stone, sweep, time, team) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8 && sweep <= 0) return;
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  const px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 30 + px * side * 34;
    const by = stone.y + uy * 30 + py * side * 34;
    const scrub = Math.sin(time * 26 + side * 2) * (4 + sweep * 10);
    const hx = stone.x + ux * (34 + scrub) + px * side * 11;
    const hy = stone.y + uy * (34 + scrub) + py * side * 11;
    // Legs first, trailing in a skating stride.
    ctx.strokeStyle = "#20365e";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const leg of [-1, 1]) {
      const stride = Math.sin(time * 9 + side + leg * 2.4) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - ux * 6, by - uy * 6);
      ctx.lineTo(bx - ux * (24 + stride) + px * (side * 5 + leg * 7),
        by - uy * (24 + stride) + py * (side * 5 + leg * 7));
      ctx.stroke();
    }
    // Broom shaft and head.
    ctx.strokeStyle = "#7d5836";
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = sweep > 0.05 ? "#f7c948" : "#c9a86a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(hx - px * 10, hy - py * 10);
    ctx.lineTo(hx + px * 10, hy + py * 10);
    ctx.stroke();
    // Skater: shadow, jacket with a team stripe, head with a cap.
    ctx.fillStyle = "rgba(18,38,58,0.25)";
    ctx.beginPath(); ctx.ellipse(bx + 2, by + 5, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAMS[team].cloth;
    ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TEAMS[team].clothDark;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(bx, by, 9.5, 0.4, 2.6); ctx.stroke();
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath(); ctx.arc(bx + ux * 5, by + uy * 5, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAMS[team].clothDark;
    ctx.beginPath(); ctx.arc(bx + ux * 3, by + uy * 3, 7, Math.PI * 0.95, Math.PI * 1.95); ctx.fill();
  }
  if (sweep > 0.05) {
    text(ctx, "SWEEP!", stone.x, stone.y - 50, 21, "#b4232a", "center", 900);
  }
}

// The skip stands at the house with the broom down as the aiming target.
export function drawSkip(ctx, team, targetY) {
  const x = SHEET.teeX + 196, y = targetY;
  ctx.fillStyle = "rgba(18,38,58,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 2, y + 5, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#20365e";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x - 6, y + 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + 9, y + 25); ctx.stroke();
  ctx.fillStyle = TEAMS[team].cloth;
  ctx.beginPath(); ctx.arc(x, y, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2c9a0";
  ctx.beginPath(); ctx.arc(x - 3, y - 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAMS[team].clothDark;
  ctx.beginPath(); ctx.arc(x - 3, y - 4, 7, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7d5836";
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(x - 9, y + 7); ctx.lineTo(x - 38, y + 18); ctx.stroke();
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x - 38, y + 9); ctx.lineTo(x - 38, y + 27); ctx.stroke();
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
// The band matching the current call is lit and labelled louder.
export function drawWeightBands(ctx, angle, turn, callWeight) {
  WEIGHTS.forEach((w, i) => {
    const stopDist = (w.speed * w.speed) / (2 * 56);
    const x = SHEET.hackX + Math.cos(angle) * stopDist;
    const y = SHEET.centreY + Math.sin(angle) * stopDist + turn * i * 6;
    if (x > SHEET.right - 30) return;
    const lit = w.name === callWeight;
    ctx.fillStyle = w.colour + (lit ? "66" : "2e");
    ctx.beginPath(); ctx.ellipse(x, y, lit ? 44 : 34, lit ? 26 : 20, 0, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.strokeStyle = w.colour;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(x, y, 44, 26, 0, 0, Math.PI * 2); ctx.stroke();
    }
    text(ctx, w.name, x, y - (lit ? 38 : 30), lit ? 14 : 11, lit ? "#173a56" : "#33506e", "center", 900);
  });
}

// Pulsing target marker for the called shot.
export function drawTargetMarker(ctx, target, callName, time) {
  const pulse = 1 + Math.sin(time * 5) * 0.12;
  ctx.save();
  ctx.strokeStyle = "#b4232a";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(target.x, target.y, 24 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(target.x, target.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#b4232a"; ctx.fill();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    ctx.beginPath();
    ctx.moveTo(target.x + dx * 30 * pulse, target.y + dy * 30 * pulse);
    ctx.lineTo(target.x + dx * 40 * pulse, target.y + dy * 40 * pulse);
    ctx.stroke();
  }
  text(ctx, callName, target.x, target.y - 52, 14, "#b4232a", "center", 900);
  ctx.restore();
}

// Ice spray and granite sparks.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.colour.replace("A", String(a.toFixed(2)));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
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
  text(ctx, state.subtitle, 44, 72, 14, "#9fc6de", "left", 600);
  text(ctx, `END ${state.end} / ${state.endsTotal}`, 360, 42, 22, "#f7c948", "center", 900);
  hammerIcon(ctx, 308, 70);
  text(ctx, `HAMMER: ${state.hammer === 0 ? "YOU" : SKIPS[state.skipIndex].name}`, 382, 71, 15, "#f4f9fc", "center", 800);
  if (state.fgzActive) {
    ctx.fillStyle = "rgba(87,183,232,0.22)";
    rr(ctx, 470, 58, 108, 26, 13); ctx.fill();
    text(ctx, `FGZ ${state.thrownThisEnd + 1}/5`, 524, 72, 14, "#bfe6fb", "center", 800);
  }
  for (const team of [0, 1]) {
    const x = team === 0 ? 606 : 822;
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath(); ctx.arc(x, 40, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, team === 1 ? SKIPS[state.skipIndex].name : TEAMS[team].name, x + 18, 41, 19, "#f4f9fc", "left", 900);
    text(ctx, String(state.score[team]), x + 128, 41, 30, "#f7c948", "center", 900);
    stonePips(ctx, x + 2, 72, team, state.stonesLeft[team], 8);
  }
  text(ctx, state.call, VIEW.width - 44, 42, 18, "#f4f9fc", "right", 800);
  text(ctx, state.callSub, VIEW.width - 44, 71, 13.5, "#9fc6de", "right", 600);
}

// House cam: a zoomed inset of the rings so a close measure reads at a
// glance, with the counting stones ringed and the shot stone pulsed.
export function drawHouseCam(ctx, state) {
  const box = { x: 44, y: 452, w: 252, h: 168 };
  ctx.save();
  ctx.fillStyle = "rgba(10,24,40,0.94)";
  rr(ctx, box.x - 6, box.y - 6, box.w + 12, box.h + 12, 14); ctx.fill();
  ctx.strokeStyle = "rgba(247,201,72,0.65)";
  ctx.lineWidth = 1.8; ctx.stroke();
  rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.clip();
  const ice = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
  ice.addColorStop(0, "#d9edf7");
  ice.addColorStop(1, "#eef7fc");
  ctx.fillStyle = ice;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const scale = 0.52;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2 + 8;
  const map = (x, y) => ({ x: cx + (x - SHEET.button.x) * scale, y: cy + (y - SHEET.button.y) * scale });
  drawHouse(ctx, cx, cy, SHEET.houseR * scale);
  const result = scoreHouse(state.stones);
  for (const s of state.stones) {
    if (s.out) continue;
    const p = map(s.x, s.y);
    if (p.x < box.x - 20 || p.x > box.x + box.w + 20 || p.y < box.y - 20 || p.y > box.y + box.h + 20) continue;
    drawStone(ctx, { ...s, x: p.x, y: p.y }, false, scale);
  }
  result.counting.forEach((s, i) => {
    const p = map(s.x, s.y);
    ctx.strokeStyle = "#f7c948";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, SHEET.stoneR * scale + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#f7c948";
    ctx.beginPath(); ctx.arc(p.x + 13, p.y - 13, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), p.x + 13, p.y - 12, 11, "#0a1828", "center", 900);
  });
  // Header strip inside the inset.
  ctx.fillStyle = "rgba(10,24,40,0.9)";
  ctx.fillRect(box.x, box.y, box.w, 26);
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.arc(box.x + 16, box.y + 13, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, "HOUSE CAM", box.x + 28, box.y + 14, 13, "#f4f9fc", "left", 900);
  const label = result.team < 0 ? "house empty"
    : `${result.team === 0 ? "YOU" : SKIPS[state.skipIndex].name} counts ${result.points}`;
  text(ctx, label, box.x + box.w - 10, box.y + 14, 12.5, "#f7c948", "right", 800);
  ctx.restore();
}

// The four call chips, bottom left. Rects are shared with the input code.
export function callChipRects() {
  return CALLS.map((call, i) => ({ call, x: 44 + i * 104, y: 634, w: 96, h: 36 }));
}

export function drawCallChips(ctx, state) {
  for (const chip of callChipRects()) {
    const active = state.callId === chip.call.id;
    ctx.fillStyle = active ? "#b4232a" : "rgba(10,24,40,0.88)";
    rr(ctx, chip.x, chip.y, chip.w, chip.h, 10); ctx.fill();
    ctx.strokeStyle = active ? "#f7c948" : "rgba(159,198,222,0.45)";
    ctx.lineWidth = active ? 2.2 : 1.2; ctx.stroke();
    text(ctx, chip.call.name, chip.x + chip.w / 2, chip.y + 14, 13.5, "#f4f9fc", "center", 900);
    text(ctx, `key ${chip.call.key} - ${chip.call.weight}`, chip.x + chip.w / 2, chip.y + 28, 10, active ? "#ffd9a8" : "#9fc6de", "center", 700);
  }
}

// Coach card for the first stones of a match: one step at a time.
export function drawCoach(ctx, state) {
  if (!state.coach) return;
  const steps = [
    "1. Move the mouse: the red line is your stone swept, the dashed line is it left alone.",
    "2. Pick a call (keys 1 to 4), hold mouse or Space to charge the weight, release to deliver.",
    "3. While it slides, hold mouse or S and scrub: sweeping carries it farther and straighter.",
  ];
  const w = 760, x = (VIEW.width - w) / 2, y = 108;
  ctx.fillStyle = "rgba(10,24,40,0.92)";
  rr(ctx, x, y, w, 44, 12); ctx.fill();
  ctx.strokeStyle = "rgba(127,212,193,0.7)";
  ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, "COACH", x + 18, y + 23, 13, "#7fd4c1", "left", 900);
  text(ctx, steps[state.coachStep] || steps[0], x + 78, y + 23, 15, "#f4f9fc", "left", 700);
}

// Replay bar: watching the last delivery back, ghost trail and all.
export function drawReplayBar(ctx, state) {
  const w = 520, x = (VIEW.width - w) / 2, y = 108;
  ctx.fillStyle = "rgba(10,24,40,0.92)";
  rr(ctx, x, y, w, 44, 12); ctx.fill();
  ctx.strokeStyle = "rgba(228,87,46,0.8)";
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.arc(x + 24, y + 22, 7, 0, Math.PI * 2); ctx.fill();
  text(ctx, `REPLAY - ${state.replayLabel}`, x + 42, y + 23, 15, "#f4f9fc", "left", 900);
  const frac = state.replayFrames.length > 1
    ? state.replayIndex / (state.replayFrames.length - 1) : 0;
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  rr(ctx, x + w - 170, y + 17, 140, 10, 5); ctx.fill();
  ctx.fillStyle = "#e4572e";
  rr(ctx, x + w - 170, y + 17, Math.max(10, 140 * frac), 10, 5); ctx.fill();
}

// Bottom weight meter with the four called weights marked.
export function drawWeightMeter(ctx, chargeSpeed, turn, sweeping, callWeight) {
  const x = 486, y = 678, w = 540, h = 20;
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
    const lit = wt.name === callWeight;
    ctx.fillStyle = lit ? "#f7c948" : "#f4f9fc";
    ctx.fillRect(tx - (lit ? 2 : 1), y - (lit ? 6 : 3), lit ? 4 : 2, h + (lit ? 12 : 6));
    text(ctx, wt.name, tx, y - 20, 0.1, "transparent", "center", 800);
  }
  if (chargeSpeed > min) {
    text(ctx, weightNameFor(chargeSpeed), x + w / 2, y + h / 2 + 1, 14, "#0a1828", "center", 900);
  }
  if (sweeping) text(ctx, "SWEEPING: farther and straighter", x + w / 2, y - 20, 13, "#7fd4c1", "center", 800);
  else if (callWeight) text(ctx, `call wants ${callWeight} weight`, x + w / 2, y - 20, 13, "#9fc6de", "center", 700);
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
  ctx.fillStyle = "rgba(8,20,34,0.74)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, "BUTTON & BRUSH", VIEW.width / 2, 118, 68, "#f4f9fc", "center", 900);
  text(ctx, "Draw, guard, freeze, take out. Sweep it home against a skip who plans.", VIEW.width / 2, 164, 20, "#bfe6fb", "center", 600);
  const lines = [
    "Mouse aims the broom, keys 1 to 4 call the shot, Q / E sets the turn, hold and release to deliver.",
    "Scrub while it slides to sweep. R replays the last stone. Closest to the button scores.",
  ];
  lines.forEach((l, i) => text(ctx, l, VIEW.width / 2, 196 + i * 27, 16.5, "#e8f4fa", "center", 600));
  // Three rival skip cards.
  SKIPS.forEach((skip, i) => {
    const x = 190 + i * 310, y = 262, w = 280, h = 118;
    const active = state.skipIndex === i;
    ctx.fillStyle = active ? "rgba(32,54,94,0.96)" : "rgba(10,24,40,0.82)";
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = active ? "#f7c948" : "rgba(159,198,222,0.4)";
    ctx.lineWidth = active ? 2.6 : 1.4; ctx.stroke();
    ctx.fillStyle = "#f2b705";
    ctx.beginPath(); ctx.arc(x + 34, y + 34, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, skip.name, x + 58, y + 28, 24, "#f4f9fc", "left", 900);
    text(ctx, `${skip.title} - ${skip.level}`, x + 58, y + 52, 13.5, "#f7c948", "left", 800);
    const words = skip.blurb.split(" ");
    let line = "", ly = y + 80;
    for (const word of words) {
      if ((line + " " + word).length > 38) { text(ctx, line, x + 18, ly, 13.5, "#cfe6f2", "left", 600); ly += 19; line = word; }
      else line = line ? line + " " + word : word;
    }
    if (line) text(ctx, line, x + 18, ly, 13.5, "#cfe6f2", "left", 600);
  });
  state.menuButtons.forEach((b) => {
    ctx.fillStyle = b.primary ? "#b4232a" : "rgba(244,249,252,0.12)";
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = b.primary ? "#f7c948" : "rgba(244,249,252,0.4)";
    ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, "#f4f9fc", "center", 800);
  });
  text(ctx, `${state.matchLength.name}: ${state.matchLength.blurb}   -   click a skip card to choose your rival`,
    VIEW.width / 2, 648, 16, "#9fc6de", "center", 700);
}

export function drawEndPanel(ctx, state) {
  ctx.fillStyle = "rgba(8,20,34,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640, h = 392, x = (VIEW.width - w) / 2, y = 150;
  ctx.fillStyle = "rgba(10,24,40,0.96)";
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = "#f7c948"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.panelTitle, VIEW.width / 2, y + 46, 36, "#f4f9fc", "center", 900);
  text(ctx, state.panelSub, VIEW.width / 2, y + 84, 17.5, "#bfe6fb", "center", 600);
  const cols = state.endsTotal;
  const tw = Math.min(44, (w - 190) / cols);
  const tx = VIEW.width / 2 - (tw * cols) / 2 + 58;
  for (let e = 0; e < cols; e++) {
    text(ctx, String(e + 1), tx + e * tw, y + 126, 14, "#9fc6de", "center", 700);
  }
  for (const team of [0, 1]) {
    const ry = y + 160 + team * 42;
    ctx.fillStyle = TEAMS[team].handle;
    ctx.beginPath(); ctx.arc(x + 58, ry, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, team === 1 ? SKIPS[state.skipIndex].name : TEAMS[team].name, x + 76, ry, 16, "#f4f9fc", "left", 800);
    for (let e = 0; e < cols; e++) {
      const v = state.endScores[e] ? state.endScores[e][team] : null;
      text(ctx, v === null ? "-" : String(v), tx + e * tw, ry, 17, v ? "#f7c948" : "#5f7d94", "center", 800);
    }
    text(ctx, String(state.score[team]), x + w - 52, ry, 24, "#f4f9fc", "center", 900);
  }
  // Match stats: what each side actually did with its stones.
  const st = state.stats;
  text(ctx, `Your stones: ${st.drawsIn} draws in - ${st.takeouts} takeouts - ${st.guards} guards - best ${st.bestDist === null ? "-" : Math.round(st.bestDist) + " px from button"}`,
    VIEW.width / 2, y + 268, 14.5, "#cfe6f2", "center", 700);
  text(ctx, `Rival stones: ${st.rivalDrawsIn} draws in - ${st.rivalTakeouts} takeouts. Press R to replay the last stone.`,
    VIEW.width / 2, y + 294, 15, "#9fc6de", "center", 600);
  text(ctx, state.panelFoot, VIEW.width / 2, y + h - 40, 17, "#e8f4fa", "center", 700);
}

export { distToButton, inHouse };
