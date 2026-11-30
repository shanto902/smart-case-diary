import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../constants/theme';
import {
  addDaysIsoDate,
  getTodayIsoDate,
  toBanglaDigits,
} from '../utils/bangla';

const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const WEEKDAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

interface BanglaDatePickerModalProps {
  visible: boolean;
  value: string;
  title?: string;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}

export function BanglaDatePickerModal({
  visible,
  value,
  title = 'তারিখ নির্বাচন করুন',
  onSelect,
  onClose,
}: BanglaDatePickerModalProps) {
  const today = getTodayIsoDate();

  const initialYearMonth = useMemo(() => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
    const [y, m] = base.split('-').map(Number);
    return { year: y, month: m - 1 };
  }, [value, today]);

  const [viewYear, setViewYear] = useState(initialYearMonth.year);
  const [viewMonth, setViewMonth] = useState(initialYearMonth.month);

  useEffect(() => {
    if (visible) {
      setViewYear(initialYearMonth.year);
      setViewMonth(initialYearMonth.month);
    }
  }, [visible, initialYearMonth]);

  const daysGrid = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const formatCellIso = (day: number) =>
    `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={THEME.textMuted} />
            </Pressable>
          </View>

          <View style={styles.quickRow}>
            <Pressable
              style={styles.quickBtn}
              onPress={() => {
                onSelect(today);
                onClose();
              }}
            >
              <Text style={styles.quickBtnText}>আজ</Text>
            </Pressable>
            <Pressable
              style={styles.quickBtn}
              onPress={() => {
                onSelect(addDaysIsoDate(today, 1));
                onClose();
              }}
            >
              <Text style={styles.quickBtnText}>আগামীকাল</Text>
            </Pressable>
            <Pressable
              style={styles.quickBtn}
              onPress={() => {
                onSelect(addDaysIsoDate(today, 7));
                onClose();
              }}
            >
              <Text style={styles.quickBtnText}>৭ দিন পর</Text>
            </Pressable>
            <Pressable
              style={[styles.quickBtn, { backgroundColor: THEME.dangerLight }]}
              onPress={() => {
                onSelect('');
                onClose();
              }}
            >
              <Text style={[styles.quickBtnText, { color: THEME.danger }]}>
                মুছুন
              </Text>
            </Pressable>
          </View>

          <View style={styles.monthBar}>
            <Pressable onPress={goPrevMonth} style={styles.navBtn} hitSlop={8}>
              <Ionicons name="chevron-back" size={20} color={THEME.primary} />
            </Pressable>
            <Text style={styles.monthTitle}>
              {BANGLA_MONTHS[viewMonth]} {toBanglaDigits(viewYear)}
            </Text>
            <Pressable onPress={goNextMonth} style={styles.navBtn} hitSlop={8}>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={THEME.primary}
              />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((wd) => (
              <Text key={wd} style={styles.weekText}>
                {wd}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {daysGrid.map((day, idx) => {
              if (!day) {
                return <View key={`empty_${idx}`} style={styles.dayCell} />;
              }
              const iso = formatCellIso(day);
              const isSelected = iso === value;
              const isToday = iso === today;

              return (
                <Pressable
                  key={iso}
                  onPress={() => {
                    onSelect(iso);
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    isToday && styles.todayCell,
                    isSelected && styles.selectedCell,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}
                  >
                    {toBanglaDigits(day)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.text,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: THEME.primaryLight,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  monthBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  navBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: THEME.surfaceAlt,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  todayCell: {
    borderWidth: 1.5,
    borderColor: THEME.primary,
  },
  selectedCell: {
    backgroundColor: THEME.primary,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.text,
  },
  todayText: {
    color: THEME.primary,
    fontWeight: '800',
  },
  selectedText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
