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

/* ---------- The rule menu ---------- */

// Every kind of card has three ways to score (a, b, c). Each game shuffles a
// fresh mix (the "menu"), so games don't all play the same. 'a' everywhere is
// the classic game. The key always follows the chest's rule.
export const MENU_SLOTS = ['gem', 'map', 'chest', 'coin', 'lantern', 'mirror', 'crown'];
export const CLASSIC_MENU = Object.fromEntries(MENU_SLOTS.map((k) => [k, 'a']));
// A random mix with at least two twists, so a shuffled game always feels new.
export function randomMenu(rand = Math.random) {
  for (;;) {
    const m = Object.fromEntries(MENU_SLOTS.map((k) => [k, 'abc'[Math.floor(rand() * 3)]]));
    if (Object.values(m).filter((v) => v !== 'a').length >= 2) return m;
  }
}
export const menuOf = (room) => ({ ...CLASSIC_MENU, ...(room?.menu || {}) });

/* ---------- Scoring ---------- */

const TRI = [0, 1, 3, 6, 10, 15];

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

const GEM_RULES = {
  a: (g) => gemPoints(g).pts, // sets of different colors: 1, 3, 7, 12
  b: (g) => g.reduce((s, n) => s + Math.floor(n / 4) * 10 + TRI[n % 4], 0), // same color: 1, 3, 6, 10
  c: (g) => { const t = g.reduce((a, b) => a + b, 0); const m = Math.max(0, ...g); return 3 * m + (t - m); }, // favorite color 3 each, rest 1
};
const MAP_RULES = {
  a: (w, e) => Math.min(w, e) * MAP_PAIR,
  b: (w, e) => { const p = Math.min(w, e); return 2 * p * (p + 1); }, // 4, then 8, then 12...
  c: (w, e) => Math.min(w, e) * 9 - 2 * Math.abs(w - e), // pair 9, lone half -2
};
const CHEST_RULES = {
  a: (ch, k) => { const o = Math.min(ch, k); return { pts: o * CHEST_OPEN + (ch - o) * CHEST_LOCKED + (k - o) * SPARE_KEY, locked: ch - o }; },
  b: (ch, k) => { const o = Math.min(ch, k); return { pts: (o ? 12 + (o - 1) * 6 : 0) - 3 * (ch - o), locked: ch - o }; },
  c: (ch, k) => ({ pts: ch * 2 * Math.min(k, 4), locked: 0 }), // each chest 2 per key you hold, up to 8
};
const COIN_RULES = {
  a: () => 0,
  b: (byV) => 4 * Math.min(byV[1], byV[2], byV[3]), // +4 for each 1-2-3 run
  c: (byV) => 5 * (Math.floor(byV[1] / 3) + Math.floor(byV[2] / 3) + Math.floor(byV[3] / 3)), // +5 per three of a number
};
const LANTERN_RULES = {
  a: (L, x) => L * Math.min(x.kinds, LANTERN_MAX),
  b: (L) => (L <= 5 ? TRI[L] : 15 + (L - 5) * 5),
  c: (L, x) => L * Math.min(2 * x.gems, 8),
};
// What a mirror can stand in for, by rule. 'b' doesn't stand in: it triples the next coin.
const MIRROR_OPTS = { a: ['g0', 'g1', 'g2', 'g3', 'W', 'E'], b: [], c: ['chest', 'key'] };

// Score one round's cabinet under a menu. Mirrors go wherever they score most.
export function scoreCabinet(cards = [], menu = CLASSIC_MENU) {
  const m = { ...CLASSIC_MENU, ...menu };
  const n = (k) => cards.filter((c) => c.k === k).length;
  const gems0 = GEM_COLORS.map((g) => cards.filter((c) => c.k === 'gem' && c.v === g.id).length);
  const W0 = cards.filter((c) => c.k === 'map' && c.v === 'W').length;
  const E0 = cards.filter((c) => c.k === 'map' && c.v === 'E').length;
  const mirrors = n('mirror');
  const lanterns = n('lantern');
  const kinds = new Set(cards.map((c) => c.k).filter((k) => k !== 'lantern')).size;

  // Coins, in the order they were snagged. A waiting 'b' mirror triples the next coin.
  const byV = { 1: 0, 2: 0, 3: 0 };
  let coinPts = 0;
  let waiting = 0;
  for (const c of cards) {
    if (c.k === 'mirror' && m.mirror === 'b') waiting++;
    if (c.k !== 'coin') continue;
    const v = Number(c.v) || 0;
    byV[v] = (byV[v] || 0) + 1;
    if (waiting) { coinPts += v * 3; waiting--; } else coinPts += v;
  }
  coinPts += COIN_RULES[m.coin](byV);

  const opts = MIRROR_OPTS[m.mirror];
  const used = opts.length ? Math.min(mirrors, 5) : 0;
  let best = null;
  for (let x = 0; x < (used ? opts.length ** used : 1); x++) {
    const g = [...gems0];
    let w = W0; let e = E0; let ch = n('chest'); let k = n('key');
    let y = x;
    for (let i = 0; i < used; i++) {
      const o = opts[y % opts.length]; y = Math.floor(y / opts.length);
      if (o[0] === 'g') g[Number(o[1])]++; else if (o === 'W') w++; else if (o === 'E') e++; else if (o === 'chest') ch++; else k++;
    }
    const chest = CHEST_RULES[m.chest](ch, k);
    const parts = {
      gems: GEM_RULES[m.gem](g),
      maps: MAP_RULES[m.map](w, e),
      chests: chest.pts,
      lanterns: LANTERN_RULES[m.lantern](lanterns, { kinds, gems: g.reduce((a, b) => a + b, 0) }),
    };
    const sum = parts.gems + parts.maps + parts.chests + parts.lanterns;
    if (!best || sum > best.sum) best = { sum, parts, locked: chest.locked };
  }
  const parts = { ...best.parts, coins: coinPts };
  return {
    gems: parts.gems, maps: parts.maps, chests: parts.chests, coins: parts.coins, lanterns: parts.lanterns,
    total: parts.gems + parts.maps + parts.chests + parts.coins + parts.lanterns,
    locked: best.locked, crowns: n('crown'),
  };
}

// End of game crown payout, by rule.
//   a: most +9, second +4 (ties share, rounded down)
//   b: most +6, fewest -6 (ties share the bonus; if everyone ties, nothing)
//   c: every crown is worth 3
export function crownBonus(crowns, menu = CLASSIC_MENU) {
  const rule = { ...CLASSIC_MENU, ...menu }.crown;
  const out = {};
  for (const u of Object.keys(crowns)) out[u] = 0;
  const all = Object.entries(crowns);
  if (rule === 'c') { for (const [u, c] of all) out[u] = 3 * (c || 0); return out; }
  if (rule === 'b') {
    const vals = all.map(([, c]) => c || 0);
    const hi = Math.max(...vals); const lo = Math.min(...vals);
    if (!all.length || hi === lo) return out;
    const top = all.filter(([, c]) => (c || 0) === hi);
    const bottom = all.filter(([, c]) => (c || 0) === lo);
    for (const [u] of top) out[u] = Math.floor(6 / top.length);
    for (const [u] of bottom) out[u] = -6;
    return out;
  }
  const entries = all.filter(([, c]) => c > 0);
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

