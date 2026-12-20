// Lay of the Land: the tile set and all the rules that don't need the network.
// Pure functions only, so they can be tested in node.
//
// Every tile is drawn in a 100 x 100 box with north at the top. Each edge has
// three "ports", numbered clockwise from the north-west corner:
//   N: 0 1 2   E: 3 4 5   S: 6 7 8   W: 9 10 11
// A town edge uses all three ports of that edge. A road edge uses the middle
// port, with meadow on both sides. A meadow edge uses all three for meadow.
// A tile's features list which ports they touch, so features join up across
// tiles when ports meet: N port i meets the neighbour's S port (2 - i), and so on.
// Rotating a tile a quarter turn clockwise moves port p to (p + 3) % 12.

export const PAWNS = 7;

// Town outlines, drawn for the north edge and turned with `r` (quarter turns).
const CAP = 'M0 0H100C80 34 20 34 0 0Z';
const BAND = 'M0 0C22 28 78 28 100 0V100C78 72 22 72 0 100Z';
const CORNER = 'M0 0H100Q50 50 0 100Z';
const THREE = 'M0 0H100V100C76 66 24 66 0 100Z';
const FULL = 'M0 0H100V100H0Z';

const R_NS = 'M50 0V100';
const R_WE = 'M0 50H100';
const R_WS = 'M0 50C32 50 50 68 50 100';
const R_ES = 'M100 50C68 50 50 68 50 100';
const STUB = { n: 'M50 0V40', e: 'M100 50H60', s: 'M50 100V60', w: 'M0 50H40' };

// k: town | road | abbey | meadow. p: ports. a: where a pawn stands.
// adj (meadows only): which towns on this tile the meadow touches, by feature index.
export const TILES = {
  A: { n: 2, roads: ['M50 100V66'], abbey: true, feats: [
    { k: 'abbey', a: [50, 47] }, { k: 'road', p: [7], a: [50, 86] }, { k: 'meadow', p: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11], a: [18, 20] }] },
  B: { n: 4, abbey: true, feats: [
    { k: 'abbey', a: [50, 47] }, { k: 'meadow', p: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], a: [18, 20] }] },
  C: { n: 1, towns: [[FULL, 0]], shield: [74, 26], feats: [
    { k: 'town', p: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], a: [44, 54], shield: 1 }] },
  D: { n: 4, towns: [[CAP, 0]], roads: [R_WE], feats: [
    { k: 'town', p: [0, 1, 2], a: [50, 12] }, { k: 'road', p: [4, 10], a: [30, 50] },
    { k: 'meadow', p: [3, 11], a: [80, 34], adj: [0] }, { k: 'meadow', p: [5, 6, 7, 8, 9], a: [50, 78] }] },
  E: { n: 5, towns: [[CAP, 0]], feats: [
    { k: 'town', p: [0, 1, 2], a: [50, 12] }, { k: 'meadow', p: [3, 4, 5, 6, 7, 8, 9, 10, 11], a: [50, 64], adj: [0] }] },
  F: { n: 2, towns: [[BAND, 1]], shield: [50, 66], feats: [
    { k: 'town', p: [3, 4, 5, 9, 10, 11], a: [50, 44], shield: 1 },
    { k: 'meadow', p: [0, 1, 2], a: [50, 7], adj: [0] }, { k: 'meadow', p: [6, 7, 8], a: [50, 93], adj: [0] }] },
  G: { n: 1, towns: [[BAND, 1]], feats: [
    { k: 'town', p: [3, 4, 5, 9, 10, 11], a: [50, 50] },
    { k: 'meadow', p: [0, 1, 2], a: [50, 7], adj: [0] }, { k: 'meadow', p: [6, 7, 8], a: [50, 93], adj: [0] }] },
  H: { n: 3, towns: [[CAP, 1], [CAP, 3]], feats: [
    { k: 'town', p: [3, 4, 5], a: [88, 50] }, { k: 'town', p: [9, 10, 11], a: [12, 50] },
    { k: 'meadow', p: [0, 1, 2, 6, 7, 8], a: [50, 50], adj: [0, 1] }] },
  I: { n: 2, towns: [[CAP, 0], [CAP, 1]], feats: [
    { k: 'town', p: [0, 1, 2], a: [40, 11] }, { k: 'town', p: [3, 4, 5], a: [89, 60] },
    { k: 'meadow', p: [6, 7, 8, 9, 10, 11], a: [38, 64], adj: [0, 1] }] },
  J: { n: 3, towns: [[CAP, 0]], roads: [R_ES], feats: [
    { k: 'town', p: [0, 1, 2], a: [50, 12] }, { k: 'road', p: [4, 7], a: [62, 63] },
    { k: 'meadow', p: [3, 8, 9, 10, 11], a: [26, 56], adj: [0] }, { k: 'meadow', p: [5, 6], a: [86, 86] }] },
  K: { n: 3, towns: [[CAP, 0]], roads: [R_WS], feats: [
    { k: 'town', p: [0, 1, 2], a: [50, 12] }, { k: 'road', p: [10, 7], a: [38, 63] },
    { k: 'meadow', p: [11, 3, 4, 5, 6], a: [74, 56], adj: [0] }, { k: 'meadow', p: [8, 9], a: [14, 86] }] },
  L: { n: 3, towns: [[CAP, 0]], roads: [STUB.e, STUB.s, STUB.w], village: true, feats: [
    { k: 'town', p: [0, 1, 2], a: [50, 12] },
    { k: 'road', p: [4], a: [82, 50] }, { k: 'road', p: [7], a: [50, 84] }, { k: 'road', p: [10], a: [18, 50] },
    { k: 'meadow', p: [11, 3], a: [24, 34], adj: [0] }, { k: 'meadow', p: [5, 6], a: [80, 80] }, { k: 'meadow', p: [8, 9], a: [20, 80] }] },
  M: { n: 2, towns: [[CORNER, 0]], shield: [30, 13], feats: [
    { k: 'town', p: [0, 1, 2, 9, 10, 11], a: [22, 30], shield: 1 }, { k: 'meadow', p: [3, 4, 5, 6, 7, 8], a: [70, 70], adj: [0] }] },
  N: { n: 3, towns: [[CORNER, 0]], feats: [
    { k: 'town', p: [0, 1, 2, 9, 10, 11], a: [26, 26] }, { k: 'meadow', p: [3, 4, 5, 6, 7, 8], a: [70, 70], adj: [0] }] },
  O: { n: 2, towns: [[CORNER, 0]], roads: [R_ES], shield: [30, 13], feats: [
    { k: 'town', p: [0, 1, 2, 9, 10, 11], a: [22, 30], shield: 1 }, { k: 'road', p: [4, 7], a: [62, 63] },
    { k: 'meadow', p: [3, 8], a: [44, 82], adj: [0] }, { k: 'meadow', p: [5, 6], a: [86, 86] }] },
  P: { n: 3, towns: [[CORNER, 0]], roads: [R_ES], feats: [
    { k: 'town', p: [0, 1, 2, 9, 10, 11], a: [26, 26] }, { k: 'road', p: [4, 7], a: [62, 63] },
    { k: 'meadow', p: [3, 8], a: [44, 82], adj: [0] }, { k: 'meadow', p: [5, 6], a: [86, 86] }] },
  Q: { n: 1, towns: [[THREE, 0]], shield: [76, 22], feats: [
    { k: 'town', p: [0, 1, 2, 3, 4, 5, 9, 10, 11], a: [44, 40], shield: 1 }, { k: 'meadow', p: [6, 7, 8], a: [50, 90], adj: [0] }] },
  R: { n: 3, towns: [[THREE, 0]], feats: [
    { k: 'town', p: [0, 1, 2, 3, 4, 5, 9, 10, 11], a: [50, 40] }, { k: 'meadow', p: [6, 7, 8], a: [50, 90], adj: [0] }] },
  S: { n: 2, towns: [[THREE, 0]], roads: ['M50 100V72'], shield: [76, 22], feats: [
    { k: 'town', p: [0, 1, 2, 3, 4, 5, 9, 10, 11], a: [44, 40], shield: 1 }, { k: 'road', p: [7], a: [50, 88] },
    { k: 'meadow', p: [6], a: [80, 92], adj: [0] }, { k: 'meadow', p: [8], a: [20, 92], adj: [0] }] },
  T: { n: 1, towns: [[THREE, 0]], roads: ['M50 100V72'], feats: [
    { k: 'town', p: [0, 1, 2, 3, 4, 5, 9, 10, 11], a: [50, 40] }, { k: 'road', p: [7], a: [50, 88] },
    { k: 'meadow', p: [6], a: [80, 92], adj: [0] }, { k: 'meadow', p: [8], a: [20, 92], adj: [0] }] },
  U: { n: 8, roads: [R_NS], feats: [
    { k: 'road', p: [1, 7], a: [50, 50] }, { k: 'meadow', p: [2, 3, 4, 5, 6], a: [78, 50] }, { k: 'meadow', p: [8, 9, 10, 11, 0], a: [22, 50] }] },
  V: { n: 9, roads: [R_WS], feats: [
    { k: 'road', p: [10, 7], a: [38, 63] }, { k: 'meadow', p: [11, 0, 1, 2, 3, 4, 5, 6], a: [70, 34] }, { k: 'meadow', p: [8, 9], a: [14, 86] }] },
  W: { n: 4, roads: [STUB.e, STUB.s, STUB.w], village: true, feats: [
    { k: 'road', p: [4], a: [82, 50] }, { k: 'road', p: [7], a: [50, 84] }, { k: 'road', p: [10], a: [18, 50] },
    { k: 'meadow', p: [11, 0, 1, 2, 3], a: [50, 18] }, { k: 'meadow', p: [5, 6], a: [80, 80] }, { k: 'meadow', p: [8, 9], a: [20, 80] }] },
  X: { n: 1, roads: [STUB.n, STUB.e, STUB.s, STUB.w], village: true, feats: [
    { k: 'road', p: [1], a: [50, 16] }, { k: 'road', p: [4], a: [84, 50] }, { k: 'road', p: [7], a: [50, 84] }, { k: 'road', p: [10], a: [16, 50] },
    { k: 'meadow', p: [2, 3], a: [80, 20] }, { k: 'meadow', p: [5, 6], a: [80, 80] }, { k: 'meadow', p: [8, 9], a: [20, 80] }, { k: 'meadow', p: [11, 0], a: [20, 20] }] },
};
export const START_TILE = 'D';

export const KIND_NAME = { town: 'Town', road: 'Road', abbey: 'Abbey', meadow: 'Meadow' };

// The bag: every tile except the one already on the table at the start.
export function buildBag() {
  const bag = [];
  for (const [id, t] of Object.entries(TILES)) for (let i = 0; i < t.n; i++) bag.push(id);
  bag.splice(bag.indexOf(START_TILE), 1);
  return bag;
}

/* ---------- Geometry ---------- */

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
export const key = (x, y) => `${x},${y}`;
export const unkey = (k) => k.split(',').map(Number);
const rotPort = (p, r) => (p + 3 * r) % 12;

// Kind of each edge (N E S W) after rotating: the middle port's feature.
export function edges(type, r) {
  const out = ['meadow', 'meadow', 'meadow', 'meadow'];
  for (const f of TILES[type].feats) for (const p of f.p || []) if (p % 3 === 1) out[(rotPort(p, r) - 1) / 3] = f.k;
  return out;
}

// Turn a point in the 100 x 100 box by r quarter turns clockwise.
export const rotPoint = ([x, y], r) => {
  let px = x, py = y;
  for (let i = 0; i < r; i++) [px, py] = [100 - py, px];
  return [px, py];
};

export function fits(board, type, x, y, r) {
  if (board[key(x, y)]) return false;
  const mine = edges(type, r);
  let touches = false;
  for (let d = 0; d < 4; d++) {
    const n = board[key(x + DIRS[d][0], y + DIRS[d][1])];
    if (!n) continue;
    touches = true;
    if (edges(n.t, n.r)[(d + 2) % 4] !== mine[d]) return false;
  }
  return touches;
}

// Every empty spot next to the land, with the turns that fit there.
export function spots(board, type) {
  const seen = new Set();
  const out = [];
  for (const k of Object.keys(board)) {
    const [x, y] = unkey(k);
    for (const [dx, dy] of DIRS) {
      const nk = key(x + dx, y + dy);
      if (seen.has(nk) || board[nk]) continue;
      seen.add(nk);
      const rs = [0, 1, 2, 3].filter((r) => fits(board, type, x + dx, y + dy, r));
      if (rs.length) out.push({ x: x + dx, y: y + dy, rs });
    }
  }
  return out;
}
export const canPlaceAnywhere = (board, type) => spots(board, type).length > 0;

/* ---------- Features across the whole board ---------- */

// Joins every feature to the ones it touches on neighbouring tiles.
// Returns groups: { id, k, nodes: [{key, fi}], tiles: Set, shields, open, pawns: {uid: n}, adjTowns: Set }
export function analyse(board) {
  const parent = {};
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const portOwner = {}; // `${key}:${rotatedPort}` -> node id
  for (const [k, t] of Object.entries(board)) {
    TILES[t.t].feats.forEach((f, fi) => {
      const id = `${k}#${fi}`;
      parent[id] = id;
      for (const p of f.p || []) portOwner[`${k}:${rotPort(p, t.r)}`] = id;
    });
  }
  const open = {};
  for (const [k, t] of Object.entries(board)) {
    const [x, y] = unkey(k);
    TILES[t.t].feats.forEach((f, fi) => {
      const id = `${k}#${fi}`;
      for (const p0 of f.p || []) {
        const p = rotPort(p0, t.r);
        const d = Math.floor(p / 3);
        const nk = key(x + DIRS[d][0], y + DIRS[d][1]);
        if (!board[nk]) { open[id] = (open[id] || 0) + 1; continue; }
        const op = ((d + 2) % 4) * 3 + (2 - (p % 3));
        const other = portOwner[`${nk}:${op}`];
        if (other) join(id, other);
      }
    });
  }
  const groups = {};
  for (const [k, t] of Object.entries(board)) {
    const [x, y] = unkey(k);
    TILES[t.t].feats.forEach((f, fi) => {
      const id = `${k}#${fi}`;
      const g = (groups[find(id)] ??= { id: find(id), k: f.k, nodes: [], tiles: new Set(), shields: 0, open: 0, pawns: {}, adjTowns: new Set() });
      g.nodes.push({ key: k, fi });
      g.tiles.add(k);
      if (f.shield) g.shields += 1;
      g.open += open[id] || 0;
      const who = t.m?.[fi];
      if (who) g.pawns[who] = (g.pawns[who] || 0) + 1;
      if (f.k === 'abbey') {
        let around = 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && board[key(x + dx, y + dy)]) around++;
        g.around = around;
        g.open = 8 - around;
      }
    });
  }
  // Meadows remember which town groups they border (for end scoring).
  for (const g of Object.values(groups)) {
    if (g.k !== 'meadow') continue;
    for (const { key: k, fi } of g.nodes) {
      for (const ti of TILES[board[k].t].feats[fi].adj || []) g.adjTowns.add(find(`${k}#${ti}`));
    }
  }
  const nodeGroup = (k, fi) => groups[find(`${k}#${fi}`)];
  return { groups, nodeGroup };
}

export const isComplete = (g) => g.k !== 'meadow' && g.open === 0;

// Points a finished (or, at the end, unfinished) feature is worth.
export function worth(g, groups, end) {
  if (g.k === 'town') return isComplete(g) ? 2 * g.tiles.size + 2 * g.shields : g.tiles.size + g.shields;
  if (g.k === 'road') return g.tiles.size;
  if (g.k === 'abbey') return 1 + (g.around || 0);
  if (g.k === 'meadow') return 3 * [...g.adjTowns].filter((id) => groups[id] && isComplete(groups[id])).length;
  return 0;
}

// Who wins a feature: everyone tied for the most pawns on it.
export function owners(g) {
  const counts = Object.values(g.pawns);
  if (!counts.length) return [];
  const most = Math.max(...counts);
  return Object.keys(g.pawns).filter((u) => g.pawns[u] === most);
}

// Can a pawn go on feature fi of the tile just placed at k?
export function pawnSpots(board, k) {
  const { nodeGroup } = analyse(board);
  return TILES[board[k].t].feats.map((f, fi) => Object.keys(nodeGroup(k, fi).pawns).length === 0);
}

/* ---------- Placing a tile ---------- */

// Places the tile (and pawn), scores what it finished, returns pawns.
// Returns { board, score: {uid: pts}, returned: {uid: n}, events: [...] } or null if not allowed.
export function place(boardIn, type, x, y, r, fi, uid, opts = {}) {
  if (!fits(boardIn, type, x, y, r)) return null;
  const board = { ...boardIn };
  const k = key(x, y);
  board[k] = { t: type, r };
  if (fi != null) {
    if (!(opts.pawnsLeft > 0)) return null;
    const f = TILES[type].feats[fi];
    if (!f || (f.k === 'meadow' && opts.meadows === false)) return null;
    if (!pawnSpots(board, k)[fi]) return null;
    board[k] = { t: type, r, m: { [fi]: uid } };
  }
  const { groups } = analyse(board);
  const score = {};
  const returned = {};
  const events = [];
  // Features this tile could have finished: its own, plus abbeys around it.
  const touched = new Set();
  for (const g of Object.values(groups)) {
    if (g.k === 'abbey') {
      const [ax, ay] = unkey(g.nodes[0].key);
      if (Math.abs(ax - x) <= 1 && Math.abs(ay - y) <= 1) touched.add(g.id);
    } else if (g.tiles.has(k)) touched.add(g.id);
  }
  for (const id of touched) {
    const g = groups[id];
    if (!isComplete(g)) continue;
    const pts = worth(g, groups, false);
    const win = owners(g);
    for (const u of win) score[u] = (score[u] || 0) + pts;
    // Every pawn on it goes home, winners or not.
    for (const { key: nk, fi: nfi } of g.nodes) {
      const who = board[nk].m?.[nfi];
      if (!who) continue;
      returned[who] = (returned[who] || 0) + 1;
      const m = { ...board[nk].m };
      delete m[nfi];
      board[nk] = { ...board[nk], m: Object.keys(m).length ? m : undefined };
      if (!board[nk].m) delete board[nk].m;
    }
    events.push({ k: g.k, pts, win, size: g.tiles.size });
  }
  return { board, score, returned, events };
}

// End of the game: everything still unfinished, plus meadows.
export function finalScore(board, opts = {}) {
  const { groups } = analyse(board);
  const score = {};
  const lines = [];
  for (const g of Object.values(groups)) {
    if (isComplete(g)) continue; // already scored during play
    if (g.k === 'meadow' && opts.meadows === false) continue;
    const win = owners(g);
    if (!win.length) continue;
    const pts = worth(g, groups, true);
    if (!pts) continue;
    for (const u of win) score[u] = (score[u] || 0) + pts;
    lines.push({ k: g.k, pts, win, size: g.tiles.size });
  }
  return { score, lines };
}
