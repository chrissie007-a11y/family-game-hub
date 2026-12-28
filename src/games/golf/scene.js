// Draws a mini golf hole in 3D. The hole (holes.js) sets the shape; the look
// below sets everything you see around it. Map x, y become 3D x, -z.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { R, CUP, CURB, inPoly, onFloor, moverAt } from './sim.js';
import { rng, canvas, paint, tex, part, join, box, ball, cyl, cone, ring, lump, model } from './kit.js';

/* ---------- Looks ---------- */
// scatter: [model maker, how many, nearest, farthest from the hole, size]
export const SKINS = {
  garden: {
    sky: ['#3f8fd6', '#a9d8f5', '#e9f5e2'], sun: ['#fff1d2', 3.3, [6, 11, 5]], fill: ['#bfe0ff', '#7fa05a', 1.1], fog: ['#cfe8ee', 26, 70],
    turf: () => paint.turf('#3f9a45', '#2e7d38', '#5cb85c'), stripe: 0.07, curb: () => paint.bricks('#b5553d', '#d9cdbd', ['#b5553d', '#a84a35', '#c4664a']), curbUV: 1.2,
    ground: () => paint.turf('#6fa84a', '#548a38', '#8fc463'), groundUV: 26, water: ['#2f8fb0', 0.08], sand: ['#e8d3a0', ['#cdb47c', '#f6e8c4']], slick: ['#9fd3ea', '#e6f6fd'], wall: '#f7f1e3', trim: '#b5432f', blade: '#fffdf5', bladeCloth: '#e9573f', flag: '#e9573f',
    slide: model.hedgehog, pop: model.mole, post: 'pot', block: 'hedge', bump: ['#ff5d6c', '#fff'],
    scatter: [[(s) => model.tree(s), 26, 2.4, 13, 1.15], [(s) => model.bush(s), 22, 0.8, 7, 1], [(s) => model.flowers(s), 34, 0.45, 5, 1.1], [(s) => model.rock(s), 8, 0.7, 6, 0.9], [model.gnome, 5, 0.5, 2.6, 1]],
  },
  pirate: {
    sky: ['#2c3f77', '#f08a5a', '#ffd79a'], sun: ['#ffb56b', 3.4, [-9, 5.5, -7]], fill: ['#ffc7a0', '#35546f', 1.25], fog: ['#f2b488', 28, 85], sunDisc: true,
    turf: () => paint.turf('#4f9355', '#3a7443', '#6fb069'), stripe: 0.05, curb: () => paint.planks('#9a6b3f', '#5a381c', '#c4935c', 2), curbUV: 0.9, piles: true,
    ground: null, sea: true, water: ['#1f7f92', 0.05], sand: ['#edcf95', ['#d3ae6b', '#fbe6bb']], slick: ['#7fd0c9', '#c9fff4'], wall: '#8f6238', trim: '#3b2a1c', blade: '#f3e6c8', bladeCloth: '#1d1d24', flag: '#1d1d24',
    slide: model.crab, pop: model.tentacle, post: 'barrel', block: 'crates', bump: ['#ffce3a', '#7b2d1c'],
    scatter: [[(s) => model.palm(s), 15, 1.6, 9, 1.05, true], [(s) => model.rock(s, '#6f6a68'), 18, 0.9, 11, 1.4], [model.barrel, 7, 0.6, 2.2, 1, true], [model.crate, 6, 0.6, 2.2, 1, true], [model.chest, 3, 0.8, 2.2, 1.1, true]],
  },
  frost: {
    sky: ['#070d2b', '#16306a', '#3f6fa8'], sun: ['#bcd4ff', 1.9, [5, 10, 4]], fill: ['#8fb6ff', '#7f93c9', 1.35], fog: ['#1b2f63', 22, 62], aurora: true, stars: true, snow: true,
    turf: () => paint.grain('#5fa9b8', ['#4a93a4', '#8fcbd6', '#d8f0f4']), stripe: 0.09, curb: () => paint.bricks('#8fb9e2', '#e9f5ff', ['#9cc4ea', '#83afdb', '#b4d6f4']), curbUV: 1.1, curbGloss: 0.28,
    ground: () => paint.grain('#d5e2f4', ['#bccde6', '#f8fbff'], 3000), groundUV: 18, hills: '#c9daf2', water: ['#123f78', 0.04], sand: ['#f1f7ff', ['#d5e2f2', '#ffffff']], slick: ['#7cc8f2', '#e2f6ff'], wall: '#a9713f', trim: '#f4faff', blade: '#d9ecff', bladeCloth: '#4f8fe0', flag: '#ff4f64',
    slide: model.penguin, pop: model.seal, post: 'snowball', block: 'ice', bump: ['#f7fbff', '#5aa7ff'], lamps: '#ffcf7a',
    scatter: [[(s) => model.pine(s), 30, 1.8, 13, 1.15], [(s) => model.snowpile(s), 26, 0.6, 8, 1], [model.snowman, 5, 0.8, 4, 1]],
  },
  neon: {
    indoor: true, sky: ['#05030f', '#0d0824', '#05030f'], sun: ['#cfc4ff', 1.15, [3, 10, 4]], fill: ['#6a55ff', '#ff3db8', 1.25], fog: ['#0a0620', 16, 46],
    turf: () => paint.grain('#17145a', ['#201c78', '#0f0d3f', '#2d28a0']), stripe: 0, edge: '#24e0ff', curb: () => paint.grain('#1b1a33', ['#26254a', '#111022']), curbUV: 1, glow: ['#ff3db8', '#24e0ff'],
    ground: paint.arcade, groundUV: 7, groundGlow: 0.55, water: ['#7d1fff', 0.1], waterGlow: '#6a10ff', sand: ['#8a2f86', ['#ff6bd6', '#5b1c66']], slick: ['#0fb7d8', '#b6ffff'], wall: '#241f4d', trim: '#ffe14a', blade: '#24e0ff', bladeCloth: '#ff3db8', flag: '#ffe14a', gloss: true,
    slide: () => model.robot(), pop: () => model.ghost('#ff3db8'), post: 'neon', block: 'neon', bump: ['#ffe14a', '#ff3db8'],
    scatter: [[(s) => model.neon(s), 20, 0.5, 4, 1, false, true]],
  },
  library: {
    indoor: true, sky: ['#2a1a10', '#4a2f1c', '#2a1a10'], sun: ['#ffdfae', 2.6, [-5, 9, 5]], fill: ['#ffe2bd', '#5b3a22', 0.95], fog: ['#3a2415', 20, 55],
    turf: () => paint.turf('#1f6b50', '#175540', '#2f8566'), stripe: 0.05, curb: () => paint.planks('#6f3f20', '#3f210f', '#96602f', 2), curbUV: 0.8, curbGloss: 0.35,
    ground: () => paint.planks('#a06a3a', '#6b4221', '#c48e57', 4), groundUV: 11, groundGloss: 0.42, water: ['#141b3f', 0.05], sand: ['#c9b07d', ['#a98f5c', '#e6d3a5']], slick: ['#e8dcc5', '#ffffff'], wall: '#7a4526', trim: '#d8a93a', blade: '#f5e8cb', bladeCloth: '#8c2f39', flag: '#d8a93a', rug: true,
    slide: model.mouse, pop: model.jack, post: 'globe', block: 'books', bump: ['#d8433b', '#f0b429'],
    scatter: [[(s) => model.books(s), 20, 0.5, 5, 1.05], [model.blocks, 7, 0.5, 4, 1], [model.pencilpot, 6, 0.6, 4, 1], [model.teacup, 5, 0.6, 4, 1], [model.globe, 3, 1, 4, 1.4]],
  },
};

const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const shapeOf = (p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
const circle = (z, n = 44) => Array.from({ length: n }, (_, i) => [z.x + Math.cos((i / n) * 6.2832) * z.r, z.y + Math.sin((i / n) * 6.2832) * z.r]);
const clip = (g, polys) => { g.beginPath(); polys.forEach((p) => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }); };

export class GolfScene {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    this.el = r.domElement;
    this.cam = new THREE.PerspectiveCamera(56, 1, 0.05, 160);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
    this.glowing = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#fff', emissiveIntensity: 0 });
    // Neon models light up in their own colors.
    this.glowing.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vColor.rgb * 1.5;'); };
    this.balls = new Map();
    this.dim = tex(paint.dimples(), { color: false });
    this.ripple = tex(paint.ripple(), { color: false });
  }
  resize(w, h) {
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 48; this.cam.updateProjectionMatrix();
  }
  // If the phone can't keep up, draw fewer pixels, then simpler shadows.
  pace(ts) {
    const gap = ts - (this.last || ts); this.last = ts; if (gap <= 0 || gap > 250) return;
    this.slow = (this.slow || 16) * 0.97 + gap * 0.03; this.count = (this.count || 0) + 1;
    if (this.count < 150 || this.slow < 27) return;
    this.count = 0; const r = this.renderer, pr = r.getPixelRatio();
    if (pr > 1) { r.setPixelRatio(Math.max(1, pr - 0.4)); r.setSize(this.w, this.h, false); } else if (r.shadowMap.enabled) { r.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => { m.needsUpdate = true; }); }); }
  }
  mesh(g, m = this.painted, cast = true, take = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = take; return o; }
  // Put a mesh in the world (dynamic things keep the reference).
  put(o, x, y, h = 0, ry = 0, s = 1) { o.position.set(x, h, -y); o.rotation.y = ry; o.scale.setScalar(s); this.world.add(o); return o; }

  dispose() {
    this.world?.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) { o.geometry.dispose(); for (const m of [o.material].flat()) if (m !== this.painted && m !== this.glowing) { for (const k of ['map', 'alphaMap', 'bumpMap']) m[k]?.dispose(); m.dispose(); } } });
    this.env?.dispose(); this.balls.clear();
  }

  load(c, skinId, seed = 1) {
    this.dispose();
    this.c = c; const S = this.S = SKINS[skinId] || SKINS.garden; this.moving = []; this.tall = [];
    this.scene = new THREE.Scene(); this.world = new THREE.Group(); this.scene.add(this.world);
    const all = c.floors.flat(); this.b = { x0: Math.min(...all.map((p) => p[0])), x1: Math.max(...all.map((p) => p[0])), y0: Math.min(...all.map((p) => p[1])), y1: Math.max(...all.map((p) => p[1])) };
    this.glowMat = (color, k = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k });
    this.sky(S); this.lights(S); this.ground(S, seed);
    this.floor(S); this.curbs(S); this.cup(S); this.obstacles(S); this.scatter(S, seed);
    if (S.indoor) this.room(S);
    this.aim = this.makeAim();
  }

  sky(S) {
    const [cv, g] = canvas(1024, 512), gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, S.sky[0]); gr.addColorStop(0.42, S.sky[1]); gr.addColorStop(0.52, S.sky[2]); gr.addColorStop(1, S.indoor ? S.sky[2] : S.fog[0]);
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    const r = rng(12);
    if (S.stars) for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; const s = r() < 0.06 ? 2.2 : 1.1; g.fillRect(r() * 1024, r() * 215, s, s); }
    if (S.aurora) { g.globalCompositeOperation = 'screen'; for (const [color, y, a] of [['60,255,170', 150, 0.5], ['90,190,255', 178, 0.35], ['200,90,255', 120, 0.26]]) for (let x = 0; x < 1024; x += 2) { const yy = y + Math.sin(x * 0.0123) * 26 + Math.sin(x * 0.031 + y) * 9, h = 60 + 28 * Math.sin(x * 0.0184 + y); const q = g.createLinearGradient(0, yy - h, 0, yy + 16); q.addColorStop(0, `rgba(${color},0)`); q.addColorStop(0.8, `rgba(${color},${a * (0.55 + 0.45 * Math.sin(x * 0.09 + Math.sin(x * 0.021) * 4))})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(x, yy - h, 2, h + 16); } g.globalCompositeOperation = 'source-over'; }
    else if (!S.indoor) { for (let i = 0; i < 26; i++) { const x = r() * 1024, y = 110 + r() * 115, w = 40 + r() * 90; for (let k = 0; k < 16; k++) { const cx = x + (r() - 0.5) * w * 1.8, cy = y + (r() - 0.6) * w * 0.26, rr = w * (0.12 + r() * 0.2), q = g.createRadialGradient(cx, cy, 0, cx, cy, rr); q.addColorStop(0, S.sunDisc ? 'rgba(255,214,186,.30)' : 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); for (const o of [-1024, 0, 1024]) { g.save(); g.translate(o, 0); g.fillStyle = q; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); g.restore(); } } } }
    if (S.sunDisc) { const sx = 1024 * (0.5 + Math.atan2(S.sun[2][0], S.sun[2][2]) / 6.2832 - 0.25 + 1) % 1024; for (const [rr, a] of [[230, 0.55], [90, 0.8], [24, 1]]) { const q = g.createRadialGradient(sx, 226, 0, sx, 226, rr); q.addColorStop(0, `rgba(255,236,190,${a})`); q.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 260); } }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.background = t;
    this.scene.fog = new THREE.Fog(S.fog[0], S.fog[1], S.fog[2]);
    this.env = S.indoor ? this.pmrem.fromScene(new RoomEnvironment(), 0.04) : this.pmrem.fromEquirectangular(t);
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = S.indoor ? (S.gloss ? 0.22 : 0.42) : 0.55;
  }
  lights(S) {
    const { x0, x1, y0, y1 } = this.b, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.max(x1 - x0, y1 - y0) / 2 + 2.5;
    this.scene.add(new THREE.HemisphereLight(S.fill[0], S.fill[1], S.fill[2]));
    const d = new THREE.DirectionalLight(S.sun[0], S.sun[1]), v = new THREE.Vector3(...S.sun[2]).normalize().multiplyScalar(26);
    d.position.set(cx + v.x, v.y, -cy + v.z); d.target.position.set(cx, 0, -cy); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 4, far: 52 }); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.025; d.shadow.radius = 3;
    this.scene.add(d, d.target);
    if (S.glow) [[x0 - 1, y0 + 2, S.glow[0]], [x1 + 1, cy, S.glow[1]], [x0 - 1, y1 - 1, S.glow[1]], [x1 + 1, y1, S.glow[0]]].forEach(([x, y, c]) => { const p = new THREE.PointLight(c, 16, 9, 1.6); p.position.set(x, 1.6, -y); this.scene.add(p); });
  }
  waterMat(S) {
    const n = this.ripple.clone(); n.repeat.set(0.35, 0.35); n.needsUpdate = true; (this.waters ||= []).push(n);
    return new THREE.MeshStandardMaterial({ color: S.water[0], roughness: S.water[1], metalness: 0.15, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.6, ...(S.waterGlow ? { emissive: S.waterGlow, emissiveIntensity: 0.8 } : {}) });
  }
  ground(S) {
    const { x0, x1, y0, y1 } = this.b, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; this.waters = [];
    if (S.sea) {
      const m = this.waterMat(S); m.normalMap.repeat.set(19, 23); m.normalScale.set(0.13, 0.13); m.color.set('#176a80'); m.roughness = 0.16;
      const o = this.mesh(new THREE.PlaneGeometry(170, 170), m, false, true); o.rotation.x = -Math.PI / 2; this.put(o, cx, cy, -0.62); o.rotation.x = -Math.PI / 2;
      // Sandy islets, so the docks and palms have somewhere to stand.
      this.islets = []; const sand = new THREE.MeshStandardMaterial({ map: tex(paint.grain('#e6c78c', ['#cda869', '#f6dfae']), { rx: 4 }), roughness: 1 }), r = rng(5);
      const spots = []; for (let i = 0; i < 9; i++) { const side = i % 2 ? 1 : -1; spots.push([side > 0 ? x1 + 1.1 + r() * 1.6 : x0 - 1.1 - r() * 1.6, y0 + 1.5 + ((y1 - y0) * i) / 8, 1.3 + r() * 0.9]); }
      spots.push([cx - 5, y1 + 6, 3], [cx + 7, y1 + 11, 4.5]);
      for (const [x, y, w] of spots) { const g = new THREE.SphereGeometry(w, 30, 10, 0, 6.2832, 0, 1.2); this.put(this.mesh(g, sand, false, true), x, y, -0.62 - w * 0.36 * 0.12).scale.set(1, 0.2, 0.85); this.islets.push([x, y, w * 0.72, -0.62 + w * 0.19]); }
      this.ship(cx - 9, y1 + 13);
      return;
    }
    const m = new THREE.MeshStandardMaterial({ map: tex(S.ground(), { rx: S.groundUV }), roughness: S.groundGloss ?? (S.gloss ? 0.55 : 0.96) });
    if (S.groundGlow) { m.emissive.set('#fff'); m.emissiveMap = m.map; m.emissiveIntensity = S.groundGlow; }
    const g = new THREE.PlaneGeometry(90, 90, 60, 60), p = g.attributes.position;
    if (!S.indoor) for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), far = Math.max(0, Math.max(Math.abs(x) - (x1 - x0) / 2, Math.abs(y) - (y1 - y0) / 2) - 5); p.setZ(i, Math.min(5.5, far * far * 0.013) * (0.7 + 0.45 * Math.sin(x * 0.31) * Math.cos(y * 0.27))); }
    g.computeVertexNormals();
    const o = this.mesh(g, m, false, true); this.put(o, cx, cy, -0.42); o.rotation.x = -Math.PI / 2;
    this.groundH = (x, y) => { const far = Math.max(0, Math.max(Math.abs(x - cx) - (x1 - x0) / 2, Math.abs(y - cy) - (y1 - y0) / 2) - 5); return -0.42 + (S.indoor ? 0 : Math.min(5.5, far * far * 0.013) * (0.7 + 0.45 * Math.sin((x - cx) * 0.31) * Math.cos((y - cy) * 0.27))); };
    if (S.rug) { const [cv, q] = canvas(512, 768); q.fillStyle = '#6d1f2a'; q.fillRect(0, 0, 512, 768); for (const [i, c, w] of [[18, '#d8a93a', 6], [40, '#1f2f4f', 26], [70, '#d8a93a', 4], [92, '#efe0bd', 3]]) { q.strokeStyle = c; q.lineWidth = w; q.strokeRect(i, i, 512 - 2 * i, 768 - 2 * i); } q.fillStyle = '#d8a93a'; for (let y = 130; y < 660; y += 66) for (let x = 130; x < 400; x += 66) { q.save(); q.translate(x, y); q.rotate(0.785); q.fillRect(-9, -9, 18, 18); q.restore(); } const rug = this.mesh(new THREE.PlaneGeometry(x1 - x0 + 4.6, y1 - y0 + 4.6), new THREE.MeshStandardMaterial({ map: tex(cv), roughness: 1 }), false, true); this.put(rug, cx, cy, -0.41); rug.rotation.x = -Math.PI / 2; }
  }
  ship(x, y) {
    const hull = [], n = 9; for (let i = 0; i < n; i++) { const t = i / (n - 1) - 0.5, w = 1.5 * Math.sqrt(1 - (t * 1.75) ** 2 * 0.98 || 0.01) + 0.15; hull.push(part(box(0.86, 0.9, w), i % 2 ? '#5b3821' : '#643f26', t * 6.4, 0.55 + t * t * 1.4, 0), part(box(0.88, 0.1, w + 0.08), '#c99a4b', t * 6.4, 1.05 + t * t * 1.4, 0)); }
    const sail = (sx, h, w) => [part(cyl(0.07, 0.09, 4.6, 8), '#4a2f1c', sx, 2.9, 0), ...[0, 1].flatMap((k) => [part(cyl(0.045, 0.045, w * 1.1 - k * 0.5, 8), '#4a2f1c', sx, 2.45 + h + k * 1.45, 0, { rx: Math.PI / 2 }), part(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI, 0.5, 2.1), '#f1e2c4', sx - 0.05, 2.45 + h - 0.62 + k * 1.45, 0, { ry: Math.PI / 2, sx: w / 2 - k * 0.2, sy: 0.72, sz: 0.3 })])];
    const o = this.mesh(join([...hull, ...sail(-1.3, 0.3, 2.3), ...sail(1.2, 0.5, 2.6), part(cyl(0.04, 0.06, 1.8, 8), '#4a2f1c', 3.6, 1.5, 0, { rz: -1.15 }), part(box(0.7, 0.42, 0.02), '#17171c', 1.6, 5.35, 0)]), this.painted, false, false);
    this.put(o, x, y, -0.7, 0.5, 1.5); this.moving.push((t) => { o.rotation.z = Math.sin(t * 0.7) * 0.03; o.position.y = -0.7 + Math.sin(t * 0.9) * 0.08; });
  }

  /* ---------- The playing surface ---------- */
  floor(S) {
    const { x0, x1, y0, y1 } = this.b, c = this.c, pad = 0.12, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, px = Math.min(110, 2048 / Math.max(w, h)), W = Math.ceil(w * px), H = Math.ceil(h * px);
    const set = (g) => g.setTransform(px, 0, 0, -px, (pad - x0) * px, H + (y0 - pad) * px);
    const [cv, g] = canvas(W, H), [mk, m] = canvas(W, H);
    const fill = (src, polys, alpha = 1, scale = 0.42) => { set(g); g.save(); clip(g, polys); g.clip(); const p = g.createPattern(src, 'repeat'); p.setTransform(new DOMMatrix().scale(scale / 100)); g.globalAlpha = alpha; g.fillStyle = p; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); g.restore(); };
    fill(S.turf(), c.floors);
    const poly = (z) => (z.p ? z.p : circle(z));
    if (S.stripe) { set(g); g.save(); clip(g, c.floors); g.clip(); for (let y = Math.floor(y0); y < y1; y += 1.4) { g.fillStyle = `rgba(255,255,255,${S.stripe})`; g.fillRect(x0 - 1, y, w + 2, 0.7); } g.restore(); }
    for (const z of c.zones) {
      if (z.k === 'water') continue;
      set(g); g.save(); clip(g, c.floors); g.clip();
      if (z.above != null) { g.beginPath(); g.rect(x0 - 1, z.above, w + 2, h); g.clip(); }
      const shape = () => { clip(g, z.from ? [poly(z), circle({ ...z, r: z.from }).reverse()] : [poly(z)]); };
      if (z.k === 'sand') { g.filter = 'none'; shape(); g.lineWidth = 0.09; g.strokeStyle = 'rgba(60,40,10,.35)'; g.stroke(); g.save(); g.clip('evenodd'); const p = g.createPattern(paint.grain(S.sand[0], S.sand[1], 9000), 'repeat'); p.setTransform(new DOMMatrix().scale(0.004)); g.fillStyle = p; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); g.restore(); }
      if (z.k === 'wood') { shape(); g.save(); g.clip(); const p = g.createPattern(paint.planks('#a87443', '#5a381c', '#cf9f66', 5), 'repeat'); p.setTransform(new DOMMatrix().scale(0.0052)); g.fillStyle = p; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); g.restore(); }
      if (z.k === 'ice') { shape(); g.save(); g.clip(); g.globalAlpha = 0.93; const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, S.slick[0]); q.addColorStop(0.5, S.slick[1]); q.addColorStop(1, S.slick[0]); g.fillStyle = q; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 0.014; const r = rng(3); for (let i = 0; i < 38; i++) { let x = x0 + r() * w, y = y0 + r() * h, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 0.35; y += Math.sin(a) * 0.35; g.lineTo(x, y); } g.stroke(); } g.restore(); }
      if (z.k === 'boost') { shape(); g.fillStyle = 'rgba(20,22,34,.82)'; g.fill(); }
      g.restore();
    }
    for (const l of c.launch || []) if (l.line) { set(g); for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#fff' : S.flag; g.fillRect(l.x0 ?? x0 - 1, l.line - 0.62 + k * 0.17, l.x0 != null ? l.x1 - l.x0 : w + 2, 0.17); } }
    // Numbered drops, with the same number where each one comes out.
    for (const l of c.launch || []) if (l.pit) for (const [x, y] of [l.tag, l.out2]) { set(g); g.fillStyle = l.col; g.beginPath(); g.arc(x, y, 0.2, 0, 7); g.fill(); g.lineWidth = 0.03; g.strokeStyle = '#fff'; g.stroke(); g.translate(x, y); g.scale(0.01, -0.01); g.fillStyle = '#15161c'; g.font = '800 28px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.pit, 0, 2); }
    // Soft shading where the turf meets the curb, and the tee mark.
    set(g); g.save(); clip(g, c.floors); g.clip(); for (const [lw, a] of [[0.36, 0.1], [0.2, 0.13], [0.09, 0.2]]) { clip(g, c.floors); g.lineWidth = lw; g.strokeStyle = S.edge && lw < 0.1 ? S.edge : `rgba(0,0,0,${a})`; g.stroke(); } g.restore();
    const [sx, sy] = c.start; g.fillStyle = 'rgba(255,255,255,.85)'; for (const k of [-1, 1]) { g.beginPath(); g.arc(sx + k * 0.42, sy, 0.05, 0, 7); g.fill(); } g.fillRect(sx - 0.42, sy - 0.01, 0.84, 0.02);
    // The mask cuts the exact outline, the water and the cup out of a simple grid.
    m.fillStyle = '#000'; m.fillRect(0, 0, W, H); set(m); m.fillStyle = '#fff'; clip(m, c.floors); m.fill(); m.lineWidth = 0.05; m.strokeStyle = '#fff'; m.stroke(); m.fillStyle = '#000'; c.zones.forEach((z) => { if (z.k === 'water') { clip(m, [poly(z)]); m.fill(); } }); m.beginPath(); m.arc(...c.cup, CUP, 0, 7); m.fill();
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const bump = tex(paint.grain('#808080', ['#5a5a5a', '#a8a8a8'], 9000, 1, 2), { rx: w * 1.6, ry: h * 1.6, color: false });
    const mat = new THREE.MeshStandardMaterial({ map, alphaMap: new THREE.CanvasTexture(mk), alphaTest: 0.5, roughness: S.gloss ? 0.5 : 0.93, bumpMap: bump, bumpScale: 0.6, side: THREE.DoubleSide });
    if (S.gloss) { mat.emissive.set('#fff'); mat.emissiveMap = map; mat.emissiveIntensity = 0.22; }
    const grid = (gw, gh, gx, gy, lift) => { const q = new THREE.PlaneGeometry(gw, gh, Math.ceil(gw / 0.11), Math.ceil(gh / 0.11)), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + gx, y = p.getY(i) + gy; p.setXYZ(i, x, c.h(x, y) + lift, -y); } q.computeVertexNormals(); return q; };
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.world.add(this.mesh(grid(w, h, cx, cy, 0), mat, false, true));
    this.grid = grid;
    // Shiny ice, moving belts, whirlpools and water sit on top or below.
    for (const z of c.zones) {
      const p = poly(z);
      if (z.k === 'water') {
        const o = this.mesh(new THREE.ShapeGeometry(shapeOf(p), 30), this.waterMat(S), false, true); o.rotation.x = -Math.PI / 2; o.position.y = -0.15; this.world.add(o);
        this.world.add(this.mesh(this.skirt(p, 0, -0.4), new THREE.MeshStandardMaterial({ color: S.gloss ? '#2a1a66' : '#6d5a45', roughness: 0.9, side: THREE.DoubleSide }), false, true));
      } else if (z.k === 'ice' || z.k === 'boost' || z.k === 'vortex') {
        const bx = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))], gw = bx[1] - bx[0], gh = bx[3] - bx[2], ax = (bx[0] + bx[1]) / 2, ay = (bx[2] + bx[3]) / 2;
        if (z.k === 'ice') { const o = this.mesh(z.r ? new THREE.CircleGeometry(z.r, 44).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).translate(z.x, c.h(z.x, z.y) + 0.004, -z.y) : grid(gw, gh, ax, ay, 0.004), new THREE.MeshStandardMaterial({ color: S.slick[0], roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.3, envMapIntensity: 2.4, depthWrite: false }), false, false); this.world.add(o); }
        else if (z.k === 'boost') {
          const [bc, q] = canvas(128); q.strokeStyle = S.gloss ? '#24e0ff' : '#ffd23f'; q.lineWidth = 15; q.lineJoin = 'round'; for (const o of [0, 64]) { q.beginPath(); q.moveTo(o + 12, 18); q.lineTo(o + 44, 64); q.lineTo(o + 12, 110); q.stroke(); }
          const t = tex(bc); t.repeat.set(gw / 0.9, gh / 0.9); const dir = Math.sign(z.ax) || 1; if (dir < 0) t.repeat.x *= -1;
          this.world.add(this.mesh(grid(gw, gh, ax, ay, 0.005), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), false, false)); this.moving.push((tt) => { t.offset.x = (-tt * 1.1) % 1; });
        } else {
          const [vc, q] = canvas(512); q.translate(256, 256); for (let a = 0; a < 7; a++) { q.rotate(6.2832 / 7); for (let s = 0; s < 90; s++) { const u = s / 90, rr = 24 + u * 226, an = u * 3.4; q.fillStyle = `rgba(255,255,255,${0.42 * Math.sin(u * Math.PI)})`; q.beginPath(); q.arc(Math.cos(an) * rr, Math.sin(an) * rr, 3 + u * 9, 0, 7); q.fill(); } }
          const vg = new THREE.CircleGeometry(z.r - 0.02, 60, 0, 6.2832), rg = new THREE.RingGeometry(CUP + 0.02, z.r - 0.02, 60, 24); vg.dispose(); const pp = rg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); pp.setXYZ(i, x, c.h(z.x + x, z.y + y) + 0.006, -y); }
          for (const [color, op, sp] of [[S.water[0], 0.62, 0], ['#ffffff', 0.8, 0.9]]) { const o = this.mesh(rg.clone(), new THREE.MeshStandardMaterial({ color, map: sp ? tex(vc) : null, transparent: true, opacity: op, roughness: 0.12, envMapIntensity: 1.5, depthWrite: false }), false, true); o.position.set(z.x, sp ? 0.004 : 0, -z.y); this.world.add(o); if (sp) this.moving.push((t) => { o.rotation.y = t * sp; }); }
        }
      }
    }
  }
  // A curtain hanging from the ground line along a shape.
  skirt(p, top, bottom, open) {
    const v = []; p.forEach((a, i) => { if (open && !open.includes(i)) return; const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25)); for (let k = 0; k < n; k++) { const P = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], [ax, ay] = P(k / n), [bx, by] = P((k + 1) / n), ha = this.edgeH(ax, ay), hb = this.edgeH(bx, by); v.push(ax, ha + top, -ay, ax, bottom, -ay, bx, hb + top, -by, bx, hb + top, -by, ax, bottom, -ay, bx, bottom, -by); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  }
  edgeH(x, y) { return this.c.h(x, y); }
  curbs(S) {
    const c = this.c, pos = [], uv = [], glow = [];
    const top = 0.17, prof = [[0, -0.6], [0, top - 0.03], [0.03, top], [CURB - 0.03, top], [CURB, top - 0.03], [CURB, -0.6]], plen = [0, 0.5, 0.55, 0.7, 0.75, 1.3];
    c.floors.forEach((p, k) => {
      const s = Math.sign(area(p)), n = p.length, open = c.open?.[k] || [];
      const norm = (i) => { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l]; };
      const out = (i, side) => { const pi = (i - 1 + n) % n, n1 = norm(pi), n2 = norm(i); if (open.includes(pi) || open.includes(i)) return side ? n2 : n1; const d = 1 + n1[0] * n2[0] + n1[1] * n2[1], q = Math.max(0.35, d); return [(n1[0] + n2[0]) / q, (n1[1] + n2[1]) / q]; };
      p.forEach((a, i) => {
        if (open.includes(i)) return;
        const b = p[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), N = norm(i), o1 = out(i, 1), o2 = out((i + 1) % n, 0), steps = Math.max(1, Math.ceil(len / 0.22));
        const at = (u) => { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; return { x, y, h: c.h(x - N[0] * 0.05, y - N[1] * 0.05), ox: o1[0] + (o2[0] - o1[0]) * u, oy: o1[1] + (o2[1] - o1[1]) * u }; };
        for (let q = 0; q < steps; q++) { const A = at(q / steps), B = at((q + 1) / steps), P = (Z, j) => [Z.x + Z.ox * prof[j][0], prof[j][1] < 0 ? prof[j][1] : Z.h + prof[j][1], -(Z.y + Z.oy * prof[j][0])];
          for (let j = 0; j < prof.length - 1; j++) { const a0 = P(A, j), a1 = P(A, j + 1), b0 = P(B, j), b1 = P(B, j + 1), u0 = (len * q) / steps, u1 = (len * (q + 1)) / steps; const tri = s > 0 ? [a0, b0, a1, a1, b0, b1] : [a0, a1, b0, a1, b1, b0], uvs = s > 0 ? [[u0, plen[j]], [u1, plen[j]], [u0, plen[j + 1]], [u0, plen[j + 1]], [u1, plen[j]], [u1, plen[j + 1]]] : [[u0, plen[j]], [u0, plen[j + 1]], [u1, plen[j]], [u0, plen[j + 1]], [u1, plen[j + 1]], [u1, plen[j]]]; tri.forEach((v) => pos.push(...v)); uvs.forEach((v) => uv.push(...v)); }
          if (S.glow) glow.push([A, B]);
        }
      });
      if (open.length) this.world.add(this.mesh(this.skirt(p, 0, -0.5, open), new THREE.MeshStandardMaterial({ color: S.trim, roughness: 0.8, side: THREE.DoubleSide }), true, true));
      if (S.piles) { const parts = []; p.forEach((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = norm(i); for (let d = 0.2; d < l; d += 1.6) { const x = a[0] + ((b[0] - a[0]) * d) / l + N[0] * 0.24, y = a[1] + ((b[1] - a[1]) * d) / l + N[1] * 0.24; parts.push(part(cyl(0.085, 0.095, 1.35 + c.h(a[0], a[1]), 9), '#5c3c22', x, -0.45 + c.h(a[0], a[1]) / 2, -y), part(cyl(0.1, 0.1, 0.05, 9), '#d9c08d', x, 0.12 + c.h(a[0], a[1]), -y)); } }); this.world.add(this.mesh(join(parts))); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const map = tex(S.curb(), { rx: S.curbUV });
    this.world.add(this.mesh(g, new THREE.MeshStandardMaterial({ map, roughness: S.curbGloss ?? 0.75, side: THREE.DoubleSide, bumpMap: map, bumpScale: 1 })));
    if (S.glow) { const v = []; for (const [A, B] of glow) { const w0 = 0.06, w1 = 0.12, q = (Z, w) => [Z.x + Z.ox * w, Z.h + top + 0.004, -(Z.y + Z.oy * w)]; const [a, b, d, e] = [q(A, w0), q(B, w0), q(A, w1), q(B, w1)]; v.push(...a, ...b, ...d, ...d, ...b, ...e); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(S.glow[1]).multiplyScalar(1.7), side: THREE.DoubleSide }); this.world.add(this.mesh(q, m, false, false)); this.moving.push((t) => m.color.set(S.glow[0]).lerp(new THREE.Color(S.glow[1]), 0.5 + 0.5 * Math.sin(t * 0.8)).multiplyScalar(1.7)); }
  }
  cup(S) {
    const [x, y] = this.c.cup, h = this.c.h(x, y);
    const inside = new THREE.Mesh(new THREE.CylinderGeometry(CUP, CUP, 0.36, 30, 1, true), new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: 0.5, side: THREE.BackSide })), base = new THREE.Mesh(new THREE.CircleGeometry(CUP, 26), new THREE.MeshStandardMaterial({ color: '#23262b' }));
    inside.receiveShadow = true; this.put(inside, x, y, h - 0.18); this.put(base, x, y, h - 0.35); base.rotation.x = -Math.PI / 2;
    const rim = this.mesh(new THREE.TorusGeometry(CUP + 0.008, 0.014, 8, 36), S.gloss ? this.glowMat('#fff', 1.4) : new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.3 }), false); this.put(rim, x, y, h + 0.004); rim.rotation.x = Math.PI / 2;
    const f = this.flag = new THREE.Group(); f.add(this.mesh(join([part(cyl(0.017, 0.017, 1.9, 10), '#f7f7f4', 0, 0.62, 0), part(ball(0.035, 10, 8), '#ffd23f', 0, 1.59, 0)])));
    const g = new THREE.PlaneGeometry(0.62, 0.36, 12, 4); g.translate(0.33, 1.36, 0); const cloth = this.mesh(g, new THREE.MeshStandardMaterial({ color: S.flag, side: THREE.DoubleSide, roughness: 0.8, ...(S.gloss ? { emissive: S.flag, emissiveIntensity: 0.7 } : {}) }), true, false); f.add(cloth);
    this.moving.push((t) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, Math.sin(u * 9 - t * 5) * 0.075 * u); } p.needsUpdate = true; g.computeVertexNormals(); });
    this.put(f, x, y, h);
  }

  /* ---------- Obstacles ---------- */
  obstacles(S) {
    const c = this.c, H = (x, y) => c.h(x, y);
    // Low walls in the middle of a hole
    if (c.walls?.length) { const tall = c.id === 'castle'; const ps = []; for (const [ax, ay, bx, by, e] of c.walls) { const l = Math.hypot(bx - ax, by - ay), h = tall ? 0.62 : 0.3, a = Math.atan2(by - ay, bx - ax); ps.push(part(box(l + 0.16, h + 0.4, 0.16), e ? S.flag : S.wall, (ax + bx) / 2, h / 2 - 0.2 + H((ax + bx) / 2, (ay + by) / 2), -(ay + by) / 2, { ry: a }), part(box(l + 0.2, 0.05, 0.2), e ? '#fff8e8' : S.trim, (ax + bx) / 2, h + 0.02 + H((ax + bx) / 2, (ay + by) / 2), -(ay + by) / 2, { ry: a })); if (tall) for (let d = 0.12; d < l; d += 0.34) ps.push(part(box(0.18, 0.16, 0.2), S.wall, ax + ((bx - ax) * d) / l, h + 0.12, -(ay + ((by - ay) * d) / l), { ry: a })); } if (tall) for (const [x, y] of [[-1.7, 6], [1.7, 6], [-1.7, 9.6], [1.7, 9.6]]) ps.push(part(cyl(0.3, 0.33, 1.25), S.wall, x, 0.6, -y), part(cone(0.4, 0.62), S.trim, x, 1.53, -y)); this.world.add(this.mesh(join(ps))); }
    const gates = c.movers.filter((m) => m.k === 'gate');
    // Solid blocks, dressed to suit the look
    for (const b of c.blocks || []) {
      const h = gates.length ? 0.66 : 0.62, w = b.w * 2, d = b.d * 2, y0 = H(b.x, b.y), ps = [], r = rng((b.x + 9) * 91);
      if (gates.length) ps.push(part(box(w, h + 0.4, d), S.wall, 0, h / 2 - 0.2, 0));
      else if (S.block === 'hedge') { ps.push(part(box(w - 0.1, h, d - 0.1), '#33702f', 0, h / 2, 0)); for (let i = 0; i < w * d * 26 + 24; i++) { const x = (r() - 0.5) * (w - 0.12), z = (r() - 0.5) * (d - 0.12), e = r() < 0.4; ps.push(part(lump(0.11, i, 0.3, 1), r() < 0.5 ? '#3d8238' : '#2f6a2d', e ? x : Math.sign(x) * (w / 2 - 0.09), e ? h : r() * h, z), ...(r() < 0.18 ? [part(ball(0.04, 6, 5), r() < 0.5 ? '#ff7ba9' : '#fff', x, h + 0.1, z)] : [])); } }
      else if (S.block === 'books') { let y = 0; while (y < h) { const t = 0.12 + r() * 0.07, k = ['#8c2f39', '#2f5d62', '#c98b2b', '#3b4a7a', '#4b6b3c'][(r() * 5) | 0]; ps.push(part(box(w - 0.04, t - 0.03, d - 0.05), '#efe5cc', 0, y + t / 2, 0), part(box(w, 0.018, d), k, 0, y + 0.009, 0), part(box(w, 0.018, d), k, 0, y + t - 0.009, 0), part(box(0.03, t, d), k, -w / 2 + 0.015, y + t / 2, 0)); y += t; } }
      else if (S.block === 'ice') { const nx = Math.max(1, Math.round(w / 0.5)), nz = Math.max(1, Math.round(d / 0.5)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) ps.push(part(box(w / nx - 0.02, h - r() * 0.14, d / nz - 0.02), ['#a9d6f7', '#8cc4ee', '#c4e6fb'][(r() * 3) | 0], (i + 0.5) * (w / nx) - w / 2, h / 2 - 0.05, (k + 0.5) * (d / nz) - d / 2)); }
      else if (S.block === 'neon') ps.push(part(box(w, h, d), '#1b1838', 0, h / 2, 0));
      else { const nx = Math.max(1, Math.round(w / 0.55)), nz = Math.max(1, Math.round(d / 0.55)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const cw = w / nx, cd = d / nz, x = (i + 0.5) * cw - w / 2, z = (k + 0.5) * cd - d / 2; ps.push(part(box(cw - 0.03, h - 0.04, cd - 0.03), '#a87c4a', x, h / 2, z), part(box(cw, 0.07, cd), '#7d5830', x, 0.05, z), part(box(cw, 0.07, cd), '#7d5830', x, h - 0.05, z)); } }
      this.put(this.mesh(join(ps)), b.x, b.y, y0);
      if (S.block === 'neon' && !gates.length) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(box(w + 0.01, h, d + 0.01)), new THREE.LineBasicMaterial({ color: S.glow[0] })); this.put(e, b.x, b.y, y0 + h / 2); }
    }
    for (const m of gates) this.mill(S, m);
    for (const p of c.posts) this.post(S, p, H(p.x, p.y));
    for (const m of c.movers) {
      if (m.k === 'slide' || m.k === 'pop') {
        const g = (m.k === 'slide' ? S.slide : S.pop)(), o = this.mesh(g, S.gloss ? this.glowing : this.painted), s = m.k === 'slide' ? Math.max(m.w, m.d) / 0.27 : m.r / 0.26; this.put(o, m.x, m.y, 0, 0, s);
        if (m.k === 'pop') { const hole = new THREE.Mesh(new THREE.CircleGeometry(m.r * 1.02, 30), new THREE.MeshStandardMaterial({ color: '#15120f', roughness: 1 })), rim = this.mesh(ring(m.r * 1.06, 0.035), S.gloss ? this.glowMat(S.glow[1], 1.3) : new THREE.MeshStandardMaterial({ color: S.trim, roughness: 0.6 }), false); this.put(hole, m.x, m.y, H(m.x, m.y) + 0.006); hole.rotation.x = -Math.PI / 2; this.put(rim, m.x, m.y, H(m.x, m.y) + 0.004); rim.rotation.x = Math.PI / 2; this.moving.push((t) => { const u = moverAt(m, t).up; o.position.y = H(m.x, m.y) - (1 - u) * 1.35 * s; o.visible = u > 0.03; o.rotation.y = Math.sin(t * 1.4 + m.x) * 0.35; }); }
        else { const track = this.mesh(box(Math.abs(m.ax) * 2 + 0.14, 0.008, Math.abs(m.ay) * 2 + 0.14), new THREE.MeshStandardMaterial({ color: S.trim, roughness: 0.6 }), false); this.put(track, m.x, m.y, H(m.x, m.y) + 0.005); this.moving.push((t) => { const q = moverAt(m, t); o.position.set(q.x, H(q.x, q.y) + Math.abs(Math.sin(t * 9)) * 0.03, -q.y); const want = m.ax ? (q.vx > 0 ? 0.7 : -0.7) : 0; o.rotation.y += (want - o.rotation.y) * 0.1; }); }
      } else if (m.k === 'spin') {
        const hub = this.mesh(join([part(cyl(0.15, 0.2, 0.42), S.trim, 0, 0.2, 0), part(ball(0.13), S.flag, 0, 0.46, 0), ...(m.len > 2 ? [part(cyl(0.045, 0.045, 1.1, 10), '#e8d9a8', 0, 0.95, 0), ...Array.from({ length: 12 }, (_, i) => part(new THREE.ConeGeometry(0.85, 0.42, 3, 1, false, (i / 12) * 6.2832, 6.2832 / 12), i % 2 ? S.flag : '#fff8e8', 0, 1.6, 0)), part(ball(0.07), '#ffd23f', 0, 1.85, 0)] : [])])), g = new THREE.Group(), ps = [];
        for (let i = 0; i < m.arms; i++) { const a = (i * 2 * Math.PI) / m.arms; for (let k = 0; k < 6; k++) ps.push(part(cyl(0.085, 0.085, m.len / 6), k % 2 ? '#fff8e8' : S.flag, Math.cos(a) * m.len * ((k + 0.5) / 6), 0.14, -Math.sin(a) * m.len * ((k + 0.5) / 6), { rz: Math.PI / 2, ry: a })); ps.push(part(ball(0.12), S.trim, Math.cos(a) * m.len, 0.14, -Math.sin(a) * m.len)); }
        g.add(this.mesh(join(ps))); g.add(hub); this.put(g, m.x, m.y, H(m.x, m.y)); this.moving.push((t) => { g.rotation.y = moverAt(m, t).a; }); if (m.len > 2) this.tall.push(hub);
      }
    }
    for (const l of c.loops || []) {
      const rr = l.r + R, n = 72, mid = (l.x0 + l.x1) / 2, half = (l.x1 - l.x0) / 2, h0 = H(mid, l.y - 0.2), at = (a, side) => V(mid + (l.shift * a) / 6.2832 + side * half, l.y + rr * Math.sin(a), h0 + rr * (1 - Math.cos(a)));
      const pos = [], slats = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, [p, q, s, u] = [at(a, -1), at(a, 1), at(b, -1), at(b, 1)]; for (const v of [p, q, s, s, q, u]) pos.push(v.x, v.y, v.z); if (i % 3 === 0) { const m = at(a, 0); slats.push(part(box(half * 2, 0.035, 0.07), i % 6 ? S.flag : '#fff8e8', m.x, m.y, m.z, { rx: a })); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      this.world.add(this.mesh(g, new THREE.MeshPhysicalMaterial({ color: S.gloss ? S.glow[1] : '#e9f4ff', transparent: true, opacity: 0.3, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }), false, false), this.mesh(join(slats), S.gloss ? this.glowing : this.painted));
      const rail = S.gloss ? this.glowMat(S.glow[0], 1.8) : new THREE.MeshStandardMaterial({ color: S.trim, roughness: 0.35, metalness: 0.3 });
      for (const s of [-1, 1]) { const curve = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * 6.2832, p = at(a, s * 1.06); p.y += Math.cos(a) * 0.09; p.z += Math.sin(a) * 0.09; return p; })); this.world.add(this.mesh(new THREE.TubeGeometry(curve, 110, 0.04, 8), rail)); }
      const legs = []; for (const s of [-1, 1]) { const x = s < 0 ? l.x0 - 0.42 : l.x1 + l.shift + 0.42; legs.push(part(cyl(0.055, 0.075, rr * 2 + 0.75, 12), S.wall, x, h0 + rr - 0.1, -l.y), part(ball(0.1), '#ffd23f', x, h0 + rr * 2 + 0.32, -l.y)); } legs.push(part(cyl(0.035, 0.035, l.shift + 1.9, 10), S.wall, mid + l.shift / 2, h0 + rr * 2 + 0.16, -l.y, { rz: Math.PI / 2 }));
      this.world.add(this.mesh(join(legs)));
    }
    for (const l of c.launch || []) {
      if (l.k === 'cannon') {
        const a = Math.atan2(l.to[0] - l.x, l.to[1] - l.y), g = new THREE.Group(), iron = S.gloss ? '#3a3566' : '#30343c';
        const barrel = this.mesh(join([part(cyl(0.27, 0.33, 1.15, 26), iron, 0, 0, 0), part(ring(0.3, 0.045), S.trim, 0, 0.52, 0, { rx: Math.PI / 2 }), part(ring(0.33, 0.04), S.trim, 0, -0.2, 0, { rx: Math.PI / 2 }), part(cyl(0.22, 0.22, 0.02, 24), '#07080a', 0, 0.583, 0)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55 })); barrel.rotation.x = -0.85; barrel.position.set(0, 0.62, -0.42); g.add(barrel);
        g.add(this.mesh(join([-1, 1].flatMap((s) => [part(box(0.12, 0.42, 0.9), S.wall, s * 0.36, 0.24, -0.28), part(cyl(0.27, 0.27, 0.1, 22), S.trim, s * 0.47, 0.25, -0.3, { rz: Math.PI / 2 }), part(cyl(0.07, 0.07, 0.14, 12), '#e8d9a8', s * 0.47, 0.25, -0.3, { rz: Math.PI / 2 })]))));
        const hole = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), new THREE.MeshBasicMaterial({ color: '#08080a' })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.012; g.add(hole);
        this.put(g, l.x, l.y, H(l.x, l.y), -a); l.kick = 0; this.moving.push((t, dt) => { l.kick = Math.max(0, (l.kick || 0) - dt * 2.5); barrel.position.z = -0.42 + l.kick * 0.22; });
        const p = this.mesh(ring(0.42, 0.03), S.gloss ? this.glowMat(S.glow[1], 1.4) : new THREE.MeshStandardMaterial({ color: S.flag }), false); this.put(p, l.to[0], l.to[1], H(...l.to) + 0.012); p.rotation.x = Math.PI / 2;
      } else if (l.k === 'tunnel') {
        const arch = (x, y, ry) => { const col = l.col || S.trim, g = this.mesh(join([part(new THREE.TorusGeometry(0.36, 0.1, 10, 20, Math.PI), col, 0, 0.06, 0), ...[-1, 1].map((s) => part(cyl(0.1, 0.1, 0.12), col, s * 0.36, 0.03, 0)), part(new THREE.CircleGeometry(0.33, 24, 0, Math.PI), '#050507', 0, 0.06, -0.015)])); this.put(g, x, y, H(x, y), ry); };
        if (l.pit) { // a hole in the floor
          const pit = new THREE.Mesh(new THREE.RingGeometry(0.001, l.r, 32, 6), new THREE.MeshBasicMaterial({ color: '#08080a' })), rim = this.mesh(ring(l.r + 0.03, 0.035), S.gloss ? this.glowMat(l.col, 1.3) : new THREE.MeshStandardMaterial({ color: l.col, roughness: 0.4 }), false);
          const q = pit.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, H(l.x + q.getX(i), l.y + q.getY(i)) + 0.012);
          this.put(pit, l.x, l.y, 0); pit.rotation.x = -Math.PI / 2; this.put(rim, l.x, l.y, H(l.x, l.y) + 0.01); rim.rotation.x = Math.PI / 2;
        } else arch(l.x, l.y + 0.26, 0); arch(l.to[0] - l.dir[0] * 0.3, l.to[1] - l.dir[1] * 0.3, Math.atan2(l.dir[0], -l.dir[1]));
      }
    }
  }
  post(S, p, h) {
    const s = p.r / 0.3;
    if (p.e > 1) { const [a, b] = S.bump, o = this.mesh(join([part(cyl(0.27, 0.3, 0.2, 28), b, 0, 0.1, 0), part(ring(0.27, 0.05), a, 0, 0.15, 0, { rx: Math.PI / 2 }), part(ball(0.24, 22, 12), a, 0, 0.22, 0, { sy: 0.6 }), part(ball(0.09), b, 0, 0.36, 0, { sy: 0.5 })]), S.gloss ? this.glowing : this.painted); this.put(o, p.x, p.y, h, 0, s); p.kick = 0; this.moving.push((t, dt) => { p.kick = Math.max(0, (p.kick || 0) - dt * 4); o.scale.setScalar(s * (1 + 0.22 * p.kick)); }); return; }
    const g = {
      pot: () => join([part(cyl(0.3, 0.22, 0.34, 24), '#b9623e', 0, 0.17, 0), part(ring(0.29, 0.035), '#c9714b', 0, 0.33, 0, { rx: Math.PI / 2 }), part(cyl(0.27, 0.27, 0.02), '#4a3222', 0, 0.34, 0), ...[model.flowers(3), model.flowers(8)].map((q, i) => { q.translate(i ? 0.05 : -0.05, 0.33, 0); q.scale(0.95, 1, 0.95); return q; })]),
      barrel: () => { const q = model.barrel(); q.scale(1.26, 1.2, 1.26); return q; },
      snowball: () => { const q = model.snowman(); q.scale(0.86, 0.72, 0.86); return q; },
      neon: () => join([part(cyl(0.3, 0.3, 0.16), '#1b1838', 0, 0.08, 0), part(ring(0.29, 0.03), '#24e0ff', 0, 0.16, 0, { rx: Math.PI / 2 }), part(new THREE.OctahedronGeometry(0.24), '#ff3db8', 0, 0.45, 0)]),
      globe: () => { const q = model.globe(); q.scale(0.88, 0.8, 0.88); return q; },
    }[S.post]();
    this.put(this.mesh(g, S.post === 'neon' ? this.glowing : this.painted), p.x, p.y, h, p.x * 3, s);
  }
  // A turning wheel over a doorway. Whole buildings get a mill tower on top.
  mill(S, m) {
    const c = this.c, near = (c.blocks || []).filter((b) => Math.abs(b.y - m.y) < 1.6), big = near.length > 0, g = new THREE.Group(), h0 = c.h(m.x, m.y), len = big ? 1.25 : 0.72, hub = len + 0.12, ps = [];
    if (big) {
      const x0 = Math.min(...near.map((b) => b.x - b.w)), x1 = Math.max(...near.map((b) => b.x + b.w)), d = near[0].d * 2, zc = -(near[0].y - m.y), w = Math.min(1.9, x1 - x0);
      ps.push(part(box(x1 - x0, 0.12, d), S.wall, (x0 + x1) / 2 - m.x, 0.68, zc), part(box(x1 - x0 + 0.16, 0.08, d + 0.16), S.trim, (x0 + x1) / 2 - m.x, 0.76, zc), part(cyl(0.52 * w / 1.9 + 0.1, 0.78 * w / 1.9, 1.2, 8), S.wall, 0, 1.36, zc), part(cone(0.78 * w / 1.9 + 0.08, 0.72, 8), S.trim, 0, 2.3, zc), part(ball(0.06), '#ffd23f', 0, 2.68, zc), ...[[-0.2, 1.72], [0.2, 1.72]].map(([x, y]) => part(box(0.16, 0.22, 0.03), '#ffe9a8', x, y, zc + 0.5 * w / 1.9 + 0.1)), part(cyl(0.05, 0.05, Math.abs(zc) , 10), '#5b4632', 0, hub, zc / 2, { rx: Math.PI / 2 }));
    } else ps.push(...[-1, 1].map((s) => part(box(0.09, hub + 0.14, 0.12), S.trim, s * (m.half + 0.03), (hub + 0.14) / 2, -0.1)), part(box(m.half * 2 + 0.24, 0.1, 0.14), S.trim, 0, hub + 0.14, -0.1));
    const body = this.mesh(join(ps), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, transparent: true })); g.add(body); this.tall.push(body);
    const bl = []; for (let i = 0; i < m.arms; i++) { const a = (i * 2 * Math.PI) / m.arms, X = (r) => Math.sin(a) * r, Y = (r) => -Math.cos(a) * r; bl.push(part(box(0.05, len, 0.035), S.trim, X(len / 2), Y(len / 2), 0, { rz: a }), part(box(big ? 0.34 : 0.26, len * 0.62, 0.018), i % 2 ? S.bladeCloth : S.blade, X(len * 0.66), Y(len * 0.66), 0.012, { rz: a })); for (const k of [0.4, 0.6, 0.8, 0.96]) bl.push(part(box(big ? 0.36 : 0.28, 0.022, 0.03), S.trim, X(len * k), Y(len * k), 0.018, { rz: a })); }
    bl.push(part(cyl(0.09, 0.09, 0.09, 14), '#ffd23f', 0, 0, 0.03, { rx: Math.PI / 2 }));
    const wheel = this.mesh(join(bl), S.gloss ? this.glowing : this.painted); wheel.position.set(0, hub, 0.06); g.add(wheel); this.put(g, m.x, m.y, h0); this.moving.push((t) => { wheel.rotation.z = moverAt(m, t).a; });
  }

  /* ---------- Scenery ---------- */
  scatter(S, seed) {
    const { x0, x1, y0, y1 } = this.b, r = rng(seed * 7919 + 13), c = this.c;
    const far = (x, y) => { let d = 99; for (const p of c.floors) { if (inPoly(p, x, y)) return -1; p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy)); }); } return d; };
    for (const [make, count, near, most, size, island, neon] of S.scatter) {
      const kinds = make.length ? [0, 1, 2].map((k) => make(seed + k * 11)) : [make()], spots = kinds.map(() => []);
      for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
        let x, y, h = this.groundH ? 0 : -9;
        if (island) { const q = this.islets[(r() * this.islets.length) | 0], a = r() * 6.28, d = Math.sqrt(r()) * q[2]; x = q[0] + Math.cos(a) * d; y = q[1] + Math.sin(a) * d * 0.8; h = q[3] - (d / q[2]) ** 2 * 0.16; } else { x = x0 - most + r() * (x1 - x0 + most * 2); y = y0 - most * 0.4 + r() * (y1 - y0 + most * 1.4); h = this.groundH ? this.groundH(x, y) : -0.62; }
        const d = far(x, y); if (d < near + 0.2 || d > most + 2) continue;
        if (y < y0 + 1.5 && size > 1.02 && Math.abs(x - c.start[0]) < 3.2) continue; // keep the view from the tee clear
        spots[(r() * kinds.length) | 0].push([x, y, h, r() * 6.28, size * (0.78 + r() * 0.44)]); i++;
      }
      kinds.forEach((g, k) => { if (!spots[k].length) { g.dispose(); return; } const o = new THREE.InstancedMesh(g, neon ? this.glowing : this.painted, spots[k].length), m = new THREE.Matrix4(), q = new THREE.Quaternion(); spots[k].forEach(([x, y, h, a, s], i) => { q.setFromEuler(new THREE.Euler(0, make === model.snowman || make === model.gnome ? (a - 3.14) * 0.25 : a, 0)); o.setMatrixAt(i, m.compose(new THREE.Vector3(x, h, -y), q, new THREE.Vector3(s, s, s))); }); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.world.add(o); });
    }
    if (S.lamps) { const spot = [[x0 - 0.7, y0 + 3], [x1 + 0.7, (y0 + y1) / 2], [x0 - 0.7, y1 - 1.5]]; for (const [x, y] of spot) { if (far(x, y) < 0.3) continue; this.put(this.mesh(model.lamp('#ffd98a')), x, y, -0.42); this.put(new THREE.Mesh(box(0.21, 0.27, 0.21), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(1.7) })), x, y, 1.4); const l = new THREE.PointLight(S.lamps, 9, 7, 1.7); l.position.set(x, 1.5, -y); this.scene.add(l); } }
    if (S.snow) { const n = 700, p = new Float32Array(n * 3), q = rng(77); for (let i = 0; i < n; i++) p.set([x0 - 6 + q() * (x1 - x0 + 12), q() * 7, -(y0 - 4 + q() * (y1 - y0 + 10))], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: 0.045, transparent: true, opacity: 0.85 })); this.world.add(o); this.moving.push((t, dt) => { for (let i = 0; i < n; i++) { p[i * 3 + 1] -= dt * (0.45 + (i % 5) * 0.09); p[i * 3] += Math.sin(t + i) * dt * 0.12; if (p[i * 3 + 1] < -0.3) p[i * 3 + 1] = 6.8; } g.attributes.position.needsUpdate = true; }); }
  }
  room(S) {
    const { x0, x1, y0, y1 } = this.b, L = x0 - 5, Rr = x1 + 5, B = y1 + 5, F = y0 - 6, wallH = 6.5;
    const map = S.gloss ? paint.grain('#120d2e', ['#1a1440', '#0c081f']) : paint.planks('#5b3820', '#38200f', '#7a4e2c', 2);
    const mk = (w, x, y, ry) => { const o = this.mesh(new THREE.PlaneGeometry(w, wallH), new THREE.MeshStandardMaterial({ map: tex(map, { rx: w / 3, ry: 2 }), roughness: 0.85 }), false, true); this.put(o, x, y, wallH / 2 - 0.42, ry); };
    mk(Rr - L, (L + Rr) / 2, B, 0); mk(B - F, L, (B + F) / 2, Math.PI / 2); mk(B - F, Rr, (B + F) / 2, -Math.PI / 2); mk(Rr - L, (L + Rr) / 2, F, Math.PI);
    const row = (n, at, make, mat) => { for (let i = 0; i < n; i++) { const [x, y, a] = at(i); this.put(this.mesh(make(i), mat, false, true), x, y, -0.42, a, 1); } };
    if (S.gloss) {
      const cs = ['#3a1d78', '#7a1d5e', '#1d4d7a', '#5e2a18'], ss = ['#24e0ff', '#ff3db8', '#7dff5c', '#ffe14a'], cab = (i) => model.cabinet(cs[i % 4], ss[(i * 3) % 4]), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = max(vec3(0.0), vColor.rgb - 0.32) * 0.95;'); };
      const nb = Math.floor((Rr - L - 1) / 1.2), nl = Math.floor((B - F - 2) / 1.2); row(nb, (i) => [L + 1 + i * 1.2, B - 0.5, 0], cab, m); row(nl, (i) => [L + 0.5, F + 1.5 + i * 1.2, Math.PI / 2], (i) => cab(i + 1), m); row(nl, (i) => [Rr - 0.5, F + 1.5 + i * 1.2, -Math.PI / 2], (i) => cab(i + 2), m);
      for (const [y, c] of [[3.1, S.glow[0]], [3.5, S.glow[1]]]) for (const [w, x, z, ry] of [[Rr - L, (L + Rr) / 2, B - 0.06, 0], [B - F, L + 0.06, (B + F) / 2, Math.PI / 2], [B - F, Rr - 0.06, (B + F) / 2, Math.PI / 2]]) this.put(new THREE.Mesh(box(w, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) })), x, z, y, ry);
      const [cv, g] = canvas(1024, 256); g.font = '900 190px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowBlur = 46; g.shadowColor = S.glow[0]; g.lineWidth = 9; g.strokeStyle = '#ffd6f2'; for (let i = 0; i < 3; i++) g.strokeText('PUTT', 512, 132); const t = tex(cv); this.put(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: t, transparent: true })), (x0 + x1) / 2, B - 0.12, 4.5);
    } else {
      const shelf = (i) => model.shelf(i * 5 + 3), nb = Math.floor((Rr - L) / 2.7), nl = Math.floor((B - F) / 2.7); row(nb, (i) => [(L + Rr) / 2 + (i - (nb - 1) / 2) * 2.7, B - 0.35, 0], shelf); row(nl, (i) => [L + 0.35, (B + F) / 2 + (i - (nl - 1) / 2) * 2.7, Math.PI / 2], shelf); row(nl, (i) => [Rr - 0.35, (B + F) / 2 + (i - (nl - 1) / 2) * 2.7, -Math.PI / 2], shelf);
      for (const [x, y] of [[x0 - 1.6, y0 + 3.5], [x1 + 1.6, y1 - 2.5]]) { this.put(this.mesh(join([part(cyl(0.16, 0.2, 0.05), '#b08a3a', 0, 0.02, 0), part(cyl(0.022, 0.022, 1.9, 10), '#b08a3a', 0, 0.95, 0)])), x, y, -0.42); this.put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.42, 26, 1, true), new THREE.MeshStandardMaterial({ color: '#f3dcae', emissive: '#ffbf66', emissiveIntensity: 0.9, side: THREE.DoubleSide })), x, y, 1.65); const l = new THREE.PointLight('#ffc67d', 15, 9, 1.6); l.position.set(x, 1.5, -y); this.scene.add(l); }
    }
  }

  /* ---------- Balls, aiming, camera ---------- */
  // art = a self-contained picture (SVG text) of the player's look.
  ball(id, art, name, mine) {
    let b = this.balls.get(id);
    if (b) return b;
    const [cv, g] = canvas(1024, 512); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512); const t = tex(cv);
    const img = new Image(); img.onload = () => { g.drawImage(img, 0, 0, 1024, 512); t.needsUpdate = true; }; img.src = `data:image/svg+xml,${encodeURIComponent(art)}`;
    const o = this.mesh(new THREE.SphereGeometry(R, 36, 24), new THREE.MeshPhysicalMaterial({ map: t, bumpMap: this.dim, bumpScale: 1.4, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, ...(mine ? {} : { transparent: true, opacity: 0.92 }) }));
    this.world.add(o); b = { o, x: null, y: null }; this.balls.set(id, b);
    if (!mine) { const [lc, q] = canvas(256, 64); q.font = '700 30px "Plus Jakarta Sans", sans-serif'; const w = Math.min(240, q.measureText(name).width + 30); q.fillStyle = 'rgba(16,18,26,.72)'; q.beginPath(); q.roundRect(128 - w / 2, 8, w, 46, 23); q.fill(); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(name, 128, 32, 220); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(lc), depthTest: false, transparent: true })); s.scale.set(0.95, 0.24, 1); this.world.add(s); b.tag = s; }
    return b;
  }
  moveBall(id, x, y, z, drop = 0) {
    const b = this.balls.get(id); if (!b) return;
    const h = (z ?? this.c.h(x, y)) + R - drop;
    if (b.x != null) { const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy); if (d > 1e-5 && d < 1) b.o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy / d, 0, -dx / d).negate(), -d / R)); }
    b.x = x; b.y = y; b.o.position.set(x, h, -y); if (b.tag) b.tag.position.set(x, h + 0.36, -y);
  }
  showBall(id, on) { const b = this.balls.get(id); if (b) { b.o.visible = on; if (b.tag) b.tag.visible = on; } }
  // A streak behind a fast ball. Call every frame with its spot and speed.
  trail(x, y, z, speed) {
    if (!this.streak || this.streak.world !== this.world) {
      const geo = new THREE.SphereGeometry(R * 0.92, 10, 8), dots = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.7 * (1 - i / 22) ** 1.5, depthWrite: false })); m.visible = false; m.scale.setScalar(1 - i / 30); this.world.add(m); return m; });
      this.streak = { world: this.world, dots, path: [] };
    }
    const { dots, path } = this.streak;
    if (speed > 6) { const l = path[0]; if (l && Math.hypot(l[0] - x, l[1] - y) > 3) path.length = 0; path.unshift([x, y, (z ?? this.c.h(x, y)) + R]); if (path.length > 9) path.pop(); } else if (path.length) path.pop();
    dots.forEach((d, i) => { const at = ((i + 1) / dots.length) * (path.length - 1), k = Math.floor(at), a = path[k], b = path[k + 1]; d.visible = Boolean(a && b); if (!d.visible) return; const u = at - k; d.position.set(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u, -(a[1] + (b[1] - a[1]) * u)); });
  }
  makeAim() {
    const g = new THREE.Group(), geo = new THREE.CircleGeometry(0.05, 14), dots = []; geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 32; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthTest: false, opacity: 0.95 })); m.renderOrder = 5; dots.push(m); g.add(m); }
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.125, 0.155, 34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85, depthTest: false })); halo.renderOrder = 5;
    const end = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthTest: false })); end.renderOrder = 5; g.add(end);
    g.visible = false; this.world.add(g, halo); halo.visible = false; return { g, dots, halo, end };
  }
  // On Easy the dots run exactly as far as this shot rolls on flat turf, ending
  // in a ring, and stop early at a wall. On Normal they are a short line that is
  // always the same length, and on Pro a single dot: direction, not distance. Hills, sand and ice change the real roll.
  drawAim(ball, dir, power, roll, aim) {
    const reach = aim === 'full' ? roll : aim === 'dot' ? 0.4 : 1.35;
    const { g, dots, end } = this.aim; g.visible = power > 0; if (!g.visible) return;
    const color = new THREE.Color().setHSL(0.33 * (1 - power), 0.95, 0.56), gap = aim === 'dot' ? 0.3 : Math.max(0.17, reach / 32); let open = true;
    const spot = (d) => [ball.x + dir[0] * d, ball.y + dir[1] * d];
    dots.forEach((d, i) => { const far = (i + 1) * gap, [x, y] = spot(far); open = open && onFloor(this.c, x, y); d.visible = open && far > 0.16 && far < reach - 0.08; if (!d.visible) return; d.position.set(x, this.c.h(x, y) + 0.02, -y); d.material.color.copy(color); d.scale.setScalar(0.62 + 0.16 * Math.min(3, far / 3)); });
    const [ex, ey] = spot(reach); end.visible = aim === 'full' && open && onFloor(this.c, ex, ey); if (end.visible) { end.position.set(ex, this.c.h(ex, ey) + 0.02, -ey); end.material.color.copy(color); }
  }
  // A bit of confetti or splash where something happened.
  burst(x, y, h, colors, n = 60, up = 3.2) {
    const p = new Float32Array(n * 3), cs = new Float32Array(n * 3), v = [], q = new THREE.Color(); for (let i = 0; i < n; i++) { p.set([x, h, -y], i * 3); q.set(colors[i % colors.length]); cs.set([q.r, q.g, q.b], i * 3); const a = Math.random() * 6.28, s = 0.3 + Math.random() * 1.3; v.push([Math.cos(a) * s, up * (0.5 + Math.random() * 0.6), Math.sin(a) * s]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); const m = new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true }), o = new THREE.Points(g, m); this.world.add(o); let life = 0;
    const tick = (t, dt) => { life += dt; for (let i = 0; i < n; i++) { v[i][1] -= 6.5 * dt; for (let k = 0; k < 3; k++) p[i * 3 + k] += v[i][k] * dt; } g.attributes.position.needsUpdate = true; m.opacity = Math.max(0, 1 - life / 1.5); if (life > 1.5) { this.world.remove(o); g.dispose(); m.dispose(); this.moving.splice(this.moving.indexOf(tick), 1); } }; this.moving.push(tick);
  }
  // eye/target in map terms: { x, y, h }
  look(eye, at) { this.cam.position.set(eye.x, eye.h, -eye.y); this.cam.lookAt(at.x, at.h, -at.y); }
  // From a spot on screen (-1..1) to a point on the map at height h.
  pick(nx, ny, h) { const o = this.cam.position, d = new THREE.Vector3(nx, ny, 0.5).unproject(this.cam).sub(o); const k = (h - o.y) / d.y; return k > 0 && k < 80 ? [o.x + d.x * k, -(o.z + d.z * k)] : null; }
  project(x, y, h) { const v = V(x, y, h).project(this.cam); return [v.x, v.y]; }
  frame(t, dt, focus) {
    for (const f of [...this.moving]) f(t, dt);
    for (const n of this.waters || []) { n.offset.set(t * 0.013, t * 0.021); }
    if (focus) { // see through a mill or canopy that hides the ball
      const cam = this.cam.position, to = V(focus.x, focus.y, 0.2), p = new THREE.Vector3(); for (const o of this.tall) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); p.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); const seg = to.clone().sub(cam), u = Math.max(0, Math.min(1, p.clone().sub(cam).dot(seg) / seg.lengthSq())), d = cam.clone().addScaledVector(seg, u).distanceTo(p), hide = u > 0.02 && u < 0.99 && d < o.geometry.boundingSphere.radius * 0.72; if (o.material === this.painted) continue; o.material.opacity += ((hide ? 0.22 : 1) - o.material.opacity) * 0.14; o.material.depthWrite = o.material.opacity > 0.9; }
      const fd = Math.hypot(focus.x - this.c.cup[0], focus.y - this.c.cup[1]), lift = fd < 1.3 ? 1 : 0; this.flag.position.y += ((this.c.h(...this.c.cup) + lift * 1.1) - this.flag.position.y) * 0.08;
    }
    this.renderer.render(this.scene, this.cam);
  }
}
