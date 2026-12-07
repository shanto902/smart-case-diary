import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { THEME } from '../src/constants/theme';
import { isSupabaseConfigured } from '../src/services/supabase/client';
import { listPublicProfiles } from '../src/services/supabase/diarySharingService';
import { PublicProfile } from '../src/types/sharing';

export default function PublicDiariesScreen() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (!isSupabaseConfigured()) {
      setMessage('Supabase সংযুক্ত নয়।');
      setProfiles([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    const res = await listPublicProfiles();
    setProfiles(res.profiles);
    setMessage(res.messageBn);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      await load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'পাবলিক ডায়েরি' }} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              colors={[THEME.primary]}
            />
          }
          ListHeaderComponent={
            <Text style={styles.hint}>
              অন্য আইনজীবীর পাবলিক ডায়েরি এখানে দেখা যাবে। সম্পাদনার অনুমতি থাকলে
              মামলা হালনাগাদ করা যাবে।
            </Text>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="people-outline"
                size={36}
                color={THEME.textMuted}
              />
              <Text style={styles.emptyText}>
                {message ?? 'কোনো পাবলিক ডায়েরি নেই।'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() =>
                router.push(`/public-diary/${item.id}`)
              }
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(item.fullName || item.email || '?')
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.name}>
                  {item.fullName || 'নামহীন আইনজীবী'}
                </Text>
                <Text style={styles.meta}>{item.email}</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.publicBadge}>
                    <Text style={styles.publicBadgeText}>পাবলিক</Text>
                  </View>
                  <View
                    style={[
                      styles.permBadge,
                      item.diaryPermission === 'edit' && styles.permBadgeEdit,
                    ]}
                  >
                    <Text
                      style={[
                        styles.permBadgeText,
                        item.diaryPermission === 'edit' &&
                          styles.permBadgeTextEdit,
                      ]}
                    >
                      {item.diaryPermission === 'edit'
                        ? 'সম্পাদনাযোগ্য'
                        : 'শুধু পড়া'}
                    </Text>
                  </View>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={THEME.textMuted}
              />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: 40 },
  hint: {
    fontSize: 13,
    color: THEME.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: THEME.textMuted,
    textAlign: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: THEME.primary,
    fontWeight: '800',
    fontSize: 16,
  },
  cardBody: { flex: 1 },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  meta: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  publicBadge: {
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  publicBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  permBadge: {
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  permBadgeEdit: {
    backgroundColor: THEME.success + '22',
  },
  permBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  permBadgeTextEdit: {
    color: THEME.success,
  },
});
