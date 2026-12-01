import { useEffect } from 'react';

/** Reveal the first committed screen, after the browser has had a frame to paint it. */
export function useLaunchHandoff(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    let secondFrame: number | undefined;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        (globalThis as unknown as { sfvgaFinishLaunch?: () => void }).sfvgaFinishLaunch?.();
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      if (secondFrame !== undefined) cancelAnimationFrame(secondFrame);
    };
  }, [ready]);
}
