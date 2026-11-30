import { NativeModules, Platform } from 'react-native';
import {
  downloadBanglaTessdata,
  getTessdataStatus,
} from './tessdataManager';

export interface OcrAvailability {
  available: boolean;
  nativeModuleAvailable: boolean;
  needsModelDownload: boolean;
  engineName: string;
  supportsBangla: boolean;
  messageBn: string;
}

export interface OcrRecognitionResult {
  success: boolean;
  text: string;
  engineName: string;
  errorBn?: string;
}

export interface OfflineOcrEngine {
  readonly id: string;
  readonly name: string;
  checkAvailability(): Promise<OcrAvailability>;
  downloadModels(): Promise<{ success: boolean; messageBn: string }>;
  recognizeFromImageUri(imageUri: string): Promise<OcrRecognitionResult>;
}

interface NativeTesseractModule {
  recognizeImage(
    imageUri: string,
    dataPath: string,
    languages: string
  ): Promise<string>;
}

function getNativeTesseractModule(): NativeTesseractModule | null {
  if (Platform.OS !== 'android') return null;
  const mod = NativeModules.TesseractOcr as NativeTesseractModule | undefined;
  if (mod && typeof mod.recognizeImage === 'function') {
    return mod;
  }
  return null;
}

class NativeTesseractOcrEngine implements OfflineOcrEngine {
  readonly id = 'tesseract4android-ben-offline';
  readonly name = 'Tesseract 5 Offline (ben + eng)';

  async checkAvailability(): Promise<OcrAvailability> {
    const mod = getNativeTesseractModule();
    if (!mod) {
      return {
        available: false,
        nativeModuleAvailable: false,
        needsModelDownload: false,
        engineName: this.name,
        supportsBangla: true,
        messageBn:
          Platform.OS === 'android'
            ? 'নেটিভ Tesseract OCR মডিউল এই বিল্ডে নেই। ./build-apk.sh দিয়ে নতুন APK বিল্ড করুন।'
            : 'অফলাইন Tesseract OCR বর্তমানে কেবল Android APK বিল্ডে সক্রিয়।',
      };
    }

    const status = getTessdataStatus();
    if (!status.benInstalled) {
      return {
        available: false,
        nativeModuleAvailable: true,
        needsModelDownload: true,
        engineName: this.name,
        supportsBangla: true,
        messageBn:
          'নেটিভ Tesseract প্রস্তুত, তবে বাংলা OCR ডাটা (ben.traineddata, ~৫ MB) এখনো ডাউনলোড করা হয়নি। নিচের বাটনে ট্যাপ করে একবার ডাউনলোড করুন।',
      };
    }

    return {
      available: true,
      nativeModuleAvailable: true,
      needsModelDownload: false,
      engineName: this.name,
      supportsBangla: true,
      messageBn:
        'অফলাইন বাংলা OCR (ben.traineddata + eng) সক্রিয় আছে। প্রিন্টেড বাংলা নথির জন্য সর্বোত্তম।',
    };
  }

  async downloadModels(): Promise<{ success: boolean; messageBn: string }> {
    return downloadBanglaTessdata();
  }

  async recognizeFromImageUri(imageUri: string): Promise<OcrRecognitionResult> {
    const mod = getNativeTesseractModule();
    if (!mod) {
      return {
        success: false,
        text: '',
        engineName: this.name,
        errorBn:
          'এই বিল্ডে নেটিভ Tesseract OCR মডিউল পাওয়া যায়নি। ./build-apk.sh দিয়ে APK পুনরায় বিল্ড করুন।',
      };
    }

    const status = getTessdataStatus();
    if (!status.benInstalled) {
      return {
        success: false,
        text: '',
        engineName: this.name,
        errorBn:
          'বাংলা OCR ডাটা (ben.traineddata) ডাউনলোড করা নেই। আগে মডেল ডাউনলোড করুন।',
      };
    }

    const languages = status.engInstalled ? 'ben+eng' : 'ben';
    try {
      const text = await mod.recognizeImage(imageUri, status.dataPath, languages);
      return {
        success: true,
        text: text ?? '',
        engineName: this.name,
      };
    } catch (err) {
      return {
        success: false,
        text: '',
        engineName: this.name,
        errorBn:
          err instanceof Error
            ? `অফলাইন OCR ব্যর্থ হয়েছে: ${err.message}`
            : 'অফলাইন OCR প্রক্রিয়ায় ত্রুটি ঘটেছে।',
      };
    }
  }
}

let activeOcrEngine: OfflineOcrEngine = new NativeTesseractOcrEngine();

export function setOfflineOcrEngine(engine: OfflineOcrEngine): void {
  activeOcrEngine = engine;
}

export function getOfflineOcrEngine(): OfflineOcrEngine {
  return activeOcrEngine;
}
