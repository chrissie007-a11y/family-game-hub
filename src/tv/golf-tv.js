// Mini Golf on the TV: the whole hole from above, everyone's ball at once.
// Each phone sends a shot one time and every screen rolls it for itself, so
// the TV does too (see games/golf.js). It has no ball of its own.
import { lookBall } from '../data.js';
import { holesOf, skinAt, scoresOf } from '../games/golf.js';
import { compile, step, DT } from '../games/golf/sim.js';

export function golfTV(host) {
  const box = document.createElement('div');
  box.className = 'gf-tv-stage';
  box.innerHTML = '<p class="gf-tv-msg">Setting up the course…</p><p class="gf-tv-shout"></p>';
  host.appendChild(box);
  const shoutEl = box.querySelector('.gf-tv-shout');
  const balls = new Map(); // uid -> { x, y, shot, b, t0, i, out }
  let ctx = null, scene = null, dead = false, raf = 0, key = '', c = null, prev = 0, spin = 0, dist = 0, slow = 16, frames = 0;

  const shout = (text) => { shoutEl.textContent = text; shoutEl.classList.remove('on'); void shoutEl.offsetWidth; shoutEl.classList.add('on'); };

  // TV sticks are slower than phones: draw fewer pixels, then drop shadows.
  function ratio(k) { const s = Number(document.getElementById('tv').dataset.scale) || 1; scene.renderer.setPixelRatio(Math.max(0.35, Math.min(1.25, s * (devicePixelRatio || 1)) * k)); scene.renderer.setSize(scene.w, scene.h, false); }
  let quality = 1;
  function pace(gap) {
    if (gap <= 0 || gap > 400) return;
    slow = slow * 0.95 + gap * 0.05;
    if (++frames < 90 || slow < 40) return;
    frames = 0; slow = 16;
    if (quality > 0.5) { quality -= 0.2; ratio(quality); }
    else if (scene.renderer.shadowMap.enabled) { scene.renderer.shadowMap.enabled = false; scene.scene.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => { m.needsUpdate = true; }); }); }
  }

  function setHole(room) {
    const g = room.golf, hole = holesOf(g)[g.n];
    key = `${room.gameAt}-${g.n}`;
    c = compile(hole, g.lvl);
    balls.clear();
    scene.load(c, skinAt(g, g.n), (g.seed || 1) + g.n * 31);
    dist = 0; spin = 0;
  }

  function roll(o, now) {
    const due = Math.floor((now / 1000 - o.t0) / DT);
    let n = 0;
    while (o.i < due && n++ < 6000) {
      const e = step(c, o.b, (o.t0 % 3600) + o.i * DT);
      o.i++;
      if (['sink', 'stop', 'splash', 'out'].includes(e)) return e;
      if (o.i * DT > 24) return 'stop';
    }
    return null;
  }

  function moveBalls(room, now) {
    const g = room.golf;
    for (const [u, p] of Object.entries(room.players || {})) {
      const d = room.done?.[u], on = d && d.g === room.gameAt && d.n === g.n;
      let o = balls.get(u);
      if (!o) {
        o = { x: c.start[0], y: c.start[1], at: on && d.shot ? d.shot.t : 0 };
        balls.set(u, o);
        scene.ball(u, lookBall(p.color), p.name, false);
        scene.moveBall(u, o.x, o.y);
        const b = scene.balls.get(u);
        o.tag = b.tag?.scale.clone();
      }
      const b = scene.balls.get(u);
      if (!on) { scene.showBall(u, p.online !== false); continue; }
      if (d.shot && o.shot !== d.shot.t) { const { t, ...from } = d.shot; Object.assign(o, { shot: t, b: { ...from }, t0: t / 1000, i: 0, out: false }); }
      if (o.b) {
        const e = roll(o, now);
        o.x = o.b.x; o.y = o.b.y;
        scene.moveBall(u, o.x, o.y, o.b.z ?? undefined);
        if (e === 'sink') {
          o.out = true;
          // Skip the party when the TV has only just opened this table.
          if (now - o.shot < 40000) { scene.burst(c.cup[0], c.cup[1], c.h(...c.cup) + 0.1, ['#ffd23f', '#ff5d8f', '#24e0ff', '#fff'], d.k === 1 ? 160 : 70, d.k === 1 ? 5 : 3.4); if (d.k === 1) shout(`Hole in one, ${p.name}!`); }
        }
        if (e) { if (e === 'splash' || e === 'out') { o.x = d.shot.x; o.y = d.shot.y; scene.moveBall(u, o.x, o.y); } o.b = null; }
      } else if (Math.hypot(d.x - o.x, d.y - o.y) > 0.01 && !o.out) { o.x += (d.x - o.x) * 0.2; o.y += (d.y - o.y) * 0.2; scene.moveBall(u, o.x, o.y); }
      const finished = scoresOf(room, u)[g.n] != null && !o.b;
      scene.showBall(u, !finished && !o.out && p.online !== false && !(o.b?.fly?.k === 'tunnel'));
      if (b.tag && o.tag) b.tag.scale.copy(o.tag);
    }
    // From up here a real-size ball is a dot, so draw balls and names bigger.
    const k = Math.max(1, dist / 5.5);
    for (const [u, o] of balls) { const b = scene.balls.get(u); b.o.scale.setScalar(Math.min(3, k)); if (b.tag && o.tag) { b.tag.scale.copy(o.tag).multiplyScalar(k * 1.15); b.tag.position.y = b.o.position.y + 0.26 * k; } }
    // Everyone starts on the same spot, so names wait until the first putt,
    // and balls that stop side by side stack their names.
    const up = [];
    for (const [u, o] of balls) {
      const b = scene.balls.get(u);
      if (!b.tag) continue;
      if (!o.shot) b.tag.visible = false;
      if (!b.tag.visible) continue;
      b.tag.position.y += 0.3 * k * up.filter((q) => Math.hypot(q.x - o.x, q.y - o.y) < 0.55 * k).length;
      up.push(o);
    }
  }

  // Lay the hole across the wide screen, tee on the left when it's a long one,
  // and stand just far enough back to see all of it.
  function camera(dt) {
    const B = scene.b, cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
    const long = B.y1 - B.y0 > B.x1 - B.x0;
    spin += dt;
    const yaw = (long ? -Math.PI / 2 : 0) + Math.sin(spin * 0.12) * 0.16, tilt = 0.98;
    const F = [Math.sin(yaw), Math.cos(yaw)];
    const put = (d) => { scene.look({ x: cx - F[0] * Math.cos(tilt) * d, y: cy - F[1] * Math.cos(tilt) * d, h: Math.sin(tilt) * d }, { x: cx, y: cy, h: 0 }); scene.cam.updateMatrixWorld(); };
    if (!dist) {
      const corners = [[B.x0, B.y0], [B.x1, B.y0], [B.x0, B.y1], [B.x1, B.y1]];
      for (dist = 4; dist < 90; dist *= 1.04) { put(dist); if (corners.every(([x, y]) => { const [px, py] = scene.project(x, y, 0.3); return Math.abs(px) < 0.86 && Math.abs(py) < 0.8; })) break; }
      dist *= 1.03;
    }
    put(dist);
  }

  function loop(ts) {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    const room = ctx?.room;
    if (!scene || !room?.golf || room.status !== 'play') return;
    const dt = Math.min(0.05, (ts - prev) / 1000);
    pace(ts - prev);
    prev = ts;
    if (key !== `${room.gameAt}-${room.golf.n}`) setHole(room);
    const now = ctx.now();
    moveBalls(room, now);
    camera(dt);
    scene.aim.g.visible = false;
    scene.aim.halo.visible = false;
    scene.frame((now / 1000) % 3600, dt, null);
  }

  import('../games/golf/scene.js').then(({ GolfScene }) => {
    if (dead) return;
    scene = new GolfScene();
    box.prepend(scene.el);
    scene.resize(1396, 984);
    ratio(1);
    box.querySelector('.gf-tv-msg').remove();
    raf = requestAnimationFrame(loop);
  }).catch((e) => { console.error(e); const m = box.querySelector('.gf-tv-msg'); if (m) m.textContent = "This TV can't draw the 3D course, but the scores still update here."; });

  return {
    update(next) { ctx = next; },
    destroy() { dead = true; cancelAnimationFrame(raf); if (scene) { scene.dispose(); scene.renderer.dispose(); } box.remove(); },
  };
}
