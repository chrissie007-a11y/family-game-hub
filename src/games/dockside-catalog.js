// Dockside store catalog: racks, pieces, colors and the little clothing
// drawings. Shared by the store games (Rush Hour first). Original designs,
// no real brand names or logos.

export const COLORS = [
  { id: 'navy', name: 'Navy', hex: '#1d3461' },
  { id: 'red', name: 'Red', hex: '#c8202f' },
  { id: 'white', name: 'White', hex: '#fbfaf6' },
  { id: 'khaki', name: 'Khaki', hex: '#cdb88c' },
];
const AL = ['S', 'M', 'L', 'XL'];
export const SECTIONS = [
  { id: 'tops', name: 'Tops', items: [
    { id: 'polo', name: 'Polo', price: 59, sizes: AL },
    { id: 'oxford', name: 'Oxford', price: 69, sizes: AL },
    { id: 'sweater', name: 'Cable knit', price: 89, sizes: AL },
    { id: 'tee', name: 'Tee', price: 29, sizes: AL } ] },
  { id: 'bottoms', name: 'Bottoms', items: [
    { id: 'chinos', name: 'Chinos', price: 79, sizes: AL },
    { id: 'shorts', name: 'Shorts', price: 49, sizes: AL },
    { id: 'skirt', name: 'Skirt', price: 59, sizes: AL },
    { id: 'belt', name: 'Belt', price: 39, sizes: AL } ] },
  { id: 'outer', name: 'Outerwear', items: [
    { id: 'blazer', name: 'Blazer', price: 189, sizes: AL },
    { id: 'puffer', name: 'Puffer', price: 159, sizes: AL },
    { id: 'rain', name: 'Raincoat', price: 129, sizes: AL },
    { id: 'qzip', name: 'Quarter-zip', price: 99, sizes: AL } ] },
  { id: 'acc', name: 'Accessories', items: [
    { id: 'cap', name: 'Cap', price: 29, sizes: null },
    { id: 'sneaker', name: 'Sneakers', price: 89, sizes: ['8', '9', '10', '11'] },
    { id: 'tote', name: 'Tote', price: 45, sizes: null },
    { id: 'scarf', name: 'Scarf', price: 39, sizes: null } ] },
];
export const SEC = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
export const ITEM = Object.fromEntries(SECTIONS.flatMap((s) => s.items.map((i) => [i.id, { ...i, sec: s.id }])));
export const COL = Object.fromEntries(COLORS.map((c) => [c.id, c]));

// Simple clothing drawings, 48x48. Body is filled with the item color.
const SHAPES = {
  tee: ['M16 8 9 12 4 20 10 24 13 21 13 42H35V21L38 24 44 20 39 12 32 8Q24 14 16 8Z', 'M18 9Q24 13 30 9'],
  polo: ['M16 8 9 12 4 20 10 24 13 21 13 42H35V21L38 24 44 20 39 12 32 8Q24 12 16 8Z', 'M18 8 24 15 30 8M24 15V22'],
  oxford: ['M16 7 9 11 5 40 11 41 13 22V43H35V22L37 41 43 40 39 11 32 7Z', 'M17 7 24 14 31 7M24 14V43M24 20h.1M24 27h.1M24 34h.1'],
  sweater: ['M17 8 9 12 5 39 11 40 13 22V42H35V22L37 40 43 39 39 12 31 8Q24 14 17 8Z', 'M13 38H35M18 9Q24 14 30 9M7 35l5 1M41 35l-5 1'],
  chinos: ['M14 6H34L37 43H27L24 17 21 43H11Z', 'M14 11H34M24 11V17M17 11l1 5M31 11l-1 5'],
  shorts: ['M12 10H36L39 32H27L24 19 21 32H9Z', 'M12 15H36M24 15V19'],
  skirt: ['M16 10H32L40 39H8Z', 'M16 14H32M20 14 17 39M28 14l3 25M24 14V39'],
  belt: ['M4 19H44V29H4Z', 'M30 17H38V31H30ZM34 24H40'],
  blazer: ['M16 7 9 11 5 40 11 41 13 22V43H35V22L37 41 43 40 39 11 32 7Z', 'M16 7 24 27 32 7M20 9l-2 5 3 1M28 9l2 5-3 1M24 31h.1M24 36h.1M16 33h5'],
  puffer: ['M16 7 8 12 5 38 12 39 13 23V43H35V23L36 39 43 38 40 12 32 7Q24 11 16 7Z', 'M13 19H35M13 27H35M13 35H35M24 10V43M6 24H12M36 24H42'],
  rain: ['M17 9Q24 -1 31 9L39 12 43 40 37 41 35 22V43H13V22L11 41 5 40 9 12Z', 'M17 9Q24 15 31 9M24 12V43M15 30H21'],
  qzip: ['M17 8 9 12 5 39 11 40 13 22V42H35V22L37 40 43 39 39 12 31 8Z', 'M17 8 18 12H30L31 8M24 12V22M13 38H35'],
  cap: ['M9 31Q9 13 24 13Q37 13 37 31Z M30 31H45Q44 37 36 37H30Z', 'M24 13V31M17 15Q15 22 16 31M24 11h.1'],
  sneaker: ['M4 31Q4 23 11 22L19 19Q25 27 36 28Q44 29 44 34V37H4Z', 'M4 33H44M20 22l2 3M23 21l2 3M26 24l2 2'],
  tote: ['M9 19H39L37 43H11Z', 'M17 19Q17 7 24 7Q31 7 31 19'],
  scarf: ['M11 8H37V16H31V40L27 44 23 40V16H11Z', 'M25 44v3M28 43v3M31 41v3M11 12H37'],
};
export function icon(itemId, colorId) {
  const c = COL[colorId].hex;
  const det = colorId === 'navy' || colorId === 'red' ? 'rgba(255,255,255,.75)' : 'rgba(20,40,75,.55)';
  const [body, lines] = SHAPES[itemId];
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${body}" fill="${c}" stroke="#14284b" stroke-width="2" stroke-linejoin="round"/><path d="${lines}" fill="none" stroke="${det}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
export const label = (x) => `${COL[x.color].name} ${ITEM[x.item].name}`;
