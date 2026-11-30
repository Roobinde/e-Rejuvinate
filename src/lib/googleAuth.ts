import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

const googleAccountProvider = new GoogleAuthProvider();
googleAccountProvider.setCustomParameters({ prompt: 'select_account' });

const driveProvider = new GoogleAuthProvider();
driveProvider.addScope('https://www.googleapis.com/auth/drive.file');

let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;

let manualGoogleAuthInProgress = false;

export const setManualGoogleAuthInProgress = (inProgress: boolean): void => {
  manualGoogleAuthInProgress = inProgress;
};

export const isGoogleSignInActive = (): boolean => isSigningIn || manualGoogleAuthInProgress;

export const onFirebaseAuthChange = (callback: (user: User | null) => void): Unsubscribe => {
  return onAuthStateChanged(auth, callback);
};

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedDriveAccessToken) {
      onAuthSuccess?.(user, cachedDriveAccessToken);
    } else if (!isSigningIn) {
      cachedDriveAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleAccount = async (): Promise<{ user: User; idToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleAccountProvider);
    const idToken = await result.user.getIdToken();
    return { user: result.user, idToken };
  } finally {
    isSigningIn = false;
  }
};

export const signInWithGoogleDrive = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive permission token.');
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => cachedDriveAccessToken;

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedDriveAccessToken = null;
};
