// The rival skip: it plans by simulating candidate deliveries on the same
// physics the player throws with, then picks the line that leaves the
// house best for its team. Difficulty is how wide it searches and how
// much execution noise it adds, never a different rule book.

import { SHEET, WEIGHTS } from "./config.js";
import { simulateShot } from "./physics.js";
import { distToButton, inGuardZone, inHouse, scoreHouse } from "./scoring.js";

// Value of a finished position for `team`: points are king, shot stone and
// guards in front of counting stones are worth fractions, a stone buried
// behind a guard is worth more than one sitting open.
export function evaluatePosition(stones, team) {
  const score = scoreHouse(stones);
  let value = 0;
  if (score.team === team) value += score.points * 10;
  if (score.team === 1 - team) value -= score.points * 10;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    if (inHouse(s)) {
      const closeness = Math.max(0, 1 - d / (SHEET.houseR + SHEET.stoneR));
      value += (s.team === team ? 1 : -1) * closeness * 2.2;
    } else if (inGuardZone(s)) {
      const guarding = Math.abs(s.y - SHEET.centreY) < 70 && s.x > SHEET.teeX - 330;
      value += (s.team === team ? 1 : -1) * (guarding ? 0.9 : 0.25);
    }
  }
  return value;
}

function candidateShots(stones, team, stonesLeft, hammer) {
  const shots = [];
  const score = scoreHouse(stones);
  const targets = [];
  // Draws around the button, split a little so a stone can hide.
  targets.push({ x: SHEET.button.x, y: SHEET.button.y, kind: "Draw to the button" });
  targets.push({ x: SHEET.button.x - 34, y: SHEET.button.y - 44, kind: "Draw, top of the house" });
  targets.push({ x: SHEET.button.x - 30, y: SHEET.button.y + 48, kind: "Draw, bottom of the house" });
  targets.push({ x: SHEET.button.x + 52, y: SHEET.button.y, kind: "Draw behind the button" });
  // Guards in front of the house.
  targets.push({ x: SHEET.teeX - 252, y: SHEET.centreY - 8, kind: "Centre guard" });
  targets.push({ x: SHEET.teeX - 228, y: SHEET.centreY - 86, kind: "Corner guard" });
  targets.push({ x: SHEET.teeX - 228, y: SHEET.centreY + 86, kind: "Corner guard" });
  // Take-outs on the stones that matter.
  const threats = stones.filter((s) => !s.out && s.team !== team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b)).slice(0, 3);
  for (const t of threats) {
    targets.push({ x: t.x, y: t.y, kind: score.team === 1 - team ? "Take out the shot stone" : "Clear the house", hit: true });
  }
  const ownGuards = stones.filter((s) => !s.out && s.team === team && inGuardZone(s));
  if (ownGuards.length && score.team === team) {
    targets.push({ x: SHEET.button.x - 20, y: SHEET.button.y + (ownGuards[0].y < SHEET.centreY ? -30 : 30), kind: "Draw behind the guard" });
  }
  for (const target of targets) {
    const baseAngle = Math.atan2(target.y - SHEET.centreY, target.x - SHEET.hackX);
    const speeds = target.hit
      ? [WEIGHTS[2].speed - 30, WEIGHTS[2].speed + 40, WEIGHTS[3].speed - 40]
      : [WEIGHTS[0].speed, WEIGHTS[1].speed - 16, WEIGHTS[1].speed, WEIGHTS[1].speed + 18];
    for (const speed of speeds) {
      for (const turn of [1, -1]) {
        for (const da of [-0.016, -0.008, 0, 0.008, 0.016]) {
          shots.push({ angle: baseAngle + da, speed, turn, kind: target.kind });
        }
      }
    }
  }
  // With hammer and the last stone, a blank can be worth more than one point.
  if (hammer === team && stonesLeft === 1 && score.team === team && score.points === 1) {
    shots.push({ angle: 0.09, speed: WEIGHTS[3].speed, turn: 1, kind: "Peel for the blank" });
  }
  return shots;
}

// Pick a delivery for `team`. Returns { angle, speed, turn, kind, lines }
// where lines are the best few candidate paths, for the skip's call graphic.
export function planAiShot(stones, team, stonesLeft, hammer, difficulty, rng) {
  const candidates = candidateShots(stones, team, stonesLeft, hammer);
  const step = Math.max(1, Math.floor(candidates.length / difficulty.plan));
  const scored = [];
  for (let i = 0; i < candidates.length; i += step) {
    const c = candidates[i];
    const sim = simulateShot(stones, team, c.angle, c.speed, c.turn, null);
    let value = evaluatePosition(sim.stones, team);
    if (sim.delivered.out) value -= 1.5;
    scored.push({ ...c, value, path: sim.path });
  }
  scored.sort((a, b) => b.value - a.value);
  const best = scored[0];
  const lines = scored.slice(0, 3).map((s) => ({ path: s.path, kind: s.kind }));
  return {
    angle: best.angle + (rng() * 2 - 1) * difficulty.aimNoise,
    speed: best.speed + (rng() * 2 - 1) * difficulty.weightNoise,
    turn: best.turn,
    kind: best.kind,
    lines,
  };
}
