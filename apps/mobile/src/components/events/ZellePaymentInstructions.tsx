import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { SFVGA_ZELLE_EMAIL } from '@/utils/zelle';
import { formatCurrency } from '@/utils/currencyFormat';

export function ZellePaymentInstructions({ amount, completionLabel = 'I’ve paid — finish registration' }: { amount: number; completionLabel?: string }) {
  const { colors, typography, spacing } = useTheme();
  return <View style={{ gap: spacing.sm }}>
    <Text style={[typography.headingMedium, { color: colors.brand }]}>Pay {formatCurrency(amount)} with Zelle</Text>
    <Text selectable style={[typography.bodyLarge, { color: colors.textPrimary }]}>{SFVGA_ZELLE_EMAIL}</Text>
    <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>Open Zelle in your bank’s app and send the amount above to this email. Then return to SFVGA, enter the payer’s name, and tap “{completionLabel}.”</Text>
    <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>Already sent this payment? Do not send it again. Enter the payer’s name below to finish registration.</Text>
  </View>;
}
