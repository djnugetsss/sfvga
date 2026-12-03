import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import type { Registration } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';
import { shareSubscription } from '@/utils/sharedSubscription';
import { useAuthContext } from '@/providers/AuthProvider';
import { fetchExistingEventIdSet, filterByExistingEvents } from '@/utils/existingEvents';

/** A registration plus the id of the event it belongs to (its parent). */
export interface MyRegistration extends Registration {
  eventId: string;
}

function isMissingIndexError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: string }).code) : '';
  const message = 'message' in error ? String((error as { message?: string }).message) : '';
  return (
    code === 'failed-precondition' ||
    /requires an index|COLLECTION_GROUP|collection group/i.test(message)
  );
}

/** Prefer path segments so collection-group hits always resolve events/{eventId}/registrations/{id}. */
function eventIdFromRegistrationPath(path: string): string {
  const segments = path.split('/');
  if (
    segments.length >= 4 &&
    segments[0] === 'events' &&
    segments[2] === 'registrations' &&
    segments[1]
  ) {
    return segments[1];
  }
  return '';
}

/**
 * Preferred path: collection-group query (needs registrations.userId COLLECTION_GROUP index).
 * Fallback: scan events and query each registrations subcollection (works without that index).
 */
export async function fetchMyRegistrations(uid: string, eventId?: string): Promise<MyRegistration[]> {
  const db = getFirestoreDb();
  const constraints: QueryConstraint[] = [where('userId', '==', uid)];
  if (eventId) {
    const snap = await getDocs(query(collection(db, 'events', eventId, 'registrations'), ...constraints));
    return snap.docs.map(d => ({ ...(d.data() as Registration), id: d.id, eventId }));
  }

  try {
    const snap = await getDocs(query(collectionGroup(db, 'registrations'), ...constraints));
    const registrations = snap.docs
      .map((d) => ({
        ...(d.data() as Registration),
        id: d.id,
        eventId: eventIdFromRegistrationPath(d.ref.path) || d.ref.parent.parent?.id || '',
      }))
      .filter((r) => Boolean(r.eventId));
    const existingEventIds = await fetchExistingEventIdSet(registrations.map((r) => r.eventId));
    const visible = filterByExistingEvents(registrations, existingEventIds);
    return eventId ? visible.filter((r) => r.eventId === eventId) : visible;
  } catch (error) {
    if (!isMissingIndexError(error)) throw error;

    // Index still building / not deployed — fall back to per-event queries.
    if (eventId) {
      const eventSnap = await getDoc(doc(db, 'events', eventId));
      if (!eventSnap.exists()) return [];
      const snap = await getDocs(
        query(collection(db, 'events', eventId, 'registrations'), where('userId', '==', uid)),
      );
      return snap.docs.map((d) => ({
        ...(d.data() as Registration),
        id: d.id,
        eventId,
      }));
    }

    const eventsSnap = await getDocs(query(collection(db, 'events'), where('status', 'in', ['published', 'ended'])));
    const nested = await Promise.all(
      eventsSnap.docs.map(async (eventDoc) => {
        const snap = await getDocs(
          query(collection(db, 'events', eventDoc.id, 'registrations'), where('userId', '==', uid)),
        );
        return snap.docs.map((d) => ({
          ...(d.data() as Registration),
          id: d.id,
          eventId: eventDoc.id,
        }));
      }),
    );
    return nested.flat();
  }
}

/**
 * The current member's registrations across all events (collection-group query on
 * registrations where userId == uid, per tech design §3). Optionally filtered to a single
 * event. Shared real-time listeners update the cache directly.
 */
export function useMyRegistrations(eventId?: string) {
  const { firebaseUser } = useAuthContext();
  const uid = firebaseUser?.uid;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!uid) return;
    return shareSubscription(queryClient, `registrations:${uid}:${eventId ?? 'all'}`, () => {
      const db = getFirestoreDb();
      const registrationsQuery = query(
        eventId ? collection(db, 'events', eventId, 'registrations') : collectionGroup(db, 'registrations'),
        where('userId', '==', uid),
      );
      let generation = 0;
      let active = true;
      const stop = onSnapshot(registrationsQuery, snapshot => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const current = ++generation;
        const rows = snapshot.docs.map(d => ({ ...(d.data() as Registration), id: d.id,
          eventId: eventId || eventIdFromRegistrationPath(d.ref.path) }));
        if (eventId) queryClient.setQueryData(['myRegistrations', uid, eventId], rows);
        else void fetchExistingEventIdSet(rows.map(row => row.eventId)).then(ids => {
          if (active && generation === current) queryClient.setQueryData(['myRegistrations', uid, 'all'], filterByExistingEvents(rows, ids));
        }).catch(() => { /* Retain the last verified data during network failures. */ });
      }, error => {
        if (isMissingIndexError(error)) void queryClient.invalidateQueries({ queryKey: ['myRegistrations', uid] });
      });
      return () => { active = false; stop(); };
    });
  }, [uid, eventId, queryClient]);

  return useQuery({
    queryKey: ['myRegistrations', uid, eventId ?? 'all'],
    enabled: !!uid,
    queryFn: async () => {
      if (!uid) return [];
      return fetchMyRegistrations(uid, eventId);
    },
  });
}
