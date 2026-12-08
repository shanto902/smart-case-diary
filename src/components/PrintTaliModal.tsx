import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';
import {
  getSavedPrintColumns,
  savePrintColumns,
} from '../db/printPreferencesRepository';
import {
  createDefaultPrintColumns,
  PRINT_COLUMN_DEFS,
  PrintColumnId,
  PrintColumnSelection,
} from '../services/print/caseListPrint';
import { formatBanglaDate, getTodayIsoDate } from '../utils/bangla';
import { BanglaDatePickerModal } from './BanglaDatePickerModal';

export type PrintDateMode = 'single' | 'range';

export interface PrintTaliConfirmPayload {
  mode: PrintDateMode;
  dateFrom: string;
  dateTo: string;
  columns: PrintColumnSelection;
}

interface PrintTaliModalProps {
  visible: boolean;
  printing?: boolean;
  matchCount: number;
  onDatesChange: (dateFrom: string, dateTo: string) => void;
  onClose: () => void;
  onConfirm: (payload: PrintTaliConfirmPayload) => void;
}

export function PrintTaliModal({
  visible,
  printing = false,
  matchCount,
  onDatesChange,
  onClose,
  onConfirm,
}: PrintTaliModalProps) {
  const today = getTodayIsoDate();
  const [mode, setMode] = useState<PrintDateMode>('single');
  const [singleDate, setSingleDate] = useState(today);
  const [rangeFrom, setRangeFrom] = useState(today);
  const [rangeTo, setRangeTo] = useState(today);
  const [columns, setColumns] = useState<PrintColumnSelection>(
    createDefaultPrintColumns()
  );
  const [dateTarget, setDateTarget] = useState<
    'single' | 'from' | 'to' | null
  >(null);
  const [savingColumns, setSavingColumns] = useState(false);
  const [columnsLoaded, setColumnsLoaded] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const t = getTodayIsoDate();
    setMode('single');
    setSingleDate(t);
    setRangeFrom(t);
    setRangeTo(t);
    setDateTarget(null);
    setColumnsLoaded(false);
    onDatesChange(t, t);

    let cancelled = false;
    void Promise.resolve().then(async () => {
      const saved = await getSavedPrintColumns();
      if (cancelled) return;
      setColumns(saved);
      setColumnsLoaded(true);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when opened
  }, [visible]);

  const resolvedDates = useMemo(() => {
    if (mode === 'single') {
      return { dateFrom: singleDate, dateTo: singleDate };
    }
    const from = rangeFrom;
    const to = rangeTo;
    if (from && to && from > to) {
      return { dateFrom: to, dateTo: from };
    }
    return { dateFrom: from, dateTo: to };
  }, [mode, singleDate, rangeFrom, rangeTo]);

  useEffect(() => {
    if (!visible) return;
    onDatesChange(resolvedDates.dateFrom, resolvedDates.dateTo);
  }, [visible, resolvedDates.dateFrom, resolvedDates.dateTo, onDatesChange]);

  const selectedCount = PRINT_COLUMN_DEFS.filter((c) => columns[c.id]).length;
  const canPrint =
    Boolean(resolvedDates.dateFrom && resolvedDates.dateTo) &&
    selectedCount > 0 &&
    matchCount > 0;

  const toggle = (id: PrintColumnId) => {
    const def = PRINT_COLUMN_DEFS.find((c) => c.id === id);
    if (def?.required && columns[id]) return;
    setColumns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const selectAll = () => setColumns(createDefaultPrintColumns());
  const selectMinimal = () => {
    const next = createDefaultPrintColumns();
    const keep = new Set<PrintColumnId>([
      'serial',
      'caseNumber',
      'caseYear',
      'grNumber',
      'partyName',
      'oppositePartyName',
      'nextHearing',
      'clientPhone',
    ]);
    for (const col of PRINT_COLUMN_DEFS) {
      next[col.id] = keep.has(col.id);
    }
    setColumns(next);
  };

  const handleSaveColumns = async () => {
    if (savingColumns) return;
    setSavingColumns(true);
    try {
      await savePrintColumns(columns);
      Alert.alert('সেভ হয়েছে', 'প্রিন্ট কলাম তালিকা লোকাল ডাটাবেসে সংরক্ষিত হয়েছে।');
    } catch (err) {
      Alert.alert(
        'সেভ ব্যর্থ',
        err instanceof Error ? err.message : 'কলাম সেভ করা যায়নি।'
      );
    } finally {
      setSavingColumns(false);
    }
  };

  const handlePrint = async () => {
    try {
      await savePrintColumns(columns);
    } catch {
      // print can continue even if preference save fails
    }
    onConfirm({
      mode,
      dateFrom: resolvedDates.dateFrom,
      dateTo: resolvedDates.dateTo,
      columns,
    });
  };

  const setModeAndSync = (next: PrintDateMode) => {
    setMode(next);
    if (next === 'single') {
      onDatesChange(singleDate, singleDate);
    } else {
      onDatesChange(rangeFrom, rangeTo);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={printing ? undefined : onClose}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={styles.backdropTap}
            onPress={printing ? undefined : onClose}
          />
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.title}>তারিখ অনুসারে প্রিন্ট</Text>
            <Text style={styles.subtitle}>
              লিস্ট ফিল্টার আলাদা। এখানে একদিন বা তারিখ পরিসর বেছে তালি খাতা
              প্রিন্ট করুন।
            </Text>

            <View style={styles.modeRow}>
              <Pressable
                style={[
                  styles.modeChip,
                  mode === 'single' && styles.modeChipActive,
                ]}
                onPress={() => setModeAndSync('single')}
              >
                <Ionicons
                  name="calendar-outline"
                  size={16}
                  color={mode === 'single' ? '#FFFFFF' : THEME.primary}
                />
                <Text
                  style={[
                    styles.modeChipText,
                    mode === 'single' && styles.modeChipTextActive,
                  ]}
                >
                  একদিন
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modeChip,
                  mode === 'range' && styles.modeChipActive,
                ]}
                onPress={() => setModeAndSync('range')}
              >
                <Ionicons
                  name="calendar"
                  size={16}
                  color={mode === 'range' ? '#FFFFFF' : THEME.primary}
                />
                <Text
                  style={[
                    styles.modeChipText,
                    mode === 'range' && styles.modeChipTextActive,
                  ]}
                >
                  তারিখ পরিসর
                </Text>
              </Pressable>
            </View>

            {mode === 'single' ? (
              <Pressable
                style={styles.dateBtn}
                onPress={() => setDateTarget('single')}
              >
                <Text style={styles.dateLabel}>শুনানির তারিখ</Text>
                <Text style={styles.dateValue}>
                  {singleDate ? formatBanglaDate(singleDate) : 'তারিখ বাছুন'}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.rangeRow}>
                <Pressable
                  style={[styles.dateBtn, { flex: 1 }]}
                  onPress={() => setDateTarget('from')}
                >
                  <Text style={styles.dateLabel}>শুরু</Text>
                  <Text style={styles.dateValue}>
                    {rangeFrom ? formatBanglaDate(rangeFrom) : 'তারিখ'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.dateBtn, { flex: 1 }]}
                  onPress={() => setDateTarget('to')}
                >
                  <Text style={styles.dateLabel}>শেষ</Text>
                  <Text style={styles.dateValue}>
                    {rangeTo ? formatBanglaDate(rangeTo) : 'তারিখ'}
                  </Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.matchText}>
              মিল পাওয়া মামলা: {matchCount} টি
            </Text>

            <View style={styles.quickRow}>
              <Pressable style={styles.quickBtn} onPress={selectAll}>
                <Text style={styles.quickBtnText}>সব কলাম</Text>
              </Pressable>
              <Pressable style={styles.quickBtnOutline} onPress={selectMinimal}>
                <Text style={styles.quickBtnOutlineText}>প্রয়োজনীয়গুলো</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.saveColsBtn,
                  (savingColumns || !columnsLoaded) && { opacity: 0.6 },
                ]}
                disabled={savingColumns || !columnsLoaded}
                onPress={() => void handleSaveColumns()}
              >
                <Ionicons name="save-outline" size={14} color={THEME.primary} />
                <Text style={styles.saveColsBtnText}>
                  {savingColumns ? 'সেভ...' : 'কলাম সেভ'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
            >
              {PRINT_COLUMN_DEFS.map((col) => {
                const active = columns[col.id];
                return (
                  <Pressable
                    key={col.id}
                    style={[styles.row, active && styles.rowActive]}
                    onPress={() => toggle(col.id)}
                  >
                    <View
                      style={[styles.check, active && styles.checkActive]}
                    >
                      {active && (
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      )}
                    </View>
                    <Text
                      style={[styles.rowText, active && styles.rowTextActive]}
                    >
                      {col.label}
                      {col.required ? ' *' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.hint}>
              * ক্রমিক বাধ্যতামূলক · নির্বাচিত কলাম: {selectedCount}
              {' · '}সেভ করলে পরের প্রিন্টে একই কলাম আসবে
            </Text>

            <View style={styles.actions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={printing}
              >
                <Text style={styles.cancelText}>বাতিল</Text>
              </Pressable>
              <Pressable
                style={[styles.printBtn, (!canPrint || printing) && { opacity: 0.55 }]}
                disabled={!canPrint || printing}
                onPress={() => void handlePrint()}
              >
                <Ionicons name="print-outline" size={18} color="#FFFFFF" />
                <Text style={styles.printText}>
                  {printing ? 'প্রিন্ট হচ্ছে...' : 'প্রিন্ট করুন'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BanglaDatePickerModal
        visible={dateTarget !== null}
        title={
          dateTarget === 'single'
            ? 'শুনানির তারিখ'
            : dateTarget === 'from'
              ? 'শুরুর তারিখ'
              : 'শেষের তারিখ'
        }
        value={
          dateTarget === 'single'
            ? singleDate
            : dateTarget === 'from'
              ? rangeFrom
              : rangeTo
        }
        onSelect={(iso) => {
          if (dateTarget === 'single') setSingleDate(iso);
          if (dateTarget === 'from') setRangeFrom(iso);
          if (dateTarget === 'to') setRangeTo(iso);
        }}
        onClose={() => setDateTarget(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '90%',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.border,
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.text,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    color: THEME.textSecondary,
    lineHeight: 18,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  modeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: THEME.primary,
    backgroundColor: THEME.primaryLight,
  },
  modeChipActive: {
    backgroundColor: THEME.primary,
  },
  modeChipText: {
    fontWeight: '800',
    fontSize: 13,
    color: THEME.primary,
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
  dateBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
    marginBottom: 2,
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.primary,
  },
  matchText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 6,
  },
  quickBtn: {
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  quickBtnText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  quickBtnOutline: {
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  quickBtnOutlineText: {
    color: THEME.textSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  saveColsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: THEME.primary,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveColsBtnText: {
    color: THEME.primary,
    fontWeight: '800',
    fontSize: 12,
  },
  list: {
    maxHeight: 220,
  },
  listContent: {
    paddingVertical: 4,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: THEME.surfaceAlt,
  },
  rowActive: {
    backgroundColor: THEME.primaryLight,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surface,
  },
  checkActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  rowText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  rowTextActive: {
    color: THEME.text,
  },
  hint: {
    marginTop: 8,
    fontSize: 11,
    color: THEME.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  printBtn: {
    flex: 1.4,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  printText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
});
