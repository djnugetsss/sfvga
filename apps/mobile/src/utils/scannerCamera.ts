export interface ScannerVideoTrack {
  readyState: string;
  getCapabilities?: () => { torch?: boolean };
  getSettings: () => { torch?: boolean };
  applyConstraints: (constraints: { advanced: { torch: boolean }[] }) => Promise<void>;
}

type ScannerBridge = {
  postMessage: (message: { active?: boolean; torch?: boolean }) => Promise<{ on: boolean }>;
};

export function scannerBridge(): ScannerBridge | undefined {
  return (globalThis as unknown as { webkit?: { messageHandlers?: { sfvgaScanner?: ScannerBridge } } })
    .webkit?.messageHandlers?.sfvgaScanner;
}

/** Confirm the live track's state; a successful constraint request alone can be ignored. */
export async function applyScannerTorch(track: ScannerVideoTrack | undefined, on: boolean) {
  if (!track || track.readyState !== 'live' || !track.getCapabilities?.().torch) {
    throw new Error('Flashlight is unavailable on this camera.');
  }
  await track.applyConstraints({ advanced: [{ torch: on }] });
  if (track.getSettings().torch !== on) {
    throw new Error('The camera could not switch the flashlight. Try again.');
  }
  return on;
}
