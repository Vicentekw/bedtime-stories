import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';
import { theme } from '@/config';

/**
 * 预置 Lottie 动画资源映射。
 * 文件位于 app/assets/animations/，通过 require 静态打入 bundle。
 */
export const ANIMATIONS = {
  moon: require('../../assets/animations/moon.json'),
  stars: require('../../assets/animations/stars.json'),
  nightClock: require('../../assets/animations/night-clock.json'),
  empty: require('../../assets/animations/empty.json'),
} as const;

export type AnimationName = keyof typeof ANIMATIONS;

/**
 * 统一的 Lottie 动画封装。
 *
 * 用法：
 *   <LottieAnimation name="moon" size={200} />
 *   <LottieAnimation source={require('...custom.json')} size={120} />
 */
export function LottieAnimation({
  name,
  source,
  size = 120,
  loop = true,
  autoPlay = true,
  style,
}: {
  /** 预置动画名（优先级低于 source） */
  name?: AnimationName;
  /** 自定义动画 JSON（require 进来的对象），优先于 name */
  source?: object;
  /** 动画尺寸（宽高相等），默认 120 */
  size?: number;
  loop?: boolean;
  autoPlay?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const json = source ?? (name ? ANIMATIONS[name] : ANIMATIONS.empty);
  return (
    <LottieView
      source={json}
      style={[{ width: size, height: size }, style]}
      loop={loop}
      autoPlay={autoPlay}
      // 渲染优化：动画不可见时暂停
      resizeMode="contain"
      colorFilters={[]}
    />
  );
}
