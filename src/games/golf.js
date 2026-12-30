// Mini Golf. Everyone plays the same hole at the same time, each on their own
// phone, and sees everyone else's ball. A game is 9 or 18 holes dealt at
// random from golf/holes.js, wearing one of the looks in
// golf/scene.js. The game moves on by itself when everybody has finished.
//
// rooms/<code>/golf (host writes): { holes: 'id,id', skins: 'id,id', n, t, phase, seed, lvl }
// rooms/<code>/done/<uid> (each player writes their own):
//   lvl is easy, normal or pro: see LEVELS in golf/sim.js.
//   { g: game, n: hole, k: strokes, x, y, shot: { x, y, vx, vy, t }, s: '3,2,4' }
// A shot is sent once; the other phones play the same shot themselves.
// 3D code loads only when a game needs it, so the hub stays quick.

import { ref, update, set, onValue } from 'firebase/database';
import { token, lookBall } from '../data.js';
import { esc, shuffle } from '../ui.js';
import { HOLES, holeById } from './golf/holes.js';
import { compile, step, onFloor, DT, reachFor, speedFor, LEVELS, levelOf, HOT } from './golf/sim.js';
import { sfx, soundOn, setSound, wakeSound } from './golf/sound.js';
import garden from './golf/looks/garden.jpg';
import pirate from './golf/looks/pirate.jpg';
import frost from './golf/looks/frost.jpg';
import neon from './golf/looks/neon.jpg';
import library from './golf/looks/library.jpg';
import './golf.css';

export const noCardLevel = true;
export const minPlayers = 1;
export const defaultSettings = { golfHoles: 9, golfSkin: 'mix', golfLevel: 'normal' };
const LOOKS = [
  { id: 'garden', name: 'Windmill Garden', img: garden }, { id: 'pirate', name: 'Pirate Cove', img: pirate }, { id: 'frost', name: 'Frostbite Peak', img: frost },
  { id: 'neon', name: 'Neon Arcade', img: neon, inside: true }, { id: 'library', name: "Grandpa's Library", img: library, inside: true },
];
const LEVEL_TEXT = {
  easy: 'The dots show how far your shot will roll. Walls always hold and the cup is forgiving.',
  normal: 'The dots only show direction. Hit it too hard and it can skip the cup or leave the course.',
  pro: 'One dot to aim by, and only a soft putt will drop.',
};
const LIMIT = 8;            // most strokes on a hole
const HOLE_MS = 5 * 60000;  // then anyone still playing picks up
const SCORE_MS = 7000;      // how long the scores show between holes
const loadScene = () => import('./golf/scene.js');

export const holesOf = (g) => String(g?.holes || '').split(',').filter(Boolean).map(holeById);
export const skinAt = (g, n) => String(g?.skins || 'garden').split(',')[n] || 'garden';
// Scores come back as a list with one number per hole, null if not played.
export function scoresOf(room, uid) {
  const d = room.done?.[uid];
  return d && d.g === room.gameAt ? String(d.s || '').split(',').map((x) => (x === '' ? null : Number(x))) : [];
}
const playersOf = (room) => Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
// Totals count finished holes; a hole missed (joined late, phone off) counts as par + 2.
export function standings(room, upTo) {
  const holes = holesOf(room.golf);
  return playersOf(room).map(([uid, p]) => {
    const s = scoresOf(room, uid), list = holes.slice(0, upTo).map((h, i) => s[i] ?? h.par + 2);
    const total = list.reduce((a, b) => a + b, 0), par = holes.slice(0, upTo).reduce((a, h) => a + h.par, 0);
    return { uid, p, s, total, to: total - par, aces: s.filter((x) => x === 1).length };
  }).sort((a, b) => a.total - b.total || b.aces - a.aces);
}
export const toPar = (n) => (n === 0 ? 'Even' : n > 0 ? `+${n}` : `${n}`);
export const nameFor = (k, par) => (k === 1 ? 'Hole in one!' : k >= LIMIT ? 'Picked up' : { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' }[k - par] || `${k} strokes`);

let offset = 0, watching = false;
const now = () => Date.now() + offset;
function watchClock(db) { if (!watching) { watching = true; onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; }); } }

/* ---------- Lobby ---------- */

export function lobbyPanel(ctx) {
  loadScene().catch(() => {});
  const { room, isHost } = ctx, n = room.settings?.golfHoles || 9, skin = room.settings?.golfSkin || 'mix', lvl = LEVELS[room.settings?.golfLevel] ? room.settings.golfLevel : 'normal';
  const pic = (l) => `<button type="button" class="gf-look" data-action="golf-skin" data-v="${l.id}" aria-pressed="${skin === l.id}" ${isHost ? '' : 'disabled'}>${l.img ? `<img src="${l.img}" alt="" loading="lazy">` : `<span class="gf-mix">${LOOKS.slice(0, 4).map((x) => `<img src="${x.img}" alt="">`).join('')}</span>`}<strong>${l.name}</strong><small>${l.inside ? 'Indoor' : l.img ? 'Outdoor' : 'New look every 3 holes'}</small></button>`;
  return `<h2>Mini Golf</h2>
    <p class="muted">Pull back from your ball, aim and let go. Everyone putts at the same time, so there's no waiting. Lowest score wins.</p>
    <div class="stack" style="gap:8px"><strong>Holes</strong>
      ${isHost ? `<div class="row">${[9, 18].map((k) => `<button type="button" class="chip" data-action="golf-holes" data-n="${k}" aria-pressed="${k === n}" style="padding:6px 18px">${k}</button>`).join('')}</div>` : `<p>${n} holes</p>`}
      <p class="small muted">Picked at random from ${HOLES.length}, so every game is different.</p></div>
    <div class="stack" style="gap:8px"><strong>Level</strong>
      ${isHost ? `<div class="row" role="group" aria-label="Level">${Object.entries(LEVELS).map(([id, l]) => `<button type="button" class="chip" data-action="golf-level" data-v="${id}" aria-pressed="${id === lvl}" style="padding:6px 18px">${l.name}</button>`).join('')}</div>` : `<p>${LEVELS[lvl].name}</p>`}
      <p class="small muted">${LEVEL_TEXT[lvl]}</p></div>
    <div class="stack" style="gap:8px"><strong>Look</strong><div class="gf-looks" role="group" aria-label="Look">${pic({ id: 'mix', name: 'Surprise me' })}${LOOKS.map(pic).join('')}</div></div>`;
}

/* ---------- Host ---------- */

const RECENT = 'golf.recent';
function deal(count) {
  let recent = []; try { recent = JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch {}
  // Holes that haven't come up lately go first, then the mix is shuffled.
  const fresh = shuffle(HOLES.filter((h) => !recent.includes(h.id)).map((h) => h.id)), seen = recent.filter((id) => HOLES.some((h) => h.id === id));
  const ids = [...fresh, ...seen].slice(0, count);
  try { localStorage.setItem(RECENT, JSON.stringify([...seen.filter((id) => !ids.includes(id)), ...ids].slice(-(HOLES.length - 9)))); } catch {}
  const order = shuffle(ids), easy = order.findIndex((id) => holeById(id).par <= 3); // open with a friendly one
  if (easy > 0) order.unshift(...order.splice(easy, 1));
  return order;
}

export async function start(ctx) {
  const { db, room, code } = ctx, count = room.settings?.golfHoles === 18 ? 18 : 9, holes = deal(count), want = room.settings?.golfSkin || 'mix';
  const mix = [...shuffle(LOOKS.map((l) => l.id)), ...shuffle(LOOKS.map((l) => l.id))];
  const skins = holes.map((_, i) => (want === 'mix' ? mix[Math.floor(i / 3)] : want));
  await update(ref(db, `rooms/${code}`), { status: 'play', gameAt: Date.now(), done: null, golf: { holes: holes.join(','), skins: skins.join(','), n: 0, t: now(), phase: 'play', seed: Math.floor(Math.random() * 1e6), lvl: LEVELS[room.settings?.golfLevel] ? room.settings.golfLevel : 'normal' } });
}

const busy = new Set();
async function once(key, fn) { if (busy.has(key)) return; busy.add(key); try { await fn(); } catch (e) { console.error(e); busy.delete(key); } }

export function hostTick(ctx) {
  const { room, db, code } = ctx, g = room.golf;
  watchClock(db);
  if (room.status !== 'play' || !g) return;
  const key = `${room.gameAt}-${g.n}`, last = g.n + 1 >= holesOf(g).length;
  if (g.phase === 'play') {
    const here = playersOf(room).filter(([, p]) => p.online !== false);
    const all = here.length > 0 && here.every(([u]) => scoresOf(room, u)[g.n] != null);
    if (all || now() > g.t + HOLE_MS + 8000) once(`score-${key}`, () => update(ref(db, `rooms/${code}/golf`), { phase: 'score', t: now() }));
  } else if (now() > g.t + SCORE_MS) once(`next-${key}`, () => (last ? update(ref(db, `rooms/${code}`), { status: 'over' }) : update(ref(db, `rooms/${code}/golf`), { n: g.n + 1, phase: 'play', t: now() })));
}

/* ---------- Actions ---------- */

export async function handle(act, el, ctx) {
  const { db, code } = ctx;
  if (!ctx.isHost) return;
  if (act === 'golf-holes') await update(ref(db, `rooms/${code}/settings`), { golfHoles: Number(el.dataset.n) });
  if (act === 'golf-skin') await update(ref(db, `rooms/${code}/settings`), { golfSkin: el.dataset.v });
  if (act === 'golf-level' && LEVELS[el.dataset.v]) await update(ref(db, `rooms/${code}/settings`), { golfLevel: el.dataset.v });
  if (act === 'golf-again') await update(ref(db, `rooms/${code}`), { status: 'lobby', golf: null, done: null });
}

/* ---------- Playing ---------- */

let play = null;
let latest = null; // newest ctx, for the loop that runs between redraws

function createPlay() {
  const node = document.createElement('div');
  node.className = 'gf'; node.dataset.phase = 'load';
  node.innerHTML = `<div class="gf-stage"></div>
    <div class="gf-top"><button type="button" class="gf-btn" data-g="menu" aria-label="Menu" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <div class="gf-hole"><strong></strong><span></span></div><div class="gf-count" aria-live="polite"><b>0</b><small>strokes</small></div></div>
    <div class="gf-menu" hidden><button type="button" data-g="sound"></button><button type="button" data-g="card">Scorecard</button><button type="button" data-g="leave">Leave this table</button><button type="button" data-g="end" class="gf-host">End game for everyone</button></div>
    <div class="gf-side"></div>
    <button type="button" class="gf-btn gf-view" data-g="view" aria-pressed="false">See the hole</button>
    <div class="gf-power" hidden><i></i><s style="bottom:25%"></s><s style="bottom:50%"></s><s style="bottom:75%"></s><em></em><b hidden></b></div>
    <p class="gf-hint" role="status"></p>
    <div class="gf-shout" aria-live="assertive"></div>
    <div class="gf-card" hidden></div>
    <div class="gf-load"><p>Setting up the course…</p></div>`;
  document.body.appendChild(node);
  const $ = (s) => node.querySelector(s), stage = $('.gf-stage');
  let scene = null, dead = false, raf = 0, prev = performance.now(), seen = performance.now(), shownCard = '', shownSide = '', manualCard = false;
  let hole = null, c = null, key = '';           // the hole being played
  let me = null;                                 // { x, y, k, mode, b, t0, i, from }
  const others = new Map();                      // uid -> { x, y, shot, b, t0, i, out }
  const cam = { x: 0, y: 0, h: 0, yaw: 0, want: 0, turn: 0, pitch: 0.52, dist: 2.9, over: false, mix: 0, intro: 0 };
  let drag = null; const fingers = new Map(); let pinch = 0;

  const myDone = () => { const d = latest.room.done?.[latest.uid]; return d && d.g === latest.room.gameAt ? d : null; };
  const save = (extra) => {
    const { db, code, uid, room } = latest, s = scoresOf(room, uid); if (extra.score != null) s[room.golf.n] = extra.score;
    const list = Array.from({ length: Math.max(s.length, extra.score != null ? room.golf.n + 1 : 0) }, (_, i) => s[i] ?? '').join(',');
    const data = { g: room.gameAt, n: room.golf.n, k: me.k, x: +me.x.toFixed(3), y: +me.y.toFixed(3), s: list, ...(extra.shot ? { shot: extra.shot } : {}) };
    // Kept here too, so the next save builds on it even before it comes back.
    room.done = { ...(room.done || {}), [uid]: data };
    set(ref(db, `rooms/${code}/done/${uid}`), data).catch((e) => { console.error(e); if (!dead) setTimeout(() => { if (!dead && key === `${latest.room.gameAt}-${latest.room.golf?.n}`) set(ref(db, `rooms/${code}/done/${uid}`), data).catch(() => {}); }, 1500); });
  };
  const shout = (text, cls = '') => { const el = $('.gf-shout'); el.textContent = text; el.className = `gf-shout ${cls}`; void el.offsetWidth; el.classList.add('on'); };
  const hint = (t) => { const el = $('.gf-hint'); if (el.textContent !== t) el.textContent = t; };
  const strokes = () => { $('.gf-count b').textContent = me?.k ?? 0; };

  // Which way to face: toward the cup if there's a clear line, else the next bend.
  const clear = (x, y, tx, ty) => { const n = Math.ceil(Math.hypot(tx - x, ty - y) / 0.2); for (let i = 1; i < n; i++) { const px = x + ((tx - x) * i) / n, py = y + ((ty - y) * i) / n; if (!onFloor(c, px, py) || (c.blocks || []).some((b) => Math.abs(px - b.x) < b.w && Math.abs(py - b.y) < b.d)) return false; } return true; };
  function facing(x, y) {
    let to = null;
    if (clear(x, y, ...c.cup)) to = c.cup;
    else { for (const w of c.way || []) if (clear(x, y, ...w) && Math.hypot(w[0] - x, w[1] - y) > 1) to = w; if (!to) { const l = (c.launch || []).filter((q) => (q.line || q.y) > y - 0.2).sort((a, b) => Math.abs((a.x || 0) - x) - Math.abs((b.x || 0) - x))[0]; to = l ? [l.line ? x : l.x, l.line || l.y] : c.cup; } }
    return Math.atan2(to[0] - x, to[1] - y);
  }
  const near = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d; };

  function setHole() {
    const { room, uid } = latest, g = room.golf; key = `${room.gameAt}-${g.n}`;
    hole = holesOf(g)[g.n]; c = compile(hole, g.lvl); others.clear(); drag = null; manualCard = false;
    scene.load(c, skinAt(g, g.n), (g.seed || 1) + g.n * 31);
    const d = myDone(), same = d && d.n === g.n;
    me = { x: same ? d.x : c.start[0], y: same ? d.y : c.start[1], k: same ? d.k : 0, mode: scoresOf(room, uid)[g.n] != null ? 'done' : 'idle', b: null };
    $('.gf-power b').hidden = true; $('.gf-power em').hidden = !c.wild; $('.gf-power em').style.height = `${(1 - HOT) * 100}%`;
    scene.ball(uid, lookBall(room.players?.[uid]?.color), '', true); scene.moveBall(uid, me.x, me.y); scene.showBall(uid, me.mode !== 'done');
    cam.want = cam.yaw = facing(me.x, me.y); cam.turn = 0; cam.over = false; cam.mix = 0; cam.x = me.x; cam.y = me.y; cam.h = c.h(me.x, me.y); cam.pitch = 0.52; cam.dist = 2.9;
    cam.intro = me.k || me.mode === 'done' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
    $('.gf-hole strong').textContent = `Hole ${g.n + 1} of ${holesOf(g).length}`; $('.gf-hole span').textContent = `${hole.name} · Par ${hole.par}${levelOf(g.lvl) === LEVELS.normal ? '' : ` · ${levelOf(g.lvl).name}`}`;
    node.dataset.phase = 'play'; strokes(); $('.gf-view').setAttribute('aria-pressed', 'false');
    if (cam.intro) shout(hole.name, 'title');
  }

  function finish(k, sunk) {
    me.mode = 'done'; save({ score: k }); scene.showBall(latest.uid, false);
    shout(nameFor(k, hole.par), k === 1 || k < hole.par ? 'great' : '');
    if (sunk) { sfx(k === 1 ? 'ace' : 'sink'); scene.burst(c.cup[0], c.cup[1], c.h(...c.cup) + 0.1, k === 1 ? ['#ffd23f', '#ff5d8f', '#24e0ff', '#7dff5c', '#fff'] : ['#ffd23f', '#fff', '#7fe0d8'], k === 1 ? 160 : 70, k === 1 ? 5 : 3.4); }
  }
  function putt(dir, power) {
    const v = speedFor(power), mark = $('.gf-power b'); mark.hidden = false; mark.style.bottom = `${power * 100}%`; // where the last shot was
    me.k += 1; me.from = [me.x, me.y]; me.t0 = now() / 1000; me.i = 0; me.b = { x: me.x, y: me.y, vx: dir[0] * v, vy: dir[1] * v }; me.mode = 'roll';
    save({ shot: { x: +me.x.toFixed(4), y: +me.y.toFixed(4), vx: +me.b.vx.toFixed(4), vy: +me.b.vy.toFixed(4), t: Math.round(me.t0 * 1000) } });
    me.t0 = Math.round(me.t0 * 1000) / 1000; sfx('putt', power); strokes(); cam.over = false; $('.gf-view').setAttribute('aria-pressed', 'false');
  }
  const clock = (t0, i) => (t0 % 3600) + i * DT; // moving parts repeat every hour, which keeps the numbers small

  // Roll a ball forward to the present. Returns the event that ended it, if any.
  function advance(o, loud) {
    const due = Math.floor((now() / 1000 - o.t0) / DT); let n = 0;
    while (o.i < due && n++ < 6000) {
      const e = step(c, o.b, clock(o.t0, o.i)); o.i++;
      if (loud && e) { if (e === 'wall' || e === 'bump') sfx(e, (o.b.hit || 1) / 4); else if (e === 'lip') { sfx('lip'); shout('Too fast!', 'bad'); } else if (e === 'hop') sfx('hop'); else if (e === 'launch') sfx(o.b.fly?.k === 'cannon' ? 'cannon' : 'whoosh'); else if (e === 'land') sfx('land'); }
      if (e === 'bump') { const p = c.posts.find((q) => q.e > 1 && Math.hypot(q.x - o.b.x, q.y - o.b.y) < q.r + 0.25); if (p) p.kick = 1; }
      if (e === 'launch') { const l = (c.launch || []).find((q) => q.k === 'cannon' && Math.hypot(q.x - o.b.x, q.y - o.b.y) < 0.6); if (l) { l.kick = 1; scene.burst(l.x, l.y + 0.7, 1.2, ['#fff', '#cfcfcf', '#9a9a9a'], 40, 1.6); } }
      if (e === 'sink' || e === 'stop' || e === 'splash' || e === 'out') return e;
      if (o.i * DT > 24) { o.b.vx = o.b.vy = 0; return 'stop'; }
    }
    return null;
  }

  function mine() {
    if (me.mode === 'roll') {
      const e = advance(me, true); me.x = me.b.x; me.y = me.b.y;
      if (me.b.fly && me.b.fly.k === 'tunnel') scene.showBall(latest.uid, false); else scene.showBall(latest.uid, true);
      scene.moveBall(latest.uid, me.x, me.y, me.b.z ?? undefined);
      if (e === 'sink') return finish(me.k, true);
      if (e === 'splash' || e === 'out') { const wet = e === 'splash' || skinAt(latest.room.golf, latest.room.golf.n) === 'pirate'; // that course is out at sea
        sfx(wet ? 'splash' : 'out'); scene.burst(me.x, me.y, 0, wet ? ['#bfeaff', '#fff', '#7cc6e8'] : ['#fff', '#e8dcc0', '#b9a98a'], wet ? 50 : 30, wet ? 2.8 : 1.8); scene.showBall(latest.uid, false); me.k += 1; strokes(); [me.x, me.y] = me.from; shout(wet ? 'Splash! +1 stroke' : 'Out of bounds! +1 stroke', 'bad'); me.mode = 'wet'; me.wet = performance.now() + 900; save({}); }
      if (e === 'stop') { if (me.k >= LIMIT) return finish(LIMIT); me.mode = 'idle'; me.b = null; save({}); cam.want = near(cam.yaw, facing(me.x, me.y)); cam.turn = 0; }
    } else if (me.mode === 'wet' && performance.now() > me.wet) {
      if (me.k >= LIMIT) return finish(LIMIT);
      me.mode = 'idle'; me.b = null; scene.showBall(latest.uid, true); scene.moveBall(latest.uid, me.x, me.y); cam.want = near(cam.yaw, facing(me.x, me.y)); cam.turn = 0;
    }
    if (me.mode === 'idle' && now() > latest.room.golf.t + HOLE_MS && latest.room.golf.phase === 'play') { shout("Time's up"); me.k = LIMIT; finish(LIMIT); }
  }

  function theirs() {
    const { room, uid } = latest, g = room.golf;
    for (const [u, p] of Object.entries(room.players || {})) {
      if (u === uid) continue;
      const d = room.done?.[u], on = d && d.g === room.gameAt && d.n === g.n;
      let o = others.get(u); if (!o) { o = { x: c.start[0], y: c.start[1] }; others.set(u, o); scene.ball(u, lookBall(p.color), p.name, false); scene.moveBall(u, o.x, o.y); }
      if (!on) { scene.showBall(u, false); continue; }
      if (d.shot && o.shot !== d.shot.t) { o.shot = d.shot.t; o.b = { ...d.shot }; delete o.b.t; o.t0 = d.shot.t / 1000; o.i = 0; o.out = false; }
      if (o.b) { const e = advance(o, false); o.x = o.b.x; o.y = o.b.y; scene.moveBall(u, o.x, o.y, o.b.z ?? undefined); if (e === 'sink') { o.out = true; scene.burst(c.cup[0], c.cup[1], c.h(...c.cup) + 0.1, ['#fff', '#ffd23f'], 24, 2.4); } if (e === 'sink' || e === 'stop' || e === 'splash' || e === 'out') o.b = null; }
      else if (!d.shot) { o.x += (d.x - o.x) * 0.2; o.y += (d.y - o.y) * 0.2; scene.moveBall(u, o.x, o.y); }
      // Out of the way while they're still on the tee or right on top of your ball.
      const crowd = !o.b && (d.k === 0 || (me.mode === 'idle' && Math.hypot(o.x - me.x, o.y - me.y) < 0.3));
      const finished = scoresOf(room, u)[g.n] != null && !o.b;
      scene.showBall(u, !(finished || o.out || crowd) && p.online !== false && !(o.b?.fly?.k === 'tunnel'));
    }
  }

  function camera(dt) {
    const roll = me.mode === 'roll', k = 1 - Math.exp(-dt * (roll ? 5 + 0.15 * Math.hypot(me.b?.vx || 0, me.b?.vy || 0) : 3.4));
    const watch = me.mode === 'done' ? [...others.values()].find((o) => o.b) : null, tx = watch ? watch.x : me.mode === 'done' ? c.cup[0] : me.x, ty = watch ? watch.y : me.mode === 'done' ? c.cup[1] : me.y;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; const hh = me.b?.z != null ? Math.max(0, me.b.z * 0.55) : onFloor(c, cam.x, cam.y) ? c.h(cam.x, cam.y) : cam.h; cam.h += (hh - cam.h) * k;
    if (me.mode === 'done' && !drag) cam.want += dt * 0.12;
    cam.yaw += (cam.want - cam.yaw) * (1 - Math.exp(-dt * 3)); cam.mix += ((cam.over ? 1 : 0) - cam.mix) * (1 - Math.exp(-dt * 5));
    const yaw = cam.yaw + cam.turn, F = [Math.sin(yaw), Math.cos(yaw)], dist = cam.dist + (me.b?.z != null ? 1.6 : 0), up = Math.sin(cam.pitch) * dist + 0.25, back = Math.cos(cam.pitch) * dist, ahead = 1.5;
    let eye = { x: cam.x - F[0] * back, y: cam.y - F[1] * back, h: cam.h + up }, at = { x: cam.x + F[0] * ahead, y: cam.y + F[1] * ahead, h: cam.h + 0.1 };
    const B = scene.b, w = B.x1 - B.x0 + 1.6, h = B.y1 - B.y0 + 1.6, cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2, half = Math.tan((scene.cam.fov * Math.PI) / 360), high = Math.max(h / 2 / half, w / 2 / half / scene.cam.aspect) * 1.08;
    const mixIn = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + (b.h - a.h) * u });
    if (cam.mix > 0.002) { const u = cam.mix * cam.mix * (3 - 2 * cam.mix); eye = mixIn(eye, { x: cx, y: cy - high * 0.24, h: high }, u); at = mixIn(at, { x: cx, y: cy, h: 0 }, u); }
    if (cam.intro > 0) { cam.intro = Math.max(0, cam.intro - dt / 3.1); const u = cam.intro * cam.intro * (3 - 2 * cam.intro), q = c.cup; eye = mixIn(eye, { x: q[0] + 2.4, y: q[1] - 3.2, h: c.h(...q) + 3.1 }, u); at = mixIn(at, { x: q[0], y: q[1], h: c.h(...q) + 0.2 }, u); }
    scene.look(eye, at);
  }

  function hud() {
    const { room, uid } = latest, g = room.golf, sec = Math.ceil((g.t + HOLE_MS - now()) / 1000);
    if (g.phase === 'play') {
      const waitFor = playersOf(room).filter(([u, p]) => u !== uid && p.online !== false && scoresOf(room, u)[g.n] == null).map(([, p]) => p.name);
      hint(me.mode === 'done' ? (waitFor.length ? `Waiting for ${waitFor.length > 2 ? `${waitFor.length} players` : waitFor.join(' and ')}` : 'Everyone is in!') : sec <= 45 ? `${Math.max(0, sec)} seconds left on this hole` : cam.over ? 'Tap the button to go back to your ball' : me.mode === 'idle' && !cam.intro && !drag ? (me.k === 0 && g.n === 0 ? 'Pull back from your ball, aim, then let go. Drag anywhere else to look around.' : '') : '');
    } else hint('');
    const side = playersOf(room).length < 2 ? '' : standings(room, g.n + (g.phase === 'score' ? 1 : 0)).map(({ uid: u, p, to }) => { const d = room.done?.[u], s = scoresOf(room, u)[g.n], k = d?.g === room.gameAt && d.n === g.n ? d.k : 0; return `<div class="${s != null ? 'in' : ''} ${p.online === false ? 'off' : ''}">${token(p.color, 26)}<span><b>${esc(p.name)}${u === uid ? ' (you)' : ''}</b><small>${g.n || g.phase === 'score' ? toPar(to) : 'Even'} · ${s != null ? `in ${s}` : `${k} ${k === 1 ? 'stroke' : 'strokes'}`}</small></span></div>`; }).join('');
    if (side !== shownSide) { shownSide = side; $('.gf-side').innerHTML = side; }
    const between = g.phase === 'score', left = Math.max(0, Math.ceil((g.t + SCORE_MS - now()) / 1000)), showing = between || manualCard;
    const html = showing ? `${between ? `<p class="gf-next">${g.n + 1 >= holesOf(g).length ? 'Final scores' : 'Next hole'} in ${left}</p>` : ''}<h2>${between ? `Hole ${g.n + 1}: ${esc(hole.name)}` : 'Scorecard'}</h2>${cardTable(room, g.n + (between ? 1 : 0), uid)}${between ? '' : '<button type="button" class="btn block" data-g="card">Back to the hole</button>'}` : '';
    if (html !== shownCard) { shownCard = html; const el = $('.gf-card'), y = el.scrollTop; el.hidden = !showing; el.innerHTML = html; el.scrollTop = y; }
  }

  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop);
    // The hub took the table off the screen (left, or the game ended).
    if (document.getElementById('golf-mount')) seen = ts; else if (ts - seen > 400) return dropPlay();
    const dt = Math.min(0.05, (ts - prev) / 1000); prev = ts; if (!scene || !latest?.room?.golf || latest.room.status !== 'play') return;
    if (key !== `${latest.room.gameAt}-${latest.room.golf.n}`) setHole();
    scene.resize(stage.clientWidth, stage.clientHeight); scene.pace(ts);
    mine(); theirs(); camera(dt);
    scene.trail(me.x, me.y, me.b?.z, me.mode === 'roll' && !me.b?.fly ? Math.hypot(me.b?.vx || 0, me.b?.vy || 0) : 0);
    const idle = me.mode === 'idle' && !cam.intro && !cam.over && latest.room.golf.phase === 'play', halo = scene.aim.halo; halo.visible = idle; if (idle) { halo.position.set(me.x, c.h(me.x, me.y) + 0.015, -me.y); halo.scale.setScalar(1 + 0.08 * Math.sin(ts / 260)); }
    if (drag?.aim && idle) scene.drawAim(me, drag.dir, drag.power, reachFor(drag.power), c.rules.aim); else scene.aim.g.visible = false;
    scene.frame((now() / 1000) % 3600, dt, me.mode === 'done' ? null : me); hud();
  }
  // Keeps the game moving even when nothing new arrives.
  const beat = setInterval(() => { if (latest?.isHost && latest.room?.status === 'play') hostTick(latest); }, 500);

  /* Fingers and mouse */
  // How far to pull for full strength: the same on every phone, and shorter
  // only when a phone is held sideways and there's less room.
  const pullMax = () => (window.innerHeight < 560 ? 125 : 190);
  // Lifting a finger often drags it a few pixels. If the pull only moved a hair
  // in the last moment, use where it was held, not where it slipped to.
  const held = (d, t) => { const then = [...d.trail].reverse().find((s) => t - s.t > 110) || d.trail[0]; return then && Math.hypot(then.px - d.px, then.py - d.py) <= 16 ? then : d; };
  stage.addEventListener('pointerdown', (e) => {
    wakeSound(); $('.gf-menu').hidden = true; if (!scene || !me) return; e.preventDefault();
    if (cam.intro) { cam.intro = 0; return; }
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; $('.gf-power').hidden = true; return; }
    const r = stage.getBoundingClientRect(), [px, py] = scene.project(me.x, me.y, c.h(me.x, me.y)), bx = r.left + ((px + 1) / 2) * r.width, by = r.top + ((1 - py) / 2) * r.height;
    const aim = me.mode === 'idle' && !cam.over && latest.room.golf.phase === 'play' && Math.hypot(e.clientX - bx, e.clientY - by) < 95;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, aim, power: 0, dir: [0, 1], px: 0, py: 0, trail: [], max: pullMax() };
    if (aim) { cam.want = cam.yaw; } // hold the view still while aiming
  });
  const move = (e) => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.dist = Math.max(1.6, Math.min(9, (cam.dist * pinch) / d)); pinch = d; return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.aim) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, l = Math.hypot(dx, dy), yaw = cam.yaw + cam.turn; drag.power = Math.max(0, Math.min(1, (l - 10) / drag.max)); drag.px = dx; drag.py = dy;
      if (l > 4) { const f = dy / l, s = -dx / l, X = Math.sin(yaw) * f + Math.cos(yaw) * s, Y = Math.cos(yaw) * f - Math.sin(yaw) * s; drag.dir = [X, Y]; }
      drag.trail.push({ t: e.timeStamp, power: drag.power, dir: drag.dir, px: dx, py: dy }); if (drag.trail.length > 40) drag.trail.shift();
      const bar = $('.gf-power'); bar.hidden = drag.power <= 0; bar.firstElementChild.style.height = `${drag.power * 100}%`; bar.style.setProperty('--hue', String(120 * (1 - drag.power)));
    } else { cam.turn += (e.clientX - drag.lx) * 0.0055; cam.pitch = Math.max(0.16, Math.min(1.35, cam.pitch + (e.clientY - drag.ly) * 0.004)); drag.lx = e.clientX; drag.ly = e.clientY; }
  };
  const lift = (e) => { if (!fingers.delete(e.pointerId)) return; const d = drag; if (!d || d.id !== e.pointerId) return; drag = null; $('.gf-power').hidden = true; if (e.type === 'pointerup' && d.aim && d.power > 0.03 && me.mode === 'idle' && latest.room.golf.phase === 'play') { const h = held(d, e.timeStamp); if (h.power > 0.03) putt(h.dir, h.power); } };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(1.6, Math.min(9, cam.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  const drawSound = () => { $('[data-g=sound]').textContent = soundOn() ? 'Turn sound off' : 'Turn sound on'; }; drawSound();
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; const menu = $('.gf-menu'), act = b.dataset.g;
    if (act === 'menu') { menu.hidden = !menu.hidden; b.setAttribute('aria-expanded', String(!menu.hidden)); $('.gf-host').hidden = !latest.isHost; return; }
    menu.hidden = true;
    if (act === 'sound') { setSound(!soundOn()); wakeSound(); drawSound(); }
    if (act === 'card') manualCard = !manualCard;
    if (act === 'view') { cam.over = !cam.over; cam.intro = 0; b.setAttribute('aria-pressed', String(cam.over)); b.textContent = cam.over ? 'Back to my ball' : 'See the hole'; }
    if (act === 'leave') document.querySelector('.room-foot [data-action="leave"]')?.click();
    if (act === 'end') document.querySelector('.room-foot [data-action="end-game"]')?.click();
  });

  loadScene().then(({ GolfScene }) => {
    if (dead) return; scene = new GolfScene(); stage.appendChild(scene.el); $('.gf-load').remove(); raf = requestAnimationFrame(loop);
  }).catch((e) => { console.error(e); const l = $('.gf-load'); if (l) l.innerHTML = '<p>This phone or browser couldn\'t start the 3D course. Close other tabs and reload the page to try again.</p>'; });

  return { node, destroy() { dead = true; cancelAnimationFrame(raf); clearInterval(beat); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', lift); window.removeEventListener('pointercancel', lift); if (scene) { scene.dispose(); scene.renderer.dispose(); scene.renderer.forceContextLoss(); } node.remove(); document.documentElement.classList.remove('gf-on'); }, test: () => ({ me, c, cam, putt, others, scene }) };
}
function dropPlay() { if (play) { const p = play; play = null; p.destroy(); } }
export const testPlay = () => play?.test();

/* ---------- Screens ---------- */

function cardTable(room, upTo, uid) {
  const holes = holesOf(room.golf), rows = standings(room, upTo);
  return `<div class="gf-table"><table><thead><tr><th>Hole</th>${holes.map((_, i) => `<th class="${i === upTo - 1 ? 'now' : ''}">${i + 1}</th>`).join('')}<th>Total</th></tr><tr class="par"><td>Par</td>${holes.map((h) => `<td>${h.par}</td>`).join('')}<td>${holes.reduce((a, h) => a + h.par, 0)}</td></tr></thead>
    <tbody>${rows.map(({ uid: u, p, s, total, to }) => `<tr class="${u === uid ? 'me' : ''}"><th>${token(p.color, 24)}<span>${esc(p.name)}</span></th>${holes.map((h, i) => { const k = s[i]; return `<td>${k == null ? (i < upTo ? '–' : '') : `<i class="${k === 1 ? 'ace' : k < h.par ? 'under' : k > h.par ? 'over' : ''}">${k}</i>`}</td>`; }).join('')}<td><b>${upTo ? total : ''}</b>${upTo ? `<small>${toPar(to)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

function overScreen(ctx) {
  const { room, uid } = ctx, holes = holesOf(room.golf), rows = standings(room, holes.length), best = rows[0], tie = rows.filter((r) => r.total === best?.total && r.aces === best.aces);
  const aces = rows.flatMap((r) => r.s.map((k, i) => (k === 1 ? `${esc(r.p.name)} on ${esc(holes[i].name)}` : null)).filter(Boolean));
  return `<main class="stack" style="gap:18px"><section class="card stack pop center">
      <h1>${rows.length < 2 ? `${best?.total ?? 0} strokes, ${toPar(best?.to ?? 0).toLowerCase()}${best?.to ? ' to par' : ' par'}` : tie.length > 1 ? `It's a tie: ${tie.map((r) => esc(r.p.name)).join(' and ')}!` : `${esc(best.p.name)} wins!`}</h1>
      ${rows.length > 1 ? `<div class="gf-podium">${rows.slice(0, 3).map((r, i) => `<div class="p${i + 1}">${token(r.p.color, i ? 52 : 68)}<strong>${esc(r.p.name)}</strong><span>${r.total} · ${toPar(r.to)}</span></div>`).join('')}</div>` : ''}
      ${aces.length ? `<p class="banner">Hole in one: ${aces.join(', ')}</p>` : ''}
      ${ctx.isHost ? '<button class="btn primary block" data-action="golf-again">Play again</button>' : `<p class="banner">${esc(room.players?.[room.host]?.name || 'The host')} can start another game.</p>`}
      <a class="linkish" href="#/">Back to the hub</a></section>
    <section class="card stack pop"><h2>Scorecard</h2>${cardTable(room, holes.length, uid)}</section></main>`;
}

export function render(ctx) {
  latest = ctx; watchClock(ctx.db);
  if (ctx.room.status === 'over') { dropPlay(); return overScreen(ctx); }
  if (!ctx.room.golf) { dropPlay(); return '<p class="card">Setting up the course…</p>'; }
  document.documentElement.classList.add('gf-on');
  if (!play) play = createPlay();
  return '<div id="golf-mount"></div>';
}
