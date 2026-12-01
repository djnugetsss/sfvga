import { notificationService } from '@/services/notificationService.web';
import { updateDoc } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';

jest.mock('firebase/messaging', () => ({
  isSupported: jest.fn().mockResolvedValue(false),
  getMessaging: jest.fn(),
  getToken: jest.fn(),
  deleteToken: jest.fn(),
}));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => 'member-doc'),
  updateDoc: jest.fn().mockResolvedValue(undefined),
  arrayUnion: jest.fn(value => [value]),
  arrayRemove: jest.fn(value => [value]),
}));
jest.mock('@/services/firebase', () => ({ getFirestoreDb: jest.fn(), getFirebaseApp: jest.fn() }));

const native = {
  permission: jest.fn().mockResolvedValue('granted'),
  request: jest.fn().mockResolvedValue(true),
  token: jest.fn().mockResolvedValue('native-test-token'),
};
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(globalThis, 'SFVGAPush', { configurable: true, value: native });
  native.request.mockResolvedValue(true);
});
afterEach(() => { Reflect.deleteProperty(globalThis, 'SFVGAPush'); });

it('saves the native Firebase token when browser push is unavailable', async () => {
  expect(await notificationService.getPermissionStatus()).toBe('granted');
  expect(await notificationService.registerForPushNotifications('member-1')).toBe('enabled');
  expect(updateDoc).toHaveBeenCalledWith('member-doc', {
    fcmTokens: ['native-test-token'], 'notificationPrefs.pushEnabled': true,
  });
  expect(getToken).not.toHaveBeenCalled();
});

it('does not save a token if native permission is declined', async () => {
  native.request.mockResolvedValue(false);
  await notificationService.registerForPushNotifications('member-1');
  expect(native.token).not.toHaveBeenCalled();
  expect(updateDoc).not.toHaveBeenCalled();
});
