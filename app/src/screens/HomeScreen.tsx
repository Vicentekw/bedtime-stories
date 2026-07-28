import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '@/config';
import { GradientBackground } from '@/components/GradientBackground';

/** 故事库首页 */
export default function HomeScreen({ navigation }: any) {
  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>晚安故事</Text>
          <Text style={styles.subtitle}>今晚，听一个什么样的故事呢？</Text>
        </View>

        <View style={styles.content}>
          {/* AI 生成故事卡 */}
          <Pressable
            style={styles.card}
            onPress={() => navigation.navigate('GenerateTab')}
          >
            <LinearGradient
              colors={theme.gradients.cardGlow}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconGlow}
            >
              <Text style={styles.cardIcon}>✨</Text>
            </LinearGradient>
            <Text style={styles.cardTitle}>AI 生成故事</Text>
            <Text style={styles.cardDesc}>
              输入一个主题，为宝贝定制专属睡前故事
            </Text>
          </Pressable>

          {/* 精选故事库卡 */}
          <Pressable
            style={styles.card}
            onPress={() => navigation.navigate('StoryLibrary')}
          >
            <LinearGradient
              colors={theme.gradients.accent}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconGlow}
            >
              <Text style={styles.cardIcon}>📚</Text>
            </LinearGradient>
            <Text style={styles.cardTitle}>精选故事库</Text>
            <Text style={styles.cardDesc}>分类浏览精选绘本故事</Text>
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
  header: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.title,
    fontWeight: '700',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
  },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.card,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.card,
  },
  iconGlow: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    ...theme.shadows.button,
  },
  cardIcon: {
    fontSize: 32,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
    marginBottom: theme.spacing.xs,
  },
  cardDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
});
