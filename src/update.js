// Keeps every phone on the same version of the site. A tab left open for days
// would otherwise keep running old code, and miss new words, looks or rules.
// Each build has a stamp; when the site's stamp is newer than this tab's, the
// tab reloads by itself as soon as nothing is being played or typed.
/* global __BUILD__ */

const mine = typeof __BUILD__ === 'undefined' ? '' : __BUILD__;
const TRIED = 'hub.updated';

export function freshen() {
  // Ask past the browser's saved copy of the page, then reload.
  return fetch(location.pathname + location.search, { cache: 'reload' }).catch(() => {}).then(() => location.reload());
}

export function keepUpdated({ base = './', safe }) {
  if (!mine) return;
  let next = '';
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  const apply = () => {
    if (!next || typing() || !safe()) return;
    try {
      if (sessionStorage.getItem(TRIED) === next) return; // once per version, never a loop
      sessionStorage.setItem(TRIED, next);
    } catch { return; }
    freshen();
  };
  const check = async () => {
    try {
      const r = await fetch(`${base}version.json?${Date.now()}`, { cache: 'no-store' });
      const v = r.ok ? (await r.json()).build : '';
      if (v && v !== mine) { next = v; apply(); }
    } catch { /* offline: try later */ }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) check(); });
  setInterval(check, 5 * 60000);
  setInterval(apply, 4000);
  check();
}
