import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../src/constants/theme';
import {
  authenticateBiometric,
  verifyQuickLockPin,
} from '../src/services/auth/quickLockService';
import { useAuthStore } from '../src/store/useAuthStore';

export default function UnlockScreen() {
  const { user, quickLockMethod, unlockApp, signOut } = useAuthStore();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleBiometricUnlock = useCallback(async () => {
    setChecking(true);
    setErrorMsg(null);
    const res = await authenticateBiometric();
    setChecking(false);
    if (res.success) {
      unlockApp();
      router.replace('/(tabs)');
    } else {
      setErrorMsg(res.messageBn);
    }
  }, [unlockApp]);

  useEffect(() => {
    if (quickLockMethod === 'biometric') {
      handleBiometricUnlock();
    }
  }, [quickLockMethod, handleBiometricUnlock]);

  const handlePinUnlock = async () => {
    if (pin.trim().length < 4) {
      setErrorMsg('কমপক্ষে ৪ সংখ্যার পিন কোড দিন।');
      return;
    }
    setChecking(true);
    setErrorMsg(null);
    const ok = await verifyQuickLockPin(pin);
    setChecking(false);

    if (ok) {
      unlockApp();
      router.replace('/(tabs)');
    } else {
      setErrorMsg('ভুল পিন কোড। আবার চেষ্টা করুন।');
      setPin('');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons
            name={
              quickLockMethod === 'biometric'
                ? 'finger-print'
                : 'keypad-outline'
            }
            size={34}
            color="#FFFFFF"
          />
        </View>

        <Text style={styles.title}>দ্রুত আনলক</Text>
        <Text style={styles.subtitle}>
          {String(
            user?.user_metadata?.phone ||
              user?.phone ||
              user?.email ||
              'স্মার্ট কেস ডায়েরি'
          )}
        </Text>

        {quickLockMethod === 'biometric' ? (
          <Pressable
            style={[styles.primaryBtn, checking && { opacity: 0.6 }]}
            disabled={checking}
            onPress={handleBiometricUnlock}
          >
            <Ionicons name="finger-print" size={20} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              {checking
                ? 'যাচাই হচ্ছে...'
                : 'ফিঙ্গারপ্রিন্ট / ফেস দিয়ে আনলক করুন'}
            </Text>
          </Pressable>
        ) : (
          <>
            <TextInput
              style={styles.pinInput}
              placeholder="আপনার পিন কোড দিন"
              placeholderTextColor={THEME.textMuted}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={pin}
              onChangeText={setPin}
            />
            <Pressable
              style={[styles.primaryBtn, checking && { opacity: 0.6 }]}
              disabled={checking}
              onPress={handlePinUnlock}
            >
              <Text style={styles.primaryBtnText}>
                {checking ? 'যাচাই হচ্ছে...' : 'পিন দিয়ে আনলক করুন'}
              </Text>
            </Pressable>
          </>
        )}

        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

        <Pressable style={styles.switchBtn} onPress={signOut}>
          <Text style={styles.switchBtnText}>
            অন্য অ্যাকাউন্ট দিয়ে লগইন করুন
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.text,
  },
  subtitle: {
    fontSize: 13,
    color: THEME.textSecondary,
    marginTop: 4,
    marginBottom: 20,
  },
  pinInput: {
    width: '100%',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    letterSpacing: 6,
    textAlign: 'center',
    color: THEME.text,
    marginBottom: 14,
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 13,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    color: THEME.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
  },
  switchBtn: {
    marginTop: 18,
    paddingVertical: 6,
  },
  switchBtnText: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: '600',
  },
});
