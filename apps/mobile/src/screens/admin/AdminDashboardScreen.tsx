import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebView as WebViewHandle } from 'react-native-webview';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '@/providers/ThemeProvider';
import type { RootStackParamList } from '@/navigation/RootNavigator';
import { functionsClient } from '@/services/functionsClient';
import { AdminOpeningScreen } from '@/components/ui/AdminOpeningScreen';
import {
  ADMIN_SESSION,
  getAdminOrigin,
  getAdminSessionUrl,
  isAdminClosedPayload,
  isAdminReadyPayload,
  isAdminOpenedPayload,
  isAdminFailedPayload,
} from './adminEmbedShared';

/**
 * iOS / Android — in-app WebView for the Next.js admin dashboard.
 * (Expo web uses AdminDashboardScreen.web.tsx with an iframe instead.)
 */
export default function AdminDashboardScreen() {
  const { colors, typography, spacing } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'AdminDashboard'>>();
  const sessionUrl = useMemo(() => getAdminSessionUrl(route.params?.target), [route.params?.target]);
  const adminOrigin = useMemo(() => getAdminOrigin(), []);
  const webViewRef = useRef<WebViewHandle>(null);
  const sessionFinished = useRef(false);
  const [customToken, setCustomToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const adminBase = adminOrigin;

  const returnToMemberHome = useCallback(() => {
    navigation.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            index: 0,
            routes: [{ name: 'Home' }],
          },
        },
      ],
    });
  }, [navigation]);

  useEffect(() => {
    let active = true;
    sessionFinished.current = false;
    setCustomToken(null); setLoading(true); setLoadError(null);
    functionsClient.auth
      .createAdminSession()
      .then((result) => { if (active) setCustomToken(result.customToken); })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        setLoadError('Your account does not currently have admin access.');
      });
    return () => { active = false; };
  }, [sessionUrl]);

  useEffect(() => {
    if (!loading) return;
    const timeout = setTimeout(() => {
      setLoading(false);
      setLoadError('The admin dashboard took too long to open. Return to Home and try again.');
    }, 45_000);
    return () => clearTimeout(timeout);
  }, [loading]);

  if (loadError) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.centered, { padding: spacing.lg }]}>
          <Text
            style={[typography.headingMedium, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            Couldn&apos;t open the admin dashboard
          </Text>
          <Text
            style={[
              typography.bodyMedium,
              { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
            ]}
          >
            {loadError}
          </Text>
          <Text
            onPress={returnToMemberHome}
            style={[
              typography.bodyLarge,
              { color: colors.accentStrong, marginTop: spacing.lg, textAlign: 'center' },
            ]}
            accessibilityRole="button"
          >
            Back to Home
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.fill}>
        {loading ? (
          <View
            style={[styles.loadingOverlay, { backgroundColor: colors.background }]}
            pointerEvents="none"
            accessibilityLabel="Loading admin dashboard"
            accessibilityState={{ busy: true }}
          >
            <AdminOpeningScreen />
          </View>
        ) : null}
        <WebView
          ref={webViewRef}
          source={{ uri: sessionUrl }}
          style={styles.webview}
          onMessage={(event) => {
            const data = event.nativeEvent.data;
            if (isAdminFailedPayload(data)) {
              setLoading(false);
              setLoadError('Admin access could not be verified. Return to Home and try again.');
            }
            if (isAdminOpenedPayload(data)) { sessionFinished.current = true; setLoading(false); }
            if (isAdminClosedPayload(data)) { sessionFinished.current = true; returnToMemberHome(); return; }
            if (!sessionFinished.current && customToken && isAdminReadyPayload(data)) {
              webViewRef.current?.postMessage(JSON.stringify({ type: ADMIN_SESSION, customToken }));
            }
          }}
          onShouldStartLoadWithRequest={(request) => {
            const url = request.url || '';
            if (url.startsWith('sfvga-combined://') || url.startsWith('sfvga://')) {
              returnToMemberHome();
              return false;
            }
            return (
              url === 'about:blank' || url === adminOrigin || url.startsWith(`${adminOrigin}/`)
            );
          }}
          onError={() => {
            setLoading(false);
            setLoadError(`Make sure the admin app is running at ${adminBase}`);
          }}
          onHttpError={() => {
            setLoading(false);
            setLoadError(`Make sure the admin app is running at ${adminBase}`);
          }}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          setSupportMultipleWindows={false}
          javaScriptEnabled
          domStorageEnabled
          // react-native-webview opens URLs outside this list in the system browser
          // before onShouldStartLoadWithRequest can reject them. Let our handler
          // decide every navigation so admin links never launch Safari by accident.
          originWhitelist={['*']}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fill: { flex: 1 },
  webview: { flex: 1, backgroundColor: 'transparent' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
  },
});
