// House scoring: only stones touching the house can count, and only the
// team with the closest stone scores, one point per stone inside the
// other team's best.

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
