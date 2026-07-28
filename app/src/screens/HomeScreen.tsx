import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { theme, API_BASE_URL, CATEGORY_COLOR } from '@/config';
import { GradientBackground } from '@/components/GradientBackground';
import { StoryCard } from '@/components/StoryCard';
import { SectionHeader } from '@/components/SectionHeader';
import { getStories, getHistory } from '@/api';
import { useSelectedChild } from '@/stores/child';
import { ApiError } from '@/utils/request';
import type { StoryListItem, HistoryItem } from '@/types';

/** 根据孩子兴趣关键词推断故事分类 */
function inferCategory(interests?: string): string {
  if (!interests) return '动物';
  const map: Record<string, string> = {
    动物: '动物', 兽: '动物', 猫: '动物', 狗: '动物', 兔: '动物',
    冒险: '冒险', 勇敢: '冒险', 探险: '冒险',
    奇幻: '奇幻', 魔法: '奇幻', 星星: '奇幻', 月亮: '奇幻',
    生活: '生活', 日常: '生活',
    科普: '科普', 科学: '科普', 知识: '科普',
  };
  for (const key of Object.keys(map)) {
    if (interests.includes(key)) return map[key];
  }
  return '动物';
}

/** 时段问候语 */
function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return '夜深啦';
  if (h < 12) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

export default function HomeScreen({ navigation }: any) {
  const selectedChild = useSelectedChild();

  const [recommend, setRecommend] = useState<StoryListItem | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [liked, setLiked] = useState<StoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const childName = selectedChild?.name;
  const likedCategory = inferCategory(selectedChild?.interests);

  /** 拼接封面完整 URL */
  const fullCover = (url?: string) => (url ? `${API_BASE_URL}${url}` : undefined);

  const loadAll = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [recRes, histRes, likedRes] = await Promise.all([
        getStories({ page: 1, size: 1 }).catch(() => null),
        getHistory({ page: 1, size: 6 }).catch(() => null),
        getStories({ category: likedCategory, page: 1, size: 6 }).catch(() => null),
      ]);
      if (recRes) setRecommend(recRes.list[0] ?? null);
      if (histRes) setHistory(histRes.list);
      if (likedRes) setLiked(likedRes.list);
    } catch (e) {
      // 单个失败已在 Promise.all 内 catch，这里兜底
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [likedCategory]);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const goDetail = (storyId: number, initialPage?: number) => {
    navigation.navigate('StoryDetail', { storyId, initialPage });
  };

  // 加载态：简单骨架
  if (loading) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.container}>
          <View style={[styles.center, { flex: 1 }]}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingText}>正在准备今晚的故事…</Text>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadAll(true)} />
          }
        >
          {/* 问候 */}
          <View style={styles.header}>
            <Text style={styles.greeting}>
              {greeting()}，{childName ? childName : '宝贝'} 👋
            </Text>
            <Text style={styles.subtitle}>今晚，听一个什么样的故事呢？</Text>
          </View>

          {/* 今晚推荐 */}
          {recommend ? (
            <View style={styles.section}>
              <SectionHeader title="今晚推荐" emoji="🌙" />
              <StoryCard
                title={recommend.title}
                description={recommend.description}
                coverUrl={fullCover(recommend.coverUrl)}
                category={recommend.category}
                durationSec={recommend.durationSec}
                size="large"
                onPress={() => goDetail(recommend.id)}
              />
            </View>
          ) : null}

          {/* 继续收听 */}
          {history.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader
                title="继续收听"
                emoji="🎧"
                moreText="全部历史 >"
                onMore={() => navigation.navigate('History')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
              >
                {history.map((h) => (
                  <StoryCard
                    key={h.id}
                    title={h.title}
                    description={h.description}
                    coverUrl={fullCover(h.coverUrl)}
                    category={h.category}
                    durationSec={h.durationSec}
                    size="medium"
                    progressText={
                      h.lastPage && h.lastPage > 0 ? `听到第${h.lastPage + 1}页` : undefined
                    }
                    onPress={() => goDetail(h.id, h.lastPage)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 宝贝可能喜欢 */}
          {liked.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader
                title={childName ? `${childName}可能喜欢` : '宝贝可能喜欢'}
                emoji="✨"
                accentColor={CATEGORY_COLOR[likedCategory]}
                moreText="更多故事 >"
                onMore={() => navigation.navigate('StoryLibrary')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
              >
                {liked.map((s) => (
                  <StoryCard
                    key={s.id}
                    title={s.title}
                    description={s.description}
                    coverUrl={fullCover(s.coverUrl)}
                    category={s.category}
                    durationSec={s.durationSec}
                    size="medium"
                    onPress={() => goDetail(s.id)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* 底部双入口 */}
          <View style={styles.entries}>
            <Pressable
              style={styles.entryCard}
              onPress={() => navigation.navigate('GenerateTab')}
            >
              <LinearGradient
                colors={theme.gradients.cardGlow}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.entryIcon}
              >
                <Text style={styles.entryEmoji}>✨</Text>
              </LinearGradient>
              <Text style={styles.entryTitle}>AI 生成故事</Text>
              <Text style={styles.entryDesc}>定制专属睡前故事</Text>
            </Pressable>

            <Pressable
              style={styles.entryCard}
              onPress={() => navigation.navigate('StoryLibrary')}
            >
              <LinearGradient
                colors={theme.gradients.accent}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.entryIcon}
              >
                <Text style={styles.entryEmoji}>📚</Text>
              </LinearGradient>
              <Text style={styles.entryTitle}>精选故事库</Text>
              <Text style={styles.entryDesc}>浏览全部绘本</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.md,
  },
  header: {
    marginBottom: theme.spacing.sm,
  },
  greeting: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
  },
  section: {
    marginTop: theme.spacing.md,
  },
  hList: {
    gap: theme.spacing.md,
    paddingRight: theme.spacing.md,
  },
  entries: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.xl,
  },
  entryCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.card,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    alignItems: 'center',
    ...theme.shadows.card,
  },
  entryIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
    ...theme.shadows.button,
  },
  entryEmoji: {
    fontSize: 26,
  },
  entryTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  entryDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    textAlign: 'center',
  },
});
