import { captureAdminReturnFromQuery, clearAdminReturnAppUrl, isEmbeddedInMemberApp, notifyMemberAppClosed } from '@/lib/adminAppReturn';
const postMessage = jest.fn();
type NativeWindow = Window & { ReactNativeWebView?: { postMessage: typeof postMessage } };
beforeEach(() => {
  jest.clearAllMocks();
  clearAdminReturnAppUrl();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/dashboard');
  (window as NativeWindow).ReactNativeWebView = { postMessage };
});
afterEach(() => { delete (window as NativeWindow).ReactNativeWebView; jest.restoreAllMocks(); clearAdminReturnAppUrl(); });
it('closes the actual native embed even when the stored return flag is missing', () => {
  expect(isEmbeddedInMemberApp()).toBe(true);
  expect(notifyMemberAppClosed()).toBe(true);
  expect(postMessage).toHaveBeenCalledWith('{"type":"sfvga-admin-closed"}');
});
it('allows both the auth guard and sign-out handler to close without losing embed context', () => {
  window.history.replaceState({}, '', '/session?from=app');
  captureAdminReturnFromQuery();
  expect(notifyMemberAppClosed()).toBe(true);
  expect(notifyMemberAppClosed()).toBe(true);
  expect(sessionStorage.getItem('sfvga_embedded_in_app')).toBe('1');
  expect(postMessage).toHaveBeenCalledTimes(2);
});
it('still closes when third-party session storage is unavailable', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(notifyMemberAppClosed()).toBe(true);
  expect(postMessage).toHaveBeenCalledTimes(1);
});
