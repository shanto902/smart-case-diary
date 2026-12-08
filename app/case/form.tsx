import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { router, Stack, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BanglaDatePickerModal } from "../../src/components/BanglaDatePickerModal";
import { FloatingVoiceControl } from "../../src/components/FloatingVoiceControl";
import { ThanaAutocomplete } from "../../src/components/ThanaAutocomplete";
import { THEME } from "../../src/constants/theme";
import { getCaseById } from "../../src/db/caseRepository";
import {
  CASE_STATUSES,
  CASE_TYPES,
  caseFormSchema,
  CaseFormValues,
} from "../../src/schemas/caseSchema";
import {
  KISHOREGANJ_COURTS,
  KISHOREGANJ_THANAS,
} from "../../src/services/extraction/dictionaries";
import {
  getPublicCase,
  getPublicProfile,
  updatePublicCase,
} from "../../src/services/supabase/diarySharingService";
import { useCaseStore } from "../../src/store/useCaseStore";
import { usePreferencesStore } from "../../src/store/usePreferencesStore";
import { formatBanglaDate, getTodayIsoDate } from "../../src/utils/bangla";
import { findClosestOption } from "../../src/utils/fuzzyMatch";

type VoiceTargetField =
  | "caseNumber"
  | "grNumber"
  | "caseYear"
  | "partyName"
  | "oppositePartyName"
  | "policeStation"
  | "courtName"
  | "sectionsAndAct"
  | "status"
  | "clientPhone"
  | "notes";

const FIELD_ORDER: VoiceTargetField[] = [
  "caseNumber",
  "grNumber",
  "caseYear",
  "partyName",
  "oppositePartyName",
  "policeStation",
  "courtName",
  "sectionsAndAct",
  "status",
  "clientPhone",
  "notes",
];

const FIELD_LABELS: Record<VoiceTargetField, string> = {
  caseNumber: "মামলা নম্বর",
  grNumber: "জি আর নম্বর",
  caseYear: "মামলার সাল",
  partyName: "পক্ষের নাম (বাদী)",
  oppositePartyName: "বিপক্ষের নাম (বিবাদী)",
  policeStation: "থানার নাম",
  courtName: "আদালতের নাম",
  sectionsAndAct: "সংশ্লিষ্ট আইন ও ধারা",
  status: "মামলার অবস্থা",
  clientPhone: "মক্কেলের মোবাইল",
  notes: "নোট / বিবরণ",
};

export default function CaseFormScreen() {
  const { id, prefill, source, ownerId } = useLocalSearchParams<{
    id?: string;
    prefill?: string;
    source?: string;
    ownerId?: string;
  }>();
  const isEditing = Boolean(id);
  const isPublicEdit = source === "public" && Boolean(ownerId);
  const insets = useSafeAreaInsets();
  const { createCase, updateCase } = useCaseStore();
  const { autoVoiceOnFieldSelect, setAutoVoiceOnFieldSelect } =
    usePreferencesStore();

  const [activeField, setActiveField] =
    useState<VoiceTargetField>("caseNumber");
  const [autoTriggerToken, setAutoTriggerToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [datePickerTarget, setDatePickerTarget] = useState<
    "filingDate" | "nextHearingDate" | null
  >(null);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const inputRefs = useRef<
    Partial<
      Record<VoiceTargetField, React.ComponentRef<typeof TextInput> | null>
    >
  >({});

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CaseFormValues>({
    resolver: zodResolver(caseFormSchema) as never,
    defaultValues: {
      caseNumber: "",
      caseYear: "",
      grNumber: "",
      caseType: "সি আর",
      policeStation: "",
      courtName: "",
      partyName: "",
      oppositePartyName: "",
      representedSide: "বাদী পক্ষ",
      sectionsAndAct: "",
      filingDate: getTodayIsoDate(),
      nextHearingDate: "",
      status: "তদন্ত",
      notes: "",
      clientPhone: "",
    },
  });

  const filingDateVal = watch("filingDate");
  const nextHearingDateVal = watch("nextHearingDate");

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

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

  useEffect(() => {
    if (id && isPublicEdit && ownerId) {
      void (async () => {
        const profileRes = await getPublicProfile(ownerId);
        if (
          !profileRes.success ||
          profileRes.profile?.diaryPermission !== "edit"
        ) {
          Alert.alert(
            "অনুমতি নেই",
            "শুধু পড়ার অনুমতিতে সম্পাদনা করা যায় না।",
            [{ text: "ঠিক আছে", onPress: () => router.back() }],
          );
          return;
        }
        const res = await getPublicCase(id);
        const found = res.caseItem;
        if (found) {
          reset({
            caseNumber: found.caseNumber,
            caseYear: found.caseYear ?? "",
            grNumber: found.grNumber ?? "",
            caseType: found.caseType,
            policeStation: found.policeStation,
            courtName: found.courtName,
            partyName: found.partyName,
            oppositePartyName: found.oppositePartyName,
            representedSide: found.representedSide ?? "বাদী পক্ষ",
            sectionsAndAct: found.sectionsAndAct,
            filingDate: found.filingDate,
            nextHearingDate: found.nextHearingDate,
            status: found.status,
            notes: found.notes,
            clientPhone: found.clientPhone,
          });
        }
      })();
    } else if (id) {
      getCaseById(id).then((found) => {
        if (found) {
          reset({
            caseNumber: found.caseNumber,
            caseYear: found.caseYear ?? "",
            grNumber: found.grNumber ?? "",
            caseType: found.caseType,
            policeStation: found.policeStation,
            courtName: found.courtName,
            partyName: found.partyName,
            oppositePartyName: found.oppositePartyName,
            representedSide: found.representedSide ?? "বাদী পক্ষ",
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
          caseNumber: parsed.caseNumber ?? "",
          caseYear: parsed.caseYear ?? "",
          grNumber: parsed.grNumber ?? "",
          caseType: parsed.caseType || "সি আর",
          policeStation: parsed.policeStation ?? "",
          courtName: parsed.courtName ?? "",
          partyName: parsed.partyName ?? "",
          oppositePartyName: parsed.oppositePartyName ?? "",
          representedSide: parsed.representedSide ?? "বাদী পক্ষ",
          sectionsAndAct: parsed.sectionsAndAct ?? "",
          filingDate: parsed.filingDate || getTodayIsoDate(),
          nextHearingDate: parsed.nextHearingDate ?? "",
          status: parsed.status || "তদন্ত",
          notes: parsed.notes ?? "",
          clientPhone: parsed.clientPhone ?? "",
        });
      } catch {
        // ignore malformed prefill
      }
    }
  }, [id, prefill, reset, isPublicEdit, ownerId]);

  const handleFieldFocus = (
    field: VoiceTargetField,
    scrollToBottom = false,
  ) => {
    setActiveField(field);
    setAutoTriggerToken((t) => t + 1);
    if (scrollToBottom) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  };

  const handleNextField = () => {
    const idx = FIELD_ORDER.indexOf(activeField);
    const nextIdx = (idx + 1) % FIELD_ORDER.length;
    const nextField = FIELD_ORDER[nextIdx];
    const nextRef = inputRefs.current[nextField];
    if (nextRef) {
      nextRef.focus();
    } else {
      // e.g. ThanaAutocomplete doesn't expose raw ref here; still advance activeField
      handleFieldFocus(
        nextField,
        nextField === "notes" || nextField === "clientPhone",
      );
    }
  };

  const handleVoiceTranscript = (text: string, isFinal: boolean) => {
    if (activeField === "policeStation") {
      const matched = isFinal
        ? findClosestOption(text, KISHOREGANJ_THANAS)
        : null;
      setValue("policeStation", matched ?? text, {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }
    if (activeField === "courtName") {
      const matched = isFinal
        ? findClosestOption(text, KISHOREGANJ_COURTS)
        : null;
      setValue("courtName", matched ?? text, {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }
    setValue(activeField, text, { shouldDirty: true, shouldValidate: true });
  };

  const onSubmit = async (values: CaseFormValues) => {
    setSubmitting(true);
    try {
      if (isEditing && id && isPublicEdit && ownerId) {
        const res = await updatePublicCase(id, ownerId, values);
        if (!res.success) {
          Alert.alert("ত্রুটি", res.messageBn);
          return;
        }
        router.back();
      } else if (isEditing && id) {
        await updateCase(id, values);
        router.back();
      } else {
        const created = await createCase(values);
        router.replace(`/case/${created.id}`);
      }
    } catch (err) {
      Alert.alert(
        "ত্রুটি",
        err instanceof Error ? err.message : "মামলা সংরক্ষণ করা যায়নি",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      <Stack.Screen
        options={{
          title: isPublicEdit
            ? "পাবলিক মামলা সম্পাদনা"
            : isEditing
              ? "মামলা সম্পাদনা"
              : "নতুন মামলা যোগ করুন",
        }}
      />

      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: 96,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {/* Quick Auto-Voice Toggle */}
        <Pressable
          style={[
            styles.autoVoiceBanner,
            autoVoiceOnFieldSelect && styles.autoVoiceBannerActive,
          ]}
          onPress={() => setAutoVoiceOnFieldSelect(!autoVoiceOnFieldSelect)}
        >
          <Ionicons
            name={autoVoiceOnFieldSelect ? "mic" : "mic-outline"}
            size={16}
            color={autoVoiceOnFieldSelect ? "#FFFFFF" : THEME.primary}
          />
          <Text
            style={[
              styles.autoVoiceText,
              autoVoiceOnFieldSelect && { color: "#FFFFFF" },
            ]}
          >
            ফিল্ড সিলেক্ট করলে স্বয়ংক্রিয় ভয়েস:{" "}
            {autoVoiceOnFieldSelect ? "চালু" : "বন্ধ"}
          </Text>
        </Pressable>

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

        <View style={styles.rowTwo}>
          <View style={{ flex: 1.2 }}>
            <Text style={styles.label}>মামলা নম্বর *</Text>
            <Controller
              control={control}
              name="caseNumber"
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  ref={(r) => {
                    inputRefs.current.caseNumber = r;
                  }}
                  style={[
                    styles.input,
                    activeField === "caseNumber" && styles.inputFocused,
                  ]}
                  placeholder="যেমন: ১২৫"
                  placeholderTextColor={THEME.textMuted}
                  returnKeyType="next"
                  onSubmitEditing={handleNextField}
                  value={value}
                  onChangeText={onChange}
                  onFocus={() => handleFieldFocus("caseNumber")}
                  onBlur={onBlur}
                />
              )}
            />
            {errors.caseNumber && (
              <Text style={styles.errorText}>{errors.caseNumber.message}</Text>
            )}
          </View>

          <View style={{ flex: 1.1 }}>
            <Text style={styles.label}>জি আর নম্বর</Text>
            <Controller
              control={control}
              name="grNumber"
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  ref={(r) => {
                    inputRefs.current.grNumber = r;
                  }}
                  style={[
                    styles.input,
                    activeField === "grNumber" && styles.inputFocused,
                  ]}
                  placeholder="ঐচ্ছিক"
                  placeholderTextColor={THEME.textMuted}
                  returnKeyType="next"
                  onSubmitEditing={handleNextField}
                  value={value}
                  onChangeText={onChange}
                  onFocus={() => handleFieldFocus("grNumber")}
                  onBlur={onBlur}
                />
              )}
            />
          </View>

          <View style={{ flex: 0.9 }}>
            <Text style={styles.label}>সাল</Text>
            <Controller
              control={control}
              name="caseYear"
              render={({ field: { value, onChange, onBlur } }) => (
                <TextInput
                  ref={(r) => {
                    inputRefs.current.caseYear = r;
                  }}
                  style={[
                    styles.input,
                    activeField === "caseYear" && styles.inputFocused,
                  ]}
                  placeholder="২০২৬"
                  placeholderTextColor={THEME.textMuted}
                  keyboardType="number-pad"
                  maxLength={4}
                  returnKeyType="next"
                  onSubmitEditing={handleNextField}
                  value={value}
                  onChangeText={onChange}
                  onFocus={() => handleFieldFocus("caseYear")}
                  onBlur={onBlur}
                />
              )}
            />
          </View>
        </View>

        <Text style={styles.label}>আপনার পক্ষ</Text>
        <Controller
          control={control}
          name="representedSide"
          render={({ field: { value, onChange } }) => (
            <View>
              <View style={styles.chipWrap}>
                {["বাদী পক্ষ", "বিবাদী পক্ষ"].map((side) => {
                  const selected = value === side;
                  return (
                    <Pressable
                      key={side}
                      onPress={() => onChange(side)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {side}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                style={[styles.input, { marginTop: 4 }]}
                placeholder="অথবা লিখুন (যেমন: বাদী পক্ষ / বিবাদী পক্ষ / আসামি পক্ষ)"
                placeholderTextColor={THEME.textMuted}
                value={value}
                onChangeText={onChange}
              />
            </View>
          )}
        />

        <Text style={styles.label}>পক্ষের নাম (বাদী) *</Text>
        <Controller
          control={control}
          name="partyName"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              ref={(r) => {
                inputRefs.current.partyName = r;
              }}
              style={[
                styles.input,
                activeField === "partyName" && styles.inputFocused,
              ]}
              placeholder="বাদীর নাম"
              placeholderTextColor={THEME.textMuted}
              returnKeyType="next"
              onSubmitEditing={handleNextField}
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("partyName")}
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
              ref={(r) => {
                inputRefs.current.oppositePartyName = r;
              }}
              style={[
                styles.input,
                activeField === "oppositePartyName" && styles.inputFocused,
              ]}
              placeholder="বিবাদীর নাম"
              placeholderTextColor={THEME.textMuted}
              returnKeyType="next"
              onSubmitEditing={handleNextField}
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("oppositePartyName")}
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
              strictSelection
              focused={activeField === "policeStation"}
              placeholder="তালিকা থেকে থানা নির্বাচন করুন"
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("policeStation")}
              onBlur={onBlur}
            />
          )}
        />

        <Text style={styles.label}>আদালতের নাম</Text>
        <Controller
          control={control}
          name="courtName"
          render={({ field: { value, onChange, onBlur } }) => (
            <ThanaAutocomplete
              strictSelection
              focused={activeField === "courtName"}
              options={KISHOREGANJ_COURTS}
              placeholder="তালিকা থেকে আদালত নির্বাচন করুন"
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("courtName")}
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
              ref={(r) => {
                inputRefs.current.sectionsAndAct = r;
              }}
              style={[
                styles.input,
                activeField === "sectionsAndAct" && styles.inputFocused,
              ]}
              placeholder="যেমন: দণ্ডবিধি ৪০৬/৪২০ ধারা"
              placeholderTextColor={THEME.textMuted}
              returnKeyType="next"
              onSubmitEditing={handleNextField}
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("sectionsAndAct")}
              onBlur={onBlur}
            />
          )}
        />

        {/* Calendar Date Pickers */}
        <View style={styles.rowTwo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>পূর্ববর্তী তারিখ</Text>
            <Pressable
              style={styles.dateBtn}
              onPress={() => setDatePickerTarget("filingDate")}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={THEME.primary}
              />
              <Text style={styles.dateBtnText} numberOfLines={1}>
                {filingDateVal
                  ? formatBanglaDate(filingDateVal)
                  : "তারিখ বাছাই করুন"}
              </Text>
            </Pressable>
            {errors.filingDate && (
              <Text style={styles.errorText}>{errors.filingDate.message}</Text>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.label}>পরবর্তী শুনানির তারিখ</Text>
            <Pressable
              style={styles.dateBtn}
              onPress={() => setDatePickerTarget("nextHearingDate")}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={THEME.primary}
              />
              <Text style={styles.dateBtnText} numberOfLines={1}>
                {nextHearingDateVal
                  ? formatBanglaDate(nextHearingDateVal)
                  : "তারিখ বাছাই করুন"}
              </Text>
            </Pressable>
            {errors.nextHearingDate && (
              <Text style={styles.errorText}>
                {errors.nextHearingDate.message}
              </Text>
            )}
          </View>
        </View>

        <Text style={styles.label}>মামলার অবস্থা *</Text>
        <Controller
          control={control}
          name="status"
          render={({ field: { value, onChange, onBlur } }) => (
            <View>
              <TextInput
                ref={(r) => {
                  inputRefs.current.status = r;
                }}
                style={[
                  styles.input,
                  { marginBottom: 8 },
                  activeField === "status" && styles.inputFocused,
                ]}
                placeholder="যেমন: তদন্ত, সমন, চার্জ, সাক্ষী বা যেকোনো অবস্থা লিখুন"
                placeholderTextColor={THEME.textMuted}
                returnKeyType="next"
                onSubmitEditing={handleNextField}
                value={value}
                onChangeText={onChange}
                onFocus={() => handleFieldFocus("status")}
                onBlur={onBlur}
              />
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
            </View>
          )}
        />
        {errors.status && (
          <Text style={styles.errorText}>{errors.status.message}</Text>
        )}

        <Text style={styles.label}>মক্কেলের মোবাইল নম্বর</Text>
        <Controller
          control={control}
          name="clientPhone"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              ref={(r) => {
                inputRefs.current.clientPhone = r;
              }}
              style={[
                styles.input,
                activeField === "clientPhone" && styles.inputFocused,
              ]}
              placeholder="01XXXXXXXXX"
              placeholderTextColor={THEME.textMuted}
              keyboardType="phone-pad"
              returnKeyType="next"
              onSubmitEditing={handleNextField}
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("clientPhone", true)}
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
              ref={(r) => {
                inputRefs.current.notes = r;
              }}
              style={[
                styles.input,
                styles.textArea,
                activeField === "notes" && styles.inputFocused,
              ]}
              placeholder="মামলার সংক্ষিপ্ত বিবরণ বা করণীয় লিখুন..."
              placeholderTextColor={THEME.textMuted}
              multiline
              numberOfLines={4}
              value={value}
              onChangeText={onChange}
              onFocus={() => handleFieldFocus("notes", true)}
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
              ? "সংরক্ষণ হচ্ছে..."
              : isEditing
                ? "পরিবর্তন সংরক্ষণ করুন"
                : "মামলা সংরক্ষণ করুন"}
          </Text>
        </Pressable>
      </ScrollView>

      <FloatingVoiceControl
        activeFieldLabel={FIELD_LABELS[activeField]}
        autoTriggerToken={autoTriggerToken}
        keyboardHeight={keyboardHeight}
        onTranscript={handleVoiceTranscript}
        onNextField={handleNextField}
      />

      <BanglaDatePickerModal
        visible={datePickerTarget !== null}
        title={
          datePickerTarget === "filingDate"
            ? "পূর্ববর্তী তারিখ বাছাই"
            : "পরবর্তী শুনানির তারিখ বাছাই"
        }
        value={
          datePickerTarget === "filingDate" ? filingDateVal : nextHearingDateVal
        }
        onSelect={(iso) => {
          if (datePickerTarget) {
            setValue(datePickerTarget, iso, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }
        }}
        onClose={() => setDatePickerTarget(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 16,
  },
  autoVoiceBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    marginBottom: 8,
  },
  autoVoiceBannerActive: {
    backgroundColor: THEME.primary,
  },
  autoVoiceText: {
    fontSize: 12,
    fontWeight: "700",
    color: THEME.primary,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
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
  inputFocused: {
    borderColor: THEME.primary,
    borderWidth: 1.5,
  },
  textArea: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  rowTwo: {
    flexDirection: "row",
    gap: 10,
  },
  dateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  dateBtnText: {
    fontSize: 13,
    color: THEME.text,
    fontWeight: "600",
    flex: 1,
  },
  timeInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timePickerBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  quickTimeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  quickTimeChip: {
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  quickTimeText: {
    fontSize: 11,
    fontWeight: "600",
    color: THEME.primary,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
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
    fontWeight: "600",
    color: THEME.textSecondary,
  },
  chipTextSelected: {
    color: "#FFFFFF",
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
    alignItems: "center",
    marginTop: 22,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
