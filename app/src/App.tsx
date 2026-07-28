import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, StyleSheet, Pressable, PressableProps } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '@/config';
import { useAuthStore } from '@/stores/auth';
import { useChildStore } from '@/stores/child';

import LoginScreen from '@/screens/LoginScreen';
import HomeScreen from '@/screens/HomeScreen';
import GenerateScreen from '@/screens/GenerateScreen';
import StoryDetailScreen from '@/screens/StoryDetailScreen';
import StoryLibraryScreen from '@/screens/StoryLibraryScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import ChildrenScreen from '@/screens/ChildrenScreen';
import FavoritesScreen from '@/screens/FavoritesScreen';
import HistoryScreen from '@/screens/HistoryScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * 自定义 tab 按钮：用 Pressable 替代默认的 PlatformPressable，
 * 关键是 android_ripple 用浅紫，避免亮色主题下默认深色 ripple 看起来像黑影。
 */
function TabBarButton(props: PressableProps) {
  return (
    <Pressable
      {...props}
      android_ripple={{ color: 'rgba(155,93,229,0.12)', borderless: true, radius: 60 }}
    />
  );
}

/** 底部 Tab：首页 / 生成 / 我的 */
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.backgroundSoft,
          borderTopColor: theme.colors.cardBorder,
          borderTopWidth: 1,
          // 显式清掉 bottom-tabs 默认的 elevation:8 / 阴影，避免亮色主题下大灰影
          elevation: 0,
          shadowColor: 'transparent',
          shadowOpacity: 0,
          shadowRadius: 0,
          shadowOffset: { width: 0, height: 0 },
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        // 自定义按钮：浅紫 ripple 替代默认深色 ripple
        tabBarButton: TabBarButton,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: '首页',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="GenerateTab"
        component={GenerateScreen}
        options={{
          title: '生成',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="sparkles" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: '我的',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateChild = useChildStore((s) => s.hydrate);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    hydrate()
      .then(() => hydrateChild())
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: theme.colors.backgroundSoft },
            headerTintColor: theme.colors.text,
            headerTitleStyle: { fontWeight: '700' },
          }}
        >
          {isAuthenticated ? (
            <>
              <Stack.Screen
                name="Main"
                component={MainTabs}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="StoryDetail"
                component={StoryDetailScreen}
                options={{ title: '故事详情' }}
              />
              <Stack.Screen
                name="StoryLibrary"
                component={StoryLibraryScreen}
                options={{ title: '故事库' }}
              />
              <Stack.Screen
                name="Children"
                component={ChildrenScreen}
                options={{ title: '宝贝档案' }}
              />
              <Stack.Screen
                name="Favorites"
                component={FavoritesScreen}
                options={{ title: '我的收藏' }}
              />
              <Stack.Screen
                name="History"
                component={HistoryScreen}
                options={{ title: '收听历史' }}
              />
            </>
          ) : (
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
