import { safeAdminDestination } from '@/lib/adminDestination';
it('allows exact internal notification destinations', () => {
  expect(safeAdminDestination('/events/event/registrations#registration-reg')).toBe('/events/event/registrations#registration-reg');
  expect(safeAdminDestination('/events/event/messages')).toBe('/events/event/messages');
});
it.each(['https://evil.test','//evil.test','/session','/events/x?redirect=evil','/events/../settings',null])('rejects unsafe destination %s', value => {
  expect(safeAdminDestination(value)).toBe('/dashboard');
});
