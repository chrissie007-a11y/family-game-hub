// Shared bits for Spin & Snag's cute card art: outline, little faces, shines.

export const INK = '#4a3040';
export const O = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
export const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;

// Two dot eyes, a small smile and pink cheeks. s scales it.
export function face(cx, cy, s = 1) {
  const e = 4.2 * s;
  return `<g class="ph-face">
    <circle cx="${cx - e}" cy="${cy}" r="${1.7 * s}" fill="${INK}"/><circle cx="${cx + e}" cy="${cy}" r="${1.7 * s}" fill="${INK}"/>
    <circle cx="${cx - e + 0.6 * s}" cy="${cy - 0.6 * s}" r="${0.55 * s}" fill="#fff"/><circle cx="${cx + e + 0.6 * s}" cy="${cy - 0.6 * s}" r="${0.55 * s}" fill="#fff"/>
    <path d="M${cx - 1.8 * s} ${cy + 2 * s}q${1.8 * s} ${1.8 * s} ${3.6 * s} 0" fill="none" stroke="${INK}" stroke-width="${1.5 * s}" stroke-linecap="round"/>
    <ellipse cx="${cx - 7.4 * s}" cy="${cy + 2.6 * s}" rx="${2.2 * s}" ry="${1.3 * s}" fill="#ff8fab" opacity=".55"/><ellipse cx="${cx + 7.4 * s}" cy="${cy + 2.6 * s}" rx="${2.2 * s}" ry="${1.3 * s}" fill="#ff8fab" opacity=".55"/>
  </g>`;
}
export const shine = (x, y, rx = 3, ry = 1.8, rot = -25) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".7" transform="rotate(${rot} ${x} ${y})"/>`;
export const sparkle = (x, y, r = 3, fill = '#fff') => `<path d="M${x} ${y - r}q${r * 0.25} ${r * 0.75} ${r} ${r}q-${r * 0.75} ${r * 0.25}-${r} ${r}q-${r * 0.25}-${r * 0.75}-${r}-${r}q${r * 0.75}-${r * 0.25} ${r}-${r}z" fill="${fill}"/>`;
export const badge = (v) => `<circle cx="51" cy="13" r="8.5" fill="#fff" ${O}/><text x="51" y="17.2" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="12.5" fill="${INK}">${Number(v) || 0}</text>`;

