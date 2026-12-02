import { prepareAdminSession, takeAdminSession, clearPreparedAdminSession } from '@/services/preparedAdminSession';
import { functionsClient } from '@/services/functionsClient';
let mockUid = 'one';
jest.mock('@/services/firebase', () => ({ getFirebaseAuth: () => ({ currentUser: { uid: mockUid } }) }));
jest.mock('@/services/functionsClient', () => ({ functionsClient: { auth: { createAdminSession: jest.fn() } } }));
const create = jest.mocked(functionsClient.auth.createAdminSession);
beforeEach(() => { jest.useFakeTimers(); mockUid = 'one'; create.mockReset(); create.mockResolvedValue({ customToken: 'test-only', access: {} as never }); });
afterEach(() => { clearPreparedAdminSession(); jest.useRealTimers(); });
it('prepares once and consumes once without replaying a used token', async () => {
  prepareAdminSession('one'); prepareAdminSession('one');
  expect(create).toHaveBeenCalledTimes(1);
  await takeAdminSession();
  expect(create).toHaveBeenCalledTimes(1);
  await takeAdminSession();
  expect(create).toHaveBeenCalledTimes(2);
});
it('never reuses a session for a different account or after expiry or sign-out', async () => {
  prepareAdminSession('other'); expect(create).not.toHaveBeenCalled();
  prepareAdminSession('one'); mockUid = 'two'; await takeAdminSession(); expect(create).toHaveBeenCalledTimes(2);
  prepareAdminSession('two'); jest.advanceTimersByTime(30_001); await takeAdminSession(); expect(create).toHaveBeenCalledTimes(4);
  prepareAdminSession('two'); clearPreparedAdminSession(); await takeAdminSession(); expect(create).toHaveBeenCalledTimes(6);
});
it('discards failed preparation and lets opening retry normally', async () => {
  create.mockRejectedValueOnce(new Error('Offline'));
  prepareAdminSession('one'); await Promise.resolve();
  await expect(takeAdminSession()).resolves.toHaveProperty('customToken', 'test-only');
  expect(create).toHaveBeenCalledTimes(2);
});
