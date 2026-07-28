import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Image,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@/config';
import { API_BASE_URL } from '@/config';
import { getStories } from '@/api';
import { ApiError } from '@/utils/request';
import { GradientBackground } from '@/components/GradientBackground';
import { Tag, TagVariant } from '@/components/Tag';
import { EmptyState } from '@/components/EmptyState';
import type { StoryListItem, CategoryDto } from '@/types';

const CATEGORIES = ['全部', '动物', '冒险', '奇幻', '生活', '科普'];

/** 分类名 -> 标签配色变体 */
const CATEGORY_VARIANT: Record<string, TagVariant> = {
  动物: 'mint',
  冒险: 'blue',
  奇幻: 'peach',
  生活: 'lemon',
  科普: 'primary',
};

export default function StoryLibraryScreen({ navigation }: any) {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [list, setList] = useState<StoryListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const loadStories = useCallback(
    async (cat: string, pageNum: number, isRefresh: boolean) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const result = await getStories({
          category: cat === '全部' ? undefined : cat,
          page: pageNum,
          size: 10,
        });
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
    },
    [],
  );

  // 首次加载
  React.useEffect(() => {
    loadStories(activeCategory, 1, true);
  }, [activeCategory]);

  const onRefresh = () => loadStories(activeCategory, 1, true);
  const onEndReached = () => {
    if (loading || !hasMore) return;
    loadStories(activeCategory, page + 1, false);
    setPage(page + 1);
  };

  const goDetail = (item: StoryListItem) => {
    navigation.navigate('StoryDetail', { storyId: item.id });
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
        {item.favorited ? (
          <View style={styles.favBadge}>
            <Text style={styles.favBadgeText}>❤️</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.description || '一个温馨的睡前故事'}
        </Text>
        <View style={styles.cardMeta}>
          {item.category ? (
            <Tag label={item.category} variant={CATEGORY_VARIANT[item.category] ?? 'neutral'} />
          ) : null}
          <Text style={styles.duration}>
            {item.durationSec ? `${Math.max(1, Math.round(item.durationSec / 60))} 分钟` : ''}
          </Text>
        </View>
      </View>
    </Pressable>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        {/* 分类 Tab */}
        <View style={styles.categoryBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[
                  styles.categoryItem,
                  activeCategory === cat && styles.categoryItemActive,
                ]}
                onPress={() => setActiveCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    activeCategory === cat && styles.categoryTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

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
                title="这里还没有故事哦"
                hint="换个分类看看，或者自己编一个吧"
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
  categoryBar: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  categoryList: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  categoryItem: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
    marginRight: theme.spacing.sm,
  },
  categoryItemActive: {
    backgroundColor: theme.colors.primary,
  },
  categoryText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  categoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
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
  favBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  favBadgeText: {
    fontSize: 12,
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
  duration: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
});
