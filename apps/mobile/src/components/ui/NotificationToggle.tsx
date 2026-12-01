import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

interface Props {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
}

/** A consistent notification switch with explicit thumb and focus colors. */
export function NotificationToggle({ value, onValueChange, disabled, accessibilityLabel, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center',
        borderRadius: 24, borderWidth: 2, borderColor: focused ? colors.brand : 'transparent',
        opacity: disabled ? 0.5 : 1, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) }}
    >
      <View pointerEvents="none" style={{ width: 46, height: 28, padding: 3, borderRadius: 14,
        backgroundColor: value ? colors.brand : colors.border, justifyContent: 'center',
        alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white }} />
      </View>
    </Pressable>
  );
}
