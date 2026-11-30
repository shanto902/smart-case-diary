import { zodResolver } from '@hookform/resolvers/zod';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThanaAutocomplete } from '../../src/components/ThanaAutocomplete';
import { VoiceInputBar } from '../../src/components/VoiceInputBar';
import { THEME } from '../../src/constants/theme';
import { getCaseById } from '../../src/db/caseRepository';
import {
  CASE_STATUSES,
  CASE_TYPES,
  CaseFormValues,
  caseFormSchema,
} from '../../src/schemas/caseSchema';
import { useCaseStore } from '../../src/store/useCaseStore';
import { getTodayIsoDate } from '../../src/utils/bangla';

type VoiceTargetField =
  | 'caseNumber'
  | 'policeStation'
  | 'courtName'
  | 'partyName'
  | 'oppositePartyName'
  | 'sectionsAndAct'
  | 'notes'
  | 'clientPhone';

const FIELD_LABELS: Record<VoiceTargetField, string> = {
  caseNumber: 'মামলা নম্বর',
  policeStation: 'থানার নাম',
  courtName: 'আদালতের নাম',
  partyName: 'পক্ষের নাম (বাদী)',
  oppositePartyName: 'বিপক্ষের নাম (বিবাদী)',
  sectionsAndAct: 'সংশ্লিষ্ট আইন ও ধারা',
  notes: 'নোট / বিবরণ',
  clientPhone: 'মক্কেলের মোবাইল',
};

export default function CaseFormScreen() {
  const { id, prefill } = useLocalSearchParams<{
    id?: string;
    prefill?: string;
  }>();
  const isEditing = Boolean(id);
  const insets = useSafeAreaInsets();
  const { createCase, updateCase } = useCaseStore();
  const [activeField, setActiveField] = useState<VoiceTargetField>('partyName');
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CaseFormValues>({
    resolver: zodResolver(caseFormSchema) as never,
    defaultValues: {
      caseNumber: '',
      caseType: 'সি আর',
      policeStation: '',
      courtName: '',
      partyName: '',
      oppositePartyName: '',
      sectionsAndAct: '',
      filingDate: getTodayIsoDate(),
      nextHearingDate: '',
      status: 'চলমান',
      notes: '',
      clientPhone: '',
    },
  });

  useEffect(() => {
    if (id) {
      getCaseById(id).then((found) => {
        if (found) {
          reset({
            caseNumber: found.caseNumber,
            caseType: found.caseType,
            policeStation: found.policeStation,
            courtName: found.courtName,
            partyName: found.partyName,
            oppositePartyName: found.oppositePartyName,
            sectionsAndAct: found.sectionsAndAct,
            filingDate: found.filingDate,
            nextHearingDate: found.nextHearingDate,
            status: found.status,
            notes: found.notes,
            clientPhone: found.clientPhone,
          });
        }
      });
    } else if (prefill) {
      try {
        const parsed = JSON.parse(prefill) as Partial<CaseFormValues>;
        reset({
          caseNumber: parsed.caseNumber ?? '',
          caseType: parsed.caseType || 'সি আর',
          policeStation: parsed.policeStation ?? '',
          courtName: parsed.courtName ?? '',
          partyName: parsed.partyName ?? '',
          oppositePartyName: parsed.oppositePartyName ?? '',
          sectionsAndAct: parsed.sectionsAndAct ?? '',
          filingDate: parsed.filingDate || getTodayIsoDate(),
          nextHearingDate: parsed.nextHearingDate ?? '',
          status: parsed.status || 'চলমান',
          notes: parsed.notes ?? '',
          clientPhone: parsed.clientPhone ?? '',
        });
      } catch {
        // ignore malformed prefill
      }
    }
  }, [id, prefill, reset]);

  const onSubmit = async (values: CaseFormValues) => {
    setSubmitting(true);
    try {
      if (isEditing && id) {
        await updateCase(id, values);
        router.back();
      } else {
        const created = await createCase(values);
        router.replace(`/case/${created.id}`);
      }
    } catch (err) {
      Alert.alert(
        'ত্রুটি',
        err instanceof Error ? err.message : 'মামলা সংরক্ষণ করা যায়নি'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoiceTranscript = (text: string) => {
    setValue(activeField, text, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: THEME.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen
        options={{
          title: isEditing ? 'মামলা সম্পাদনা' : 'নতুন মামলা যোগ করুন',
        }}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 36 },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <VoiceInputBar
          activeFieldLabel={FIELD_LABELS[activeField]}
          onTranscript={handleVoiceTranscript}
        />

        <Text style={styles.label}>মামলার ধরন *</Text>
        <Controller
          control={control}
          name="caseType"
          render={({ field: { value, onChange } }) => (
            <View style={styles.chipWrap}>
              {CASE_TYPES.map((type) => {
                const selected = value === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => onChange(type)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {type}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        />

        <Text style={styles.label}>মামলা নম্বর *</Text>
        <Controller
          control={control}
          name="caseNumber"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="যেমন: ১২৫/২০২৬"
              placeholderTextColor={THEME.textMuted}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('caseNumber')}
              onBlur={onBlur}
            />
          )}
        />
        {errors.caseNumber && (
          <Text style={styles.errorText}>{errors.caseNumber.message}</Text>
        )}

        <Text style={styles.label}>পক্ষের নাম (বাদী) *</Text>
        <Controller
          control={control}
          name="partyName"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="যেমন: আব্দুল করিম"
              placeholderTextColor={THEME.textMuted}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('partyName')}
              onBlur={onBlur}
            />
          )}
        />
        {errors.partyName && (
          <Text style={styles.errorText}>{errors.partyName.message}</Text>
        )}

        <Text style={styles.label}>বিপক্ষের নাম (বিবাদী)</Text>
        <Controller
          control={control}
          name="oppositePartyName"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="যেমন: রহিম উদ্দিন"
              placeholderTextColor={THEME.textMuted}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('oppositePartyName')}
              onBlur={onBlur}
            />
          )}
        />

        <Text style={styles.label}>থানার নাম</Text>
        <Controller
          control={control}
          name="policeStation"
          render={({ field: { value, onChange, onBlur } }) => (
            <ThanaAutocomplete
              placeholder="থানা নির্বাচন করুন (যেমন: কিশোরগঞ্জ সদর)"
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('policeStation')}
              onBlur={onBlur}
            />
          )}
        />

        <Text style={styles.label}>আদালতের নাম</Text>
        <Controller
          control={control}
          name="courtName"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="যেমন: সিনিয়র জুডিসিয়াল ম্যাজিস্ট্রেট আদালত"
              placeholderTextColor={THEME.textMuted}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('courtName')}
              onBlur={onBlur}
            />
          )}
        />

        <Text style={styles.label}>সংশ্লিষ্ট আইন ও ধারা</Text>
        <Controller
          control={control}
          name="sectionsAndAct"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="যেমন: দণ্ডবিধি ৪০৬/৪২০ ধারা"
              placeholderTextColor={THEME.textMuted}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('sectionsAndAct')}
              onBlur={onBlur}
            />
          )}
        />

        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>দায়েরের তারিখ</Text>
            <Controller
              control={control}
              name="filingDate"
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={THEME.textMuted}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                />
              )}
            />
            {errors.filingDate && (
              <Text style={styles.errorText}>{errors.filingDate.message}</Text>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.label}>পরবর্তী শুনানির তারিখ</Text>
            <Controller
              control={control}
              name="nextHearingDate"
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={THEME.textMuted}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                />
              )}
            />
            {errors.nextHearingDate && (
              <Text style={styles.errorText}>
                {errors.nextHearingDate.message}
              </Text>
            )}
          </View>
        </View>

        <Text style={styles.label}>মামলার অবস্থা</Text>
        <Controller
          control={control}
          name="status"
          render={({ field: { value, onChange } }) => (
            <View style={styles.chipWrap}>
              {CASE_STATUSES.map((st) => {
                const selected = value === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => onChange(st)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {st}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        />

        <Text style={styles.label}>মক্কেলের মোবাইল নম্বর</Text>
        <Controller
          control={control}
          name="clientPhone"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={styles.input}
              placeholder="01XXXXXXXXX"
              placeholderTextColor={THEME.textMuted}
              keyboardType="phone-pad"
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('clientPhone')}
              onBlur={onBlur}
            />
          )}
        />

        <Text style={styles.label}>নোট ও সংক্ষিপ্ত বিবরণ</Text>
        <Controller
          control={control}
          name="notes"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="মামলার সংক্ষিপ্ত বিবরণ বা করণীয় লিখুন..."
              placeholderTextColor={THEME.textMuted}
              multiline
              numberOfLines={4}
              value={value}
              onChangeText={onChange}
              onFocus={() => setActiveField('notes')}
              onBlur={onBlur}
            />
          )}
        />

        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          disabled={submitting}
          onPress={() => handleSubmit(onSubmit)()}
        >
          <Text style={styles.submitBtnText}>
            {submitting
              ? 'সংরক্ষণ হচ্ছে...'
              : isEditing
                ? 'পরিবর্তন সংরক্ষণ করুন'
                : 'মামলা সংরক্ষণ করুন'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: THEME.text,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  chipSelected: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  errorText: {
    color: THEME.danger,
    fontSize: 12,
    marginTop: 4,
  },
  submitBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
