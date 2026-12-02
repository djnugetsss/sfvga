import { useEffect } from 'react';
import { getMessaging, onMessage } from 'firebase/messaging';
import { openNotification } from '@/navigation/notificationNavigation';
import { useAuthContext } from '@/providers/AuthProvider';
import { getFirebaseApp, paymentTestMode } from '@/services/firebase';
import { notificationService } from '@/services/notificationService';

interface WebNotificationInstance {
  onclick: (() => void) | null;
  close: () => void;
}

type WebNotificationConstructor = new (
  title: string,
  options?: { body?: string; icon?: string },
) => WebNotificationInstance;

/** Web Push bootstrap for the installed SFVGA home-screen app. */
export function usePushNotifications() {
  const { firebaseUser, userProfile } = useAuthContext();
  const uid = firebaseUser?.uid;
  useEffect(() => {
    const receive = (event: Event) => {
      const data = (event as CustomEvent<Record<string, string>>).detail;
      if (data) openNotification(data);
    };
    const receiveWorker = (event: { data?: { type?: string; data?: Record<string, string> }; ports?: { postMessage: (value: string) => void }[] }) => {
      if (event.data?.type === 'sfvga-notification-open' && event.data.data) {
        openNotification(event.data.data);
        event.ports?.[0]?.postMessage('received');
      }
    };
    const browser = globalThis as unknown as {
      addEventListener?: (name: string, handler: typeof receive) => void;
      removeEventListener?: (name: string, handler: typeof receive) => void;
      navigator?: { serviceWorker?: {
        addEventListener: (name: string, handler: typeof receiveWorker) => void;
        removeEventListener: (name: string, handler: typeof receiveWorker) => void;
      } };
    };
    browser.addEventListener?.('sfvga-push-open', receive);
    browser.navigator?.serviceWorker?.addEventListener('message', receiveWorker);
    return () => {
      browser.removeEventListener?.('sfvga-push-open', receive);
      browser.navigator?.serviceWorker?.removeEventListener('message', receiveWorker);
    };
  }, []);
  const pushEnabled = userProfile?.notificationPrefs?.pushEnabled !== false;

  useEffect(() => {
    if (paymentTestMode || !uid || !pushEnabled) return;
    const sync = () => { void notificationService.syncPushToken(uid).catch(() => undefined); };
    sync();
    const browser = globalThis as unknown as {
      addEventListener?: (name: string, callback: () => void) => void;
      removeEventListener?: (name: string, callback: () => void) => void;
      document?: {
        visibilityState: string;
        addEventListener: (name: string, callback: () => void) => void;
        removeEventListener: (name: string, callback: () => void) => void;
      };
    };
    browser.addEventListener?.('focus', sync);
    const onVisible = () => { if (browser.document?.visibilityState === 'visible') sync(); };
    browser.document?.addEventListener('visibilitychange', onVisible);
    browser.addEventListener?.('sfvga-notification-permission', sync);
    return () => {
      browser.removeEventListener?.('focus', sync);
      browser.removeEventListener?.('sfvga-notification-permission', sync);
      browser.document?.removeEventListener('visibilitychange', onVisible);
    };
  }, [pushEnabled, uid]);

  useEffect(() => {
    if (paymentTestMode) return;
    const NotificationApi = (
      globalThis as unknown as {
        Notification?: WebNotificationConstructor & { permission: string };
      }
    ).Notification;
    if (!NotificationApi || NotificationApi.permission !== 'granted') return;

    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onMessage(getMessaging(getFirebaseApp()), (payload) => {
        const title = payload.notification?.title ?? 'SFVGA';
        const notification = new NotificationApi(title, {
          body: payload.notification?.body,
          icon: '/app-icon-192.png',
        });
        notification.onclick = () => {
          notification.close();
          openNotification(payload.data ?? {});
        };
      });
    } catch {
      return;
    }
    return () => unsubscribe?.();
  }, []);
}
