import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme, API_BASE_URL } from '@/config';
import { getHistory } from '@/api';
import { ApiError } from '@/utils/request';
import { GradientBackground } from '@/components/GradientBackground';
import { Tag, TagVariant } from '@/components/Tag';
import { EmptyState } from '@/components/EmptyState';
import type { HistoryItem } from '@/types';

/** 分类名 -> 标签配色变体 */
const CATEGORY_VARIANT: Record<string, TagVariant> = {
  动物: 'mint',
  冒险: 'blue',
  奇幻: 'peach',
  生活: 'lemon',
  科普: 'primary',
};

/** 把 ISO 时间字符串转成"X分钟前 / X小时前 / X天前" */
function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day} 天前`;
  return new Date(iso).toLocaleDateString('zh-CN');
}

export default function HistoryScreen({ navigation }: any) {
  const [list, setList] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async (pageNum: number, isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await getHistory({ page: pageNum, size: 10 });
      if (isRefresh) {
        setList(result.list);
        setPage(1);
      } else {
        setList((prev) => [...prev, ...result.list]);
      }
      setHasMore(result.list.length >= 10);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '加载失败';
      console.warn(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(1, true);
  }, []);

  const onRefresh = () => load(1, true);
  const onEndReached = () => {
    if (loading || !hasMore) return;
    load(page + 1, false);
    setPage(page + 1);
  };

  const goDetail = (item: HistoryItem) => {
    navigation.navigate('StoryDetail', { storyId: item.id });
  };

  const renderItem = ({ item }: { item: HistoryItem }) => (
    <Pressable style={styles.card} onPress={() => goDetail(item)}>
      <View style={styles.coverWrap}>
        {item.coverUrl ? (
          <Image
            source={{ uri: `${API_BASE_URL}${item.coverUrl}` }}
            style={styles.cover}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.cover, styles.coverPlaceholder]}>
            <Text style={styles.coverEmoji}>📖</Text>
          </View>
        )}
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.description || '一个温馨的睡前故事'}
        </Text>
        <View style={styles.cardMeta}>
          <Ionicons name="time-outline" size={12} color={theme.colors.textMuted} />
          <Text style={styles.playedAt}>{relativeTime(item.playedAt)}</Text>
          {item.category ? <Tag label={item.category} variant={CATEGORY_VARIANT[item.category] ?? 'neutral'} /> : null}
        </View>
      </View>
    </Pressable>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <FlatList
        data={list}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              animation="nightClock"
              title="还没有听过故事哦"
              hint="打开一个故事就会出现在这里"
            />
          ) : null
        }
        ListFooterComponent={
          loading ? <ActivityIndicator color={theme.colors.accent} style={{ padding: 16 }} /> : null
        }
      />
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: theme.spacing.md,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.cardBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
    ...theme.shadows.card,
  },
  coverWrap: {
    width: 110,
    height: 110,
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    backgroundColor: theme.colors.backgroundEnd,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverEmoji: {
    fontSize: 40,
  },
  cardInfo: {
    flex: 1,
    padding: theme.spacing.md,
    justifyContent: 'space-between',
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  cardDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 4,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginTop: 6,
  },
  playedAt: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
});
