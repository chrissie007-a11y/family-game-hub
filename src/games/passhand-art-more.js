// Spin & Snag card art for Pet Shop, Garden and Treasure Hunt (64 x 64, filled,
// with little faces). Same eight kinds as every theme; see passhand-themes.js.

import { INK, O, svg, face, shine, sparkle, badge } from './passhand-art-kit.js';

const count = (v) => Math.max(1, Math.min(3, Number(v) || 1));
const spots = (n) => (n === 1 ? [[32, 38, 1]] : n === 2 ? [[22, 40, 0.85], [42, 40, 0.85]] : [[17, 44, 0.75], [47, 44, 0.75], [32, 28, 0.75]]);

/* ---------- Pet Shop ---------- */

const KITTEN = { teal: ['#bcc5d2', '#949fb0'], ruby: ['#f6a862', '#dc8642'], amber: ['#f6e3ba', '#dcc08a'], violet: ['#d0bcf0', '#ad95dc'] };
export const petsArt = {
  gem: (v) => {
    const [c, d] = KITTEN[v] || KITTEN.ruby;
    return svg(`<path d="M44 52c8 0 12-4 12-9s-4-6-6-3" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M44 52c8 0 12-4 12-9s-4-6-6-3" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="32" cy="47" rx="15" ry="11" fill="${c}" ${O}/>
      <path d="M25 57v-5M39 57v-5" stroke="${INK}" stroke-width="2"/>
      <path d="M15 22L14 7l11 8M49 22l1-15-11 8" fill="${c}" ${O}/>
      <path d="M17.5 17l-.5-6 5 3.5M46.5 17l.5-6-5 3.5" fill="#ffb3c6"/>
      <circle cx="32" cy="27" r="16" fill="${c}" ${O}/>
      <path d="M27 12.5l1 4M32 11.5v4.5M37 12.5l-1 4" stroke="${d}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M12 30l7 1M12 35l7-1M52 30l-7 1M52 35l-7-1" stroke="${INK}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
      ${face(32, 29)}<path d="M30.6 31.2h2.8l-1.4 1.4z" fill="#ff8fab"/>`);
  },
  map: (v) => (v === 'W'
    ? svg(`<path d="M18 14h28" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M20 14c-9 5-13 13-12 22 1 12 11 20 24 20s23-8 24-20c1-9-3-17-12-22z" fill="#dff3fb" ${O}/>
      <path d="M10 30c7 3 15-3 22 0s15 3 22 0v6c-1 11-10 18-22 18S11 47 10 36z" fill="#9fd8f0"/>
      <path d="M20 14c-9 5-13 13-12 22 1 12 11 20 24 20s23-8 24-20c1-9-3-17-12-22z" fill="none" ${O}/>
      <path d="M22 50c2-2 4-2 6 0M34 51c2-2 5-2 7 0" stroke="#f7c35a" stroke-width="3" stroke-linecap="round"/>
      <path d="M44 34c2-4 1-7 2-10" stroke="#6cc49a" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <circle cx="26" cy="24" r="2" fill="#fff" stroke="#9fd8f0" stroke-width="1"/><circle cx="30" cy="19" r="1.4" fill="#fff" stroke="#9fd8f0" stroke-width="1"/>
      ${shine(17, 28, 2.4, 5, 20)}${face(32, 41, 0.85)}`)
    : svg(`<path d="M44 32l12-10c1 7 1 14 0 20z" fill="#ffb066" ${O}/>
      <ellipse cx="29" cy="32" rx="19" ry="14" fill="#ff9447" ${O}/>
      <path d="M24 18c3-4 9-5 12-2l-4 4z" fill="#ffb066" ${O}/>
      <path d="M28 44c2 4 6 5 8 3l-3-4z" fill="#ffb066" ${O}/>
      <path d="M37 24c2 4 2 12 0 16" fill="none" stroke="#ffc48a" stroke-width="2.2" stroke-linecap="round"/>
      ${shine(18, 25)}${face(24, 31, 0.9)}
      <circle cx="54" cy="12" r="2.4" fill="#fff" stroke="#9fd8f0" stroke-width="1.2"/><circle cx="50" cy="6" r="1.6" fill="#fff" stroke="#9fd8f0" stroke-width="1.2"/>`)),
  chest: () => svg(`<ellipse cx="32" cy="52" rx="15" ry="7" fill="#e9c49b" ${O}/>
      <path d="M22 57v-3M42 57v-3" stroke="${INK}" stroke-width="2"/>
      <circle cx="32" cy="30" r="17" fill="#ecc9a2" ${O}/>
      <path d="M16 19c-6 2-9 10-7 18 1 4 5 4 7 1 2-4 2-12 3-16z" fill="#b8865a" ${O}/>
      <path d="M48 19c6 2 9 10 7 18-1 4-5 4-7 1-2-4-2-12-3-16z" fill="#b8865a" ${O}/>
      <ellipse cx="40" cy="22" rx="5" ry="4" fill="#d8a878" opacity=".8"/>
      <ellipse cx="32" cy="38" rx="7" ry="5" fill="#fff3e4"/>
      ${face(32, 31)}<ellipse cx="32" cy="35.6" rx="2.6" ry="1.8" fill="${INK}"/>`),
  key: () => svg(`<g transform="rotate(-25 32 32)"><path d="M18 27a5 5 0 1 1 4-8 5 5 0 1 1 6 6l8 0a5 5 0 1 1 6-6 5 5 0 1 1 4 8 5 5 0 1 1-4 8 5 5 0 1 1-6 6h-8a5 5 0 1 1-6-6 5 5 0 1 1-4-8z" fill="#fff6e6" ${O}/>
      ${face(32, 31, 0.75)}</g>${sparkle(52, 14, 3, '#ffd36e')}`),
  coin: (v) => {
    const n = count(v);
    const fish = ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M8 0l9-8c1 5 1 11 0 16z" fill="#d99a5c" ${O}/>
      <ellipse cx="-2" cy="0" rx="13" ry="10" fill="#e9b47a" ${O}/>
      <path d="M2-6v12M6-5v10" stroke="#c98b4e" stroke-width="1.6" stroke-linecap="round"/>
      ${face(-6, -1, 0.65)}</g>`;
    return svg(spots(n).map(fish).join('') + badge(n));
  },
  lantern: () => svg(`<path d="M44 44c6 2 10 6 12 12" fill="none" stroke="#f58fb0" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="30" cy="32" r="19" fill="#f8a1c0" ${O}/>
      <path d="M14 24c8 4 22 4 32-4M12 34c10 4 26 2 36-6M16 44c10 2 24 0 30-6M26 14c-4 10-4 26 2 36" fill="none" stroke="#e97aa2" stroke-width="2" stroke-linecap="round"/>
      ${shine(22, 20)}${face(30, 34)}`),
  mirror: () => svg(`<path d="M30 46l-4 12M36 46l2 12" stroke="#f7a83c" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M44 34c8 4 11 12 12 20-6-2-12-6-14-12z" fill="#4fa8e8" ${O}/>
      <ellipse cx="32" cy="34" rx="14" ry="15" fill="#5fcf8a" ${O}/>
      <path d="M24 38c3 6 10 8 16 4" fill="#ffe07a" ${O}/>
      <circle cx="30" cy="17" r="11" fill="#ff6f6f" ${O}/>
      <path d="M38 17c6 0 8 3 7 7-2-1-5-1-7-2z" fill="#ffd36e" ${O}/>
      <path d="M26 7c-1-4 2-6 4-4 0-3 4-3 4 1" fill="none" stroke="#ff6f6f" stroke-width="3" stroke-linecap="round"/>
      ${face(30, 17, 0.7)}
      <path d="M46 6h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7l-4 3v-3h-1a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="#fff" ${O} stroke-width="1.6"/>
      <text x="52" y="15" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="9" fill="${INK}">?</text>`),
  crown: () => svg(`<path d="M24 38l-6 20 7-4 4 6 3-20zM40 38l6 20-7-4-4 6-3-20z" fill="#4f8fe6" ${O}/>
      <path d="M32 6l4 4 5-2 1 5 5 1-2 5 4 4-4 4 2 5-5 1-1 5-5-2-4 4-4-4-5 2-1-5-5-1 2-5-4-4 4-4-2-5 5-1 1-5 5 2z" fill="#6fb2f5" ${O}/>
      <circle cx="32" cy="24" r="10" fill="#fff" ${O}/>
      ${face(32, 23, 0.7)}${sparkle(53, 44, 3.4, '#ffd36e')}${sparkle(11, 44, 2.6, '#ffd36e')}`),
};

/* ---------- Garden ---------- */

const TULIP = { teal: ['#f9b48e', '#e8916a'], ruby: ['#f2677c', '#d8485f'], amber: ['#f8d55e', '#e5b93a'], violet: ['#bb95f1', '#9a72e0'] };
export const gardenArt = {
  gem: (v) => {
    const [c, d] = TULIP[v] || TULIP.ruby;
    return svg(`<path d="M32 58V34" stroke="#5aa64a" stroke-width="3" stroke-linecap="round"/>
      <path d="M32 54c-8 0-14-6-16-14 8 0 14 5 16 14zM32 50c6-1 11-6 12-12-7 1-11 5-12 12z" fill="#7fcc6a" ${O}/>
      <path d="M17 12c3 5 6 7 9 8 1-5 3-9 6-12 3 3 5 7 6 12 3-1 6-3 9-8 2 10 1 18-4 22-3 3-7 4-11 4s-8-1-11-4c-5-4-6-12-4-22z" fill="${c}" ${O}/>
      <path d="M26 20c1 6 3 10 6 13M38 20c-1 6-3 10-6 13" fill="none" stroke="${d}" stroke-width="1.8" stroke-linecap="round"/>
      ${shine(21, 18, 2.4, 1.5, -60)}${face(32, 25, 0.85)}`);
  },
  map: (v) => (v === 'W'
    ? svg(`<path d="M14 24h36l-5 31c-.3 1.7-1.8 3-3.5 3h-19c-1.7 0-3.2-1.3-3.5-3z" fill="#e48c5e" ${O}/>
      <rect x="10" y="18" width="44" height="10" rx="3" fill="#ee9f74" ${O}/>
      <path d="M14 22c6-3 30-3 36 0" fill="#7a5238"/>
      <path d="M22 36h20" stroke="#c96f43" stroke-width="2" stroke-linecap="round"/>
      ${face(32, 43)}`)
    : svg(`<path d="M32 50V30" stroke="#5aa64a" stroke-width="3" stroke-linecap="round"/>
      <path d="M32 32c-2-10-10-16-20-14 0 10 8 16 20 14z" fill="#8ed676" ${O}/>
      <path d="M32 30c2-9 9-14 18-13 0 9-7 15-18 13z" fill="#a6e08e" ${O}/>
      <path d="M14 56c0-6 8-9 18-9s18 3 18 9z" fill="#8a5c3e" ${O}/>
      <circle cx="24" cy="52" r="1.2" fill="#c49473"/><circle cx="38" cy="51" r="1.2" fill="#c49473"/>
      ${face(21, 24, 0.6)}${sparkle(52, 40, 3, '#ffd36e')}`)),
  chest: () => svg(`<path d="M10 54h44" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M12 54c-2-20 6-38 20-38s22 18 20 38z" fill="#f4c55e" ${O}/>
      <path d="M13 46h38M12.5 38h39M15 30h34M20 23h24" fill="none" stroke="#d9a536" stroke-width="2"/>
      <path d="M32 9v7" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M26 54v-5a6 6 0 0 1 12 0v5z" fill="#6b4a2a" ${O}/>
      ${face(32, 32, 0.9)}`),
  key: () => svg(`<ellipse cx="25" cy="22" rx="8" ry="11" fill="#e3f4fb" ${O} transform="rotate(-25 25 22)"/>
      <ellipse cx="39" cy="22" rx="8" ry="11" fill="#e3f4fb" ${O} transform="rotate(25 39 22)"/>
      <path d="M50 38l8 2-7 4" fill="${INK}"/>
      <ellipse cx="32" cy="38" rx="18" ry="14" fill="#ffd34d" ${O}/>
      <path d="M38 25.5c3 7 3 18 0 25M45 28c2 6 2 14 0 20" fill="none" stroke="${INK}" stroke-width="4"/>
      <path d="M22 20l-4-8M30 18l1-8" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="18" cy="11" r="2" fill="${INK}"/><circle cx="31" cy="9" r="2" fill="${INK}"/>
      ${face(25, 37, 0.9)}`),
  coin: (v) => {
    const n = count(v);
    const berry = ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-13-6c0-6 6-8 13-8s13 2 13 8c0 9-7 18-13 20-6-2-13-11-13-20z" fill="#f2556a" ${O}/>
      <path d="M-9-13l3 4 6-5 6 5 3-4-2 6H-7z" fill="#6cc45a" ${O} stroke-width="1.8"/>
      <circle cx="-7" cy="2" r=".9" fill="#ffe7a0"/><circle cx="7" cy="2" r=".9" fill="#ffe7a0"/><circle cx="0" cy="9" r=".9" fill="#ffe7a0"/><circle cx="-4" cy="7" r=".9" fill="#ffe7a0"/><circle cx="4" cy="7" r=".9" fill="#ffe7a0"/>
      ${face(0, -2, 0.7)}</g>`;
    return svg(spots(n).map(berry).join('') + badge(n));
  },
  lantern: () => svg(`<path d="M32 46v14" stroke="#5aa64a" stroke-width="3" stroke-linecap="round"/>
      <path d="M32 56c-6 0-10-4-12-8 6 0 10 3 12 8z" fill="#7fcc6a" ${O}/>
      <g fill="#ffcb3d" ${O}>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="32" cy="10" rx="5" ry="9" transform="rotate(${i * 30} 32 27)"/>`).join('')}</g>
      <circle cx="32" cy="27" r="11" fill="#9a6a3a" ${O}/>
      <circle cx="28" cy="22" r="1" fill="#6b4626"/><circle cx="36" cy="33" r="1" fill="#6b4626"/><circle cx="37" cy="23" r="1" fill="#6b4626"/>
      ${face(32, 27, 0.8).replaceAll(`fill="${INK}"`, 'fill="#2e1a10"')}`),
  mirror: () => svg(`<path d="M16 10h32v42c0 2-1.6 4-4 4H20c-2.4 0-4-2-4-4z" fill="#d6efc2" ${O}/>
      <path d="M16 10l4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4" fill="none" ${O} stroke-width="1.8"/>
      <circle cx="32" cy="32" r="11" fill="#fff" ${O}/>
      <text x="32" y="38" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="16" fill="${INK}">?</text>
      <ellipse cx="24" cy="49" rx="2" ry="3" fill="#a77a52"/><ellipse cx="32" cy="50" rx="2" ry="3" fill="#a77a52"/><ellipse cx="40" cy="49" rx="2" ry="3" fill="#a77a52"/>
      ${sparkle(52, 8, 3.4, '#ffd36e')}${sparkle(10, 44, 2.6, '#f7a8cf')}`),
  crown: () => svg(`<path d="M18 58c0-10 6-16 14-16s14 6 14 16z" fill="#6aa8f0" ${O}/>
      <path d="M26 58l2-8M38 58l-2-8" stroke="#4d86d0" stroke-width="2"/>
      <path d="M20 40c2 10 8 14 12 14s10-4 12-14c-4 2-8 2-12 2s-8 0-12-2z" fill="#fff" ${O}/>
      <circle cx="32" cy="32" r="10" fill="#ffd9bd" ${O}/>
      <path d="M20 29c2-12 6-22 12-26 6 4 10 14 12 26-6 2-18 2-24 0z" fill="#f2556a" ${O}/>
      ${face(32, 34, 0.6)}<circle cx="32" cy="38.6" r="2.6" fill="#ffb3a0" ${O} stroke-width="1.4"/>`),
};

/* ---------- Treasure Hunt (cute) ---------- */

const GEM = { teal: ['#6fdccd', '#3fb7a8'], ruby: ['#f57790', '#d9516c'], amber: ['#f8c95e', '#e0a733'], violet: ['#bfa2f4', '#9a7de0'] };
export const treasureArt = {
  gem: (v) => {
    const [c, d] = GEM[v] || GEM.ruby;
    return svg(`<path d="M12 24l10-12h20l10 12-20 30z" fill="${c}" ${O}/>
      <path d="M12 24h40M22 12l5 12 5-12 5 12 5-12M27 24l5 30 5-30" fill="none" stroke="${d}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M12 24l10-12h20l10 12-20 30z" fill="none" ${O}/>
      <path d="M18 22l5-6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
      ${face(32, 33, 0.8)}${sparkle(53, 10, 3.4)}`);
  },
  map: (v) => {
    const w = v === 'W';
    const body = w
      ? `<path d="M10 14c0-2 2-4 4-4l32 2l-3 6 4 6-4 6 4 6-4 6 4 6-3 6H14c-2 0-4-2-4-4z" fill="#f7e4b5" ${O}/><path d="M10 14c3 0 5 2 5 4v32" fill="none" ${O}/>`
      : `<path d="M18 12h32c2 0 4 2 4 4v34c0 2-2 4-4 4H18l3-6-4-6 4-6-4-6 4-6-4-6z" fill="#f7e4b5" ${O}/><path d="M54 16c-3 0-5 2-5 4v30" fill="none" ${O}/>`;
    return svg(`${body}
      <path d="${w ? 'M18 44c4-6 10-6 14-12s8-8 12-8' : 'M20 24c6 0 8 6 14 8s8 8 10 12'}" fill="none" stroke="#c98b4e" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/>
      ${w ? '<path d="M20 22l4 4M24 22l-4 4" stroke="#8fc4a2" stroke-width="2" stroke-linecap="round"/><circle cx="36" cy="44" r="3" fill="#9fd8f0"/>' : '<path d="M40 40l6 6M46 40l-6 6" stroke="#e0485f" stroke-width="3" stroke-linecap="round"/>'}
      ${face(w ? 28 : 34, w ? 34 : 26, 0.7)}`);
  },
  chest: () => svg(`<path d="M10 30c0-10 8-16 22-16s22 6 22 16z" fill="#e9a76a" ${O}/>
      <rect x="10" y="28" width="44" height="26" rx="4" fill="#d98f52" ${O}/>
      <path d="M18 15.5v38.5M46 15.5v38.5" stroke="#f4c552" stroke-width="5"/>
      <path d="M10 30h44" stroke="${INK}" stroke-width="2.2"/>
      <rect x="27" y="26" width="10" height="11" rx="2.5" fill="#f7cf5a" ${O}/><path d="M32 30v3" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      ${face(32, 44, 0.85)}${shine(22, 21)}`),
  key: () => svg(`<path d="M30 30h24M46 30v8M52 30v6" stroke="${INK}" stroke-width="7.5" stroke-linecap="round"/>
      <path d="M30 30h24M46 30v8M52 30v6" stroke="#f7cf5a" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="20" cy="30" r="12" fill="#f7cf5a" ${O}/>
      <circle cx="20" cy="30" r="5.5" fill="#fff7dd" ${O} stroke-width="1.6"/>
      ${face(20, 29.5, 0.5)}${sparkle(10, 12, 3, '#ffd36e')}`),
  coin: (v) => {
    const n = count(v);
    const coin = ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="14" fill="#f7cf5a" ${O}/>
      <circle r="10" fill="none" stroke="#e0a733" stroke-width="1.8" stroke-dasharray="2 2.6"/>
      ${face(0, -1, 0.75)}${shine(-7, -7, 2.6, 1.6, -40)}</g>`;
    return svg(spots(n).map(coin).join('') + badge(n));
  },
  lantern: () => svg(`<path d="M26 10a6 6 0 0 1 12 0" fill="none" ${O}/>
      <rect x="20" y="12" width="24" height="6" rx="2" fill="#7f8fa6" ${O}/>
      <rect x="20" y="50" width="24" height="6" rx="2" fill="#7f8fa6" ${O}/>
      <path d="M22 18h20l2 32H20z" fill="#ffe28a" ${O}/>
      <path d="M32 18v32" stroke="#7f8fa6" stroke-width="2"/>
      <circle cx="32" cy="34" r="16" fill="#ffe28a" opacity=".35"/>
      ${face(32, 34, 0.85)}`),
  mirror: () => svg(`      <path d="M28.5 44h7v12a3.5 3.5 0 0 1-7 0z" fill="#f5a3c4" ${O}/>
      <circle cx="32" cy="26" r="18" fill="#f5a3c4" ${O}/>
      <circle cx="32" cy="26" r="13" fill="#dcf0fb" ${O}/>
      <path d="M24 20c2-3 4-4 7-4" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
      ${face(32, 28, 0.8)}${sparkle(54, 10, 3.4, '#ffd36e')}`),
  crown: () => svg(`<path d="M10 46l-2-26 12 10 12-16 12 16 12-10-2 26z" fill="#f7cf5a" ${O}/>
      <rect x="10" y="46" width="44" height="8" rx="3" fill="#f2b93a" ${O}/>
      <circle cx="8" cy="19" r="3.4" fill="#f57790" ${O} stroke-width="1.6"/><circle cx="32" cy="12" r="3.4" fill="#6fdccd" ${O} stroke-width="1.6"/><circle cx="56" cy="19" r="3.4" fill="#bfa2f4" ${O} stroke-width="1.6"/>
      ${face(32, 37, 0.85)}${shine(17, 30)}`),
};
