import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '@/config';
import { LottieAnimation, AnimationName } from './LottieAnimation';
import { PrimaryButton } from './ui';

/**
 * 空态组件：Lottie 动画 + 标题 + 副标题 + 可选行动按钮。
 */
export function EmptyState({
  animation = 'empty',
  animationSize = 140,
  title,
  hint,
  actionTitle,
  onAction,
}: {
  animation?: AnimationName;
  animationSize?: number;
  title: string;
  hint?: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <LottieAnimation name={animation} size={animationSize} />
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {actionTitle && onAction ? (
        <PrimaryButton title={actionTitle} onPress={onAction} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: theme.spacing.xxl,
    alignItems: 'center',
  },
  title: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginTop: theme.spacing.sm,
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: 4,
    textAlign: 'center',
  },
  action: {
    marginTop: theme.spacing.lg,
  },
});
