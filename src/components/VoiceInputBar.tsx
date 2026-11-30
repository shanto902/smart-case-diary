import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../constants/theme';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';

interface VoiceInputBarProps {
  activeFieldLabel: string;
  onTranscript: (text: string, isFinal: boolean) => void;
}

export function VoiceInputBar({
  activeFieldLabel,
  onTranscript,
}: VoiceInputBarProps) {
  const {
    isListening,
    locale,
    error,
    isVoiceModuleAvailable,
    startListening,
    stopListening,
    switchLocale,
  } = useVoiceRecognition({
    defaultLocale: 'bn-BD',
    onResult: (text, isFinal) => {
      onTranscript(text, isFinal);
    },
  });

  const handleToggleListening = async () => {
    if (isListening) {
      stopListening();
      return;
    }
    await startListening(locale);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.infoCol}>
          <Text style={styles.title}>বাংলা ভয়েস ইনপুট ({locale})</Text>
          <Text style={styles.subtitle}>
            নির্বাচিত ফিল্ড: <Text style={styles.bold}>{activeFieldLabel}</Text>
          </Text>
        </View>

        <Pressable
          onPress={() => switchLocale(locale === 'bn-BD' ? 'en-US' : 'bn-BD')}
          style={styles.langBtn}
        >
          <Text style={styles.langBtnText}>
            {locale === 'bn-BD' ? 'বাংলা' : 'EN'}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleToggleListening}
          style={[
            styles.micBtn,
            isListening && styles.micBtnActive,
            !isVoiceModuleAvailable && styles.micBtnDisabled,
          ]}
        >
          <Ionicons
            name={isListening ? 'stop-circle' : 'mic'}
            size={20}
            color="#FFFFFF"
          />
          <Text style={styles.micBtnText}>
            {isListening ? 'থামুন' : 'বলুন'}
          </Text>
        </Pressable>
      </View>

      {!isVoiceModuleAvailable && (
        <View style={styles.noticeBox}>
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={THEME.warning}
          />
          <Text style={styles.noticeText}>
            ভয়েস ইনপুটের জন্য APK / Development Build প্রয়োজন (Expo Go বা Web-এ
            নেটিভ স্পিচ মডিউল নেই)।
          </Text>
        </View>
      )}

      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  infoCol: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.primary,
  },
  subtitle: {
    fontSize: 12,
    color: THEME.textSecondary,
    marginTop: 2,
  },
  bold: {
    fontWeight: '700',
    color: THEME.text,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: THEME.primaryLight,
  },
  langBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  micBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  micBtnActive: {
    backgroundColor: THEME.danger,
  },
  micBtnDisabled: {
    backgroundColor: '#6B7280',
  },
  micBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  noticeBox: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    backgroundColor: THEME.warningLight,
    padding: 10,
    borderRadius: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    color: '#78350F',
    lineHeight: 18,
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: THEME.danger,
  },
});
