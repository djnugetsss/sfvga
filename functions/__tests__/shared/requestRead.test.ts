import { readForRequest } from '../../src/shared/requestRead';
it('shares reads for edit and publish in one request, but rechecks a later request', async () => {
  const firstRequest = {}, read = jest.fn().mockResolvedValue({ permission: 'edit' });
  const [first, second] = await Promise.all([readForRequest(firstRequest, 'grant:u', read), readForRequest(firstRequest, 'grant:u', read)]);
  expect(first).toBe(second);
  expect(read).toHaveBeenCalledTimes(1);
  await readForRequest({}, 'grant:u', read);
  expect(read).toHaveBeenCalledTimes(2);
});
it('keeps identities and resources separate and propagates permission-read failures', async () => {
  const request = {}, read = jest.fn().mockRejectedValue(new Error('unavailable'));
  await expect(readForRequest(request, 'grant:u', read)).rejects.toThrow('unavailable');
  await expect(readForRequest(request, 'grant:v', read)).rejects.toThrow('unavailable');
  expect(read).toHaveBeenCalledTimes(2);
});
