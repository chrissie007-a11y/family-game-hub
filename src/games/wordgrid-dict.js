// The word list and the board tools for Word Grid.
//
// Words come from ENABLE (Enhanced North American Benchmark Lexicon), the
// public-domain list that word apps use in place of the official Scrabble
// lists (those are licensed and can't be put on a public site). It is
// close to the North American tournament list. A handful of slurs were
// taken out, as the official list did in 2020. The file lives in
// public/words/enable.txt (3 to 17 letters, sorted) and is only fetched
// when someone opens a Word Grid table.

let words = null;      // sorted array, lowercase
let wordSet = null;
let loading = null;

export const dictReady = () => !!wordSet;

export function loadDict() {
  if (wordSet) return Promise.resolve();
  if (!loading) {
    loading = fetch(`${import.meta.env.BASE_URL}words/enable.txt`)
      .then((r) => { if (!r.ok) throw new Error(`word list ${r.status}`); return r.text(); })
      .then((txt) => {
        words = txt.split('\n').map((w) => w.trim()).filter(Boolean);
        wordSet = new Set(words);
      })
      .catch((e) => { loading = null; throw e; });
  }
  return loading;
}

export const isWord = (w) => !!wordSet && wordSet.has(w.toLowerCase());

// True when some word starts with this prefix (binary search on the sorted list).
function hasPrefix(p) {
  let lo = 0, hi = words.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (words[mid] < p) lo = mid + 1; else hi = mid; }
  return lo < words.length && words[lo].startsWith(p);
}

/* ---------- Board ---------- */

// Tiles are strings: one letter, or 'Qu' (counts as two letters).
export const neighbors = (i, size) => {
  const r = Math.floor(i / size), c = i % size, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < size && cc >= 0 && cc < size) out.push(rr * size + cc);
  }
  return out;
};
export const adjacent = (a, b, size) => a !== b && Math.abs(Math.floor(a / size) - Math.floor(b / size)) <= 1 && Math.abs((a % size) - (b % size)) <= 1;

// Every word on the board at least minLen letters long.
export function solve(board, size, minLen) {
  const found = new Set();
  const used = new Array(board.length).fill(false);
  const tile = board.map((t) => t.toLowerCase());
  const walk = (i, prefix) => {
    const w = prefix + tile[i];
    if (!hasPrefix(w)) return;
    used[i] = true;
    if (w.length >= minLen && wordSet.has(w)) found.add(w);
    for (const n of neighbors(i, size)) if (!used[n]) walk(n, w);
    used[i] = false;
  };
  for (let i = 0; i < board.length; i++) walk(i, '');
  return found;
}

// Find a path of tiles that spells the word (for typed words), or null.
export function pathFor(word, board, size) {
  const w = word.toLowerCase();
  const tile = board.map((t) => t.toLowerCase());
  const used = new Array(board.length).fill(false);
  const path = [];
  const walk = (i, at) => {
    if (!w.startsWith(tile[i], at)) return false;
    used[i] = true; path.push(i);
    const next = at + tile[i].length;
    if (next === w.length) return true;
    for (const n of neighbors(i, size)) if (!used[n] && walk(n, next)) return true;
    used[i] = false; path.pop();
    return false;
  };
  for (let i = 0; i < board.length; i++) if (walk(i, 0)) return path;
  return null;
}

// A bag of letter tiles, weighted like everyday English. Drawn without
// putting back, so a board never fills up with one letter.
const BAG = 'E12 A9 I8 O8 T7 N6 R6 S6 L5 U3 D4 G3 C3 M3 H3 P3 B2 F2 W2 Y2 K1 V1 X1 J1 Z1 Qu1'
  .split(' ').flatMap((s) => { const m = s.match(/^([A-Za-z]+)(\d+)$/); return Array(Number(m[2])).fill(m[1]); });
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

// Deal a board with plenty of words on it. Returns { board, words }.
export function dealBoard(size, minLen) {
  const need = size === 5 ? 180 : 70;
  let best = null;
  for (let tries = 0; tries < 40; tries++) {
    const bag = [...BAG];
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const board = bag.slice(0, size * size);
    const vowels = board.filter((t) => VOWELS.has(t[0].toUpperCase())).length;
    if (vowels < Math.round(size * size * 0.28) || vowels > Math.round(size * size * 0.5)) continue;
    const found = solve(board, size, minLen);
    if (!best || found.size > best.words.size) best = { board, words: found };
    if (found.size >= need) break;
  }
  return best;
}

// Classic points: 3 or 4 letters 1, 5 letters 2, 6 letters 3, 7 letters 5, 8 or more 11.
export const points = (w) => { const n = w.length; return n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : n === 7 ? 5 : 11; };
