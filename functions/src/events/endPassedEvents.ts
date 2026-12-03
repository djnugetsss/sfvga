import { onSchedule } from 'firebase-functions/v2/scheduler';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

/** Recheck inside each transaction so a concurrent date edit cannot end a future event. */
export async function endPassedEvents(now = Timestamp.now()) {
  const db = getFirestore();
  const events = await db.collection('events').where('status', '==', 'published').get();
  let ended = 0;
  for (const event of events.docs) {
    const changed = await db.runTransaction(async tx => {
      const current = await tx.get(event.ref);
      const end = current.get('endAt') as Timestamp | undefined;
      if (!current.exists || current.get('status') !== 'published' || !end || end.toMillis() > now.toMillis()) return false;
      tx.update(event.ref, { status: 'ended', updatedAt: now });
      return true;
    });
    if (changed) ended++;
  }
  return ended;
}
export const events_endPassedEvents = onSchedule(
  { schedule: '0 3 * * *', timeZone: 'America/Los_Angeles' },
  async () => { console.info('Ended passed events:', await endPassedEvents()); },
);
