// Small helpers shared by the hub and the games.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Room codes skip look-alike letters (I, O, L) so they are easy to read aloud.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');

export const roomLink = (code) => `${location.origin}${location.pathname}${location.search}#/r/${code}`;

export const brandMark = `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="5" y="9" width="30" height="30" rx="7" fill="#c93a60" stroke="#1f2a4d" stroke-width="3" transform="rotate(-8 20 24)"/>
  <g fill="#fff" transform="rotate(-8 20 24)"><circle cx="13" cy="17" r="2.8"/><circle cx="20" cy="24" r="2.8"/><circle cx="27" cy="31" r="2.8"/></g>
  <path d="M36 14a5 5 0 0 1 3 9l4 13a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2l4-13a5 5 0 0 1 3-9z" fill="#f4cf3a" stroke="#1f2a4d" stroke-width="2.5" stroke-linejoin="round"/>
</svg>`;

// A friendly raccoon face, the hub mascot.
export const raccoon = `<svg class="hero-raccoon" viewBox="0 0 120 100" role="img" aria-label="Raccoon waving hello">
  <path d="M22 30 L30 6 L48 24 Z" fill="#8a8f9c" stroke="#1f2a4d" stroke-width="3" stroke-linejoin="round"/>
  <path d="M98 30 L90 6 L72 24 Z" fill="#8a8f9c" stroke="#1f2a4d" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="60" cy="54" rx="44" ry="38" fill="#a9aeb9" stroke="#1f2a4d" stroke-width="3"/>
  <path d="M18 52c10-12 26-12 42 0 16-12 32-12 42 0-6 10-18 14-26 10-6-3-10-6-16-6s-10 3-16 6c-8 4-20 0-26-10z" fill="#2b2b2e"/>
  <circle cx="42" cy="54" r="7" fill="#fff"/><circle cx="78" cy="54" r="7" fill="#fff"/>
  <circle cx="43" cy="55" r="3.5" fill="#1f2a4d"/><circle cx="79" cy="55" r="3.5" fill="#1f2a4d"/>
  <ellipse cx="60" cy="76" rx="18" ry="12" fill="#fff8ea" stroke="#1f2a4d" stroke-width="2.5"/>
  <ellipse cx="60" cy="70" rx="6" ry="4" fill="#1f2a4d"/>
  <path d="M53 80q7 6 14 0" fill="none" stroke="#1f2a4d" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="30" cy="72" r="5" fill="#f4a3b8" opacity=".8"/><circle cx="90" cy="72" r="5" fill="#f4a3b8" opacity=".8"/>
</svg>`;

export const gameArt = {
  speech: `<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M10 14h60a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H34l-12 10v-10H10a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill="#fff" stroke="#1f2a4d" stroke-width="3"/><text x="40" y="42" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="22" fill="#c93a60">?</text><path d="M60 30h50a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8h-6v10l-12-10H60a8 8 0 0 1-8-8V38a8 8 0 0 1 8-8z" fill="#f4cf3a" stroke="#1f2a4d" stroke-width="3"/><circle cx="74" cy="47" r="3" fill="#1f2a4d"/><circle cx="85" cy="47" r="3" fill="#1f2a4d"/><circle cx="96" cy="47" r="3" fill="#1f2a4d"/></svg>`,
  island: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle cx="100" cy="16" r="9" fill="#f4cf3a" stroke="#1f2a4d" stroke-width="2.5"/>
    <path d="M6 60c8-4 14-4 22 0s14 4 22 0 14-4 22 0 14 4 22 0 14-4 22 0v16H6z" fill="#5ec4ef" stroke="#1f2a4d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M18 60c2-14 16-26 42-26s40 12 42 26z" fill="#f3d9a4" stroke="#1f2a4d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 56c4-12 16-18 34-18s30 6 36 18z" fill="#8fd16a" stroke="#1f2a4d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M40 56c6-6 14-8 22-6s14 2 20 6" fill="none" stroke="#e8b77a" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="5 3"/>
    <path d="M50 46v-9l8-7 8 7v9z" fill="#fff8ea" stroke="#1f2a4d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M47 38l11-10 11 10" fill="none" stroke="#d9433b" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="55.5" y="40" width="5" height="6" rx="1" fill="#1f2a4d"/>
    <path d="M32 50v-6" stroke="#1f2a4d" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="40" r="6" fill="#3aa655" stroke="#1f2a4d" stroke-width="2.5"/>
    <path d="M82 50v-5" stroke="#1f2a4d" stroke-width="2.5" stroke-linecap="round"/><circle cx="82" cy="41" r="5" fill="#3aa655" stroke="#1f2a4d" stroke-width="2.5"/>
    <path d="M14 70q4-3 8 0M92 72q4-3 8 0" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M26 18q3-3 6 0q3-3 6 0M70 12q2.5-2.5 5 0q2.5-2.5 5 0" fill="none" stroke="#1f2a4d" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  cards: `<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="22" y="12" width="40" height="56" rx="6" fill="#2b2b2e" stroke="#1f2a4d" stroke-width="3" transform="rotate(-10 42 40)"/><rect x="58" y="10" width="40" height="56" rx="6" fill="#fff" stroke="#1f2a4d" stroke-width="3" transform="rotate(8 78 38)"/><path d="M66 40h22" stroke="#1f2a4d" stroke-width="3" stroke-linecap="round" transform="rotate(8 78 38)"/></svg>`,
  lighthouse: `<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M60 22L110 6v24z" fill="#f4cf3a" opacity=".7"/><path d="M50 74l4-46h12l4 46z" fill="#fff" stroke="#1f2a4d" stroke-width="3" stroke-linejoin="round"/><path d="M52 52h16M53 40h14" stroke="#d9433b" stroke-width="6"/><rect x="52" y="16" width="16" height="12" rx="2" fill="#f4cf3a" stroke="#1f2a4d" stroke-width="3"/></svg>`,
  buzzer: `<svg viewBox="0 0 120 80" aria-hidden="true"><ellipse cx="60" cy="62" rx="38" ry="10" fill="#1f2a4d"/><path d="M28 60V46a32 14 0 0 1 64 0v14" fill="#d9433b" stroke="#1f2a4d" stroke-width="3"/><ellipse cx="60" cy="46" rx="32" ry="12" fill="#f26b62" stroke="#1f2a4d" stroke-width="3"/></svg>`,
};
