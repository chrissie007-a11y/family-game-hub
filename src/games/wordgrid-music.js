// Background music for Word Grid, made on the phone as it plays (an original
// tune, no sound files). It starts calm and builds as the clock runs down:
// the beat speeds up, a tick-tock comes in, then drums, then the key climbs
// for the last stretch. Each player can turn it off with the speaker button.
//
// The game's clock calls drive() several times a second and each call queues
// the next moment of music, so if the board goes away the music just stops.

const KEY = 'wg.music';
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch {}

let ac = null, master = null, noise = null;
let step = 0, nextAt = 0, playing = false;

export const musicOn = () => on;

// Phones only allow sound after a tap, so any tap or key gets it ready.
let armed = false;
export function armMusic() {
  if (armed) return;
  armed = true;
  const wake = () => {
    if (!on) return;
    try {
      if (!ac) setup();
      if (ac && ac.state !== 'running') ac.resume().catch(() => {});
    } catch (e) { console.warn('music', e); }
  };
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
}

function setup() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C();
  master = ac.createGain();
  master.gain.value = 0;
  const squash = ac.createDynamicsCompressor();
  master.connect(squash).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function setMusic(v) {
  on = v;
  try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {}
  if (!v) stopMusic();
  else { armMusic(); if (!ac) setup(); ac?.resume().catch(() => {}); }
}

export function stopMusic() {
  if (!playing) return;
  playing = false;
  if (ac) { master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(0, ac.currentTime, 0.06); }
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function note(at, midi, len, vol, type = 'triangle', cutoff = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  let out = o;
  if (cutoff) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); out = f; }
  out.connect(g).connect(master);
  o.start(at); o.stop(at + len + 0.05);
}
function pad(at, midi, len, vol) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + len * 0.35);
  g.gain.linearRampToValueAtTime(0, at + len * 1.1);
  o.connect(g).connect(master); o.start(at); o.stop(at + len * 1.1 + 0.05);
}
function hiss(at, len, vol, freq, type = 'highpass') {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(master); s.start(at); s.stop(at + len + 0.02);
}
function kick(at, vol) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  o.connect(g).connect(master); o.start(at); o.stop(at + 0.25);
}

// Four bars, one chord each: D minor, B flat, G minor, A.
const CHORDS = [[50, 57, 62, 65], [46, 58, 62, 65], [43, 58, 62, 67], [45, 57, 61, 64]];
const CALM = [0, null, 2, null, 3, null, 1, null, 2, null, 3, null, 1, null, 2, null];
const BUSY = [1, 2, 3, 2, 1, 3, 2, 3, 1, 2, 3, 2, 3, 2, 1, 2];

// How worked up the music is, 0 to 1. The last 30 seconds (or the last
// third of a short round) always climb all the way.
export function urgency(left, total) {
  const end = Math.min(30000, total / 3);
  if (left <= end) return 0.7 + 0.3 * (1 - Math.max(0, left) / end);
  return 0.7 * (1 - (left - end) / (total - end));
}
export const tempo = (x) => 88 + 72 * x ** 1.4;

function playStep(at, x, sec) {
  const i = step % 16, bar = Math.floor(step / 16) % 4;
  const lift = x > 0.9 ? 3 : x > 0.7 ? 1 : 0;
  const c = CHORDS[bar].map((n) => n + lift);
  if (i === 0) { pad(at, c[1], sec * 16, 0.05); pad(at, c[3], sec * 16, 0.04); }
  // bass
  if (i === 0 || i === 10 || (x > 0.45 && i % 4 === 0) || (x > 0.8 && i % 2 === 0)) note(at, c[0], sec * 2.6, 0.2, 'triangle', 500);
  // tune
  const k = x > 0.6 ? BUSY[i] : CALM[i];
  if (k != null) {
    note(at, c[k] + 12, sec * 3, 0.07 + 0.04 * x, 'triangle');
    if (x > 0.8 && i % 4 === 0) note(at, c[k] + 24, sec * 3, 0.045, 'square', 2600);
  }
  // tick-tock
  if (x > 0.22 && i % 4 === 0) note(at, i % 8 ? 84 : 91, 0.05, 0.05 + 0.07 * x, 'square', 3000);
  // drums
  if (x > 0.45 && (i % 8 === 0 || (x > 0.7 && i % 4 === 0))) kick(at, 0.32);
  if (x > 0.55 && (i % 4 === 2 || x > 0.85)) hiss(at, 0.04, 0.05, 7000);
  if (x > 0.7 && i % 8 === 4) hiss(at, 0.13, 0.12, 1700, 'bandpass');
}

export function drive(left, total) {
  if (!on || document.hidden || left <= 0) { stopMusic(); return; }
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime;
  if (!playing) {
    playing = true; step = 0; nextAt = t + 0.08;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(0.55, t, 0.25);
  }
  if (nextAt < t) nextAt = t + 0.05; // the phone was busy: pick up from here
  while (nextAt < t + 0.55 && nextAt - t < left / 1000) {
    const x = urgency(left - (nextAt - t) * 1000, total);
    const sec = 60 / tempo(x) / 4;
    playStep(nextAt, x, sec);
    nextAt += sec; step++;
  }
}

// Time's up: one big closing chord.
export function finale() {
  if (!on || !ac || ac.state !== 'running' || document.hidden || !playing) return;
  const t = ac.currentTime;
  playing = false;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(0.55, t);
  kick(t, 0.45);
  [41, 53, 57, 60, 65, 69].forEach((n, i) => note(t + i * 0.035, n, 1.9, 0.13));
}
