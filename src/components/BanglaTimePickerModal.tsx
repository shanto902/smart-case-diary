import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../constants/theme';
import { toBanglaDigits } from '../utils/bangla';

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

interface BanglaTimePickerModalProps {
  visible: boolean;
  value: string;
  onSelect: (formattedTime: string) => void;
  onClose: () => void;
}

export function BanglaTimePickerModal({
  visible,
  value,
  onSelect,
  onClose,
}: BanglaTimePickerModalProps) {
  const [hour, setHour] = useState(10);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState<'AM' | 'PM'>('AM');

  useEffect(() => {
    if (!visible) return;
    const match = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      setHour(Math.min(12, Math.max(1, Number(match[1]))));
      const m = Number(match[2]);
      setMinute(Math.round(m / 5) * 5 === 60 ? 55 : Math.round(m / 5) * 5);
      setPeriod(match[3].toUpperCase() === 'PM' ? 'PM' : 'AM');
    } else {
      setHour(10);
      setMinute(0);
      setPeriod('AM');
    }
  }, [visible, value]);

  const formattedValue = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;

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
            <Text style={styles.title}>শুনানির সময় বাছাই</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={THEME.textMuted} />
            </Pressable>
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewText}>
              {toBanglaDigits(String(hour).padStart(2, '0'))}:
              {toBanglaDigits(String(minute).padStart(2, '0'))}{' '}
              {period === 'AM' ? 'সকাল (AM)' : 'বিকাল/রাত (PM)'}
            </Text>
          </View>

          <View style={styles.periodRow}>
            <Pressable
              style={[
                styles.periodBtn,
                period === 'AM' && styles.periodBtnActive,
              ]}
              onPress={() => setPeriod('AM')}
            >
              <Text
                style={[
                  styles.periodText,
                  period === 'AM' && styles.periodTextActive,
                ]}
              >
                সকাল (AM)
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.periodBtn,
                period === 'PM' && styles.periodBtnActive,
              ]}
              onPress={() => setPeriod('PM')}
            >
              <Text
                style={[
                  styles.periodText,
                  period === 'PM' && styles.periodTextActive,
                ]}
              >
                বিকাল / রাত (PM)
              </Text>
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>ঘণ্টা</Text>
          <View style={styles.grid}>
            {HOURS.map((h) => {
              const active = hour === h;
              return (
                <Pressable
                  key={h}
                  onPress={() => setHour(h)}
                  style={[styles.cell, active && styles.cellActive]}
                >
                  <Text
                    style={[styles.cellText, active && styles.cellTextActive]}
                  >
                    {toBanglaDigits(h)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>মিনিট</Text>
          <View style={styles.grid}>
            {MINUTES.map((m) => {
              const active = minute === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMinute(m)}
                  style={[styles.cell, active && styles.cellActive]}
                >
                  <Text
                    style={[styles.cellText, active && styles.cellTextActive]}
                  >
                    {toBanglaDigits(String(m).padStart(2, '0'))}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footerRow}>
            <Pressable
              style={styles.clearBtn}
              onPress={() => {
                onSelect('');
                onClose();
              }}
            >
              <Text style={styles.clearBtnText}>মুছুন</Text>
            </Pressable>
            <Pressable
              style={styles.confirmBtn}
              onPress={() => {
                onSelect(formattedValue);
                onClose();
              }}
            >
              <Text style={styles.confirmBtnText}>নিশ্চিত করুন</Text>
            </Pressable>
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
  previewBox: {
    backgroundColor: THEME.primaryLight,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  previewText: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.primary,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
  },
  periodBtnActive: {
    backgroundColor: THEME.primary,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  periodTextActive: {
    color: '#FFFFFF',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textMuted,
    marginBottom: 6,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  cell: {
    width: '23%',
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
  },
  cellActive: {
    backgroundColor: THEME.primary,
  },
  cellText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  cellTextActive: {
    color: '#FFFFFF',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  clearBtn: {
    flex: 0.6,
    backgroundColor: THEME.dangerLight,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  clearBtnText: {
    color: THEME.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.4,
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
