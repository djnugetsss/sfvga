import { functionsClient } from './functionsClient';
import { getFirebaseAuth } from './firebase';

type Session = Awaited<ReturnType<typeof functionsClient.auth.createAdminSession>>;
const MAX_AGE = 30_000;
let prepared: { uid: string; startedAt: number; promise: Promise<Session> } | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function clearPreparedAdminSession() {
  prepared = undefined;
  if (expiry) clearTimeout(expiry);
  expiry = undefined;
}

/** Prepare only while an authorized user views Profile; keep this single-use token in memory. */
export function prepareAdminSession(uid: string) {
  if (getFirebaseAuth().currentUser?.uid !== uid) return;
  if (prepared?.uid === uid && Date.now() - prepared.startedAt < MAX_AGE) return;
  clearPreparedAdminSession();
  const entry = { uid, startedAt: Date.now(), promise: functionsClient.auth.createAdminSession() };
  prepared = entry;
  expiry = setTimeout(() => { if (prepared === entry) clearPreparedAdminSession(); }, MAX_AGE);
  void entry.promise.catch(() => { if (prepared === entry) clearPreparedAdminSession(); });
}

/** Taking a token always consumes it. Dashboard authorization is still checked by the server. */
export function takeAdminSession(): Promise<Session> {
  const entry = prepared;
  clearPreparedAdminSession();
  if (entry && entry.uid === getFirebaseAuth().currentUser?.uid && Date.now() - entry.startedAt < MAX_AGE) return entry.promise;
  return functionsClient.auth.createAdminSession();
}
