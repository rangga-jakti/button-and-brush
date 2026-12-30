// Sheet geometry, teams, rival skips, match lengths and shot weights.
// The sheet runs left to right: hack, hog line, guard zone, house, back line.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36, right: 1244, top: 118, bottom: 652,
  centreY: 385,
  hackX: 118,
  hogX: 312,
  teeX: 1042,
  backX: 1196,
  button: { x: 1042, y: 385 },
  houseR: 152,
  stoneR: 16,
};

export const TEAMS = [
  { id: 0, name: "YOU", skip: "Your skip", handle: "#d92b2b", handleDark: "#8f1414", cloth: "#b4232a", clothDark: "#7c161c" },
  { id: 1, name: "RIVAL", skip: "Rival skip", handle: "#f2b705", handleDark: "#a97a00", cloth: "#20365e", clothDark: "#14263f" },
];

// Delivery speeds in px/s. Draw weight stops near the button from the hack;
// guard weight stops in front of the house; hit and peel weights remove stones.
export const WEIGHTS = [
  { name: "GUARD", speed: 272, colour: "#7fd4c1" },
  { name: "DRAW", speed: 322, colour: "#57b7e8" },
  { name: "HIT", speed: 452, colour: "#f2b705" },
  { name: "PEEL", speed: 588, colour: "#e4572e" },
];

export const CHARGE = { minSpeed: 196, maxSpeed: 648, seconds: 1.7 };

export const ICE = {
  friction: 56,          // px/s^2 on a quiet stone
  sweptFriction: 51,     // sweeping warms the pebble and the stone runs farther
  curl: 1100,            // lateral pull, stronger as the stone slows
  sweptCurl: 0.45,       // sweeping also holds the line straighter
  restitution: 0.93,     // granite on granite
  stopSpeed: 4,
};

// Three rival skips, not one slider. Each plans on the same physics, but
// values the house differently: Mabel buries stones behind guards, Rook
// clears anything that counts, Vera plays the percentages with tiny noise.
export const SKIPS = [
  {
    name: "MABEL", title: "The Gardener", level: "ROOKIE",
    blurb: "Plants guards, draws behind them, hates a messy house.",
    aimNoise: 0.010, weightNoise: 26, plan: 110,
    guardBias: 1.5, hitBias: -0.7, drawBias: 0.7, blankBias: 0,
  },
  {
    name: "ROOK", title: "The Hammer", level: "CLUB",
    blurb: "Hits first and asks later. Open house, loud granite.",
    aimNoise: 0.005, weightNoise: 14, plan: 240,
    guardBias: -0.4, hitBias: 1.3, drawBias: 0, blankBias: 0.2,
  },
  {
    name: "VERA", title: "The Surgeon", level: "CHAMPION",
    blurb: "Freezes to your shot stone and blanks ends on purpose.",
    aimNoise: 0.0022, weightNoise: 7, plan: 460,
    guardBias: 0.5, hitBias: 0.4, drawBias: 0.5, blankBias: 1.2,
  },
];

// Backwards compatible name for the three levels of rival.
export const DIFFICULTIES = SKIPS;

// Match lengths: a two-end sprint, a club game, or the full championship.
export const MATCH_LENGTHS = [
  { ends: 2, name: "QUICK 2", blurb: "Two ends, hammer decides it" },
  { ends: 4, name: "CLUB 4", blurb: "Four ends, a proper club night" },
  { ends: 8, name: "FULL 8", blurb: "Eight ends, championship length" },
];

// The four calls a skip can make. Picking one puts a target marker on the
// sheet and lights the weight band that gets a stone there.
export const CALLS = [
  { id: "draw", name: "DRAW", key: "1", weight: "DRAW", hint: "Slide it onto the button" },
  { id: "guard", name: "GUARD", key: "2", weight: "GUARD", hint: "Park it in front of the house" },
  { id: "takeout", name: "TAKEOUT", key: "3", weight: "HIT", hint: "Remove their shot stone" },
  { id: "freeze", name: "FREEZE", key: "4", weight: "DRAW", hint: "Stop touching their best stone" },
];

export function weightNameFor(speed) {
  let best = WEIGHTS[0];
  for (const w of WEIGHTS) if (Math.abs(w.speed - speed) < Math.abs(best.speed - speed)) best = w;
  return best.name;
}
