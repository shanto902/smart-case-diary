import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../constants/theme';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { usePreferencesStore } from '../store/usePreferencesStore';

interface FloatingVoiceControlProps {
  activeFieldLabel: string;
  autoTriggerToken: number;
  keyboardHeight: number;
  onTranscript: (text: string, isFinal: boolean) => void;
  onNextField?: () => void;
}

export function FloatingVoiceControl({
  activeFieldLabel,
  autoTriggerToken,
  keyboardHeight,
  onTranscript,
  onNextField,
}: FloatingVoiceControlProps) {
  const insets = useSafeAreaInsets();
  const { voiceButtonSide, autoVoiceOnFieldSelect } = usePreferencesStore();
  const prevTokenRef = useRef(autoTriggerToken);

  const {
    isListening,
    locale,
    error,
    isVoiceModuleAvailable,
    startListening,
    stopListening,
    abortListening,
  } = useVoiceRecognition({
    defaultLocale: 'bn-BD',
    onResult: (text, isFinal) => {
      onTranscript(text, isFinal);
    },
  });

  useEffect(() => {
    if (
      autoTriggerToken !== prevTokenRef.current &&
      autoVoiceOnFieldSelect &&
      isVoiceModuleAvailable
    ) {
      prevTokenRef.current = autoTriggerToken;
      if (isListening) {
        abortListening();
        setTimeout(() => {
          void startListening(locale);
        }, 120);
      } else {
        void startListening(locale);
      }
    } else {
      prevTokenRef.current = autoTriggerToken;
    }
  }, [
    autoTriggerToken,
    autoVoiceOnFieldSelect,
    isVoiceModuleAvailable,
    isListening,
    locale,
    abortListening,
    startListening,
  ]);

  const handleToggle = async () => {
    if (isListening) {
      stopListening();
      return;
    }
    await startListening(locale);
  };

  const bottomOffset =
    keyboardHeight > 0 ? keyboardHeight + 28 : Math.max(insets.bottom, 12);

  const isLeft = voiceButtonSide === 'left';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        { bottom: bottomOffset },
        isLeft ? styles.alignLeft : styles.alignRight,
      ]}
    >
      {(isListening || !!error) && (
        <View style={styles.statusPill}>
          <Text style={styles.statusText} numberOfLines={2}>
            {error
              ? error
              : `শুনছি (${activeFieldLabel}) — ${locale === 'bn-BD' ? 'বাংলা' : 'EN'}`}
          </Text>
        </View>
      )}

      <View
        style={[
          styles.controlsRow,
          isLeft ? styles.rowNormal : styles.rowReverse,
        ]}
      >
        <Pressable
          onPress={handleToggle}
          style={[
            styles.micFab,
            isListening && styles.micFabActive,
            !isVoiceModuleAvailable && styles.micFabDisabled,
          ]}
        >
          <Ionicons
            name={isListening ? 'stop' : 'mic'}
            size={22}
            color="#FFFFFF"
          />
        </Pressable>

        {onNextField && (
          <Pressable onPress={onNextField} style={styles.nextPill}>
            <Text style={styles.nextPillText}>পরবর্তী</Text>
            <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 50,
    maxWidth: '88%',
  },
  alignLeft: {
    left: 14,
    alignItems: 'flex-start',
  },
  alignRight: {
    right: 14,
    alignItems: 'flex-end',
  },
  statusPill: {
    backgroundColor: 'rgba(17, 24, 39, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginBottom: 6,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  controlsRow: {
    alignItems: 'center',
    gap: 8,
  },
  rowNormal: {
    flexDirection: 'row',
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  micFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  micFabActive: {
    backgroundColor: THEME.danger,
  },
  micFabDisabled: {
    backgroundColor: '#6B7280',
  },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    elevation: 3,
  },
  nextPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
