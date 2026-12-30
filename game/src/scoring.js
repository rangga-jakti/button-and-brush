// House scoring and the rules that decide an end: only stones touching
// the house can count, only the team with the closest stone scores, one
// point per stone inside the other team's best. Guards are protected by
// the five-rock free guard zone, and the hammer follows the scoring.

import { SHEET } from "./config.js";
import { liveStones } from "./physics.js";

export function distToButton(stone) {
  return Math.hypot(stone.x - SHEET.button.x, stone.y - SHEET.button.y);
}

export function inHouse(stone) {
  return distToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}

export function inGuardZone(stone) {
  return !stone.out && stone.x > SHEET.hogX && stone.x < SHEET.teeX && !inHouse(stone);
}

// Returns { team, points, counting: [stones], shotStone } for the house now.
export function scoreHouse(stones) {
  const inside = liveStones(stones).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inside.length) return { team: -1, points: 0, counting: [], shotStone: null };
  const team = inside[0].team;
  const counting = [];
  for (const s of inside) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting, shotStone: inside[0] };
}

// Who throws first in an end: the team without the hammer.
export function firstThrower(hammerTeam) {
  return 1 - hammerTeam;
}

// Hammer passes to the team that did not score; a blank end keeps it.
export function nextHammer(hammerTeam, scoredTeam) {
  if (scoredTeam < 0) return hammerTeam;
  return 1 - scoredTeam;
}

// Free guard zone: before five stones are thrown, removing an opposing
// guard from the guard zone is a violation and the shot is rolled back.
// guardIdsBefore are the opposing guards standing before the delivery.
export function guardViolation(stonesAfter, guardIdsBefore, thrownThisEnd) {
  if (thrownThisEnd > 5 || !guardIdsBefore.length) return false;
  return guardIdsBefore.some((id) => {
    const s = stonesAfter.find((st) => st.id === id);
    return !s || s.out || !inGuardZone(s);
  });
}

// Where a called shot is trying to finish, for the target marker.
// Freeze aims to stop touching the rival shot stone, on the hack side.
export function callTarget(callId, stones) {
  const score = scoreHouse(stones);
  if (callId === "guard") return { x: SHEET.teeX - 252, y: SHEET.centreY - 6 };
  if (callId === "takeout" && score.shotStone && score.shotStone.team === 1) {
    return { x: score.shotStone.x, y: score.shotStone.y };
  }
  if (callId === "freeze" && score.shotStone && score.shotStone.team === 1) {
    const s = score.shotStone;
    const dx = SHEET.hackX - s.x, dy = SHEET.centreY - s.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: s.x + (dx / d) * SHEET.stoneR * 2, y: s.y + (dy / d) * SHEET.stoneR * 2 };
  }
  return { x: SHEET.button.x, y: SHEET.button.y };
}
