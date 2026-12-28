// Plays every mini golf hole with a simple bot: checks each can be finished,
// and roughly how hard it is. Run after changing src/games/golf/holes.js.
// node scripts/check-golf.mjs [easy|normal|pro] [hole id ...]
import { HOLES } from '../src/games/golf/holes.js';
import { compile, shoot, onFloor, inZone, speedFor, LEVELS } from '../src/games/golf/sim.js';

const args = process.argv.slice(2), level = args.find((a) => LEVELS[a]) || 'normal', only = args.filter((a) => !LEVELS[a]);
const gone = (r) => r.end === 'splash' || r.end === 'out';
console.log(`Level: ${LEVELS[level].name}`);
let bad = 0;
if (HOLES.length !== new Set(HOLES.map((h) => h.id)).size) throw new Error('two holes share an id');
for (const hole of HOLES) {
  if (only.length && !only.includes(hole.id)) continue;
  const c = compile(hole, level);
  // Walking distance to the cup over the floor (jumping through launchers).
  const S = 0.1, key = (i, j) => i * 1000 + j, dist = new Map();
  const ok = (x, y) => onFloor(c, x, y) && !c.zones.some((z) => z.k === 'water' && inZone(z, x, y)) && !(c.blocks || []).some((b) => Math.abs(x - b.x) < b.w && Math.abs(y - b.y) < b.d) && !c.posts.some((p) => Math.hypot(x - p.x, y - p.y) < p.r);
  const q = [[Math.round(c.cup[0] / S), Math.round(c.cup[1] / S), 0]]; dist.set(key(q[0][0], q[0][1]), 0);
  const flood = () => { for (let k = 0; k < q.length; k++) { const [i, j, d] = q[k]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = key(i + a, j + b); if (!dist.has(n) && ok((i + a) * S, (j + b) * S)) { dist.set(n, d + S); q.push([i + a, j + b, d + S]); } } } };
  flood();
  for (const l of c.loops || []) { q.length = 0; const j = Math.round(l.y / S), from = dist.get(key(Math.round((l.x0 + l.x1) / 2 / S + l.shift / S), j + 1)) ?? 9; for (let x = l.x0 + 0.1; x < l.x1; x += S) { dist.set(key(Math.round(x / S), j - 1), from + 1); q.push([Math.round(x / S), j - 1, from + 1]); } flood(); }
  for (let pass = 0; pass < 3; pass++) for (const l of c.launch || []) { q.length = 0; const x = l.line ? (l.x0 != null ? (l.x0 + l.x1) / 2 : 0) : l.x, y = l.line || l.y; const n = key(Math.round(x / S), Math.round(y / S)); if (!dist.has(n)) { const t = l.to || [x, y + 4]; dist.set(n, 1 + (dist.get(key(Math.round(t[0] / S), Math.round(t[1] / S))) ?? 5)); q.push([Math.round(x / S), Math.round(y / S), dist.get(n)]); flood(); } }
  const D = (x, y) => dist.get(key(Math.round(x / S), Math.round(y / S))) ?? 50;
  if (D(...c.start) >= 50) { console.log('NO PATH', hole.name); bad++; continue; }
  // The bot tries many shots from each spot and keeps the best few.
  let spots = [{ x: c.start[0], y: c.start[1], n: 0 }], best = null, aces = 0, tries = 0, stuck = 0, full = 0, out = 0;
  for (let n = 1; n <= 8 && !best; n++) {
    const next = [];
    for (const s of spots) for (let a = 0; a < 40; a++) for (const p of [0.2, 0.32, 0.44, 0.56, 0.68, 0.82, 1]) {
      const an = ((a + 0.37) / 40) * 2 * Math.PI, v = speedFor(p), r = shoot(c, [s.x, s.y], Math.cos(an) * v, Math.sin(an) * v, (a * 7.3 + p * 31) % 60);
      tries++; if (p === 1) { full++; if (r.end === 'out') out++; } if (r.time >= 22) stuck++;
      if (r.end === 'sink') { best ??= n; aces += n === 1; } else if (r.end === 'stop') next.push({ x: r.x, y: r.y, d: D(r.x, r.y) });
    }
    next.sort((a, b) => a.d - b.d); spots = next.slice(0, 4);
  }
  // An average player: aims for the best of a handful of guesses each time.
  let total = 0; const G = 24;
  for (let g = 0; g < G; g++) {
    let x = c.start[0], y = c.start[1], n = 0;
    while (n < 8) {
      let pick = null;
      for (let k = 0; k < 14; k++) { const an = Math.random() * 2 * Math.PI, v = speedFor(0.12 + Math.random() * 0.88), r = shoot(c, [x, y], Math.cos(an) * v, Math.sin(an) * v, 0); const sc = r.end === 'sink' ? -1 : gone(r) ? 60 : D(r.x, r.y); if (!pick || sc < pick.sc) pick = { an, v, sc }; }
      const an = pick.an + (Math.random() - 0.5) * 0.09, v = pick.v * (1 + (Math.random() - 0.5) * 0.12), r = shoot(c, [x, y], Math.cos(an) * v, Math.sin(an) * v, 0.15);
      n++; if (r.end === 'sink') break; if (gone(r)) n++; else { x = r.x; y = r.y; }
    }
    total += Math.min(8, n);
  }
  const bestOk = best && best <= hole.par;
  if (!bestOk || stuck / tries > 0.02) bad++;
  console.log(`${bestOk ? 'ok ' : 'BAD'} ${hole.id.padEnd(10)} ${hole.name.padEnd(18)} par ${hole.par}  best ${best}  average ${(total / G).toFixed(1)}  aces ${aces}  full power leaves ${Math.round(100 * out / full)}%  never stops ${(100 * stuck / tries).toFixed(1)}%`);
}
console.log(bad ? `${bad} to fix` : 'All holes can be finished.');
process.exit(bad ? 1 : 0);
