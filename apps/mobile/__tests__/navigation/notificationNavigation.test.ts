import { openNotification, listenForNotificationNavigation, clearPendingNotification } from '@/navigation/notificationNavigation';

afterEach(clearPendingNotification);
it('waits for authenticated navigation and opens the latest cold-start tap once', () => {
  const handle = jest.fn();
  openNotification({ type: 'announcement', eventId: 'old' });
  openNotification({ type: 'announcement', eventId: 'new' });
  const stop = listenForNotificationNavigation(handle);
  expect(handle).toHaveBeenCalledTimes(1);
  expect(handle).toHaveBeenCalledWith({ type: 'announcement', eventId: 'new' });
  stop();
  const next = jest.fn();
  listenForNotificationNavigation(next)();
  expect(next).not.toHaveBeenCalled();
});
it('routes warm taps immediately and clears queued taps on sign-out', () => {
  const handle = jest.fn();
  const stop = listenForNotificationNavigation(handle);
  openNotification({ type: 'role_assigned' });
  expect(handle).toHaveBeenCalledWith({ type: 'role_assigned' });
  stop();
  openNotification({ type: 'payment' });
  clearPendingNotification();
  listenForNotificationNavigation(handle)();
  expect(handle).toHaveBeenCalledTimes(1);
});
