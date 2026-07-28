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
import { getFavorites } from '@/api';
import { ApiError } from '@/utils/request';
import { GradientBackground } from '@/components/GradientBackground';
import { Tag, TagVariant } from '@/components/Tag';
import { EmptyState } from '@/components/EmptyState';
import type { StoryListItem } from '@/types';

/** 分类名 -> 标签配色变体 */
const CATEGORY_VARIANT: Record<string, TagVariant> = {
  动物: 'mint',
  冒险: 'blue',
  奇幻: 'peach',
  生活: 'lemon',
  科普: 'primary',
};

export default function FavoritesScreen({ navigation }: any) {
  const [list, setList] = useState<StoryListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async (pageNum: number, isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await getFavorites({ page: pageNum, size: 10 });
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

  const goDetail = (item: StoryListItem) => {
    navigation.navigate('StoryDetail', { storyId: item.id });
  };

  const goLibrary = () => {
    navigation.navigate('StoryLibrary');
  };

  const renderItem = ({ item }: { item: StoryListItem }) => (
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
          {item.category ? <Tag label={item.category} variant={CATEGORY_VARIANT[item.category] ?? 'neutral'} /> : null}
          <Text style={styles.duration}>
            {item.durationSec ? `${Math.max(1, Math.round(item.durationSec / 60))} 分钟` : ''}
          </Text>
        </View>
      </View>
      <Ionicons name="heart" size={20} color={theme.colors.danger} style={styles.heartIcon} />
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
                animation="stars"
                title="还没有收藏的故事"
                hint="在故事库里点小红心就能收藏啦"
                actionTitle="去故事库找找吧"
                onAction={goLibrary}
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
    borderRadius: theme.radius.card,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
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
    gap: theme.spacing.sm,
    marginTop: 6,
  },
  tag: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    backgroundColor: theme.colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  duration: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  heartIcon: {
    alignSelf: 'center',
    marginRight: theme.spacing.md,
  },
});
