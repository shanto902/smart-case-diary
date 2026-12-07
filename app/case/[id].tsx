import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getStatusColors, THEME } from '../../src/constants/theme';
import { ACTIVITY_TYPES } from '../../src/schemas/caseSchema';
import { isSupabaseConfigured } from '../../src/services/supabase/client';
import { getMyDiarySharingSettings } from '../../src/services/supabase/diarySharingService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useCaseStore } from '../../src/store/useCaseStore';
import { ActivityType } from '../../src/types/case';
import {
  DiaryPermission,
  DiaryVisibility,
} from '../../src/types/sharing';
import {
  formatBanglaDate,
  getTodayIsoDate,
  toBanglaDigits,
} from '../../src/utils/bangla';

export default function CaseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    selectedCase,
    activities,
    isLoading,
    loadCaseDetails,
    deleteCase,
    addActivity,
  } = useCaseStore();
  const user = useAuthStore((s) => s.user);

  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activityType, setActivityType] = useState<ActivityType>('শুনানি');
  const [activityDate, setActivityDate] = useState(getTodayIsoDate());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [diaryVisibility, setDiaryVisibility] =
    useState<DiaryVisibility>('private');
  const [diaryPermission, setDiaryPermission] =
    useState<DiaryPermission>('read');

  useEffect(() => {
    if (id) {
      loadCaseDetails(id);
    }
  }, [id, loadCaseDetails]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured()) return;
    let cancelled = false;
    void Promise.resolve().then(async () => {
      const res = await getMyDiarySharingSettings();
      if (cancelled || !res.success) return;
      setDiaryVisibility(res.settings.visibility);
      setDiaryPermission(res.settings.permission);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleDelete = () => {
    if (!selectedCase) return;
    Alert.alert(
      'মামলা মুছে ফেলুন',
      `আপনি কি নিশ্চিত যে মামলা নম্বর ${toBanglaDigits(selectedCase.caseNumber)} স্থায়ীভাবে মুছে ফেলতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            await deleteCase(selectedCase.id);
            router.back();
          },
        },
      ]
    );
  };

  const handleAddActivity = async () => {
    if (!selectedCase) return;
    if (!title.trim()) {
      Alert.alert('তথ্য প্রয়োজন', 'কার্যক্রমের শিরোনাম লিখুন।');
      return;
    }

    try {
      await addActivity({
        caseId: selectedCase.id,
        activityDate,
        activityType,
        title: title.trim(),
        description: description.trim(),
        nextDate: nextDate.trim(),
      });
      setTitle('');
      setDescription('');
      setNextDate('');
      setShowActivityForm(false);
    } catch (err) {
      Alert.alert(
        'ত্রুটি',
        err instanceof Error ? err.message : 'কার্যক্রম যোগ করা যায়নি'
      );
    }
  };

  if (isLoading && !selectedCase) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={THEME.primary} />
      </View>
    );
  }

  if (!selectedCase) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundText}>মামলার তথ্য পাওয়া যায়নি</Text>
      </View>
    );
  }

  const statusColors = getStatusColors(selectedCase.status);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: THEME.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
      <Stack.Screen
        options={{
          title: `মামলা নং ${toBanglaDigits(selectedCase.caseNumber)}`,
        }}
      />

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.typeBadge}>
            <Text style={styles.typeText}>{selectedCase.caseType}</Text>
          </View>
          <View
            style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}
          >
            <Text style={[styles.statusText, { color: statusColors.fg }]}>
              {selectedCase.status}
            </Text>
          </View>
        </View>

        {user && isSupabaseConfigured() && (
          <View style={styles.shareStatusRow}>
            <View
              style={[
                styles.shareStatusBadge,
                diaryVisibility === 'public' && styles.shareStatusBadgePublic,
              ]}
            >
              <Ionicons
                name={
                  diaryVisibility === 'public'
                    ? 'globe-outline'
                    : 'lock-closed-outline'
                }
                size={14}
                color={
                  diaryVisibility === 'public' ? THEME.primary : THEME.textMuted
                }
              />
              <Text
                style={[
                  styles.shareStatusText,
                  diaryVisibility === 'public' &&
                    styles.shareStatusTextPublic,
                ]}
              >
                {diaryVisibility === 'public'
                  ? diaryPermission === 'edit'
                    ? 'পাবলিক • সম্পাদনাযোগ্য'
                    : 'পাবলিক • শুধু পড়া'
                  : 'প্রাইভেট ডায়েরি'}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.caseTitle}>
          মামলা নম্বর: {toBanglaDigits(selectedCase.caseNumber)}
          {selectedCase.caseYear
            ? ` / ${toBanglaDigits(selectedCase.caseYear)}`
            : ''}
        </Text>
        <Text style={styles.partiesText}>
          {selectedCase.partyName} বনাম{' '}
          {selectedCase.oppositePartyName || 'অজ্ঞাত বিপক্ষ'}
        </Text>

        <View style={styles.divider} />

        <DetailRow
          label="মামলার সাল"
          value={
            selectedCase.caseYear
              ? toBanglaDigits(selectedCase.caseYear)
              : 'উল্লেখ নেই'
          }
        />
        <DetailRow
          label="আপনার পক্ষ"
          value={selectedCase.representedSide || 'বাদী পক্ষ'}
        />
        <DetailRow label="থানার নাম" value={selectedCase.policeStation} />
        <DetailRow label="আদালতের নাম" value={selectedCase.courtName} />
        <DetailRow
          label="সংশ্লিষ্ট আইন ও ধারা"
          value={selectedCase.sectionsAndAct}
        />
        <DetailRow
          label="পূর্ববর্তী তারিখ"
          value={formatBanglaDate(selectedCase.filingDate)}
        />
        <DetailRow
          label="পরবর্তী শুনানি"
          value={formatBanglaDate(selectedCase.nextHearingDate)}
          highlight
        />
        <DetailRow label="মক্কেলের মোবাইল" value={selectedCase.clientPhone} />
        {!!selectedCase.notes && (
          <View style={styles.notesBox}>
            <Text style={styles.notesLabel}>নোট ও বিবরণ:</Text>
            <Text style={styles.notesValue}>{selectedCase.notes}</Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable
            style={styles.editBtn}
            onPress={() => router.push(`/case/form?id=${selectedCase.id}`)}
          >
            <Ionicons name="create-outline" size={18} color="#FFFFFF" />
            <Text style={styles.editBtnText}>সম্পাদনা</Text>
          </Pressable>
          <Pressable style={styles.deleteBtn} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={18} color={THEME.danger} />
            <Text style={styles.deleteBtnText}>মুছে ফেলুন</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.historyHeader}>
        <Text style={styles.historyTitle}>কার্যক্রমের ইতিহাস</Text>
        <Pressable
          style={styles.addActBtn}
          onPress={() => setShowActivityForm((prev) => !prev)}
        >
          <Ionicons
            name={showActivityForm ? 'close' : 'add'}
            size={18}
            color="#FFFFFF"
          />
          <Text style={styles.addActBtnText}>
            {showActivityForm ? 'বন্ধ করুন' : 'নতুন কার্যক্রম'}
          </Text>
        </Pressable>
      </View>

      {showActivityForm && (
        <View style={styles.activityFormCard}>
          <Text style={styles.formLabel}>কার্যক্রমের ধরন</Text>
          <View style={styles.chipWrap}>
            {ACTIVITY_TYPES.map((type) => {
              const active = activityType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setActivityType(type)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {type}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.formLabel}>তারিখ (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            value={activityDate}
            onChangeText={setActivityDate}
            placeholder="YYYY-MM-DD"
          />

          <Text style={styles.formLabel}>শিরোনাম *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="যেমন: শুনানি অনুষ্ঠিত ও পরবর্তী তারিখ ধার্য"
          />

          <Text style={styles.formLabel}>বিস্তারিত বিবরণ</Text>
          <TextInput
            style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="আদালতের আদেশ বা নোট লিখুন..."
          />

          <Text style={styles.formLabel}>
            পরবর্তী ধার্য তারিখ (ঐচ্ছিক, YYYY-MM-DD)
          </Text>
          <TextInput
            style={styles.input}
            value={nextDate}
            onChangeText={setNextDate}
            placeholder="YYYY-MM-DD (মামলার পরবর্তী তারিখ স্বয়ংক্রিয়ভাবে আপডেট হবে)"
          />

          <Pressable style={styles.saveActBtn} onPress={handleAddActivity}>
            <Text style={styles.saveActBtnText}>কার্যক্রম সংরক্ষণ করুন</Text>
          </Pressable>
        </View>
      )}

      {activities.length === 0 ? (
        <Text style={styles.emptyHistory}>কোনো কার্যক্রম লিপিবদ্ধ নেই</Text>
      ) : (
        activities.map((act) => (
          <View key={act.id} style={styles.timelineItem}>
            <View style={styles.timelineDot} />
            <View style={styles.timelineCard}>
              <View style={styles.timelineTop}>
                <Text style={styles.actTypeBadge}>{act.activityType}</Text>
                <Text style={styles.actDate}>
                  {formatBanglaDate(act.activityDate)}
                </Text>
              </View>
              <Text style={styles.actTitle}>{act.title}</Text>
              {!!act.description && (
                <Text style={styles.actDesc}>{act.description}</Text>
              )}
              {!!act.nextDate && (
                <Text style={styles.actNextDate}>
                  পরবর্তী তারিখ: {formatBanglaDate(act.nextDate)}
                </Text>
              )}
            </View>
          </View>
        ))
      )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DetailRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}:</Text>
      <Text
        style={[
          styles.detailValue,
          highlight && { color: THEME.primary, fontWeight: '700' },
        ]}
      >
        {value || 'উল্লেখ নেই'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notFoundText: { fontSize: 15, color: THEME.textMuted },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  typeBadge: {
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeText: { color: THEME.primary, fontWeight: '700', fontSize: 12 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: { fontSize: 12, fontWeight: '700' },
  shareStatusRow: {
    marginBottom: 10,
  },
  shareStatusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  shareStatusBadgePublic: {
    backgroundColor: THEME.primaryLight,
  },
  shareStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  shareStatusTextPublic: {
    color: THEME.primary,
  },
  caseTitle: { fontSize: 18, fontWeight: '800', color: THEME.text },
  partiesText: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.textSecondary,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: THEME.surfaceAlt,
    marginVertical: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: 10,
  },
  detailLabel: { fontSize: 13, color: THEME.textMuted, flex: 1 },
  detailValue: {
    fontSize: 13,
    color: THEME.text,
    fontWeight: '500',
    flex: 1.5,
    textAlign: 'right',
  },
  notesBox: {
    marginTop: 10,
    backgroundColor: THEME.surfaceAlt,
    padding: 10,
    borderRadius: 8,
  },
  notesLabel: { fontSize: 12, fontWeight: '700', color: THEME.textSecondary },
  notesValue: { fontSize: 13, color: THEME.text, marginTop: 4, lineHeight: 19 },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingVertical: 10,
    borderRadius: 8,
  },
  editBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.dangerLight,
    paddingVertical: 10,
    borderRadius: 8,
  },
  deleteBtnText: { color: THEME.danger, fontWeight: '700', fontSize: 13 },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 12,
  },
  historyTitle: { fontSize: 16, fontWeight: '800', color: THEME.text },
  addActBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addActBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  activityFormCard: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginTop: 8,
    marginBottom: 5,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: THEME.surfaceAlt,
  },
  chipActive: { backgroundColor: THEME.primary },
  chipText: { fontSize: 12, color: THEME.textSecondary, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.text,
  },
  saveActBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  saveActBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  emptyHistory: {
    textAlign: 'center',
    color: THEME.textMuted,
    marginTop: 12,
    fontSize: 13,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.primary,
    marginTop: 14,
  },
  timelineCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  timelineTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  actTypeBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  actDate: { fontSize: 11, color: THEME.textMuted },
  actTitle: { fontSize: 14, fontWeight: '700', color: THEME.text },
  actDesc: { fontSize: 12, color: THEME.textSecondary, marginTop: 3 },
  actNextDate: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.accent,
    marginTop: 5,
  },
});
