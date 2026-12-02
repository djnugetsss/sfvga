import { applyScannerTorch, type ScannerVideoTrack } from '@/utils/scannerCamera';

function camera(supported = true) {
  let on = false;
  const track: ScannerVideoTrack = {
    readyState: 'live',
    getCapabilities: () => ({ torch: supported }),
    getSettings: () => ({ torch: on }),
    applyConstraints: jest.fn(async ({ advanced }) => { on = advanced[0].torch; }),
  };
  return track;
}

it('switches the live camera torch on and back off', async () => {
  const track = camera();
  await expect(applyScannerTorch(track, true)).resolves.toBe(true);
  expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ torch: true }] });
  await expect(applyScannerTorch(track, false)).resolves.toBe(false);
  expect(track.getSettings().torch).toBe(false);
});

it('does not pretend unsupported hardware is on', async () => {
  const track = camera(false);
  await expect(applyScannerTorch(track, true)).rejects.toThrow('unavailable');
  expect(track.applyConstraints).not.toHaveBeenCalled();
});

it('does not use an ended camera stream', async () => {
  const track = camera();
  track.readyState = 'ended';
  await expect(applyScannerTorch(track, true)).rejects.toThrow('unavailable');
  expect(track.applyConstraints).not.toHaveBeenCalled();
});

it('detects a browser silently ignoring the torch request', async () => {
  const track = camera();
  track.applyConstraints = jest.fn(async () => undefined);
  await expect(applyScannerTorch(track, true)).rejects.toThrow('could not switch');
});

it('reports a failed hardware request instead of success', async () => {
  const track = camera();
  track.applyConstraints = jest.fn(async () => { throw new Error('Camera busy'); });
  await expect(applyScannerTorch(track, true)).rejects.toThrow('Camera busy');
});
