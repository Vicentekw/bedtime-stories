import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { theme } from '@/config';

interface SectionHeaderProps {
  /** 区块标题 */
  title: string;
  /** 右侧"查看更多"文字，传了才显示 */
  moreText?: string;
  /** 点击"查看更多" */
  onMore?: () => void;
  /** 左侧 emoji 图标 */
  emoji?: string;
  /** emoji 强调色（如按分类配色），不传则用主题主色 */
  accentColor?: string;
}

/** 区块标题：左侧 emoji + 标题，右侧可选"查看更多 >" */
export function SectionHeader({ title, moreText, onMore, emoji, accentColor }: SectionHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.left}>
        {emoji ? (
          <Text style={[styles.emoji, accentColor ? { color: accentColor } : null]}>{emoji}</Text>
        ) : null}
        <Text style={styles.title}>{title}</Text>
      </View>
      {moreText ? (
        <Pressable style={styles.more} onPress={onMore} hitSlop={8}>
          <Text style={styles.moreText}>{moreText}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: theme.fontSize.lg,
    marginRight: theme.spacing.xs,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
  },
  more: {
    paddingVertical: 2,
    paddingHorizontal: theme.spacing.xs,
  },
  moreText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
});
