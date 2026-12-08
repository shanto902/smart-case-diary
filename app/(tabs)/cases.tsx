import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BanglaDatePickerModal } from '../../src/components/BanglaDatePickerModal';
import { CaseCard } from '../../src/components/CaseCard';
import {
  PrintTaliConfirmPayload,
  PrintTaliModal,
} from '../../src/components/PrintTaliModal';
import { ThanaAutocomplete } from '../../src/components/ThanaAutocomplete';
import { THEME } from '../../src/constants/theme';
import { useVoiceRecognition } from '../../src/hooks/useVoiceRecognition';
import { CASE_STATUSES, CASE_TYPES } from '../../src/schemas/caseSchema';
import {
  printFilteredCases,
  PrintCaseRow,
} from '../../src/services/print/caseListPrint';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useCaseStore } from '../../src/store/useCaseStore';
import {
  CaseStatus,
  CaseType,
  DiaryScopeFilter,
  LegalCase,
} from '../../src/types/case';
import {
  formatBanglaDate,
  getTodayIsoDate,
  toBanglaDigits,
} from '../../src/utils/bangla';

type ListRow =
  | { kind: 'local'; key: string; item: LegalCase }
  | {
      kind: 'public';
      key: string;
      item: LegalCase;
      ownerId: string;
      ownerName: string;
      permission: string;
    };

export default function CasesScreen() {
  const { focusSearch, preset } = useLocalSearchParams<{
    focusSearch?: string;
    preset?: string;
  }>();
  const {
    cases,
    publicCases,
    filters,
    setFilters,
    resetFilters,
    isLoading,
    isPublicSearching,
    refreshAll,
  } = useCaseStore();
  const user = useAuthStore((s) => s.user);
  const [showFilters, setShowFilters] = useState(false);
  const [activeOnly, setActiveOnly] = useState(false);
  const [dateTarget, setDateTarget] = useState<'dateFrom' | 'dateTo' | null>(
    null
  );
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isPrinting, setIsPrinting] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printDateFrom, setPrintDateFrom] = useState(getTodayIsoDate());
  const [printDateTo, setPrintDateTo] = useState(getTodayIsoDate());
  const searchInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(
    null
  );

  useEffect(() => {
    if (focusSearch === '1') {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [focusSearch]);

  useEffect(() => {
    if (!preset) {
      setActiveOnly(false);
      return;
    }
    if (preset === 'active') {
      setActiveOnly(true);
      setShowFilters(false);
      return;
    }
    if (preset === 'today' || preset === 'week') {
      setActiveOnly(false);
      setShowFilters(true);
    }
  }, [preset]);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const {
    isListening,
    locale,
    error: voiceError,
    isVoiceModuleAvailable,
    startListening,
    stopListening,
    switchLocale,
  } = useVoiceRecognition({
    defaultLocale: 'bn-BD',
    onResult: (text) => {
      void setFilters({ query: text });
    },
  });

  const today = getTodayIsoDate();
  const isTodayFilter =
    filters.dateFrom === today && filters.dateTo === today;

  const diaryScope: DiaryScopeFilter = filters.diaryScope ?? 'all';

  const hasActiveFilter =
    (filters.caseType && filters.caseType !== 'সকল') ||
    (filters.status && filters.status !== 'সকল') ||
    Boolean(filters.policeStation) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    diaryScope !== 'all' ||
    activeOnly;

  const presetBannerText =
    preset === 'active'
      ? 'ড্যাশবোর্ড: চলমান মামলার তালিকা'
      : preset === 'today'
        ? 'ড্যাশবোর্ড: আজকের শুনানি'
        : preset === 'week'
          ? 'ড্যাশবোর্ড: আগামী ৭ দিনের শুনানি'
          : null;

  const listData: ListRow[] = (() => {
    const rows: ListRow[] = [];
    const includeMine = diaryScope === 'all' || diaryScope === 'mine';
    const includePublic = diaryScope === 'all' || diaryScope === 'public';
    const isDisposed = (status: string) =>
      status === 'রায়' || status === 'নিষ্পত্তি';

    if (includeMine) {
      for (const item of cases) {
        if (activeOnly && isDisposed(item.status)) continue;
        rows.push({ kind: 'local', key: `local-${item.id}`, item });
      }
    }
    if (includePublic) {
      for (const pub of publicCases) {
        if (activeOnly && isDisposed(pub.caseItem.status)) continue;
        rows.push({
          kind: 'public',
          key: `public-${pub.caseItem.id}`,
          item: pub.caseItem,
          ownerId: pub.ownerId,
          ownerName: pub.ownerName,
          permission: pub.permission,
        });
      }
    }

    const hasDateSort =
      Boolean(filters.dateFrom?.trim() || filters.dateTo?.trim()) ||
      preset === 'today' ||
      preset === 'week';

    rows.sort((a, b) => {
      if (hasDateSort) {
        const aDate = a.item.nextHearingDate || '9999-99-99';
        const bDate = b.item.nextHearingDate || '9999-99-99';
        if (aDate !== bDate) return aDate.localeCompare(bDate);
      }
      const aTime = a.item.updatedAt || a.item.createdAt || '';
      const bTime = b.item.updatedAt || b.item.createdAt || '';
      return bTime.localeCompare(aTime);
    });

    return rows;
  })();

  const totalFound = listData.length;

  const handleToggleVoiceSearch = async () => {
    if (isListening) {
      stopListening();
      return;
    }
    await startListening(locale);
  };

  const buildPrintSourceRows = (): PrintCaseRow[] => {
    const rows: PrintCaseRow[] = [];
    const includeMine = diaryScope === 'all' || diaryScope === 'mine';
    const includePublic = diaryScope === 'all' || diaryScope === 'public';

    if (includeMine) {
      for (const item of cases) {
        rows.push({ item, source: 'local' });
      }
    }
    if (includePublic) {
      for (const pub of publicCases) {
        rows.push({
          item: pub.caseItem,
          source: 'public',
          ownerName: pub.ownerName,
        });
      }
    }
    return rows;
  };

  const filterRowsByHearingDate = (
    rows: PrintCaseRow[],
    dateFrom: string,
    dateTo: string
  ): PrintCaseRow[] => {
    const from = dateFrom.trim();
    const to = dateTo.trim();
    return rows.filter((row) => {
      const hearing = row.item.nextHearingDate?.trim() || '';
      if (!hearing) return false;
      if (from && hearing < from) return false;
      if (to && hearing > to) return false;
      return true;
    });
  };

  const printMatchCount = filterRowsByHearingDate(
    buildPrintSourceRows(),
    printDateFrom,
    printDateTo
  ).length;

  const openPrintModal = () => {
    const t = getTodayIsoDate();
    setPrintDateFrom(t);
    setPrintDateTo(t);
    setShowPrintModal(true);
  };

  const handlePrintDatesChange = useCallback(
    (dateFrom: string, dateTo: string) => {
      setPrintDateFrom(dateFrom);
      setPrintDateTo(dateTo);
    },
    []
  );

  const handlePrintConfirm = async (payload: PrintTaliConfirmPayload) => {
    if (isPrinting) return;

    const rows = filterRowsByHearingDate(
      buildPrintSourceRows(),
      payload.dateFrom,
      payload.dateTo
    );

    if (rows.length === 0) {
      Alert.alert(
        'প্রিন্ট করা যায়নি',
        'নির্বাচিত তারিখে কোনো শুনানির মামলা নেই।'
      );
      return;
    }

    const printedByName =
      String(user?.user_metadata?.full_name ?? '').trim() ||
      user?.email ||
      'অজানা ব্যবহারকারী';

    setIsPrinting(true);
    try {
      await printFilteredCases({
        rows,
        filters: {
          diaryScope,
          dateFrom: payload.dateFrom,
          dateTo: payload.dateTo,
        },
        printedByName,
        printedByEmail: user?.email ?? undefined,
        columns: payload.columns,
      });
      setShowPrintModal(false);
    } catch (err) {
      Alert.alert(
        'প্রিন্ট ব্যর্থ',
        err instanceof Error ? err.message : 'প্রিন্ট শুরু করা যায়নি।'
      );
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Quick Filter Pills at Top */}
      <View style={styles.quickBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(
            [
              { id: 'all', label: 'সকল' },
              { id: 'mine', label: 'আমার' },
              { id: 'public', label: 'পাবলিক' },
            ] as { id: DiaryScopeFilter; label: string }[]
          ).map((scope) => {
            const active = diaryScope === scope.id;
            return (
              <Pressable
                key={scope.id}
                style={[styles.quickChip, active && styles.quickChipActive]}
                onPress={() => setFilters({ diaryScope: scope.id })}
              >
                <Text
                  style={[
                    styles.quickChipText,
                    active && styles.quickChipTextActive,
                  ]}
                >
                  {scope.label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            style={[
              styles.quickChip,
              isTodayFilter && styles.quickChipActive,
            ]}
            onPress={() =>
              isTodayFilter
                ? setFilters({ dateFrom: '', dateTo: '' })
                : setFilters({ dateFrom: today, dateTo: today })
            }
          >
            <Text
              style={[
                styles.quickChipText,
                isTodayFilter && styles.quickChipTextActive,
              ]}
            >
              আজকের শুনানি
            </Text>
          </Pressable>

          {(['তদন্ত', 'সমন', 'ওয়ারেন্ট', 'চার্জ', 'সাক্ষী', 'রায়'] as CaseStatus[]).map(
            (st) => {
              const active = filters.status === st;
              return (
                <Pressable
                  key={st}
                  style={[styles.quickChip, active && styles.quickChipActive]}
                  onPress={() =>
                    setFilters({ status: active ? 'সকল' : st })
                  }
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      active && styles.quickChipTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </Pressable>
              );
            }
          )}
        </ScrollView>
      </View>

      {!!presetBannerText && (
        <View style={styles.presetBanner}>
          <Ionicons name="grid-outline" size={14} color={THEME.primary} />
          <Text style={styles.presetBannerText}>{presetBannerText}</Text>
        </View>
      )}

      <View style={styles.countRow}>
        <Text style={styles.countText}>
          পাওয়া গেছে: {toBanglaDigits(totalFound)} টি
          {isPublicSearching ? ' • পাবলিক লোড...' : ''}
        </Text>
        <View style={styles.countActions}>
          <Pressable
            style={[styles.printBtn, isPrinting && { opacity: 0.6 }]}
            disabled={isPrinting}
            onPress={openPrintModal}
          >
            <Ionicons name="print-outline" size={15} color="#FFFFFF" />
            <Text style={styles.printBtnText}>প্রিন্ট</Text>
          </Pressable>
          {(hasActiveFilter || !!filters.query) && (
            <Pressable
              onPress={() => {
                setActiveOnly(false);
                void resetFilters();
              }}
            >
              <Text style={styles.clearAllText}>সব মুছুন</Text>
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={listData}
        keyExtractor={(row) => row.key}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshing={isLoading}
        onRefresh={refreshAll}
        renderItem={({ item: row }) => {
          if (row.kind === 'public') {
            return (
              <CaseCard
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
            );
          }
          return (
            <CaseCard
              item={row.item}
              onPress={() => router.push(`/case/${row.item.id}`)}
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons
              name="folder-open-outline"
              size={42}
              color={THEME.textMuted}
            />
            <Text style={styles.emptyText}>
              {isPublicSearching || isLoading
                ? 'লোড হচ্ছে...'
                : 'কোনো মামলা পাওয়া যায়নি'}
            </Text>
          </View>
        }
      />

      {/* Expandable Filter Panel above Bottom Dock */}
      {showFilters && (
        <View style={styles.filterPanel}>
          <Text style={styles.filterLabel}>মামলার ধরন</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
          >
            {(['সকল', ...CASE_TYPES] as Array<CaseType | 'সকল'>).map((t) => {
              const active = (filters.caseType ?? 'সকল') === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setFilters({ caseType: t })}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.filterLabel}>মামলার অবস্থা</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
          >
            {(['সকল', ...CASE_STATUSES] as Array<CaseStatus | 'সকল'>).map(
              (s) => {
                const active = (filters.status ?? 'সকল') === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setFilters({ status: s })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {s}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </ScrollView>

          <View style={styles.filterInputRow}>
            <View style={{ flex: 1 }}>
              <ThanaAutocomplete
                compact
                placeholder="থানার নাম নির্বাচন বা লিখুন"
                value={filters.policeStation ?? ''}
                onChangeText={(text) => setFilters({ policeStation: text })}
              />
            </View>
          </View>

          <View style={styles.filterInputRow}>
            <Pressable
              style={[styles.dateFilterBtn, { flex: 1 }]}
              onPress={() => setDateTarget('dateFrom')}
            >
              <Ionicons
                name="calendar-outline"
                size={14}
                color={THEME.primary}
              />
              <Text style={styles.dateFilterText} numberOfLines={1}>
                {filters.dateFrom
                  ? formatBanglaDate(filters.dateFrom)
                  : 'শুরুর তারিখ'}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.dateFilterBtn, { flex: 1 }]}
              onPress={() => setDateTarget('dateTo')}
            >
              <Ionicons
                name="calendar-outline"
                size={14}
                color={THEME.primary}
              />
              <Text style={styles.dateFilterText} numberOfLines={1}>
                {filters.dateTo
                  ? formatBanglaDate(filters.dateTo)
                  : 'শেষের তারিখ'}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {isListening && (
        <View style={styles.listeningBar}>
          <Ionicons name="radio-button-on" size={14} color={THEME.danger} />
          <Text style={styles.listeningText}>
            শুনছি ({locale === 'bn-BD' ? 'বাংলা' : 'English'})... কথা বলুন
          </Text>
          <Pressable
            style={styles.langPill}
            onPress={() => switchLocale(locale === 'bn-BD' ? 'en-US' : 'bn-BD')}
          >
            <Text style={styles.langPillText}>
              {locale === 'bn-BD' ? 'EN এ পরিবর্তন' : 'বাংলায় পরিবর্তন'}
            </Text>
          </Pressable>
        </View>
      )}

      {!!voiceError && (
        <View style={styles.voiceErrorBar}>
          <Text style={styles.voiceErrorText}>{voiceError}</Text>
        </View>
      )}

      {/* Thumb-Friendly Bottom Search & Action Dock */}
      <View
        style={[
          styles.bottomDock,
          keyboardHeight > 0 && { marginBottom: keyboardHeight + 21 },
        ]}
      >
        <View style={styles.searchInputWrap}>
          <Ionicons name="search" size={18} color={THEME.textMuted} />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="মামলা নং, পক্ষ, থানা বা ধারা খুঁজুন..."
            placeholderTextColor={THEME.textMuted}
            value={filters.query ?? ''}
            onChangeText={(text) => setFilters({ query: text })}
          />
          {!!filters.query && (
            <Pressable onPress={() => setFilters({ query: '' })} hitSlop={6}>
              <Ionicons name="close-circle" size={18} color={THEME.textMuted} />
            </Pressable>
          )}
          <Pressable
            onPress={handleToggleVoiceSearch}
            hitSlop={6}
            style={[
              styles.voiceIconBtn,
              isListening && styles.voiceIconBtnActive,
            ]}
          >
            <Ionicons
              name={isListening ? 'stop-circle' : 'mic-outline'}
              size={20}
              color={
                isListening
                  ? '#FFFFFF'
                  : isVoiceModuleAvailable
                    ? THEME.primary
                    : THEME.textMuted
              }
            />
          </Pressable>
        </View>

        <Pressable
          style={[
            styles.filterToggleBtn,
            (showFilters || hasActiveFilter) && styles.filterToggleBtnActive,
          ]}
          onPress={() => setShowFilters((prev) => !prev)}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={showFilters || hasActiveFilter ? '#FFFFFF' : THEME.primary}
          />
        </Pressable>

        <Pressable
          style={styles.addBtn}
          onPress={() => router.push('/case/form')}
        >
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </Pressable>
      </View>

      <BanglaDatePickerModal
        visible={dateTarget !== null}
        title={
          dateTarget === 'dateFrom'
            ? 'শুনানি শুরুর তারিখ'
            : 'শুনানি শেষের তারিখ'
        }
        value={
          dateTarget === 'dateFrom'
            ? (filters.dateFrom ?? '')
            : (filters.dateTo ?? '')
        }
        onSelect={(iso) => {
          if (dateTarget) {
            void setFilters({ [dateTarget]: iso });
          }
        }}
        onClose={() => setDateTarget(null)}
      />

      <PrintTaliModal
        visible={showPrintModal}
        printing={isPrinting}
        matchCount={printMatchCount}
        onDatesChange={handlePrintDatesChange}
        onClose={() => {
          if (!isPrinting) setShowPrintModal(false);
        }}
        onConfirm={(payload) => {
          void handlePrintConfirm(payload);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  quickBar: {
    backgroundColor: THEME.surface,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: THEME.surfaceAlt,
    marginRight: 8,
  },
  quickChipActive: {
    backgroundColor: THEME.primary,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  quickChipTextActive: {
    color: '#FFFFFF',
  },
  presetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 2,
    backgroundColor: THEME.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  presetBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
  },
  countActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  printBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.danger,
  },
  listContent: {
    padding: 14,
    paddingBottom: 20,
  },
  emptyWrap: {
    alignItems: 'center',
    marginTop: 48,
  },
  emptyText: {
    fontSize: 15,
    color: THEME.textMuted,
    marginTop: 10,
  },
  filterPanel: {
    backgroundColor: THEME.surface,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginBottom: 6,
    marginTop: 4,
  },
  chipScroll: {
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: THEME.surfaceAlt,
    marginRight: 6,
  },
  chipActive: {
    backgroundColor: THEME.primary,
  },
  chipText: {
    fontSize: 12,
    color: THEME.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  filterInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  dateFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  dateFilterText: {
    fontSize: 12,
    color: THEME.text,
    fontWeight: '600',
    flex: 1,
  },
  listeningBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.dangerLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  listeningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: THEME.danger,
  },
  langPill: {
    backgroundColor: THEME.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  voiceErrorBar: {
    backgroundColor: THEME.warningLight,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  voiceErrorText: {
    fontSize: 12,
    color: '#78350F',
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 12,
    paddingLeft: 10,
    paddingRight: 6,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: THEME.text,
  },
  voiceIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceIconBtnActive: {
    backgroundColor: THEME.danger,
  },
  filterToggleBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surface,
  },
  filterToggleBtnActive: {
    backgroundColor: THEME.primary,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
