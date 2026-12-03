import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, onSnapshot, orderBy, query, where, documentId } from 'firebase/firestore';
import type { AdminAccessSummary, Event } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';
import { toDate } from '@/lib/formatters';
import { useAdminAuth } from '@/hooks/useAdminAuth';

/** All events (any status), newest first. Admin-only; rules gate reads/writes by claim. */
function visibleEvents(events: Event[], access: AdminAccessSummary | null): Event[] {
  if (access?.isSuperAdmin || access?.organizationRole?.permissions.includes('events.view')) return events;
  const allowed = new Set(access?.eventAccess.filter(event => event.permissions.includes('events.view')).map(event => event.eventId) ?? []);
  return events.filter((event) => allowed.has(event.id));
}

/** Restrict event-scoped staff queries before reading, rather than hiding unrelated drafts afterward. */
function eventQueries(access: AdminAccessSummary) {
  const events = collection(getFirestoreDb(), 'events');
  if (access.isSuperAdmin || access.organizationRole?.permissions.includes('events.view')) {
    return [query(events, orderBy('startAt', 'desc'))];
  }
  const ids = access.eventAccess.filter(event => event.permissions.includes('events.view')).map(event => event.eventId);
  return Array.from({ length: Math.ceil(ids.length / 5) }, (_, i) => query(events, where(documentId(), 'in', ids.slice(i * 5, i * 5 + 5))));
}

export function useEvents() {
  const { access } = useAdminAuth();
  const queryClient = useQueryClient();
  const scope = access?.isSuperAdmin
    ? 'all'
    : (access?.organizationRole?.id ??
      access?.eventAccess
        .map((event) => event.eventId)
        .sort()
        .join(',') ??
      'none');
  const queryKey = ['admin', 'events', scope] as const;

  useEffect(() => {
    if (!access) return;
    const queries = eventQueries(access);
    const results = new Map<number, Event[]>();
    if (!queries.length) queryClient.setQueryData(['admin', 'events', scope], []);
    const unsubscribers = queries.map((eventsQuery, index) => onSnapshot(eventsQuery, snapshot => {
      results.set(index, snapshot.docs.map(entry => ({ ...(entry.data() as Event), id: entry.id })));
      if (results.size !== queries.length) return;
      const events = Array.from(results.values()).flat().sort((a,b) => (toDate(b.startAt)?.getTime() ?? 0) - (toDate(a.startAt)?.getTime() ?? 0));
      queryClient.setQueryData(['admin', 'events', scope], visibleEvents(events, access));
    }, () => { /* React Query still reports initial load failures; preserve an existing offline snapshot. */ }));
    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, [queryClient, access, scope]);

  return useQuery({
    queryKey,
    enabled: !!access,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const snapshots = await Promise.all(eventQueries(access!).map(eventsQuery => getDocs(eventsQuery)));
      const events = snapshots.flatMap(snap => snap.docs.map(d => ({ ...(d.data() as Event), id: d.id })));
      return visibleEvents(events, access).sort((a,b) => (toDate(b.startAt)?.getTime() ?? 0) - (toDate(a.startAt)?.getTime() ?? 0));
    },
  });
}
