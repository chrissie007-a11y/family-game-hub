// Outfit Duel wardrobe: garments drawn to fit one fashion model, each in
// several colorways, plus the styling prompts. Everything is original; no
// real brands, logos or names.
//
// The model is drawn on a 200 x 440 grid facing front. Garments are drawn in
// the same grid, so a look is the model plus its four pieces stacked in layer
// order. Card thumbnails crop the same drawing to the garment's area, on a
// pale dress form.

/* ---------- Geometry helpers ---------- */

const M = (x) => +(200 - x).toFixed(1);
// Mirror a path (absolute M, L, Q, C, Z only) across the model's center line.
const mir = (d) => d.replace(/([MLQCZ])([^MLQCZ]*)/g, (_, c, a) => c + (a.trim() ? a.trim().split(/[\s,]+/).map((v, i) => (i % 2 ? v : M(+v))).join(' ') + ' ' : ''));
const both = (d) => `${d} ${mir(d)}`;
// A symmetric outline from its left half: starts and ends on the center line.
function sym(h) {
  let d = h.map((s) => s[0] + s.slice(1).join(' ')).join(' ');
  for (let i = h.length - 1; i > 0; i--) {
    const seg = h[i];
    const pe = h[i - 1].slice(-2);
    if (seg[0] === 'L') d += ` L${M(pe[0])} ${pe[1]}`;
    else if (seg[0] === 'Q') d += ` Q${M(seg[1])} ${seg[2]} ${M(pe[0])} ${pe[1]}`;
    else if (seg[0] === 'C') d += ` C${M(seg[3])} ${seg[4]} ${M(seg[1])} ${seg[2]} ${M(pe[0])} ${pe[1]}`;
  }
  return `${d} Z`;
}
function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const f = a < 0 ? 0 : 255;
  const t = Math.abs(a);
  const ch = (v) => Math.round((f - v) * t + v);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('')}`;
}

/* ---------- Pieces of the outline ---------- */

function topShape({ neck = 78, sl = 'long', hem = 208, w = 0 } = {}) {
  const h = [['M', 100, neck], neck > 86 ? ['L', 90, 72] : ['Q', 94, 77, 90, 72]];
  if (sl === 'none') h.push(['L', 81, 72], ['Q', 71, 92, 68, 114]);
  else {
    // Sloped, rounded shoulder: neck to shoulder point, then a soft cap into the sleeve.
    h.push(['Q', 78, 74, 68 - w * 0.6, 82]);
    if (sl === 'long') h.push(['Q', 56 - w, 85, 53 - w, 110], ['L', 44 - w, 160], ['L', 39 - w, 225], ['L', 56, 228], ['L', 61, 164], ['L', 67, 118]);
    else h.push(['Q', 57 - w, 85, 54 - w, 106], ['L', 48 - w, 132], ['L', 62, 135], ['L', 67, 118]);
  }
  h.push(['Q', 66.5 - w / 2, 150, 71 - w / 2, 172], ['L', 69.5 - w, hem], ['Q', 84, hem + 3, 100, hem + 3]);
  return sym(h);
}
const pantShape = ({ hem = 396, out = 78, inn = 97, flare = 0 }) => sym([['M', 100, 194], ['L', 73, 194], ['Q', 66.5, 206, 67, 226], ['Q', out - 4 - flare, Math.min(300, (226 + hem) / 2), out, hem], ['L', inn, hem], ['Q', inn + 1, Math.min(300, (hem + 236) / 2), 100, 236]]);
const skirtShape = (hem, out) => sym([['M', 100, 194], ['L', 73, 194], ['Q', 65, 214, out, hem], ['Q', 80, hem + 5, 100, hem + 5]]);
function dressShape({ neck = 78, sl = 'none', hem = 300, out = 66, w = 0 } = {}) {
  const h = [['M', 100, neck], neck > 86 ? ['L', 90, 72] : ['Q', 94, 77, 90, 72]];
  if (sl === 'none') h.push(['L', 82, 72], ['Q', 72, 92, 68, 114]);
  else if (sl === 'strap') h.push(['L', 86, 92], ['Q', 72, 96, 68, 114]);
  else {
    // Sloped, rounded shoulder: neck to shoulder point, then a soft cap into the sleeve.
    h.push(['Q', 78, 74, 68 - w * 0.6, 82]);
    if (sl === 'long') h.push(['Q', 56 - w, 85, 53 - w, 110], ['L', 44 - w, 160], ['L', 39 - w, 225], ['L', 56, 228], ['L', 61, 164], ['L', 67, 118]);
    else h.push(['Q', 57 - w, 85, 54 - w, 106], ['L', 48 - w, 132], ['L', 62, 135], ['L', 67, 118]);
  }
  h.push(['Q', 64, 150, 74, 172], ['Q', 67, 190, 68, 210], ['Q', out + 3, (210 + hem) / 2, out, hem], ['Q', 84, hem + 5, 100, hem + 5]);
  return sym(h);
}
const SHOE = {
  low: 'M80 402 Q80 394 89 394 Q98 394 98 402 L99 414 Q89 421 79 414 Z',
  big: 'M77 400 Q78 391 89 391 Q100 391 101 400 L102 416 Q89 424 76 416 Z',
  boot: 'M80 352 L97 352 L98 402 L99 414 Q89 421 79 414 L80 402 Z',
  tall: 'M79 322 L98 322 L98 404 L99 414 Q89 421 79 414 Z',
  pump: 'M82 404 Q82 399 89 399 Q96 399 96 404 L98 414 Q89 419 80 414 Z',
};

/* ---------- Colors ---------- */

const C = {
  navy: '#1f3561', red: '#c8202f', white: '#f7f7f4', black: '#222327', grey: '#8d929e', heather: '#b9bec8', charcoal: '#45484f',
  camel: '#c49a68', khaki: '#cdb78a', olive: '#6f7448', forest: '#2f5a43', burgundy: '#6e1f33', pink: '#f4b9c6', sky: '#9cc3e6',
  cream: '#efe6d2', mustard: '#d9a536', rust: '#b5562e', lilac: '#b9a6d9', teal: '#1f8f84', cobalt: '#2f5fc4', neon: '#c9f23a',
  hot: '#ff4f9a', orange: '#f07a2a', choc: '#5a3a26', tan: '#a06b3c', denim: '#3d5c8c', dark: '#24375a', light: '#8eaad0',
  silver: '#c9ccd3', gold: '#d4b04c', salmon: '#e5826f', sage: '#8fb5a3', stone: '#d9d2c3', emerald: '#1f6b4f',
};
// Colorway: [name, main, second color, pattern, extra tag]
const cw = (name, c, c2, p, tag) => ({ name, c, c2, p, tag });

/* ---------- Garments ---------- */
// d(f) returns the garment's SVG. f = { c, c2, line, dark, fab(d), pat }.

const det = (d, col, w = 1.2, o = 0.55) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const dots = (pts, r, col) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`).join('');
const btns = (ys, col, x = 100) => dots(ys.map((y) => [x, y]), 1.6, col);
const FOLD_TOP = 'M80 120 Q84 150 82 180 M120 120 Q116 150 118 180';
const FOLD_SLEEVE = both('M50 150 Q54 156 52 166 M46 198 Q50 202 48 212');

const TOPS = [
  { id: 'tee', n: 'tee', t: ['Street', 'Cozy'], cws: [cw('White', C.white), cw('Black', C.black), cw('Heather', C.heather), cw('Navy', C.navy), cw('Mustard', C.mustard), cw('Red and white striped', C.white, C.red, 'stripe', 'Preppy'), cw('Sage', C.sage), cw('Pink', C.pink)],
    d: (f) => f.fab(topShape({ sl: 'short' })) + det('M90 72 Q100 84 110 72', f.dark, 2.2, 0.8) + det(FOLD_TOP, f.dark, 1, 0.3) },
  { id: 'tank', x: 'm', n: 'tank top', t: ['Sporty', 'Street'], cws: [cw('White', C.white), cw('Black', C.black), cw('Red', C.red)],
    d: (f) => f.fab(topShape({ sl: 'none', neck: 94 })) + det('M90 72 Q92 90 100 94 Q108 90 110 72', f.dark, 2, 0.6) },
  { id: 'polo', n: 'polo', t: ['Preppy', 'Sporty'], cws: [cw('Navy', C.navy), cw('Pink', C.pink), cw('White', C.white), cw('Forest', C.forest), cw('Sky blue', C.sky), cw('Red', C.red), cw('Yellow', '#f3d36b', null, null, 'Loud'), cw('Black', C.black)],
    d: (f) => f.fab(topShape({ sl: 'short' })) + f.fill(both('M90 71 L100 84 L95 93 L85 78 Z'), shade(f.c, 0.08)) + det('M100 84 L100 110', f.dark, 1.4, 0.8) + btns([94, 104], f.dark) + det(both('M49.5 128.6 L61 131'), f.dark, 2, 0.5) },
  { id: 'oxford', n: 'oxford shirt', t: ['Preppy', 'Classy'], cws: [cw('White', C.white), cw('Sky blue', C.sky), cw('Pink', C.pink), cw('Blue striped', C.white, C.light, 'pin'), cw('Lilac', C.lilac), cw('Denim', C.denim, null, null, 'Street')],
    d: (f) => f.fab(topShape({ sl: 'long' })) + f.fill(both('M90 70 L100 86 L94 95 L84 77 Z'), shade(f.c, 0.06)) + det('M100 86 L100 210', f.dark, 1.2, 0.7) + btns([112, 136, 160, 184], f.dark) + det(FOLD_SLEEVE, f.dark, 1, 0.35) + det(both('M40 216 L55 218'), f.dark, 1.4, 0.6) },
  { id: 'rugby', n: 'rugby shirt', t: ['Preppy', 'Sporty'], cws: [cw('Navy and red', C.navy, C.red, 'rugby'), cw('Forest and cream', C.forest, C.cream, 'rugby'), cw('Burgundy and navy', C.burgundy, C.navy, 'rugby'), cw('Pink and white', C.pink, C.white, 'rugby'), cw('Yellow and navy', C.mustard, C.navy, 'rugby', 'Loud')],
    d: (f) => f.fab(topShape({ sl: 'long' })) + f.fill(both('M90 71 L100 84 L95 93 L85 78 Z'), C.white) + det('M100 84 L100 112', f.dark, 1.4, 0.8) + btns([96, 106], f.dark) },
  { id: 'cable', n: 'cable-knit sweater', t: ['Preppy', 'Cozy'], cws: [cw('Cream', C.cream, shade(C.cream, -0.12), 'cable'), cw('Navy', C.navy, shade(C.navy, 0.15), 'cable'), cw('Forest', C.forest, shade(C.forest, 0.15), 'cable'), cw('Camel', C.camel, shade(C.camel, -0.12), 'cable')],
    d: (f) => f.fab(topShape({ sl: 'long', w: 2 })) + det('M90 72 Q100 84 110 72', f.dark, 3, 0.7) + det('M71 202 Q100 210 129 202', f.dark, 3, 0.45) + det(both('M39 218 L56 221'), f.dark, 3, 0.45) },
  { id: 'hoodie', n: 'hoodie', t: ['Street', 'Cozy'], cws: [cw('Grey', C.grey), cw('Black', C.black), cw('Sky blue', C.sky), cw('Hot pink', C.hot, null, null, 'Loud'), cw('Navy', C.navy), cw('Forest', C.forest), cw('Cream', C.cream)],
    d: (f) => f.fab(topShape({ sl: 'long', w: 3, hem: 210 })) + f.fill('M82 74 Q100 96 118 74 L114 66 Q100 80 86 66 Z', shade(f.c, -0.12)) + det('M96 84 L95 108 M104 84 L105 108', C.white, 1.4, 0.9) + f.fill('M78 170 L122 170 L128 202 L72 202 Z', shade(f.c, -0.06)) + det('M78 170 L72 202 M122 170 L128 202', f.dark, 1.2, 0.6) + det('M70 206 Q100 214 130 206', f.dark, 3, 0.4) },
  { id: 'blazer', n: 'blazer', t: ['Classy'], cws: [cw('Navy', C.navy), cw('Black', C.black), cw('Camel', C.camel), cw('Grey check', C.heather, C.charcoal, 'check'), cw('Red', C.red, null, null, 'Loud'), cw('Forest', C.forest), cw('Cream', C.cream)],
    d: (f) => f.fab(topShape({ sl: 'long', hem: 224, w: 2 })) + f.fill('M90 72 L100 146 L110 72 Q100 80 90 72 Z', C.white) + f.fill(both('M90 72 L100 146 L94 140 L80 94 L87 86 Z'), shade(f.c, -0.12)) + btns([160, 182], C.gold, 103) + det('M76 186 L90 186 M110 186 L124 186', f.dark, 1.4, 0.7) + det('M110 112 L122 110', f.dark, 1.4, 0.6) + det(FOLD_SLEEVE, f.dark, 1, 0.3) },
  { id: 'cardigan', n: 'cardigan', t: ['Cozy'], cws: [cw('Camel', C.camel), cw('Burgundy', C.burgundy), cw('Cream', C.cream), cw('Lilac', C.lilac), cw('Navy', C.navy), cw('Grey', C.grey)],
    d: (f) => f.fab(topShape({ sl: 'long', neck: 120, w: 2 })) + det('M90 72 L100 120 L110 72', f.dark, 3, 0.5) + det('M100 120 L100 210', f.dark, 1.6, 0.7) + btns([132, 152, 172, 192], shade(f.c, -0.4)) + det('M70 202 Q100 210 130 202', f.dark, 3, 0.4) + det('M76 164 L90 164 L90 178 L76 178 Z', f.dark, 1.2, 0.5) },
  { id: 'turtle', n: 'turtleneck', t: ['Classy', 'Cozy'], cws: [cw('Black', C.black), cw('Camel', C.camel), cw('Cream', C.cream), cw('Burgundy', C.burgundy), cw('White', C.white), cw('Navy', C.navy)],
    d: (f) => f.fab(topShape({ sl: 'long' })) + f.fill('M89 56 L111 56 L112 76 Q100 81 88 76 Z', shade(f.c, -0.05)) + det('M93 58 L93 76 M98 58 L98 78 M103 58 L103 78 M108 58 L108 76', f.dark, 1, 0.4) + det(FOLD_TOP, f.dark, 1, 0.3) },
  { id: 'camp', x: 'm', n: 'print camp shirt', t: ['Loud'], cws: [cw('Teal floral', C.teal, C.mustard, 'floral'), cw('Cream and rust floral', C.cream, C.rust, 'floral'), cw('Black and red floral', C.black, C.red, 'floral')],
    d: (f) => f.fab(topShape({ sl: 'short', neck: 104, w: 2 })) + f.fill(both('M90 71 L100 104 L92 96 L82 80 Z'), shade(f.c, -0.08)) + det('M100 104 L100 210', f.dark, 1.2, 0.6) + btns([128, 156, 184], f.dark) },
  { id: 'varsity', n: 'varsity jacket', t: ['Sporty', 'Street'], cws: [cw('Red and cream', C.red, C.cream), cw('Navy and cream', C.navy, C.cream), cw('Forest and cream', C.forest, C.cream)],
    d: (f) => f.fab(topShape({ sl: 'long', w: 3, hem: 212 })) + f.fill(both('M63 82 Q52 86 50 108 L44 160 L39 225 L56 228 L61 164 L67 118 Q66 96 63 82 Z'), f.c2) + det('M90 72 Q100 84 110 72', f.c2, 3, 1) + det('M70 206 Q100 214 130 206', f.c2, 3, 1) + det(both('M39 220 L56 223'), f.c, 2.6, 0.9) + det('M100 84 L100 210', f.dark, 1.2, 0.7) + btns([110, 135, 160, 185], f.c2, 103) + `<text x="78" y="128" font-family="Georgia,serif" font-size="18" font-weight="700" fill="${f.c2}">D</text>` },
  { id: 'sequin', x: 'w', n: 'sequin top', t: ['Loud', 'Classy'], cws: [cw('Silver', C.silver, C.white, 'sequin'), cw('Gold', C.gold, '#fff3c4', 'sequin'), cw('Hot pink', C.hot, '#ffd0e4', 'sequin')],
    d: (f) => f.fab(topShape({ sl: 'none', neck: 90, hem: 200 })) },
  { id: 'blouse', x: 'w', n: 'bow blouse', t: ['Classy', 'Preppy'], cws: [cw('Ivory', '#f6f0e4'), cw('Blush', '#efc6c4'), cw('Black', C.black), cw('Navy dot', C.navy, C.white, 'dot')],
    d: (f) => f.fab(topShape({ sl: 'long', neck: 98, w: 3 })) + f.fill('M94 80 Q86 74 88 84 Q92 88 100 84 Q108 88 112 84 Q114 74 106 80 Q100 76 94 80 Z', shade(f.c, -0.06)) + f.fill('M98 84 L92 112 L97 110 L100 88 L103 110 L108 112 L102 84 Z', f.c) + det(both('M40 214 Q48 220 56 216'), f.dark, 1.2, 0.5) + det(FOLD_SLEEVE, f.dark, 1, 0.35) },
  { id: 'cami', x: 'w', n: 'silk camisole', t: ['Classy', 'Street'], cws: [cw('Black', C.black, '#4b4c55', 'shine'), cw('Ivory', '#f3ead8', '#ffffff', 'shine'), cw('Red', C.red, '#e2606b', 'shine')],
    d: (f) => f.fab(sym([['M', 100, 104], ['Q', 93, 102, 86, 93], ['Q', 75, 96, 70, 114], ['Q', 66, 150, 74, 172], ['L', 70, 202], ['Q', 84, 205, 100, 205]])) + det(both('M86.5 93 L88.5 72'), f.dark, 1.2, 0.9) },
  { id: 'knit', x: 'w', n: 'fitted knit top', t: ['Classy', 'Cozy'], cws: [cw('Black', C.black), cw('White', C.white), cw('Mauve', '#a77d8c'), cw('Sage', C.sage), cw('Breton striped', C.white, C.navy, 'stripe', 'Preppy'), cw('Red', C.red), cw('Navy', C.navy)],
    d: (f) => f.fab(topShape({ sl: 'short', neck: 90, hem: 204 })) + det('M90 72 Q100 92 110 72', f.dark, 1.6, 0.7) },
  { id: 'crop', x: 'w', n: 'cropped cardigan', t: ['Preppy', 'Cozy'], cws: [cw('Cream', C.cream), cw('Pink', C.pink), cw('Lilac', C.lilac), cw('Navy', C.navy)],
    d: (f) => f.fab(topShape({ sl: 'long', neck: 92, hem: 184, w: 2 })) + det('M100 92 L100 186', f.dark, 1.4, 0.7) + btns([104, 122, 140, 158, 176], '#f7f1e4') + det('M71 180 Q100 188 129 180', f.dark, 3, 0.4) },
  { id: 'sheath', x: 'w', dress: true, n: 'sheath dress', t: ['Classy'], cws: [cw('Black', C.black), cw('Red', C.red, null, null, 'Loud'), cw('Navy', C.navy), cw('Emerald', C.emerald), cw('Blush', '#efc6c4')],
    d: (f) => f.fab(dressShape({ hem: 300, out: 72 })) + det('M88 74 Q100 80 112 74', f.dark, 1.4, 0.6) + det('M80 172 Q100 176 120 172', f.dark, 1, 0.35) + det('M100 280 L100 304', f.dark, 1.2, 0.5) },
  { id: 'slip', x: 'w', dress: true, n: 'satin slip dress', t: ['Classy', 'Loud'], cws: [cw('Champagne', '#d8c39a', '#f4e8cc', 'shine'), cw('Black', C.black, '#4b4c55', 'shine'), cw('Sage', C.sage, '#c8ddd2', 'shine')],
    d: (f) => f.fab(dressShape({ sl: 'strap', neck: 100, hem: 346, out: 64 })) + det(both('M86 92 L88 72'), f.dark, 1.2, 0.9) + det('M100 100 Q96 140 100 172', f.dark, 1, 0.3) },
  { id: 'sundress', x: 'w', dress: true, n: 'sundress', t: ['Cozy', 'Preppy'], cws: [cw('Yellow floral', '#f3d36b', '#ffffff', 'floral'), cw('Blue gingham', C.white, C.cobalt, 'check'), cw('Red floral', C.red, '#ffffff', 'floral', 'Loud')],
    d: (f) => f.fab(dressShape({ neck: 94, hem: 296, out: 54 })) + det('M76 172 Q100 178 124 172', f.dark, 1.4, 0.6) + det('M84 180 L74 296 M100 180 L100 300 M116 180 L126 296', f.dark, 1, 0.25) },
  { id: 'sweaterdress', x: 'w', dress: true, n: 'sweater dress', t: ['Cozy', 'Classy'], cws: [cw('Oatmeal', '#d9ccb4', shade('#d9ccb4', -0.12), 'cable'), cw('Grey', C.grey, shade(C.grey, 0.15), 'cable'), cw('Burgundy', C.burgundy, shade(C.burgundy, 0.15), 'cable')],
    d: (f) => f.fab(dressShape({ sl: 'long', hem: 292, out: 72, w: 2 })) + det('M90 72 Q100 84 110 72', f.dark, 3, 0.6) + det(both('M39 218 L56 221'), f.dark, 3, 0.45) },
  { id: 'tennisdress', x: 'w', dress: true, n: 'tennis dress', t: ['Sporty', 'Preppy'], cws: [cw('White', C.white), cw('Navy', C.navy), cw('Mint', '#a9dcc6'), cw('Pink', C.pink)],
    d: (f) => f.fab(dressShape({ neck: 92, hem: 262, out: 58 })) + det('M90 72 L100 92 L110 72', C.red, 1.6, 0.9) + det('M76 210 L66 262 M88 210 L84 266 M100 210 L100 267 M112 210 L116 266 M124 210 L134 262', f.dark, 1, 0.4) },
  { id: 'sequindress', x: 'w', dress: true, n: 'sequin mini dress', t: ['Loud'], cws: [cw('Silver', C.silver, C.white, 'sequin'), cw('Gold', C.gold, '#fff3c4', 'sequin'), cw('Black', C.black, '#8a8c96', 'sequin')],
    d: (f) => f.fab(dressShape({ sl: 'strap', neck: 96, hem: 256, out: 68 })) + det(both('M86 92 L88 72'), f.dark, 1.2, 0.9) },
  { id: 'denimjacket', n: 'denim jacket', t: ['Street', 'Cozy'], cws: [cw('Mid-wash', C.denim), cw('Light-wash', C.light), cw('Black', C.black), cw('White', C.white, null, null, 'Preppy')],
    d: (f) => f.fab(topShape({ sl: 'long', w: 2, hem: 206 })) + f.fill(both('M90 72 L100 84 L92 96 L80 80 Z'), shade(f.c, -0.1)) + det('M100 84 L100 206', C.gold, 1, 0.8) + det(both('M76 112 L92 112 L92 128 L76 128 Z'), C.gold, 1, 0.8) + det('M70 190 L130 190', C.gold, 1, 0.8) + btns([100, 124, 150, 176], C.silver, 103) },
  { id: 'quarterzip', n: 'quarter-zip pullover', t: ['Preppy', 'Sporty'], cws: [cw('Navy', C.navy), cw('Grey', C.grey), cw('Forest', C.forest), cw('Cream', C.cream), cw('Red', C.red)],
    d: (f) => f.fab(topShape({ sl: 'long', w: 1 })) + f.fill('M88 58 L112 58 L113 76 Q100 81 87 76 Z', shade(f.c, -0.06)) + det('M100 60 L100 112', C.silver, 1.8, 0.95) + det(FOLD_TOP, f.dark, 1, 0.3) + det(FOLD_SLEEVE, f.dark, 1, 0.3) },
  { id: 'trench', n: 'trench coat', t: ['Classy'], cws: [cw('Khaki', C.khaki), cw('Black', C.black), cw('Navy', C.navy), cw('Camel', C.camel)],
    d: (f) => f.fab(topShape({ sl: 'long', w: 3, hem: 300 })) + f.fill(both('M90 72 L100 140 L93 134 L78 92 L86 82 Z'), shade(f.c, -0.12)) + f.fill('M68 190 L132 190 L132 199 L68 199 Z', shade(f.c, -0.15)) + btns([150, 172, 220, 244], f.dark, 90) + btns([150, 172, 220, 244], f.dark, 110) + det('M100 200 L100 300', f.dark, 1.2, 0.6) + det(FOLD_SLEEVE, f.dark, 1, 0.3) },
  { id: 'wrap', x: 'w', n: 'wrap top', t: ['Classy', 'Loud'], cws: [cw('Red', C.red), cw('Emerald', C.emerald), cw('Black', C.black), cw('Floral', C.cream, C.rust, 'floral')],
    d: (f) => f.fab(topShape({ sl: 'long', neck: 112, hem: 204 })) + det('M90 72 L118 176 M110 72 L90 140', f.dark, 1.4, 0.6) + det('M72 172 Q100 178 128 172', f.dark, 2, 0.5) },
  { id: 'henley', x: 'm', n: 'henley', t: ['Cozy', 'Street'], cws: [cw('Oatmeal', '#d9ccb4'), cw('Navy', C.navy), cw('Olive', C.olive), cw('Burgundy', C.burgundy)],
    d: (f) => f.fab(topShape({ sl: 'long' })) + det('M90 72 Q100 82 110 72', f.dark, 2, 0.7) + det('M100 80 L100 112', f.dark, 1.2, 0.7) + btns([88, 98, 108], f.dark, 103) + det(FOLD_TOP, f.dark, 1, 0.3) },
];

const BOTTOMS = [
  { id: 'chinos', n: 'chinos', t: ['Preppy', 'Classy'], cws: [cw('Khaki', C.khaki), cw('Navy', C.navy), cw('Olive', C.olive), cw('Stone', C.stone), cw('Red', C.red, null, null, 'Loud'), cw('Black', C.black), cw('Burgundy', C.burgundy), cw('Sky blue', C.sky, null, null, 'Loud')],
    d: (f) => f.fab(pantShape({})) + det('M71 204 L129 204 M100 204 L100 230', f.dark, 1.2, 0.6) + det(both('M74 210 Q82 214 86 206'), f.dark, 1, 0.5) + det(both('M86 250 L88 390'), f.dark, 1, 0.25) },
  { id: 'jeans', n: 'jeans', t: ['Street', 'Cozy'], cws: [cw('Mid-wash', C.denim), cw('Dark-wash', C.dark), cw('Light-wash', C.light), cw('Black', C.black), cw('White', C.white, null, null, 'Preppy')],
    d: (f) => f.fab(pantShape({ hem: 394, out: 81, inn: 96 })) + det('M71 204 L129 204 M100 204 L100 232', C.gold, 1, 0.8) + det(both('M73 208 Q80 218 88 206'), C.gold, 1, 0.8) + det(both('M80 300 Q88 304 96 300'), C.white, 1, 0.25) },
  { id: 'wide', n: 'wide-leg trousers', t: ['Classy', 'Cozy'], cws: [cw('Cream', C.cream), cw('Black', C.black), cw('Camel', C.camel), cw('Navy pinstripe', C.navy, C.heather, 'pin'), cw('Grey', C.grey), cw('Olive', C.olive)],
    d: (f) => f.fab(pantShape({ hem: 404, out: 64, inn: 99, flare: 6 })) + det('M71 204 L129 204', f.dark, 1.2, 0.6) + det(both('M84 214 L82 400'), f.dark, 1, 0.35) },
  { id: 'suit', x: 'm', n: 'suit trousers', t: ['Classy'], cws: [cw('Charcoal', C.charcoal), cw('Navy', C.navy), cw('Black', C.black), cw('Grey', C.grey), cw('Tan', C.camel)],
    d: (f) => f.fab(pantShape({ hem: 398, out: 79, inn: 97 })) + det('M71 204 L129 204 M100 204 L100 230', f.dark, 1.2, 0.6) + det(both('M87 214 L88 396'), shade(f.c, 0.3), 1, 0.5) },
  { id: 'joggers', n: 'joggers', t: ['Cozy', 'Sporty'], cws: [cw('Grey', C.grey), cw('Black', C.black), cw('Navy', C.navy), cw('Olive', C.olive)],
    d: (f) => f.fab(pantShape({ hem: 386, out: 81, inn: 95 })) + f.fill(both('M81 378 L95 378 L95 388 L81 388 Z'), shade(f.c, -0.12)) + det('M71 202 L129 202', f.dark, 3, 0.5) + det('M96 202 L94 216 M104 202 L106 216', C.white, 1.3, 0.9) },
  { id: 'track', n: 'track pants', t: ['Sporty', 'Street'], cws: [cw('Navy', C.navy, C.white), cw('Black', C.black, C.white), cw('Red', C.red, C.white, null, 'Loud')],
    d: (f) => f.fab(pantShape({ hem: 396, out: 79, inn: 96 })) + det(both('M69 212 Q72 300 80 394'), f.c2, 3, 1) + det('M71 202 L129 202', f.dark, 3, 0.5) },
  { id: 'shorts', n: 'shorts', t: ['Preppy'], cws: [cw('Khaki', C.khaki), cw('Salmon', C.salmon, null, null, 'Loud'), cw('Navy', C.navy), cw('Seersucker', C.white, C.light, 'pin'), cw('White', C.white), cw('Olive', C.olive), cw('Pink', C.pink, null, null, 'Loud')],
    d: (f) => f.fab(pantShape({ hem: 262, out: 70, inn: 98 })) + det('M71 204 L129 204 M100 204 L100 230', f.dark, 1.2, 0.6) + det(both('M71 256 L97 256'), f.dark, 1, 0.4) },
  { id: 'cargo', x: 'm', n: 'cargo shorts', t: ['Street'], cws: [cw('Olive', C.olive), cw('Khaki', C.khaki), cw('Black', C.black)],
    d: (f) => f.fab(pantShape({ hem: 270, out: 68, inn: 98 })) + det('M71 204 L129 204', f.dark, 1.2, 0.6) + f.fill(both('M67 228 L80 228 L80 250 L67 250 Z'), shade(f.c, -0.08)) + det(both('M67 228 L80 228 L80 250 L67 250 Z M67 234 L80 234'), f.dark, 1, 0.6) },
  { id: 'leather', n: 'leather pants', t: ['Loud', 'Street'], cws: [cw('Black', C.black, '#5b6070', 'shine'), cw('Chocolate', C.choc, '#9a7158', 'shine'), cw('Burgundy', C.burgundy, '#a9566c', 'shine')],
    d: (f) => f.fab(pantShape({ hem: 394, out: 81, inn: 96 })) + det('M71 204 L129 204', f.dark, 1.2, 0.6) },
  { id: 'mini', x: 'w', n: 'pleated mini skirt', t: ['Preppy', 'Sporty'], cws: [cw('White', C.white), cw('Navy', C.navy), cw('Red tartan', C.red, C.navy, 'plaid', 'Loud'), cw('Black', C.black), cw('Pink', C.pink)],
    d: (f) => f.fab(skirtShape(262, 62)) + det('M72 204 L128 204', f.dark, 1.2, 0.6) + det('M82 206 L76 266 M91 206 L88 267 M100 206 L100 267 M109 206 L112 267 M118 206 L124 266', f.dark, 1, 0.45) },
  { id: 'midi', x: 'w', n: 'midi skirt', t: ['Classy'], cws: [cw('Camel', C.camel), cw('Black', C.black), cw('Emerald', C.emerald), cw('Sky blue', C.sky), cw('Navy', C.navy), cw('Floral', C.cream, C.rust, 'floral')],
    d: (f) => f.fab(skirtShape(332, 56)) + det('M72 204 L128 204', f.dark, 1.2, 0.6) + det('M84 208 L74 336 M92 208 L88 337 M100 208 L100 338 M108 208 L112 337 M116 208 L126 336', f.dark, 1, 0.35) },
  { id: 'leggings', x: 'w', n: 'leggings', t: ['Sporty', 'Cozy'], cws: [cw('Black', C.black), cw('Charcoal', C.charcoal), cw('Navy', C.navy), cw('Burgundy', C.burgundy)],
    d: (f) => f.fab(pantShape({ hem: 392, out: 83, inn: 96 })) + det('M71 202 L129 202', f.dark, 2.4, 0.5) },
  { id: 'denimskirt', x: 'w', n: 'denim skirt', t: ['Street', 'Cozy'], cws: [cw('Mid-wash', C.denim), cw('Light-wash', C.light), cw('Black', C.black)],
    d: (f) => f.fab(skirtShape(256, 66)) + det('M72 204 L128 204 M100 204 L100 262', C.gold, 1, 0.85) + det(both('M74 210 Q82 218 90 206'), C.gold, 1, 0.8) },
  { id: 'cords', n: 'corduroy pants', t: ['Preppy', 'Cozy'], cws: [cw('Camel', C.camel), cw('Rust', C.rust), cw('Forest', C.forest), cw('Navy', C.navy)],
    d: (f) => f.fab(pantShape({})) + det('M72 204 L128 204', f.dark, 1.2, 0.6) + det(both('M76 240 L80 390 M82 240 L85 392 M88 240 L90 393 M94 240 L95 394'), f.dark, 0.8, 0.3) },
  { id: 'flare', x: 'w', n: 'flare jeans', t: ['Street', 'Loud'], cws: [cw('Mid-wash', C.denim), cw('Light-wash', C.light), cw('Black', C.black), cw('White', C.white)],
    d: (f) => f.fab(pantShape({ hem: 398, out: 70, inn: 100, flare: 6 })) + det('M72 204 L128 204', C.gold, 1, 0.8) + det(both('M74 210 Q82 218 90 206'), C.gold, 1, 0.8) },
  { id: 'tennisskirt', x: 'w', n: 'tennis skirt', t: ['Sporty', 'Preppy'], cws: [cw('White', C.white), cw('Navy', C.navy), cw('Pink', C.pink)],
    d: (f) => f.fab(skirtShape(250, 64)) + det('M72 204 L128 204', f.dark, 1.2, 0.6) + det('M84 206 L80 252 M100 206 L100 254 M116 206 L120 252', f.dark, 1, 0.45) },
];

const shoe = (d) => both(d);
const SHOES = [
  { id: 'loafer', n: 'loafers', t: ['Preppy', 'Classy'], cws: [cw('Tan', C.tan), cw('Black', C.black), cw('Burgundy', C.burgundy), cw('Navy suede', C.navy)],
    d: (f) => f.fab(shoe(SHOE.low)) + det(both('M82 402 Q89 407 96 402'), f.dark, 1.6, 0.8) + det(both('M79 414 Q89 421 99 414'), f.dark, 2.4, 0.9) },
  { id: 'boat', n: 'boat shoes', t: ['Preppy'], cws: [cw('Tan', C.tan), cw('Navy', C.navy), cw('Brown', C.choc)],
    d: (f) => f.fab(shoe(SHOE.low)) + det(both('M79 414 Q89 421 99 414'), C.white, 3, 1) + det(both('M83 400 L95 400 M84 404 L94 404'), C.white, 1.1, 0.9) },
  { id: 'sneaker', n: 'clean sneakers', t: ['Street', 'Sporty'], cws: [cw('White', C.white), cw('Cream', C.cream), cw('Black', C.black), cw('Navy', C.navy), cw('Red', C.red, null, null, 'Loud')],
    d: (f) => f.fab(shoe(SHOE.low)) + det(both('M79 413 Q89 420 99 413'), shade(f.c, f.c === C.black ? 0.8 : -0.1), 3.4, 1) + det(both('M85 397 L93 397 M85 401 L93 401'), f.dark, 1, 0.8) },
  { id: 'chunky', n: 'chunky sneakers', t: ['Street', 'Loud'], cws: [cw('Grey and blue', C.heather, C.sky), cw('White and pink', C.white, C.pink), cw('Black', C.black, C.charcoal)],
    d: (f) => f.fab(shoe(SHOE.big)) + f.fill(shoe('M76 410 Q89 418 102 410 L102 416 Q89 424 76 416 Z'), f.c2) + det(both('M84 396 L94 396 M84 400 L94 400'), f.dark, 1, 0.8) },
  { id: 'runner', n: 'running shoes', t: ['Sporty', 'Loud'], cws: [cw('Neon', C.neon, C.navy), cw('Orange', C.orange, C.white), cw('Cobalt', C.cobalt, C.white)],
    d: (f) => f.fab(shoe(SHOE.low)) + det(both('M81 409 Q90 402 98 407'), f.c2, 2.4, 1) + det(both('M79 413 Q89 420 99 413'), C.white, 3, 1) },
  { id: 'chelsea', n: 'Chelsea boots', t: ['Classy', 'Street'], cws: [cw('Chocolate', C.choc), cw('Black', C.black), cw('Tan', C.tan)],
    d: (f) => f.fab(shoe(SHOE.boot)) + f.fill(shoe('M81 356 L86 356 L87 384 L81 384 Z'), '#55575c') + det(both('M79 414 Q89 421 99 414'), f.dark, 2.4, 0.9) },
  { id: 'cowboy', n: 'cowboy boots', t: ['Loud'], cws: [cw('Tan', C.tan, '#e7c38f'), cw('Black', C.black, C.silver), cw('Red', C.red, C.cream)],
    d: (f) => f.fab(shoe('M79 334 L98 334 L98 400 Q101 410 93 423 Q84 421 79 414 Z')) + det(both('M83 344 Q89 360 85 376 M94 344 Q88 360 92 376'), f.c2, 1.2, 0.9) },
  { id: 'duck', n: 'duck boots', t: ['Preppy', 'Cozy'], cws: [cw('Tan and olive', C.tan, C.olive), cw('Navy and brown', C.navy, C.choc)],
    d: (f) => f.fab(shoe('M80 370 L97 370 L98 402 L99 414 Q89 421 79 414 Z')) + f.fill(shoe('M80 396 Q89 392 98 396 L99 414 Q89 421 79 414 Z'), f.c2) + det(both('M83 376 L94 376 M83 382 L94 382 M83 388 L94 388'), C.cream, 1, 0.9) },
  { id: 'sandal', x: 'm', n: 'socks with sandals', t: ['Loud', 'Cozy'], cws: [cw('Black', C.black, C.white), cw('Tan', C.tan, C.red)],
    d: (f) => f.fill(shoe('M82 370 L96 370 L97 406 Q89 414 81 406 Z'), f.c2) + det(both('M82 376 L96 376'), f.c2 === C.white ? C.red : C.white, 2, 1) + det(both('M79 414 Q89 421 99 414'), f.c, 3.6, 1) + det(both('M81 403 L97 403'), f.c, 3, 1) },
  { id: 'slipper', n: 'fuzzy slippers', t: ['Cozy'], cws: [cw('Pink', C.pink), cw('Cream', C.cream)],
    d: (f) => f.fab(shoe(SHOE.big)) + det(both('M78 398 Q89 388 100 398'), C.white, 4, 0.9) },
  { id: 'pump', x: 'w', n: 'pointed pumps', t: ['Classy'], cws: [cw('Black', C.black), cw('Nude', '#d9b49a'), cw('Red', C.red, null, null, 'Loud'), cw('Navy', C.navy), cw('Leopard', C.camel, C.choc, 'dot', 'Loud')],
    d: (f) => f.fab(shoe(SHOE.pump)) + det(both('M80 414 Q89 419 98 414'), f.dark, 1.6, 0.8) },
  { id: 'derby', x: 'm', n: 'dress shoes', t: ['Classy'], cws: [cw('Black', C.black), cw('Chocolate', C.choc)],
    d: (f) => f.fab(shoe(SHOE.low)) + det(both('M81 405 Q89 401 97 405'), f.dark, 1.2, 0.8) + det(both('M84 399 L92 397'), C.white, 1.6, 0.45) },
  { id: 'flats', x: 'w', n: 'ballet flats', t: ['Classy', 'Preppy'], cws: [cw('Black', C.black), cw('Blush', '#e8b7b0'), cw('Red', C.red), cw('Navy', C.navy), cw('Leopard', C.camel, C.choc, 'dot', 'Loud')],
    d: (f) => f.fab(shoe('M82 406 Q82 400 89 400 Q96 400 96 406 L97 414 Q89 419 81 414 Z')) + det(both('M86 403 L92 403'), shade(f.c, -0.35), 2, 0.9) },
  { id: 'kneeboot', x: 'w', n: 'knee-high boots', t: ['Classy', 'Street'], cws: [cw('Black', C.black), cw('Cognac', '#9a5a2c'), cw('Chocolate', C.choc)],
    d: (f) => f.fab(shoe('M78 300 L98 300 L98 404 L99 414 Q89 421 79 414 Z')) + det(both('M79 306 L98 306'), f.dark, 1.2, 0.5) },
  { id: 'strappy', x: 'w', n: 'strappy heels', t: ['Classy', 'Loud'], cws: [cw('Gold', C.gold), cw('Black', C.black), cw('Silver', C.silver)],
    d: (f) => det(both('M81 414 Q89 419 97 414'), f.c, 2.6, 1) + det(both('M83 402 L95 402 M84 408 L94 408 M84 394 L94 394'), f.c, 1.6, 1) },
  { id: 'hightop', n: 'high-top sneakers', t: ['Street', 'Sporty'], cws: [cw('White', C.white, C.red), cw('Black', C.black, C.white), cw('Red', C.red, C.white, null, 'Loud')],
    d: (f) => f.fab(shoe(SHOE.boot)) + det(both('M79 413 Q89 420 99 413'), f.c2, 3.4, 1) + det(both('M85 362 L93 362 M85 372 L93 372 M85 382 L93 382 M85 392 L93 392'), f.dark, 1, 0.8) },
  { id: 'combat', n: 'combat boots', t: ['Street', 'Loud'], cws: [cw('Black', C.black), cw('Cherry', C.burgundy)],
    d: (f) => f.fab(shoe(SHOE.boot)) + det(both('M79 414 Q89 421 99 414'), '#2b2b2b', 3.6, 1) + det(both('M84 358 L94 362 M84 366 L94 370 M84 374 L94 378 M84 382 L94 386'), C.silver, 1, 0.8) },
  { id: 'mule', x: 'w', n: 'block-heel mules', t: ['Classy', 'Cozy'], cws: [cw('Tan', C.tan), cw('Black', C.black), cw('Cream', C.cream)],
    d: (f) => f.fab(shoe('M80 404 Q81 398 89 398 Q97 398 98 404 L98 414 L80 414 Z')) + det(both('M80 414 Q89 419 98 414'), f.dark, 2, 0.8) },
];

const EXTRAS = [
  { id: 'cap', n: 'ball cap', t: ['Sporty', 'Street'], v: 'head', L: 11, cws: [cw('Navy', C.navy), cw('Red', C.red), cw('White', C.white), cw('Black', C.black), cw('Forest', C.forest), cw('Pink', C.pink)],
    d: (f) => f.fab('M83 36 Q83 14 100 14 Q117 14 117 36 Z') + f.fill('M80 36 Q100 29 120 36 Q119 45 100 43 Q81 45 80 36 Z', shade(f.c, -0.15)) + det('M100 14 L100 34 M90 17 Q92 26 91 35 M110 17 Q108 26 109 35', f.dark, 1, 0.5) },
  { id: 'bucket', n: 'bucket hat', t: ['Street', 'Loud'], v: 'head', L: 11, cws: [cw('Sage', C.sage), cw('Black', C.black), cw('Tartan', C.red, C.navy, 'plaid')],
    d: (f) => f.fab('M86 30 Q88 12 100 12 Q112 12 114 30 Z') + f.fab('M75 37 L86 28 L114 28 L125 37 Q100 44 75 37 Z') + det('M78 36 Q100 42 122 36', f.dark, 1, 0.5) },
  { id: 'beanie', n: 'beanie', t: ['Cozy', 'Street'], v: 'head', L: 11, cws: [cw('Grey', C.grey), cw('Mustard', C.mustard), cw('Black', C.black), cw('Red', C.red), cw('Navy', C.navy), cw('Cream', C.cream)],
    d: (f) => f.fab('M83 34 Q82 8 100 8 Q118 8 117 34 Z') + f.fill('M82 28 L118 28 L118 39 L82 39 Z', shade(f.c, -0.08)) + det('M86 29 L86 38 M91 29 L91 38 M96 29 L96 38 M101 29 L101 38 M106 29 L106 38 M111 29 L111 38 M116 29 L116 38', f.dark, 1, 0.4) },
  { id: 'band', n: 'sweatband', t: ['Sporty'], v: 'head', L: 11, cws: [cw('White', C.white, C.red), cw('Red', C.red, C.white)],
    d: (f) => f.fab('M84 24 Q100 18 116 24 L116 32 Q100 26 84 32 Z') + det('M84 28 Q100 22 116 28', f.c2, 1.6, 1) },
  { id: 'aviators', n: 'aviators', t: ['Classy', 'Street'], v: 'face', L: 10, cws: [cw('Gold', C.gold), cw('Silver', C.silver)],
    d: (f) => `<path d="${both('M85 35 L98 35 Q99 46 92 47 Q85 46 85 35 Z')}" fill="#33415c" stroke="${f.c}" stroke-width="1.3"/>` + det('M98 36 Q100 34 102 36 M85 35 L82 34', f.c, 1.2, 1) + det(mir('M85 35 L82 34'), f.c, 1.2, 1) + det(both('M88 38 L93 37'), C.white, 1, 0.6) },
  { id: 'shades', n: 'sunglasses', t: ['Street'], v: 'face', L: 10, cws: [cw('Black', C.black), cw('Tortoise', '#7a4a24'), cw('White', C.white, null, null, 'Loud'), cw('Red', C.red, null, null, 'Loud')],
    d: (f) => `<path d="${both('M85 34 L98 34 L98 41 Q98 45 94 45 L88 45 Q85 45 85 41 Z')}" fill="#1c1d22" stroke="${f.c}" stroke-width="2"/>` + det('M98 36 L102 36', f.c, 2, 1) },
  { id: 'silk', n: 'silk neckerchief', t: ['Classy', 'Preppy'], v: 'neck', L: 8, cws: [cw('Red print', C.red, C.mustard, 'floral'), cw('Navy dot', C.navy, C.white, 'dot'), cw('Gold print', C.gold, C.navy, 'floral')],
    d: (f) => f.fab('M88 68 Q100 80 112 68 L113 75 Q100 88 87 75 Z') + f.fab('M97 80 L90 100 L100 94 L110 100 L103 80 Z') },
  { id: 'knitscarf', n: 'knit scarf', t: ['Cozy'], v: 'neck', L: 8, cws: [cw('Cream', C.cream), cw('Red', C.red), cw('Tartan', C.navy, C.forest, 'plaid'), cw('Grey', C.grey), cw('Camel', C.camel)],
    d: (f) => f.fab('M85 66 Q100 82 115 66 L117 80 Q100 95 83 80 Z') + f.fab('M93 84 L88 152 L102 152 L104 88 Z') + det('M89 152 L88 158 M93 152 L93 158 M97 152 L97 158 M101 152 L102 158', f.c, 1.4, 1) },
  { id: 'pearls', pal: 'fixed', x: 'w', n: 'pearl necklace', t: ['Classy', 'Preppy'], v: 'neck', L: 8, cws: [cw('White', '#f5f1e6'), cw('Pink', '#f3d9dc')],
    d: (f) => Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (0.1 + (0.8 * i) / 14); return `<circle cx="${(100 - 13 * Math.cos(a)).toFixed(1)}" cy="${(76 + 18 * Math.sin(a)).toFixed(1)}" r="2.1" fill="${f.c}" stroke="${shade(f.c, -0.3)}" stroke-width=".6"/>`; }).join('') },
  { id: 'chain', n: 'chunky chain', t: ['Loud', 'Street'], v: 'neck', L: 8, cws: [cw('Gold', C.gold), cw('Silver', C.silver)],
    d: (f) => det('M87 74 Q100 104 113 74', f.c, 3.2, 1) + det('M87 74 Q100 104 113 74', shade(f.c, -0.35), 1, 0.7) + `<circle cx="100" cy="94" r="4" fill="${f.c}" stroke="${shade(f.c, -0.35)}"/>` },
  { id: 'shoulders', n: 'sweater over the shoulders', t: ['Preppy'], v: 'torso', L: 8, cws: [cw('Pink', C.pink), cw('Sky blue', C.sky), cw('Cream', C.cream)],
    // Draped like the real thing: the sweater's body rests on the back of the
    // shoulders (only its rolled edge shows), the sleeves come forward over the
    // collarbones and tie in a loose knot, and the ribbed cuffs hang below it.
    // The back of the sweater sits on the shoulders and passes BEHIND the neck,
    // so from the front only the two sides of its rolled edge show.
    d: (f) => f.fab(both('M61 104 Q60 86 72 79 Q83 72 92 69 L92 79 Q78 84 71 99 Q66 100 61 104 Z'))
      + det(both('M64 98 Q66 86 76 81 Q84 76 92 74'), f.dark, 1, 0.35)
      + f.fab('M70 93 Q74 85 86 84 Q92 99 106 113 L96 125 Q78 111 70 93 Z')
      + det('M78 95 Q86 106 95 113 M83 90 Q86 97 90 101', f.dark, 1, 0.3)
      + f.fab('M130 93 Q126 85 114 84 Q108 99 94 113 L104 125 Q122 111 130 93 Z')
      + det('M122 95 Q114 106 105 113 M117 90 Q114 97 110 101', f.dark, 1, 0.3)
      + f.fab('M92 124 Q90 138 86 152 L97 154 Q99 140 101 126 Z') + f.fab('M86.6 147 L97.7 149 L97 155 L85.8 153 Z')
      + det('M88.6 147.6 L88 153.4 M91 148 L90.5 153.8 M93.4 148.4 L93 154.2 M95.8 148.8 L95.5 154.6', f.dark, 0.7, 0.45)
      + f.fab('M101 125 Q105 136 112 147 L121 142 Q113 133 109 122 Z') + f.fab('M110 142.6 L119.6 137.6 L122.6 142.6 L113 147.8 Z')
      + det('M112.2 141.6 L115 146.6 M114.6 140.4 L117.4 145.4 M117 139.2 L119.8 144.2', f.dark, 0.7, 0.45)
      + `<ellipse cx="100" cy="120" rx="10.5" ry="8" fill="${f.c}" stroke="${f.line}" stroke-width="1"/>`
      + det('M91.5 117 Q100 125 108.5 117 M94 123 Q100 114 106 123', f.dark, 1, 0.4) },
  { id: 'vest', n: 'puffer vest', t: ['Cozy', 'Sporty'], v: 'torso', L: 6, cws: [cw('Red', C.red), cw('Navy', C.navy), cw('Black', C.black), cw('Neon', C.neon, null, null, 'Loud')],
    d: (f) => f.fab(sym([['M', 100, 78], ['Q', 94, 76, 89, 66], ['L', 80, 70], ['Q', 69, 92, 67, 116], ['Q', 68, 150, 69, 172], ['L', 66, 214], ['Q', 84, 218, 100, 218]])) + det('M100 78 L100 217', f.dark, 1.4, 0.8) + det('M69 104 Q100 110 131 104 M68 134 Q100 140 132 134 M68 164 Q100 170 132 164 M67 194 Q100 200 133 194', f.dark, 1.2, 0.5) },
  { id: 'belt', pal: 'leather', n: 'leather belt', t: ['Classy'], v: 'torso', L: 5, cws: [cw('Tan', C.tan, C.gold), cw('Black', C.black, C.silver)],
    d: (f) => f.fab('M69 196 L131 196 L131 205 L69 205 Z') + `<rect x="95" y="194" width="10" height="13" rx="1.5" fill="none" stroke="${f.c2}" stroke-width="2"/>` },
  { id: 'fanny', n: 'belt bag', t: ['Loud', 'Sporty'], v: 'torso', L: 7, cws: [cw('Hot pink', C.hot), cw('Black', C.black), cw('Neon', C.neon)],
    d: (f) => det('M68 186 Q100 176 132 186', '#2b2b2b', 3, 1) + f.fab('M84 184 Q100 178 116 184 Q121 198 113 206 Q100 210 87 206 Q79 198 84 184 Z') + det('M86 190 Q100 185 114 190', f.dark, 1.4, 0.8) },
  { id: 'crossbody', n: 'crossbody bag', t: ['Street', 'Classy'], v: 'torso', L: 7, cws: [cw('Black', C.black), cw('Tan', C.tan), cw('Hot pink', C.hot, null, null, 'Loud'), cw('Navy', C.navy)],
    d: (f) => det('M66 86 L127 184', shade(f.c, -0.2), 3, 1) + f.fab('M114 180 L141 180 L143 206 L112 206 Z') + f.fill('M114 180 L141 180 L141 192 L114 192 Z', shade(f.c, -0.12)) + `<circle cx="127.5" cy="192" r="1.6" fill="${C.gold}"/>` },
  { id: 'tote', n: 'canvas tote', t: ['Preppy', 'Cozy'], v: 'hand', L: 9, cws: [cw('Striped', C.cream, C.navy, 'stripe'), cw('Natural', C.cream), cw('Red', C.red), cw('Navy', C.navy)],
    d: (f) => det('M142 244 Q145 224 151 226 Q157 224 160 244', shade(f.c, -0.3), 2.4, 1) + f.fab('M134 242 L168 242 L171 286 L131 286 Z') },
  { id: 'watch', n: 'watch', t: ['Classy'], v: 'wrist', L: 9, cws: [cw('Gold', C.gold), cw('Silver', C.silver)],
    d: (f) => f.fab('M42 213 L57 214 L57 223 L42 222 Z') + `<circle cx="49.5" cy="218" r="4.2" fill="#fbfbf8" stroke="${shade(f.c, -0.3)}" stroke-width="1.2"/>` },
  { id: 'handbag', x: 'w', n: 'top-handle handbag', t: ['Classy', 'Preppy'], v: 'hand', L: 9, cws: [cw('Black', C.black), cw('Tan', C.tan), cw('White', C.white), cw('Red', C.red, null, null, 'Loud'), cw('Navy', C.navy), cw('Burgundy', C.burgundy)],
    d: (f) => det('M142 248 Q151 228 160 248', shade(f.c, -0.3), 2.6, 1) + f.fab('M134 248 Q134 244 138 244 L164 244 Q168 244 168 248 L170 276 L132 276 Z') + det('M134 256 L168 256', f.dark, 1, 0.5) + `<rect x="148" y="253" width="6" height="5" rx="1" fill="${C.gold}"/>` },
  { id: 'hoops', x: 'w', n: 'hoop earrings', t: ['Classy', 'Loud'], v: 'face', L: 10, cws: [cw('Gold', C.gold), cw('Silver', C.silver)],
    d: (f) => `<circle cx="84.5" cy="48" r="4" fill="none" stroke="${f.c}" stroke-width="1.6"/><circle cx="115.5" cy="48" r="4" fill="none" stroke="${f.c}" stroke-width="1.6"/>` },
  { id: 'hairbow', x: 'w', n: 'hair bow', t: ['Preppy', 'Cozy'], v: 'head', L: 11, cws: [cw('Navy velvet', C.navy), cw('Black', C.black), cw('Red', C.red), cw('Tartan', C.red, C.navy, 'plaid')],
    d: (f) => f.fab('M100 16 Q90 4 84 10 Q82 18 100 18 Z') + f.fab('M100 16 Q110 4 116 10 Q118 18 100 18 Z') + `<circle cx="100" cy="16" r="3" fill="${shade(f.c, -0.2)}"/>` },
  { id: 'pendant', x: 'w', n: 'pendant necklace', t: ['Classy'], v: 'neck', L: 8, cws: [cw('Gold', C.gold), cw('Silver', C.silver)],
    d: (f) => det('M88 74 Q100 104 112 74', f.c, 0.9, 1) + `<path d="M100 98 L103 103 L100 108 L97 103 Z" fill="${f.c}" stroke="${shade(f.c, -0.3)}" stroke-width=".6"/>` },
  { id: 'tie', x: 'm', n: 'necktie', t: ['Classy', 'Preppy'], v: 'neck', L: 8, cws: [cw('Navy', C.navy), cw('Red', C.red), cw('Striped', C.navy, C.red, 'stripe'), cw('Forest', C.forest)],
    d: (f) => f.fab('M96 76 L104 76 L106 84 L102 88 L106 150 L100 160 L94 150 L98 88 L94 84 Z') },
  { id: 'cateye', x: 'w', n: 'cat-eye sunglasses', t: ['Classy', 'Loud'], v: 'face', L: 10, cws: [cw('Black', C.black), cw('Tortoise', '#7a4a24'), cw('Red', C.red)],
    d: (f) => `<path d="${both('M84 33 L98 35 L98 41 Q97 45 92 45 Q86 45 85 40 Z')}" fill="#1c1d22" stroke="${f.c}" stroke-width="2"/>` + det('M98 37 L102 37', f.c, 2, 1) },
  { id: 'headband', x: 'w', n: 'padded headband', t: ['Preppy'], v: 'head', L: 11, cws: [cw('Navy', C.navy), cw('Black', C.black), cw('Pink', C.pink), cw('Tartan', C.red, C.navy, 'plaid')],
    d: (f) => f.fab('M83 26 Q100 10 117 26 L114 30 Q100 18 86 30 Z') },
];

/* ---------- Palettes ---------- */
// Each piece keeps its own colorways and also offers a shared palette, so a
// player picks a style from the hand and then any color or pattern for it.
// [name, main, second color, pattern, extra tag]
const SOLID = [['White', C.white], ['Black', C.black], ['Navy', C.navy], ['Heather grey', C.heather], ['Charcoal', C.charcoal], ['Red', C.red], ['Burgundy', C.burgundy],
  ['Pink', C.pink], ['Hot pink', C.hot, null, null, 'Loud'], ['Orange', C.orange, null, null, 'Loud'], ['Mustard', C.mustard], ['Cream', C.cream], ['Camel', C.camel], ['Khaki', C.khaki],
  ['Olive', C.olive], ['Forest', C.forest], ['Emerald', C.emerald], ['Teal', C.teal], ['Sage', C.sage], ['Sky blue', C.sky], ['Cobalt', C.cobalt], ['Lilac', C.lilac],
  ['Chocolate', C.choc], ['Neon', C.neon, null, null, 'Loud']];
const PRINTS = [['Navy and white striped', C.white, C.navy, 'stripe', 'Preppy'], ['Red and white striped', C.white, C.red, 'stripe', 'Preppy'], ['Black and white striped', C.white, C.black, 'stripe'],
  ['Blue gingham', C.white, C.cobalt, 'check', 'Preppy'], ['Red gingham', C.white, C.red, 'check', 'Preppy'], ['Red tartan', C.red, C.navy, 'plaid'], ['Green tartan', C.forest, C.navy, 'plaid'],
  ['Cream floral', C.cream, C.rust, 'floral', 'Loud'], ['Navy floral', C.navy, C.pink, 'floral', 'Loud'], ['Navy polka dot', C.navy, C.white, 'dot'], ['Charcoal pinstripe', C.charcoal, C.heather, 'pin', 'Classy']];
const DUO = [['Navy and white', C.navy, C.white], ['Red and white', C.red, C.white], ['Black and white', C.black, C.white], ['Forest and cream', C.forest, C.cream], ['Navy and red', C.navy, C.red],
  ['Burgundy and cream', C.burgundy, C.cream], ['Sky blue and navy', C.sky, C.navy], ['Pink and white', C.pink, C.white], ['Mustard and navy', C.mustard, C.navy], ['Grey and red', C.heather, C.red],
  ['Black and gold', C.black, C.gold], ['Teal and white', C.teal, C.white]];
const METAL = [['Gold', C.gold], ['Silver', C.silver], ['Rose gold', '#d9a08b'], ['Gunmetal', '#5b5f68']];
const LEATHER = [['White', C.white], ['Black', C.black], ['Tan', C.tan], ['Chocolate', C.choc], ['Navy', C.navy], ['Burgundy', C.burgundy], ['Red', C.red, null, null, 'Loud'], ['Cream', C.cream],
  ['Grey', C.grey], ['Olive', C.olive], ['Pink', C.pink], ['Cobalt', C.cobalt]];
const isMetal = (c) => c === C.gold || c === C.silver;
function palette(g, s) {
  const b = g.cws[0];
  const keep = (list, fn) => list.map(([n, c, c2, p, tag]) => fn(n, c, c2, p, tag));
  if (g.pal === 'fixed') return [];
  if (g.pal === 'leather') return keep(LEATHER, (n, c, c2, p, tag) => cw(n, c, b.c2, null, tag));
  if (g.cws.every((v) => isMetal(v.c))) return keep(METAL, (n, c) => cw(n, c));
  if (['sequin', 'shine', 'cable'].includes(b.p)) {
    const lift = { sequin: 0.45, shine: 0.35, cable: 0.15 }[b.p];
    return keep(SOLID.filter(([n]) => n !== 'Neon'), (n, c, c2, p, tag) => cw(n, c, shade(c, c === C.white || c === C.cream ? -0.12 : lift), b.p, tag));
  }
  if (b.p === 'rugby' || (b.c2 && !b.p)) return keep(DUO, (n, c, c2) => cw(n, c, c2, b.p));
  if (s === 'shoes') return keep(LEATHER, (n, c, c2, p, tag) => cw(n, c, null, null, tag));
  const solids = keep(SOLID, (n, c, c2, p, tag) => cw(n, c, null, null, tag));
  const prints = (s === 'top' || s === 'bottom') && g.id !== 'leggings' ? keep(PRINTS, (n, c, c2, p, tag) => cw(n, c, c2, p, tag)) : [];
  return [...solids, ...prints];
}
for (const [s, list] of [['top', TOPS], ['bottom', BOTTOMS], ['shoes', SHOES], ['extra', EXTRAS]]) {
  for (const g of list) {
    const have = new Set(g.cws.map((v) => v.name.toLowerCase()));
    for (const v of palette(g, s)) if (!have.has(v.name.toLowerCase())) { have.add(v.name.toLowerCase()); g.cws.push(v); }
  }
}

/* ---------- Cards ---------- */

export const SLOTS = [['top', 'Top'], ['bottom', 'Bottom'], ['shoes', 'Shoes'], ['extra', 'Extra']];
const LAYER = { shoes: 2, bottom: 3, top: 4 };
// Boots worn over trousers would hide them, so tall boots sit under the bottom layer anyway (2 < 3).
export const CARDS = [];
for (const [s, list] of [['top', TOPS], ['bottom', BOTTOMS], ['shoes', SHOES], ['extra', EXTRAS]]) {
  for (const g of list) {
    for (const v of g.cws) {
      const t = v.tag && !g.t.includes(v.tag) ? [...g.t, v.tag] : [...g.t];
      const name = `${v.name} ${g.n}`;
      CARDS.push({ i: CARDS.length, s, g, v, t, x: g.x || 'u', dress: !!g.dress, n: name.charAt(0) + name.slice(1).toLowerCase().replace(/chelsea/, 'Chelsea') });
    }
  }
}

/* ---------- Drawing ---------- */

let uid = 0;
function pattern(id, v) {
  const b = v.c2 || '#14284b';
  switch (v.p) {
    case 'stripe': return `<pattern id="${id}" width="10" height="12" patternUnits="userSpaceOnUse"><rect width="10" height="5" fill="${b}"/></pattern>`;
    case 'rugby': return `<pattern id="${id}" width="10" height="26" patternUnits="userSpaceOnUse"><rect y="0" width="10" height="11" fill="${b}"/></pattern>`;
    case 'pin': return `<pattern id="${id}" width="7" height="10" patternUnits="userSpaceOnUse"><rect width="1" height="10" fill="${b}"/></pattern>`;
    case 'check': return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4h8M4 0v8" stroke="${b}" stroke-width="1" opacity=".55"/><path d="M0 0h8" stroke="${b}" stroke-width=".5" opacity=".35"/></pattern>`;
    case 'plaid': return `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="7" height="16" fill="${b}" opacity=".45"/><rect width="16" height="7" fill="${b}" opacity=".45"/><path d="M0 11h16M11 0v16" stroke="#f6d36b" stroke-width=".8"/><path d="M0 14h16M14 0v16" stroke="#fff" stroke-width=".5" opacity=".6"/></pattern>`;
    case 'floral': return `<pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.6" fill="${b}"/><circle cx="5" cy="5" r="1" fill="#fff" opacity=".8"/><circle cx="14" cy="13" r="2.2" fill="#fff" opacity=".75"/><path d="M12 3c3 1 3 4 1 6M3 12c2 2 5 2 6 0" stroke="${shade(b, -0.4)}" stroke-width="1" fill="none" opacity=".7"/></pattern>`;
    case 'dot': return `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.2" fill="${b}"/></pattern>`;
    case 'cable': return `<pattern id="${id}" width="12" height="14" patternUnits="userSpaceOnUse"><path d="M3 0 Q9 3.5 3 7 Q-3 10.5 3 14 M9 0 Q3 3.5 9 7 Q15 10.5 9 14" fill="none" stroke="${b}" stroke-width="1.6"/></pattern>`;
    case 'sequin': return `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.3" fill="${b}" opacity=".9"/><circle cx="4" cy="4" r="1" fill="${shade(v.c, -0.25)}"/></pattern>`;
    case 'shine': return `<pattern id="${id}" width="200" height="440" patternUnits="userSpaceOnUse"><path d="M78 200 L86 200 L90 400 L84 400Z M114 200 L120 200 L116 400 L110 400Z" fill="${b}" opacity=".55"/></pattern>`;
    default: return '';
  }
}

function garment(card, defs) {
  const v = card.v;
  const id = `od${++uid}`;
  const line = shade(v.c, v.c === C.white || v.c === C.cream ? -0.35 : -0.45);
  const dark = shade(v.c, -0.5);
  const pid = v.p ? `${id}p` : '';
  if (pid) defs.push(pattern(pid, v));
  const f = {
    c: v.c, c2: v.c2 || shade(v.c, -0.3), line, dark,
    fill: (d, col) => `<path d="${d}" fill="${col}" stroke="${line}" stroke-width="1" stroke-linejoin="round"/>`,
    fab: (d) => `<path d="${d}" fill="${v.c}"/>${pid ? `<path d="${d}" fill="url(#${pid})"/>` : ''}<path d="${d}" fill="url(#odvol)"/><path d="${d}" fill="url(#odsheen)"/><path d="${d}" fill="none" stroke="${line}" stroke-width="1.1" stroke-linejoin="round"/>`,
  };
  const svg = card.g.d(f);
  if (card.s === 'bottom' || WAISTED.has(card.g.id)) return mapSvg(svg, (x) => x, rise);
  if (card.g.v === 'hand' || card.g.v === 'wrist') return mapSvg(svg, (x) => +(x - Math.sign(x - 100) * ARM_IN).toFixed(1), (y) => y);
  return mapSvg(svg, armIn, (y) => y);
}

/* ---------- Women's figure ---------- */
// Everything is drawn on the men's frame. For the women's model each point
// is pulled toward the center line by a factor that depends on its height:
// narrower shoulders and waist, fuller hips, and slimmer arms.
const KT = [[0, 0.93], [72, 0.92], [118, 0.97], [138, 0.93], [166, 0.85], [214, 1.04], [262, 1.0], [440, 0.96]];
function kAt(y) {
  for (let i = 1; i < KT.length; i++) {
    if (y <= KT[i][0]) { const [y0, k0] = KT[i - 1]; const [y1, k1] = KT[i]; return k0 + ((k1 - k0) * (y - y0)) / (y1 - y0); }
  }
  return KT[KT.length - 1][1];
}
function wpt(x, y) {
  const dx = x - 100;
  const k = Math.abs(dx) > 34.5 && y > 78 && y < 298 ? 0.9 : kAt(y);
  return +(100 + dx * k).toFixed(1);
}
// Men's figure: a little broader through the shoulders and chest, slightly
// narrower through the hips, so the build reads as a man's and not a column.
const MT = [[0, 1], [66, 1], [82, 1.07], [118, 1.05], [150, 0.98], [172, 0.98], [214, 0.97], [440, 0.98]];
function mpt(x, y) {
  const dx = x - 100;
  if (Math.abs(dx) > 34.5 && y > 78 && y < 298) return +(x + Math.sign(dx) * 2.4).toFixed(1);
  let k = 1;
  for (let i = 1; i < MT.length; i++) if (y <= MT[i][0]) { const [y0, k0] = MT[i - 1]; const [y1, k1] = MT[i]; k = k0 + ((k1 - k0) * (y - y0)) / (y1 - y0); break; }
  return +(100 + dx * k).toFixed(1);
}
// Proportions for both figures: everything is drawn on one grid, then the
// torso is shortened a little and the legs lengthened (closer to a real
// fashion figure), and for women the x is narrowed or widened by height.
const YMAP = [[0, 0], [64, 64], [236, 224], [440, 440]];
// The head was small for the body (about 1 in 10); it is scaled up around the
// chin so the figure is about 8 heads tall, like a real adult.
const HEAD = 1.15;
const hx = (x, y) => (y >= 72 ? x : 100 + (x - 100) * (y <= 60 ? HEAD : HEAD + ((1 - HEAD) * (y - 60)) / 12));
export function Y(y) {
  if (y < 60) return +(60 - (60 - y) * HEAD).toFixed(1);
  for (let i = 1; i < YMAP.length; i++) {
    if (y <= YMAP[i][0]) { const [a0, b0] = YMAP[i - 1]; const [a1, b1] = YMAP[i]; return +(b0 + ((b1 - b0) * (y - a0)) / (a1 - a0)).toFixed(1); }
  }
  return y;
}
const mapPath = (d, fx, fy) => d.replace(/([MLQCZ])([^MLQCZ]*)/g, (_, c, a) => {
  const n = a.trim() ? a.trim().split(/[\s,]+/).map(Number) : [];
  const out = [];
  for (let i = 0; i < n.length; i += 2) out.push(fx(n[i], n[i + 1]), fy(n[i + 1]));
  return c + (out.length ? out.join(' ') + ' ' : '');
});
const mapSvg = (svg, fx, fy) => svg
  .replace(/ d="([^"]+)"/g, (_, d) => ` d="${mapPath(d, fx, fy)}"`)
  .replace(/cx="([\d.]+)" cy="([\d.]+)"/g, (_, x, y) => `cx="${fx(+x, +y)}" cy="${fy(+y)}"`)
  .replace(/<(rect|text) x="([\d.]+)" y="([\d.]+)"/g, (_, t, x, y) => `<${t} x="${fx(+x, +y)}" y="${fy(+y)}"`);
const shape = (svg, sex) => { const w = sex === 'w' ? wpt : mpt; return mapSvg(svg, (x, y) => w(hx(x, y), y), Y); };

// Bottoms (and belts) are drawn with a low rise at y 194; pull the waistband up
// to the natural waist (y 174) while the crotch and legs stay where they are.
const rise = (y) => +(y <= 194 ? y - 20 : y < 236 ? 174 + ((y - 194) * 62) / 42 : y).toFixed(1);
const WAISTED = new Set(['belt', 'fanny']);
// Arms hang closer to the body (real arms fall nearly straight beside the
// hips): everything out past the torso below the shoulder swings in a little.
const ARM_IN = 6;
const armIn = (x, y) => { const dx = x - 100; return Math.abs(dx) > 34.5 && y > 100 && y < 252 ? +(x - Math.sign(dx) * ARM_IN * Math.min(1, (y - 100) / 125)).toFixed(1) : x; };

const SHEEN = '<linearGradient id="odsheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>'
  + '<linearGradient id="odvol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>';
export const TONES = ['#f1d3bd', '#d9a882', '#a8714e', '#6b4430'];
const HAIR = ['#7a5434', '#2f241f', '#1f1a17', '#161211'];

function body(tone, ghost, sex) {
  const sk = ghost ? '#e3e7ee' : TONES[tone] || TONES[1];
  const ln = ghost ? '#cfd5df' : shade(sk, -0.28);
  const fill = ghost ? sk : 'url(#odskin)';
  const torso = sym([['M', 100, 50], ['L', 92.5, 50], ['L', 92.5, 60], ['Q', 92, 71, 85, 75.5], ['Q', 75, 77.5, 68, 83], ['Q', 66, 98, 67, 114], ['Q', 66, 150, 76, 172], ['Q', 68, 190, 68, 208], ['Q', 72, 260, 78, 300], ['Q', 82, 350, 84, 392], ['L', 85, 410], ['L', 96, 410], ['L', 95, 392], ['Q', 97, 340, 97, 300], ['Q', 98, 260, 100, 232]]);
  const arm = both('M68 83 Q58 86 55 110 Q51 135 49.5 160 Q47 194 45.5 224 L52.5 226 Q55 196 58.5 162 Q62 140 66 116 Z');
  const hands = both('M45.5 222 Q41.5 236 46.5 245 Q53 245 53.5 235 L52.5 224 Z');
  const fingers = both('M45 238 Q47 243 50 244 M51 236 L52 242');
  const feet = both('M83 404 Q83 398 89 398 Q95 398 96 404 L97 414 Q89 418 81 414 Z');
  const p = (d) => `<path d="${d}" fill="${fill}" stroke="${ln}" stroke-width="1" stroke-linejoin="round"/>`;
  const hc = HAIR[tone] || HAIR[1];
  const w = sex === 'w';
  let back = '';
  let front = '';
  if (!ghost && w) {
    back = `<path d="M82 40 Q78 10 100 10 Q122 10 118 40 Q121 66 119 90 Q110 96 100 94 Q90 96 81 90 Q79 66 82 40 Z" fill="${hc}"/>`;
    front = `<path d="M84 40 Q82 14 100 13 Q118 14 116 40 Q113 24 101 22 Q92 30 86 32 Q85 36 84 40 Z" fill="${hc}"/>` + det('M97 15.5 Q90 19 86.5 29 M107 15.5 Q113 19 115.5 29 M83.2 44 Q82.4 54 83.4 64 M116.8 44 Q117.6 54 116.6 64 M84 66 Q83 78 85 88 M116 66 Q118 78 115 90', shade(hc, 0.3), 0.9, 0.5);
  } else if (!ghost) {
    front = `<path d="M83.6 38 Q80.6 22 88 15.5 Q96 9.5 106 11 Q117.5 13 117.6 26 Q118 32 116.4 38 Q115.6 30 112.6 25.6 Q105 27.6 96 25 Q90.5 24 88.2 27.6 Q85.4 31.5 83.6 38 Z" fill="${hc}"/>` + det('M89 18.5 Q97 13 108 14.5 M91 22 Q100 17.5 113 20.5 M95 24.5 Q103 21.5 112.5 24', shade(hc, 0.35), 0.9, 0.55);
  }
  const ear = (a) => (ghost ? '' : `<ellipse cx="84.2" cy="40" rx="2.3" ry="4.6" ${a}/><ellipse cx="115.8" cy="40" rx="2.3" ry="4.6" ${a}/>`);
  const head = (a) => `<ellipse cx="100" cy="38" rx="${((w ? 14.8 : 15.5) * HEAD).toFixed(1)}" ry="${((w ? 19.4 : 20) * HEAD).toFixed(1)}" ${a}/>`;
  const shadow = ghost ? '' : det('M93 66 Q100 71 107 66', '#000', 3, 0.08) + det(fingers, ln, 0.6, 0.3);
  // Face: brows, almond eyes, nose shading and lips, kept soft so it reads at phone size.
  const eye = 'M90.4 37.2 Q93.4 34.6 96.6 36.9 Q93.6 38.9 90.4 37.2 Z';
  const lip = w ? '#b4645f' : shade(sk, -0.22);
  const feat = ghost ? '' : (w ? both('M89.5 43.5 L89.5 43.5').replace(/M([\d.]+) ([\d.]+) L[\d.]+ [\d.]+/g, (_, x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.2" fill="#d9706a" opacity=".16"/>`) : '')
    + det('M88 49 Q91 56 100 58.5 Q109 56 112 49', shade(sk, -0.3), 1.6, 0.18)
    + `<path d="${both(eye)}" fill="#fbf8f4" stroke="${shade(sk, -0.45)}" stroke-width=".6"/>`
    + [93.6, 106.4].map((x) => `<circle cx="${x}" cy="36.9" r="1.35" fill="#3a2a20"/><circle cx="${x + 0.4}" cy="36.5" r=".4" fill="#fff"/>`).join('')
    + det(both('M90.2 37 Q93.4 34.2 96.8 36.6'), '#2a1d16', w ? 1.1 : 0.8, 0.85)
    + det(both(w ? 'M89.6 32.6 Q93 30.4 97 31.8' : 'M89.2 32.8 Q93 30.8 97.2 32.2'), hc, w ? 1.1 : 1.8, 0.95)
    + det('M98.8 38.5 Q98 43.6 97.2 45.4 Q99 46.9 101.2 46.4', shade(sk, -0.35), 0.9, 0.55)
    + `<path d="M95.3 50.4 Q97.8 48.9 100 49.7 Q102.2 48.9 104.7 50.4 Q100 51.3 95.3 50.4 Z" fill="${shade(lip, -0.1)}"/>`
    + `<path d="M95.6 50.6 Q100 54.4 104.4 50.6 Q100 51.5 95.6 50.6 Z" fill="${lip}" opacity="${w ? 1 : 0.8}"/>`
    ;
  // One outline around the whole body: every part's outline is drawn first and
  // all the skin on top, so there are no seams where the neck, arms and torso meet.
  const parts = [arm, hands, torso, feet];
  const edge = `fill="none" stroke="${ln}" stroke-width="2" stroke-linejoin="round"`;
  const skin = `fill="${fill}"`;
  const svg0 = back + parts.map((d) => `<path d="${d}" ${edge}/>`).join('') + ear(edge) + head(edge)
    + parts.map((d) => `<path d="${d}" ${skin}/>`).join('') + ear(skin) + head(skin) + feat + front + shadow;
  const svg = mapSvg(svg0, armIn, (y) => y);
  return shape(svg, sex);
}

const skinDef = (tone) => { const sk = TONES[tone] || TONES[1]; return `<radialGradient id="odcheek" cx=".5" cy=".55" r=".5"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient><linearGradient id="odskin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(sk, -0.12)}"/><stop offset=".35" stop-color="${shade(sk, 0.06)}"/><stop offset=".65" stop-color="${sk}"/><stop offset="1" stop-color="${shade(sk, -0.14)}"/></linearGradient>`; };

// The pieces of a look that show: a dress replaces the bottom.
export function shown(cards) {
  const list = (cards || []).map((i) => CARDS[i]).filter(Boolean);
  const dress = list.some((c) => c.dress);
  return list.filter((c) => !(dress && c.s === 'bottom'));
}

// A model wearing a look. cards: card ids; tone: 0..3; sex: 'w' or 'm'.
// tuck: shoes drawn over the pants (pants tucked into boots) instead of pants over the shoes.
export function model(cards, tone = 1, { label = 'Model wearing the look', sex = 'm', final = false, tuck = false } = {}) {
  const defs = [SHEEN, skinDef(tone)];
  const bt = (cards || []).find((i) => CARDS[i]?.s === 'bottom');
  const sh = (cards || []).find((i) => CARDS[i]?.s === 'shoes');
  const tucked = tuck && canTuck(bt, sh);
  const lay = (c) => (tucked && c.s === 'shoes' ? 3.5 : LAYER[c.s] || c.g.L || 9);
  const list = shown(cards).sort((a, b) => lay(a) - lay(b));
  // Pants over boots: only the foot shows below the hem, not the shaft beside a slim leg.
  const over = !tucked && canTuck(bt, sh);
  const cid = `odck${++uid}`;
  if (over) defs.push(`<clipPath id="${cid}"><rect x="0" y="${Y(388)}" width="200" height="60"/></clipPath>`);
  let layers = list.map((c) => (over && c.s === 'shoes' ? `<g clip-path="url(#${cid})">${garment(c, defs)}</g>` : garment(c, defs))).join('');
  layers = shape(layers, sex);
  // Each model has its own skin gradient id so pages with many models stay right.
  const sid = `odskin${++uid}`;
  // A look missing its top or bottom is shown on a plain dress form instead of a bare model.
  const form = final && (!list.some((c) => c.s === 'top') || !list.some((c) => c.s === 'bottom' || c.dress));
  const html = `<svg class="od-model" viewBox="12 -6 176 432" role="img" aria-label="${label}"><defs>${defs.join('')}<radialGradient id="odfloor"><stop offset="0" stop-color="#14284b" stop-opacity=".22"/><stop offset="1" stop-color="#14284b" stop-opacity="0"/></radialGradient></defs><ellipse cx="100" cy="418" rx="44" ry="8" fill="url(#odfloor)"/>${body(tone, form, sex)}${layers}</svg>`;
  return html.replaceAll('odskin"', `${sid}"`).replaceAll('url(#odskin)', `url(#${sid})`);
}

const CROP = { top: '32 50 136 182', dress: '30 50 140 300', bottom: '42 166 116 248', shoes: '66 316 68 112', head: '70 0 60 56', face: '74 22 52 34', neck: '66 52 68 112', torso: '34 60 132 168', hand: '118 210 70 84', wrist: '30 196 40 40' };
// A card picture: the piece on a pale dress form, cropped to where it sits.
export function art(card, sex = card.x === 'w' ? 'w' : 'm') {
  const defs = [SHEEN];
  let g = garment(card, defs);
  g = shape(g, sex);
  const [bx, by, bw, bh] = CROP[card.dress ? 'dress' : card.s === 'extra' ? card.g.v : card.s].split(' ').map(Number);
  const box = `${bx} ${Y(by)} ${bw} ${+(Y(by + bh) - Y(by)).toFixed(1)}`;
  return `<svg viewBox="${box}" role="img" aria-label="${card.n.replace(/"/g, '')}"><defs>${defs.join('')}</defs>${body(1, true, sex)}${g}</svg>`;
}

// All colorways of the same piece as card i (the colors a player can choose from).
export const colorsOf = (i) => (CARDS[i] ? CARDS.filter((c) => c.g === CARDS[i].g) : []);
// Whether card i is a color of a piece in this hand.
export const inHand = (hand, i) => !!CARDS[i] && (hand || []).some((h) => CARDS[h]?.g === CARDS[i].g);
// A piece's name without its color, like "Polo" or "Knee-high boots".
export const styleName = (i) => { const n = CARDS[i]?.g.n || ''; return n.charAt(0).toUpperCase() + n.slice(1); };

// Boots and pants: the pair where "tucked in or over" shows on the model.
const BOOTS = new Set(['chelsea', 'cowboy', 'duck', 'kneeboot', 'hightop', 'combat']);
const PANTS = new Set(['chinos', 'jeans', 'wide', 'suit', 'joggers', 'track', 'leather', 'leggings', 'cords', 'flare']);
export const canTuck = (bottom, shoes) => PANTS.has(CARDS[bottom]?.g.id) && BOOTS.has(CARDS[shoes]?.g.id) && !CARDS[bottom]?.dress;

// Cards that fit a women's ('w') or men's ('m') round.
export const fitsSex = (c, sex) => c.x === 'u' || c.x === sex;

/* ---------- Prompts ---------- */

export const PROMPTS = [
  ['First date at a rooftop bar', ['Classy', 'Loud']], ['Yacht weekend', ['Preppy', 'Classy']], ['Meeting the parents', ['Preppy', 'Classy']],
  ['Job interview at a law firm', ['Classy', 'Preppy']], ['Music festival, day three', ['Loud', 'Street']], ['Snow day with nowhere to be', ['Cozy', 'Street']],
  ['Group gym selfie', ['Sporty', 'Street']], ['Lazy Sunday brunch', ['Cozy', 'Preppy']], ['Country club tennis match', ['Preppy', 'Sporty']],
  ['Surviving the holiday rush shift', ['Sporty', 'Cozy']], ["Your ex's wedding (you must win)", ['Classy', 'Loud']], ['Karaoke night', ['Loud', 'Street']],
  ['College campus tour', ['Preppy', 'Cozy']], ['Ski lodge after-party', ['Cozy', 'Loud']], ['Influencer coffee run', ['Street', 'Loud']],
  ['Fall apple picking', ['Cozy', 'Preppy']], ["The regional manager's surprise visit", ['Classy', 'Preppy']], ['Six-hour road trip', ['Cozy', 'Sporty']],
  ['Beach bonfire', ['Cozy', 'Street']], ['Front row at fashion week', ['Loud', 'Classy']], ['Sneaker drop line at 5 a.m.', ['Street', 'Sporty']],
  ['Golf with the boss', ['Preppy', 'Sporty']], ['Ugly sweater party', ['Loud', 'Cozy']], ['Courtside seats', ['Sporty', 'Loud']],
  ['Gallery opening downtown', ['Classy', 'Street']], ['Picnic in the park', ['Preppy', 'Cozy']], ['Vintage store crawl', ['Street', 'Loud']],
  ['Holiday family photo', ['Classy', 'Cozy']], ['Game day tailgate', ['Sporty', 'Loud']], ['Store opening shift, 7 a.m.', ['Preppy', 'Sporty']],
  ['Graduation day on the lawn', ['Classy', 'Preppy']], ['Summer wedding guest', ['Classy', 'Loud']], ['First day of a summer internship', ['Preppy', 'Classy']],
  ['Bottomless brunch with friends', ['Loud', 'Cozy']], ['Steakhouse birthday dinner', ['Classy', 'Street']], ['Movie night in', ['Cozy', 'Sporty']],
];
export const STYLES = ['Preppy', 'Classy', 'Street', 'Sporty', 'Cozy', 'Loud'];
