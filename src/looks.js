// A player's look: a color, a pattern and an icon, picked separately.
//
// It is saved as one piece of text, "color.pattern.icon" (red.dots.cat), in
// the same `color` field every game already uses. Older saves hold just a
// color ("red"), which still works: it gets that color's original icon.
// The hub, every game and Cozy Isles all draw looks from this file.
// To add a choice, add a line below. Never change or reuse an id.

import './looks.css';

// Two players at one table can't share a color, so pieces are easy to tell
// apart on a board. Patterns and icons can be shared.
export const COLORS = [
  { id: 'blue',     name: 'Blue',     hex: '#3b6fd8', ink: '#ffffff', symbol: 'star' },
  { id: 'orange',   name: 'Orange',   hex: '#f08a24', ink: '#ffffff', symbol: 'dot' },
  { id: 'sky',      name: 'Teal',     hex: '#159a92', ink: '#ffffff', symbol: 'kitten' }, // id kept as 'sky' so saved profiles still work
  { id: 'red',      name: 'Red',      hex: '#d9433b', ink: '#ffffff', symbol: 'triangle' },
  { id: 'yellow',   name: 'Yellow',   hex: '#f4cf3a', ink: '#4a3a00', symbol: 'flower' },
  { id: 'plaid',    name: 'Orchid',   hex: '#a855b5', ink: '#ffffff', symbol: 'none', pattern: 'party' }, // was the plaid token
  { id: 'green',    name: 'Green',    hex: '#3aa655', ink: '#ffffff', symbol: 'leaf' },
  { id: 'purple',   name: 'Purple',   hex: '#6b41bf', ink: '#ffffff', symbol: 'moon' },
  { id: 'white',    name: 'White',    hex: '#fbfaf6', ink: '#2f8f4e', symbol: 'helmet' },
  { id: 'black',    name: 'Black',    hex: '#2b2b2e', ink: '#ffffff', symbol: 'skull' },
  { id: 'pink',     name: 'Pink',     hex: '#f27fb4', ink: '#5a1236', symbol: 'heart' },
  { id: 'coral',    name: 'Coral',    hex: '#ff8168', ink: '#5a1a0c', symbol: 'fish' },
  { id: 'burgundy', name: 'Burgundy', hex: '#8a1f40', ink: '#ffffff', symbol: 'cherry' },
  { id: 'brown',    name: 'Brown',    hex: '#7d4f2d', ink: '#ffffff', symbol: 'bear' },
  { id: 'gold',     name: 'Gold',     hex: '#bf922b', ink: '#ffffff', symbol: 'crown' },
  { id: 'lime',     name: 'Lime',     hex: '#a9d43a', ink: '#2c4207', symbol: 'cactus' },
  { id: 'mint',     name: 'Mint',     hex: '#93e0c3', ink: '#0d4a38', symbol: 'bunny' },
  { id: 'ice',      name: 'Sky blue', hex: '#8fcdf5', ink: '#12395a', symbol: 'snowflake' },
  { id: 'navy',     name: 'Navy',     hex: '#1f3570', ink: '#ffffff', symbol: 'anchor' },
  { id: 'lavender', name: 'Lavender', hex: '#c6b4f2', ink: '#3a2470', symbol: 'butterfly' },
];

// Each pattern is a small repeating square: size, then the art in two shades
// (a = soft, b = stronger) worked out from the player's color.
export const PATTERNS = [
  { id: 'solid',    name: 'Solid' },
  { id: 'stripes',  name: 'Stripes',    size: 5, turn: 45, art: (a) => `<rect width="2.3" height="5" fill="${a}"/>` },
  { id: 'dots',     name: 'Polka dots', size: 6, art: (a) => `<circle cx="1.5" cy="1.5" r="1.15" fill="${a}"/><circle cx="4.5" cy="4.5" r="1.15" fill="${a}"/>` },
  { id: 'gingham',  name: 'Gingham',    size: 6, art: (a) => `<rect width="3" height="6" fill="${a}" opacity=".6"/><rect width="6" height="3" fill="${a}" opacity=".6"/>` },
  { id: 'plaid',    name: 'Plaid',      size: 8, art: (a, b) => `<rect width="3.4" height="8" fill="${a}" opacity=".6"/><rect width="8" height="3.4" fill="${a}" opacity=".6"/><path d="M5.7 0V8M0 5.7H8" stroke="${b}" stroke-width=".8"/>` },
  { id: 'party',    name: 'Party plaid', size: 9, art: () => '<rect width="9" height="4" fill="#009696" opacity=".55"/><rect width="4" height="9" fill="#ff69b4" opacity=".6"/>' },
  { id: 'zigzag',   name: 'Zigzag',     size: 6, art: (a) => `<path d="M0 4.5 3 1.5 6 4.5" fill="none" stroke="${a}" stroke-width="1.7" stroke-linejoin="miter"/>` },
  { id: 'waves',    name: 'Waves',      size: 6, art: (a) => `<path d="M0 3Q1.5 .6 3 3T6 3" fill="none" stroke="${a}" stroke-width="1.6"/>` },
  { id: 'scales',   name: 'Scales',     size: 6, art: (a) => `<path d="M0 0A3 3 0 0 0 6 0M-3 3A3 3 0 0 0 3 3A3 3 0 0 0 9 3" fill="none" stroke="${a}" stroke-width="1"/>` },
  { id: 'stars',    name: 'Tiny stars', size: 8, art: (a) => ['2 2', '6 6'].map((p) => `<path transform="translate(${p})" d="M0-1.9 .5-.5 1.9 0 .5 .5 0 1.9-.5 .5-1.9 0-.5-.5z" fill="${a}"/>`).join('') },
  { id: 'leopard',  name: 'Leopard',    size: 10, art: (a, b) => [[2.4, 2.4, 0], [7.4, 4.4, 70], [3.4, 7.6, 150]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="1.1" ry=".9" fill="${a}"/><path d="M-1.6 .6A1.8 1.6 0 0 1 .8-1.4M1.7-.3A1.8 1.6 0 0 1-.4 1.5" fill="none" stroke="${b}" stroke-width=".9" stroke-linecap="round"/></g>`).join('') },
  { id: 'confetti', name: 'Confetti',   size: 10, art: () => '<g stroke-width="1.3" stroke-linecap="round"><path d="M1.5 2l1 1" stroke="#ffd84d"/><path d="M6 1.4l1.2-.4" stroke="#7ff0e0"/><path d="M8.5 5l-.6 1.2" stroke="#ff8fc4"/><path d="M4 5.4h1.2" stroke="#fff"/><path d="M1.6 8.2l1-.9" stroke="#8fc0ff"/><path d="M6.6 8.4l1 .6" stroke="#ffb05c"/></g>' },
];

// Icons are drawn in a 24 by 24 box in the player's ink color. "K" marks a
// detail cut back to the background color (eyes, seams).
const K = 'style="fill:var(--tok)"';
const L = (w = 1.2) => `style="fill:none;stroke:var(--tok);stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;
const O = (w = 2.2) => `style="fill:none;stroke:currentColor;stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;
export const SYMBOL_PATHS = {
  none: '',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  heart: '<path d="M12 20.5C5 15.6 2.5 12 2.5 8.4 2.5 5.5 4.7 3.5 7.3 3.5c2 0 3.7 1.1 4.7 3 1-1.9 2.7-3 4.7-3 2.6 0 4.8 2 4.8 4.9 0 3.6-2.5 7.2-9.5 12.1z"/>',
  dot: '<circle cx="12" cy="12" r="5.5"/>',
  diamond: '<path d="M12 3l7 9-7 9-7-9z"/>',
  triangle: '<path d="M12 4l8.5 15h-17z"/>',
  plus: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
  moon: '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z"/>',
  sun: `<circle cx="12" cy="12" r="4.6"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" ${O(2.3)}/>`,
  bolt: '<path d="M14 2L4.5 13.5h6L9 22l10.5-12.5h-6.3z"/>',
  snowflake: `<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4l2.5 2.2L14.5 4M9.5 20l2.5-2.2 2.5 2.2M3.7 10.5l3.2-1.3-.6-3.4M20.3 13.5l-3.2 1.3.6 3.4M3.7 13.5l3.2 1.3-.6 3.4M20.3 10.5l-3.2-1.3.6-3.4" ${O(1.7)}/>`,
  flower: '<circle cx="12" cy="7" r="3.3"/><circle cx="17" cy="11" r="3.3"/><circle cx="15" cy="17" r="3.3"/><circle cx="9" cy="17" r="3.3"/><circle cx="7" cy="11" r="3.3"/><circle cx="12" cy="12.5" r="2.4" style="fill:var(--tok)"/>',
  leaf: '<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14zm0 0l7-7"/>',
  tree: '<path d="M12 2l5.2 6.5h-2.4l4 5h-2.6l3.8 5H4l3.8-5H5.2l4-5H6.8z"/><path d="M10.3 18h3.4v4h-3.4z"/>',
  cactus: `<path d="M12 5v15" ${O(5.2)}/><path d="M5.2 9v2.5a3 3 0 0 0 3 3H10M18.8 7v2.5a3 3 0 0 1-3 3H14" ${O(3)}/><path d="M12 6v3M12 12v3" ${L(1)}/>`,
  mushroom: `<path d="M3 13C3 7.5 7 3.5 12 3.5s9 4 9 9.5z"/><path d="M8.8 13h6.4l.8 6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/><path d="M4 13.6h16" ${L(1.1)}/><circle cx="8" cy="9.3" r="1.6" ${K}/><circle cx="13" cy="7" r="1.5" ${K}/><circle cx="16.5" cy="10.5" r="1.4" ${K}/>`,
  kitten: `<path d="M4.5 3.5L9.2 8h5.6l4.7-4.5V13c0 4-3.4 7.5-7.5 7.5S4.5 17 4.5 13z"/><circle cx="9.3" cy="12.6" r="1.35" ${K}/><circle cx="14.7" cy="12.6" r="1.35" ${K}/><path d="M11 15.4h2l-1 1.1z" ${K}/>`,
  dog: `<path d="M7 5.5C9.5 3.8 14.5 3.8 17 5.5c1 2.5 1.2 5 1 8.5-.2 4-2.5 6.5-6 6.5S6.2 18 6 14c-.2-3.5 0-6 1-8.5z"/><path d="M7.2 4.8C4 4.2 2 7 2 10.5c0 2.5 1 4.5 2.3 4.5 1.4 0 2-1.5 2.2-4zM16.8 4.8C20 4.2 22 7 22 10.5c0 2.5-1 4.5-2.3 4.5-1.4 0-2-1.5-2.2-4z"/><path d="M7.3 5.5C6.3 8 6.2 9.5 6.3 12M16.7 5.5c1 2.5 1.1 4 1 6.5" ${L(1)}/><circle cx="9.5" cy="10.8" r="1.25" ${K}/><circle cx="14.5" cy="10.8" r="1.25" ${K}/><ellipse cx="12" cy="14.3" rx="1.9" ry="1.3" ${K}/><path d="M12 15.5v1.3M9.9 16.9q1.05 1 2.1-.1 1.05 1.1 2.1.1" ${L(.9)}/>`,
  bunny: `<ellipse cx="8.8" cy="6.5" rx="2.3" ry="5" transform="rotate(-8 8.8 6.5)"/><ellipse cx="15.2" cy="6.5" rx="2.3" ry="5" transform="rotate(8 15.2 6.5)"/><ellipse cx="12" cy="15.5" rx="6.8" ry="6.2"/><circle cx="9.5" cy="14.5" r="1.15" ${K}/><circle cx="14.5" cy="14.5" r="1.15" ${K}/><path d="M11 16.8h2l-1 1.2z" ${K}/><path d="M8.7 4.5v4M15.3 4.5v4" ${L(1.1)}/>`,
  bear: `<circle cx="6" cy="6.5" r="3.2"/><circle cx="18" cy="6.5" r="3.2"/><circle cx="12" cy="12.8" r="8.2"/><circle cx="9" cy="11" r="1.2" ${K}/><circle cx="15" cy="11" r="1.2" ${K}/><ellipse cx="12" cy="15.7" rx="3.4" ry="2.7" ${K}/><path d="M10.7 14.5h2.6L12 16z"/>`,
  paw: '<ellipse cx="12" cy="16" rx="5" ry="4.3"/><ellipse cx="4.8" cy="11.3" rx="2" ry="2.7" transform="rotate(-25 4.8 11.3)"/><ellipse cx="9" cy="6.5" rx="2.1" ry="3"/><ellipse cx="15" cy="6.5" rx="2.1" ry="3"/><ellipse cx="19.2" cy="11.3" rx="2" ry="2.7" transform="rotate(25 19.2 11.3)"/>',
  fish: `<path d="M2.5 12C5 7.5 8.5 5.8 12 5.8c3 0 5 1.7 6.3 3.7L22 6.5v11l-3.7-3c-1.3 2-3.3 3.7-6.3 3.7-3.5 0-7-1.7-9.5-6.2z"/><circle cx="7.8" cy="10.7" r="1.25" ${K}/><path d="M11.8 8.8q1.9 3.2 0 6.4" ${L(1.1)}/>`,
  duck: `<path d="M3 13.5c1.5 1 3.5 1 5.5 0 .5-1.2 0-2.3-.6-3.3C6.5 7.5 8.3 3.5 12 3.5c3 0 5 2.2 4.9 4.8l4.1 1.2c-.7 1.6-2.3 2.3-4.5 2.1-.3 1 .1 1.8 1 2.6 1 .9 1.5 1.9 1.5 3.1 0 2.2-2 3.7-5 3.7H10c-4 0-7-3-7-7.5z"/><circle cx="13" cy="7.5" r="1.15" ${K}/><path d="M7 16.5q3 2 6-.5" ${L(1.1)}/>`,
  butterfly: '<path d="M11.3 11.5C9 5.5 5.5 3.5 3.2 4.5c-2 1-1 6.5 1.5 8 -1.5 1.2-1.7 5.5 1 6.5 2.3.8 4.6-1.7 5.6-5zM12.7 11.5C15 5.5 18.5 3.5 20.8 4.5c2 1 1 6.5-1.5 8 1.5 1.2 1.7 5.5-1 6.5-2.3.8-4.6-1.7-5.6-5z"/><path d="M12 8v11M12 8.5L9.8 5M12 8.5L14.2 5" style="fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round"/>',
  cherry: `<circle cx="7.3" cy="16.7" r="4.3"/><circle cx="16.7" cy="17.2" r="4.3"/><path d="M8 13C9 8.5 11.5 5.5 15.5 3.5 15.5 8 16 10.5 17 13" ${O(1.6)}/><path d="M15.5 3.5C11.5 1.5 8.5 2.5 6.5 5c3.5 1.5 6.5 1 9-1.5z"/>`,
  cupcake: `<path d="M5.5 14h13l-1.7 7H7.2z"/><path d="M4.5 13C3.3 10.5 5 8.3 7.2 8.3 7.5 5.5 9.5 4.6 12 4.6s4.5.9 4.8 3.7c2.2 0 3.9 2.2 2.7 4.7z"/><circle cx="12" cy="3.3" r="1.7"/><path d="M4.5 13.5h15" ${L(1)}/><path d="M9.3 15l.6 5M14.7 15l-.6 5M12 15v5" ${L(.9)}/>`,
  pizza: `<path d="M12 22L3 6.5C8.5 3.3 15.5 3.3 21 6.5z"/><path d="M4.5 8.7c5-2.7 10-2.7 15 0" ${L(1.2)}/><circle cx="9.5" cy="11.3" r="1.5" ${K}/><circle cx="14.3" cy="11.8" r="1.5" ${K}/><circle cx="12" cy="16" r="1.3" ${K}/>`,
  coffee: `<path d="M4 9h13v6.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.3a2.7 2.7 0 0 1 0 5.4H17" ${O(1.9)}/><path d="M8 6.5c-1-1.3 1-2.2 0-3.7M12.7 6.5c-1-1.3 1-2.2 0-3.7" ${O(1.6)}/>`,
  crown: '<path d="M4 18.5L2.5 7l5 4L12 4.5 16.5 11l5-4L20 18.5z"/><path d="M4 19.7h16v1.8H4z"/>',
  gem: `<path d="M6.5 4h11L22 9.5 12 21 2 9.5z"/><path d="M2.8 9.5h18.4M8.5 9.5L12 20M15.5 9.5L12 20M6.5 4l2 5.5L12 4l3.5 5.5 2-5.5" ${L(1)}/>`,
  rocket: `<path d="M12 1.5c3.5 2.5 5 6 5 9.5v5H7v-5c0-3.5 1.5-7 5-9.5z"/><path d="M6.5 11L3 15.5V19l3.5-2zM17.5 11l3.5 4.5V19l-3.5-2z"/><path d="M9.5 17h5L12 22.5z"/><circle cx="12" cy="9.3" r="2" ${K}/>`,
  boat: '<path d="M11.3 2.5V15H3.5zM12.9 5.5L19.5 15h-6.6z"/><path d="M2.5 16.5h19c-.8 3-3 5-5.5 5H8c-2.5 0-4.7-2-5.5-5z"/>',
  anchor: `<circle cx="12" cy="4.7" r="2.2" ${O(2)}/><path d="M12 7v13.5M8 10.5h8M4 13.5c.5 4.5 3.5 7 8 7s7.5-2.5 8-7M2.7 15.5L4 13.3l2.2 1.5M21.3 15.5L20 13.3l-2.2 1.5" ${O(2.1)}/>`,
  car: `<path d="M2.5 16.5v-3.8c0-1 .7-1.7 1.7-1.9l2-.4 2-3.6c.4-.8 1.1-1.3 2-1.3h4.3c.9 0 1.6.4 2.1 1.2l2.2 3.6c1.7.3 2.7 1.3 2.7 3v3.2z"/><circle cx="7.3" cy="16.7" r="2.9"/><circle cx="16.8" cy="16.7" r="2.9"/><circle cx="7.3" cy="16.7" r="1.3" ${K}/><circle cx="16.8" cy="16.7" r="1.3" ${K}/><path d="M8.5 10.2l1.3-2.6h1.7v2.6zM13 10.2V7.6h1.5l1.5 2.6z" ${K}/>`,
  // An original classical helmet, side on: brush crest, almond eye, long cheek guard.
  helmet: `<path d="M3.6 8.2C4.6 3.7 8.3 1.3 12.8 1.5c5.7.2 9.6 4.3 9.5 10.3 0 1.7-.2 3.2-.7 4.7l-2.1-.7c.3-1.3.5-2.6.5-3.9C20 7.1 17 4 12.7 3.9 9.3 3.8 6.7 5.6 5.7 8.8z"/><path d="M6.3 11.9C6.5 7.7 9.2 5.3 12.7 5.3c3.9 0 6.1 2.8 6 6.7-.1 2.8.7 4.9 2.3 6.7l-4.7 1.1c-.8-1.1-1.3-2.2-1.6-3.5l-1.3 6.2-5.2-3.1.4-3.9-2.9-.3z"/><path d="M8 12.7c1.5-1.5 3.5-1.7 5.2-.7-1 1.5-2.7 2.1-4.3 1.9l-.3 2.2-.9-.1z" ${K}/><path d="M6.6 6.3L5.3 5M9.3 4.5L8.5 2.5M12.7 3.9V1.7M16 4.8l.9-2.2M18.5 7l1.7-1.6M19.8 10.2l2.3-.7M19.9 13.5l2.3.3" ${L(.75)}/>`,
  football: `<path d="M3.2 20.8C2 12.5 4.5 7.5 8.5 5.2 12 3.2 16.5 2.5 20.8 3.2c.7 4.3 0 8.8-2 12.3-2.3 4-7.3 6.5-15.6 5.3z"/><path d="M8.3 15.7l7.4-7.4M9.3 12.7l2 2M11 11l2 2M12.7 9.3l2 2" ${L(1.2)}/>`,
  dice: `<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="3.8"/><circle cx="8.3" cy="8.3" r="1.6" ${K}/><circle cx="15.7" cy="8.3" r="1.6" ${K}/><circle cx="12" cy="12" r="1.6" ${K}/><circle cx="8.3" cy="15.7" r="1.6" ${K}/><circle cx="15.7" cy="15.7" r="1.6" ${K}/>`,
  music: '<path d="M8.5 4.5L20 2.5v13.3a3.3 3.3 0 1 1-2.2-3V7L10.7 8.2v9.6a3.3 3.3 0 1 1-2.2-3z"/>',
  book: `<path d="M11.2 6C9 4.3 6 3.9 2.5 4.2v14.3c3.5-.3 6.5.1 8.7 1.9zM12.8 6c2.2-1.7 5.2-2.1 8.7-1.8v14.3c-3.5-.3-6.5.1-8.7 1.9z"/><path d="M5 8.2c1.5 0 2.7.2 3.8.7M5 11.7c1.5 0 2.7.2 3.8.7M19 8.2c-1.5 0-2.7.2-3.8.7M19 11.7c-1.5 0-2.7.2-3.8.7" ${L(1)}/>`,
  ghost: `<path d="M4.5 21V11a7.5 7.5 0 0 1 15 0v10l-2.5-2-2.5 2-2.5-2-2.5 2L7 19z"/><circle cx="9.3" cy="10.5" r="1.5" ${K}/><circle cx="14.7" cy="10.5" r="1.5" ${K}/><ellipse cx="12" cy="14.5" rx="1.3" ry="1.6" ${K}/>`,
  skull: '<path d="M12 3c-4.7 0-8 3.2-8 7.4 0 2.5 1.2 4.3 3 5.4V19h2.5v-2h1.5v2h2v-2h1.5v2H17v-3.2c1.8-1.1 3-2.9 3-5.4C20 6.2 16.7 3 12 3zM8.7 13.2a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zm6.6 0a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8z"/>',
};
const ICON_NAMES = { none: 'No icon', kitten: 'Cat', plus: 'Plus', bolt: 'Lightning', dice: 'Die' };
export const ICONS = Object.keys(SYMBOL_PATHS).map((id) => ({ id, name: ICON_NAMES[id] || id[0].toUpperCase() + id.slice(1) }));

/* ---------- Reading a look ---------- */

const byId = (list, id) => list.find((x) => x.id === id);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h, to, t) => { const a = rgb(h), b = rgb(to); return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const bright = (h) => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 255000; };

// Just the color part, for telling who has which color at a table.
export const colorKey = (look) => String(look || '').split('.')[0];

const cache = new Map();
export function colorById(look) {
  const key = String(look || 'blue');
  if (cache.has(key)) return cache.get(key);
  const [c0, p0, i0] = key.split('.');
  const c = byId(COLORS, c0) || COLORS[0];
  const pattern = byId(PATTERNS, p0) || byId(PATTERNS, c.pattern) || PATTERNS[0];
  const symbol = i0 in SYMBOL_PATHS ? i0 : c.symbol;
  const out = {
    ...c, pattern: pattern.id, symbol, look: `${c.id}.${pattern.id}.${symbol}`,
    full: [c.name, pattern.id === 'solid' ? '' : pattern.name.toLowerCase(), byId(ICONS, symbol).name.toLowerCase()].filter(Boolean).join(', '),
  };
  cache.set(key, out);
  return out;
}
export const withPart = (look, part, value) => {
  const c = colorById(look);
  return [part === 'color' ? value : c.id, part === 'pattern' ? value : c.pattern, part === 'icon' ? value : c.symbol].join('.');
};
// This look, moved to a free color if someone at the table already has it.
export function freeLook(want, takenLooks) {
  const taken = new Set([...takenLooks].map(colorKey));
  const c = colorById(want);
  if (!taken.has(c.id)) return c.look;
  return withPart(want, 'color', (COLORS.find((x) => !taken.has(x.id)) || COLORS[0]).id);
}

/* ---------- Drawing ---------- */

// The fill for a shape in this look: the plain color, or a pattern added to
// the page the first time it is needed. Works in any SVG on the page.
function patternArt(c, p, id) {
  const light = bright(c.hex) > 0.62;
  const a = light ? mix(c.hex, '#000000', c.id === 'white' ? 0.13 : 0.17) : mix(c.hex, '#ffffff', 0.27);
  const b = light ? mix(c.hex, '#000000', 0.34) : mix(c.hex, '#000000', 0.38);
  return `<pattern id="${id}" width="${p.size}" height="${p.size}" patternUnits="userSpaceOnUse"${p.turn ? ` patternTransform="rotate(${p.turn})"` : ''}><rect width="${p.size}" height="${p.size}" fill="${c.hex}"/>${p.art(a, b)}</pattern>`;
}
let defs = null;
const made = new Set();
export function lookFill(look) {
  const c = colorById(look);
  const p = byId(PATTERNS, c.pattern);
  if (!p.art) return c.hex;
  const id = `lk-${c.id}-${p.id}`;
  if (!made.has(id)) {
    if (!defs) {
      defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      defs.setAttribute('style', 'position:absolute;width:0;height:0');
      defs.setAttribute('aria-hidden', 'true');
      document.body.appendChild(defs);
    }
    made.add(id);
    defs.insertAdjacentHTML('beforeend', patternArt(c, p, id));
  }
  return `url(#${id})`;
}

// The icon, in its own 24 by 24 space. On a pattern it gets an edge in the
// player's color so it stays easy to read.
export function lookIcon(look) {
  const c = colorById(look);
  const art = SYMBOL_PATHS[c.symbol];
  if (!art) return '';
  const edge = c.pattern === 'solid' ? '' : `<g class="lk-edge" fill="${c.hex}" stroke="${c.hex}" stroke-width="4.5" stroke-linejoin="round" style="color:${c.hex};--tok:${c.hex}">${art}</g>`;
  return `${edge}<g fill="${c.ink}" stroke="none" style="color:${c.ink};--tok:${c.hex}">${art}</g>`;
}

// The look as a stand-alone picture to wrap around a ball (mini golf): the
// pattern all over, with the icon on two sides.
export function lookBall(look) {
  const c = colorById(look), p = byId(PATTERNS, c.pattern), icon = lookIcon(look);
  const at = (x) => `<g transform="translate(${x - 5.4} 6.6) scale(.45)">${icon}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24" width="1024" height="512">${p.art ? `<defs>${patternArt(c, p, 'b')}</defs>` : ''}<rect width="48" height="24" fill="${p.art ? 'url(#b)' : c.hex}"/>${at(12)}${at(36)}</svg>`;
}

// A round token with the player's color, pattern and icon.
export function token(look, size = 36, label = '') {
  const c = colorById(look);
  const aria = label ? `role="img" aria-label="${String(label).replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<span class="token" style="--tok:${c.hex};--ink:${c.ink};width:${size}px;height:${size}px" ${aria}><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${lookFill(look)}"/><g transform="translate(4.9 4.9) scale(.592)">${lookIcon(look)}</g></svg></span>`;
}

/* ---------- The picker: color, pattern and icon, one tab each ---------- */

let tab = 'color';
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-lk-tab]');
    if (!b) return;
    tab = b.dataset.lkTab;
    const box = b.closest('.lk-picker');
    box.dataset.tab = tab;
    box.querySelectorAll('[data-lk-tab]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
}

// attrs(look) returns the attributes that make a choice do something, e.g.
// data-action="pick-color" data-color="red.dots.kitten".
export function lookPicker(selected, takenLooks, attrs) {
  const me = colorById(selected);
  const taken = new Set([...takenLooks].map(colorKey));
  const cell = (part, item, on, off) => {
    const look = withPart(me.look, part, item.id);
    return `<button type="button" class="lk-pick" ${attrs(look)} aria-pressed="${on}" ${off ? `disabled aria-label="${item.name}, taken"` : ''}>${token(look, 40)}<span>${off ? 'Taken' : item.name}</span></button>`;
  };
  const panel = (part, list, cur, isOff = () => false) => `<div class="lk-panel" data-part="${part}" role="group" aria-label="${part[0].toUpperCase() + part.slice(1)}">${list.map((x) => cell(part, x, x.id === cur, x.id !== cur && isOff(x))).join('')}</div>`;
  const tabs = [['color', 'Color'], ['pattern', 'Pattern'], ['icon', 'Icon']];
  return `<div class="lk-picker" data-tab="${tab}">
    <div class="lk-tabs" role="group" aria-label="What to change">${tabs.map(([id, n]) => `<button type="button" data-lk-tab="${id}" aria-pressed="${id === tab}">${n}</button>`).join('')}</div>
    ${panel('color', COLORS, me.id, (x) => taken.has(x.id))}${panel('pattern', PATTERNS, me.pattern)}${panel('icon', ICONS, me.symbol)}
  </div>`;
}
