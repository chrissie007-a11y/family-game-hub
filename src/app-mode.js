// My BoardRoom as a phone app. The site installs to the home screen (there is no
// separate app to build): this file knows whether we are running as that app,
// offers the install, keeps the screen awake during a game, and remembers the
// table you were at, because phones close apps in the background.
import { usingEmulator } from './firebase.js';

export const isApp = navigator.standalone === true
  || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
if (isApp) document.documentElement.classList.add('in-app');

const ua = navigator.userAgent;
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(ua);

/* ---------- Installing ---------- */

let installEvent = null;
export const canInstallNow = () => !!installEvent;
export function watchInstall(onChange) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; onChange(); });
  window.addEventListener('appinstalled', () => { installEvent = null; hideInstallCard(); onChange(); });
}
export async function installNow() {
  const e = installEvent;
  if (!e) return;
  installEvent = null; // each event can only be used once
  e.prompt();
  await e.userChoice.catch(() => {});
}

const HIDE_KEY = 'hub.app-card';
let hidden = false;
try { hidden = localStorage.getItem(HIDE_KEY) === 'hidden'; } catch {}
export function hideInstallCard() { hidden = true; try { localStorage.setItem(HIDE_KEY, 'hidden'); } catch {} }
export const showInstallCard = () => !isApp && !hidden && (isIOS || isAndroid);

// The service worker opens the app quickly, and still opens it with a weak signal.
if (import.meta.env.PROD && !usingEmulator && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(/\/cozy\/(index\.html)?$/.test(location.pathname) ? '../sw.js' : './sw.js').catch((e) => console.warn('sw', e)));
}

/* ---------- The table you were at ---------- */

const TABLE_KEY = 'hub.table';
export function rememberTable(code) { try { localStorage.setItem(TABLE_KEY, code); } catch {} }
export function forgetTable(code) { try { if (!code || localStorage.getItem(TABLE_KEY) === code) localStorage.removeItem(TABLE_KEY); } catch {} }
export function rememberedTable() { try { return localStorage.getItem(TABLE_KEY) || ''; } catch { return ''; } }

/* ---------- Keep the screen on while a game is being played ---------- */

let wantAwake = false;
let lock = null;
let asking = false;
async function syncLock() {
  if (!navigator.wakeLock || asking) return;
  if (wantAwake && !lock && !document.hidden) {
    asking = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { /* low battery, or not allowed: the phone dims as usual */ }
    asking = false;
    if (!wantAwake && lock) lock.release().catch(() => {});
  } else if (!wantAwake && lock) lock.release().catch(() => {});
}
export function keepAwake(on) { if (on !== wantAwake) { wantAwake = on; syncLock(); } }
document.addEventListener('visibilitychange', syncLock);
