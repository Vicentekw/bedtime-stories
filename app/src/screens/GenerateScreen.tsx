import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Pressable,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAudioRecorder, setAudioModeAsync } from 'expo-audio';
import { theme } from '@/config';
import { PrimaryButton, TextInputField } from '@/components/ui';
import { GradientBackground } from '@/components/GradientBackground';
import { LottieAnimation } from '@/components/LottieAnimation';
import { generateStory, getGenerationProgress, recognizeSpeech } from '@/api';
import { ApiError } from '@/utils/request';
import { RECORDING_OPTIONS, requestMicPermission, readAudioAsBase64 } from '@/utils/voice';
import { useChildStore, useSelectedChild } from '@/stores/child';

type MicState = 'idle' | 'recording' | 'transcribing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function GenerateScreen({ navigation }: any) {
  const [topic, setTopic] = useState('');
  const [character, setCharacter] = useState('');
  const [scene, setScene] = useState('');
  const [loading, setLoading] = useState(false);
  const [micState, setMicState] = useState<MicState>('idle');
  /** 生成进度（0-100） */
  const [progress, setProgress] = useState(0);
  /** 生成阶段描述 */
  const [stage, setStage] = useState('');
  /** 是否显示进度弹窗 */
  const [showProgress, setShowProgress] = useState(false);
  /** 是否显示宝贝选择弹窗 */
  const [showChildPicker, setShowChildPicker] = useState(false);

  const { children, selectedId, load: loadChildren, select, loaded } = useChildStore();
  const selectedChild = useSelectedChild();

  // 首次进入加载档案列表
  useEffect(() => {
    if (!loaded) loadChildren();
  }, [loaded, loadChildren]);
  /** 标记本次按下是否已真正开始录音（prepare + record 都成功），
   *  避免 onPressOut 在未启动时误调 stop */
  const recordingStartedRef = useRef(false);
  /** 轮询定时器，用于组件卸载/取消时清理 */
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // expo-audio 的录音器（hook，必须在顶层调用）
  const recorder = useAudioRecorder(RECORDING_OPTIONS);

  // 组件卸载时清理轮询定时器，避免内存泄漏/setState on unmounted
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const examples = ['勇敢的小猫', '会飞的云朵', '星星的旅行', '贪睡的小熊'];

  const generate = async () => {
    if (!topic.trim()) {
      Alert.alert('提示', '请输入一个故事主题~');
      return;
    }
    setLoading(true);
    setShowProgress(true);
    setProgress(0);
    setStage('正在构思故事…');
    try {
      // 1. 启动异步生成，拿 sessionId
      const start = await generateStory({
        topic: topic.trim(),
        character: character.trim() || undefined,
        scene: scene.trim() || undefined,
        childId: selectedId ?? undefined,
        lengthMin: 3,
      });

      // 2. 轮询进度直到完成/失败
      const storyId = await pollProgress(start.sessionId);
      if (storyId) {
        setShowProgress(false);
        navigation.navigate('StoryDetail', { storyId });
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '生成失败，请稍后再试';
      setShowProgress(false);
      Alert.alert('提示', msg);
    } finally {
      setLoading(false);
    }
  };

  /** 轮询生成进度，完成后返回 storyId */
  const pollProgress = (sessionId: string): Promise<number | null> => {
    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          const p = await getGenerationProgress(sessionId);
          setProgress(p.percent);
          setStage(p.stage);
          if (p.status === 'DONE') {
            resolve(p.storyId ?? null);
          } else if (p.status === 'FAILED') {
            reject(new Error(p.errorMsg || '生成失败'));
          } else {
            // PROCESSING：2 秒后再查
            pollTimerRef.current = setTimeout(poll, 2000);
          }
        } catch (e) {
          reject(e);
        }
      };
      poll();
    });
  };

  /** 按下：准备 + 开始录音 */
  const onPressInVoice = async () => {
    if (micState !== 'idle') return;
    recordingStartedRef.current = false;
    try {
      const ok = await requestMicPermission();
      if (!ok) {
        Alert.alert('提示', '未获得麦克风权限');
        return;
      }
      // 进入录音模式
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
        allowsRecording: true,
        shouldPlayInBackground: false,
      });
      // 关键：record() 前必须先 prepare，否则 Android MediaRecorder 未就绪、uri 为空
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordingStartedRef.current = true;
      setMicState('recording');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '无法启动录音';
      Alert.alert('提示', msg);
      setMicState('idle');
    }
  };

  /** 抬起：停止录音 + 识别 */
  const onPressOutVoice = async () => {
    if (!recordingStartedRef.current) {
      // prepare/record 未完成就抬手，直接回到空闲
      setMicState('idle');
      return;
    }
    recordingStartedRef.current = false;
    setMicState('transcribing');
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        Alert.alert('提示', '录音太短，请按住多说一会儿~');
        return;
      }
      const audioData = await readAudioAsBase64(uri);
      const { text } = await recognizeSpeech({
        audio: audioData.base64,
        format: audioData.format,
        rate: audioData.rate,
      });
      if (text) {
        // 已有主题则追加，否则替换
        setTopic((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      } else {
        Alert.alert('提示', '没听清，请再试一次~');
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message
        : e instanceof Error ? e.message : '语音识别失败';
      Alert.alert('提示', msg);
    } finally {
      setMicState('idle');
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>编一个新故事</Text>
        <Text style={styles.pageDesc}>
          输入一个主题，AI 会为宝贝创作一个温柔的睡前故事
        </Text>

        <View style={styles.formCard}>
          {/* 为谁讲：宝贝选择器 */}
          <Pressable style={styles.childPicker} onPress={() => setShowChildPicker(true)}>
            <Text style={styles.childPickerLabel}>👶 为谁讲</Text>
            <Text
              style={[
                styles.childPickerValue,
                !selectedChild && styles.childPickerPlaceholder,
              ]}
              numberOfLines={1}
            >
              {selectedChild
                ? `${selectedChild.name}${selectedChild.age ? ` · ${selectedChild.age}岁` : ''}${selectedChild.interests ? ` · 喜欢${selectedChild.interests}` : ''}`
                : '不指定'}
            </Text>
            <Ionicons name="chevron-down" size={18} color={theme.colors.textMuted} />
          </Pressable>

          <TextInputField
            label="故事主题"
            value={topic}
            onChangeText={setTopic}
            placeholder="例如：勇敢的小猫"
          />

          {/* 按住说话录音：onPressIn 开始，onPressOut 停止并识别 */}
          <Pressable
            style={[
              styles.voiceBtn,
              micState === 'recording' && styles.voiceBtnRecording,
              micState === 'transcribing' && styles.voiceBtnDisabled,
            ]}
            onPressIn={onPressInVoice}
            onPressOut={onPressOutVoice}
            disabled={micState === 'transcribing'}
          >
            {micState === 'transcribing' ? (
              <ActivityIndicator size="small" color={theme.colors.text} />
            ) : (
              <Ionicons
                name={micState === 'recording' ? 'radio-button-on' : 'mic'}
                size={22}
                color={theme.colors.text}
              />
            )}
            <Text style={styles.voiceBtnText}>
              {micState === 'idle' && '🎤 按住说话'}
              {micState === 'recording' && '● 松开识别…'}
              {micState === 'transcribing' && '识别中…'}
            </Text>
          </Pressable>

          <View style={styles.tagsRow}>
            {examples.map((ex) => (
              <Text
                key={ex}
                style={[
                  styles.tag,
                  topic === ex && styles.tagActive,
                ]}
                onPress={() => setTopic(ex)}
              >
                {ex}
              </Text>
            ))}
          </View>

          <TextInputField
            label="主角名字（可选）"
            value={character}
            onChangeText={setCharacter}
            placeholder="例如：小星"
          />
          <TextInputField
            label="场景（可选）"
            value={scene}
            onChangeText={setScene}
            placeholder="例如：森林里"
          />
        </View>

        <PrimaryButton
          title={loading ? '正在编织故事…' : '✨ 生成故事'}
          onPress={generate}
          loading={loading}
          disabled={micState !== 'idle'}
        />
      </ScrollView>

      {/* 生成进度弹窗 */}
      <Modal
        visible={showProgress}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.progressOverlay}>
          <View style={styles.progressCard}>
            <LottieAnimation name="moon" size={96} />
            <Text style={styles.progressTitle}>正在为宝贝创作故事</Text>

            {/* 进度条 */}
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>

            <Text style={styles.progressPercent}>{progress}%</Text>
            <Text style={styles.progressStage}>{stage}</Text>
          </View>
        </View>
      </Modal>

      {/* 宝贝选择弹窗 */}
      <Modal
        visible={showChildPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowChildPicker(false)}
      >
        <Pressable style={styles.pickerOverlay} onPress={() => setShowChildPicker(false)}>
          <Pressable style={styles.pickerSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.pickerTitle}>选择宝贝</Text>
            <Text style={styles.pickerHint}>
              选中的宝贝，AI 会根据其年龄和喜好个性化创作
            </Text>

            {/* 不指定 */}
            <Pressable
              style={[styles.pickerItem, selectedId === null && styles.pickerItemActive]}
              onPress={() => {
                select(null);
                setShowChildPicker(false);
              }}
            >
              <Text style={styles.pickerItemEmoji}>🌙</Text>
              <Text style={styles.pickerItemText}>不指定</Text>
              {selectedId === null ? (
                <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
              ) : null}
            </Pressable>

            {children.map((c) => (
              <Pressable
                key={c.id}
                style={[styles.pickerItem, selectedId === c.id && styles.pickerItemActive]}
                onPress={() => {
                  select(c.id);
                  setShowChildPicker(false);
                }}
              >
                <Text style={styles.pickerItemEmoji}>
                  {c.gender === '男' ? '👦' : c.gender === '女' ? '👧' : '👶'}
                </Text>
                <View style={styles.pickerItemInfo}>
                  <Text style={styles.pickerItemText}>{c.name}</Text>
                  <Text style={styles.pickerItemMeta}>
                    {[c.age ? `${c.age}岁` : null, c.interests].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {selectedId === c.id ? (
                  <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                ) : null}
              </Pressable>
            ))}

            {children.length === 0 ? (
              <Text style={styles.pickerEmpty}>还没有添加宝贝档案</Text>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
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
  },
  pageTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
    marginBottom: theme.spacing.xs,
  },
  pageDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.lg,
  },
  formCard: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.cardBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    ...theme.shadows.card,
  },
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    paddingVertical: 14,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentSoft,
  },
  voiceBtnRecording: {
    borderColor: theme.colors.danger,
    backgroundColor: 'rgba(255, 122, 122, 0.25)',
  },
  voiceBtnDisabled: {
    opacity: 0.6,
  },
  voiceBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '500',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: theme.spacing.md,
  },
  tag: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
    overflow: 'hidden',
  },
  tagActive: {
    backgroundColor: theme.colors.primary,
    color: '#FFFFFF',
  },
  // 生成进度弹窗
  progressOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  progressCard: {
    width: SCREEN_WIDTH - 64,
    backgroundColor: theme.colors.cardSolid,
    borderRadius: theme.radius.card,
    padding: theme.spacing.xl,
    alignItems: 'center',
    ...theme.shadows.card,
  },
  progressTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    marginBottom: theme.spacing.lg,
  },
  progressTrack: {
    width: '100%',
    height: 12,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.backgroundEnd,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  progressPercent: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    marginTop: theme.spacing.md,
  },
  progressStage: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  childPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  childPickerLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginRight: theme.spacing.md,
  },
  childPickerValue: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
  },
  childPickerPlaceholder: {
    color: theme.colors.textMuted,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: theme.colors.cardSolid,
    borderTopLeftRadius: theme.radius.sheet,
    borderTopRightRadius: theme.radius.sheet,
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
    ...theme.shadows.card,
  },
  pickerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
    textAlign: 'center',
  },
  pickerHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.xs,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  pickerItemActive: {
    backgroundColor: 'rgba(155,93,229,0.10)',
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  pickerItemEmoji: {
    fontSize: 24,
    marginRight: theme.spacing.md,
  },
  pickerItemInfo: {
    flex: 1,
  },
  pickerItemText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  pickerItemMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  pickerEmpty: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    paddingVertical: theme.spacing.lg,
  },
});
