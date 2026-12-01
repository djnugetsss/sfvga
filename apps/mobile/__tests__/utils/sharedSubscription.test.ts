import { shareSubscription } from '@/utils/sharedSubscription';
it('shares a listener across screens, closes after the last leaves, and starts fresh on return', () => {
  const owner = {}, stop = jest.fn(), start = jest.fn(() => stop);
  const leaveA = shareSubscription(owner, 'registrations:u', start);
  const leaveB = shareSubscription(owner, 'registrations:u', start);
  expect(start).toHaveBeenCalledTimes(1);
  leaveA(); leaveA();
  expect(stop).not.toHaveBeenCalled();
  leaveB();
  expect(stop).toHaveBeenCalledTimes(1);
  const leaveC = shareSubscription(owner, 'registrations:u', start);
  expect(start).toHaveBeenCalledTimes(2);
  leaveC();
});
it('keeps different users and event queries isolated', () => {
  const owner = {}, start = jest.fn(() => jest.fn());
  shareSubscription(owner, 'registrations:u:e1', start)();
  shareSubscription(owner, 'registrations:u:e2', start)();
  shareSubscription(owner, 'registrations:v:e1', start)();
  expect(start).toHaveBeenCalledTimes(3);
});
