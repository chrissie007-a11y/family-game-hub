// Mini golf sounds, made on the phone (no sound files).
const KEY = 'golf.sound';
let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
let ac = null, out = null, noise = null;
export const soundOn = () => on;
export function setSound(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {} }
// Phones only allow sound after a tap.
export function wakeSound() {
  try {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = 0.6; out.connect(ac.createDynamicsCompressor()).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch { /* no sound */ }
}
const tone = (f, len, vol, at = 0, type = 'sine', to = f) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); };
const hiss = (len, vol, f, at = 0, type = 'bandpass', to = f) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(q).connect(g).connect(out); s.start(t); s.stop(t + len); };
export function sfx(kind, k = 1) {
  if (!on || !ac || ac.state !== 'running' || document.hidden) return;
  const v = Math.min(1, k);
  if (kind === 'putt') { tone(900, 0.05, 0.25 + 0.4 * v, 0, 'triangle', 420); hiss(0.04, 0.3 * v + 0.1, 2600); }
  else if (kind === 'wall') { tone(260, 0.08, 0.35 * v, 0, 'triangle', 150); hiss(0.05, 0.25 * v, 900); }
  else if (kind === 'bump') { tone(520, 0.16, 0.35, 0, 'square', 1040); }
  else if (kind === 'sink') { [0, 0.07, 0.13, 0.18].forEach((t, i) => tone(420 - i * 45, 0.06, 0.4 - i * 0.07, t, 'triangle', 300)); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 0.18, 0.28 + i * 0.08, 'triangle')); }
  else if (kind === 'ace') { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, 0.18, i * 0.09, 'triangle')); hiss(1.2, 0.12, 3000, 0.2); }
  else if (kind === 'splash') { hiss(0.5, 0.5, 1400, 0, 'lowpass', 300); tone(340, 0.25, 0.25, 0.05, 'sine', 90); }
  else if (kind === 'cannon') { hiss(0.6, 0.9, 700, 0, 'lowpass', 90); tone(130, 0.45, 0.8, 0, 'sine', 38); }
  else if (kind === 'whoosh') hiss(0.5, 0.3, 500, 0, 'bandpass', 2400);
  else if (kind === 'lip') { tone(700, 0.05, 0.3, 0, 'triangle', 500); tone(560, 0.07, 0.25, 0.07, 'triangle', 380); }
  else if (kind === 'hop') { tone(300, 0.07, 0.4, 0, 'triangle', 180); hiss(0.45, 0.28, 700, 0.03, 'bandpass', 2000); }
  else if (kind === 'out') { hiss(0.18, 0.4, 500, 0, 'lowpass', 160); tone(300, 0.4, 0.22, 0.08, 'triangle', 120); }
  else if (kind === 'land') tone(180, 0.09, 0.4, 0, 'triangle', 90);
}
