// Spin & Snag (was Pass the Hand): the deck, the treasure card art and the scoring.
// Everything here is pure (no database), so every phone can score live.

export const ROUNDS = 3;
export const MAX_SEATS = 10;
export const handSizeFor = (n) => ({ 2: 10, 3: 9, 4: 8, 5: 7 }[n] || 6);

export const GEM_COLORS = [
  { id: 'teal', name: 'Teal', hex: '#3fd0c2' },
  { id: 'ruby', name: 'Ruby', hex: '#e0566b' },
  { id: 'amber', name: 'Amber', hex: '#f0b43c' },
  { id: 'violet', name: 'Violet', hex: '#a688f0' },
];
const gemHex = (v) => GEM_COLORS.find((g) => g.id === v)?.hex || '#fff';

// Points for a set of 1, 2, 3 or 4 different gem colors.
export const GEM_SET = [0, 1, 3, 7, 12];
export const MAP_PAIR = 7;
export const CHEST_OPEN = 8;
export const CHEST_LOCKED = -2;
export const SPARE_KEY = 1;
export const LANTERN_MAX = 6;
export const CROWN_FIRST = 9;
export const CROWN_SECOND = 4;

// The kinds, in the order your cabinet shows them.
export const KINDS = {
  gem: { name: 'Gem', rule: `Sets of different colors score ${GEM_SET.slice(1).join(' · ')}` },
  map: { name: 'Map half', rule: `West + East = ${MAP_PAIR}` },
  chest: { name: 'Chest', rule: `${CHEST_OPEN} with a key, ${CHEST_LOCKED} without` },
  key: { name: 'Key', rule: `Opens one chest. Spare key ${SPARE_KEY}` },
  coin: { name: 'Coin', rule: 'Worth its number' },
  lantern: { name: 'Lantern', rule: `1 per other kind you have, up to ${LANTERN_MAX}` },
  mirror: { name: 'Mirror', rule: 'Copies any gem or map half' },
  crown: { name: 'Crown', rule: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}` },
};
export const KIND_ORDER = Object.keys(KINDS);

// 70 cards. A fresh shuffled deck is used each round.
export function buildDeck(round) {
  const cards = [];
  const add = (k, v, n) => { for (let i = 0; i < n; i++) cards.push({ k, ...(v != null ? { v } : {}) }); };
  for (const g of GEM_COLORS) add('gem', g.id, 4);
  add('coin', 1, 4); add('coin', 2, 5); add('coin', 3, 3);
  add('map', 'W', 5); add('map', 'E', 5);
  add('key', null, 7); add('chest', null, 7);
  add('crown', null, 8);
  add('mirror', null, 4);
  add('lantern', null, 6);
  return cards.map((c, i) => ({ id: `r${round}c${i}`, ...c }));
}

export function cardName(c) {
  if (c.k === 'gem') return `${GEM_COLORS.find((g) => g.id === c.v)?.name || ''} gem`;
  if (c.k === 'map') return c.v === 'W' ? 'Map, west half' : 'Map, east half';
  if (c.k === 'coin') return `Coin, ${c.v}`;
  return KINDS[c.k]?.name || c.k;
}

/* ---------- Scoring ---------- */

function gemPoints(counts) {
  const c = [...counts];
  let pts = 0;
  const sets = [];
  for (;;) {
    const have = c.filter((x) => x > 0).length;
    if (!have) break;
    pts += GEM_SET[have];
    sets.push(have);
    for (let i = 0; i < c.length; i++) if (c[i] > 0) c[i]--;
  }
  return { pts, sets };
}

// Score one round's cabinet. Mirrors are placed wherever they score most.
export function scoreCabinet(cards = []) {
  const n = (k) => cards.filter((c) => c.k === k).length;
  const gems = GEM_COLORS.map((g) => cards.filter((c) => c.k === 'gem' && c.v === g.id).length);
  let W = cards.filter((c) => c.k === 'map' && c.v === 'W').length;
  let E = cards.filter((c) => c.k === 'map' && c.v === 'E').length;
  const mirrors = n('mirror');

  // Try every way to place the mirrors (6 choices each, at most a handful of mirrors).
  let best = null;
  const opts = mirrors > 0 ? 6 ** Math.min(mirrors, 5) : 1;
  for (let m = 0; m < opts; m++) {
    const g = [...gems];
    const wild = []; // what each mirror stood in for
    let w = W; let e = E;
    let x = m;
    for (let i = 0; i < Math.min(mirrors, 5); i++) {
      const o = x % 6; x = Math.floor(x / 6);
      if (o < 4) { g[o]++; wild.push({ k: 'gem', v: GEM_COLORS[o].id }); } else if (o === 4) { w++; wild.push({ k: 'map', v: 'W' }); } else { e++; wild.push({ k: 'map', v: 'E' }); }
    }
    const gp = gemPoints(g);
    const pairs = Math.min(w, e);
    const total = gp.pts + pairs * MAP_PAIR;
    if (!best || total > best.total) best = { total, gem: gp, pairs, lone: Math.abs(w - e), wild };
  }

  const keys = n('key');
  const chests = n('chest');
  const opened = Math.min(keys, chests);
  const chestPts = opened * CHEST_OPEN + (chests - opened) * CHEST_LOCKED + (keys - opened) * SPARE_KEY;
  const coinPts = cards.filter((c) => c.k === 'coin').reduce((s, c) => s + (Number(c.v) || 0), 0);
  const kinds = new Set(cards.map((c) => c.k).filter((k) => k !== 'lantern')).size;
  const lanternEach = Math.min(kinds, LANTERN_MAX);
  const lanternPts = n('lantern') * lanternEach;

  const parts = {
    gems: best.gem.pts,
    maps: best.pairs * MAP_PAIR,
    chests: chestPts,
    coins: coinPts,
    lanterns: lanternPts,
  };
  return {
    ...parts,
    total: Object.values(parts).reduce((a, b) => a + b, 0),
    gemSets: best.gem.sets,
    mapPairs: best.pairs, loneHalves: best.lone, wild: best.wild,
    opened, locked: chests - opened, spareKeys: keys - opened,
    lanternEach, crowns: n('crown'),
  };
}

// End of game: most crowns +9, second most +4. Ties share (rounded down).
export function crownBonus(crowns) {
  const out = {};
  const entries = Object.entries(crowns).filter(([, c]) => c > 0);
  for (const [u] of Object.entries(crowns)) out[u] = 0;
  if (!entries.length) return out;
  const vals = [...new Set(entries.map(([, c]) => c))].sort((a, b) => b - a);
  const first = entries.filter(([, c]) => c === vals[0]);
  if (first.length > 1) {
    const each = Math.floor((CROWN_FIRST + CROWN_SECOND) / first.length);
    for (const [u] of first) out[u] = each;
    return out;
  }
  out[first[0][0]] = CROWN_FIRST;
  if (vals.length > 1) {
    const second = entries.filter(([, c]) => c === vals[1]);
    const each = Math.floor(CROWN_SECOND / second.length);
    for (const [u] of second) out[u] = each;
  }
  return out;
}

/* ---------- Card art (line glyphs, 48x48) ---------- */

const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
export function glyph(c) {
  switch (c.k) {
    case 'gem': return `<svg viewBox="0 0 48 48" style="color:${gemHex(c.v)}" ${S}><path d="M14 10h20l8 10-18 20L6 20z" fill="currentColor" fill-opacity=".22"/><path d="M6 20h36M18 10l-4 10 10 20 10-20-4-10M14 20l10-10 10 10"/></svg>`;
    case 'coin': return `<svg viewBox="0 0 48 48" style="color:#f0c75e" ${S}><circle cx="24" cy="24" r="16" fill="currentColor" fill-opacity=".16"/><circle cx="24" cy="24" r="12" stroke-dasharray="2 3" opacity=".7"/><text x="24" y="30.5" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="18" font-weight="700" fill="currentColor" stroke="none">${esc1(c.v)}</text></svg>`;
    case 'map': return c.v === 'W'
      ? `<svg viewBox="0 0 48 48" style="color:#e9d9b4" ${S}><path d="M8 12l10-4 10 4v28l-10-4-10 4z" fill="currentColor" fill-opacity=".14"/><path d="M18 8v28"/><path d="M28 12h12M28 40h12" stroke-dasharray="2 3"/><path d="M11 30c3-1 4-5 8-6s5 2 9 0" stroke-dasharray="2.5 2.5"/></svg>`
      : `<svg viewBox="0 0 48 48" style="color:#e9d9b4" ${S}><path d="M20 12l10-4 10 4v28l-10-4-10 4z" fill="currentColor" fill-opacity=".14"/><path d="M30 8v28"/><path d="M8 12h12M8 40h12" stroke-dasharray="2 3"/><path d="M20 24c4 2 6-3 10-2s3 6 6 4"/><path d="M34 28l3 3m0-3l-3 3" stroke-width="2.4"/></svg>`;
    case 'key': return `<svg viewBox="0 0 48 48" style="color:#e2b65c" ${S}><circle cx="15" cy="24" r="7" fill="currentColor" fill-opacity=".16"/><circle cx="15" cy="24" r="2.5"/><path d="M22 24h20M36 24v6M41 24v4"/></svg>`;
    case 'chest': return `<svg viewBox="0 0 48 48" style="color:#d79a5e" ${S}><path d="M8 20c0-6 4-9 16-9s16 3 16 9" fill="currentColor" fill-opacity=".14"/><rect x="8" y="20" width="32" height="18" rx="2" fill="currentColor" fill-opacity=".1"/><path d="M8 26h32"/><rect x="21" y="23" width="6" height="7" rx="1.5"/></svg>`;
    case 'crown': return `<svg viewBox="0 0 48 48" style="color:#f2c94c" ${S}><path d="M8 34l-2-20 10 8 8-12 8 12 10-8-2 20z" fill="currentColor" fill-opacity=".2"/><path d="M9 39h30"/><circle cx="24" cy="27" r="2"/></svg>`;
    case 'mirror': return `<svg viewBox="0 0 48 48" style="color:#c9d4e0" ${S}><ellipse cx="24" cy="20" rx="11" ry="14" fill="currentColor" fill-opacity=".14"/><path d="M24 34v8M18 42h12"/><path d="M19 14c1.5-2.5 3.5-3.5 6-3.5M18 19l4-4" opacity=".7"/></svg>`;
    case 'lantern': return `<svg viewBox="0 0 48 48" style="color:#ffcf7a" ${S}><path d="M20 6h8M24 6v4"/><path d="M16 14h16l-2 24H18z" fill="currentColor" fill-opacity=".14"/><path d="M14 14h20M14 38h20"/><path d="M24 22c3 3 3 6 0 9-3-3-3-6 0-9z" fill="currentColor" fill-opacity=".6"/></svg>`;
    default: return '';
  }
}
const esc1 = (s) => String(s ?? '').replace(/[^0-9]/g, '');

