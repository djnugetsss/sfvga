import React from 'react';
import { Image, Text, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

/** Brand surface while startup resolves the saved session and profile. */
export function LaunchScreen() {
  const { colors, typography } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24 }}
      accessibilityRole="progressbar" accessibilityLabel="Opening SFVGA" accessibilityState={{ busy: true }}>
      <Image source={require('../../../assets/images/logo.png')} resizeMode="contain"
        style={{ width: 144, height: 144 }} accessibilityLabel="SFVGA logo" />
      <Text style={[typography.displayLarge, { color: colors.brand, marginTop: 24, textAlign: 'center' }]}>SFVGA</Text>
      <Text style={[typography.bodyMedium, { color: colors.textSecondary, textAlign: 'center', marginTop: 8 }]}>
        {'San Fernando Valley\nGujarati Association'}
      </Text>
      <View style={{ width: 40, height: 2, borderRadius: 1, marginTop: 24, backgroundColor: colors.accent }} />
    </View>
  );
}
