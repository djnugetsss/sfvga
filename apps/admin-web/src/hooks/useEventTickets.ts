import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import type { Ticket } from '@sfvga/shared-types';
import { getFirestoreDb } from '@/services/firebase';

export interface AdminTicket extends Ticket {
  id: string;
  registrationId: string;
}

/**
 * All tickets for one event, keyed by registration id. Used on the admin registrations
 * page so staff can view current status and historical QR generations.
 */
export function useEventTickets(eventId: string, registrationIds: string[]) {
  // Registration status updates must not tear down every ticket subscription.
  const idsKey = JSON.stringify([...new Set(registrationIds)].sort());
  const ids = useMemo(() => JSON.parse(idsKey) as string[], [idsKey]);
  const [result, setResult] = useState<{
    eventId: string;
    tickets: Record<string, AdminTicket[]>;
    failed: Record<string, boolean>;
  }>();

  useEffect(() => {
    let active = true;
    const db = getFirestoreDb();
    setResult({ eventId, tickets: {}, failed: {} });
    const update = (registrationId: string, tickets: AdminTicket[], failed = false) => {
      if (!active) return;
      setResult(current => current?.eventId === eventId
        ? { eventId, tickets: { ...current.tickets, [registrationId]: tickets },
            failed: { ...current.failed, [registrationId]: failed } }
        : current);
    };
    const subscriptions = ids.map(registrationId => onSnapshot(
      collection(db, 'events', eventId, 'registrations', registrationId, 'tickets'),
      snapshot => update(registrationId, snapshot.docs.map(doc => ({
        ...(doc.data() as Ticket), id: doc.id, registrationId,
      }))),
      () => update(registrationId, [], true),
    ));
    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [eventId, ids]);

  return {
    data: result?.eventId === eventId ? result.tickets : undefined,
    failed: result?.eventId === eventId ? result.failed : undefined,
  };
}
