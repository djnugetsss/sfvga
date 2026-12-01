import { fetchMyRegistrations } from '@/hooks/useMyRegistrations';
import { collection, collectionGroup, getDocs, where, getDoc } from 'firebase/firestore';
jest.mock('firebase/firestore', () => ({ collection: jest.fn(() => 'scoped'), collectionGroup: jest.fn(), doc: jest.fn(),
  getDoc: jest.fn(), getDocs: jest.fn(), onSnapshot: jest.fn(), query: jest.fn((...args) => args), where: jest.fn(() => 'owned') }));
jest.mock('@/services/firebase', () => ({ getFirestoreDb: () => 'demo-db' }));
jest.mock('@/providers/AuthProvider', () => ({ useAuthContext: jest.fn() }));
it('loads only the signed-in member’s registrations for the requested event, without scanning other events', async () => {
  jest.mocked(getDocs).mockResolvedValue({ docs: [{ id: 'r', data: () => ({ userId: 'member', totalAmount: 15 }) }] } as never);
  const rows = await fetchMyRegistrations('member', 'chosen-event');
  expect(collection).toHaveBeenCalledWith('demo-db', 'events', 'chosen-event', 'registrations');
  expect(where).toHaveBeenCalledWith('userId', '==', 'member');
  expect(getDocs).toHaveBeenCalledTimes(1);
  expect(collectionGroup).not.toHaveBeenCalled();
  expect(getDoc).not.toHaveBeenCalled();
  expect(rows[0]).toMatchObject({ id: 'r', userId: 'member', eventId: 'chosen-event' });
});
