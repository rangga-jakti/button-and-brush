// Sheet geometry, teams and shot weights for BUTTON & BRUSH.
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
  { id: 0, name: "YOU", skip: "Your skip", handle: "#d92b2b", handleDark: "#8f1414", cloth: "#b4232a" },
  { id: 1, name: "RIVAL", skip: "Rival skip", handle: "#f2b705", handleDark: "#a97a00", cloth: "#20365e" },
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

export const DIFFICULTIES = [
  { name: "ROOKIE", aimNoise: 0.010, weightNoise: 26, plan: 90 },
  { name: "CLUB", aimNoise: 0.005, weightNoise: 14, plan: 220 },
  { name: "CHAMPION", aimNoise: 0.0022, weightNoise: 7, plan: 420 },
];

export function weightNameFor(speed) {
  let best = WEIGHTS[0];
  for (const w of WEIGHTS) if (Math.abs(w.speed - speed) < Math.abs(best.speed - speed)) best = w;
  return best.name;
}
