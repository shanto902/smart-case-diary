import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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
import { DeleteConfirmModal } from '../../src/components/DeleteConfirmModal';
import {
  HeaderOverflowButton,
  HeaderOverflowMenu,
} from '../../src/components/HeaderOverflowMenu';
import { getStatusColors, THEME } from '../../src/constants/theme';
import { ACTIVITY_TYPES } from '../../src/schemas/caseSchema';
import {
  addPublicActivity,
  deletePublicCase,
  getPublicActivities,
  getPublicCase,
  getPublicProfile,
} from '../../src/services/supabase/diarySharingService';
import { useCaseStore } from '../../src/store/useCaseStore';
import { ActivityType, CaseActivity, LegalCase } from '../../src/types/case';
import { DiaryPermission } from '../../src/types/sharing';
import {
  formatBanglaDate,
  getTodayIsoDate,
  toBanglaDigits,
} from '../../src/utils/bangla';

export default function PublicCaseDetailScreen() {
  const { id, ownerId: ownerIdParam } = useLocalSearchParams<{
    id: string;
    ownerId?: string;
    permission?: string;
  }>();

  const [caseItem, setCaseItem] = useState<LegalCase | null>(null);
  const [activities, setActivities] = useState<CaseActivity[]>([]);
  const [ownerId, setOwnerId] = useState<string | null>(ownerIdParam ?? null);
  // Fail closed: never trust route params for write access
  const [permission, setPermission] = useState<DiaryPermission>('read');
  const [permissionReady, setPermissionReady] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activityType, setActivityType] = useState<ActivityType>('শুনানি');
  const [activityDate, setActivityDate] = useState(getTodayIsoDate());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [nextDate, setNextDate] = useState('');

  const canEdit = permissionReady && permission === 'edit';
  const refreshAll = useCaseStore((s) => s.refreshAll);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setPermission('read');
    setPermissionReady(false);

    const caseRes = await getPublicCase(id);
    if (!caseRes.success || !caseRes.caseItem) {
      setCaseItem(null);
      setLoading(false);
      setPermissionReady(true);
      return;
    }

    const resolvedOwnerId = caseRes.ownerId ?? ownerIdParam ?? null;
    setCaseItem(caseRes.caseItem);
    setOwnerId(resolvedOwnerId);

    const [actsRes, profileRes] = await Promise.all([
      getPublicActivities(id),
      resolvedOwnerId
        ? getPublicProfile(resolvedOwnerId)
        : Promise.resolve({
            success: false as const,
            profile: null,
            messageBn: '',
          }),
    ]);

    setActivities(actsRes.activities);
    if (profileRes.profile) {
      setPermission(
        profileRes.profile.diaryPermission === 'edit' ? 'edit' : 'read'
      );
      setOwnerName(profileRes.profile.fullName || profileRes.profile.email);
    } else {
      setPermission('read');
    }
    setPermissionReady(true);
    setLoading(false);
  }, [id, ownerIdParam]);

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

  const handleAddActivity = async () => {
    if (!caseItem || !ownerId || !canEdit) return;
    if (!title.trim()) {
      Alert.alert('তথ্য প্রয়োজন', 'কার্যক্রমের শিরোনাম লিখুন।');
      return;
    }

    const res = await addPublicActivity(ownerId, {
      caseId: caseItem.id,
      activityDate,
      activityType,
      title: title.trim(),
      description: description.trim(),
      nextDate: nextDate.trim(),
    });

    if (!res.success) {
      Alert.alert('ত্রুটি', res.messageBn);
      return;
    }

    setTitle('');
    setDescription('');
    setNextDate('');
    setShowActivityForm(false);
    await load();
  };

  const handleDelete = () => {
    if (!caseItem || !ownerId || !canEdit) return;
    setShowDeleteModal(true);
  };

  const confirmDeleteCase = async () => {
    if (!caseItem || !ownerId) return;
    const res = await deletePublicCase(caseItem.id, ownerId);
    if (!res.success) {
      throw new Error(res.messageBn);
    }
    await refreshAll();
    setShowDeleteModal(false);
    router.back();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={THEME.primary} />
      </View>
    );
  }

  if (!caseItem) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundText}>মামলার তথ্য পাওয়া যায়নি</Text>
      </View>
    );
  }

  const statusColors = getStatusColors(caseItem.status);

  return (
    <>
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
            title: `মামলা নং ${toBanglaDigits(caseItem.caseNumber)}`,
            headerRight: canEdit
              ? () => (
                  <HeaderOverflowButton
                    onPress={() => setShowOverflowMenu(true)}
                  />
                )
              : undefined,
          }}
        />

        <View style={styles.shareBanner}>
          <Ionicons name="eye-outline" size={16} color={THEME.primary} />
          <Text style={styles.shareBannerText}>
            পাবলিক ডায়েরি
            {ownerName ? ` • ${ownerName}` : ''}
            {canEdit ? ' • সম্পাদনাযোগ্য' : ' • শুধু পড়া'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>{caseItem.caseType}</Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColors.bg },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColors.fg }]}>
                {caseItem.status}
              </Text>
            </View>
          </View>

          <Text style={styles.caseTitle}>
            মামলা নম্বর: {toBanglaDigits(caseItem.caseNumber)}
            {caseItem.caseYear
              ? ` / ${toBanglaDigits(caseItem.caseYear)}`
              : ''}
          </Text>
          <Text style={styles.partiesText}>
            {caseItem.partyName} বনাম{' '}
            {caseItem.oppositePartyName || 'অজ্ঞাত বিপক্ষ'}
          </Text>

          <View style={styles.divider} />

          <DetailRow
            label="জি আর নম্বর"
            value={
              caseItem.grNumber
                ? toBanglaDigits(caseItem.grNumber)
                : 'উল্লেখ নেই'
            }
          />
          <DetailRow
            label="মামলার সাল"
            value={
              caseItem.caseYear
                ? toBanglaDigits(caseItem.caseYear)
                : 'উল্লেখ নেই'
            }
          />
          <DetailRow
            label="আপনার পক্ষ"
            value={caseItem.representedSide || 'বাদী পক্ষ'}
          />
          <DetailRow label="থানার নাম" value={caseItem.policeStation} />
          <DetailRow label="আদালতের নাম" value={caseItem.courtName} />
          <DetailRow
            label="সংশ্লিষ্ট আইন ও ধারা"
            value={caseItem.sectionsAndAct}
          />
          <DetailRow
            label="পূর্ববর্তী তারিখ"
            value={formatBanglaDate(caseItem.filingDate)}
          />
          <DetailRow
            label="পরবর্তী শুনানি"
            value={formatBanglaDate(caseItem.nextHearingDate)}
            highlight
          />
          <DetailRow label="মক্কেলের মোবাইল" value={caseItem.clientPhone} />
          {!!caseItem.notes && (
            <View style={styles.notesBox}>
              <Text style={styles.notesLabel}>নোট ও বিবরণ:</Text>
              <Text style={styles.notesValue}>{caseItem.notes}</Text>
            </View>
          )}

          {!canEdit && (
            <View style={styles.readOnlyBanner}>
              <Ionicons name="eye-outline" size={16} color={THEME.textMuted} />
              <Text style={styles.readOnlyText}>
                শুধু পড়ার অনুমতি — সম্পাদনা বা মুছে ফেলা যাবে না
              </Text>
            </View>
          )}
        </View>

        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>কার্যক্রমের ইতিহাস</Text>
          {canEdit && (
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
          )}
        </View>

        {showActivityForm && canEdit && (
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
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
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
              style={[
                styles.input,
                { minHeight: 70, textAlignVertical: 'top' },
              ]}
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
              placeholder="YYYY-MM-DD"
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

    {canEdit && ownerId ? (
      <HeaderOverflowMenu
        visible={showOverflowMenu}
        onClose={() => setShowOverflowMenu(false)}
        items={[
          {
            key: 'edit',
            label: 'সম্পাদনা',
            icon: 'create-outline',
            onPress: () =>
              router.push({
                pathname: '/case/form',
                params: {
                  id: caseItem.id,
                  source: 'public',
                  ownerId,
                },
              }),
          },
          {
            key: 'delete',
            label: 'মুছে ফেলুন',
            icon: 'trash-outline',
            danger: true,
            onPress: handleDelete,
          },
        ]}
      />
    ) : null}

    <DeleteConfirmModal
      visible={showDeleteModal}
      title="মামলা মুছে ফেলুন"
      message={`মামলা নম্বর ${toBanglaDigits(caseItem.caseNumber)} স্থায়ীভাবে মুছে যাবে। নিশ্চিত হলে আপনার লগইন পাসওয়ার্ড দিন।`}
      onClose={() => setShowDeleteModal(false)}
      onConfirmed={confirmDeleteCase}
    />
    </>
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
  shareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  shareBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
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
  readOnlyBanner: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textMuted,
  },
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
