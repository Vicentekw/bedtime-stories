import React, { useState, useRef, useEffect, useCallback } from 'react';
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
  Modal,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { theme, SLEEP_TIMER_OPTIONS } from '@/config';
import { API_BASE_URL } from '@/config';
import { GradientBackground } from '@/components/GradientBackground';
import SleepTimer from '@/components/SleepTimer';
import AmbientSound from '@/components/AmbientSound';
import { getStoryPages, getStory, toggleFavorite, recordHistory } from '@/api';
import { pagesSpeaker } from '@/utils/tts';
import { DEFAULT_TTS_SPEED } from '@/config';
import { ApiError } from '@/utils/request';
import type { StoryPage, Story } from '@/types';

/** 语速档位 */
const SPEED_OPTIONS = [
  { label: '慢', value: 0.7 },
  { label: '正常', value: 0.9 },
  { label: '快', value: 1.1 },
];

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function StoryDetailScreen({ route }: any) {
  const storyId: number | undefined = route?.params?.storyId;
  // 兼容：generate 跳转时可能传 story 对象
  const passedStory = route?.params?.story as
    | { storyId?: number; title?: string }
    | undefined;
  const finalStoryId = storyId ?? passedStory?.storyId;
  /** 从首页"继续收听"等带入的初始页码（0-based），用于恢复朗读位置 */
  const initialPage: number | undefined = route?.params?.initialPage;

  const scrollRef = useRef<ScrollView>(null);
  const [pages, setPages] = useState<StoryPage[]>([]);
  const [story, setStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [togglingFav, setTogglingFav] = useState(false);
  /** 记录已回传给后端的最后一页，避免重复请求 */
  const lastReportedPageRef = useRef(-1);

  // ---- 睡眠定时 ----
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemaining, setSleepRemaining] = useState(0); // 秒
  const sleepEndAtRef = useRef<number>(0); // 定时归零的绝对时间戳（ms）
  const sleepTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speedSlowedRef = useRef(false); // 是否已放缓语速

  // ---- 夜间模式 ----
  const [nightMode, setNightMode] = useState(false);

  // ---- 控制栏自动隐藏（朗读中 3 秒无操作淡出，点击页面唤回）----
  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const IDLE_MS = 3000;
  const HIDDEN_OPACITY = 0.15;

  /** 唤醒控制栏（opacity=1）并重置空闲计时 */
  const wakeControls = useCallback(() => {
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
  }, [controlsOpacity]);

  /** 启动空闲计时（仅朗读中调用），到点淡出 */
  const scheduleIdleHide = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      Animated.timing(controlsOpacity, {
        toValue: HIDDEN_OPACITY,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, IDLE_MS);
  }, [controlsOpacity]);

  // 朗读状态变化：开始朗读即启动空闲隐藏；停止则唤醒并清计时
  useEffect(() => {
    if (playing) {
      scheduleIdleHide();
    } else {
      wakeControls();
    }
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [playing, scheduleIdleHide, wakeControls]);

  // 卸载清计时
  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  // ---- 朗读设置 ----
  const [speed, setSpeed] = useState(DEFAULT_TTS_SPEED);
  const [voice, setVoice] = useState<string | undefined>(undefined);
  const [voices, setVoices] = useState<Speech.Voice[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showAmbient, setShowAmbient] = useState(false);
  /** speed 的 ref，供 useCallback 内的睡眠定时放缓/恢复读取最新值，避免依赖重建 */
  const speedRef = useRef(DEFAULT_TTS_SPEED);
  useEffect(() => {
    speedRef.current = speed;
    // 运行中改语速立即生效（下页起）
    pagesSpeaker.setSpeed(speed);
  }, [speed]);
  useEffect(() => {
    pagesSpeaker.setVoice(voice);
  }, [voice]);

  // 加载设备可用中文音色（用于音色选择）
  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((all) => {
        const zh = all.filter((v) => v.language.startsWith('zh'));
        setVoices(zh);
      })
      .catch(() => {});
  }, []);

  /** 回传当前朗读进度到后端（去重，仅页码变化时请求） */
  const reportProgress = useCallback(
    (page: number) => {
      if (!finalStoryId) return;
      if (page === lastReportedPageRef.current) return;
      lastReportedPageRef.current = page;
      recordHistory(finalStoryId, undefined, page).catch(() => {});
    },
    [finalStoryId],
  );

  /** 清理睡眠定时器 */
  const clearSleepTimer = useCallback(() => {
    if (sleepTickRef.current) {
      clearInterval(sleepTickRef.current);
      sleepTickRef.current = null;
    }
    setSleepMinutes(null);
    setSleepRemaining(0);
    sleepEndAtRef.current = 0;
    // 恢复用户语速
    if (speedSlowedRef.current) {
      pagesSpeaker.setSpeed(speedRef.current);
      speedSlowedRef.current = false;
    }
  }, []);

  /** 开启睡眠定时 */
  const startSleepTimer = useCallback((min: number) => {
    // 清掉旧的
    if (sleepTickRef.current) clearInterval(sleepTickRef.current);
    const totalSec = min * 60;
    setSleepMinutes(min);
    setSleepRemaining(totalSec);
    sleepEndAtRef.current = Date.now() + totalSec * 1000;
    speedSlowedRef.current = false;
    sleepTickRef.current = setInterval(() => {
      const remain = Math.max(0, Math.round((sleepEndAtRef.current - Date.now()) / 1000));
      setSleepRemaining(remain);
      // 最后 60 秒放缓语速（相对用户语速 ×0.78）
      if (remain <= 60 && remain > 0 && !speedSlowedRef.current) {
        pagesSpeaker.setSpeed(speedRef.current * 0.78);
        speedSlowedRef.current = true;
      }
      if (remain <= 0) {
        // 归零：停止朗读
        pagesSpeaker.stop();
        setPlaying(false);
        clearSleepTimer();
        Alert.alert('宝贝该睡啦', '故事讲完啦，晚安~🌙', [{ text: '好的' }]);
      }
    }, 1000);
  }, [clearSleepTimer]);

  useEffect(() => {
    if (finalStoryId) {
      loadData(finalStoryId);
    }
    return () => {
      // 卸载前回传最后朗读页（用 ref 里记录的最新页，避免闭包取到旧 currentPage）
      pagesSpeaker.stop();
      // 清理睡眠定时器，避免卸载后 setState / 泄漏
      if (sleepTickRef.current) clearInterval(sleepTickRef.current);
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
      // 恢复朗读位置：首页"继续收听"带入的 initialPage（越界则忽略）
      const startPage =
        typeof initialPage === 'number' && initialPage > 0 && initialPage < pagesData.length
          ? initialPage
          : 0;
      if (startPage > 0) {
        setCurrentPage(startPage);
        // 等 ScrollView 渲染后再滚动（下一帧）
        requestAnimationFrame(() => scrollRef.current?.scrollTo({ x: startPage * SCREEN_WIDTH, animated: false }));
      }
      lastReportedPageRef.current = startPage;
      // 记录收听历史（fire-and-forget，失败静默，不影响阅读）
      recordHistory(id, undefined, startPage).catch(() => {});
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
    pagesSpeaker.setSpeed(speedRef.current);
    pagesSpeaker.setVoice(voice);
    pagesSpeaker.speak(pages, {
      speed: speedRef.current,
      voice,
      onStart: () => setPlaying(true),
      onPageChange: (i) => {
        scrollToPage(i);
        reportProgress(i);
      },
      onComplete: () => {
        setPlaying(false);
        // 讲完自然结束，若睡眠定时还在跑一并清掉
        if (sleepTickRef.current) clearSleepTimer();
        Alert.alert('讲完啦', '宝贝该睡觉啦，晚安~', [{ text: '好的' }]);
      },
      onError: () => setPlaying(false),
    });
  };

  const stopPlay = () => {
    pagesSpeaker.stop();
    setPlaying(false);
    // 回传当前页进度，便于"继续收听"恢复
    reportProgress(currentPage);
    // 手动停止不影响睡眠定时（用户可能想定时再续），保留定时
  };

  /** 上一页 / 下一页 */
  const goPrev = () => {
    if (currentPage > 0) {
      const target = currentPage - 1;
      if (playing) pagesSpeaker.jumpTo(target);
      else scrollToPage(target);
      reportProgress(target);
    }
  };
  const goNext = () => {
    if (currentPage < pages.length - 1) {
      const target = currentPage + 1;
      if (playing) pagesSpeaker.jumpTo(target);
      else scrollToPage(target);
      reportProgress(target);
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
      <SafeAreaView style={[styles.container, nightMode && styles.containerNight]}>
      {/* 标题栏 */}
      <View style={[styles.header, nightMode && styles.headerNight]}>
        <View style={styles.headerText}>
          <Text style={[styles.title, nightMode && styles.titleNight]} numberOfLines={1}>
            {story?.title || '晚安故事'}
          </Text>
          <Text style={[styles.meta, nightMode && styles.metaNight]}>📖 约 {minutes} 分钟 · 共 {pages.length} 页</Text>
        </View>
        {/* 夜间模式切换 */}
        <Pressable
          style={styles.iconBtn}
          onPress={() => setNightMode((v) => !v)}
          hitSlop={8}
        >
          <Ionicons
            name={nightMode ? 'sunny' : 'moon'}
            size={24}
            color={nightMode ? theme.colors.accent : theme.colors.textSecondary}
          />
        </Pressable>
        <Pressable
          style={styles.favBtn}
          onPress={handleToggleFavorite}
          disabled={togglingFav}
          hitSlop={8}
        >
          <Ionicons
            name={favorited ? 'heart' : 'heart-outline'}
            size={26}
            color={favorited ? theme.colors.danger : (nightMode ? '#C9BEE0' : theme.colors.textSecondary)}
          />
        </Pressable>
      </View>

      {/* 绘本翻页区（flex:1 自动占据 header 与底部控件之间的剩余空间，避免被遮挡） */}
      <ScrollView
        ref={scrollRef}
        style={styles.pageScroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          if (idx !== currentPage) {
            setCurrentPage(idx);
            reportProgress(idx);
          }
          // 翻页/滑动即唤醒控制栏
          wakeControls();
        }}
        // 点击页面区唤回淡出的控制栏
        onStartShouldSetResponder={() => { wakeControls(); return false; }}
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
              {/* 夜间模式插图降亮叠层 */}
              {nightMode && <View style={styles.imageDim} pointerEvents="none" />}
            </View>
            {/* 文字 */}
            <View style={styles.textWrap}>
              <Text
                style={[
                  styles.pageText,
                  nightMode && styles.pageTextNight,
                  playing && currentPage === i && styles.pageTextActive,
                  playing && currentPage === i && nightMode && styles.pageTextActiveNight,
                ]}
              >
                {page.text}
              </Text>
            </View>
            {/* 页码 */}
            <Text style={[styles.pageNo, nightMode && styles.pageNoNight]}>{i + 1} / {pages.length}</Text>
          </View>
        ))}
      </ScrollView>

      {/* 睡眠定时器 + 控制栏（朗读中 3 秒无操作自动淡出，点击页面区唤回） */}
      <Animated.View
        style={[styles.controlsLayer, { opacity: controlsOpacity }]}
        pointerEvents="box-none"
      >
        {/* 睡眠定时器（控制栏上方） */}
        <SleepTimer
          active={sleepMinutes !== null}
          minutes={sleepMinutes}
          remainingSec={sleepRemaining}
          onSelect={startSleepTimer}
          onCancel={clearSleepTimer}
          nightMode={nightMode}
        />

        {/* 播放控制条 */}
        <View style={[styles.controlBar, nightMode && styles.controlBarNight]}>
          <Pressable
            style={[styles.ctrlBtn, nightMode && styles.ctrlBtnNight]}
            onPress={() => { setShowSettings(true); wakeControls(); }}
            hitSlop={4}
          >
            <Text style={[styles.ctrlText, nightMode && styles.ctrlTextNight]}>⚙️ 设置</Text>
          </Pressable>

          <Pressable
            style={[styles.ctrlBtn, currentPage === 0 && styles.ctrlBtnDisabled, nightMode && styles.ctrlBtnNight]}
            onPress={() => { goPrev(); wakeControls(); }}
            disabled={currentPage === 0}
          >
            <Text style={[styles.ctrlText, nightMode && styles.ctrlTextNight]}>◀ 上一页</Text>
          </Pressable>

          <Pressable
            style={[styles.playBtn, playing && styles.stopBtn]}
            onPress={() => { (playing ? stopPlay : startPlay)(); wakeControls(); }}
          >
            <Text style={styles.playText}>{playing ? '⏸ 停止' : '▶ 朗读'}</Text>
          </Pressable>

          <Pressable
            style={[
              styles.ctrlBtn,
              currentPage === pages.length - 1 && styles.ctrlBtnDisabled,
              nightMode && styles.ctrlBtnNight,
            ]}
            onPress={() => { goNext(); wakeControls(); }}
            disabled={currentPage === pages.length - 1}
          >
            <Text style={[styles.ctrlText, nightMode && styles.ctrlTextNight]}>下一页 ▶</Text>
          </Pressable>

          <Pressable
            style={[styles.ctrlBtn, showAmbient && styles.ctrlBtnActive, nightMode && styles.ctrlBtnNight]}
            onPress={() => { setShowAmbient(true); wakeControls(); }}
            hitSlop={4}
          >
            <Text style={[styles.ctrlText, nightMode && styles.ctrlTextNight]}>🎵 氛围</Text>
          </Pressable>
        </View>
      </Animated.View>

      {/* 朗读设置弹窗：语速档位 + 音色列表 */}
      <Modal visible={showSettings} transparent animationType="fade" onRequestClose={() => setShowSettings(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowSettings(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>朗读设置</Text>

            {/* 语速 */}
            <Text style={styles.modalLabel}>语速</Text>
            <View style={styles.optionRow}>
              {SPEED_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[styles.optionPill, speed === opt.value && styles.optionPillActive]}
                  onPress={() => setSpeed(opt.value)}
                >
                  <Text style={[styles.optionText, speed === opt.value && styles.optionTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* 音色 */}
            <Text style={styles.modalLabel}>音色</Text>
            {voices.length === 0 ? (
              <Text style={styles.modalHint}>设备暂无可用中文音色，将使用系统默认。</Text>
            ) : (
              <ScrollView style={styles.voiceList} persistentScrollbar>
                <Pressable
                  style={[styles.voiceItem, voice === undefined && styles.voiceItemActive]}
                  onPress={() => setVoice(undefined)}
                >
                  <Text style={[styles.voiceName, voice === undefined && styles.voiceNameActive]}>系统默认</Text>
                </Pressable>
                {voices.map((v) => (
                  <Pressable
                    key={v.identifier}
                    style={[styles.voiceItem, voice === v.identifier && styles.voiceItemActive]}
                    onPress={() => setVoice(v.identifier)}
                  >
                    <Text style={[styles.voiceName, voice === v.identifier && styles.voiceNameActive]} numberOfLines={1}>
                      {v.name}{'\n'}
                      <Text style={styles.voiceLang}>{v.language}</Text>
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <Pressable style={styles.modalCloseBtn} onPress={() => setShowSettings(false)}>
              <Text style={styles.modalCloseText}>完成</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 氛围音弹窗（AmbientSound 持久挂载，仅切换可见性，避免关闭即停音） */}
      <AmbientSound visible={showAmbient} nightMode={nightMode} onClose={() => setShowAmbient(false)} />
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  containerNight: {
    backgroundColor: '#15102B', // 深紫黑，覆盖亮渐变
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
  iconBtn: {
    padding: theme.spacing.xs,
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
  pageScroll: {
    flex: 1, // 占据 header 与底部控件之间的剩余空间
  },
  page: {
    width: SCREEN_WIDTH,
    flex: 1, // 高度跟随 ScrollView 视口，避免被底部控件遮挡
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
  imageDim: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(20,15,40,0.35)',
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
  controlsLayer: {
    // 包裹睡眠定时器 + 控制栏，朗读空闲时整体淡出；box-none 让点击穿透到下层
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
  ctrlBtnActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },

  // ===== 朗读设置 Modal =====
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,10,30,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.cardSolid,
    borderRadius: theme.radius.card,
    padding: theme.spacing.lg,
    ...theme.shadows.card,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  modalLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  modalHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  optionPill: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    alignItems: 'center',
  },
  optionPillActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  optionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
  voiceList: {
    maxHeight: 220,
    marginBottom: theme.spacing.sm,
  },
  voiceItem: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: 6,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  voiceItemActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },
  voiceName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '500',
  },
  voiceNameActive: {
    color: '#E67E00',
    fontWeight: '700',
  },
  voiceLang: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '400',
  },
  modalCloseBtn: {
    marginTop: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },

  // ===== 夜间模式样式（局部覆盖亮主题）=====
  headerNight: {
    backgroundColor: '#1F1738',
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  titleNight: {
    color: '#F0E9FF',
  },
  metaNight: {
    color: '#A99BC2',
  },
  pageTextNight: {
    color: '#D8CFF0',
  },
  pageTextActiveNight: {
    color: theme.colors.accent, // 橙色在深底上仍醒目
  },
  pageNoNight: {
    color: '#8A7BA8',
  },
  controlBarNight: {
    backgroundColor: '#1F1738',
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  ctrlBtnNight: {
    backgroundColor: '#2A1F4A',
    borderColor: 'rgba(255,255,255,0.10)',
  },
  ctrlTextNight: {
    color: '#E8E0F5',
  },
});
