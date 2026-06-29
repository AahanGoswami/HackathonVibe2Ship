/**
 * Firebase Authentication hook. Provides Google + guest (anonymous) sign-in
 * when Firebase is configured. When it isn't, `enabled` is false and the UI
 * simply hides the auth controls, so the local demo is unaffected.
 */
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously as fbSignInAnonymously,
  signInWithPopup,
  signOut as fbSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";

export interface AuthApi {
  user: FirebaseUser | null;
  loading: boolean;
  enabled: boolean;
  signInWithGoogle: () => Promise<void>;
  signInGuest: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAuth(): AuthApi {
  const [user, setUser] = useState<FirebaseUser | null>(() => auth?.currentUser ?? null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setLoading(false);
    });
  }, []);

  return {
    user,
    loading,
    enabled: isFirebaseConfigured,
    signInWithGoogle: async () => {
      if (!auth) return;
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    signInGuest: async () => {
      if (!auth) return;
      await fbSignInAnonymously(auth);
    },
    signOut: async () => {
      if (!auth) return;
      await fbSignOut(auth);
    },
  };
}
