import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getFirestoreDb } from '@/services/firebase';

/** Event ids that still exist in Firestore (parent doc not deleted). */
export async function fetchExistingEventIdSet(eventIds?: string[]): Promise<Set<string>> {
  const ids = eventIds ? [...new Set(eventIds.filter(Boolean))] : undefined;
  if (ids && ids.length <= 8) {
    const db = getFirestoreDb();
    const snapshots = await Promise.all(ids.map(async (id) => {
      try { return await getDoc(doc(db, 'events', id)); }
      catch (error) {
        if ((error as { code?: string }).code === 'permission-denied') return null;
        throw error;
      }
    }));
    return new Set(
      snapshots.flatMap(snapshot => snapshot?.exists() ? [snapshot.id] : []),
    );
  }
  const snap = await getDocs(query(collection(getFirestoreDb(), 'events'), where('status', 'in', ['published', 'ended'])));
  return new Set(snap.docs.map((d) => d.id));
}

export function filterByExistingEvents<T extends { eventId: string }>(
  items: T[],
  existingEventIds: Set<string>,
): T[] {
  return items.filter((item) => item.eventId && existingEventIds.has(item.eventId));
}
