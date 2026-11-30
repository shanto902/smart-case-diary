import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { toEnglishDigits } from '../../utils/bangla';

export type QuickLockMethod = 'none' | 'pin' | 'biometric';

const METHOD_KEY = 'scd_quick_lock_method';
const PIN_KEY = 'scd_quick_lock_pin';

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getQuickLockMethod(): Promise<QuickLockMethod> {
  const val = await getItem(METHOD_KEY);
  if (val === 'pin' || val === 'biometric') {
    return val;
  }
  return 'none';
}

export async function setQuickLockNone(): Promise<void> {
  await setItem(METHOD_KEY, 'none');
  await deleteItem(PIN_KEY);
}

export async function setQuickLockPin(rawPin: string): Promise<{
  success: boolean;
  messageBn: string;
}> {
  const cleanPin = toEnglishDigits(rawPin).replace(/\D/g, '');
  if (cleanPin.length < 4 || cleanPin.length > 6) {
    return {
      success: false,
      messageBn: 'পিন কোড ৪ থেকে ৬ সংখ্যার হতে হবে।',
    };
  }
  await setItem(PIN_KEY, cleanPin);
  await setItem(METHOD_KEY, 'pin');
  return {
    success: true,
    messageBn: 'দ্রুত লগইনের জন্য পিন কোড সেট করা হয়েছে।',
  };
}

export async function verifyQuickLockPin(rawPin: string): Promise<boolean> {
  const cleanInput = toEnglishDigits(rawPin).replace(/\D/g, '');
  const saved = await getItem(PIN_KEY);
  return Boolean(saved && cleanInput === saved);
}

export interface BiometricStatus {
  available: boolean;
  enrolled: boolean;
  messageBn: string;
}

export async function getBiometricStatus(): Promise<BiometricStatus> {
  if (Platform.OS === 'web') {
    return {
      available: false,
      enrolled: false,
      messageBn: 'ওয়েব ব্রাউজারে বায়োমেট্রিক লগইন সমর্থিত নয়।',
    };
  }
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) {
      return {
        available: false,
        enrolled: false,
        messageBn: 'এই ডিভাইসে বায়োমেট্রিক সেন্সর (ফিঙ্গারপ্রিন্ট/ফেস) নেই।',
      };
    }
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!isEnrolled) {
      return {
        available: true,
        enrolled: false,
        messageBn:
          'ডিভাইসের সেটিংসে এখনো কোনো ফিঙ্গারপ্রিন্ট বা ফেস আইডি যুক্ত করা হয়নি।',
      };
    }
    return {
      available: true,
      enrolled: true,
      messageBn: 'বায়োমেট্রিক (ফিঙ্গারপ্রিন্ট / ফেস আইডি) প্রস্তুত।',
    };
  } catch {
    return {
      available: false,
      enrolled: false,
      messageBn: 'বায়োমেট্রিক সক্ষমতা যাচাই করা যায়নি।',
    };
  }
}

export async function authenticateBiometric(): Promise<{
  success: boolean;
  messageBn: string;
}> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'স্মার্ট কেস ডায়েরি আনলক করুন',
      cancelLabel: 'বাতিল',
      disableDeviceFallback: false,
    });

    if (result.success) {
      return { success: true, messageBn: 'বায়োমেট্রিক যাচাই সফল।' };
    }
    return {
      success: false,
      messageBn: 'বায়োমেট্রিক যাচাই বাতিল বা ব্যর্থ হয়েছে।',
    };
  } catch {
    return {
      success: false,
      messageBn: 'বায়োমেট্রিক যাচাই চালু করা যায়নি।',
    };
  }
}

export async function enableQuickLockBiometric(): Promise<{
  success: boolean;
  messageBn: string;
}> {
  const status = await getBiometricStatus();
  if (!status.available || !status.enrolled) {
    return { success: false, messageBn: status.messageBn };
  }

  const authRes = await authenticateBiometric();
  if (!authRes.success) {
    return authRes;
  }

  await setItem(METHOD_KEY, 'biometric');
  return {
    success: true,
    messageBn: 'দ্রুত লগইনের জন্য বায়োমেট্রিক সক্রিয় করা হয়েছে।',
  };
}
