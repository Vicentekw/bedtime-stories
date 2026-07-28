import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { theme } from '@/config';
import { SLEEP_TIMER_OPTIONS } from '@/config';

interface SleepTimerProps {
  /** 是否已开启定时 */
  active: boolean;
  /** 选定的分钟数 */
  minutes: number | null;
  /** 剩余秒数 */
  remainingSec: number;
  /** 选定某分钟数开启定时 */
  onSelect: (min: number) => void;
  /** 取消定时 */
  onCancel: () => void;
  /** 夜间模式下使用深色样式 */
  nightMode?: boolean;
}

/** 秒数格式化 mm:ss */
function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * 睡眠定时器组件
 * - 未开启：一行 🌙 + 4 个分钟胶囊（5/10/15/30）
 * - 已开启：倒计时 mm:ss + 进度条 + 取消按钮；最后 60 秒变橙提示
 */
export default function SleepTimer({
  active,
  minutes,
  remainingSec,
  onSelect,
  onCancel,
  nightMode = false,
}: SleepTimerProps) {
  // 最后 60 秒进入"即将停止"提示态
  const endingSoon = active && remainingSec <= 60;
  // 进度：已用 / 总
  const totalSec = minutes ? minutes * 60 : 1;
  const usedRatio = active ? 1 - remainingSec / totalSec : 0;

  if (!active) {
    return (
      <View style={[styles.wrap, nightMode && styles.wrapNight]}>
        <Text style={[styles.label, nightMode && styles.labelNight]}>🌙 睡眠定时</Text>
        <View style={styles.options}>
          {SLEEP_TIMER_OPTIONS.map((min) => (
            <Pressable
              key={min}
              style={[
                styles.pill,
                minutes === min && styles.pillActive,
              ]}
              onPress={() => onSelect(min)}
            >
              <Text
                style={[
                  styles.pillText,
                  minutes === min && styles.pillTextActive,
                  nightMode && styles.pillTextNight,
                  minutes === min && nightMode && styles.pillTextActive,
                ]}
              >
                {min}分
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  // 已开启：倒计时 + 进度 + 取消
  return (
    <View style={[styles.wrap, styles.wrapActive, nightMode && styles.wrapNight]}>
      <View style={styles.activeRow}>
        <Text style={[styles.countdown, endingSoon && styles.countdownWarn]}>{fmt(remainingSec)}</Text>
        <Text style={[styles.hint, endingSoon && styles.hintWarn, nightMode && styles.hintNight]}>
          {endingSoon ? '即将停止…' : '后停止朗读'}
        </Text>
        <Pressable style={styles.cancelBtn} onPress={onCancel} hitSlop={8}>
          <Text style={styles.cancelText}>取消</Text>
        </Pressable>
      </View>
      {/* 进度条 */}
      <View style={[styles.track, nightMode && styles.trackNight]}>
        <View
          style={[
            styles.progress,
            { width: `${Math.min(100, usedRatio * 100)}%` },
            endingSoon && styles.progressWarn,
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  wrapNight: {
    backgroundColor: '#2A1F4A',
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  wrapActive: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginRight: theme.spacing.sm,
  },
  labelNight: {
    color: '#C9BEE0',
  },
  options: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  pill: {
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.backgroundSoft,
  },
  pillActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  pillText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  pillTextNight: {
    color: '#E8E0F5',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countdown: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.lg,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  countdownWarn: {
    color: theme.colors.accent,
  },
  hint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginLeft: theme.spacing.xs,
    flex: 1,
  },
  hintWarn: {
    color: theme.colors.accent,
    fontWeight: '600',
  },
  hintNight: {
    color: '#C9BEE0',
  },
  cancelBtn: {
    paddingVertical: 4,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  cancelText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  track: {
    height: 3,
    backgroundColor: theme.colors.backgroundEnd,
    borderRadius: 2,
    marginTop: theme.spacing.xs,
    overflow: 'hidden',
  },
  trackNight: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  progress: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  progressWarn: {
    backgroundColor: theme.colors.accent,
  },
});
