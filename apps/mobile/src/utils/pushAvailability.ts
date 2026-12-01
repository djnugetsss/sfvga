/** Explain the current browser environment without mistaking a native wrapper for Safari. */
export function pushUnavailableMessage(): string {
  const browser = globalThis as unknown as {
    navigator?: { userAgent?: string; standalone?: boolean };
    matchMedia?: (query: string) => { matches: boolean };
  };
  const agent = browser.navigator?.userAgent ?? '';
  if (agent.includes('SFVGAPreview/')) {
    return 'Phone alerts need native notification setup in SFVGA Preview. You can still read updates in Notifications.';
  }
  const ios = /iPhone|iPad|iPod/.test(agent);
  const installed = browser.navigator?.standalone ||
    browser.matchMedia?.('(display-mode: standalone)').matches;
  if (ios && !installed) {
    return 'Open SFVGA in Safari, use Share → Add to Home Screen, then open that website icon to enable alerts.';
  }
  if (ios && installed) {
    return 'SFVGA is already on your Home Screen. Alerts could not be enabled. Check Notifications in iPhone Settings and try again.';
  }
  return 'Alerts could not be enabled in this browser. Check notification permissions and try again.';
}
