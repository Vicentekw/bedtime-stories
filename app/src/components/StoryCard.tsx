import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '@/config';
import { Tag, TagVariant } from '@/components/Tag';

/** 分类名 -> 标签配色变体（与故事库一致） */
export const CATEGORY_VARIANT: Record<string, TagVariant> = {
  动物: 'mint',
  冒险: 'blue',
  奇幻: 'peach',
  生活: 'lemon',
  科普: 'primary',
};

/** 分类 -> emoji 占位图标 */
const CATEGORY_EMOJI: Record<string, string> = {
  动物: '🐰',
  冒险: '⚓',
  奇幻: '✨',
  生活: '🌻',
  科普: '🔬',
};

export type StoryCardSize = 'large' | 'medium' | 'small';

interface StoryCardProps {
  title: string;
  description?: string;
  coverUrl?: string;
  category?: string;
  durationSec?: number;
  /** 卡片尺寸：large(首页推荐大卡) / medium(横滑列表) / small(紧凑) */
  size?: StoryCardSize;
  /** 进度文字（如"听到第3页"），显示在封面右下角 */
  progressText?: string;
  onPress?: () => void;
  style?: ViewStyle;
}

/**
 * 通用故事卡片
 * - 有封面：显示封面图
 * - 无封面：用分类 emoji + 渐变占位
 * - large：满宽大卡，封面在上文字在下
 * - medium/small：固定宽度的横滑卡
 */
export function StoryCard({
  title,
  description,
  coverUrl,
  category,
  durationSec,
  size = 'medium',
  progressText,
  onPress,
  style,
}: StoryCardProps) {
  const variant = category ? CATEGORY_VARIANT[category] ?? 'neutral' : 'neutral';
  const emoji = category ? CATEGORY_EMOJI[category] ?? '📖' : '📖';
  const minutes = durationSec ? Math.max(1, Math.round(durationSec / 60)) : null;

  const isLarge = size === 'large';
  const cardWidth = isLarge ? '100%' : size === 'medium' ? 200 : 150;
  const coverHeight = isLarge ? 180 : size === 'medium' ? 120 : 90;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isLarge ? styles.cardLarge : { width: cardWidth },
        pressed && styles.cardPressed,
        style,
      ]}
      onPress={onPress}
    >
      {/* 封面区 */}
      <View style={[styles.coverWrap, { height: coverHeight }]}>
        {coverUrl ? (
          <Image source={{ uri: coverUrl }} style={styles.cover} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={theme.gradients.cardGlow}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.coverPlaceholder}
          >
            <Text style={styles.coverEmoji}>{emoji}</Text>
          </LinearGradient>
        )}
        {/* 分类标签浮在封面左上 */}
        {category ? (
          <View style={styles.catTagWrap}>
            <Tag label={category} variant={variant} />
          </View>
        ) : null}
        {/* 进度文字浮在封面右下 */}
        {progressText ? (
          <View style={styles.progressWrap}>
            <Text style={styles.progressText}>{progressText}</Text>
          </View>
        ) : null}
      </View>

      {/* 文字区 */}
      <View style={styles.textWrap}>
        <Text style={[styles.title, isLarge && styles.titleLarge]} numberOfLines={isLarge ? 2 : 1}>
          {title}
        </Text>
        {description ? (
          <Text style={styles.desc} numberOfLines={isLarge ? 2 : 1}>
            {description}
          </Text>
        ) : null}
        {minutes ? (
          <Text style={styles.meta}>📖 约 {minutes} 分钟</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  cardLarge: {
    width: '100%',
  },
  cardPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
  coverWrap: {
    width: '100%',
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverEmoji: {
    fontSize: 48,
  },
  catTagWrap: {
    position: 'absolute',
    top: theme.spacing.sm,
    left: theme.spacing.sm,
  },
  progressWrap: {
    position: 'absolute',
    bottom: theme.spacing.sm,
    right: theme.spacing.sm,
    backgroundColor: 'rgba(20,15,40,0.7)',
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
  },
  progressText: {
    color: '#FFFFFF',
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  textWrap: {
    padding: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  titleLarge: {
    fontSize: theme.fontSize.xl,
  },
  desc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
});
