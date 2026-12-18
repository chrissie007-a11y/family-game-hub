import { initializeApp } from 'firebase/app';
import {
  getAuth, signInAnonymously, connectAuthEmulator, onAuthStateChanged,
  GoogleAuthProvider, linkWithPopup, signInWithCredential, signInWithPopup, signOut,
} from 'firebase/auth';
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

// Guests sign in anonymously: no account needed. The id is kept on this
// device, so reloading the page keeps your seat. Someone who saved their
// profile with Google stays signed in with Google instead.
export function signIn() {
  return new Promise((resolve, reject) => {
    let first = true;
    const off = onAuthStateChanged(auth, (user) => {
      if (user) { off(); resolve(user); return; }
      if (first) { first = false; signInAnonymously(auth).catch(reject); }
    });
  });
}

// Optional: link this guest profile to a Google account so it follows the
// person to other devices. Linking keeps the same id, so seats and scores stay.
// If that Google account was already used on another device, switch to it.
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const res = await linkWithPopup(auth.currentUser, provider);
    return { user: res.user, switched: false };
  } catch (e) {
    if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
      const cred = GoogleAuthProvider.credentialFromError(e);
      const res = cred ? await signInWithCredential(auth, cred) : await signInWithPopup(auth, provider);
      return { user: res.user, switched: true };
    }
    throw e;
  }
}

// Back to a fresh guest on this device.
export async function signOutToGuest() {
  await signOut(auth);
  const res = await signInAnonymously(auth);
  return res.user;
}
