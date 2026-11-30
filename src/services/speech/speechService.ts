import { Platform } from 'react-native';

export interface SpeechAvailability {
  nativeModuleAvailable: boolean;
  permissionGranted: boolean;
  bnBdSupported: boolean;
  bnBdOfflineInstalled: boolean;
  canDownloadOfflineModel: boolean;
  messageBn: string;
}

export interface OfflineSpeechEngine {
  readonly id: string;
  readonly locale: string;
  checkAvailability(): Promise<SpeechAvailability>;
  triggerOfflineModelDownload(): Promise<boolean>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function loadSpeechModule(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-speech-recognition');
    return pkg?.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

function isBanglaLocale(locale: string): boolean {
  const norm = locale.toLowerCase().replace('_', '-');
  return norm === 'bn-bd' || norm === 'bn-in' || norm === 'bn';
}

class ExpoBanglaSpeechEngine implements OfflineSpeechEngine {
  readonly id = 'expo-speech-recognition-bn-bd';
  readonly locale = 'bn-BD';

  async checkAvailability(): Promise<SpeechAvailability> {
    if (Platform.OS === 'web') {
      return {
        nativeModuleAvailable: false,
        permissionGranted: false,
        bnBdSupported: false,
        bnBdOfflineInstalled: false,
        canDownloadOfflineModel: false,
        messageBn:
          'ওয়েব ব্রাউজারে বাংলা ভয়েস রিকগনিশন সমর্থিত নয়। Android বা iOS APK/Development Build ব্যবহার করুন।',
      };
    }

    const mod = loadSpeechModule();
    if (!mod) {
      return {
        nativeModuleAvailable: false,
        permissionGranted: false,
        bnBdSupported: false,
        bnBdOfflineInstalled: false,
        canDownloadOfflineModel: false,
        messageBn:
          'নেটিভ স্পিচ রিকগনিশন মডিউল পাওয়া যায়নি (Expo Go-তে অন্তর্ভুক্ত নয়; APK / Development Build প্রয়োজন)।',
      };
    }

    try {
      const perm = await mod.getPermissionsAsync();
      const permissionGranted = Boolean(perm?.granted);

      const supported = await mod.getSupportedLocales({});
      const allLocales: string[] = supported?.locales ?? [];
      const installedLocales: string[] = supported?.installedLocales ?? [];

      const bnBdSupported = allLocales.some(isBanglaLocale);
      const bnBdOfflineInstalled = installedLocales.some(isBanglaLocale);

      return {
        nativeModuleAvailable: true,
        permissionGranted,
        bnBdSupported,
        bnBdOfflineInstalled,
        canDownloadOfflineModel: Platform.OS === 'android' && !bnBdOfflineInstalled,
        messageBn: bnBdOfflineInstalled
          ? 'বাংলা (bn-BD) অফলাইন ও সিস্টেম ভয়েস রিকগনিশন প্রস্তুত।'
          : bnBdSupported
            ? 'বাংলা (bn-BD) সিস্টেম ভয়েস রিকগনিশন সক্রিয় আছে।'
            : 'বাংলা (bn-BD) ভয়েস রিকগনিশন সক্রিয় (ডিভাইসের ডিফল্ট স্পিচ ইঞ্জিন ব্যবহার হবে)।',
      };
    } catch {
      return {
        nativeModuleAvailable: true,
        permissionGranted: false,
        bnBdSupported: true,
        bnBdOfflineInstalled: false,
        canDownloadOfflineModel: false,
        messageBn: 'স্পিচ রিকগনিশন মডিউল সক্রিয় আছে।',
      };
    }
  }

  async triggerOfflineModelDownload(): Promise<boolean> {
    const mod = loadSpeechModule();
    if (!mod || Platform.OS !== 'android') return false;
    try {
      const res = await mod.androidTriggerOfflineModelDownload({
        locale: this.locale,
      });
      return res?.status === 'opened_dialog' || res?.status === 'download_success';
    } catch {
      return false;
    }
  }
}

let activeSpeechEngine: OfflineSpeechEngine = new ExpoBanglaSpeechEngine();

export function setOfflineSpeechEngine(engine: OfflineSpeechEngine): void {
  activeSpeechEngine = engine;
}

export function getOfflineSpeechEngine(): OfflineSpeechEngine {
  return activeSpeechEngine;
}
