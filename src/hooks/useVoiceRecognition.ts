import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';

// Gracefully load native speech recognition so running in Expo Go or Web never crashes
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ExpoSpeechRecognitionModule: any = null;
let useSpeechRecognitionEvent: (
  event: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  listener: (event: any) => void
) => void = () => {};
let isVoiceModuleAvailable = false;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const speechModule = require('expo-speech-recognition');
  ExpoSpeechRecognitionModule = speechModule.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = speechModule.useSpeechRecognitionEvent;
  isVoiceModuleAvailable = Boolean(ExpoSpeechRecognitionModule);
} catch {
  isVoiceModuleAvailable = false;
}

export type VoiceLocale = 'bn-BD' | 'en-US';

export interface UseVoiceRecognitionOptions {
  defaultLocale?: VoiceLocale;
  onResult?: (transcript: string, isFinal: boolean) => void;
  onFinalResult?: (transcript: string) => void;
  onError?: (error: string) => void;
}

const BANGLA_LEGAL_CONTEXTUAL_STRINGS = [
  'মামলার ধরন',
  'সি আর',
  'জি আর',
  'দেওয়ানী',
  'ফৌজদারি',
  'আপিল',
  'রিভিশন',
  'মিস কেস',
  'থানা',
  'কিশোরগঞ্জ সদর',
  'ভৈরব',
  'বাজিতপুর',
  'কটিয়াদী',
  'পাকুন্দিয়া',
  'হোসেনপুর',
  'করিমগঞ্জ',
  'তাড়াইল',
  'ইটনা',
  'মিঠামইন',
  'অষ্টগ্রাম',
  'নিকলী',
  'কুলিয়ারচর',
  'মামলা নম্বর',
  'পক্ষ',
  'বিপক্ষ',
  'বাদী',
  'বিবাদী',
  'ধারা',
  'দণ্ডবিধি',
  'আদালত',
  'জেলা জজ',
  'দায়রা জজ',
  'যুগ্ম জেলা জজ',
  'সহকারী জজ',
  'জুডিসিয়াল ম্যাজিস্ট্রেট',
  'আমলী',
  'নারী ও শিশু নির্যাতন দমন ট্রাইব্যুনাল',
  'পারিবারিক আদালত',
  'ল্যান্ড সার্ভে ট্রাইব্যুনাল',
  'শুনানি',
  'তারিখ',
];

const ENGLISH_LEGAL_CONTEXTUAL_STRINGS = [
  'CR case',
  'GR case',
  'civil',
  'criminal',
  'appeal',
  'revision',
  'section',
  'court',
  'hearing',
  'thana',
  'Kishoreganj',
];

export function useVoiceRecognition(options: UseVoiceRecognitionOptions = {}) {
  const initialLocale: VoiceLocale = options.defaultLocale || 'bn-BD';

  const [locale, setLocale] = useState<VoiceLocale>(initialLocale);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const isListeningRef = useRef(false);
  const isStartingRef = useRef(false);
  const lastVolumeUpdateRef = useRef(0);
  const currentLocaleRef = useRef(locale);
  const onResultRef = useRef(options.onResult);
  const onFinalResultRef = useRef(options.onFinalResult);
  const onErrorRef = useRef(options.onError);

  useEffect(() => {
    currentLocaleRef.current = locale;
  }, [locale]);

  useEffect(() => {
    onResultRef.current = options.onResult;
  }, [options.onResult]);

  useEffect(() => {
    onFinalResultRef.current = options.onFinalResult;
  }, [options.onFinalResult]);

  useEffect(() => {
    onErrorRef.current = options.onError;
  }, [options.onError]);

  useSpeechRecognitionEvent('start', () => {
    isListeningRef.current = true;
    isStartingRef.current = false;
    setIsListening(true);
    setError(null);
  });

  useSpeechRecognitionEvent('result', (event) => {
    const rawText = event.results?.[0]?.transcript || '';
    setTranscript(rawText);

    if (rawText) {
      onResultRef.current?.(rawText, Boolean(event.isFinal));
    }
    if (event.isFinal && rawText.trim().length > 0) {
      onFinalResultRef.current?.(rawText.trim());
    }
  });

  useSpeechRecognitionEvent('volumechange', (event) => {
    const now = Date.now();
    if (now - lastVolumeUpdateRef.current > 120) {
      lastVolumeUpdateRef.current = now;
      const normalized = Math.max(0, Math.min(1, (event.value + 2) / 10));
      setVolume(normalized);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    isListeningRef.current = false;
    isStartingRef.current = false;
    setIsListening(false);
    setVolume(0);

    if (event.error === 'no-speech') {
      const msg = 'কোনো কথা শোনা যায়নি। অনুগ্রহ করে আবার বলুন।';
      setError(msg);
      onErrorRef.current?.(msg);
    } else if (event.error !== 'aborted') {
      const msg =
        event.message || 'ভয়েস রিকগনিশনে সমস্যা হয়েছে। আবার চেষ্টা করুন।';
      setError(msg);
      onErrorRef.current?.(msg);
    }
  });

  useSpeechRecognitionEvent('end', () => {
    isListeningRef.current = false;
    isStartingRef.current = false;
    setIsListening(false);
    setVolume(0);
  });

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (!isVoiceModuleAvailable || !ExpoSpeechRecognitionModule) {
      return false;
    }
    try {
      const result =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (result.granted) {
        return true;
      }

      Alert.alert(
        'মাইক্রোফোনের অনুমতি প্রয়োজন',
        'বাংলা ভয়েস ইনপুটের জন্য মাইক্রোফোন ও স্পিচ রিকগনিশনের অনুমতি দিন।',
        [
          { text: 'বাতিল', style: 'cancel' },
          {
            text: 'সেটিংস খুলুন',
            onPress: () => {
              if (Platform.OS === 'ios') {
                Linking.openURL('app-settings:');
              } else {
                Linking.openSettings();
              }
            },
          },
        ]
      );
      return false;
    } catch {
      return false;
    }
  }, []);

  const startListening = useCallback(
    async (targetLocale?: VoiceLocale): Promise<boolean> => {
      if (isStartingRef.current || isListeningRef.current) {
        return true;
      }

      isStartingRef.current = true;
      const chosenLocale = targetLocale || currentLocaleRef.current;
      currentLocaleRef.current = chosenLocale;
      setLocale(chosenLocale);
      setError(null);
      setTranscript('');

      if (!isVoiceModuleAvailable || !ExpoSpeechRecognitionModule) {
        setError(
          Platform.OS === 'web'
            ? 'ওয়েব ব্রাউজারে ভয়েস রিকগনিশন সমর্থিত নয়।'
            : 'ভয়েস রিকগনিশনের জন্য Development Build / APK প্রয়োজন (Expo Go-তে নেটিভ স্পিচ মডিউল নেই)।'
        );
        isStartingRef.current = false;
        return false;
      }

      try {
        const granted = await requestPermissions();
        if (!granted) {
          isStartingRef.current = false;
          return false;
        }

        let actualLang: string = chosenLocale;
        try {
          const supported =
            await ExpoSpeechRecognitionModule.getSupportedLocales({});
          const allLocales: string[] = supported?.locales || [];

          if (chosenLocale.startsWith('bn')) {
            if (allLocales.includes('bn-BD')) {
              actualLang = 'bn-BD';
            } else if (allLocales.includes('bn-IN')) {
              actualLang = 'bn-IN';
            } else if (allLocales.includes('bn')) {
              actualLang = 'bn';
            } else {
              actualLang = 'bn-BD';
            }
          } else {
            if (allLocales.includes('en-US')) {
              actualLang = 'en-US';
            } else if (allLocales.includes('en-IN')) {
              actualLang = 'en-IN';
            } else {
              actualLang = 'en-US';
            }
          }
        } catch {
          actualLang = chosenLocale;
        }

        const biasingKeywords = chosenLocale.startsWith('bn')
          ? BANGLA_LEGAL_CONTEXTUAL_STRINGS
          : ENGLISH_LEGAL_CONTEXTUAL_STRINGS;

        // From amar-khoroch: requiresOnDeviceRecognition: false avoids Android 13+ error 11
        // when OEM offline language packs are missing, using system SpeechRecognizer cleanly.
        ExpoSpeechRecognitionModule.start({
          lang: actualLang,
          interimResults: true,
          continuous: false,
          addsPunctuation: true,
          requiresOnDeviceRecognition: false,
          contextualStrings: biasingKeywords,
        });

        isStartingRef.current = false;
        return true;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'ভয়েস রিকগনিশন শুরু করা যায়নি।'
        );
        isListeningRef.current = false;
        isStartingRef.current = false;
        setIsListening(false);
        return false;
      }
    },
    [requestPermissions]
  );

  const stopListening = useCallback(() => {
    if (!isVoiceModuleAvailable || !ExpoSpeechRecognitionModule) return;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      // ignore
    }
  }, []);

  const abortListening = useCallback(() => {
    try {
      isListeningRef.current = false;
      isStartingRef.current = false;
      setIsListening(false);
      setVolume(0);
      if (isVoiceModuleAvailable && ExpoSpeechRecognitionModule) {
        ExpoSpeechRecognitionModule.abort();
      }
    } catch {
      // ignore
    }
  }, []);

  const switchLocale = useCallback(
    async (newLocale: VoiceLocale) => {
      if (newLocale === currentLocaleRef.current) return;
      setLocale(newLocale);
      currentLocaleRef.current = newLocale;
      setError(null);
      setTranscript('');

      if (isListeningRef.current && isVoiceModuleAvailable && ExpoSpeechRecognitionModule) {
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {
          // ignore
        }
        isListeningRef.current = false;
        isStartingRef.current = false;
        setIsListening(false);
        setVolume(0);
        setTimeout(() => {
          startListening(newLocale);
        }, 150);
      }
    },
    [startListening]
  );

  return {
    isListening,
    transcript,
    volume,
    locale,
    error,
    isVoiceModuleAvailable,
    startListening,
    stopListening,
    abortListening,
    switchLocale,
    setTranscript,
  };
}
