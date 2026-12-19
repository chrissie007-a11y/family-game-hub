// Spin & Snag themes (the game's id is still 'passhand'). Every theme plays with the same eight kinds of card and
// the same scoring (see passhand-cards.js). A theme only changes what the cards
// are called, how they look and which little table they ride around on:
//   treasure: gems, maps and chests on a spinning lazy susan
//   sweets:   macarons, cones and sundaes on a sweet-shop conveyor belt
//   closet:   tees, sneakers and gowns on a two-rail clothing rack
//   pets:     kittens, goldfish and puppies on a spinning pet carousel
//   garden:   tulips, seedlings and beehives on a potting bench
// Internal ids never change (gem colors stay teal/ruby/amber/violet, map halves
// W/E), so a theme can be picked for any table without touching the database
// rules or the deck.

import {
  glyph, GEM_SET, MAP_PAIR, CHEST_OPEN, CHEST_LOCKED, SPARE_KEY, LANTERN_MAX, CROWN_FIRST, CROWN_SECOND,
  menuOf,
} from './passhand-cards.js';
import { INK, O, svg, face, shine, sparkle, badge } from './passhand-art-kit.js';
import { petsArt, gardenArt, treasureArt } from './passhand-art-more.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const sets = GEM_SET.slice(1).join(' · ');

export const THEMES = {
  treasure: {
    n: { gem: 'gem', gems: 'gems', color: 'color', W: 'west half', E: 'east half', pair: 'map', chest: 'chest', chests: 'chests', key: 'key', keys: 'keys', coinCard: 'coin', lantern: 'lantern', mirror: 'mirror', crowns: 'crowns', pile: 'cabinet' },
    id: 'treasure', name: 'Treasure Hunt', scene: 'susan', sceneName: 'lazy susan',
    blurb: 'Gems, maps and treasure chests ride a spinning lazy susan.',
    item: 'card', items: 'cards', pile: 'cabinet', where: 'on the table',
    colors: { teal: 'Teal', ruby: 'Ruby', amber: 'Amber', violet: 'Violet' },
    gem: 'gem', halves: { W: 'Map, west half', E: 'Map, east half' }, halfShort: { W: 'West', E: 'East' },
    names: { gem: 'Gem', map: 'Map half', chest: 'Chest', key: 'Key', coin: 'Coin', lantern: 'Lantern', mirror: 'Mirror', crown: 'Crown' },
    cols: { gems: 'Gems', maps: 'Maps', chests: 'Chests', coins: 'Coins', lanterns: 'Lanterns', crowns: 'Crowns' },
    coinName: (v) => plural(v, 'gold coin', 'gold coins'), coinShort: (v) => plural(v, 'coin', 'coins'),
    lockedWarn: (n) => `${plural(n, 'chest', 'chests')} without a key`,
    rules: {
      gem: `Sets of different colors score ${sets}`,
      map: `West + East = ${MAP_PAIR}`,
      chest: `${CHEST_OPEN} with a key, ${CHEST_LOCKED} without`,
      key: `Opens one chest. Spare key ${SPARE_KEY}`,
      coin: 'Worth its number',
      lantern: `1 per other kind you have, up to ${LANTERN_MAX}`,
      mirror: 'Copies any gem or map half',
      crown: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}`,
    },
    long: {
      gem: ['Gems', `A set of different colors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} color${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.`],
      map: ['Map halves', `A west and an east half make a map worth ${MAP_PAIR}. A lone half scores nothing.`],
      chest: ['Chests and keys', `Each key opens one chest for ${CHEST_OPEN}. A chest with no key costs ${Math.abs(CHEST_LOCKED)}. A spare key is worth ${SPARE_KEY}.`],
      coin: ['Coins', 'Worth their number, 1 to 3.'],
      lantern: ['Lanterns', `Each one scores 1 for every other kind of card in your cabinet, up to ${LANTERN_MAX}.`],
      mirror: ['Mirrors', 'Count as any gem color or map half, whichever scores best.'],
      crown: ['Crowns', `Stay with you all game. At the end, most crowns +${CROWN_FIRST}, second most +${CROWN_SECOND}.`],
    },
  },
  sweets: {
    n: { gem: 'macaron', gems: 'macarons', color: 'flavor', W: 'cone', E: 'scoop', pair: 'ice cream', chest: 'sundae', chests: 'sundaes', key: 'cherry', keys: 'cherries', coinCard: 'gumdrop card', lantern: 'teapot', mirror: 'bonbon', crowns: 'cupcakes', pile: 'tray' },
    id: 'sweets', name: 'Sweet Shop', scene: 'belt', sceneName: 'conveyor belt',
    blurb: 'Macarons, ice cream and sundaes roll by on a sweet-shop conveyor belt.',
    item: 'treat', items: 'treats', pile: 'tray', where: 'on the belt',
    colors: { teal: 'Pistachio', ruby: 'Raspberry', amber: 'Lemon', violet: 'Lavender' },
    gem: 'macaron', halves: { W: 'Waffle cone', E: 'Ice cream scoop' }, halfShort: { W: 'Cone', E: 'Scoop' },
    names: { gem: 'Macaron', map: 'Cone or scoop', chest: 'Sundae', key: 'Cherry', coin: 'Gumdrops', lantern: 'Teapot', mirror: 'Mystery bonbon', crown: 'Cupcake' },
    short: { mirror: 'Bonbon' },
    cols: { gems: 'Macarons', maps: 'Cones', chests: 'Sundaes', coins: 'Gumdrops', lanterns: 'Teapots', crowns: 'Cupcakes' },
    coinName: (v) => plural(v, 'gumdrop', 'gumdrops'), coinShort: (v) => plural(v, 'drop', 'drops'),
    lockedWarn: (n) => `${plural(n, 'sundae', 'sundaes')} without a cherry`,
    rules: {
      gem: `Sets of different flavors score ${sets}`,
      map: `Cone + scoop = ${MAP_PAIR}`,
      chest: `${CHEST_OPEN} with a cherry on top, ${CHEST_LOCKED} without`,
      key: `Tops one sundae. Spare cherry ${SPARE_KEY}`,
      coin: '1 point per gumdrop',
      lantern: `Goes with everything: 1 per other kind, up to ${LANTERN_MAX}`,
      mirror: 'Counts as any macaron flavor, cone or scoop',
      crown: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}`,
    },
    long: {
      gem: ['Macarons', `A set of different flavors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} flavor${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.`],
      map: ['Cones and scoops', `A cone and a scoop make an ice cream worth ${MAP_PAIR}. A lone cone or scoop scores nothing.`],
      chest: ['Sundaes and cherries', `Each cherry tops one sundae for ${CHEST_OPEN}. A sundae with no cherry costs ${Math.abs(CHEST_LOCKED)}. A spare cherry is worth ${SPARE_KEY}.`],
      coin: ['Gumdrops', '1 point per gumdrop, 1 to 3.'],
      lantern: ['Teapots', `Tea goes with everything: each pot scores 1 for every other kind of treat on your tray, up to ${LANTERN_MAX}.`],
      mirror: ['Mystery bonbons', 'Count as any macaron flavor, a cone or a scoop, whichever scores best.'],
      crown: ['Cupcakes', `Stay with you all game. At the end, most cupcakes +${CROWN_FIRST}, second most +${CROWN_SECOND}.`],
    },
  },
  closet: {
    n: { gem: 'tee', gems: 'tees', color: 'color', W: 'left sneaker', E: 'right sneaker', pair: 'pair', chest: 'gown', chests: 'gowns', key: 'hanger', keys: 'hangers', coinCard: 'sock card', lantern: 'handbag', mirror: 'mirror', crowns: 'sunglasses', pile: 'closet' },
    id: 'closet', name: 'Closet Swap', scene: 'rack', sceneName: 'clothing rack',
    blurb: 'Tees, sneakers and gowns slide along a rolling clothing rack.',
    item: 'piece', items: 'pieces', pile: 'closet', where: 'on the rack',
    colors: { teal: 'Mint', ruby: 'Cherry', amber: 'Mustard', violet: 'Lilac' },
    gem: 'tee', halves: { W: 'Left sneaker', E: 'Right sneaker' }, halfShort: { W: 'Left', E: 'Right' },
    names: { gem: 'Tee', map: 'Sneaker', chest: 'Gown', key: 'Hanger', coin: 'Socks', lantern: 'Handbag', mirror: 'Mirror', crown: 'Sunglasses' },
    cols: { gems: 'Tees', maps: 'Sneakers', chests: 'Gowns', coins: 'Socks', lanterns: 'Handbags', crowns: 'Sunglasses' },
    coinName: (v) => plural(v, 'pair of socks', 'pairs of socks'), coinShort: (v) => plural(v, 'pair', 'pairs'),
    lockedWarn: (n) => `${plural(n, 'gown', 'gowns')} without a hanger`,
    rules: {
      gem: `Sets of different colors score ${sets}`,
      map: `Left + right = ${MAP_PAIR}`,
      chest: `${CHEST_OPEN} on a hanger, ${CHEST_LOCKED} crumpled without`,
      key: `Holds one gown. Spare hanger ${SPARE_KEY}`,
      coin: '1 point per pair',
      lantern: `Goes with everything: 1 per other kind, up to ${LANTERN_MAX}`,
      mirror: 'Copies any tee color or either sneaker',
      crown: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}`,
    },
    long: {
      gem: ['Tees', `A set of different colors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} color${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.`],
      map: ['Sneakers', `A left and a right make a pair worth ${MAP_PAIR}. A lone sneaker scores nothing.`],
      chest: ['Gowns and hangers', `Each hanger holds one gown for ${CHEST_OPEN}. A gown with no hanger ends up crumpled and costs ${Math.abs(CHEST_LOCKED)}. A spare hanger is worth ${SPARE_KEY}.`],
      coin: ['Socks', '1 point per pair, 1 to 3.'],
      lantern: ['Handbags', `A good bag goes with everything: each one scores 1 for every other kind of piece in your closet, up to ${LANTERN_MAX}.`],
      mirror: ['Mirrors', 'Copy any tee color or either sneaker, whichever scores best.'],
      crown: ['Sunglasses', `Stay with you all game. At the end, most sunglasses +${CROWN_FIRST}, second most +${CROWN_SECOND}.`],
    },
  },
  pets: {
    n: { gem: 'kitten', gems: 'kittens', color: 'color', W: 'fishbowl', E: 'goldfish', pair: 'home', chest: 'puppy', chests: 'puppies', key: 'bone', keys: 'bones', coinCard: 'treat card', lantern: 'ball of yarn', mirror: 'parrot', crowns: 'ribbons', pile: 'playpen' },
    id: 'pets', name: 'Pet Shop', scene: 'susan', sceneName: 'pet carousel',
    blurb: 'Kittens, goldfish and puppies twirl by on a pet-shop carousel.',
    item: 'pet', items: 'pets', pile: 'playpen', where: 'on the carousel',
    colors: { teal: 'Smoky', ruby: 'Ginger', amber: 'Cream', violet: 'Lilac' },
    gem: 'kitten', halves: { W: 'Fishbowl', E: 'Goldfish' }, halfShort: { W: 'Bowl', E: 'Fish' },
    names: { gem: 'Kitten', map: 'Bowl or fish', chest: 'Puppy', key: 'Bone', coin: 'Fish treats', lantern: 'Ball of yarn', mirror: 'Parrot', crown: 'Blue ribbon' },
    short: { lantern: 'Yarn', crown: 'Ribbon' },
    cols: { gems: 'Kittens', maps: 'Fishbowls', chests: 'Puppies', coins: 'Treats', lanterns: 'Yarn', crowns: 'Ribbons' },
    coinName: (v) => plural(v, 'fish treat', 'fish treats'), coinShort: (v) => plural(v, 'treat', 'treats'),
    lockedWarn: (n) => `${plural(n, 'puppy', 'puppies')} without a bone`,
    rules: {
      gem: `Sets of different colors score ${sets}`,
      map: `Fishbowl + goldfish = ${MAP_PAIR}`,
      chest: `${CHEST_OPEN} with a bone, ${CHEST_LOCKED} without (it chews your shoes)`,
      key: `Keeps one puppy happy. Spare bone ${SPARE_KEY}`,
      coin: '1 point per treat',
      lantern: `Everyone loves yarn: 1 per other kind, up to ${LANTERN_MAX}`,
      mirror: 'Copies any kitten color, a bowl or a fish',
      crown: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}`,
    },
    long: {
      gem: ['Kittens', `A set of different colors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} color${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.`],
      map: ['Fishbowls and goldfish', `A bowl and a fish make a home worth ${MAP_PAIR}. A lone bowl or fish scores nothing.`],
      chest: ['Puppies and bones', `Each bone keeps one puppy happy for ${CHEST_OPEN}. A puppy with no bone chews your shoes and costs ${Math.abs(CHEST_LOCKED)}. A spare bone is worth ${SPARE_KEY}.`],
      coin: ['Fish treats', '1 point per treat, 1 to 3.'],
      lantern: ['Balls of yarn', `Every pet loves yarn: each ball scores 1 for every other kind of pet in your playpen, up to ${LANTERN_MAX}.`],
      mirror: ['Parrots', 'Copy any kitten color, a fishbowl or a goldfish, whichever scores best.'],
      crown: ['Blue ribbons', `Stay with you all game. At the end, most ribbons +${CROWN_FIRST}, second most +${CROWN_SECOND}.`],
    },
  },
  garden: {
    n: { gem: 'tulip', gems: 'tulips', color: 'color', W: 'pot', E: 'seedling', pair: 'potted plant', chest: 'hive', chests: 'hives', key: 'bee', keys: 'bees', coinCard: 'berry card', lantern: 'sunflower', mirror: 'seed packet', crowns: 'gnomes', pile: 'garden' },
    id: 'garden', name: 'Garden Party', scene: 'belt', sceneName: 'potting bench',
    blurb: 'Tulips, seedlings and beehives slide along a garden potting bench.',
    item: 'plant', items: 'plants', pile: 'garden', where: 'on the bench',
    colors: { teal: 'Peach', ruby: 'Red', amber: 'Yellow', violet: 'Purple' },
    gem: 'tulip', halves: { W: 'Flower pot', E: 'Seedling' }, halfShort: { W: 'Pot', E: 'Seedling' },
    names: { gem: 'Tulip', map: 'Pot or seedling', chest: 'Beehive', key: 'Bee', coin: 'Strawberries', lantern: 'Sunflower', mirror: 'Mystery seeds', crown: 'Garden gnome' },
    short: { mirror: 'Seeds', crown: 'Gnome' },
    cols: { gems: 'Tulips', maps: 'Pots', chests: 'Hives', coins: 'Berries', lanterns: 'Sunflowers', crowns: 'Gnomes' },
    coinName: (v) => plural(v, 'strawberry', 'strawberries'), coinShort: (v) => plural(v, 'berry', 'berries'),
    lockedWarn: (n) => `${plural(n, 'hive', 'hives')} without a bee`,
    rules: {
      gem: `Sets of different colors score ${sets}`,
      map: `Pot + seedling = ${MAP_PAIR}`,
      chest: `${CHEST_OPEN} with a bee, ${CHEST_LOCKED} empty`,
      key: `Moves into one hive. Spare bee ${SPARE_KEY}`,
      coin: '1 point per strawberry',
      lantern: `Sunshine helps everything: 1 per other kind, up to ${LANTERN_MAX}`,
      mirror: 'Grows into any tulip color, a pot or a seedling',
      crown: `Kept all game. Most +${CROWN_FIRST}, second +${CROWN_SECOND}`,
    },
    long: {
      gem: ['Tulips', `A set of different colors scores ${GEM_SET.slice(1).map((p, i) => `${i + 1} color${i ? 's' : ''} ${p}`).join(', ')}. Repeats start a new set.`],
      map: ['Pots and seedlings', `A pot and a seedling make a potted plant worth ${MAP_PAIR}. A lone pot or seedling scores nothing.`],
      chest: ['Beehives and bees', `Each bee moves into one hive for ${CHEST_OPEN}. An empty hive costs ${Math.abs(CHEST_LOCKED)}. A spare bee is worth ${SPARE_KEY}.`],
      coin: ['Strawberries', '1 point per strawberry, 1 to 3.'],
      lantern: ['Sunflowers', `Sunshine helps everything grow: each sunflower scores 1 for every other kind of plant in your garden, up to ${LANTERN_MAX}.`],
      mirror: ['Mystery seeds', 'Grow into any tulip color, a pot or a seedling, whichever scores best.'],
      crown: ['Garden gnomes', `Stay with you all game. At the end, most gnomes +${CROWN_FIRST}, second most +${CROWN_SECOND}.`],
    },
  },
};
export const THEME_ORDER = ['sweets', 'closet', 'pets', 'garden', 'treasure'];
export const DEFAULT_THEME = 'sweets';
const cap = (w) => w[0].toUpperCase() + w.slice(1);

// Rule wording for the b and c rules (see the menu in passhand-cards.js).
// The a rules use each theme's own hand-written rules and long text.
function twists(n) {
  return {
    gem: {
      b: [`Same ${n.color}s: 1 · 3 · 6 · 10`, `Group the same ${n.color}: one alone scores 1, two score 3, three score 6, four score 10. A fifth starts a new group.`],
      c: [`Favorite ${n.color} 3 each, others 1`, `Each ${n.gem} of your most-collected ${n.color} scores 3. Every other ${n.gem} scores 1.`],
    },
    map: {
      b: ['Pairs score 4, then 8, then 12', `A ${n.W} and a ${n.E} make a ${n.pair}. Your first scores 4, the second 8, the third 12, and so on.`],
      c: [`${cap(n.pair)} 9, a lone one −2`, `A ${n.W} and a ${n.E} make a ${n.pair} worth 9. Each one left without a partner costs 2.`],
    },
    chest: {
      b: [`First one 12, more 6 each. Without a ${n.key} −3`, `Your first ${n.chest} with a ${n.key} scores 12, each one after that 6. A ${n.chest} with no ${n.key} costs 3. Spare ${n.keys} score nothing.`],
      c: [`2 per ${n.key} you hold, up to 8`, `Every ${n.chest} scores 2 for each ${n.key} you hold, up to 8. No ${n.keys}, no points, but no penalty either.`],
    },
    key: {
      b: [`Goes with one ${n.chest}. Spares score 0`],
      c: [`Makes every ${n.chest} worth 2 more`],
    },
    coin: {
      b: ['Its number. A 1-2-3 run +4', 'Worth their number, plus 4 for each set of a 1, a 2 and a 3.'],
      c: ['Its number. Three of a number +5', 'Worth their number, plus 5 for every three with the same number.'],
    },
    lantern: {
      b: ['1 · 3 · 6 · 10 · 15 for 1 to 5', `The more the better: one ${n.lantern} scores 1, two score 3, three score 6, four score 10, five score 15.`],
      c: [`2 per ${n.gem} you have, up to 8`, `Each ${n.lantern} scores 2 for every ${n.gem} in your ${n.pile}, up to 8.`],
    },
    mirror: {
      b: [`Triples the next ${n.coinCard} you snag`, `The next ${n.coinCard} you snag after it counts triple. Snag it late and it may do nothing.`],
      c: [`Counts as a ${n.chest} or a ${n.key}`, `Counts as a ${n.chest} or a ${n.key}, whichever scores best.`],
    },
    crown: {
      b: ['Kept all game. Most +6, fewest −6', `Stay with you all game. At the end, most ${n.crowns} +6, fewest −6.`],
      c: ['Kept all game. 3 points each at the end', 'Stay with you all game. Each one is worth 3 at the end.'],
    },
  };
}

// A theme with this table's rule mix applied to its rule text.
export function themeOf(room) {
  const base = THEMES[room?.settings?.theme] || THEMES[DEFAULT_THEME];
  const menu = menuOf(room);
  const tw = twists(base.n);
  const rules = { ...base.rules };
  const long = {};
  const twisted = {};
  for (const k of Object.keys(base.rules)) {
    const slot = k === 'key' ? 'chest' : k;
    const v = menu[slot];
    if (v !== 'a' && tw[k]?.[v]) { rules[k] = tw[k][v][0]; twisted[k] = true; }
  }
  for (const [k, [title, text]] of Object.entries(base.long)) {
    const v = menu[k];
    long[k] = [title, v !== 'a' && tw[k]?.[v]?.[1] ? tw[k][v][1] : text];
  }
  return { ...base, rules, long, menu, twisted };
}

/* ---------- Names ---------- */

export function cardName(T, c) {
  if (c.k === 'gem') return `${T.colors[c.v] || ''} ${T.gem}`;
  if (c.k === 'map') return T.halves[c.v] || T.names.map;
  if (c.k === 'coin') return T.coinName(Number(c.v) || 0);
  return T.names[c.k] || c.k;
}
export function shortName(T, c) {
  if (c.k === 'gem') return T.colors[c.v] || T.names.gem;
  if (c.k === 'map') return T.halfShort[c.v] || T.names.map;
  if (c.k === 'coin') return T.coinShort(Number(c.v) || 0);
  return T.short?.[c.k] || T.names[c.k] || c.k;
}

/* ---------- Cute art (64 x 64, filled, with little faces) ---------- */

// Sweet Shop
const MACARON = { teal: ['#b8e0a2', '#8fc477'], ruby: ['#f7a1bb', '#e47896'], amber: ['#f8de78', '#e9c247'], violet: ['#cdb5f2', '#a98ce0'] };
const sweetsArt = {
  gem: (v) => {
    const [c, d] = MACARON[v] || MACARON.ruby;
    return svg(`<ellipse cx="32" cy="45" rx="21" ry="9" fill="${c}" ${O}/>
      <path d="M12 41.5c3 1.6 3-1.6 6 0s3-1.6 6 0 3-1.6 6 0 3-1.6 6 0 3-1.6 6 0 3-1.6 6 0 3-1.6 6 0" fill="none" stroke="${d}" stroke-width="2"/>
      <rect x="12.5" y="33" width="39" height="7.5" rx="3.5" fill="#fff6e6" ${O}/>
      <path d="M11 29c0-9 9.4-15 21-15s21 6 21 15c0 3-3 5-6 5H17c-3 0-6-2-6-5z" fill="${c}" ${O}/>
      <path d="M14 33.3c2.5-1.5 2.5 1.5 5 0s2.5 1.5 5 0 2.5 1.5 5 0 2.5 1.5 5 0 2.5 1.5 5 0 2.5 1.5 5 0 2.5 1.5 5 0" fill="none" stroke="${d}" stroke-width="1.8"/>
      ${shine(20, 20)}${face(32, 25)}`);
  },
  map: (v) => (v === 'W'
    ? svg(`<path d="M15 22h34L33.5 59a1.6 1.6 0 0 1-3 0z" fill="#e9b26b" ${O}/>
      <path d="M21 30l12 12M27 24l13 13M17.5 26l13 13M33 24l9 9M41.5 26.5L23 45M35 24L20 39M28 24l-9.5 9.5M45 30L27 48" stroke="#c98a45" stroke-width="1.6" fill="none"/>
      <path d="M15 22h34L33.5 59a1.6 1.6 0 0 1-3 0z" fill="none" ${O}/>
      <rect x="12" y="16" width="40" height="9" rx="4.5" fill="#f3c98a" ${O}/>${face(32, 33, 0.9)}`)
    : svg(`<path d="M12 36c-1-12 8.5-22 20-22s21 10 20 22c-.3 3-2.5 3.6-3.6 6.6-.8 2.2-3.4 2.2-4 0-.8-3-3.4-3.3-4.4-.6-1 2.8-4.5 3-5.3 0-.8-2.8-3.6-3-4.6-.2-1 2.6-4.2 2.4-4.6-.4-.6-3.2-3.2-3.6-4.6-1-1.4 2.6-4.6 1.4-4.6-1.6-.1-1.6-4-1.4-4.3-2.8z" fill="#f9b3cb" ${O}/>
      <path d="M22 22l3 1.5M40 20l2.5-2M45 28l2.4 1M18 31l2-2M36 16l3 .6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M28 18l1.6 2.6M49 34l-2.6 1" stroke="#7cc8f0" stroke-width="2.4" stroke-linecap="round"/>
      ${shine(20, 23)}${face(32, 31)}`)),
  chest: () => svg(`<path d="M28 50h8v6h-8z" fill="#cfe9f5" ${O}/><rect x="20" y="55" width="24" height="5" rx="2.5" fill="#cfe9f5" ${O}/>
      <circle cx="22" cy="25" r="8" fill="#fff3da" ${O}/><circle cx="42" cy="25" r="8" fill="#9a6a4a" ${O}/><circle cx="32" cy="21" r="9" fill="#f9b3cb" ${O}/>
      <path d="M11 28h42c0 13-9.5 22-21 22S11 41 11 28z" fill="#dff1fa" fill-opacity=".95" ${O}/>
      <path d="M15 32h34" stroke="#b5dff1" stroke-width="2"/>
      <circle cx="32" cy="9" r="4.5" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="2 2.4" opacity=".55"/>
      ${shine(18, 36, 2.5, 4.5, 20)}${face(32, 39)}`),
  key: () => svg(`<path d="M24 40C26 28 30 18 40 10M40 44c0-13-1-24 0-34" fill="none" stroke="#5e8f3c" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M40 10c5-5 13-4 15 0-4 4-11 4-15 0z" fill="#8bcf6b" ${O}/>
      <circle cx="22" cy="45" r="11" fill="#ec4d66" ${O}/><circle cx="42" cy="47" r="10" fill="#ec4d66" ${O}/>
      ${shine(17, 40)}${shine(38, 42.5, 2.5, 1.5)}${face(22, 46, 0.7)}${face(42, 48, 0.65)}`),
  coin: (v) => {
    const n = Math.max(1, Math.min(3, Number(v) || 1));
    const cols = ['#ff9d5c', '#7fd18e', '#f58fbf'];
    const spots = n === 1 ? [[32, 44, 1.2]] : n === 2 ? [[22, 46, 1], [42, 46, 1]] : [[18, 48, 0.85], [46, 48, 0.85], [32, 34, 0.85]];
    const drop = ([x, y, s], i) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-12 8c-2 0-3-1-3-3C-15-6-8-14 0-14S15-6 15 5c0 2-1 3-3 3z" fill="${cols[i]}" ${O}/>
      <circle cx="-5" cy="-2" r="1.3" fill="#fff" opacity=".85"/><circle cx="3" cy="-7" r="1.1" fill="#fff" opacity=".85"/><circle cx="7" cy="1" r="1.2" fill="#fff" opacity=".85"/><circle cx="-1" cy="3" r="1" fill="#fff" opacity=".85"/>${face(0, -1, 0.75)}</g>`;
    return svg(spots.map(drop).join('') + badge(n));
  },
  lantern: () => svg(`<path d="M24 14c-2-4 1-6 0-9M33 13c-2-4 1-6 0-9" fill="none" stroke="#c9b8c4" stroke-width="2" stroke-linecap="round"/>
      <path d="M47 33c7-1 9 4 9 7s-4 7-9 7" fill="none" ${O} stroke-width="3.4"/><path d="M47 33c7-1 9 4 9 7s-4 7-9 7" fill="none" stroke="#a8d9ec" stroke-width="1.4"/>
      <path d="M16 35L6 27c-1.5 3 0 6 2 7l8 9z" fill="#a8d9ec" ${O}/>
      <ellipse cx="32" cy="40" rx="17" ry="15" fill="#a8d9ec" ${O}/>
      <path d="M17 33c4 3 26 3 30 0" fill="none" stroke="#fff" stroke-width="2.4" opacity=".8"/>
      <path d="M21 26c2-5 20-5 22 0" fill="#f7a1bb" ${O}/><circle cx="32" cy="20" r="3.2" fill="#f7a1bb" ${O}/>
      ${face(32, 42)}`),
  mirror: () => svg(`<path d="M15 22L7 16l2 10-2 10 8-6M49 22l8-6-2 10 2 10-8-6" fill="#ffd36e" ${O}/>
      <circle cx="32" cy="26" r="17" fill="#ffe1ee" ${O}/>
      <path d="M19 15c4 6 4 16 0 22M45 15c-4 6-4 16 0 22" fill="none" stroke="#c9b0f0" stroke-width="3"/>
      <path d="M26 15c2 6 2 16 0 22M38 15c-2 6-2 16 0 22" fill="none" stroke="#9ed8c2" stroke-width="3"/>
      <circle cx="32" cy="26" r="17" fill="none" ${O}/>
      <text x="32" y="32" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="16" fill="${INK}">?</text>
      ${sparkle(12, 50, 4, '#ffd36e')}${sparkle(52, 50, 3, '#f7a1bb')}${sparkle(32, 54, 3.4, '#9ed8c2')}`),
  crown: () => svg(`<path d="M15 36h34l-4 22H19z" fill="#9ad5dd" ${O}/><path d="M24 37l1.5 20M32 37v21M40 37l-1.5 20" stroke="#6eb7c2" stroke-width="2"/>
      <path d="M13 36c-3 0-4-5 0-7 0-7 6-9 9-7 2-6 8-8 12-6 4-3 10 0 10 5 5-1 8 4 5 8 3 2 2 7-1 7z" fill="#ffa8cb" ${O}/>
      <path d="M19 27l2 1M27 22l2-1M38 22l1.6 1.6M44 29l1.8-.6M33 29l-.4 2M24 31l1.6-.6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M26 25l1 2M41 27l-1.4 1.4" stroke="#7cc8f0" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M32 3.5l2.3 4.6 5.1.7-3.7 3.6.9 5-4.6-2.4-4.6 2.4.9-5-3.7-3.6 5.1-.7z" fill="#ffd36e" ${O} stroke-width="1.8"/>
      ${face(32, 46, 0.95)}`),
};

// Closet Swap
const TEE = { teal: ['#9fdcc5', '#6fbfa4'], ruby: ['#f48b9c', '#d8687b'], amber: ['#f4c75c', '#d9a733'], violet: ['#c6a9f0', '#a185d8'] };
const sneaker = (flip) => `<g ${flip ? 'transform="translate(64 0) scale(-1 1)"' : ''}>
    <path d="M8 46c0-6 1-12 3-17 1-3 4-4 7-3l8 3c3 1 5 4 9 5l14 4c5 1.5 8 4 8 8v1c0 2-1 3-3 3H11c-2 0-3-2-3-4z" fill="#fff" ${O}/>
    <path d="M8.5 44h48v3c0 3-1.6 5-4 5H12c-2.4 0-3.5-2-3.5-4z" fill="#ffd9a8" ${O}/>
    <path d="M14 30c4 5 6 10 6 14M23 28.5c3 3 6 9 7 15" fill="none" stroke="#7cc6f0" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M27 31l4-3M31 33l4-3M35 34.5l3.5-3" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    ${face(45, 41, 0.75)}
  </g>`;
const closetArt = {
  gem: (v) => {
    const [c, d] = TEE[v] || TEE.ruby;
    return svg(`<path d="M22 11l-14 9c-2 1.3-2.4 3.6-1.4 5.4l3.6 6.4c.9 1.6 3 2 4.5 1l3.3-2.3V53c0 1.7 1.3 3 3 3h21c1.7 0 3-1.3 3-3V30.5l3.3 2.3c1.5 1 3.6.6 4.5-1l3.6-6.4c1-1.8.6-4.1-1.4-5.4l-14-9c-2.4 3.4-6 5.2-10 5.2s-7.6-1.8-10-5.2z" fill="${c}" ${O}/>
      <path d="M22 11c2.4 3.4 6 5.2 10 5.2s7.6-1.8 10-5.2" fill="none" stroke="${d}" stroke-width="3"/>
      <path d="M21 50h22M24 50v6M28 50v6M32 50v6M36 50v6M40 50v6" stroke="${d}" stroke-width="1.8"/>
      <path d="M8.6 28.5l4.2-2.6M55.4 28.5l-4.2-2.6" stroke="${d}" stroke-width="1.8"/>
      <path d="M38 40.5c0-1.6 2.4-2.4 3.2-.6.8-1.8 3.2-1 3.2.6 0 1.8-3.2 3.6-3.2 3.6s-3.2-1.8-3.2-3.6z" fill="#fff" opacity=".85"/>
      ${face(30, 32)}`);
  },
  map: (v) => svg(`${sneaker(v === 'W')}
      <circle cx="${v === 'W' ? 51 : 13}" cy="14" r="8" fill="#fff" ${O}/><text x="${v === 'W' ? 51 : 13}" y="18.3" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="12" fill="${INK}">${v === 'W' ? 'L' : 'R'}</text>`),
  chest: () => svg(`<path d="M25 8c0 6-2 10-3 13h20c-1-3-3-7-3-13l-3 1.6c-1 2-5 2-6 0z" fill="#f7a8cf" ${O}/>
      <path d="M22 21h20l2 4H20z" fill="#ffd36e" ${O}/>
      <path d="M20 25h24c4 9 9 18 12 28 .5 1.6-.6 3-2.2 3H10.2c-1.6 0-2.7-1.4-2.2-3 3-10 8-19 12-28z" fill="#f7a8cf" ${O}/>
      <path d="M22 30c-3 8-6 16-8 24M32 29v26M42 30c3 8 6 16 8 24" fill="none" stroke="#e57fb0" stroke-width="1.8"/>
      ${sparkle(17, 44, 2.6)}${sparkle(46, 40, 2.2)}${sparkle(36, 50, 2)}${face(32, 14.5, 0.7)}`),
  key: () => svg(`<path d="M28 15a4.5 4.5 0 1 1 6 4.2c-1.2.5-2 1.6-2 2.8v4" fill="none" stroke="#a7adb8" stroke-width="3" stroke-linecap="round"/>
      <path d="M32 25L7 42c-2 1.4-1 4 1.4 4h47.2c2.4 0 3.4-2.6 1.4-4z" fill="#dfa868" ${O}/>
      <path d="M32 31L17 41h30z" fill="#fff6ea" ${O}/>
      ${shine(22, 36, 3, 1.4, -34)}${face(32, 37, 0.62)}`),
  coin: (v) => {
    const n = Math.max(1, Math.min(3, Number(v) || 1));
    const cols = [['#ff9db5', '#fff'], ['#8fd3f0', '#ffe27a'], ['#b7e49a', '#ffffff']];
    const spots = n === 1 ? [[28, 0, 1]] : n === 2 ? [[19, -6, 0.86], [35, 6, 0.86]] : [[13, -8, 0.78], [27, 2, 0.78], [41, 10, 0.78]];
    const sock = ([x, r, s], i) => `<g transform="translate(${x} ${10 + i * 1.5}) rotate(${r}) scale(${s})">
      <path d="M0 0h16v26c0 4 2 6-2 10l-8 7c-4 3.5-10 3-12.5-1.5-2.5-4.5-.5-8 3-10L0 27z" fill="${cols[i][0]}" ${O}/>
      <path d="M0 9h16M0 15h16M0 21h16" stroke="${cols[i][1]}" stroke-width="2.6"/>
      <rect x="-1" y="-2" width="18" height="6" rx="2" fill="#fff" ${O}/>
      ${face(6, 34, 0.6)}</g>`;
    return svg(spots.map(sock).join('') + badge(n));
  },
  lantern: () => svg(`<path d="M21 26c0-12 22-12 22 0" fill="none" ${O} stroke-width="3.6"/><path d="M21 26c0-12 22-12 22 0" fill="none" stroke="#f7c08f" stroke-width="1.4"/>
      <path d="M13 26h38l-3 27c-.2 1.8-1.7 3-3.5 3h-25c-1.8 0-3.3-1.2-3.5-3z" fill="#f59c6b" ${O}/>
      <path d="M13 26h38l-2 10c-5 3-12 4.5-17 4.5S20 39 15 36z" fill="#f7b588" ${O}/>
      <rect x="28.5" y="35.5" width="7" height="6" rx="2" fill="#ffd36e" ${O}/>
      ${face(32, 48, 0.85)}`),
  mirror: () => svg(`<path d="M24 47l-6 12M40 47l6 12M32 49v10" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="32" cy="27" rx="15" ry="21" fill="#f2c66d" ${O}/>
      <ellipse cx="32" cy="27" rx="10.5" ry="16.5" fill="#d9eefa" ${O}/>
      <path d="M26 18c1.4-3 3.6-4.4 6-4.6M25 24l6-6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
      ${sparkle(52, 12, 3.6, '#ffd36e')}${sparkle(11, 20, 2.8, '#f7a8cf')}${face(32, 31, 0.8)}`),
  crown: () => svg(`<path d="M9 29h46" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <path d="M10 27l-4-7M54 27l4-7" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M30 28c0 9-5 15-11 15S9 37 10 28z" fill="#ff7aa2" ${O}/><path d="M34 28c0 9 5 15 11 15s10-6 9-15z" fill="#ff7aa2" ${O}/>
      <path d="M28.5 31c0-2 2-3.5 3.5-3.5s3.5 1.5 3.5 3.5" fill="none" ${O}/>
      ${shine(16, 32, 3, 1.8, -40)}${shine(41, 32, 3, 1.8, -40)}
      ${sparkle(52, 12, 4, '#ffd36e')}${sparkle(12, 50, 3, '#ffd36e')}
      <path d="M27 50q5 4 10 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`),
};

// The art for one card in a theme.
export function art(T, c) {
  if (T.id === 'sweets') return sweetsArt[c.k]?.(c.v) || '';
  if (T.id === 'closet') return closetArt[c.k]?.(c.v) || '';
  if (T.id === 'pets') return petsArt[c.k]?.(c.v) || '';
  if (T.id === 'garden') return gardenArt[c.k]?.(c.v) || '';
  return treasureArt[c.k]?.(c.v) || glyph(c);
}
