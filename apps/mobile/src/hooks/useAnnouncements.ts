import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import type { Announcement } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';
import { shareSubscription } from '@/utils/sharedSubscription';
import { fetchExistingEventIdSet } from '@/utils/existingEvents';

/**
 * Org-wide announcements (top-level `announcements` collection, tech design §2), newest
 * first. Pass `max` to cap the count — the Home feed shows the 3 most recent (UI spec §3),
 * the Announcements list screen shows them all. Real-time via an onSnapshot listener.
 */
export function useAnnouncements(max?: number) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const db = getFirestoreDb();
    const announcementsQuery = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
    return shareSubscription(queryClient, 'announcements', () => {
      let active = true;
      let generation = 0;
      const stop = onSnapshot(announcementsQuery, snapshot => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const current = ++generation;
        const rows = snapshot.docs.map(d => ({ ...(d.data() as Announcement), id: d.id }));
        const ids = rows.map(row => row.eventId).filter((id): id is string => Boolean(id));
        void fetchExistingEventIdSet(ids).then(existing => {
          if (active && current === generation) queryClient.setQueryData(['announcements', 'all'],
            rows.filter(row => !row.eventId || existing.has(row.eventId)));
        }).catch(() => { /* Preserve verified data when the connection drops. */ });
      }, () => { /* Keep the last cached data. */ });
      return () => { active = false; stop(); };
    });
  }, [queryClient]);

  return useQuery({
    queryKey: ['announcements', 'all'],
    select: (rows: Announcement[]) => max ? rows.slice(0, max) : rows,
    queryFn: async () => {
      const db = getFirestoreDb();
      const base = collection(db, 'announcements');
      const snap = await getDocs(query(base, orderBy('createdAt', 'desc')));
      const eventIds = snap.docs
        .map((entry) => (entry.data() as Announcement).eventId)
        .filter((id): id is string => Boolean(id));
      const existingEventIds = await fetchExistingEventIdSet(eventIds);
      const visible = snap.docs
        .map((d) => ({ ...(d.data() as Announcement), id: d.id }))
        .filter((a) => !a.eventId || existingEventIds.has(a.eventId));
      return visible;
    },
  });
}
