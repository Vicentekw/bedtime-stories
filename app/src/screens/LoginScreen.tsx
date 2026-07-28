import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@/config';
import { PrimaryButton, TextInputField } from '@/components/ui';
import { GradientBackground } from '@/components/GradientBackground';
import { LottieAnimation } from '@/components/LottieAnimation';
import { Card } from '@/components/Card';
import { useAuthStore } from '@/stores/auth';
import { login, register } from '@/api';
import { ApiError } from '@/utils/request';

export default function LoginScreen({ navigation }: any) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);

  const setAuth = useAuthStore((s) => s.setAuth);

  const submit = async () => {
    if (!username || !password) {
      Alert.alert('提示', '请输入用户名和密码');
      return;
    }
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await login({ username, password })
          : await register({ username, password, nickname });
      await setAuth(user);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '请求失败，请检查网络';
      Alert.alert('提示', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            {/* 头部：Lottie 月亮动画 */}
            <View style={styles.header}>
              <LottieAnimation name="moon" size={160} />
              <Text style={styles.title}>晚安故事</Text>
              <Text style={styles.subtitle}>让美好故事，伴宝贝入梦</Text>
            </View>

            {/* 表单卡 */}
            <Card style={styles.formCard} padding={theme.spacing.lg}>
              <TextInputField
                label="用户名"
                value={username}
                onChangeText={setUsername}
                placeholder="请输入用户名"
              />
              <TextInputField
                label="密码"
                value={password}
                onChangeText={setPassword}
                placeholder="请输入密码"
                secureTextEntry
              />
              {mode === 'register' ? (
                <TextInputField
                  label="昵称（可选）"
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder="宝贝家长"
                />
              ) : null}

              <PrimaryButton
                title={mode === 'login' ? '登 录' : '注 册'}
                onPress={submit}
                loading={loading}
                style={{ marginTop: 8 }}
              />

              <View style={styles.switchRow}>
                <Text style={styles.switchText}>
                  {mode === 'login' ? '还没有账号？' : '已有账号？'}
                </Text>
                <Text
                  style={styles.switchBtn}
                  onPress={() =>
                    setMode(mode === 'login' ? 'register' : 'login')
                  }
                >
                  {mode === 'login' ? '去注册' : '去登录'}
                </Text>
              </View>
            </Card>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
  },
  formCard: {
    width: '100%',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: theme.spacing.lg,
  },
  switchText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  switchBtn: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
});
