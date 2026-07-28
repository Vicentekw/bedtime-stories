import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  ScrollView,
} from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/config';

/** 白噪音选项 */
interface AmbientOption {
  key: string;
  label: string;
  emoji: string;
  source: ReturnType<typeof require>;
}

const AMBIENT_OPTIONS: AmbientOption[] = [
  { key: 'rain', label: '雨声', emoji: '🌧️', source: require('../../assets/audio/rain.wav') },
  { key: 'wave', label: '海浪', emoji: '🌊', source: require('../../assets/audio/wave.wav') },
  { key: 'fire', label: '篝火', emoji: '🔥', source: require('../../assets/audio/fire.wav') },
  { key: 'cricket', label: '虫鸣', emoji: '🦗', source: require('../../assets/audio/cricket.wav') },
];

interface AmbientSoundProps {
  visible: boolean;
  onClose: () => void;
  nightMode?: boolean;
}

/**
 * 氛围音（白噪音）控制组件
 * - 用 createAudioPlayer 手动管理 player，切换音效用 replace，loop/volume 不丢
 * - setAudioModeAsync(mixWithOthers) 让白噪音与 expo-speech 朗读共存
 * - 卸载时 remove() 释放
 *
 * 状态由父组件通过 visible 控制弹窗显隐；
 * 当前播放的音效 key / 音量在组件内维护，父组件需长期挂载本组件（不随弹窗关闭卸载）
 */
export default function AmbientSound({ visible, onClose, nightMode = false }: AmbientSoundProps) {
  const playerRef = useRef<AudioPlayer | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.4);

  // 初始化音频会话（mixWithOthers，与朗读共存）+ 创建 player
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
    }).catch(() => {});
    playerRef.current = createAudioPlayer(null);
    const p = playerRef.current;
    if (p) {
      p.loop = true;
      p.volume = volume;
    }
    return () => {
      if (playerRef.current) {
        playerRef.current.pause();
        playerRef.current.remove();
        playerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 选择/切换音效 */
  const selectAmbient = (opt: AmbientOption) => {
    const p = playerRef.current;
    if (!p) return;
    if (activeKey === opt.key) {
      // 再次点击同一个：关闭
      p.pause();
      setActiveKey(null);
      return;
    }
    p.replace(opt.source);
    p.loop = true;
    p.volume = volume;
    p.play();
    setActiveKey(opt.key);
  };

  /** 调音量 */
  const changeVolume = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolume(clamped);
    if (playerRef.current) playerRef.current.volume = clamped;
  };

  const n = nightMode;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, n && styles.sheetNight]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, n && styles.titleNight]}>🎵 氛围音</Text>
          <Text style={[styles.hint, n && styles.hintNight]}>
            朗读时叠加轻柔白噪音，助眠放松
          </Text>

          {/* 音效选项 */}
          <View style={styles.optionGrid}>
            {AMBIENT_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                style={[
                  styles.option,
                  activeKey === opt.key && styles.optionActive,
                  n && styles.optionNight,
                  activeKey === opt.key && n && styles.optionActiveNight,
                ]}
                onPress={() => selectAmbient(opt)}
              >
                <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                <Text
                  style={[
                    styles.optionLabel,
                    n && styles.optionLabelNight,
                    activeKey === opt.key && styles.optionLabelActive,
                  ]}
                >
                  {opt.label}
                </Text>
                {activeKey === opt.key ? (
                  <Ionicons name="volume-high" size={16} color="#FFFFFF" style={styles.optionIcon} />
                ) : null}
              </Pressable>
            ))}
          </View>

          {/* 音量滑块（简易：5 档按钮） */}
          <Text style={[styles.volLabel, n && styles.hintNight]}>音量</Text>
          <View style={styles.volRow}>
            {[0.2, 0.4, 0.6, 0.8, 1].map((v) => (
              <Pressable
                key={v}
                style={[
                  styles.volDot,
                  volume >= v && styles.volDotActive,
                  n && styles.volDotNight,
                  volume >= v && styles.volDotActive,
                ]}
                onPress={() => changeVolume(v)}
              />
            ))}
          </View>
          <Text style={[styles.volValue, n && styles.hintNight]}>
            {Math.round(volume * 100)}%
          </Text>

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>完成</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.cardSolid,
    borderTopLeftRadius: theme.radius.sheet,
    borderTopRightRadius: theme.radius.sheet,
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  sheetNight: {
    backgroundColor: '#1F1738',
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  titleNight: {
    color: '#F0E9FF',
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  hintNight: {
    color: '#A99BC2',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    justifyContent: 'center',
  },
  option: {
    width: 72,
    height: 88,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.backgroundSoft,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  optionNight: {
    backgroundColor: '#2A1F4A',
    borderColor: 'rgba(255,255,255,0.10)',
  },
  optionActiveNight: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  optionEmoji: {
    fontSize: 28,
    marginBottom: theme.spacing.xs,
  },
  optionLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  optionLabelNight: {
    color: '#E8E0F5',
  },
  optionLabelActive: {
    color: '#FFFFFF',
  },
  optionIcon: {
    marginTop: 2,
  },
  volLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  volRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    alignItems: 'center',
  },
  volDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.backgroundSoft,
  },
  volDotNight: {
    backgroundColor: '#2A1F4A',
    borderColor: 'rgba(255,255,255,0.10)',
  },
  volDotActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  volValue: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  closeBtn: {
    marginTop: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
});
