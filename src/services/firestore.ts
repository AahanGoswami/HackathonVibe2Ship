/**
 * Firestore data adapter. Active only when Firebase is configured via
 * VITE_FIREBASE_* env vars; otherwise every function is a safe no-op and the
 * app keeps running on the local (localStorage) store. This mirrors the
 * surface of services/db.ts so the two can run side by side.
 */
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../lib/firebase";
import type { ActivityEvent, Issue, User } from "../types";

const ISSUES = "issues";
const USERS = "users";
const ACTIVITY = "activity";

/** True when a real Firestore instance is available. */
export const cloudEnabled: boolean = isFirebaseConfigured && db !== null;

const noop = () => {};

export function subscribeIssues(cb: (issues: Issue[]) => void): () => void {
  if (!db) return noop;
  const q = query(collection(db, ISSUES), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as Issue)),
    () => {
      /* permission / network errors fall back to the local store */
    },
  );
}

export function subscribeUsers(cb: (users: User[]) => void): () => void {
  if (!db) return noop;
  return onSnapshot(
    collection(db, USERS),
    (snap) => cb(snap.docs.map((d) => d.data() as User)),
    () => {},
  );
}

export function subscribeActivity(cb: (events: ActivityEvent[]) => void): () => void {
  if (!db) return noop;
  const q = query(collection(db, ACTIVITY), orderBy("at", "desc"), limit(60));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as ActivityEvent)),
    () => {},
  );
}

export function pushIssuesToCloud(issues: Issue[]): void {
  if (!db) return;
  const store = db;
  for (const issue of issues) {
    void setDoc(doc(store, ISSUES, issue.id), issue, { merge: true });
  }
}

export function pushUsersToCloud(users: User[]): void {
  if (!db) return;
  const store = db;
  for (const user of users) {
    void setDoc(doc(store, USERS, user.id), user, { merge: true });
  }
}

export function pushActivityToCloud(event: ActivityEvent): void {
  if (!db) return;
  void setDoc(doc(db, ACTIVITY, event.id), event, { merge: true });
}
