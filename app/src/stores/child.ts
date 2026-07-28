import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import type { ChildProfile } from '@/types';
import { getChildren } from '@/api';

interface ChildState {
  /** 当前用户的全部儿童档案 */
  children: ChildProfile[];
  /** 当前选中的档案 ID（用于生成故事时个性化，null 表示不指定） */
  selectedId: number | null;
  /** 是否已从后端加载过 */
  loaded: boolean;
  /** 从后端加载档案列表 */
  load: () => Promise<void>;
  /** 选中某个档案（持久化到 SecureStore） */
  select: (id: number | null) => Promise<void>;
  /** 清空（退出登录时调用） */
  clear: () => Promise<void>;
  /** 从 SecureStore 恢复选中状态（App 启动时调用） */
  hydrate: () => Promise<void>;
}

const SELECTED_KEY = 'bedtime_selected_child';

export const useChildStore = create<ChildState>((set, get) => ({
  children: [],
  selectedId: null,
  loaded: false,

  load: async () => {
    try {
      const children = await getChildren();
      set({ children, loaded: true });
      // 若已选中的档案被删除，则清空选中
      const { selectedId } = get();
      if (selectedId !== null && !children.some((c) => c.id === selectedId)) {
        await get().select(null);
      }
    } catch {
      set({ loaded: true });
    }
  },

  select: async (id) => {
    set({ selectedId: id });
    try {
      if (id === null) {
        await SecureStore.deleteItemAsync(SELECTED_KEY);
      } else {
        await SecureStore.setItemAsync(SELECTED_KEY, String(id));
      }
    } catch {
      // 忽略持久化错误
    }
  },

  clear: async () => {
    set({ children: [], selectedId: null, loaded: false });
    try {
      await SecureStore.deleteItemAsync(SELECTED_KEY);
    } catch {
      // 忽略
    }
  },

  hydrate: async () => {
    try {
      const id = await SecureStore.getItemAsync(SELECTED_KEY);
      if (id !== null && id !== '') {
        set({ selectedId: Number(id) });
      }
    } catch {
      // 忽略
    }
  },
}));

/** 获取当前选中的档案对象（便于 UI 显示名字） */
export function useSelectedChild(): ChildProfile | null {
  const { children, selectedId } = useChildStore();
  if (selectedId === null) return null;
  return children.find((c) => c.id === selectedId) ?? null;
}
