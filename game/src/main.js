// BUTTON & BRUSH: a complete curling match against a planning rival.
// Aim the broom, charge the weight, deliver, then sweep your stone home.
// Eight stones a side, hammer to the team that did not score, guards
// protected in the free guard zone, closest to the button takes the end.

import { CHARGE, DIFFICULTIES, SHEET, TEAMS, WEIGHTS, weightNameFor } from "./config.js";
import { anyMoving, cloneStones, makeStone, simulateShot, speedOf, stepStones } from "./physics.js";
import { firstThrower, inGuardZone, nextHammer, scoreHouse } from "./scoring.js";
import { planAiShot } from "./ai.js";
import * as R from "./render.js";
import * as A from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const state = {
  phase: "menu", // menu | aim | charge | slide | aiThink | endPanel | matchPanel
  practice: false,
  stones: [],
  end: 1,
  endsTotal: 8,
  endScores: [],
  score: [0, 0],
  hammer: 0,
  thrower: 0,
  thrownThisEnd: 0,
  stonesLeft: [8, 8],
  difficulty: 1,
  difficultyName: DIFFICULTIES[1].name,
  subtitle: "Club night at the Button & Brush",
  call: "",
  callSub: "",
  aimAngle: 0,
  aimY: SHEET.centreY,
  turn: 1,
  chargeSpeed: 0,
  charging: false,
  delivered: null,
  sweep: 0,
  trail: [],
  banner: null,
  bannerUntil: 0,
  aiPlan: null,
  aiTimer: 0,
  snapshot: null,
  guardIdsBefore: [],
  panelTitle: "", panelSub: "", panelFoot: "",
  counting: [],
  paused: false,
  time: 0,
  menuButtons: [],
  get fgzActive() { return this.phase !== "menu" && this.thrownThisEnd < 5; },
};

const mouse = { x: 900, y: SHEET.centreY, down: false, moved: 0 };
const keys = new Set();
let lastTime = performance.now();

function rng() { return Math.random(); }

function setCall(main, sub) {
  state.call = main;
  state.callSub = sub || "";
}

function showBanner(title, sub, seconds = 1.6) {
  state.banner = { title, sub };
  state.bannerUntil = state.time + seconds;
}

function menuButtons() {
  const cx = 640;
  state.menuButtons = [
    { label: "PLAY THE MATCH", x: cx - 170, y: 420, w: 340, h: 56, primary: true, action: () => startMatch() },
    { label: `ENDS: ${state.endsTotal}`, x: cx - 330, y: 496, w: 200, h: 48, action: cycleEnds },
    { label: `RIVAL: ${state.difficultyName}`, x: cx - 110, y: 496, w: 220, h: 48, action: cycleDifficulty },
    { label: "SHOT LAB", x: cx + 130, y: 496, w: 200, h: 48, action: startPractice },
  ];
}

function cycleEnds() {
  state.endsTotal = state.endsTotal === 8 ? 4 : state.endsTotal === 4 ? 6 : 8;
  menuButtons();
}

function cycleDifficulty() {
  state.difficulty = (state.difficulty + 1) % DIFFICULTIES.length;
  state.difficultyName = DIFFICULTIES[state.difficulty].name;
  menuButtons();
}

function stageMenuStones() {
  state.stones = [];
  const spots = [
    [0, 1018, 360], [1, 1066, 402], [0, 1046, 388], [1, 982, 330],
    [0, 820, 372], [1, 1098, 352], [0, 1002, 428], [1, 852, 430],
  ];
  for (const [team, x, y] of spots) {
    const s = makeStone(team, x, y);
    s.spin = x * 0.01 + y * 0.013;
    state.stones.push(s);
  }
}

function startMatch() {
  state.practice = false;
  state.end = 1;
  state.endScores = [];
  state.score = [0, 0];
  state.hammer = rng() < 0.5 ? 0 : 1;
  state.subtitle = `Club night - rival plays ${state.difficultyName.toLowerCase()} curling`;
  startEnd();
  showBanner("FIRST END", state.hammer === 0 ? "You hold the hammer. Make it count." : "Rival holds the hammer. Steal if you can.", 2);
}

function startPractice() {
  state.practice = true;
  state.stones = [];
  state.end = 1;
  state.score = [0, 0];
  state.hammer = 0;
  state.thrownThisEnd = 0;
  state.stonesLeft = [8, 8];
  state.subtitle = "Shot lab - throw draws, guards and take-outs";
  beginTurn(0);
  showBanner("SHOT LAB", "C clears the sheet. Esc returns to the menu.", 1.8);
}

function startEnd() {
  state.stones = [];
  state.thrownThisEnd = 0;
  state.stonesLeft = [8, 8];
  state.counting = [];
  state.trail = [];
  beginTurn(firstThrower(state.hammer));
}

function beginTurn(team) {
  state.thrower = team;
  state.delivered = null;
  state.sweep = 0;
  state.trail = [];
  state.chargeSpeed = 0;
  state.charging = false;
  if (team === 0 || state.practice) {
    state.phase = "aim";
    const score = scoreHouse(state.stones);
    if (state.practice) setCall("Shot lab", "Aim, charge, deliver, sweep");
    else if (state.stonesLeft[0] === 1 && state.hammer === 0) setCall("Hammer stone", "Last rock of the end. This is the one.");
    else if (score.team === 1) setCall("Rival counts", "Take it out, or draw around the guard");
    else if (score.team === 0) setCall("You count", "Guard it, or add another");
    else setCall("Open house", "Draw to the button, or set a guard");
  } else {
    state.phase = "aiThink";
    state.aiTimer = 1.15;
    state.aiPlan = planAiShot(state.stones, 1, state.stonesLeft[1], state.hammer, DIFFICULTIES[state.difficulty], rng);
    setCall(`Rival skip: ${state.aiPlan.kind}`, "The broom is down. Watch the line.");
  }
}

function deliver(team, angle, speed, turn) {
  state.snapshot = cloneStones(state.stones);
  state.guardIdsBefore = state.stones
    .filter((s) => s.team !== team && inGuardZone(s)).map((s) => s.id);
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.turn = turn;
  stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.thrownThisEnd += 1;
  if (!state.practice) state.stonesLeft[team] -= 1;
  state.phase = "slide";
  state.chargeSpeed = speed;
  state.trail = [{ x: stone.x, y: stone.y }];
  A.releaseWhoosh();
  const weight = weightNameFor(speed);
  if (team === 0) setCall(`${weight} weight away`, "Hold mouse or S and scrub to sweep");
  else setCall(`Rival throws ${weight.toLowerCase()} weight`, state.aiPlan ? state.aiPlan.kind : "");
}

function finishDelivery() {
  A.quietSlide();
  const delivered = state.delivered;
  // Free guard zone: an early take-out of a guard is rolled back.
  if (!state.practice && state.thrownThisEnd <= 5 && state.guardIdsBefore.length) {
    const removed = state.guardIdsBefore.some((id) => {
      const s = state.stones.find((st) => st.id === id);
      return !s || s.out || !inGuardZone(s);
    });
    if (removed) {
      state.stones = state.snapshot;
      showBanner("FREE GUARD ZONE", "Guard restored, delivered stone removed. Five-rock rule.", 2.2);
      advanceTurn();
      return;
    }
  }
  if (delivered && delivered.out && !delivered.touched) {
    showBanner("HOGGED", "It never crossed the hog line. Stone removed.", 1.4);
  }
  state.stones = state.stones.filter((s) => !s.out);
  advanceTurn();
}

function advanceTurn() {
  if (state.practice) { beginTurn(0); return; }
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) { finishEnd(); return; }
  beginTurn(1 - state.thrower);
}

function finishEnd() {
  const result = scoreHouse(state.stones);
  state.counting = result.counting;
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    state.score[result.team] += result.points;
  }
  state.endScores[state.end - 1] = row;
  const steal = result.team >= 0 && result.team !== state.hammer;
  state.hammer = nextHammer(state.hammer, result.team);
  const lastEnd = state.end >= state.endsTotal;
  const tied = state.score[0] === state.score[1];
  if (result.team < 0) {
    state.panelTitle = `END ${state.end}: BLANK`;
    state.panelSub = "No stone in the house. The hammer stays where it is.";
  } else {
    state.panelTitle = `END ${state.end}: ${TEAMS[result.team].name} +${result.points}`;
    state.panelSub = steal
      ? "A steal, scoring without the hammer. The hammer changes hands."
      : "Scoring costs the hammer. It passes to the other skip.";
  }
  if (lastEnd && tied) {
    state.endsTotal += 1;
    state.panelFoot = "Level match. One extra end, hammer as shown. Click to play it.";
    state.phase = "endPanel";
  } else if (lastEnd) {
    const winner = state.score[0] > state.score[1] ? 0 : 1;
    state.panelTitle = winner === 0 ? "YOU WIN THE MATCH" : "RIVAL TAKES THE MATCH";
    state.panelSub = `Final score ${state.score[0]} to ${state.score[1]} over ${state.endsTotal} ends.`;
    state.panelFoot = "Click for a rematch. Esc for the menu.";
    state.phase = "matchPanel";
  } else {
    state.panelFoot = `Hammer to ${TEAMS[state.hammer].name} in end ${state.end + 1}. Click to continue.`;
    state.phase = "endPanel";
  }
  setCall(state.panelTitle, state.panelSub);
  A.scoreSwell(result.points);
}

function nextEnd() {
  state.end += 1;
  startEnd();
  showBanner(`END ${state.end}`, state.hammer === 0 ? "Your hammer." : "Rival hammer. Steal a point.", 1.5);
}

// --- input ---------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPos(event);
  mouse.moved += Math.hypot(p.x - mouse.x, p.y - mouse.y);
  mouse.x = p.x;
  mouse.y = p.y;
  state.aimY = Math.max(SHEET.top + 30, Math.min(SHEET.bottom - 30, p.y));
  state.aimAngle = Math.max(-0.17, Math.min(0.17,
    Math.atan2(state.aimY - SHEET.centreY, SHEET.teeX - SHEET.hackX)));
});

canvas.addEventListener("mousedown", (event) => {
  A.initAudio();
  const p = canvasPos(event);
  mouse.down = true;
  if (state.phase === "menu") {
    const b = state.menuButtons.find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
    if (b) b.action();
    return;
  }
  if (state.phase === "endPanel") { nextEnd(); return; }
  if (state.phase === "matchPanel") { startMatch(); return; }
  if (state.phase === "aim" && state.thrower === 0) {
    state.phase = "charge";
    state.charging = true;
    state.chargeSpeed = CHARGE.minSpeed;
  }
});

window.addEventListener("mouseup", () => {
  mouse.down = false;
  if (state.phase === "charge" && state.charging) {
    state.charging = false;
    deliver(0, state.aimAngle, state.chargeSpeed, state.turn);
  }
});

window.addEventListener("keydown", (event) => {
  A.initAudio();
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === "q") state.turn = 1;
  if (key === "e") state.turn = -1;
  if (key === "m") showBanner(A.setMuted(!A.isMuted()) ? "SOUND OFF" : "SOUND ON", "", 0.8);
  if (key === "p" && state.phase !== "menu") state.paused = !state.paused;
  if (key === "escape") {
    state.phase = "menu";
    state.practice = false;
    stageMenuStones();
    menuButtons();
    setCall("", "");
  }
  if (key === "c" && state.practice) { state.stones = []; beginTurn(0); }
  if (key === " " && state.phase === "aim" && state.thrower === 0 && !event.repeat) {
    event.preventDefault();
    state.phase = "charge";
    state.charging = true;
    state.chargeSpeed = CHARGE.minSpeed;
  }
  if (key === "enter" && state.phase === "endPanel") nextEnd();
  if (key === "enter" && state.phase === "matchPanel") startMatch();
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === " " && state.phase === "charge" && state.charging) {
    state.charging = false;
    deliver(0, state.aimAngle, state.chargeSpeed, state.turn);
  }
});

// --- update --------------------------------------------------------------

function update(dt) {
  state.time += dt;
  if (state.paused) return;
  if (state.phase === "charge" && state.charging) {
    const rate = (CHARGE.maxSpeed - CHARGE.minSpeed) / CHARGE.seconds;
    state.chargeSpeed = Math.min(CHARGE.maxSpeed, state.chargeSpeed + rate * dt);
  }
  if (state.phase === "aiThink") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      const plan = state.aiPlan;
      deliver(1, plan.angle, plan.speed, plan.turn);
    }
  }
  if (state.phase === "slide" && state.delivered) {
    const stone = state.delivered;
    const speed = speedOf(stone);
    // Sweeping: the player scrubs, the rival sweeps a stone running light.
    let sweep = 0;
    if (stone.team === 0) {
      const scrubbing = (mouse.down && mouse.moved > 2) || keys.has("s");
      sweep = scrubbing ? Math.min(1, 0.45 + mouse.moved / 90) : 0;
    } else if (speed > 0 && speed < 210 && stone.x < SHEET.teeX - 60 && !stone.touched) {
      sweep = 0.8;
    }
    state.sweep += (sweep - state.sweep) * Math.min(1, dt * 10);
    mouse.moved = 0;
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const events = stepStones(state.stones, dt / steps, stone.id, state.sweep);
      for (const ev of events) {
        A.graniteClick(ev.power);
        if (ev.power > 150) showBanner("TAKEOUT!", "Granite on granite. That stone is gone.", 1.1);
      }
    }
    if (state.sweep > 0.08 && speed > 20) {
      state.trail.push({ x: stone.x, y: stone.y });
      if (state.trail.length > 220) state.trail.shift();
    }
    A.slideSound(speed, state.sweep);
    if (!anyMoving(state.stones)) finishDelivery();
  }
}

// --- draw ----------------------------------------------------------------

function aimPreview() {
  const speed = state.phase === "charge" ? state.chargeSpeed : WEIGHTS[1].speed;
  const plain = simulateShot(state.stones, 0, state.aimAngle, speed, state.turn, null);
  const swept = simulateShot(state.stones, 0, state.aimAngle, speed, state.turn, () => 1);
  return { plain: plain.path, swept: swept.path };
}

function draw() {
  R.drawBackdrop(ctx);
  if (state.phase === "menu") { R.drawMenu(ctx, state); return; }
  R.drawSheet(ctx, state);
  R.drawBrushTrail(ctx, state.trail);
  const aiming = (state.phase === "aim" || state.phase === "charge") && state.thrower === 0;
  if (aiming) {
    R.drawWeightBands(ctx, state.aimAngle, state.turn);
    const preview = aimPreview();
    R.drawPath(ctx, preview.plain, "rgba(51,80,110,0.55)", 3, true);
    R.drawPath(ctx, preview.swept, "rgba(180,35,42,0.85)", 3.5, false);
    R.drawSkip(ctx, 0, state.aimY);
    const ready = makeStone(0, SHEET.hackX, SHEET.centreY);
    ready.spin = state.turn > 0 ? 0.5 : -0.5;
    R.drawStone(ctx, ready, true);
    R.drawSweepers(ctx, { ...ready, vx: 60, vy: 0 }, 0, state.time, 0);
  }
  if (state.phase === "aiThink" && state.aiPlan) {
    state.aiPlan.lines.forEach((line, i) => {
      R.drawPath(ctx, line.path, i === 0 ? "rgba(32,54,94,0.8)" : "rgba(32,54,94,0.3)", i === 0 ? 3.5 : 2.5, i !== 0);
    });
    R.drawSkip(ctx, 1, SHEET.centreY + Math.tan(state.aiPlan.angle) * (SHEET.teeX - SHEET.hackX));
  }
  const shot = scoreHouse(state.stones).shotStone;
  for (const s of state.stones) {
    if (!s.out) R.drawStone(ctx, s, shot && s.id === shot.id && state.phase !== "slide");
  }
  if (state.phase === "slide" && state.delivered && !state.delivered.out) {
    R.drawSweepers(ctx, state.delivered, state.sweep, state.time, state.delivered.team);
  }
  if (state.counting.length && (state.phase === "endPanel" || state.phase === "matchPanel")) {
    R.drawCountingRings(ctx, state.counting);
  }
  R.drawScoreboard(ctx, state);
  if (aiming || state.phase === "slide") {
    R.drawWeightMeter(ctx, state.chargeSpeed, state.turn, state.sweep > 0.08);
  }
  if (state.banner && state.time < state.bannerUntil) {
    R.drawBanner(ctx, state.banner.title, state.banner.sub);
  }
  if (state.phase === "endPanel" || state.phase === "matchPanel") R.drawEndPanel(ctx, state);
  if (state.paused) R.drawBanner(ctx, "PAUSED", "P to resume");
}

// --- staged screenshot scenes (real game state, deterministic) -----------

function place(team, x, y, spin) {
  const s = makeStone(team, x, y);
  s.spin = spin ?? (x * 0.011 + y * 0.007);
  state.stones.push(s);
  return s;
}

function stageShot(name) {
  state.practice = false;
  state.end = 4;
  state.endsTotal = 8;
  state.score = [5, 4];
  state.hammer = 0;
  state.subtitle = "Club night - rival plays club curling";
  state.stones = [];
  if (name === "cover") {
    state.thrownThisEnd = 9;
    state.stonesLeft = [3, 4];
    place(1, 1058, 398); place(0, 1032, 372); place(1, 990, 330);
    place(0, 1086, 344); place(1, 1010, 438); place(0, 958, 402);
    place(1, 1120, 420); place(0, 826, 368); place(1, 846, 448);
    const sliding = place(0, 742, 356);
    sliding.vx = 150; sliding.vy = 6; sliding.moving = true; sliding.turn = 1;
    state.delivered = sliding;
    state.thrower = 0;
    state.phase = "slide";
    state.chargeSpeed = WEIGHTS[1].speed;
    state.sweep = 0.9;
    state.trail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.trail.push({ x: 470 + t * 272, y: 330 + Math.sin(t * 2.2) * 10 + t * 26 });
    }
    setCall("Draw weight, curling in", "Sweeping holds the line to the button");
  } else if (name === "aim") {
    state.thrownThisEnd = 3;
    state.stonesLeft = [7, 6];
    place(1, 1044, 390); place(0, 818, 296); place(1, 986, 332); place(0, 1088, 436);
    state.thrower = 0;
    state.phase = "charge";
    state.charging = false;
    state.chargeSpeed = WEIGHTS[1].speed;
    state.turn = 1;
    state.aimY = 352;
    state.aimAngle = Math.atan2(352 - SHEET.centreY, SHEET.teeX - SHEET.hackX);
    setCall("Rival counts one", "Red line swept, dashed line left alone");
  } else if (name === "takeout") {
    state.thrownThisEnd = 11;
    state.stonesLeft = [2, 3];
    place(0, 1036, 380); place(1, 1092, 428); place(0, 982, 322);
    place(1, 1018, 448); place(0, 850, 402);
    const hitter = place(0, 1062, 394);
    hitter.vx = 210; hitter.vy = 34; hitter.moving = true;
    const victim = place(1, 1118, 452);
    victim.vx = 260; victim.vy = 120; victim.moving = true;
    state.delivered = hitter;
    state.thrower = 0;
    state.phase = "slide";
    state.chargeSpeed = WEIGHTS[2].speed;
    state.sweep = 0;
    state.trail = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      state.trail.push({ x: 560 + t * 500, y: 372 + t * 22 });
    }
    setCall("Hit weight, nose on", "The shot stone is leaving the house");
    showBanner("TAKEOUT!", "Granite on granite. That stone is gone.", 99);
  } else if (name === "score") {
    state.thrownThisEnd = 16;
    state.stonesLeft = [0, 0];
    state.endScores = [[2, 0], [0, 1], [3, 0]];
    place(0, 1036, 380); place(0, 1078, 410); place(0, 1002, 352);
    place(1, 1096, 340); place(1, 972, 430); place(0, 836, 374);
    place(1, 1130, 436); place(1, 866, 452);
    const result = scoreHouse(state.stones);
    state.counting = result.counting;
    state.score = [8, 4];
    state.hammer = 1;
    state.phase = "endPanel";
    state.panelTitle = "END 4: YOU +3";
    state.panelSub = "Three counting stones, all inside the rival best.";
    state.panelFoot = "Hammer to RIVAL in end 5. Click to continue.";
    setCall("End 4 scored", "Gold rings are the counting stones");
  }
}

if (shotMode) {
  stageShot(shotMode);
  state.time = 10;
  if (shotMode !== "takeout") state.banner = null;
  draw();
} else {
  stageMenuStones();
  menuButtons();
  setCall("", "");
  const frame = (now) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
