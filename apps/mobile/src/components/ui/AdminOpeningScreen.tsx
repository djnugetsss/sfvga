import React from 'react';
import { Image, Text, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { Card } from './Card';

/** One continuous opening surface, using the same card and type styles as the app. */
export function AdminOpeningScreen() {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: colors.background }}
      accessibilityRole="progressbar" accessibilityLabel="Opening the admin dashboard" accessibilityState={{ busy: true }}>
      <Card style={{ width: '100%', maxWidth: 448, padding: spacing.lg, alignItems: 'center' }}>
        <Image source={require('../../../assets/images/logo.png')} resizeMode="contain"
          style={{ width: 72, height: 72, marginBottom: spacing.lg }} accessibilityLabel="SFVGA logo" />
        <Text style={[typography.headingLarge, { color: colors.brand, textAlign: 'center' }]}>SFVGA Admin</Text>
        <Text style={[typography.bodyMedium, { color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm }]}>Opening the admin dashboard…</Text>
      </Card>
    </View>
  );
}
