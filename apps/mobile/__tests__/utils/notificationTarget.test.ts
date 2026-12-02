import { notificationTarget } from '@/utils/notificationTarget';
it('opens the exact announcement instead of the event details', () => {
  expect(notificationTarget({type:'announcement',eventId:'event',announcementId:'news'})).toBe('/announcements?eventId=event&announcementId=news');
});
it('preserves the admin registration destination through member authentication', () => {
  expect(notificationTarget({type:'admin_registration_attention',eventId:'event',registrationId:'reg'})).toBe('/admin?target=%2Fevents%2Fevent%2Fregistrations%23registration-reg');
  expect(notificationTarget({type:'admin_registration_message',eventId:'event'})).toBe('/admin?target=%2Fevents%2Fevent%2Fmessages');
});
it('keeps untrusted identifiers inside their path segment', () => {
  expect(notificationTarget({eventId:'https://evil.test/x'})).toBe('/events/https%3A%2F%2Fevil.test%2Fx');
  expect(notificationTarget(undefined)).toBe('/notifications');
});

it('opens the exact member conversation from its notification', () => {
  expect(notificationTarget({ type: 'registration_message', eventId: 'event', registrationId: 'reg/one' })).toBe('/messages?eventId=event&registrationId=reg%2Fone');
});

it('opens an upcoming-event reminder at the matching tickets', () => {
  expect(notificationTarget({ type: 'event_reminder', eventId: 'event one' })).toBe('/tickets?focusEventId=event%20one');
});
