import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { Event } from '@sfvga/shared-types';
import { shareSubscription } from '@/utils/sharedSubscription';
import { getFirestoreDb } from '@/services/firebase';

/**
 * A single event by id. Real-time via an onSnapshot listener that updates the
 * cache, with React Query handling the initial fetch (tech design §7).
 */
export function useEvent(eventId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!eventId) return;
    const db = getFirestoreDb();
    return shareSubscription(queryClient, `event:${eventId}`, () => onSnapshot(
      doc(db, 'events', eventId),
      (snapshot) =>
        queryClient.setQueryData<Event | null>(['event', eventId], () =>
          snapshot.exists() ? { ...(snapshot.data() as Event), id: snapshot.id } : null,
        ),
      error => {
        if (error.code === 'permission-denied') queryClient.setQueryData(['event', eventId], null);
      },
    ));
  }, [eventId, queryClient]);

  return useQuery<Event | null>({
    queryKey: ['event', eventId],
    enabled: !!eventId,
    initialData: () => (queryClient.getQueryData<Event[]>(['events', 'upcoming']) ?? [])
      .concat(queryClient.getQueryData<Event[]>(['events', 'past']) ?? []).find(event => event.id === eventId),
    initialDataUpdatedAt: () => Math.max(queryClient.getQueryState(['events', 'upcoming'])?.dataUpdatedAt ?? 0,
      queryClient.getQueryState(['events', 'past'])?.dataUpdatedAt ?? 0),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!eventId) return null;
      const db = getFirestoreDb();
      try {
        const snap = await getDoc(doc(db, 'events', eventId));
        return snap.exists() ? { ...(snap.data() as Event), id: snap.id } : null;
      } catch (error) {
        if ((error as { code?: string }).code === 'permission-denied') return null;
        throw error;
      }
    },
  });
}
