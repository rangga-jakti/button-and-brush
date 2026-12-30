// Repeatable local bench and playtest for BUTTON & BRUSH.
// Run: node tools/bench.mjs
// Plays whole ends with the three rival skips throwing against each other
// on the real physics, checks the rules that decide an end, and prints
// numbers a later run can be compared against. No randomness is seeded
// away: the rng below is fixed, so two runs print the same table.

import { MATCH_LENGTHS, SHEET, SKIPS, WEIGHTS } from "../game/src/config.js";
import { anyMoving, makeStone, simulateShot, stepStones } from "../game/src/physics.js";
import { callTarget, firstThrower, guardViolation, inGuardZone, inHouse, nextHammer, scoreHouse } from "../game/src/scoring.js";
import { planAiShot } from "../game/src/ai.js";

let seed = 20261231;
const rng = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

let failures = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " - " + detail : ""}`);
  if (!ok) failures += 1;
}

// --- rules ---------------------------------------------------------------
{
  const stones = [];
  const a = makeStone(0, SHEET.button.x + 10, SHEET.button.y);
  const b = makeStone(0, SHEET.button.x + 40, SHEET.button.y);
  const c = makeStone(1, SHEET.button.x + 70, SHEET.button.y);
  stones.push(a, b, c);
  const s = scoreHouse(stones);
  check("scoring counts only inside rival best", s.team === 0 && s.points === 2, `team ${s.team} points ${s.points}`);
  check("hammer passes to non-scorer", nextHammer(0, 0) === 1 && nextHammer(0, 1) === 0);
  check("blank end keeps hammer", nextHammer(1, -1) === 1);
  check("first thrower is non-hammer", firstThrower(0) === 1 && firstThrower(1) === 0);
}
{
  const guard = makeStone(1, SHEET.teeX - 252, SHEET.centreY);
  check("guard sits in guard zone", inGuardZone(guard) && !inHouse(guard));
  const removed = { ...guard, out: true };
  check("FGZ violation before five stones", guardViolation([removed], [guard.id], 3) === true);
  check("no FGZ violation after five stones", guardViolation([removed], [guard.id], 6) === false);
  check("freeze target touches shot stone", (() => {
    const shot = makeStone(1, SHEET.button.x, SHEET.button.y);
    const t = callTarget("freeze", [shot]);
    return Math.abs(Math.hypot(t.x - shot.x, t.y - shot.y) - SHEET.stoneR * 2) < 0.01;
  })());
}
{
  // Sweeping must carry a draw farther and straighter than leaving it.
  const plain = simulateShot([], 0, 0, WEIGHTS[1].speed, 1, null);
  const swept = simulateShot([], 0, 0, WEIGHTS[1].speed, 1, () => 1);
  check("sweeping runs farther", swept.delivered.x > plain.delivered.x + 20,
    `plain x ${plain.delivered.x.toFixed(0)}, swept x ${swept.delivered.x.toFixed(0)}`);
  check("sweeping holds straighter", Math.abs(swept.delivered.y - SHEET.centreY) < Math.abs(plain.delivered.y - SHEET.centreY),
    `plain dy ${(plain.delivered.y - SHEET.centreY).toFixed(0)}, swept dy ${(swept.delivered.y - SHEET.centreY).toFixed(0)}`);
  const draw = simulateShot([], 0, -0.045, WEIGHTS[1].speed, 1, null);
  check("draw weight reaches the house", inHouse(draw.delivered),
    `stopped at ${draw.delivered.x.toFixed(0)},${draw.delivered.y.toFixed(0)}`);
}
check("match lengths are 2, 4, 8 ends",
  MATCH_LENGTHS.map((m) => m.ends).join(",") === "2,4,8");
check("three named skips", SKIPS.length === 3 && SKIPS.every((s) => s.name && s.title));

// --- whole ends, skip against skip ---------------------------------------
function playEnd(skipA, skipB, hammer) {
  let stones = [];
  let thrown = 0;
  const left = [8, 8];
  const families = { guard: 0, draw: 0, hit: 0 };
  let guardRollbacks = 0;
  let thrower = firstThrower(hammer);
  while (left[0] > 0 || left[1] > 0) {
    const skip = thrower === 0 ? skipA : skipB;
    const plan = planAiShot(stones, thrower, left[thrower], hammer, skip, rng);
    families[plan.family] = (families[plan.family] || 0) + 1;
    const before = stones.map((s) => ({ ...s }));
    const guardIds = stones.filter((s) => s.team !== thrower && inGuardZone(s)).map((s) => s.id);
    const stone = makeStone(thrower, SHEET.hackX, SHEET.centreY);
    stone.vx = Math.cos(plan.angle) * plan.speed;
    stone.vy = Math.sin(plan.angle) * plan.speed;
    stone.turn = plan.turn;
    stone.moving = true;
    stones.push(stone);
    thrown += 1;
    left[thrower] -= 1;
    let guard = 0;
    while (anyMoving(stones) && guard < 60 * 20) {
      stepStones(stones, 1 / 60, stone.id, 0);
      guard += 1;
    }
    if (guardViolation(stones, guardIds, thrown)) {
      stones = before;
      guardRollbacks += 1;
    } else {
      stones = stones.filter((s) => !s.out);
    }
    thrower = 1 - thrower;
  }
  const result = scoreHouse(stones);
  return { result, families, guardRollbacks, stonesLeft: stones.length };
}

console.log("\nSkip against skip, 12 ends each pairing, hammer alternating:");
for (const [i, j] of [[0, 1], [1, 2], [0, 2], [2, 2]]) {
  const a = SKIPS[i], b = SKIPS[j];
  let points = [0, 0], blanks = 0, steals = 0, rollbacks = 0;
  const families = { guard: 0, draw: 0, hit: 0 };
  const started = Date.now();
  for (let end = 0; end < 12; end++) {
    const hammer = end % 2;
    const played = playEnd(a, b, hammer);
    if (played.result.team < 0) blanks += 1;
    else {
      points[played.result.team] += played.result.points;
      if (played.result.team !== hammer) steals += 1;
    }
    rollbacks += played.guardRollbacks;
    for (const k of Object.keys(families)) families[k] += played.families[k] || 0;
  }
  console.log(
    `${a.name} vs ${b.name}: points ${points[0]}-${points[1]}, blanks ${blanks}, steals ${steals}, ` +
    `FGZ rollbacks ${rollbacks}, calls guard ${families.guard} draw ${families.draw} hit ${families.hit}, ` +
    `${Date.now() - started} ms`);
}

// AI planning cost, the number that decides whether a turn feels snappy.
{
  const stones = [];
  for (let i = 0; i < 10; i++) {
    const s = makeStone(i % 2, 900 + (i * 37) % 260, 300 + (i * 53) % 180);
    stones.push(s);
  }
  for (const skip of SKIPS) {
    const started = Date.now();
    for (let n = 0; n < 10; n++) planAiShot(stones, 1, 4, 1, skip, rng);
    console.log(`plan ${skip.name}: ${((Date.now() - started) / 10).toFixed(1)} ms per shot`);
  }
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
