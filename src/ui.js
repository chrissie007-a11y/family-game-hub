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
  <rect x="4" y="4" width="40" height="40" rx="11" fill="#15161c"/>
  <g fill="#fff"><circle cx="16" cy="16" r="3.6"/><circle cx="24" cy="24" r="3.6"/></g><circle cx="32" cy="32" r="3.6" fill="#3fd0c2"/>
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

// Simple white line glyphs, drawn over each game's gradient.
export const gameArt = {
  speech: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 14h30a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H22l-8 7v-7H8a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5z" fill="rgba(255,255,255,.12)"/><path d="M47 24h9a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5h-3v7l-8-7H32a5 5 0 0 1-5-5v-2"/><path d="M19 23.5a4 4 0 1 1 5.5 3.7c-1 .4-1.5 1.2-1.5 2.3v.5"/><circle cx="23" cy="33.5" r=".6" fill="#fff"/></svg>`,
  island: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="52" cy="11" r="4"/><path d="M8 45c3-6 12-9 24-9s21 3 24 9" fill="rgba(255,255,255,.14)"/><path d="M19 38c1-9 0-16-3-22"/><path d="M16 16c-4-3-9-3-12 0M16 16c-1-4-5-7-9-7M16 16c3-4 8-5 12-3M16 16c4-1 8 1 10 5M16 16c-2 2-3 6-2 9"/><path d="M33 37v-6h14v6"/><path d="M30 31l10-8 10 8z" fill="rgba(255,255,255,.18)"/><path d="M38 37v-4h4v4"/><path d="M4 50c4 0 4-3 8-3s4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3"/><path d="M8 57c4 0 4-3 8-3s4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3 4 3 8 3" opacity=".55"/></svg>`,
  cards: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="14" width="24" height="34" rx="4" transform="rotate(-10 22 31)" fill="rgba(255,255,255,.12)"/><rect x="30" y="14" width="24" height="34" rx="4" transform="rotate(8 42 31)"/><path d="M37 30h11" transform="rotate(8 42 31)"/></svg>`,
  lighthouse: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M26 54l3-30h6l3 30z" fill="rgba(255,255,255,.12)"/><rect x="27" y="14" width="10" height="9" rx="2"/><path d="M38 17l20-7M38 20l20 4" opacity=".7"/><path d="M20 54h24"/></svg>`,
  suits: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="16" width="22" height="32" rx="4" transform="rotate(-14 20 32)" fill="rgba(255,255,255,.1)"/><rect x="21" y="13" width="22" height="32" rx="4" fill="rgba(255,255,255,.16)"/><rect x="33" y="16" width="22" height="32" rx="4" transform="rotate(14 44 32)" fill="rgba(255,255,255,.1)"/><path d="M27 31c1.6 0 1.6-1.7 3.2-1.7s1.6 1.7 3.2 1.7 1.6-1.7 3.2-1.7"/><path d="M27 36c1.6 0 1.6-1.7 3.2-1.7s1.6 1.7 3.2 1.7 1.6-1.7 3.2-1.7"/></svg>`,
  vault: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="10" width="46" height="42" rx="5" fill="rgba(255,255,255,.1)"/><circle cx="32" cy="31" r="12"/><circle cx="32" cy="31" r="3.5"/><path d="M32 19v4M32 39v4M20 31h4M40 31h4"/><path d="M14 52v4M50 52v4M55 22h3M55 40h3"/></svg>`,
  bingo: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="12" width="40" height="40" rx="5" fill="rgba(255,255,255,.1)"/><path d="M25.3 12v40M38.7 12v40M12 25.3h40M12 38.7h40"/><circle cx="18.7" cy="18.7" r="3.2" fill="#ff5a66" stroke="none"/><circle cx="32" cy="32" r="3.2" fill="#ff5a66" stroke="none"/><circle cx="45.3" cy="45.3" r="3.2" fill="#ff5a66" stroke="none"/></svg>`,
  shirt: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 10l-14 8 5 11 6-3v28h22V26l6 3 5-11-14-8c-1 4-4 6-8 6s-7-2-8-6z" fill="rgba(255,255,255,.12)"/><path d="M24 10l8 10 8-10"/><path d="M21 44h22" stroke="#ff7a85" stroke-width="3"/></svg>`,
  buzzer: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="32" cy="44" rx="22" ry="7"/><path d="M14 44v-8a18 8 0 0 1 36 0v8" fill="rgba(255,255,255,.12)"/><path d="M32 12v8M20 16l4 6M44 16l-4 6"/></svg>`,
  hanger: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M27 17a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3V28"/><path d="M32 28 7 45h50z" fill="rgba(255,255,255,.12)"/><path d="M7 45h50" stroke="#ff7a85"/></svg>`,
  spin: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="32" cy="40" rx="26" ry="11" fill="rgba(255,255,255,.12)"/><path d="M6 40v4c0 6 11.6 11 26 11s26-5 26-11v-4"/><path d="M16 38c-3-6 1-11 6-11s9 5 6 11z" fill="rgba(255,255,255,.2)"/><path d="M15 31h14"/><circle cx="44" cy="27" r="7" fill="rgba(255,255,255,.2)"/><path d="M41 24l2-1M47 26l1.5 1"/><path d="M27 45c0-6 10-6 10 0" fill="rgba(255,255,255,.2)"/><path d="M50 12a10 10 0 0 0-14-2M50 12l1-5M50 12l-5-.5"/></svg>`,
  grid: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="10" width="44" height="44" rx="6" fill="rgba(255,255,255,.08)"/><path d="M24.7 10v44M39.3 10v44M10 24.7h44M10 39.3h44" opacity=".5"/><path d="M17.3 17.3L32 32l14.7-14.7" stroke="#3fd0c2" stroke-width="5" opacity=".75"/><circle cx="17.3" cy="17.3" r="4" fill="#3fd0c2" stroke="none"/><circle cx="32" cy="32" r="4" fill="#3fd0c2" stroke="none"/><circle cx="46.7" cy="17.3" r="4" fill="#3fd0c2" stroke="none"/></svg>`,
  golf: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 48c6-10 16-14 28-14s20 5 24 14c-8 6-44 6-52 0z" fill="rgba(255,255,255,.14)"/><ellipse cx="40" cy="43" rx="5" ry="2" fill="rgba(0,0,0,.35)"/><path d="M40 43V9"/><path d="M40 9l15 5.5L40 20z" fill="rgba(255,255,255,.3)"/><circle cx="20" cy="43" r="4" fill="#fff"/></svg>`,
  tiles: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="24" height="24" rx="2" fill="rgba(255,255,255,.12)"/><rect x="32" y="8" width="24" height="24" rx="2"/><rect x="8" y="32" width="24" height="24" rx="2"/><rect x="32" y="32" width="24" height="24" rx="2" stroke-dasharray="4 3" opacity=".7"/><path d="M8 8h24c-3 8-21 8-24 0z" fill="rgba(255,255,255,.28)"/><path d="M44 8v24M8 44h24"/><path d="M21 21l3-3 3 3v4h-6z" fill="rgba(255,255,255,.25)"/></svg>`,
  fan: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="16" width="20" height="30" rx="3.5" transform="rotate(-16 18 31)" fill="rgba(255,255,255,.1)"/><rect x="22" y="13" width="20" height="30" rx="3.5" fill="rgba(255,255,255,.16)"/><rect x="36" y="16" width="20" height="30" rx="3.5" transform="rotate(16 46 31)"/><path d="M28 24l4-4 4 4-4 6z"/><path d="M18 54c8 4 20 4 28 0M42 50l4 4-5 2"/></svg>`,
};
