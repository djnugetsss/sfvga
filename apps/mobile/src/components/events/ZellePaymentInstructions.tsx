import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { SFVGA_ZELLE_EMAIL } from '@/utils/zelle';
import { formatCurrency } from '@/utils/currencyFormat';

export function ZellePaymentInstructions({ amount }: { amount: number; completionLabel?: string }) {
  const { colors, typography, spacing } = useTheme();
  return <View style={{ gap: spacing.sm }}>
    <Text style={[typography.headingMedium, { color: colors.brand }]}>Pay {formatCurrency(amount)} with Zelle</Text>
    <Text selectable style={[typography.bodyLarge, { color: colors.textPrimary }]}>{SFVGA_ZELLE_EMAIL}</Text>
    <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>Send the amount above from Zelle in your bank’s app. Return here and enter the payer’s name to finish.</Text>
    <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>Already paid? Don’t send it again.</Text>
  </View>;
}
