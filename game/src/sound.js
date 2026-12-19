// Tiny WebAudio sound: engine hum tied to throttle, ring chime, touchdown.
let ctx = null;
let engineOsc = null;
let engineGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function engineSound(throttle, speed, flying) {
  if (!ctx || !engineOsc) return;
  const target = flying ? 0.015 + throttle * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
  engineOsc.frequency.setTargetAtTime(48 + throttle * 74 + speed * 0.25, ctx.currentTime, 0.12);
}

function tone(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const start = ctx.currentTime + when;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function ringChime(combo) {
  tone(880 + combo * 60, 0.35, 'sine', 0.14);
  tone(1320 + combo * 60, 0.45, 'sine', 0.1, 0.09);
}
export function touchdownSound() { tone(140, 0.3, 'triangle', 0.18); tone(660, 0.5, 'sine', 0.1, 0.15); }
export function crashSound() { tone(90, 0.7, 'sawtooth', 0.16); tone(60, 0.9, 'square', 0.1, 0.1); }
export function stallBeep() { tone(1180, 0.12, 'square', 0.05); }
