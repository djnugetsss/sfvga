import { useEffect } from 'react';

type Control = {
  textContent: string | null;
  getAttribute: (name: string) => string | null;
  getClientRects: () => { length: number };
  closest: (selector: string) => unknown;
  click: () => void;
  querySelectorAll: (selector: string) => ArrayLike<Control>;
};
type Frame = Pick<Control, 'getClientRects' | 'closest'> & { src: string; contentWindow?: { postMessage: (value: unknown, origin: string) => void } };
type BackMessage = { data?: { type?: string }; origin: string; source: unknown };
type Browser = {
  addEventListener?: (type: string, listener: (event: BackMessage) => void) => void;
  removeEventListener?: (type: string, listener: (event: BackMessage) => void) => void;
  document?: {
    querySelectorAll: (selector: string) => ArrayLike<Control>;
    querySelector: (selector: string) => Frame | null;
  };
};
const visible = (element: Pick<Control, 'getClientRects' | 'closest'>) => element.getClientRects().length > 0 && !element.closest('[aria-hidden="true"]');

export function usePreviewBack(fallback: () => void) {
  useEffect(() => {
    const browser = globalThis as unknown as Browser;
    let cancelPending = () => {};
    const back = () => {
      cancelPending();
      const doc = browser.document;
      if (!doc) return;
      const frame = doc.querySelector('iframe[title="SFVGA Admin dashboard"]');
      if (frame?.contentWindow && visible(frame)) {
        const origin = new URL(frame.src).origin;
        const acknowledged = (event: BackMessage) => {
          if (event.origin === origin && event.source === frame.contentWindow &&
              event.data?.type === 'sfvga-back-handled') cancelPending();
        };
        const timeout = setTimeout(() => { cancelPending(); fallback(); }, 500);
        cancelPending = () => {
          clearTimeout(timeout);
          browser.removeEventListener?.('message', acknowledged);
        };
        browser.addEventListener?.('message', acknowledged);
        frame.contentWindow.postMessage({ type: 'sfvga-back' }, origin);
        return;
      }
      const dialogs = Array.from(doc.querySelectorAll('[role="dialog"],[role="alertdialog"]')).filter(visible);
      const dialog = dialogs[dialogs.length - 1];
      if (dialog) {
        const cancel = Array.from(dialog.querySelectorAll('button,[role="button"]')).find(element =>
          visible(element) && /^(cancel|close\b.*|done|not now)$/i.test((element.getAttribute('aria-label') || element.textContent || '').trim()));
        cancel?.click();
        return;
      }
      const button = Array.from(doc.querySelectorAll('button,[role="button"]')).find(element =>
        visible(element) && /^(back\b|go back\b|wrong number\?|close\b)/i.test(
          (element.getAttribute('aria-label') || element.textContent || '').trim()));
      if (button) button.click();
      else fallback();
    };
    browser.addEventListener?.('sfvga-back', back);
    return () => { cancelPending(); browser.removeEventListener?.('sfvga-back', back); };
  }, [fallback]);
}
