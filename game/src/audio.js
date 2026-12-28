// Procedural rink sound: stone rumble, granite clicks, brush swish and a
// soft crowd swell on a scoring end. No audio files, all WebAudio synth.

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
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  rumbleGain = loopNoise(180, 0.0);
  brushGain = loopNoise(2600, 0.0);
}

function loopNoise(freq, gain) {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = freq < 500 ? last * 3.2 : white * 0.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = freq < 500 ? "lowpass" : "bandpass";
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start();
  return g;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

// Called every frame while a stone slides: speed drives the rumble,
// sweeping drives the brush swish.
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
