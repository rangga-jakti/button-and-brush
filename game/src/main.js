// BUTTON & BRUSH: a complete curling match against a planning rival skip.
// Call the shot, aim the broom, charge the weight, deliver, then sweep
// your stone home. Eight stones a side, hammer to the team that did not
// score, guards protected in the free guard zone, closest to the button
// takes the end. A house cam zooms the rings, R replays the last stone,
// and three named skips each plan the end their own way.

import { CALLS, CHARGE, MATCH_LENGTHS, SHEET, SKIPS, TEAMS, WEIGHTS, weightNameFor } from "./config.js";
import { anyMoving, cloneStones, makeStone, simulateShot, speedOf, stepStones } from "./physics.js";
import { callTarget, distToButton, firstThrower, guardViolation, inGuardZone, inHouse, nextHammer, scoreHouse } from "./scoring.js";
import { planAiShot } from "./ai.js";
import * as R from "./render.js";
import * as A from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const freshStats = () => ({
  drawsIn: 0, takeouts: 0, guards: 0, bestDist: null,
  rivalDrawsIn: 0, rivalTakeouts: 0, stonesThrown: 0,
});

const state = {
  phase: "menu", // menu | aim | charge | slide | aiThink | replay | endPanel | matchPanel
  practice: false,
  stones: [],
  end: 1,
  endsTotal: 4,
  matchLength: MATCH_LENGTHS[1],
  endScores: [],
  score: [0, 0],
  hammer: 0,
  thrower: 0,
  thrownThisEnd: 0,
  stonesLeft: [8, 8],
  skipIndex: 1,
  subtitle: "Club night at the Button & Brush",
  call: "",
  callSub: "",
  callId: "draw",
  aimAngle: 0,
  aimY: SHEET.centreY,
  turn: 1,
  chargeSpeed: 0,
  charging: false,
  delivered: null,
  sweep: 0,
  trail: [],
  particles: [],
  banner: null,
  bannerUntil: 0,
  aiPlan: null,
  aiTimer: 0,
  snapshot: null,
  guardIdsBefore: [],
  rivalInHouseBefore: 0,
  collisionsThisShot: 0,
  panelTitle: "", panelSub: "", panelFoot: "",
  counting: [],
  paused: false,
  time: 0,
  shake: 0,
  coach: false,
  coachStep: 0,
  stats: freshStats(),
  lastShot: "",
  replayFrames: [],
  replayIndex: 0,
  replayLabel: "",
  replayReturn: "aim",
  recording: null,
  lastReplay: null,
  menuButtons: [],
  get fgzActive() { return this.phase !== "menu" && this.thrownThisEnd < 5; },
  get skip() { return SKIPS[this.skipIndex]; },
  get callDef() { return CALLS.find((c) => c.id === this.callId) || CALLS[0]; },
};

const mouse = { x: 900, y: SHEET.centreY, down: false, moved: 0 };
const keys = new Set();
let lastTime = performance.now();
let lastWeightBand = "";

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
    { label: "PLAY THE MATCH", x: cx - 190, y: 420, w: 380, h: 58, primary: true, action: () => startMatch() },
    { label: `LENGTH: ${state.matchLength.name}`, x: cx - 330, y: 498, w: 310, h: 50, action: cycleLength },
    { label: "SHOT LAB", x: cx + 20, y: 498, w: 310, h: 50, action: startPractice },
  ];
}

function cycleLength() {
  const i = MATCH_LENGTHS.indexOf(state.matchLength);
  state.matchLength = MATCH_LENGTHS[(i + 1) % MATCH_LENGTHS.length];
  state.endsTotal = state.matchLength.ends;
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
  state.endsTotal = state.matchLength.ends;
  state.endScores = [];
  state.score = [0, 0];
  state.stats = freshStats();
  state.lastReplay = null;
  state.coach = true;
  state.coachStep = 0;
  state.hammer = rng() < 0.5 ? 0 : 1;
  state.subtitle = `${state.matchLength.name} vs ${state.skip.name}, ${state.skip.title.toLowerCase()}`;
  startEnd();
  showBanner("FIRST END", state.hammer === 0 ? "You hold the hammer. Make it count." : `${state.skip.name} holds the hammer. Steal if you can.`, 2);
}

function startPractice() {
  state.practice = true;
  state.stones = [];
  state.end = 1;
  state.endsTotal = state.matchLength.ends;
  state.score = [0, 0];
  state.hammer = 0;
  state.thrownThisEnd = 0;
  state.stonesLeft = [8, 8];
  state.coach = true;
  state.coachStep = 0;
  state.subtitle = "Shot lab - throw draws, guards, freezes and take-outs";
  beginTurn(0);
  showBanner("SHOT LAB", "C clears the sheet. R replays. Esc returns to the menu.", 1.8);
}

function startEnd() {
  state.stones = [];
  state.thrownThisEnd = 0;
  state.stonesLeft = [8, 8];
  state.counting = [];
  state.trail = [];
  state.particles = [];
  beginTurn(firstThrower(state.hammer));
}

// Suggest the call a skip would make from this position, so the chips
// teach tactics instead of sitting there as decoration.
function suggestCall() {
  const score = scoreHouse(state.stones);
  if (score.team === 1 && score.points >= 2) return "takeout";
  if (score.team === 1 && state.thrownThisEnd >= 5) return "freeze";
  if (score.team === 0 && state.thrownThisEnd < 10) return "guard";
  if (score.team === 1) return "takeout";
  return "draw";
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
    state.callId = suggestCall();
    const score = scoreHouse(state.stones);
    if (state.practice) setCall("Shot lab", state.callDef.hint);
    else if (state.stonesLeft[0] === 1 && state.hammer === 0) setCall("Hammer stone", "Last rock of the end. This is the one.");
    else if (score.team === 1) setCall(`${state.skip.name} counts ${score.points}`, state.callDef.hint);
    else if (score.team === 0) setCall(`You count ${score.points}`, state.callDef.hint);
    else setCall("Open house", state.callDef.hint);
  } else {
    state.phase = "aiThink";
    state.aiTimer = 1.15;
    state.aiPlan = planAiShot(state.stones, 1, state.stonesLeft[1], state.hammer, state.skip, rng);
    setCall(`${state.skip.name}: ${state.aiPlan.kind}`, "The broom is down. Watch the line.");
  }
}

function deliver(team, angle, speed, turn) {
  state.snapshot = cloneStones(state.stones);
  state.guardIdsBefore = state.stones
    .filter((s) => s.team !== team && inGuardZone(s)).map((s) => s.id);
  state.rivalInHouseBefore = state.stones
    .filter((s) => s.team !== team && !s.out && inHouse(s)).length;
  state.collisionsThisShot = 0;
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
  state.recording = { frames: [], label: "" };
  const weight = weightNameFor(speed);
  state.recording.label = team === 0
    ? `your ${state.callDef.name.toLowerCase()}, ${weight.toLowerCase()} weight`
    : `${state.skip.name.toLowerCase()}: ${state.aiPlan ? state.aiPlan.kind.toLowerCase() : weight.toLowerCase() + " weight"}`;
  if (team === 0 && state.coach && state.coachStep < 2) state.coachStep = 2;
  A.releaseWhoosh();
  if (team === 0) setCall(`${weight} weight away`, "Hold mouse or S and scrub to sweep");
  else setCall(`${state.skip.name} throws ${weight.toLowerCase()} weight`, state.aiPlan ? state.aiPlan.kind : "");
}

function recordFrame() {
  if (!state.recording) return;
  state.recording.frames.push({
    stones: state.stones.map((s) => ({ team: s.team, x: s.x, y: s.y, spin: s.spin, out: s.out, vx: s.vx, vy: s.vy })),
    deliveredIndex: state.stones.indexOf(state.delivered),
    sweep: state.sweep,
    trail: state.trail.map((p) => ({ ...p })),
  });
  if (state.recording.frames.length > 900) state.recording.frames.shift();
}

function finishDelivery() {
  A.quietSlide();
  const delivered = state.delivered;
  if (state.recording && state.recording.frames.length > 8) {
    state.lastReplay = state.recording;
  }
  state.recording = null;
  // Free guard zone: an early take-out of a guard is rolled back.
  if (!state.practice && guardViolation(state.stones, state.guardIdsBefore, state.thrownThisEnd)) {
    state.stones = state.snapshot;
    showBanner("FREE GUARD ZONE", "Guard restored, delivered stone removed. Five-rock rule.", 2.2);
    state.lastShot = "Free guard zone violation, shot rolled back";
    advanceTurn();
    return;
  }
  if (delivered && delivered.out && !delivered.touched) {
    showBanner("HOGGED", "It never crossed the hog line. Stone removed.", 1.4);
  }
  // Match stats from what the stone actually did.
  if (delivered && !state.practice) {
    const rivalInHouseAfter = state.stones
      .filter((s) => s.team !== delivered.team && !s.out && inHouse(s)).length;
    const removed = Math.max(0, state.rivalInHouseBefore - rivalInHouseAfter);
    state.stats.stonesThrown += 1;
    if (delivered.team === 0) {
      if (!delivered.out && inHouse(delivered)) state.stats.drawsIn += 1;
      if (!delivered.out && inGuardZone(delivered)) state.stats.guards += 1;
      state.stats.takeouts += removed;
      if (!delivered.out) {
        const d = distToButton(delivered);
        if (state.stats.bestDist === null || d < state.stats.bestDist) state.stats.bestDist = d;
      }
    } else {
      if (!delivered.out && inHouse(delivered)) state.stats.rivalDrawsIn += 1;
      state.stats.rivalTakeouts += removed;
    }
    const score = scoreHouse(state.stones);
    state.lastShot = score.team < 0 ? "House empty after that stone"
      : `${score.team === 0 ? "You count" : state.skip.name + " counts"} ${score.points}`;
  }
  if (state.coach && delivered && delivered.team === 0) state.coach = false;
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
    state.panelTitle = `END ${state.end}: ${result.team === 0 ? "YOU" : state.skip.name} +${result.points}`;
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
    state.panelTitle = winner === 0 ? "YOU WIN THE MATCH" : `${state.skip.name} TAKES THE MATCH`;
    state.panelSub = `Final score ${state.score[0]} to ${state.score[1]} over ${state.endsTotal} ends.`;
    state.panelFoot = "Click for a rematch. Esc for the menu.";
    state.phase = "matchPanel";
  } else {
    state.panelFoot = `Hammer to ${state.hammer === 0 ? "YOU" : state.skip.name} in end ${state.end + 1}. Click to continue.`;
    state.phase = "endPanel";
  }
  setCall(state.panelTitle, state.panelSub);
  A.scoreSwell(result.points);
}

function nextEnd() {
  state.end += 1;
  startEnd();
  showBanner(`END ${state.end}`, state.hammer === 0 ? "Your hammer." : `${state.skip.name} has the hammer. Steal a point.`, 1.5);
}

function startReplay() {
  if (!state.lastReplay || state.phase === "slide" || state.phase === "charge") return;
  state.replayReturn = state.phase;
  state.replayFrames = state.lastReplay.frames;
  state.replayLabel = state.lastReplay.label;
  state.replayIndex = 0;
  state.phase = "replay";
}

function spawnParticles(x, y, n, colour, spread, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * spread;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
      life: life * (0.5 + Math.random() * 0.5), max: life,
      colour, r: 1.4 + Math.random() * 2.2,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

// --- input ---------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

function setAimY(y) {
  state.aimY = Math.max(SHEET.top + 30, Math.min(SHEET.bottom - 30, y));
  state.aimAngle = Math.max(-0.17, Math.min(0.17,
    Math.atan2(state.aimY - SHEET.centreY, SHEET.teeX - SHEET.hackX)));
}

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPos(event);
  mouse.moved += Math.hypot(p.x - mouse.x, p.y - mouse.y);
  mouse.x = p.x;
  mouse.y = p.y;
  setAimY(p.y);
  if (state.coach && state.phase === "aim" && state.coachStep === 0) state.coachStep = 1;
});

canvas.addEventListener("mousedown", (event) => {
  A.initAudio();
  const p = canvasPos(event);
  mouse.down = true;
  if (state.phase === "menu") {
    // Rival skip cards first, then the buttons under them.
    for (let i = 0; i < SKIPS.length; i++) {
      const x = 190 + i * 310;
      if (p.x >= x && p.x <= x + 280 && p.y >= 262 && p.y <= 380) {
        state.skipIndex = i;
        return;
      }
    }
    const b = state.menuButtons.find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
    if (b) b.action();
    return;
  }
  if (state.phase === "replay") { state.phase = state.replayReturn; return; }
  if (state.phase === "endPanel") { nextEnd(); return; }
  if (state.phase === "matchPanel") { startMatch(); return; }
  if (state.phase === "aim" && state.thrower === 0) {
    const chip = R.callChipRects().find((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    if (chip) {
      state.callId = chip.call.id;
      setCall(`Call: ${chip.call.name}`, chip.call.hint);
      return;
    }
    state.phase = "charge";
    state.charging = true;
    state.chargeSpeed = CHARGE.minSpeed;
    lastWeightBand = weightNameFor(state.chargeSpeed);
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
  if (key === "arrowup") { setAimY(state.aimY - 7); event.preventDefault(); }
  if (key === "arrowdown") { setAimY(state.aimY + 7); event.preventDefault(); }
  const call = CALLS.find((c) => c.key === key);
  if (call && state.phase === "aim") {
    state.callId = call.id;
    setCall(`Call: ${call.name}`, call.hint);
  }
  if (key === "r") startReplay();
  if (key === "m") showBanner(A.setMuted(!A.isMuted()) ? "SOUND OFF" : "SOUND ON", "", 0.8);
  if (key === "p" && state.phase !== "menu") state.paused = !state.paused;
  if (key === "escape") {
    if (state.phase === "replay") { state.phase = state.replayReturn; return; }
    state.phase = "menu";
    state.practice = false;
    state.coach = false;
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
    lastWeightBand = weightNameFor(state.chargeSpeed);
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
  state.shake = Math.max(0, state.shake - dt * 14);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.phase === "charge" && state.charging) {
    const rate = (CHARGE.maxSpeed - CHARGE.minSpeed) / CHARGE.seconds;
    state.chargeSpeed = Math.min(CHARGE.maxSpeed, state.chargeSpeed + rate * dt);
    const band = weightNameFor(state.chargeSpeed);
    if (band !== lastWeightBand) { lastWeightBand = band; A.weightTick(); }
  }
  if (state.phase === "aiThink") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      const plan = state.aiPlan;
      deliver(1, plan.angle, plan.speed, plan.turn);
    }
  }
  if (state.phase === "replay") {
    state.replayIndex += dt * 34;
    if (state.replayIndex >= state.replayFrames.length - 1) {
      state.phase = state.replayReturn;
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
        state.collisionsThisShot += 1;
        A.graniteClick(ev.power);
        spawnParticles(ev.x, ev.y, Math.min(26, 6 + ev.power / 12), "rgba(247,201,72,A)", 130, 0.55);
        if (ev.power > 150) {
          state.shake = Math.min(5, ev.power / 70);
          showBanner("TAKEOUT!", "Granite on granite. That stone is gone.", 1.1);
        }
      }
    }
    if (state.sweep > 0.08 && speed > 20) {
      state.trail.push({ x: stone.x, y: stone.y });
      if (state.trail.length > 220) state.trail.shift();
      spawnParticles(stone.x + 26, stone.y, 2, "rgba(220,245,255,A)", 55, 0.4);
    }
    A.slideSound(speed, state.sweep);
    recordFrame();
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
  ctx.save();
  if (state.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  R.drawBackdrop(ctx);
  if (state.phase === "menu") { R.drawMenu(ctx, state); ctx.restore(); return; }
  R.drawSheet(ctx, state);

  if (state.phase === "replay" && state.replayFrames.length) {
    const frame = state.replayFrames[Math.min(state.replayFrames.length - 1, Math.floor(state.replayIndex))];
    R.drawBrushTrail(ctx, frame.trail);
    frame.stones.forEach((s, i) => {
      if (!s.out) R.drawStone(ctx, s, i === frame.deliveredIndex);
    });
    const ghost = frame.stones[frame.deliveredIndex];
    if (ghost && !ghost.out) R.drawSweepers(ctx, ghost, frame.sweep, state.time, ghost.team);
    R.drawParticles(ctx, state.particles);
    R.drawHouseCam(ctx, state);
    R.drawScoreboard(ctx, state);
    R.drawReplayBar(ctx, state);
    ctx.restore();
    return;
  }

  R.drawBrushTrail(ctx, state.trail);
  const aiming = (state.phase === "aim" || state.phase === "charge") && state.thrower === 0;
  if (aiming) {
    R.drawWeightBands(ctx, state.aimAngle, state.turn, state.callDef.weight);
    const preview = aimPreview();
    R.drawPath(ctx, preview.plain, "rgba(51,80,110,0.55)", 3, true);
    R.drawPath(ctx, preview.swept, "rgba(180,35,42,0.85)", 3.5, false);
    R.drawTargetMarker(ctx, callTarget(state.callId, state.stones), state.callDef.name, state.time);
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
    R.drawTargetMarker(ctx, callTarget(state.callId, state.stones), state.callDef.name, state.time);
  }
  R.drawParticles(ctx, state.particles);
  if (state.counting.length && (state.phase === "endPanel" || state.phase === "matchPanel")) {
    R.drawCountingRings(ctx, state.counting);
  }
  R.drawHouseCam(ctx, state);
  R.drawScoreboard(ctx, state);
  if (aiming || state.phase === "slide") R.drawCallChips(ctx, state);
  if (aiming || state.phase === "slide") {
    R.drawWeightMeter(ctx, state.chargeSpeed, state.turn, state.sweep > 0.08, state.callDef.weight);
  }
  if (state.coach && (aiming || (state.phase === "slide" && state.delivered && state.delivered.team === 0))) R.drawCoach(ctx, state);
  if (state.banner && state.time < state.bannerUntil) {
    R.drawBanner(ctx, state.banner.title, state.banner.sub);
  }
  if (state.phase === "endPanel" || state.phase === "matchPanel") R.drawEndPanel(ctx, state);
  if (state.paused) R.drawBanner(ctx, "PAUSED", "P to resume");
  ctx.restore();
}

// --- staged screenshot scenes (real game state, deterministic) -----------

function place(team, x, y, spin) {
  const s = makeStone(team, x, y);
  s.spin = spin ?? (x * 0.011 + y * 0.007);
  state.stones.push(s);
  return s;
}

function stageParticles(cx, cy) {
  state.particles = [];
  let seed = 987654;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 42; i++) {
    state.particles.push({
      x: cx + (rand() - 0.5) * 120, y: cy + (rand() - 0.5) * 90,
      vx: 0, vy: 0, life: 0.3 + rand() * 0.5, max: 0.8,
      colour: i % 3 ? "rgba(220,245,255,A)" : "rgba(247,201,72,A)",
      r: 1.4 + rand() * 2.4,
    });
  }
}

function stageShot(name) {
  state.practice = false;
  state.end = 7;
  state.endsTotal = 8;
  state.matchLength = MATCH_LENGTHS[2];
  state.score = [6, 6];
  state.hammer = 0;
  state.skipIndex = 2;
  state.subtitle = "FULL 8 vs VERA, the surgeon";
  state.stones = [];
  state.stats = { drawsIn: 9, takeouts: 4, guards: 5, bestDist: 14, rivalDrawsIn: 8, rivalTakeouts: 3, stonesThrown: 30 };
  if (name === "cover") {
    // The densest moment: hammer stone curling into a crowded house,
    // sweepers at full scrub, house cam counting, call marker on the button.
    state.thrownThisEnd = 15;
    state.stonesLeft = [1, 0];
    place(1, 1058, 398); place(0, 1032, 372); place(1, 990, 330);
    place(0, 1086, 344); place(1, 1010, 438); place(0, 958, 402);
    place(1, 1120, 420); place(0, 826, 368); place(1, 846, 448);
    place(0, 1096, 452); place(1, 948, 318);
    const sliding = place(0, 786, 352);
    sliding.vx = 150; sliding.vy = 6; sliding.moving = true; sliding.turn = 1;
    state.delivered = sliding;
    state.thrower = 0;
    state.phase = "slide";
    state.callId = "draw";
    state.chargeSpeed = WEIGHTS[1].speed;
    state.sweep = 0.95;
    state.trail = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.trail.push({ x: 430 + t * 356, y: 322 + Math.sin(t * 2.4) * 12 + t * 30 });
    }
    stageParticles(820, 352);
    setCall("HAMMER: draw for two", "Sweeping holds the line to the button");
  } else if (name === "aim") {
    state.end = 3;
    state.score = [3, 2];
    state.thrownThisEnd = 3;
    state.stonesLeft = [7, 6];
    place(1, 1044, 390); place(0, 818, 296); place(1, 986, 332); place(0, 1088, 436);
    place(0, 1006, 428); place(1, 852, 452);
    state.thrower = 0;
    state.phase = "charge";
    state.charging = false;
    state.callId = "freeze";
    state.chargeSpeed = WEIGHTS[1].speed;
    state.turn = 1;
    setAimY(352);
    state.coach = true;
    state.coachStep = 1;
    setCall("Call: FREEZE", "Stop touching their best stone");
  } else if (name === "replay") {
    state.thrownThisEnd = 12;
    state.stonesLeft = [2, 2];
    place(1, 1062, 404); place(0, 1036, 378); place(1, 996, 336);
    place(0, 1090, 348); place(1, 1014, 442); place(0, 838, 372);
    const hitter = place(0, 1078, 412);
    hitter.vx = 190; hitter.vy = 40; hitter.moving = true;
    const victim = place(1, 1132, 462);
    victim.vx = 240; victim.vy = 110; victim.moving = true;
    state.delivered = hitter;
    state.thrower = 0;
    state.phase = "replay";
    state.replayLabel = "your takeout, hit weight";
    state.trail = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      state.trail.push({ x: 500 + t * 578, y: 368 + t * 44 });
    }
    const frameStones = state.stones.map((s) => ({ team: s.team, x: s.x, y: s.y, spin: s.spin, out: s.out, vx: s.vx, vy: s.vy }));
    state.replayFrames = Array.from({ length: 40 }, () => ({
      stones: frameStones, deliveredIndex: 6, sweep: 0, trail: state.trail,
    }));
    state.replayIndex = 27;
    stageParticles(1106, 438);
    setCall("TAKEOUT!", "Granite on granite. That stone is gone.");
    showBanner("TAKEOUT!", "Press R after any stone to watch it back.", 99);
  } else if (name === "score") {
    state.end = 4;
    state.endsTotal = 8;
    state.thrownThisEnd = 16;
    state.stonesLeft = [0, 0];
    state.endScores = [[2, 0], [0, 1], [3, 0], [3, 0]];
    place(0, 1036, 380); place(0, 1078, 410); place(0, 1002, 352);
    place(1, 1096, 340); place(1, 972, 430); place(0, 836, 374);
    place(1, 1130, 436); place(1, 866, 452);
    const result = scoreHouse(state.stones);
    state.counting = result.counting;
    state.score = [8, 1];
    state.hammer = 1;
    state.phase = "endPanel";
    state.panelTitle = "END 4: YOU +3";
    state.panelSub = "Three counting stones, all inside the rival best.";
    state.panelFoot = "Hammer to VERA in end 5. Click to continue.";
    setCall("End 4 scored", "Gold rings are the counting stones");
  }
}

// A small handle for local playtests: the same state the player sees.
window.BUTTON_BRUSH = { state, startMatch, startPractice, deliver, startReplay };

if (shotMode) {
  stageShot(shotMode);
  state.time = 10;
  if (shotMode !== "replay") state.banner = null;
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
