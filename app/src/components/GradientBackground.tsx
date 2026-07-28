import React from 'react';
import { StyleSheet, StyleProp, ViewStyle, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '@/config';

/**
 * 页面渐变背景：奶油黄 -> 粉紫（柔光晨曦感）。
 * 叠加几个半透明装饰圆点，增加童趣层次。
 *
 * 用法：把原本 `<SafeAreaView style={{ backgroundColor: theme.colors.background }}>`
 * 改成 `<GradientBackground><SafeAreaView>...</SafeAreaView></GradientBackground>`
 * 或直接作为外层容器。
 */
export function GradientBackground({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <LinearGradient
      colors={theme.gradients.background}
      // 对角渐变：左上 -> 右下，模拟晨曦自然过渡
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.fill, style]}
    >
      {/* 装饰圆点：半透明，绝对定位，不拦截触摸 */}
      <View style={styles.dot1} pointerEvents="none" />
      <View style={styles.dot2} pointerEvents="none" />
      <View style={styles.dot3} pointerEvents="none" />
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  // 右上薄荷色大圆点
  dot1: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(6,214,160,0.12)',
  },
  // 左中天蓝色中圆点
  dot2: {
    position: 'absolute',
    top: 180,
    left: -50,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(76,201,240,0.14)',
  },
  // 右下桃粉色小圆点
  dot3: {
    position: 'absolute',
    bottom: 60,
    right: -20,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,143,171,0.16)',
  },
});
