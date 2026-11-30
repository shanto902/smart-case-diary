import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BatchCaseEntry } from '../../src/components/BatchCaseEntry';
import { ThanaAutocomplete } from '../../src/components/ThanaAutocomplete';
import { VoiceInputBar } from '../../src/components/VoiceInputBar';
import { THEME } from '../../src/constants/theme';
import {
  extractCaseFieldsFromText,
  ExtractionConfidence,
} from '../../src/services/extraction/caseExtractor';
import {
  getOfflineOcrEngine,
  OcrAvailability,
} from '../../src/services/ocr/ocrService';
import { CaseType } from '../../src/types/case';

export default function ExtractScreen() {
  const [entryMode, setEntryMode] = useState<'batch' | 'single'>('batch');
  const [ocrAvailability, setOcrAvailability] =
    useState<OcrAvailability | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [downloadingModel, setDownloadingModel] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');

  // Editable extracted fields
  const [caseType, setCaseType] = useState<CaseType | ''>('');
  const [caseNumber, setCaseNumber] = useState('');
  const [policeStation, setPoliceStation] = useState('');
  const [courtName, setCourtName] = useState('');
  const [partyName, setPartyName] = useState('');
  const [oppositePartyName, setOppositePartyName] = useState('');
  const [sectionsAndAct, setSectionsAndAct] = useState('');
  const [hearingDate, setHearingDate] = useState('');

  const [confidences, setConfidences] = useState<
    Record<string, ExtractionConfidence>
  >({});

  useEffect(() => {
    getOfflineOcrEngine().checkAvailability().then(setOcrAvailability);
  }, []);

  const runExtraction = (textToParse: string) => {
    const res = extractCaseFieldsFromText(textToParse);
    setCaseType(res.caseType.value);
    setCaseNumber(res.caseNumber.value);
    setPoliceStation(res.policeStation.value);
    setCourtName(res.courtName.value);
    setPartyName(res.partyName.value);
    setOppositePartyName(res.oppositePartyName.value);
    setSectionsAndAct(res.sectionsAndAct.value);
    setHearingDate(res.hearingDate.value);
    setConfidences({
      caseType: res.caseType.confidence,
      caseNumber: res.caseNumber.confidence,
      policeStation: res.policeStation.confidence,
      courtName: res.courtName.confidence,
      partyName: res.partyName.confidence,
      oppositePartyName: res.oppositePartyName.confidence,
      sectionsAndAct: res.sectionsAndAct.confidence,
      hearingDate: res.hearingDate.confidence,
    });
  };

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

    if (result.canceled || !result.assets?.[0]?.uri) return;

    const uri = result.assets[0].uri;
    setImageUri(uri);

    setOcrRunning(true);
    const ocrRes = await getOfflineOcrEngine().recognizeFromImageUri(uri);
    setOcrRunning(false);
    if (ocrRes.success && ocrRes.text) {
      setRawText(ocrRes.text);
      runExtraction(ocrRes.text);
    } else if (ocrRes.errorBn) {
      Alert.alert('অফলাইন OCR তথ্য', ocrRes.errorBn);
    }
  };

  const handleDownloadOcrModel = async () => {
    setDownloadingModel(true);
    const res = await getOfflineOcrEngine().downloadModels();
    setDownloadingModel(false);
    Alert.alert(res.success ? 'সফল' : 'ত্রুটি', res.messageBn);
    const refreshed = await getOfflineOcrEngine().checkAvailability();
    setOcrAvailability(refreshed);
  };

  const handleProceedToForm = () => {
    const payload = {
      caseType: caseType || 'সি আর',
      caseNumber,
      policeStation,
      courtName,
      partyName,
      oppositePartyName,
      sectionsAndAct,
      nextHearingDate: hearingDate,
      notes: rawText.trim(),
    };
    router.push({
      pathname: '/case/form',
      params: { prefill: JSON.stringify(payload) },
    });
  };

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
      <View style={styles.modeSwitch}>
        <Pressable
          style={[
            styles.modeBtn,
            entryMode === 'batch' && styles.modeBtnActive,
          ]}
          onPress={() => setEntryMode('batch')}
        >
          <Text
            style={[
              styles.modeBtnText,
              entryMode === 'batch' && styles.modeBtnTextActive,
            ]}
          >
            একাধিক মামলা (ডায়েরি ছবি)
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.modeBtn,
            entryMode === 'single' && styles.modeBtnActive,
          ]}
          onPress={() => setEntryMode('single')}
        >
          <Text
            style={[
              styles.modeBtnText,
              entryMode === 'single' && styles.modeBtnTextActive,
            ]}
          >
            টেক্সট বিশ্লেষণ
          </Text>
        </Pressable>
      </View>

      {entryMode === 'batch' ? (
        <BatchCaseEntry />
      ) : (
        <>
      <View style={styles.privacyCard}>
        <Ionicons name="lock-closed" size={16} color={THEME.primary} />
        <Text style={styles.privacyText}>
          সম্পূর্ণ অফলাইন প্রক্রিয়াকরণ: কোনো ছবি বা লেখা বাইরের সার্ভারে পাঠানো হয়
          না। কেবল প্রিন্টেড বাংলা নথির জন্য OCR সুপারিশকৃত।
        </Text>
      </View>

      <Text style={styles.sectionTitle}>১. নথির ছবি নির্বাচন (লোকাল)</Text>
      <View style={styles.btnRow}>
        <Pressable
          style={styles.outlineBtn}
          onPress={() => handlePickImage(false)}
        >
          <Ionicons name="images-outline" size={18} color={THEME.primary} />
          <Text style={styles.outlineBtnText}>গ্যালারি থেকে ছবি</Text>
        </Pressable>
        <Pressable
          style={styles.outlineBtn}
          onPress={() => handlePickImage(true)}
        >
          <Ionicons name="camera-outline" size={18} color={THEME.primary} />
          <Text style={styles.outlineBtnText}>ছবি তুলুন</Text>
        </Pressable>
      </View>

      {ocrAvailability && !ocrAvailability.available && (
        <View style={styles.ocrNotice}>
          <Text style={styles.ocrNoticeText}>{ocrAvailability.messageBn}</Text>
          {ocrAvailability.needsModelDownload && (
            <Pressable
              style={[
                styles.dlModelBtn,
                downloadingModel && { opacity: 0.6 },
              ]}
              disabled={downloadingModel}
              onPress={handleDownloadOcrModel}
            >
              <Text style={styles.dlModelBtnText}>
                {downloadingModel
                  ? 'ডাউনলোড হচ্ছে...'
                  : 'বাংলা OCR ডাটা (ben.traineddata) ডাউনলোড করুন'}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {ocrRunning && (
        <View style={styles.ocrRunningRow}>
          <ActivityIndicator size="small" color={THEME.primary} />
          <Text style={styles.ocrRunningText}>
            অফলাইনে ছবি থেকে লেখা পড়া হচ্ছে...
          </Text>
        </View>
      )}

      {imageUri && (
        <Image source={{ uri: imageUri }} style={styles.previewImage} />
      )}

      <Text style={styles.sectionTitle}>
        ২. বাংলা টেক্সট (ভয়েস / পেস্ট / সম্পাদনা)
      </Text>
      <VoiceInputBar
        activeFieldLabel="মামলার বিবরণ টেক্সট"
        onTranscript={(text) => {
          setRawText(text);
        }}
      />

      <TextInput
        style={styles.rawTextArea}
        multiline
        placeholder="এখানে মামলার তথ্য পেস্ট করুন বা ভয়েস দিয়ে বলুন..."
        placeholderTextColor={THEME.textMuted}
        value={rawText}
        onChangeText={setRawText}
      />

      <View style={styles.btnRow}>
        <Pressable
          style={styles.extractBtn}
          onPress={() => runExtraction(rawText)}
        >
          <Ionicons name="funnel-outline" size={16} color="#FFFFFF" />
          <Text style={styles.extractBtnText}>তথ্য বিশ্লেষণ করুন</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>
        ৩. শনাক্তকৃত তথ্য (প্রয়োজনে সংশোধন করুন)
      </Text>
      <Text style={styles.helperSubtext}>
        যে তথ্য নিশ্চিতভাবে পাওয়া যায়নি তা খালি রাখা হয়েছে।
      </Text>

      <ExtractedInput
        label="মামলার ধরন"
        value={caseType}
        confidence={confidences.caseType}
        onChangeText={(t) => setCaseType(t as CaseType)}
        placeholder="যেমন: সি আর"
      />
      <ExtractedInput
        label="মামলা নম্বর"
        value={caseNumber}
        confidence={confidences.caseNumber}
        onChangeText={setCaseNumber}
        placeholder="যেমন: ১২৫/২০২৬"
      />
      <View style={styles.fieldWrap}>
        <View style={styles.fieldLabelRow}>
          <Text style={styles.fieldLabel}>থানার নাম</Text>
          {confidences.policeStation && (
            <View
              style={[
                styles.confBadge,
                {
                  backgroundColor:
                    confidences.policeStation === 'high'
                      ? THEME.successLight
                      : confidences.policeStation === 'medium'
                        ? THEME.warningLight
                        : THEME.surfaceAlt,
                },
              ]}
            >
              <Text
                style={[
                  styles.confBadgeText,
                  {
                    color:
                      confidences.policeStation === 'high'
                        ? THEME.success
                        : confidences.policeStation === 'medium'
                          ? THEME.warning
                          : THEME.textMuted,
                  },
                ]}
              >
                {confidences.policeStation === 'high'
                  ? 'নিশ্চিত'
                  : confidences.policeStation === 'medium'
                    ? 'সম্ভাব্য'
                    : 'পাওয়া যায়নি'}
              </Text>
            </View>
          )}
        </View>
        <ThanaAutocomplete
          value={policeStation}
          onChangeText={setPoliceStation}
          placeholder="থানা নির্বাচন বা লিখুন"
        />
      </View>
      <ExtractedInput
        label="পক্ষের নাম"
        value={partyName}
        confidence={confidences.partyName}
        onChangeText={setPartyName}
        placeholder="বাদীর নাম"
      />
      <ExtractedInput
        label="বিপক্ষের নাম"
        value={oppositePartyName}
        confidence={confidences.oppositePartyName}
        onChangeText={setOppositePartyName}
        placeholder="বিবাদীর নাম"
      />
      <ExtractedInput
        label="সংশ্লিষ্ট আইন ও ধারা"
        value={sectionsAndAct}
        confidence={confidences.sectionsAndAct}
        onChangeText={setSectionsAndAct}
        placeholder="যেমন: ৪০৬/৪২০"
      />
      <ExtractedInput
        label="আদালতের নাম"
        value={courtName}
        confidence={confidences.courtName}
        onChangeText={setCourtName}
        placeholder="আদালতের নাম"
      />
      <ExtractedInput
        label="শুনানির তারিখ (YYYY-MM-DD)"
        value={hearingDate}
        confidence={confidences.hearingDate}
        onChangeText={setHearingDate}
        placeholder="YYYY-MM-DD"
      />

      <Pressable style={styles.proceedBtn} onPress={handleProceedToForm}>
        <Text style={styles.proceedBtnText}>
          এই তথ্য দিয়ে নতুন মামলা তৈরি করুন
        </Text>
        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
      </Pressable>
        </>
      )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ExtractedInput({
  label,
  value,
  confidence,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  confidence?: ExtractionConfidence;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const badgeText =
    confidence === 'high'
      ? 'নিশ্চিত'
      : confidence === 'medium'
        ? 'সম্ভাব্য'
        : confidence === 'none'
          ? 'পাওয়া যায়নি'
          : null;

  const badgeBg =
    confidence === 'high'
      ? THEME.successLight
      : confidence === 'medium'
        ? THEME.warningLight
        : THEME.surfaceAlt;

  const badgeColor =
    confidence === 'high'
      ? THEME.success
      : confidence === 'medium'
        ? THEME.warning
        : THEME.textMuted;

  return (
    <View style={styles.fieldWrap}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {badgeText && (
          <View style={[styles.confBadge, { backgroundColor: badgeBg }]}>
            <Text style={[styles.confBadgeText, { color: badgeColor }]}>
              {badgeText}
            </Text>
          </View>
        )}
      </View>
      <TextInput
        style={styles.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={THEME.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { padding: 16, paddingBottom: 40 },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: THEME.surface,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  modeBtnTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  privacyCard: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: THEME.primaryLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: THEME.primary,
    lineHeight: 18,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.text,
    marginTop: 12,
    marginBottom: 8,
  },
  helperSubtext: {
    fontSize: 12,
    color: THEME.textMuted,
    marginBottom: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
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
  ocrNotice: {
    backgroundColor: THEME.warningLight,
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  ocrNoticeText: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 18,
  },
  dlModelBtn: {
    marginTop: 8,
    backgroundColor: THEME.warning,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  dlModelBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  ocrRunningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  ocrRunningText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.primary,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    resizeMode: 'contain',
    backgroundColor: '#E5E7EB',
    marginBottom: 10,
  },
  rawTextArea: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: 14,
    color: THEME.text,
    marginBottom: 10,
  },
  extractBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 11,
  },
  extractBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  confBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  confBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  fieldInput: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: THEME.text,
  },
  proceedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 14,
  },
  proceedBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
