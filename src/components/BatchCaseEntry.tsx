import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';
import { CASE_TYPES } from '../schemas/caseSchema';
import { parseDateToIso } from '../services/extraction/caseExtractor';
import { useCaseStore } from '../store/useCaseStore';
import { CaseType } from '../types/case';
import { getTodayIsoDate, toBanglaDigits } from '../utils/bangla';
import { ThanaAutocomplete } from './ThanaAutocomplete';

interface BatchRow {
  key: string;
  caseNumber: string;
  caseType: CaseType;
  policeStation: string;
  partyName: string;
  oppositePartyName: string;
  sectionsAndAct: string;
  nextHearingDate: string;
  activityNote: string;
}

function createEmptyRow(index: number): BatchRow {
  return {
    key: `row_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    caseNumber: '',
    caseType: 'সি আর',
    policeStation: '',
    partyName: '',
    oppositePartyName: '',
    sectionsAndAct: '',
    nextHearingDate: '',
    activityNote: '',
  };
}

export function BatchCaseEntry() {
  const { createCase } = useCaseStore();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [rows, setRows] = useState<BatchRow[]>([
    createEmptyRow(0),
    createEmptyRow(1),
  ]);
  const [saving, setSaving] = useState(false);

  const handlePickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      Alert.alert(
        'অনুমতি প্রয়োজন',
        'ছবি নির্বাচনের জন্য ক্যামেরা বা গ্যালারির অনুমতি দিন।'
      );
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.9 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.9 });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setImageUri(result.assets[0].uri);
      setRotationDeg(0);
    }
  };

  const updateRow = (key: string, patch: Partial<BatchRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r))
    );
  };

  const removeRow = (key: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.key !== key));
  };

  const handleSaveAll = async () => {
    const filledRows = rows.filter(
      (r) => r.caseNumber.trim() || r.partyName.trim()
    );
    if (filledRows.length === 0) {
      Alert.alert(
        'তথ্য প্রয়োজন',
        'কমপক্ষে একটি সারিতে মামলা নম্বর ও পক্ষের নাম লিখুন।'
      );
      return;
    }

    for (let i = 0; i < filledRows.length; i++) {
      const row = filledRows[i];
      if (!row.caseNumber.trim() || !row.partyName.trim()) {
        Alert.alert(
          'অসম্পূর্ণ তথ্য',
          `${toBanglaDigits(i + 1)} নং সারিতে মামলা নম্বর এবং পক্ষের নাম উভয়ই প্রয়োজন।`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const today = getTodayIsoDate();
      for (const row of filledRows) {
        const parsedDate = parseDateToIso(row.nextHearingDate).value;
        await createCase({
          caseNumber: row.caseNumber.trim(),
          caseType: row.caseType,
          policeStation: row.policeStation.trim(),
          courtName: '',
          partyName: row.partyName.trim(),
          oppositePartyName: row.oppositePartyName.trim(),
          sectionsAndAct: row.sectionsAndAct.trim(),
          filingDate: today,
          nextHearingDate: parsedDate,
          status: 'চলমান',
          notes: row.activityNote.trim(),
          clientPhone: '',
        });
      }

      Alert.alert(
        'সফল',
        `${toBanglaDigits(filledRows.length)} টি মামলা একসাথে সংরক্ষণ করা হয়েছে।`,
        [
          {
            text: 'মামলাসমূহ দেখুন',
            onPress: () => router.push('/(tabs)/cases'),
          },
        ]
      );
      setRows([createEmptyRow(0), createEmptyRow(1)]);
    } catch (err) {
      Alert.alert(
        'ত্রুটি',
        err instanceof Error ? err.message : 'মামলা সংরক্ষণ করা যায়নি'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <View style={styles.infoBanner}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={THEME.primary}
        />
        <Text style={styles.infoText}>
          হাতে লেখা ডায়েরির ছবি বা স্ক্রিনশট দেখে নিচে একসাথে একাধিক মামলা
          লিখে সংরক্ষণ করুন। (হাতে লেখা বাংলা অটো-OCR নির্ভরযোগ্য নয় বলে ম্যানুয়াল
          সংশোধন সুবিধা রাখা হয়েছে)
        </Text>
      </View>

      <View style={styles.btnRow}>
        <Pressable
          style={styles.outlineBtn}
          onPress={() => handlePickImage(false)}
        >
          <Ionicons name="images-outline" size={18} color={THEME.primary} />
          <Text style={styles.outlineBtnText}>গ্যালারি / স্ক্রিনশট</Text>
        </Pressable>
        <Pressable
          style={styles.outlineBtn}
          onPress={() => handlePickImage(true)}
        >
          <Ionicons name="camera-outline" size={18} color={THEME.primary} />
          <Text style={styles.outlineBtnText}>ডায়েরির ছবি তুলুন</Text>
        </Pressable>
      </View>

      {imageUri && (
        <View style={styles.imageCard}>
          <Image
            source={{ uri: imageUri }}
            style={[
              styles.previewImage,
              { transform: [{ rotate: `${rotationDeg}deg` }] },
            ]}
          />
          <Pressable
            style={styles.rotateBtn}
            onPress={() => setRotationDeg((prev) => (prev + 90) % 360)}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.rotateBtnText}>৯০° ঘোরান</Text>
          </Pressable>
        </View>
      )}

      {rows.map((row, idx) => (
        <View key={row.key} style={styles.rowCard}>
          <View style={styles.rowHeader}>
            <Text style={styles.rowTitle}>
              মামলা #{toBanglaDigits(idx + 1)}
            </Text>
            {rows.length > 1 && (
              <Pressable onPress={() => removeRow(row.key)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={THEME.danger} />
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.typeScroll}
          >
            {CASE_TYPES.map((t) => {
              const active = row.caseType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => updateRow(row.key, { caseType: t })}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                >
                  <Text
                    style={[
                      styles.typeChipText,
                      active && styles.typeChipTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.twoCol}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="মামলা নং * (যেমন: ১২৯/২৫)"
              placeholderTextColor={THEME.textMuted}
              value={row.caseNumber}
              onChangeText={(t) => updateRow(row.key, { caseNumber: t })}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="ধার্য তারিখ (DD/MM/YYYY)"
              placeholderTextColor={THEME.textMuted}
              value={row.nextHearingDate}
              onChangeText={(t) => updateRow(row.key, { nextHearingDate: t })}
            />
          </View>

          <View style={{ marginBottom: 8 }}>
            <ThanaAutocomplete
              compact
              placeholder="থানা নির্বাচন করুন"
              value={row.policeStation}
              onChangeText={(t) => updateRow(row.key, { policeStation: t })}
            />
          </View>

          <View style={styles.twoCol}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="পক্ষের নাম *"
              placeholderTextColor={THEME.textMuted}
              value={row.partyName}
              onChangeText={(t) => updateRow(row.key, { partyName: t })}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="বিপক্ষের নাম"
              placeholderTextColor={THEME.textMuted}
              value={row.oppositePartyName}
              onChangeText={(t) =>
                updateRow(row.key, { oppositePartyName: t })
              }
            />
          </View>

          <View style={styles.twoCol}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="মামলার ধারা / কোর্ট"
              placeholderTextColor={THEME.textMuted}
              value={row.sectionsAndAct}
              onChangeText={(t) => updateRow(row.key, { sectionsAndAct: t })}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="কার্যক্রম (যেমন: AR / সাক্ষ্য)"
              placeholderTextColor={THEME.textMuted}
              value={row.activityNote}
              onChangeText={(t) => updateRow(row.key, { activityNote: t })}
            />
          </View>
        </View>
      ))}

      <Pressable
        style={styles.addRowBtn}
        onPress={() => setRows((prev) => [...prev, createEmptyRow(prev.length)])}
      >
        <Ionicons name="add-circle-outline" size={18} color={THEME.primary} />
        <Text style={styles.addRowBtnText}>আরও একটি মামলা যোগ করুন</Text>
      </Pressable>

      <Pressable
        style={[styles.saveAllBtn, saving && { opacity: 0.6 }]}
        disabled={saving}
        onPress={handleSaveAll}
      >
        <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
        <Text style={styles.saveAllBtnText}>
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সব মামলা একসাথে সংরক্ষণ করুন'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  infoBanner: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: THEME.primaryLight,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: THEME.primary,
    lineHeight: 17,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 10,
  },
  outlineBtnText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  imageCard: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 220,
    resizeMode: 'contain',
  },
  rotateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginTop: 8,
  },
  rotateBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  rowCard: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 12,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.primary,
  },
  typeScroll: {
    marginBottom: 8,
  },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: THEME.surfaceAlt,
    marginRight: 6,
  },
  typeChipActive: {
    backgroundColor: THEME.primary,
  },
  typeChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  typeChipTextActive: {
    color: '#FFFFFF',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: THEME.text,
  },
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 11,
    marginBottom: 10,
  },
  addRowBtnText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  saveAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 14,
  },
  saveAllBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
