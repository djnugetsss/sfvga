import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { registrations_create } from '../../src/registrations/create';
jest.mock('firebase-admin/firestore', () => ({ ...jest.requireActual('firebase-admin/firestore'), getFirestore: jest.fn() }));
jest.mock('../../src/shared/requireAuth', () => ({ requireAuth: () => 'member' }));
const full = {}, own = {}, user = {}, event: any = { status: 'published', pricing: { member: 10, guest: 15 },
  registrationDeadline: Timestamp.fromMillis(Date.now() + 3600000), endAt: Timestamp.fromMillis(Date.now() + 7200000) };
const ref = { id: 'e', collection: jest.fn(() => ({ ...full, where: () => ({ limit: () => own }), doc: () => ({ id: 'member' }) })) };
const input = { eventId: 'e', attendees: [{ familyMemberId: 'self', name: 'Member', ageGroup: 'adult' }] };
let reads: unknown[], set: jest.Mock, count: number;
beforeEach(() => {
  reads = []; set = jest.fn(); count = 0; delete event.capacity;
  const registrations = { where: () => ({ limit: () => own }), doc: () => ({ id: 'member' }) };
  ref.collection.mockReturnValue(registrations as any);
  jest.mocked(getFirestore).mockReturnValue({ doc: (path: string) => path === 'events/e' ? ref : user,
    runTransaction: async (work: any) => work({ set, create: set, update: jest.fn(), get: async (target: unknown) => {
      reads.push(target);
      if (target === ref) return { exists: true, data: () => event };
      if (target === user) return { exists: true, get: () => undefined };
      if (target === own) return { docs: [] };
      count++; return { docs: [{ data: () => ({ workflowVersion: 1, signupStatus: 'submitted', attendees: [{}] }) }] };
    } }) } as any);
});
it('registers a paid event without a URL and avoids a full attendee scan when capacity is unlimited', async () => {
  await expect(registrations_create.run({ data: { ...input, totalAmount: 0 } } as any)).resolves.toMatchObject({ paymentStatus: 'unpaid', totalAmount: 10 });
  expect(count).toBe(0);
  expect(reads).toHaveLength(3);
  expect(set).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ totalAmount: 10, workflowVersion: 1 }));
});
it('retains the full transactional capacity check for limited events', async () => {
  event.capacity = 1;
  await expect(registrations_create.run({ data: input } as any)).rejects.toThrow(/capacity/);
  expect(count).toBe(1);
  expect(set).not.toHaveBeenCalled();
});
