import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../src/constants/theme';
import {
  signInWithEmailOrPhone,
  signUpWithEmailAndPhone,
} from '../src/services/supabase/authService';
import { isSupabaseConfigured } from '../src/services/supabase/client';
import { useAuthStore } from '../src/store/useAuthStore';

type AuthMode = 'login' | 'signup';

export default function LoginScreen() {
  const setSession = useAuthStore((s) => s.setSession);
  const supabaseReady = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const handleSubmit = async () => {
    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setIsError(true);
        setMessage('ইমেইল বা মোবাইল নম্বর এবং পাসওয়ার্ড দিন।');
        return;
      }
    } else {
      if (
        !fullName.trim() ||
        !email.trim() ||
        !phone.trim() ||
        !password ||
        !confirmPassword
      ) {
        setIsError(true);
        setMessage('নাম, ইমেইল, মোবাইল নম্বর, পাসওয়ার্ড এবং পাসওয়ার্ড নিশ্চিত করুন।');
        return;
      }
      if (password.length < 6) {
        setIsError(true);
        setMessage('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setIsError(true);
        setMessage('পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মিলছে না।');
        return;
      }
    }

    setLoading(true);
    setMessage(null);

    const res =
      mode === 'login'
        ? await signInWithEmailOrPhone(identifier, password)
        : await signUpWithEmailAndPhone(email, password, phone, fullName);

    setLoading(false);

    if (res.success && res.session) {
      setSession(res.session);
      router.replace('/(tabs)');
    } else {
      setIsError(!res.success);
      setMessage(res.messageBn);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.brandBox}>
          <View style={styles.iconCircle}>
            <Ionicons name="briefcase" size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.appTitle}>স্মার্ট কেস ডায়েরি</Text>
          <Text style={styles.appSubtitle}>
            ইমেইল ও মোবাইল নম্বর দিয়ে লগইন বা নিবন্ধন করুন
          </Text>
        </View>

        {!supabaseReady && (
          <View style={styles.warningBox}>
            <Ionicons name="warning-outline" size={18} color={THEME.warning} />
            <Text style={styles.warningText}>
              Supabase কনফিগার করা নেই। .env ফাইলে EXPO_PUBLIC_SUPABASE_URL ও
              EXPO_PUBLIC_SUPABASE_ANON_KEY যুক্ত করে সার্ভার রিস্টার্ট করুন।
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.modeTabs}>
            <Pressable
              style={[
                styles.modeTab,
                mode === 'login' && styles.modeTabActive,
              ]}
              onPress={() => {
                setMode('login');
                setMessage(null);
              }}
            >
              <Text
                style={[
                  styles.modeTabText,
                  mode === 'login' && styles.modeTabTextActive,
                ]}
              >
                লগইন
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.modeTab,
                mode === 'signup' && styles.modeTabActive,
              ]}
              onPress={() => {
                setMode('signup');
                setMessage(null);
              }}
            >
              <Text
                style={[
                  styles.modeTabText,
                  mode === 'signup' && styles.modeTabTextActive,
                ]}
              >
                নতুন অ্যাকাউন্ট
              </Text>
            </Pressable>
          </View>

          {mode === 'login' ? (
            <>
              <Text style={styles.label}>ইমেইল বা মোবাইল নম্বর *</Text>
              <TextInput
                style={styles.input}
                placeholder="example@email.com অথবা 017XXXXXXXX"
                placeholderTextColor={THEME.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={identifier}
                onChangeText={setIdentifier}
              />
            </>
          ) : (
            <>
              <Text style={styles.label}>আপনার নাম *</Text>
              <TextInput
                style={styles.input}
                placeholder="যেমন: অ্যাডভোকেট আব্দুল করিম"
                placeholderTextColor={THEME.textMuted}
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={styles.label}>ইমেইল ঠিকানা *</Text>
              <TextInput
                style={styles.input}
                placeholder="example@email.com"
                placeholderTextColor={THEME.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>মোবাইল নম্বর *</Text>
              <TextInput
                style={styles.input}
                placeholder="017XXXXXXXX"
                placeholderTextColor={THEME.textMuted}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </>
          )}

          <Text style={styles.label}>পাসওয়ার্ড *</Text>
          <TextInput
            style={styles.input}
            placeholder={
              mode === 'signup'
                ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড'
                : 'আপনার পাসওয়ার্ড লিখুন'
            }
            placeholderTextColor={THEME.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {mode === 'signup' && (
            <>
              <Text style={styles.label}>পাসওয়ার্ড নিশ্চিত করুন *</Text>
              <TextInput
                style={styles.input}
                placeholder="পুনরায় পাসওয়ার্ড লিখুন"
                placeholderTextColor={THEME.textMuted}
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </>
          )}

          <Pressable
            style={[styles.submitBtn, loading && { opacity: 0.6 }]}
            disabled={loading}
            onPress={handleSubmit}
          >
            <Text style={styles.submitBtnText}>
              {loading
                ? 'অপেক্ষা করুন...'
                : mode === 'login'
                  ? 'লগইন করুন'
                  : 'অ্যাকাউন্ট তৈরি করুন'}
            </Text>
          </Pressable>

          {!!message && (
            <Text
              style={[
                styles.msgText,
                isError ? styles.msgError : styles.msgSuccess,
              ]}
            >
              {message}
            </Text>
          )}
        </View>

        <Text style={styles.footerNote}>
          লগইন ছাড়া অ্যাপ ব্যবহার করা যাবে না। একবার লগইন করলে পিন বা
          বায়োমেট্রিক দিয়ে অফলাইনেও দ্রুত প্রবেশ করা যাবে।
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: THEME.background },
  container: { flex: 1, backgroundColor: THEME.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME.text,
  },
  appSubtitle: {
    fontSize: 13,
    color: THEME.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  warningBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: THEME.warningLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: '#78350F',
    lineHeight: 18,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: THEME.surface,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  modeTabTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: THEME.text,
  },
  submitBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  msgText: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  msgError: { color: THEME.danger },
  msgSuccess: { color: THEME.success },
  footerNote: {
    marginTop: 18,
    fontSize: 12,
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
