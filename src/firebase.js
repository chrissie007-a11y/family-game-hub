import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator, onAuthStateChanged } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { firebaseConfig } from './firebase-config.js';

const params = new URLSearchParams(location.search);
export const usingEmulator = params.has('emu') || !firebaseConfig.apiKey;

const demo = {
  apiKey: 'demo-key',
  authDomain: 'demo-family-hub.firebaseapp.com',
  projectId: 'demo-family-hub',
  databaseURL: 'https://demo-family-hub-default-rtdb.firebaseio.com',
};

export const app = initializeApp(usingEmulator ? demo : firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

if (usingEmulator) {
  const host = location.hostname || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectDatabaseEmulator(db, host, 9000);
}

// Anonymous sign-in: no account needed. The id is kept on this device,
// so reloading the page keeps your seat.
export function signIn() {
  return new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, (user) => {
      if (user) { off(); resolve(user); }
    });
    signInAnonymously(auth).catch(reject);
  });
}
