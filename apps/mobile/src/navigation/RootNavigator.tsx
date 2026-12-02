import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { getActionFromState, getStateFromPath, DefaultTheme, NavigationContainer, useNavigationContainerRef, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthContext } from '@/providers/AuthProvider';
import { AuthStack, type AuthStackParamList } from './AuthStack';
import { MainTabs, type MainTabParamList } from './MainTabs';
import { linking } from './linking';
import { clearPendingNotification, listenForNotificationNavigation } from './notificationNavigation';
import { notificationTarget } from '@/utils/notificationTarget';
import { useLaunchHandoff } from '@/hooks/useLaunchHandoff';
import { usePreviewBack } from '@/hooks/usePreviewBack';
import { LaunchScreen } from '@/components/ui/LaunchScreen';
import AdminDashboardScreen from '@/screens/admin/AdminDashboardScreen';
import ScannerScreen from '@/screens/scanner/ScannerScreen';
import AlbumListScreen from '@/screens/gallery/AlbumListScreen';
import AlbumViewScreen from '@/screens/gallery/AlbumViewScreen';
import FeedbackPromptScreen from '@/screens/feedback/FeedbackPromptScreen';
import AnnouncementsListScreen from '@/screens/announcements/AnnouncementsListScreen';
import NotificationsScreen from '@/screens/notifications/NotificationsScreen';
import CompleteProfileScreen from '@/screens/auth/CompleteProfileScreen';
import { useTheme } from '@/providers/ThemeProvider';
import { InlineRetryBanner } from '@/components/ui/InlineRetryBanner';
import { NavigationBackButton } from '@/components/ui/NavigationBackButton';

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  // NavigatorScreenParams lets sibling root screens (e.g. Notifications) deep-link into a
  // specific tab/stack such as Events → EventDetail.
  Main: NavigatorScreenParams<MainTabParamList>;
  Scanner: { eventId: string; eventName: string };
  AlbumList: undefined;
  AlbumView: { albumId: string; eventName: string };
  FeedbackPrompt: { eventId: string; eventName: string };
  AnnouncementsList: { eventId?: string; announcementId?: string } | undefined;
  Notifications: undefined;
  /** In-app organizer dashboard (admin-web login + shell). */
  AdminDashboard: { target?: string } | undefined;
  CompleteProfile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { firebaseUser, isLoading, isProfileLoading, isAuthenticated, userProfile, profileUnavailable, retryProfile } = useAuthContext();
  const { colors } = useTheme();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [navigationReady, setNavigationReady] = useState(false);
  const previousUid = useRef<string | undefined>(undefined);
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (previousUid.current && previousUid.current !== uid) clearPendingNotification();
    previousUid.current = uid;
  }, [firebaseUser?.uid]);
  useEffect(() => {
    if (!navigationReady || !isAuthenticated || isProfileLoading || profileUnavailable || !userProfile?.displayName?.trim()) return;
    return listenForNotificationNavigation((data) => {
      if (!navigationRef.isReady()) return;
      const state = getStateFromPath(notificationTarget(data), linking.config);
      const action = state && getActionFromState(state, linking.config);
      if (action) navigationRef.dispatch(action);
    });
  }, [navigationReady, isAuthenticated, isProfileLoading, profileUnavailable, userProfile?.displayName, navigationRef]);
  const goBackFromPreview = useCallback(() => {
    if (!navigationRef.isReady()) return;
    const state = navigationRef.getRootState();
    const current = state.routes[state.index];
    if (current.name === 'Main') {
      navigationRef.navigate('Main', { screen: 'Home' });
    } else if (navigationRef.canGoBack()) {
      navigationRef.goBack();
    } else if (isAuthenticated) {
      navigationRef.navigate('Main', { screen: 'Home' });
    } else {
      navigationRef.navigate('Auth', { screen: 'PhoneSignIn' });
    }
  }, [isAuthenticated, navigationRef]);
  usePreviewBack(goBackFromPreview);
  useLaunchHandoff(!(isLoading || (isAuthenticated && isProfileLoading)) && (navigationReady || profileUnavailable));

  if (isLoading || (isAuthenticated && isProfileLoading)) {
    return <LaunchScreen />;
  }

  if (isAuthenticated && profileUnavailable) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.background }}>
        <InlineRetryBanner message="Your profile couldn’t load. Check your connection and try again." onRetry={retryProfile} />
      </View>
    );
  }

  const needsProfileSetup = isAuthenticated && !userProfile?.displayName?.trim();

  return (
    <NavigationContainer ref={navigationRef} onReady={() => setNavigationReady(true)} linking={linking} theme={{
      ...DefaultTheme,
      colors: { ...DefaultTheme.colors, background: colors.background, card: colors.background,
        border: colors.border, text: colors.textPrimary, primary: colors.brand },
    }}>
      <Stack.Navigator
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerShown: false,
          animation: 'slide_from_right',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          headerBackTitleVisible: false,
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthStack} />
        ) : needsProfileSetup ? (
          <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="Scanner"
              component={ScannerScreen}
              options={({ navigation }) => ({
                headerShown: true,
                title: 'Scan Tickets',
                presentation: 'fullScreenModal',
                headerLeft: () => (
                  <NavigationBackButton
                    label="Close scanner"
                    onPress={() => {
                      if (navigation.canGoBack()) navigation.goBack();
                      else navigation.replace('Main', { screen: 'Home' });
                    }}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="AlbumList"
              component={AlbumListScreen}
              options={({ navigation }) => ({
                headerShown: true,
                title: 'Photos',
                headerLeft: () => (
                  <NavigationBackButton
                    onPress={() => {
                      if (navigation.canGoBack()) navigation.goBack();
                      else navigation.replace('Main', { screen: 'Home' });
                    }}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="AlbumView"
              component={AlbumViewScreen}
              options={({ navigation }) => ({
                headerShown: true,
                title: 'Album',
                headerLeft: () => (
                  <NavigationBackButton
                    label="Back to photos"
                    onPress={() => {
                      if (navigation.canGoBack()) navigation.goBack();
                      else navigation.replace('AlbumList');
                    }}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="FeedbackPrompt"
              component={FeedbackPromptScreen}
              options={{ headerShown: false, presentation: 'transparentModal' }}
            />
            <Stack.Screen
              name="AnnouncementsList"
              component={AnnouncementsListScreen}
              options={({ navigation }) => ({
                headerShown: true,
                title: 'Announcements',
                headerLeft: () => (
                  <NavigationBackButton
                    onPress={() => {
                      if (navigation.canGoBack()) navigation.goBack();
                      else navigation.replace('Main', { screen: 'Home' });
                    }}
                  />
                ),
              })}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ headerShown: false, presentation: 'transparentModal', animation: 'fade' }}
            />
            <Stack.Screen
              name="AdminDashboard"
              component={AdminDashboardScreen}
              options={{ headerShown: false, presentation: 'fullScreenModal' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
