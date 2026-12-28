// Mini golf physics. No drawing in here, so scripts/check-golf.mjs can play
// every hole. Holes are flat maps (x across, y up the hole, in meters) with a
// height function; the ball always rolls on the ground unless it is flying.
//
// Moving things depend only on the time given, so every phone that is told
// "this player hit from here, this hard, at this moment" sees the same shot.

// A real ball is 1.68 in across and a real cup 4.25 in: the same 2.5 to 1 here.
export const R = 0.075;     // ball radius
export const CUP = 0.19;    // cup radius
export const DT = 1 / 480;      // small enough that a full-power ball can't skip through a wall
export const MAX_SPEED = 24;
export const CURB = 0.18;   // curb width
const G = 6;
const GROUND = { turf: [1.05, 0.22], sand: [5.5, 0.9], ice: [0.2, 0.05], wood: [0.9, 0.2] };

const HOP = 18;             // hit an outside wall faster than this and the ball hops it
const TAKEOFF = 12;         // faster than this, a ball leaves the ground over a crest
const FALL = 7;             // gravity for a ball in the air
const LOW = 0.17;           // height of the outside walls

// The host picks a level for the table. `sink` is the fastest a ball can go
// and still drop, and `edge` how much of the cup a quick ball loses. `wild`
// lets hard shots take off and leave the course. `aim` is how much of the
// shot the dots show.
export const LEVELS = {
  easy: { name: 'Easy', aim: 'full', sink: 3.6, edge: 0.13, wild: false },
  normal: { name: 'Normal', aim: 'short', sink: 2.7, edge: 0.17, wild: true },
  pro: { name: 'Pro', aim: 'dot', sink: 2, edge: 0.22, wild: true },
};
export const levelOf = (id) => LEVELS[id] || LEVELS.normal;

// The strength meter. `reach` is how far a ball hit at speed v rolls on flat
// turf. `speedFor` turns the meter (0 to 1) into a speed. The lower half is
// gentle, for putting (10% about 0.5 m, 50% about 6 m). Above half the speed
// climbs steeply to a rocket.
export const reach = (v) => { const [mu, k] = GROUND.turf; return v / k - (mu / (k * k)) * Math.log(1 + (k * v) / mu); };
const SOFT = 9.5;
export function speedFor(p) { const want = reach(SOFT) * p ** 1.6; let lo = 0, hi = SOFT; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (reach(m) < want) lo = m; else hi = m; } return hi + (MAX_SPEED - SOFT) * Math.max(0, 2 * p - 1) ** 1.35; }
export const reachFor = (p) => reach(speedFor(p));
// The part of the meter where a wall may not hold the ball (0 to 1).
export const HOT = (() => { let p = 0; while (p < 1 && speedFor(p) < HOP) p += 0.005; return p; })();

export const inPoly = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const inZone = (z, x, y) => (z.r ? Math.hypot(x - z.x, y - z.y) < z.r && (!z.from || Math.hypot(x - z.x, y - z.y) > z.from) && (!z.above || y > z.above) : inPoly(z.p, x, y));

const boxSegs = (x, y, w, d, extra) => { const a = [[x - w, y - d], [x + w, y - d], [x + w, y + d], [x - w, y + d]]; return a.map((p, i) => ({ a: p, b: a[(i + 1) % 4], ...extra })); };

export function compile(hole, level) {
  const rules = levelOf(level), wild = rules.wild && !hole.safe;
  const segs = [];
  hole.floors.forEach((p, k) => p.forEach((a, i) => { if (!(hole.open?.[k] || []).includes(i)) segs.push({ a, b: p[(i + 1) % p.length], t: 0, e: 0.74, edge: true }); }));
  (hole.walls || []).forEach(([ax, ay, bx, by, e]) => segs.push({ a: [ax, ay], b: [bx, by], t: 0.08, e: e || 0.74 })); // e: 1 is a bank pad, which gives back all the speed
  (hole.blocks || []).forEach((b) => segs.push(...boxSegs(b.x, b.y, b.w, b.d, { t: 0, e: 0.7 })));
  return { ...hole, rules, wild, segs, posts: hole.posts || [], zones: hole.zones || [], movers: hole.movers || [], h: hole.h || (() => 0) };
}

// Where each moving part is at time t (seconds).
export function moverAt(m, t) {
  const w = (2 * Math.PI) / m.T, a = w * t + (m.ph || 0);
  if (m.k === 'slide') { const s = Math.sin(a), v = Math.cos(a) * w; return { x: m.x + m.ax * s, y: m.y + m.ay * s, vx: m.ax * v, vy: m.ay * v }; }
  if (m.k === 'spin') return { a: a % (2 * Math.PI), w };
  if (m.k === 'gate') { const q = (2 * Math.PI) / m.arms, f = ((a % q) + q) % q; return { a: a % (2 * Math.PI), shut: Math.min(f, q - f) < m.wide }; }
  const up = Math.max(0, Math.min(1, Math.sin(a) * 2.2 + 0.4)); // pop-up
  return { up, solid: up > 0.45 };
}

export const slope = (c, x, y) => { const e = 0.02; return [(c.h(x + e, y) - c.h(x - e, y)) / (2 * e), (c.h(x, y + e) - c.h(x, y - e)) / (2 * e)]; };
export const onFloor = (c, x, y) => c.floors.some((p) => inPoly(p, x, y));
export const groundAt = (c, x, y) => { let g = c.ground || 'turf'; for (const z of c.zones) if (GROUND[z.k] && inZone(z, x, y)) g = z.k; return g; };

// b = { x, y, vx, vy }. Returns an event name when something worth a sound
// or a change happens: 'wall', 'bump', 'sink', 'splash', 'stop', 'launch',
// 'land', 'lip' (too fast for the cup), 'hop' (over the wall), 'out'.
export function step(c, b, t) {
  if (b.fly) {
    b.fly.p += DT / b.fly.T;
    const f = b.fly, p = Math.min(1, f.p);
    b.x = f.x0 + (f.x1 - f.x0) * p; b.y = f.y0 + (f.y1 - f.y0) * p;
    b.z = f.z0 + (f.z1 - f.z0) * p + f.peak * 4 * p * (1 - p);
    if (p < 1) return null;
    b.vx = f.vx; b.vy = f.vy; b.fly = null; b.z = null; b.cool = 0.4;
    return onFloor(c, b.x, b.y) ? 'land' : 'out';
  }
  if (b.air) return flying(c, b, t);
  // Inside a loop: b.loop.a runs from 0 (going in) to a full turn (coming out).
  if (b.loop) {
    const q = b.loop, l = q.l;
    q.v -= (G * Math.sin(q.a) + Math.sign(q.v) * 0.35) * DT; q.a += (q.v / l.r) * DT;
    // Out of puff near the ground: roll back out instead of hanging there.
    if (Math.abs(q.v) < 0.03 && Math.abs(Math.sin(q.a)) < 0.12 && Math.cos(q.a) > 0) { const back = q.a < 1; b.loop = null; b.z = null; b.x = back ? q.x : q.x + l.shift; b.y = l.y + (back ? -0.01 : 0.01); b.vx = 0; b.vy = back ? -0.2 : 0.2; return null; }
    const full = 2 * Math.PI, u = Math.max(0, Math.min(full, q.a));
    b.x = q.x + (l.shift * u) / full; b.y = l.y + l.r * Math.sin(u); b.z = q.h + l.r * (1 - Math.cos(u));
    if (q.a >= full || q.a <= 0) { b.loop = null; b.z = null; b.y = l.y + (q.a > 0 ? 0.01 : -0.01); b.vx = 0; b.vy = q.v; return null; }
    if ((q.v * q.v) / l.r + G * Math.cos(q.a) < 0) { // too slow over the top: it drops off
      b.fly = { p: 0, T: 0.42, x0: b.x, y0: b.y, x1: q.x, y1: l.y - 0.9, z0: b.z, z1: q.h, peak: 0, vx: 0, vy: -0.9, k: 'drop' }; b.loop = null;
    }
    return null;
  }
  const [sx, sy] = slope(c, b.x, b.y);
  let sp = Math.hypot(b.vx, b.vy);
  const [mu, drag] = GROUND[groundAt(c, b.x, b.y)];
  let ax = -G * sx, ay = -G * sy;
  for (const z of c.zones) {
    if (z.k === 'boost' && inZone(z, b.x, b.y)) { ax += z.ax; ay += z.ay; }
    if (z.k === 'vortex' && inZone(z, b.x, b.y)) { const dx = b.x - z.x, dy = b.y - z.y, d = Math.hypot(dx, dy) || 1; const s = z.s * Math.min(1, d / 0.9); ax += (-dy / d) * s; ay += (dx / d) * s; }
  }
  const push = Math.hypot(ax, ay);
  if (sp < 0.05 && push <= mu * 1.02) { b.vx = b.vy = 0; return 'stop'; }
  b.vx += ax * DT; b.vy += ay * DT;
  sp = Math.hypot(b.vx, b.vy);
  const cut = (mu + drag * sp) * DT;
  if (sp <= cut) { b.vx = b.vy = 0; if (push <= mu * 1.02) return 'stop'; } else { b.vx -= (b.vx / sp) * cut; b.vy -= (b.vy / sp) * cut; }
  // Going fast over the top of a hill: the ground drops away and it flies.
  if (c.wild && sp > TAKEOFF && !c.launch?.some((l) => l.line)) { // a ski jump does its own launching
    const e = 0.12, ux = b.vx / sp, uy = b.vy / sp, h0 = c.h(b.x, b.y), up = c.h(b.x + ux * e, b.y + uy * e), dn = c.h(b.x - ux * e, b.y - uy * e);
    if (sp * sp * ((up - 2 * h0 + dn) / (e * e)) < -FALL * 2) { b.vz = Math.max(0, ((up - dn) / (2 * e)) * sp * 0.55); b.z = h0; b.air = true; return 'launch'; }
  }
  b.x += b.vx * DT; b.y += b.vy * DT;
  if (b.cool > 0) b.cool -= DT;
  // Pinned against something, or barely creeping: call it at rest.
  b.n = (b.n || 0) + 1;
  if (b.n % 480 === 0) { const still = Math.hypot(b.x - (b.qx ?? 99), b.y - (b.qy ?? 99)) < 0.05; b.qx = b.x; b.qy = b.y; if (still) { b.vx = b.vy = 0; return 'stop'; } }

  // The cup
  let lip = false;
  const cx = b.x - c.cup[0], cy = b.y - c.cup[1], cd = Math.hypot(cx, cy);
  sp = Math.hypot(b.vx, b.vy);
  if (cd < CUP) {
    if (sp < c.rules.sink && cd < CUP * (1 - sp * c.rules.edge)) { b.x = c.cup[0]; b.y = c.cup[1]; b.vx = b.vy = 0; return 'sink'; }
    b.vx -= (cx / cd) * 9 * DT; b.vy -= (cy / cd) * 9 * DT; // rattles the lip
    if (!b.lip && sp >= c.rules.sink && cd < CUP * 0.75) lip = b.lip = true;
  } else if (cd > CUP * 3) b.lip = false;

  const ev = bounce(c, b, t, true) || (lip ? 'lip' : null);
  if (b.air) return 'hop';

  // Cannons, tunnels, ramps and drops. A launch with `line` covers the whole
  // width, or just x0 to x1. `soft` is the fastest a ball can fall in; quicker
  // ones skim across the top.
  if (!(b.cool > 0)) for (const l of c.launch || []) {
    if (l.line ? b.y > l.line && b.y < l.line + 0.4 && b.vy > 0 && b.x > (l.x0 ?? -99) && b.x < (l.x1 ?? 99) : Math.hypot(b.x - l.x, b.y - l.y) < l.r) {
      sp = Math.hypot(b.vx, b.vy); if (l.soft && sp > l.soft) continue;
      const far = Math.max(l.min || 0, (sp <= 9.5 ? sp : 9.5 + (sp - 9.5) * 0.4) * l.carry); // extra speed counts for less, so the landing isn't a needle's eye
      const to = l.line ? [b.x + (b.vx / sp) * far, b.y + (b.vy / sp) * far] : l.to;
      const out = l.line ? Math.min(sp, 11) * (l.keep || 0.55) : l.out, dir = l.line ? [b.vx / sp, b.vy / sp] : l.dir;
      b.fly = { p: 0, T: l.T, x0: b.x, y0: b.y, x1: to[0], y1: to[1], z0: c.h(b.x, b.y), z1: onFloor(c, ...to) ? c.h(...to) : -0.5, peak: l.peak, vx: dir[0] * out, vy: dir[1] * out, k: l.k };
      return 'launch';
    }
  }
  for (const l of c.loops || []) {
    const goingIn = b.vy > 0 && b.y >= l.y && b.y < l.y + 0.2 && b.x > l.x0 && b.x < l.x1, back = b.vy < 0 && b.y <= l.y && b.y > l.y - 0.2 && b.x > l.x0 + l.shift && b.x < l.x1 + l.shift;
    if (goingIn || back) { b.loop = { l, a: goingIn ? 0.001 : 2 * Math.PI - 0.001, v: b.vy, x: goingIn ? b.x : b.x - l.shift, h: c.h(b.x, l.y - 0.1) }; b.z = b.loop.h; return 'launch'; }
  }
  if (!onFloor(c, b.x, b.y)) return 'out';
  for (const z of c.zones) if (z.k === 'water' && inZone(z, b.x, b.y)) return 'splash';
  return ev;
}

// Everything solid. `edges` is off while a ball is higher than the outside walls.
function bounce(c, b, t, edges) {
  let ev = null;
  // Walls, posts and moving parts
  const hit = (nx, ny, depth, e, wx = 0, wy = 0, kind = 'wall') => {
    b.x += nx * depth; b.y += ny * depth;
    const rel = (b.vx - wx) * nx + (b.vy - wy) * ny;
    if (rel < 0) { b.vx -= (1 + e) * rel * nx; b.vy -= (1 + e) * rel * ny; if (rel < -0.35) { ev = kind; b.hit = -rel; } }
  };
  const seg = (s, wx, wy) => {
    const [x0, y0] = s.a, dx = s.b[0] - x0, dy = s.b[1] - y0;
    const u = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.y - y0) * dy) / (dx * dx + dy * dy || 1)));
    const nx = b.x - (x0 + u * dx), ny = b.y - (y0 + u * dy), d = Math.hypot(nx, ny), r = R + (s.t || 0);
    if (d < r && d > 1e-6) hit(nx / d, ny / d, r - d, s.e ?? 0.6, typeof wx === 'function' ? wx(u) : wx, typeof wy === 'function' ? wy(u) : wy);
  };
  for (const s of c.segs) {
    if (!s.edge) { seg(s, 0, 0); continue; }
    if (!edges) continue;
    const vx = b.vx, vy = b.vy, was = ev; b.hit = 0; seg(s, 0, 0);
    if (c.wild && b.hit > HOP && !b.air) { // clears the wall, losing some speed
      b.vz = 1.5 + 0.07 * b.hit; b.vx = vx * 0.6; b.vy = vy * 0.6; b.air = true; b.z = c.h(b.x, b.y) + LOW + 0.01; ev = was; return null;
    }
  }
  for (const p of c.posts) { const nx = b.x - p.x, ny = b.y - p.y, d = Math.hypot(nx, ny), r = R + p.r; if (d < r && d > 1e-6) hit(nx / d, ny / d, r - d, p.e ?? 0.6, 0, 0, p.e > 1 ? 'bump' : 'wall'); }
  for (const m of c.movers) {
    const s = moverAt(m, t);
    if (m.k === 'slide') boxSegs(s.x, s.y, m.w, m.d, { e: 0.6 }).forEach((q) => seg(q, s.vx, s.vy));
    else if (m.k === 'spin') for (let i = 0; i < m.arms; i++) {
      const a = s.a + (i * 2 * Math.PI) / m.arms, ux = Math.cos(a), uy = Math.sin(a);
      seg({ a: [m.x, m.y], b: [m.x + ux * m.len, m.y + uy * m.len], t: 0.1, e: 0.5 }, (u) => -uy * u * m.len * s.w, (u) => ux * u * m.len * s.w);
    } else if (m.k === 'gate') { if (s.shut) seg({ a: [m.x - m.half, m.y], b: [m.x + m.half, m.y], t: 0.05, e: 0.5 }, 0, 0); }
    else if (s.solid) { const nx = b.x - m.x, ny = b.y - m.y, d = Math.hypot(nx, ny) || 0.01, r = R + m.r; if (d < r) hit(nx / d, ny / d, r - d, 0.8, 0, 0, 'bump'); }
  }
  return ev;
}

// In the air after a hop or off a hill: falls until it finds turf, or doesn't.
function flying(c, b, t) {
  b.vz -= FALL * DT; b.z += b.vz * DT; b.x += b.vx * DT; b.y += b.vy * DT;
  if (!onFloor(c, b.x, b.y)) return b.z < -0.4 ? 'out' : null;
  const h = c.h(b.x, b.y), ev = bounce(c, b, t, b.z - h < LOW && b.vz < 0);
  if (b.z > h) return ev;
  if (h - b.z > 0.15) return 'out'; // came in under a raised part of the course
  for (const z of c.zones) if (z.k === 'water' && inZone(z, b.x, b.y)) return 'splash';
  b.z = h;
  if (b.vz < -1.2) { b.vz *= -0.35; b.vx *= 0.8; b.vy *= 0.8; return 'land'; }
  b.air = false; b.z = null; b.cool = 0;
  return ev;
}

// Play a whole shot. Used for checking holes; the game steps it in real time.
export function shoot(c, from, vx, vy, t0 = 0, cap = 22) {
  const b = { x: from[0], y: from[1], vx, vy };
  for (let i = 0; i < cap / DT; i++) {
    const e = step(c, b, t0 + i * DT);
    if (e === 'sink' || e === 'stop' || e === 'splash' || e === 'out') return { end: e, x: b.x, y: b.y, time: i * DT };
  }
  return { end: 'stop', x: b.x, y: b.y, time: cap };
}
