import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/config';
import { PrimaryButton, TextInputField } from '@/components/ui';
import { GradientBackground } from '@/components/GradientBackground';
import { Tag } from '@/components/Tag';
import { EmptyState } from '@/components/EmptyState';
import { getChildren, createChild, updateChild, deleteChild } from '@/api';
import { useChildStore } from '@/stores/child';
import { ApiError } from '@/utils/request';
import type { ChildProfile, ChildProfileRequest } from '@/types';

const GENDERS = [
  { label: '男孩', value: '男' },
  { label: '女孩', value: '女' },
];

/** 默认头像 emoji（按性别/年龄） */
function avatarEmoji(profile?: ChildProfile): string {
  if (profile?.avatar) return profile.avatar;
  if (profile?.gender === '男') return '👦';
  if (profile?.gender === '女') return '👧';
  return '👶';
}

export default function ChildrenScreen() {
  const [list, setList] = useState<ChildProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // 编辑/新建弹窗
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<ChildProfile | null>(null);
  const [form, setForm] = useState<ChildProfileRequest>({ name: '', age: undefined, gender: undefined, interests: '' });
  const [saving, setSaving] = useState(false);

  const { load: reloadStore, select, selectedId } = useChildStore();

  const load = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await getChildren();
      setList(data);
      await reloadStore();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '加载失败';
      Alert.alert('提示', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [reloadStore]);

  useEffect(() => {
    load(true);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', age: undefined, gender: undefined, interests: '' });
    setModalVisible(true);
  };

  const openEdit = (profile: ChildProfile) => {
    setEditing(profile);
    setForm({
      name: profile.name,
      age: profile.age,
      gender: profile.gender,
      interests: profile.interests ?? '',
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      Alert.alert('提示', '请填写孩子昵称');
      return;
    }
    setSaving(true);
    try {
      const payload: ChildProfileRequest = {
        name: form.name.trim(),
        age: form.age,
        gender: form.gender,
        interests: form.interests?.trim() || undefined,
      };
      if (editing) {
        await updateChild(editing.id, payload);
      } else {
        await createChild(payload);
      }
      setModalVisible(false);
      load(true);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '保存失败';
      Alert.alert('提示', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (profile: ChildProfile) => {
    Alert.alert('删除档案', `确定删除「${profile.name}」吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteChild(profile.id);
            if (selectedId === profile.id) {
              await select(null);
            }
            load(true);
          } catch (e) {
            const msg = e instanceof ApiError ? e.message : '删除失败';
            Alert.alert('提示', msg);
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: ChildProfile }) => {
    const isSelected = selectedId === item.id;
    return (
      <View style={styles.card}>
        <Pressable
          style={styles.cardMain}
          onPress={() => select(isSelected ? null : item.id)}
        >
          <Text style={styles.avatar}>{avatarEmoji(item)}</Text>
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{item.name}</Text>
              {isSelected ? <Tag label="已选" variant="accent" /> : null}
            </View>
            <Text style={styles.meta}>
              {[item.age ? `${item.age}岁` : null, item.gender].filter(Boolean).join(' · ') || '未填写'}
            </Text>
            {item.interests ? (
              <Text style={styles.interests} numberOfLines={1}>
                喜欢：{item.interests}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <View style={styles.cardActions}>
          <Pressable style={styles.iconBtn} onPress={() => openEdit(item)}>
            <Ionicons name="create-outline" size={20} color={theme.colors.textSecondary} />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => handleDelete(item)}>
            <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.header}>
        <Text style={styles.hint}>
          选中档案后，生成故事时会根据宝贝的年龄和喜好个性化创作。
        </Text>
        <PrimaryButton title="+ 添加宝贝" onPress={openCreate} />
      </View>

      <FlatList
        data={list}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.accent} />
        }
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              animation="empty"
              title="还没有添加宝贝档案"
              hint='点击上方"添加宝贝"开始'
            />
          ) : null
        }
        ListFooterComponent={
          loading ? <ActivityIndicator color={theme.colors.accent} style={{ padding: 16 }} /> : null
        }
      />

      {/* 新建/编辑弹窗 */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editing ? '编辑宝贝档案' : '添加宝贝档案'}</Text>

            <TextInputField
              label="昵称"
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder="如：小宝、甜甜"
            />

            <TextInputField
              label="年龄"
              value={form.age !== undefined ? String(form.age) : ''}
              onChangeText={(v) => setForm((f) => ({ ...f, age: v === '' ? undefined : Number(v) }))}
              placeholder="如：5"
              keyboardType="numeric"
            />

            <Text style={styles.fieldLabel}>性别</Text>
            <View style={styles.genderRow}>
              {GENDERS.map((g) => (
                <Pressable
                  key={g.value}
                  style={[
                    styles.genderBtn,
                    form.gender === g.value && styles.genderBtnActive,
                  ]}
                  onPress={() => setForm((f) => ({ ...f, gender: g.value }))}
                >
                  <Text
                    style={[
                      styles.genderText,
                      form.gender === g.value && styles.genderTextActive,
                    ]}
                  >
                    {g.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInputField
              label="喜好（逗号分隔）"
              value={form.interests ?? ''}
              onChangeText={(v) => setForm((f) => ({ ...f, interests: v }))}
              placeholder="如：恐龙、汽车、公主"
            />

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalBtnText}>取消</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnSave, saving && styles.modalBtnDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={[styles.modalBtnText, styles.modalBtnTextSave]}>保存</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
    gap: theme.spacing.sm,
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
  listContent: {
    padding: theme.spacing.md,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.cardBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    marginBottom: theme.spacing.md,
    padding: theme.spacing.md,
    alignItems: 'center',
    ...theme.shadows.card,
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    fontSize: 36,
    marginRight: theme.spacing.md,
  },
  cardInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  meta: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  interests: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  iconBtn: {
    padding: theme.spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    backgroundColor: theme.colors.cardSolid,
    borderRadius: theme.radius.card,
    padding: theme.spacing.lg,
    ...theme.shadows.card,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
    textAlign: 'center',
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  genderRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  genderBtn: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.card,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  genderBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  genderText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
  },
  genderTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
  },
  modalBtnCancel: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  modalBtnSave: {
    backgroundColor: theme.colors.primary,
  },
  modalBtnDisabled: {
    opacity: 0.5,
  },
  modalBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  modalBtnTextSave: {
    color: '#FFFFFF',
  },
});
