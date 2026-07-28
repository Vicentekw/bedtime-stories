import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { theme } from '@/config';

/**
 * 通用白底卡片：纯白底 + 极浅紫边框 + 紫色柔光阴影 + 大圆角。
 * 替代各屏幕手写的卡片样式，保证视觉一致。
 */
export function Card({
  children,
  style,
  padding = theme.spacing.md,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 内边距，默认 spacing.md(16) */
  padding?: number;
}) {
  return (
    <View style={[styles.card, { padding }, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.cardBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    ...theme.shadows.card,
  },
});
