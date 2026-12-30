// Stone physics: sliding, curl, sweeping and granite collisions.
// A stone curls toward its turn, and the curl bites harder as it slows,
// which is why a draw bends late and a peel runs almost straight.

import { ICE, SHEET } from "./config.js";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    turn: 1, spin: Math.random() * Math.PI * 2,
    moving: false, touched: false, out: false, swept: 0,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Advance every stone by dt seconds. sweep is 0..1 for the delivered stone.
// Returns collision events [{a, b, power, x, y}] for sound and sparks.
export function stepStones(stones, dt, deliveredId, sweep) {
  const events = [];
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = speedOf(s);
    if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = s.id === deliveredId ? sweep : 0;
    s.swept = swept;
    const ux = s.vx / speed, uy = s.vy / speed;
    // Friction along the line of travel.
    const friction = ICE.friction + (ICE.sweptFriction - ICE.friction) * swept;
    const next = Math.max(0, speed - friction * dt);
    // Curl across the line of travel, toward the turn.
    const curlScale = 1 + (ICE.sweptCurl - 1) * swept;
    const curlAccel = s.turn * (ICE.curl / (speed + 90)) * curlScale;
    s.vx = ux * next + (-uy) * curlAccel * dt;
    s.vy = uy * next + ux * curlAccel * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin += s.turn * dt * (0.6 + 26 / (speed + 40));
    if (speedOf(s) <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  // Equal-mass collisions, resolved pairwise with a little energy loss.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneR * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + ICE.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > ICE.stopSpeed;
      b.moving = speedOf(b) > ICE.stopSpeed;
      a.touched = true; b.touched = true;
      events.push({ a, b, power: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  for (const s of stones) markOutOfPlay(s);
  return events;
}

// A stone is out when it leaves the sheet, passes the back line, or stops
// short of the hog line without having touched another stone.
export function markOutOfPlay(s) {
  if (s.out) return;
  const r = SHEET.stoneR;
  if (s.y < SHEET.top + r * 0.4 || s.y > SHEET.bottom - r * 0.4) s.out = true;
  if (s.x - r > SHEET.backX) s.out = true;
  if (s.x + r < SHEET.left) s.out = true;
  if (!s.moving && s.x + r < SHEET.hogX && !s.touched && s.x > SHEET.hackX + 30) s.out = true;
  if (s.out) { s.moving = false; s.vx = 0; s.vy = 0; }
}

export function liveStones(stones) {
  return stones.filter((s) => !s.out);
}

// Run a whole delivery on cloned stones; used by the aim preview and the AI.
export function simulateShot(stones, team, angle, speed, turn, sweepPlan) {
  const sim = cloneStones(stones);
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.turn = turn;
  stone.moving = true;
  sim.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  const dt = 1 / 60;
  let collisions = 0;
  for (let t = 0; t < 14; t += dt) {
    const sweep = sweepPlan ? sweepPlan(stone, t) : 0;
    collisions += stepStones(sim, dt, stone.id, sweep).length;
    if ((t * 60) % 4 < 1) path.push({ x: stone.x, y: stone.y });
    if (!anyMoving(sim)) break;
  }
  path.push({ x: stone.x, y: stone.y });
  return { stones: sim, delivered: stone, path, collisions };
}
