import { onSchedule } from 'firebase-functions/v2/scheduler';
import { getFirestore, Timestamp, type Firestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import { collectTokensForUsers } from './audience';
import { sendPushToTokens } from '../shared/pushNotifications';
import { workflowEligible } from '../shared/paymentWorkflow';
import { eventReminderDays, reminderRegistrationEligible } from './eventReminderPolicy';

/** One delivery record per member, event start time and reminder period, not per ticket. */
export async function remindEvent(db: Firestore, event: DocumentSnapshot, now: Date) {
  const initialStart = event.get('startAt') as Timestamp | undefined;
  if (!initialStart || eventReminderDays(initialStart.toDate(), now) === null) return;
  const registrations = await db.collection(`events/${event.id}/registrations`).get();
  const recipients = new Map<string, typeof registrations.docs[number]>();
  for (const reg of registrations.docs) {
    const data = reg.data();
    if (typeof data.userId === 'string' && reminderRegistrationEligible(data, workflowEligible(data))) {
      recipients.set(data.userId, reg);
    }
  }
  for (const [uid, registration] of recipients) {
    // Separate jobs/retries cannot claim the same recipient simultaneously.
    const days = eventReminderDays(initialStart.toDate(), now)!;
    const delivery = event.ref.collection('reminderDeliveries')
      .doc(`${uid}-${initialStart.toMillis()}-${days}`);
    const claimed = await db.runTransaction(async tx => {
      const [current, reg, user, prior] = await Promise.all([
        tx.get(event.ref), tx.get(registration.ref), tx.get(db.doc(`users/${uid}`)), tx.get(delivery),
      ]);
      const start = current.get('startAt') as Timestamp | undefined;
      if (current.get('status') !== 'published' || !start || start.toMillis() !== initialStart.toMillis() ||
          eventReminderDays(start.toDate(), now) !== days || !reg.exists ||
          reg.get('userId') !== uid || !reminderRegistrationEligible(reg.data()!, workflowEligible(reg.data()!)) ||
          !user.exists || user.get('notificationPrefs')?.pushEnabled === false ||
          prior.get('status') === 'sent' || (prior.get('leaseUntil')?.toMillis() ?? 0) > now.getTime()) return null;
      // Preserve the old job's day-before delivery flag during migration.
      if (days === 1 && !prior.exists && reg.get('eventReminderSent') === true) return null;
      const tokens = collectTokensForUsers([{
        uid, expoPushTokens: user.get('expoPushTokens'), fcmTokens: user.get('fcmTokens'),
        notificationPrefs: user.get('notificationPrefs'),
      }], 'eventReminders');
      if (!tokens.length) return null; // Don't consume the reminder before a device is registered.
      tx.set(delivery, {
        status: 'pending', leaseUntil: Timestamp.fromMillis(now.getTime() + 120000),
        attempts: (prior.get('attempts') ?? 0) + 1, lastAttemptAt: Timestamp.fromDate(now),
      }, { merge: true });
      const dateLabel = start.toDate().toLocaleString('en-US', {
        timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric',
        hour: 'numeric', minute: '2-digit',
      });
      const location = current.get('location')?.name;
      return {
        tokens,
        title: `${String(current.get('title') || 'Your event')} ${days === 1 ? 'is tomorrow' : 'is in 3 days'}`,
        body: `${dateLabel}${location ? ` · ${location}` : ''}. View your tickets.`,
      };
    });
    if (!claimed) continue;
    let sent = 0;
    try {
      sent = await sendPushToTokens(claimed.tokens, {
        title: claimed.title, body: claimed.body, data: { type: 'event_reminder', eventId: event.id },
      });
    } finally {
      await delivery.set({
        status: sent > 0 ? 'sent' : 'pending', leaseUntil: Timestamp.fromMillis(0),
        ...(sent > 0 ? { sentAt: Timestamp.now() } : {}),
      }, { merge: true });
    }
  }
}

/** Morning reminders, with daytime retries for late registrations or temporary failures. */
export const notifications_eventReminder = onSchedule(
  { schedule: '0 9-19 * * *', timeZone: 'America/Los_Angeles' },
  async () => {
    const db = getFirestore();
    const events = await db.collection('events').where('status', '==', 'published').get();
    let failures = 0;
    for (const event of events.docs) {
      try { await remindEvent(db, event, new Date()); }
      catch { failures++; console.error('Event reminder processing failed', event.id); }
    }
    if (failures) throw new Error(`${failures} event reminder jobs failed; retry on the next run.`);
  },
);
