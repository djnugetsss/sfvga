import { useEffect, useRef } from 'react';
import { getMessaging, onMessage } from 'firebase/messaging';
import { notificationTarget } from '@/utils/notificationTarget';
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
  const pendingNative = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    const browser = globalThis as unknown as { addEventListener?: (name: string, fn: (event: { detail?: Record<string, string> }) => void) => void; removeEventListener?: (name: string, fn: (event: { detail?: Record<string, string> }) => void) => void; location?: { assign: (url: string) => void } };
    const route = (data: Record<string, string>) => { if (!uid) pendingNative.current = data; else browser.location?.assign(notificationTarget(data)); };
    const receive = (event: { detail?: Record<string, string> }) => { if (event.detail) route(event.detail); };
    browser.addEventListener?.('sfvga-push-open', receive);
    if (uid && pendingNative.current) { const data = pendingNative.current; pendingNative.current = null; route(data); }
    return () => browser.removeEventListener?.('sfvga-push-open', receive);
  }, [uid]);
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
          const location = (
            globalThis as unknown as { location?: { assign: (url: string) => void } }
          ).location;
          location?.assign(notificationTarget(payload.data));
        };
      });
    } catch {
      return;
    }
    return () => unsubscribe?.();
  }, []);
}
