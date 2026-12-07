import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';
import {
  createDefaultPrintColumns,
  PRINT_COLUMN_DEFS,
  PrintColumnId,
  PrintColumnSelection,
} from '../services/print/caseListPrint';

interface PrintColumnsModalProps {
  visible: boolean;
  printing?: boolean;
  caseCount: number;
  onClose: () => void;
  onConfirm: (columns: PrintColumnSelection) => void;
}

export function PrintColumnsModal({
  visible,
  printing = false,
  caseCount,
  onClose,
  onConfirm,
}: PrintColumnsModalProps) {
  const [columns, setColumns] = useState<PrintColumnSelection>(
    createDefaultPrintColumns()
  );

  useEffect(() => {
    if (visible) {
      setColumns(createDefaultPrintColumns());
    }
  }, [visible]);

  const selectedCount = PRINT_COLUMN_DEFS.filter((c) => columns[c.id]).length;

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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>প্রিন্ট কলাম নির্বাচন</Text>
          <Text style={styles.subtitle}>
            তালি খাতায় কোন কোন ঘর থাকবে তা বেছে নিন। ডিফল্টে সব সিলেক্টেড।
            {` · ${caseCount} টি মামলা`}
          </Text>

          <View style={styles.quickRow}>
            <Pressable style={styles.quickBtn} onPress={selectAll}>
              <Text style={styles.quickBtnText}>সব সিলেক্ট</Text>
            </Pressable>
            <Pressable style={styles.quickBtnOutline} onPress={selectMinimal}>
              <Text style={styles.quickBtnOutlineText}>প্রয়োজনীয়গুলো</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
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
                  <Text style={[styles.rowText, active && styles.rowTextActive]}>
                    {col.label}
                    {col.required ? ' *' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.hint}>
            * ক্রমিক কলাম রাখা বাধ্যতামূলক · নির্বাচিত: {selectedCount} টি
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
              style={[styles.printBtn, printing && { opacity: 0.6 }]}
              disabled={printing || selectedCount === 0}
              onPress={() => onConfirm(columns)}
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
    maxHeight: '82%',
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
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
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
  list: {
    maxHeight: 320,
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
