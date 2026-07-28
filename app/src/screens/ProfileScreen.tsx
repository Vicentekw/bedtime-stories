import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '@/config';
import { useAuthStore } from '@/stores/auth';
import { useChildStore, useSelectedChild } from '@/stores/child';
import { GradientBackground } from '@/components/GradientBackground';

export default function ProfileScreen({ navigation }: any) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const selectedChild = useSelectedChild();
  const { load: loadChildren, loaded } = useChildStore();

  // 进入"我的"页时加载档案（用于显示当前选中的宝贝名）
  useEffect(() => {
    if (!loaded) loadChildren();
  }, [loaded, loadChildren]);

  const handleLogout = () => {
    Alert.alert('退出登录', '确定要退出吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '确定',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <LinearGradient colors={theme.gradients.primary} style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.nickname || user?.username || '?').charAt(0)}
            </Text>
          </LinearGradient>
          <Text style={styles.nickname}>
            {user?.nickname || user?.username}
          </Text>
          <Text style={styles.username}>@{user?.username}</Text>
        </View>

        <View style={styles.menu}>
          <MenuItem
            icon="👶"
            title="宝贝档案"
            rightText={selectedChild ? selectedChild.name : '未选择'}
            onPress={() => navigation.navigate('Children')}
          />
          <MenuItem
            icon="❤️"
            title="我的收藏"
            onPress={() => navigation.navigate('Favorites')}
          />
          <MenuItem
            icon="🕘"
            title="收听历史"
            onPress={() => navigation.navigate('History')}
          />
          <MenuItem
            icon="⚙️"
            title="设置"
            soon
          />
        </View>

        <Pressable style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>退出登录</Text>
        </Pressable>
      </SafeAreaView>
    </GradientBackground>
  );
}

function MenuItem({
  icon,
  title,
  soon,
  rightText,
  onPress,
}: {
  icon: string;
  title: string;
  soon?: boolean;
  rightText?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={styles.menuItem}
      onPress={onPress ?? (soon ? () => Alert.alert('敬请期待', '该功能正在开发中~') : undefined)}
    >
      <Text style={styles.menuIcon}>{icon}</Text>
      <Text style={styles.menuTitle}>{title}</Text>
      {rightText ? <Text style={styles.rightText}>{rightText}</Text> : null}
      {soon ? <Text style={styles.soonTag}>即将上线</Text> : (
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  header: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
    ...theme.shadows.button,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '700',
  },
  nickname: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
  },
  username: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: 4,
  },
  menu: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.card,
    overflow: 'hidden',
    marginTop: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.card,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  menuIcon: {
    fontSize: 22,
    marginRight: theme.spacing.md,
  },
  menuTitle: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  rightText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginRight: theme.spacing.sm,
  },
  soonTag: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  logoutBtn: {
    marginTop: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    alignItems: 'center',
  },
  logoutText: {
    color: theme.colors.danger,
    fontSize: theme.fontSize.md,
  },
});
