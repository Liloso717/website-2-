/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  signInWithCredential,
  linkWithPopup,
  signOut,
  type AuthProvider,
  type UserCredential,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Suppress noisy internal WebChannel transport warnings in iframe/proxy environments
setLogLevel('silent');

const app = initializeApp(firebaseConfig);

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance(); /* CRITICAL: Named database initialized with long-polling */
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
// Google Calendar Workspace scopes
googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');
googleProvider.addScope('https://www.googleapis.com/auth/calendar.readonly');
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// In-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

// Initialize auth state listener and clear cached token on signout
auth.onAuthStateChanged((user) => {
  if (!user) {
    cachedAccessToken = null;
  }
});

// Every visitor gets a quiet guest (anonymous) Firebase account so the
// database rules can tell one visitor's profile / presence apart from another's.
// Requires "Anonymous" to be enabled under Firebase Console > Authentication > Sign-in method.
let guestAuthPromise: Promise<string | null> | null = null;

export function ensureGuestAuth(): Promise<string | null> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser.uid);
  if (!guestAuthPromise) {
    guestAuthPromise = (async () => {
      try {
        await auth.authStateReady();
        if (auth.currentUser) return auth.currentUser.uid;
        const cred = await signInAnonymously(auth);
        return cred.user.uid;
      } catch (error) {
        console.warn('Guest sign-in unavailable:', error);
        return null;
      } finally {
        guestAuthPromise = null;
      }
    })();
  }
  return guestAuthPromise;
}

// When a guest signs in with Google, upgrade the guest account instead of
// replacing it, so the profile they already built stays theirs.
async function signInOrUpgrade(provider: AuthProvider): Promise<UserCredential> {
  const current = auth.currentUser;
  if (current?.isAnonymous) {
    try {
      return await linkWithPopup(current, provider);
    } catch (error: any) {
      const code = error?.code;
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        const existingCred = GoogleAuthProvider.credentialFromError(error);
        if (existingCred) return signInWithCredential(auth, existingCred);
      } else {
        throw error;
      }
    }
  }
  return signInWithPopup(auth, provider);
}

export const getCachedAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const signInWithGoogleCalendar = async () => {
  try {
    const result = await signInOrUpgrade(googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.warn('Google Calendar sign-in notice:', error);
    if (error?.code === 'auth/unauthorized-domain') {
      throw new Error(
        `Domain "${window.location.hostname}" is not yet authorized for Google Sign-In.`
      );
    }
    throw error;
  }
};

export const communityGoogleProvider = new GoogleAuthProvider();
communityGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const signInWithGoogleCommunity = async () => {
  try {
    const result = await signInOrUpgrade(communityGoogleProvider);
    return result.user;
  } catch (error: any) {
    console.warn('Google community sign-in notice:', error);
    if (error?.code === 'auth/unauthorized-domain') {
      throw new Error(
        `Domain "${window.location.hostname}" is not yet authorized for Google Sign-In.`
      );
    }
    throw error;
  }
};

export const signOutUser = async () => {
  cachedAccessToken = null;
  await signOut(auth);
};

export const OWNER_ADMIN_EMAILS = ['vtro6tv@gmail.com', 'biggs717o@gmail.com'] as const;

export function isOwnerAdminUser(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined
): boolean {
  if (!user || !user.email || !user.emailVerified) return false;
  return (OWNER_ADMIN_EMAILS as readonly string[]).includes(user.email.toLowerCase());
}


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore operating in offline cache mode until connection resumes.');
    }
  }
}
