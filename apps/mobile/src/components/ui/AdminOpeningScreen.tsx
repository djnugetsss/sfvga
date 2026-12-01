import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

/** Keep the original session-opening panel visible for the entire admin handoff. */
export function AdminOpeningScreen() {
  const { colors, typography } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: colors.background }}
      accessibilityRole="progressbar" accessibilityLabel="Opening the admin dashboard" accessibilityState={{ busy: true }}>
      <View style={{ width: '100%', maxWidth: 448, borderRadius: 16, padding: 32, backgroundColor: '#FFFFFF',
        shadowColor: '#000000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2 }}>
        <Text style={[typography.bodyLarge, { fontSize: 24, lineHeight: 32, fontWeight: '700', color: colors.brand, textAlign: 'center' }]}>SFVGA Admin</Text>
        <Text style={[typography.bodyMedium, { color: colors.textSecondary, textAlign: 'center', marginTop: 12 }]}>Opening the admin dashboard…</Text>
        <Text style={[typography.bodyMedium, { color: colors.textSecondary, textAlign: 'center', marginTop: 24 }]}>Admin access opens securely from Profile in the SFVGA member app.</Text>
      </View>
    </View>
  );
}
