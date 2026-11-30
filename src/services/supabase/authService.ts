import { Session, User } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { toEnglishDigits } from '../../utils/bangla';
import { getSupabaseClient } from './client';

export interface AuthResult {
  success: boolean;
  user: User | null;
  session: Session | null;
  messageBn: string;
}

const SAVED_PHONE_KEY = 'scd_user_phone';

/**
 * Normalizes Bangladeshi mobile numbers (including Bangla digits) to E.164 (+8801XXXXXXXXX).
 */
export function normalizeBdPhone(rawPhone: string): string {
  const digits = toEnglishDigits(rawPhone).replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) {
    return digits;
  }
  if (digits.startsWith('880') && digits.length === 13) {
    return `+${digits}`;
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return `+88${digits}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `+880${digits}`;
  }
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export async function saveLocalUserPhone(phone: string): Promise<void> {
  if (!phone) return;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVED_PHONE_KEY, phone);
    }
    return;
  }
  await SecureStore.setItemAsync(SAVED_PHONE_KEY, phone);
}

export async function getLocalUserPhone(): Promise<string> {
  if (Platform.OS === 'web') {
    return (
      (typeof localStorage !== 'undefined'
        ? localStorage.getItem(SAVED_PHONE_KEY)
        : null) ?? ''
    );
  }
  return (await SecureStore.getItemAsync(SAVED_PHONE_KEY)) ?? '';
}

export async function getStoredSession(): Promise<Session | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session ?? null;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getStoredSession();
  return session?.user ?? null;
}

export async function signInWithEmailOrPhone(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      user: null,
      session: null,
      messageBn:
        'Supabase কনফিগার করা নেই (.env ফাইলে URL ও Publishable Key যুক্ত করুন)।',
    };
  }

  const trimmed = identifier.trim();
  try {
    if (trimmed.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmed,
        password,
      });
      if (error) {
        return {
          success: false,
          user: null,
          session: null,
          messageBn: `লগইন ব্যর্থ হয়েছে: ${error.message}`,
        };
      }
      const metaPhone = data.user?.user_metadata?.phone;
      if (typeof metaPhone === 'string' && metaPhone) {
        await saveLocalUserPhone(metaPhone);
      }
      return {
        success: true,
        user: data.user,
        session: data.session,
        messageBn: 'সফলভাবে লগইন হয়েছে।',
      };
    }

    // Phone login: look up linked email via RPC first, fallback to Supabase phone login
    const normalizedPhone = normalizeBdPhone(trimmed);
    const { data: linkedEmail } = await supabase.rpc('get_email_by_phone', {
      p_phone: normalizedPhone,
    });

    const { data, error } =
      typeof linkedEmail === 'string' && linkedEmail.includes('@')
        ? await supabase.auth.signInWithPassword({
            email: linkedEmail,
            password,
          })
        : await supabase.auth.signInWithPassword({
            phone: normalizedPhone,
            password,
          });

    if (error) {
      return {
        success: false,
        user: null,
        session: null,
        messageBn: `লগইন ব্যর্থ হয়েছে: ${error.message}`,
      };
    }

    await saveLocalUserPhone(normalizedPhone);
    return {
      success: true,
      user: data.user,
      session: data.session,
      messageBn: 'সফলভাবে লগইন হয়েছে।',
    };
  } catch {
    return {
      success: false,
      user: null,
      session: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই বা সার্ভারে পৌঁছানো যাচ্ছে না।',
    };
  }
}

export async function signUpWithEmailAndPhone(
  email: string,
  password: string,
  rawPhone: string
): Promise<AuthResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      user: null,
      session: null,
      messageBn:
        'Supabase কনফিগার করা নেই (.env ফাইলে URL ও Publishable Key যুক্ত করুন)।',
    };
  }

  const normalizedPhone = normalizeBdPhone(rawPhone);
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          phone: normalizedPhone,
        },
      },
    });
    if (error) {
      return {
        success: false,
        user: null,
        session: null,
        messageBn: `নিবন্ধন ব্যর্থ হয়েছে: ${error.message}`,
      };
    }

    if (normalizedPhone) {
      await saveLocalUserPhone(normalizedPhone);
    }

    return {
      success: true,
      user: data.user,
      session: data.session,
      messageBn: data.session
        ? 'সফলভাবে অ্যাকাউন্ট তৈরি ও লগইন হয়েছে।'
        : 'অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করে লগইন করুন।',
    };
  } catch {
    return {
      success: false,
      user: null,
      session: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই বা সার্ভারে পৌঁছানো যাচ্ছে না।',
    };
  }
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore offline signout errors
  }
}
