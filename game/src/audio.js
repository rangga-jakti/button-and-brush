// WebAudio synth: no audio files. A filtered noise loop is the stone on
// pebble and the brushes; granite clicks, the release whoosh, the score
// swell and a small club crowd are all oscillators and shaped noise.

let ctx = null;
let master = null;
let rumbleGain = null;
let brushGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  // Looping noise buffer shared by the slide rumble and the brush swish.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const makeLoop = (freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return gain;
  };
  rumbleGain = makeLoop(180, 0.7);   // granite on pebbled ice
  brushGain = makeLoop(2600, 0.6);   // brooms warming the pebble
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

export function isMuted() { return muted; }

// Stone speed drives the rumble, sweeping drives the brush swish.
export function slideSound(speed, sweep) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, speed / 900), t, 0.08);
  brushGain.gain.setTargetAtTime(sweep * 0.22, t, 0.05);
}

export function quietSlide() {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(0, t, 0.1);
  brushGain.gain.setTargetAtTime(0, t, 0.05);
}

export function graniteClick(power) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1900 + Math.min(900, power * 3), t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.6, 0.12 + power / 420), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.14);
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.42);
}

// A short rising tick as the charge crosses each called weight.
export function weightTick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = 880;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.07);
}

export function scoreSwell(points) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5].slice(0, 2 + Math.min(2, points));
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const g = ctx.createGain();
    const start = t + i * 0.13;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.16, start + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.7);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + 0.75);
  });
}
