import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CaseCard } from '../../src/components/CaseCard';
import { THEME } from '../../src/constants/theme';
import { useCaseStore } from '../../src/store/useCaseStore';
import { LegalCase } from '../../src/types/case';
import {
  addDaysIsoDate,
  getTodayIsoDate,
  toBanglaDigits,
} from '../../src/utils/bangla';

type UpcomingRow =
  | { kind: 'local'; key: string; item: LegalCase }
  | {
      kind: 'public';
      key: string;
      item: LegalCase;
      ownerId: string;
      ownerName: string;
      permission: string;
    };

export default function DashboardScreen() {
  const {
    stats,
    upcomingHearings,
    upcomingPublicHearings,
    isLoading,
    refreshAll,
    error,
    resetFilters,
    setFilters,
  } = useCaseStore();

  const openCasesFromCard = async (
    preset: 'total' | 'active' | 'today' | 'week'
  ) => {
    const today = getTodayIsoDate();
    await resetFilters();

    if (preset === 'active') {
      router.push('/(tabs)/cases?preset=active');
      return;
    }

    if (preset === 'today') {
      await setFilters({
        dateFrom: today,
        dateTo: today,
        diaryScope: 'all',
      });
    } else if (preset === 'week') {
      await setFilters({
        dateFrom: today,
        dateTo: addDaysIsoDate(today, 7),
        diaryScope: 'all',
      });
    }

    router.push(
      preset === 'total'
        ? '/(tabs)/cases'
        : `/(tabs)/cases?preset=${preset}`
    );
  };

  const upcomingRows: UpcomingRow[] = (() => {
    const rows: UpcomingRow[] = [
      ...upcomingHearings.map((item) => ({
        kind: 'local' as const,
        key: `local-${item.id}`,
        item,
      })),
      ...upcomingPublicHearings.map((pub) => ({
        kind: 'public' as const,
        key: `public-${pub.caseItem.id}`,
        item: pub.caseItem,
        ownerId: pub.ownerId,
        ownerName: pub.ownerName,
        permission: pub.permission,
      })),
    ];
    rows.sort((a, b) =>
      (a.item.nextHearingDate || '').localeCompare(
        b.item.nextHearingDate || ''
      )
    );
    return rows.slice(0, 8);
  })();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={refreshAll} />
      }
    >
      {!!error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <Pressable
        style={({ pressed }) => [
          styles.quickSearchBtn,
          pressed && styles.quickSearchBtnPressed,
        ]}
        onPress={() => router.push('/(tabs)/cases?focusSearch=1')}
      >
        <View style={styles.quickSearchIconWrap}>
          <Ionicons name="search" size={20} color="#FFFFFF" />
        </View>
        <View style={styles.quickSearchCopy}>
          <Text style={styles.quickSearchTitle}>মামলা খুঁজুন</Text>
          <Text style={styles.quickSearchText}>
            নম্বর, জি আর, পক্ষ, থানা বা আদালত লিখে খুঁজুন
          </Text>
        </View>
        <View style={styles.quickSearchMicWrap}>
          <Ionicons name="mic" size={18} color={THEME.primary} />
        </View>
      </Pressable>

      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <Pressable
            style={({ pressed }) => [
              styles.statCard,
              pressed && styles.statCardPressed,
            ]}
            onPress={() => void openCasesFromCard('total')}
          >
            <Text style={styles.statNumber}>
              {toBanglaDigits(stats.totalCases)}
            </Text>
            <Text style={styles.statLabel}>মোট মামলা</Text>
            <Text style={styles.statHint}>সব দেখুন →</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.statCard,
              pressed && styles.statCardPressed,
            ]}
            onPress={() => void openCasesFromCard('active')}
          >
            <Text style={[styles.statNumber, { color: '#0369A1' }]}>
              {toBanglaDigits(stats.activeCases)}
            </Text>
            <Text style={styles.statLabel}>চলমান মামলা</Text>
            <Text style={styles.statHint}>তালিকা দেখুন →</Text>
          </Pressable>
        </View>
        <View style={styles.statsRow}>
          <Pressable
            style={({ pressed }) => [
              styles.statCard,
              pressed && styles.statCardPressed,
            ]}
            onPress={() => void openCasesFromCard('today')}
          >
            <Text style={[styles.statNumber, { color: THEME.accent }]}>
              {toBanglaDigits(stats.todayHearings)}
            </Text>
            <Text style={styles.statLabel}>আজকের শুনানি</Text>
            <Text style={styles.statHint}>তালিকা দেখুন →</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.statCard,
              pressed && styles.statCardPressed,
            ]}
            onPress={() => void openCasesFromCard('week')}
          >
            <Text style={[styles.statNumber, { color: THEME.success }]}>
              {toBanglaDigits(stats.upcomingHearings)}
            </Text>
            <Text style={styles.statLabel}>আগামী ৭ দিন</Text>
            <Text style={styles.statHint}>তালিকা দেখুন →</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          style={styles.primaryAction}
          onPress={() => router.push('/case/form')}
        >
          <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.primaryActionText}>নতুন মামলা</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryAction}
          onPress={() => router.push('/(tabs)/extract')}
        >
          <Ionicons name="scan-outline" size={20} color={THEME.primary} />
          <Text style={styles.secondaryActionText}>স্ক্যান / টেক্সট</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>আসন্ন শুনানির তালিকা</Text>
        <Pressable onPress={() => router.push('/(tabs)/cases')}>
          <Text style={styles.seeAllText}>সব দেখুন</Text>
        </Pressable>
      </View>

      {isLoading && stats.totalCases === 0 ? (
        <ActivityIndicator
          size="large"
          color={THEME.primary}
          style={{ marginTop: 24 }}
        />
      ) : upcomingRows.length > 0 ? (
        upcomingRows.map((row) =>
          row.kind === 'public' ? (
            <CaseCard
              key={row.key}
              item={row.item}
              publicOwnerName={row.ownerName}
              onPress={() =>
                router.push({
                  pathname: '/public-case/[id]',
                  params: {
                    id: row.item.id,
                    ownerId: row.ownerId,
                    permission: row.permission,
                  },
                })
              }
            />
          ) : (
            <CaseCard
              key={row.key}
              item={row.item}
              onPress={() => router.push(`/case/${row.item.id}`)}
            />
          )
        )
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons
            name="calendar-clear-outline"
            size={40}
            color={THEME.textMuted}
          />
          <Text style={styles.emptyTitle}>
            {stats.totalCases === 0
              ? 'ডায়েরিতে এখনো কোনো মামলা নেই'
              : 'সামনে কোনো নির্ধারিত শুনানি নেই'}
          </Text>
          <Text style={styles.emptySubtitle}>
            নতুন মামলা যোগ করতে নিচের বাটনে ট্যাপ করুন।
          </Text>
          {stats.totalCases === 0 && (
            <Pressable
              style={styles.seedBtn}
              onPress={() => router.push('/case/form')}
            >
              <Text style={styles.seedBtnText}>নতুন মামলা যোগ করুন</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  errorBanner: {
    backgroundColor: THEME.dangerLight,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: THEME.danger,
    fontSize: 13,
  },
  quickSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.primaryLight,
    borderWidth: 2,
    borderColor: THEME.primary,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 14,
    marginBottom: 16,
    shadowColor: THEME.primary,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  quickSearchBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  quickSearchIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickSearchCopy: {
    flex: 1,
  },
  quickSearchTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.primary,
  },
  quickSearchText: {
    marginTop: 2,
    fontSize: 12,
    color: THEME.textSecondary,
    fontWeight: '500',
  },
  quickSearchMicWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  statsGrid: {
    gap: 10,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statCardPressed: {
    opacity: 0.88,
    borderColor: THEME.primary,
    backgroundColor: THEME.primaryLight,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: THEME.primary,
  },
  statLabel: {
    fontSize: 13,
    color: THEME.textSecondary,
    marginTop: 4,
    fontWeight: '500',
  },
  statHint: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  primaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.surface,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.primary,
  },
  secondaryActionText: {
    color: THEME.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.primary,
  },
  emptyBox: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
    marginTop: 10,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: THEME.textMuted,
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 19,
  },
  seedBtn: {
    marginTop: 14,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  seedBtnText: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
