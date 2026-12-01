import React from 'react';
import { Text } from 'react-native';
import type { Event } from '@sfvga/shared-types';
import { normalizeEventPricing } from '@sfvga/shared-validation';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/providers/ThemeProvider';
import { SFVGA_ZELLE_EMAIL } from '@/utils/zelle';

export function PaymentInstructions({ event }: { event: Event }) {
  const { typography, colors, spacing } = useTheme();
  const pricing = normalizeEventPricing(event.pricing);
  if (!(pricing.member > 0 || pricing.guest > 0 || (pricing.childRule?.price ?? 0) > 0)) return null;
  return <Card style={{ marginTop: spacing.lg, gap: spacing.sm }}>
    <Text style={[typography.headingMedium, { color: colors.brand }]}>Pay with Zelle</Text>
    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>Choose who’s coming first. We’ll show your total and instructions to pay {SFVGA_ZELLE_EMAIL} from your bank’s app.</Text>
    <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>Return to SFVGA after paying to finish registration. Tickets are issued after payment is approved.</Text>
  </Card>;
}
