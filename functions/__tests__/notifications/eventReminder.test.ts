import { Timestamp, type Firestore, type DocumentSnapshot } from 'firebase-admin/firestore';
import { remindEvent } from '../../src/notifications/eventReminder';
import { eventReminderDays, reminderRegistrationEligible } from '../../src/notifications/eventReminderPolicy';
import { sendPushToTokens } from '../../src/shared/pushNotifications';

jest.mock('../../src/shared/pushNotifications', () => ({ sendPushToTokens: jest.fn() }));
const send = jest.mocked(sendPushToTokens);
const now = new Date('2026-12-02T17:00:00Z');
const startAt = Timestamp.fromDate(new Date('2026-12-05T23:00:00Z'));

function fixture() {
  const data = new Map<string, Record<string, any>>([
    ['events/event', { title: 'Community dinner', status: 'published', startAt, location: { name: 'Valley hall' } }],
    ['events/event/registrations/reg', { userId: 'member', workflowVersion: 1, signupStatus: 'submitted', reviewStatus: 'approved', totalAmount: 20, paymentStatus: 'paid' }],
    ['users/member', { fcmTokens: ['device'] }],
  ]);
  const ref = (path: string): any => ({
    path, id: path.split('/').pop(),
    collection: (name: string) => ({ doc: (id: string) => ref(`${path}/${name}/${id}`) }),
    set: async (value: Record<string, any>) => { data.set(path, { ...data.get(path), ...value }); },
  });
  const snapshot = (path: string): any => {
    const value = data.get(path);
    return { id: path.split('/').pop(), ref: ref(path), exists: !!value, data: () => value, get: (key: string) => value?.[key] };
  };
  const db = {
    doc: ref,
    collection: (path: string) => ({ get: async () => ({ docs: [...data.keys()].filter(key => key.startsWith(path + '/') && key.split('/').length === path.split('/').length + 1).map(snapshot) }) }),
    runTransaction: async (run: any) => run({ get: async (doc: any) => snapshot(doc.path), set: (doc: any, value: any) => data.set(doc.path, { ...data.get(doc.path), ...value }) }),
  } as unknown as Firestore;
  return { data, db, event: snapshot('events/event') as DocumentSnapshot };
}

beforeEach(() => { send.mockReset(); send.mockResolvedValue(1); });

it('sends once per member/period even with multiple registrations and repeated runs', async () => {
  const f = fixture();
  f.data.set('events/event/registrations/other', { ...f.data.get('events/event/registrations/reg') });
  await remindEvent(f.db, f.event, now);
  await remindEvent(f.db, f.event, now);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][1]).toMatchObject({ title: 'Community dinner is in 3 days', data: { type: 'event_reminder', eventId: 'event' } });
  expect(send.mock.calls[0][1].body).toContain('3:00 PM');
  await remindEvent(f.db, f.event, new Date('2026-12-04T17:00:00Z'));
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1][1].title).toBe('Community dinner is tomorrow');
});

it('does not consume reminders before a user has a device token', async () => {
  const f = fixture();
  f.data.set('users/member', {});
  await remindEvent(f.db, f.event, now);
  expect(send).not.toHaveBeenCalled();
  f.data.set('users/member', { fcmTokens: ['new-device'] });
  await remindEvent(f.db, f.event, now);
  expect(send).toHaveBeenCalledTimes(1);
});

it.each([{ pushEnabled: false }, { eventReminders: false }])('respects notification opt-outs: %j', async prefs => {
  const f = fixture(); f.data.set('users/member', { fcmTokens: ['device'], notificationPrefs: prefs });
  await remindEvent(f.db, f.event, now);
  expect(send).not.toHaveBeenCalled();
});

it('retries failed sends without marking them delivered', async () => {
  const f = fixture(); send.mockResolvedValueOnce(0);
  await remindEvent(f.db, f.event, now);
  expect([...f.data.values()].find(value => value.status === 'pending')).toBeDefined();
  await remindEvent(f.db, f.event, new Date(now.getTime() + 3600000));
  expect(send).toHaveBeenCalledTimes(2);
});

it('releases a delivery claim after a thrown send failure', async () => {
  const f = fixture(); send.mockRejectedValueOnce(new Error('offline'));
  await expect(remindEvent(f.db, f.event, now)).rejects.toThrow('offline');
  await remindEvent(f.db, f.event, new Date(now.getTime() + 3600000));
  expect(send).toHaveBeenCalledTimes(2);
});

it.each(['draft', 'cancelled', 'ended'])('rechecks event status before sending: %s', async status => {
  const f = fixture(); f.data.set('events/event', { ...f.data.get('events/event'), status });
  await remindEvent(f.db, f.event, now);
  expect(send).not.toHaveBeenCalled();
});

it('skips a registration cancelled after the audience query', async () => {
  const f = fixture(); f.data.set('events/event/registrations/reg', { ...f.data.get('events/event/registrations/reg'), signupStatus: 'expired' });
  await remindEvent(f.db, f.event, now);
  expect(send).not.toHaveBeenCalled();
});

it('preserves the legacy day-before sent flag', async () => {
  const f = fixture(); f.data.get('events/event/registrations/reg')!.eventReminderSent = true;
  await remindEvent(f.db, f.event, new Date('2026-12-04T17:00:00Z'));
  expect(send).not.toHaveBeenCalled();
});

it('does not send while another worker holds the lease', async () => {
  const f = fixture();
  f.data.set(`events/event/reminderDeliveries/member-${startAt.toMillis()}-3`, { status: 'pending', leaseUntil: Timestamp.fromMillis(now.getTime() + 60000) });
  await remindEvent(f.db, f.event, now);
  expect(send).not.toHaveBeenCalled();
});

it('uses the LA calendar across DST, month/year changes and leap days', () => {
  expect(eventReminderDays(new Date('2026-03-09T16:00:00Z'), new Date('2026-03-08T16:00:00Z'))).toBe(1);
  expect(eventReminderDays(new Date('2027-01-01T18:00:00Z'), new Date('2026-12-29T17:00:00Z'))).toBe(3);
  expect(eventReminderDays(new Date('2028-03-01T18:00:00Z'), new Date('2028-02-29T17:00:00Z'))).toBe(1);
  expect(eventReminderDays(new Date('2026-12-03T07:30:00Z'), now)).toBeNull(); // Still Dec 2 in LA.
  expect(eventReminderDays(now, now)).toBeNull();
});

it('excludes incomplete, deleted, rejected and unpaid registrations', () => {
  for (const reg of [{ accountDeleted: true, paymentStatus: 'paid' }, { signupStatus: 'started', paymentStatus: 'free' }, { signupStatus: 'expired', paymentStatus: 'paid' }, { paymentStatus: 'unpaid' }]) {
    expect(reminderRegistrationEligible(reg, true)).toBe(false);
  }
  expect(reminderRegistrationEligible({ paymentStatus: 'paid' }, false)).toBe(false);
});
