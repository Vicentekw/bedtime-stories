import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Dimensions,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/config';
import { API_BASE_URL } from '@/config';
import { GradientBackground } from '@/components/GradientBackground';
import { getStoryPages, getStory, toggleFavorite, recordHistory } from '@/api';
import { pagesSpeaker } from '@/utils/tts';
import { ApiError } from '@/utils/request';
import type { StoryPage, Story } from '@/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function StoryDetailScreen({ route }: any) {
  const storyId: number | undefined = route?.params?.storyId;
  // 兼容：generate 跳转时可能传 story 对象
  const passedStory = route?.params?.story as
    | { storyId?: number; title?: string }
    | undefined;
  const finalStoryId = storyId ?? passedStory?.storyId;

  const scrollRef = useRef<ScrollView>(null);
  const [pages, setPages] = useState<StoryPage[]>([]);
  const [story, setStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [togglingFav, setTogglingFav] = useState(false);

  useEffect(() => {
    if (finalStoryId) {
      loadData(finalStoryId);
    }
    return () => {
      pagesSpeaker.stop();
    };
  }, []);

  const loadData = async (id: number) => {
    setLoading(true);
    try {
      const [storyData, pagesData] = await Promise.all([
        getStory(id).catch(() => null),
        getStoryPages(id),
      ]);
      setStory(storyData);
      setPages(pagesData);
      // 故事详情字段含 favorited（后端 listStories 标心），getStory 返回的是完整 Story 实体，无 favorited
      // 这里单独不查收藏状态，进入后由用户点按红心切换；首次默认未收藏
      setFavorited(false);
      // 记录收听历史（fire-and-forget，失败静默，不影响阅读）
      recordHistory(id).catch(() => {});
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '加载失败';
      Alert.alert('提示', msg);
    } finally {
      setLoading(false);
    }
  };

  /** 切换收藏 */
  const handleToggleFavorite = async () => {
    if (togglingFav || !finalStoryId) return;
    setTogglingFav(true);
    try {
      const res = await toggleFavorite(finalStoryId);
      setFavorited(res.favorited);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '操作失败';
      Alert.alert('提示', msg);
    } finally {
      setTogglingFav(false);
    }
  };

  /** 拼接图片完整 URL（后端返回的是 /images/xxx.svg 相对路径，ImageController 挂在 context-path /api 下） */
  const fullImageUrl = (url?: string) => {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    return `${API_BASE_URL}${url}`;
  };

  /** 滚动到指定页 */
  const scrollToPage = (index: number) => {
    if (index < 0 || index >= pages.length) return;
    scrollRef.current?.scrollTo({ x: index * SCREEN_WIDTH, animated: true });
    setCurrentPage(index);
  };

  /** 开始朗读：逐页朗读 + 自动翻页 */
  const startPlay = () => {
    if (pages.length === 0) return;
    setPlaying(true);
    pagesSpeaker.speak(pages, {
      onStart: () => setPlaying(true),
      onPageChange: (i) => scrollToPage(i),
      onComplete: () => {
        setPlaying(false);
        Alert.alert('讲完啦', '宝贝该睡觉啦，晚安~', [{ text: '好的' }]);
      },
      onError: () => setPlaying(false),
    });
  };

  const stopPlay = () => {
    pagesSpeaker.stop();
    setPlaying(false);
  };

  /** 上一页 / 下一页 */
  const goPrev = () => {
    if (currentPage > 0) {
      if (playing) pagesSpeaker.jumpTo(currentPage - 1);
      else scrollToPage(currentPage - 1);
    }
  };
  const goNext = () => {
    if (currentPage < pages.length - 1) {
      if (playing) pagesSpeaker.jumpTo(currentPage + 1);
      else scrollToPage(currentPage + 1);
    }
  };

  if (loading) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
          <Text style={styles.loadingText}>故事正在赶来…</Text>
        </View>
      </GradientBackground>
    );
  }

  if (!finalStoryId || pages.length === 0) {
    return (
      <GradientBackground>
        <View style={styles.center}>
          <Text style={styles.emptyText}>故事走丢啦~</Text>
        </View>
      </GradientBackground>
    );
  }

  const minutes = story?.durationSec
    ? Math.max(1, Math.round(story.durationSec / 60))
    : Math.max(1, Math.round(pages.length));

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        {/* 标题栏 */}
        <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {story?.title || '晚安故事'}
          </Text>
          <Text style={styles.meta}>📖 约 {minutes} 分钟 · 共 {pages.length} 页</Text>
        </View>
        <Pressable
          style={styles.favBtn}
          onPress={handleToggleFavorite}
          disabled={togglingFav}
          hitSlop={8}
        >
          <Ionicons
            name={favorited ? 'heart' : 'heart-outline'}
            size={26}
            color={favorited ? theme.colors.danger : theme.colors.textSecondary}
          />
        </Pressable>
      </View>

      {/* 绘本翻页区 */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          if (idx !== currentPage) setCurrentPage(idx);
        }}
      >
        {pages.map((page, i) => (
          <View key={page.id} style={styles.page}>
            {/* 插图 */}
            <View style={styles.imageWrap}>
              {page.imageUrl ? (
                <Image
                  source={{ uri: fullImageUrl(page.imageUrl)! }}
                  style={styles.image}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]}>
                  <Text style={styles.imageEmoji}>🌙</Text>
                </View>
              )}
            </View>
            {/* 文字 */}
            <View style={styles.textWrap}>
              <Text
                style={[
                  styles.pageText,
                  playing && currentPage === i && styles.pageTextActive,
                ]}
              >
                {page.text}
              </Text>
            </View>
            {/* 页码 */}
            <Text style={styles.pageNo}>{i + 1} / {pages.length}</Text>
          </View>
        ))}
      </ScrollView>

      {/* 播放控制条 */}
      <View style={styles.controlBar}>
        <Pressable
          style={[styles.ctrlBtn, currentPage === 0 && styles.ctrlBtnDisabled]}
          onPress={goPrev}
          disabled={currentPage === 0}
        >
          <Text style={styles.ctrlText}>◀ 上一页</Text>
        </Pressable>

        <Pressable
          style={[styles.playBtn, playing && styles.stopBtn]}
          onPress={playing ? stopPlay : startPlay}
        >
          <Text style={styles.playText}>{playing ? '⏸ 停止' : '▶ 朗读'}</Text>
        </Pressable>

        <Pressable
          style={[
            styles.ctrlBtn,
            currentPage === pages.length - 1 && styles.ctrlBtnDisabled,
          ]}
          onPress={goNext}
          disabled={currentPage === pages.length - 1}
        >
          <Text style={styles.ctrlText}>下一页 ▶</Text>
        </Pressable>
      </View>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.md,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  headerText: {
    flex: 1,
  },
  favBtn: {
    padding: theme.spacing.xs,
    marginLeft: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  page: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT - 180,
    padding: theme.spacing.lg,
    alignItems: 'center',
  },
  imageWrap: {
    width: '100%',
    height: '58%',
    borderRadius: theme.radius.xl,
    overflow: 'hidden',
    marginBottom: theme.spacing.md,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    backgroundColor: theme.colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageEmoji: {
    fontSize: 80,
  },
  textWrap: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  pageText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.lg,
    lineHeight: 32,
    textAlign: 'center',
  },
  pageTextActive: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
  },
  pageNo: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.sm,
  },
  controlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.cardSolid,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
    ...theme.shadows.card,
  },
  ctrlBtn: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  ctrlBtnDisabled: {
    opacity: 0.4,
  },
  ctrlText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
  },
  playBtn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radius.pill,
    ...theme.shadows.button,
  },
  stopBtn: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  playText: {
    color: '#FFFFFF',
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
});
