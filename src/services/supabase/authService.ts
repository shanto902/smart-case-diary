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
  rawPhone: string,
  displayName: string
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
  const cleanName = displayName.trim();
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: cleanName,
          name: cleanName,
          display_name: cleanName,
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

    if (data.session && data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email ?? email.trim(),
        full_name: cleanName,
        phone: normalizedPhone,
        updated_at: new Date().toISOString(),
      });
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

export async function updateAccountName(fullName: string): Promise<{
  success: boolean;
  user: User | null;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      user: null,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  const cleanName = fullName.trim();
  if (!cleanName) {
    return {
      success: false,
      user: null,
      messageBn: 'অনুগ্রহ করে আপনার নাম লিখুন।',
    };
  }

  try {
    const { data, error } = await supabase.auth.updateUser({
      data: {
        full_name: cleanName,
        name: cleanName,
        display_name: cleanName,
      },
    });
    if (error) {
      return {
        success: false,
        user: null,
        messageBn: `নাম পরিবর্তন ব্যর্থ হয়েছে: ${error.message}`,
      };
    }

    if (data.user?.id) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email ?? '',
        full_name: cleanName,
        phone: String(data.user.user_metadata?.phone ?? ''),
        updated_at: new Date().toISOString(),
      });
    }

    return {
      success: true,
      user: data.user,
      messageBn: 'নাম সফলভাবে হালনাগাদ হয়েছে।',
    };
  } catch {
    return {
      success: false,
      user: null,
      messageBn: 'ইন্টারনেট সংযোগ না থাকায় নাম পরিবর্তন করা যায়নি।',
    };
  }
}

/**
 * Re-checks the signed-in user's login password before destructive actions.
 * Does not change the active session on failure.
 */
export async function verifyAccountPassword(password: string): Promise<{
  success: boolean;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, messageBn: 'Supabase সংযুক্ত নয়।' };
  }

  const trimmed = password.trim();
  if (!trimmed) {
    return { success: false, messageBn: 'পাসওয়ার্ড লিখুন।' };
  }

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return {
        success: false,
        messageBn: 'পাসওয়ার্ড যাচাই করতে আগে লগইন করুন।',
      };
    }

    const email = userData.user.email?.trim();
    const phone =
      (typeof userData.user.user_metadata?.phone === 'string'
        ? userData.user.user_metadata.phone
        : '') ||
      userData.user.phone ||
      '';

    let authError: { message: string } | null = null;

    if (email) {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: trimmed,
      });
      authError = error;
    } else if (phone) {
      const { error } = await supabase.auth.signInWithPassword({
        phone: normalizeBdPhone(phone),
        password: trimmed,
      });
      authError = error;
    } else {
      return {
        success: false,
        messageBn: 'অ্যাকাউন্টের ইমেইল/ফোন পাওয়া যায়নি।',
      };
    }

    if (authError) {
      return {
        success: false,
        messageBn: 'ভুল পাসওয়ার্ড। মুছে ফেলতে সঠিক পাসওয়ার্ড দিন।',
      };
    }

    return { success: true, messageBn: 'পাসওয়ার্ড যাচাই সফল।' };
  } catch {
    return {
      success: false,
      messageBn: 'ইন্টারনেট সংযোগ নেই — পাসওয়ার্ড যাচাই করা যায়নি।',
    };
  }
}

export async function updateAccountPassword(newPassword: string): Promise<{
  success: boolean;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, messageBn: 'Supabase সংযুক্ত নয়।' };
  }

  if (newPassword.length < 6) {
    return {
      success: false,
      messageBn: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    };
  }

  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      return {
        success: false,
        messageBn: `পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে: ${error.message}`,
      };
    }
    return {
      success: true,
      messageBn: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।',
    };
  } catch {
    return {
      success: false,
      messageBn: 'ইন্টারনেট সংযোগ না থাকায় পাসওয়ার্ড পরিবর্তন করা যায়নি।',
    };
  }
}

export async function deleteOwnAccount(): Promise<{
  success: boolean;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, messageBn: 'Supabase সংযুক্ত নয়।' };
  }

  try {
    const { error } = await supabase.rpc('delete_own_account');
    if (error) {
      return {
        success: false,
        messageBn: `অ্যাকাউন্ট মুছে ফেলা যায়নি: ${error.message}`,
      };
    }
    await signOutUser();
    return {
      success: true,
      messageBn: 'অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে।',
    };
  } catch {
    return {
      success: false,
      messageBn: 'ইন্টারনেট সংযোগ না থাকায় অ্যাকাউন্ট মুছে ফেলা যায়নি।',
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
