import React from 'react';
import { Text, StyleSheet, StyleProp, TextStyle } from 'react-native';
import { theme } from '@/config';

export type TagVariant = 'primary' | 'accent' | 'mint' | 'blue' | 'peach' | 'lemon' | 'neutral' | 'danger';

/** 各变体对应的（底色，文字色） */
const VARIANT_STYLES: Record<TagVariant, { bg: string; color: string }> = {
  primary: { bg: 'rgba(155,93,229,0.15)', color: theme.colors.primary },
  accent: { bg: theme.colors.accentSoft, color: '#E67E00' },
  mint: { bg: 'rgba(6,214,160,0.16)', color: '#048A66' },
  blue: { bg: 'rgba(76,201,240,0.16)', color: '#1A9CC4' },
  peach: { bg: 'rgba(255,143,171,0.18)', color: '#E0557A' },
  lemon: { bg: 'rgba(255,210,63,0.20)', color: '#B8860B' },
  neutral: { bg: 'rgba(155,93,229,0.08)', color: theme.colors.textSecondary },
  danger: { bg: 'rgba(247,37,133,0.15)', color: theme.colors.danger },
};

/**
 * 胶囊标签：半透明底 + 深色文字，多色变体。
 * 用于分类标签、已选标签、状态标签等。
 */
export function Tag({
  label,
  variant = 'neutral',
  style,
}: {
  label: string;
  variant?: TagVariant;
  style?: StyleProp<TextStyle>;
}) {
  const v = VARIANT_STYLES[variant] ?? VARIANT_STYLES.neutral;
  return (
    <Text style={[styles.tag, { backgroundColor: v.bg, color: v.color }, style]}>{label}</Text>
  );
}

const styles = StyleSheet.create({
  tag: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    overflow: 'hidden',
    textAlign: 'center',
  },
});
