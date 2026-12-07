import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CaseCard } from '../../src/components/CaseCard';
import { THEME } from '../../src/constants/theme';
import {
  getPublicProfile,
  listPublicCases,
} from '../../src/services/supabase/diarySharingService';
import { LegalCase } from '../../src/types/case';
import { PublicProfile } from '../../src/types/sharing';
import { toBanglaDigits } from '../../src/utils/bangla';

export default function PublicDiaryCasesScreen() {
  const { ownerId } = useLocalSearchParams<{ ownerId: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!ownerId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const [profileRes, casesRes] = await Promise.all([
        getPublicProfile(ownerId),
        listPublicCases(ownerId),
      ]);

      setProfile(profileRes.profile);
      setCases(casesRes.cases);
      setMessage(
        !profileRes.success
          ? profileRes.messageBn
          : casesRes.messageBn
      );
      setLoading(false);
      setRefreshing(false);
    },
    [ownerId]
  );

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

  const title = profile?.fullName
    ? `${profile.fullName}-এর ডায়েরি`
    : 'পাবলিক ডায়েরি';

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title }} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.primary} />
        </View>
      ) : !profile ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>
            {message ?? 'ডায়েরি পাওয়া যায়নি।'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={cases}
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
            <View style={styles.headerCard}>
              <Text style={styles.ownerName}>
                {profile.fullName || 'নামহীন আইনজীবী'}
              </Text>
              <Text style={styles.ownerMeta}>{profile.email}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.publicBadge}>
                  <Text style={styles.publicBadgeText}>পাবলিক</Text>
                </View>
                <View
                  style={[
                    styles.permBadge,
                    profile.diaryPermission === 'edit' &&
                      styles.permBadgeEdit,
                  ]}
                >
                  <Text
                    style={[
                      styles.permBadgeText,
                      profile.diaryPermission === 'edit' &&
                        styles.permBadgeTextEdit,
                    ]}
                  >
                    {profile.diaryPermission === 'edit'
                      ? 'সম্পাদনাযোগ্য'
                      : 'শুধু পড়া'}
                  </Text>
                </View>
              </View>
              <Text style={styles.countText}>
                মোট মামলা: {toBanglaDigits(cases.length)} টি
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="briefcase-outline"
                size={36}
                color={THEME.textMuted}
              />
              <Text style={styles.emptyText}>
                {message ?? 'এই ডায়েরিতে কোনো মামলা নেই।'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <CaseCard
              item={item}
              onPress={() =>
                router.push({
                  pathname: '/public-case/[id]',
                  params: {
                    id: item.id,
                    ownerId: profile.id,
                    permission: profile.diaryPermission,
                  },
                })
              }
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  list: { padding: 16, paddingBottom: 40, gap: 10 },
  headerCard: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 12,
  },
  ownerName: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.text,
  },
  ownerMeta: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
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
  countText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textSecondary,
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
});
