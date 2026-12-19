// Spin & Snag: the little animated table that carries your hand.
//   belt  (Sweet Shop):    treats on plates roll in on a two-lane conveyor
//   rack  (Closet Swap):   clothes slide in along a two-rail rolling rack and sway
//   susan (Treasure Hunt): a lazy susan spins the loot around to you
//
// The hub redraws the whole screen on every live update, which would restart
// CSS animations. So every animation here is given a negative delay ("late")
// equal to how long ago it started on this phone; a redraw then picks the
// animation up exactly where it was, and idle loops are tied to the clock.

import { esc } from '../ui.js';
import { art, cardName, shortName } from './passhand-themes.js';

const PLATE = { gem: '#ffd1dc', map: '#cfeefb', chest: '#d8f2d0', key: '#ffe3b8', coin: '#e6dcff', lantern: '#cfeee6', mirror: '#ffe9a8', crown: '#ffd6ec' };

function item(o, c, i, extra = {}) {
  const { T, selId, keptId, chose } = o;
  const isSel = c.id === selId;
  const isKept = c.id === keptId;
  const cls = ['ph-item', `k-${c.k}`, isSel ? 'sel' : '', isKept ? 'kept' : '', isSel && o.selLate < 700 ? 'popping' : '', isKept && o.keptLate < 1200 ? 'snagging' : ''].filter(Boolean).join(' ');
  const style = `--i:${i};--sl:-${Math.max(0, o.selLate)}ms;--kl:-${Math.max(0, o.keptLate)}ms;--plate:${PLATE[c.k] || '#fff'};${extra.style || ''}`;
  const label = `<span class="ph-lbl">${esc(shortName(T, c))}</span>`;
  const obj = `<span class="ph-obj">${extra.before || ''}<span class="ph-art">${art(T, c)}</span>${extra.label === false ? '' : label}</span>`;
  const inner = extra.wrap ? extra.wrap(obj) : obj;
  if (chose) return `<span class="${cls}" style="${style}" role="img" aria-label="${esc(cardName(T, c))}">${inner}</span>`;
  return `<button type="button" class="${cls}" style="${style}" data-action="ph-select" data-card="${esc(c.id)}" aria-pressed="${isSel}" aria-label="${esc(cardName(T, c))}. ${esc(T.rules[c.k] || '')}">${inner}</button>`;
}

function lanes(cards) {
  const top = Math.ceil(cards.length / 2);
  return [cards.slice(0, top), cards.slice(top)];
}

function belt(o) {
  const [a, b] = lanes(o.cards);
  const lane = (list, li) => `<div class="ph-lane">
      <span class="ph-roller l"></span><span class="ph-roller r"></span>
      <div class="ph-lane-items">${list.map((c, i) => item(o, c, i + li * 5, {
        wrap: (obj) => `<span class="ph-ride">${obj}</span>`,
        before: '<span class="ph-plate"></span>',
      })).join('')}</div>
    </div>`;
  return `<div class="ph-belt">${lane(a, 0)}${b.length ? lane(b, 1) : ''}</div>`;
}

const HOOK = '<svg class="ph-hook" viewBox="0 0 20 22" aria-hidden="true"><path d="M7 7a3.2 3.2 0 1 1 4.2 3c-.8.3-1.2 1-1.2 1.8V22" fill="none" stroke="#9aa1ad" stroke-width="2" stroke-linecap="round"/></svg>';
function rack(o) {
  const [a, b] = lanes(o.cards);
  const rail = (list, li) => `<div class="ph-rail">
      <span class="ph-bar"></span>
      <div class="ph-rail-items">${list.map((c, i) => item(o, c, i + li * 5, {
        wrap: (obj) => `<span class="ph-ride"><span class="ph-sway">${HOOK}${obj}</span></span>`,
      })).join('')}</div>
    </div>`;
  return `<div class="ph-rack">
      <span class="ph-post l"></span><span class="ph-post r"></span>
      <span class="ph-wheel l"></span><span class="ph-wheel r"></span>
      ${rail(a, 0)}${b.length ? rail(b, 1) : ''}
    </div>`;
}

// A round table seen at an angle: the whole thing is squashed to TILT and each
// item is counter-rotated and un-squashed so it stays upright while it spins.
const TILT = 0.76;
function susan(o) {
  const n = Math.max(1, o.cards.length);
  const s = n <= 5 ? 60 : n <= 7 ? 54 : 48;
  const chord = n > 1 ? 2 * Math.sin(Math.PI / n) : 1;
  const R = Math.round(Math.max(70, (s + 6) / (chord * TILT), (s + 6) / chord));
  const D = 2 * R + s + 26;
  const items = o.cards.map((c, i) => {
    const a = Math.PI / 2 + (2 * Math.PI * i) / n; // first one at the front
    const x = Math.round(R * Math.cos(a));
    const y = Math.round(R * Math.sin(a));
    return item(o, c, i, { style: `left:${x}px;top:${y}px;--s:${s}px;`, label: false });
  }).join('');
  return `<div class="ph-susan" style="--D:${D}px;--tilt:${TILT};--untilt:${(1 / TILT).toFixed(4)};--spin:${o.dir === 1 ? 300 : -300}deg;height:${Math.round(D * TILT) + 26}px">
      <div class="ph-susan-shadow"></div>
      <div class="ph-susan-tilt"><div class="ph-susan-turn"><div class="ph-susan-disc"></div>${items}</div></div>
    </div>`;
}

export function scene(o) {
  const { T, fresh, arriveLate, now } = o;
  const kind = T.scene;
  const body = !fresh ? '' : kind === 'belt' ? belt(o) : kind === 'rack' ? rack(o) : susan(o);
  const cls = ['ph-stage', `s-${kind}`, `t-${T.id}`, arriveLate != null ? 'arriving' : '', o.chose ? 'chose' : '', fresh ? '' : 'empty'].filter(Boolean).join(' ');
  const style = `--late:-${arriveLate || 0}ms;--idle:-${now % 12000}ms`;
  return `<div class="${cls}" style="${style}" role="group" aria-label="Your hand, ${esc(T.where)}">
    <div class="ph-stage-top">
      <span class="ph-nb from" title="Passes to you">from <strong>${esc(o.from)}</strong></span>
      <span class="ph-stage-title">${esc(T.sceneName)}</span>
      <span class="ph-nb to" title="You pass to them">to <strong>${esc(o.to)}</strong></span>
    </div>
    ${body}
    ${fresh ? '' : `<div class="ph-stage-msg"><span class="ph-spinner" aria-hidden="true"></span>Spinning the ${esc(T.sceneName)}…</div>`}
  </div>`;
}
