import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { notificationTarget } from '@/utils/notificationTarget';
import { useAuthContext } from '@/providers/AuthProvider';
import { notificationService } from '@/services/notificationService';
import { paymentTestMode } from '@/services/firebase';

/**
 * Keeps the member's FCM device token in sync when they are signed in and have already
 * granted OS notification permission. Does not prompt on launch (UI/UX §11).
 */
export function usePushNotifications() {
  const { firebaseUser, userProfile } = useAuthContext();
  const uid = firebaseUser?.uid;
  const pushEnabled = userProfile?.notificationPrefs?.pushEnabled !== false;

  useEffect(() => {
    if (paymentTestMode || !uid || Platform.OS === 'web' || !pushEnabled) return;
    void notificationService.syncPushToken(uid).catch(() => undefined);

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void notificationService.syncPushToken(uid).catch(() => undefined);
    });
    const tokenSubscription = Notifications.addPushTokenListener(() => {
      void notificationService.syncPushToken(uid).catch(() => undefined);
    });

    return () => {
      appStateSubscription.remove();
      tokenSubscription.remove();
    };
  }, [pushEnabled, uid]);

  useEffect(() => {
    if (!uid || Platform.OS === 'web') return;

    const openNotification = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data;
      void Linking.openURL(`sfvga-combined:/${notificationTarget(data as Record<string, string>)}`);
    };

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(openNotification);
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        openNotification(response);
        void Notifications.clearLastNotificationResponseAsync();
      }
    });

    return () => responseSubscription.remove();
  }, [uid]);
}
