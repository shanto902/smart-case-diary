import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../../src/constants/theme';
import {
  BiometricStatus,
  enableQuickLockBiometric,
  getBiometricStatus,
  setQuickLockNone,
  setQuickLockPin,
} from '../../src/services/auth/quickLockService';
import {
  getOfflineSpeechEngine,
  SpeechAvailability,
} from '../../src/services/speech/speechService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useCaseStore } from '../../src/store/useCaseStore';
import { toBanglaDigits } from '../../src/utils/bangla';

export default function SettingsScreen() {
  const {
    stats,
    clearAllData,
    triggerAutoSync,
    isSyncing,
    lastSyncedAt,
    lastSyncMessage,
  } = useCaseStore();
  const { user, quickLockMethod, setQuickLockMethodState, signOut } =
    useAuthStore();

  const [speechStatus, setSpeechStatus] = useState<SpeechAvailability | null>(
    null
  );
  const [biometricStatus, setBiometricStatus] =
    useState<BiometricStatus | null>(null);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [lockMsg, setLockMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getOfflineSpeechEngine().checkAvailability(),
      getBiometricStatus(),
    ]).then(([sp, bio]) => {
      setSpeechStatus(sp);
      setBiometricStatus(bio);
    });
  }, []);

  const handleDisableQuickLock = async () => {
    await setQuickLockNone();
    setQuickLockMethodState('none');
    setShowPinSetup(false);
    setLockMsg('দ্রুত লগইন লক বন্ধ করা হয়েছে।');
  };

  const handleSavePin = async () => {
    const res = await setQuickLockPin(newPin);
    setLockMsg(res.messageBn);
    if (res.success) {
      setQuickLockMethodState('pin');
      setNewPin('');
      setShowPinSetup(false);
    }
  };

  const handleEnableBiometric = async () => {
    const res = await enableQuickLockBiometric();
    setLockMsg(res.messageBn);
    if (res.success) {
      setQuickLockMethodState('biometric');
      setShowPinSetup(false);
    }
  };

  const handleClearAll = () => {
    Alert.alert(
      'সব লোকাল ডাটা মুছুন',
      'আপনার ডিভাইসের সব মামলা ও কার্যক্রমের ইতিহাস স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?',
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'সব মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            Alert.alert('সম্পন্ন', 'সব লোকাল ডাটা মুছে ফেলা হয়েছে।');
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: THEME.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {/* Account & Auto Sync */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-circle-outline" size={22} color={THEME.primary} />
            <Text style={styles.cardTitle}>অ্যাকাউন্ট ও ক্লাউড সিঙ্ক</Text>
          </View>

          {user && (
            <View style={styles.infoList}>
              <Text style={styles.loggedInText}>
                {user.email}
                {user.user_metadata?.phone
                  ? ` • ${String(user.user_metadata.phone)}`
                  : ''}
              </Text>
              <Text style={styles.bodyText}>
                মোট সংরক্ষিত মামলা: {toBanglaDigits(stats.totalCases)} টি
              </Text>
              <Text style={styles.bodyText}>
                স্বয়ংক্রিয় সিঙ্ক: চালু
                {lastSyncedAt
                  ? ` (সর্বশেষ: ${new Date(lastSyncedAt).toLocaleTimeString()})`
                  : ''}
              </Text>
            </View>
          )}

          <View style={styles.rowBtns}>
            <Pressable
              style={[
                styles.actionBtn,
                { flex: 1 },
                isSyncing && { opacity: 0.6 },
              ]}
              disabled={isSyncing}
              onPress={() => triggerAutoSync(false)}
            >
              <Text style={styles.actionBtnText}>
                {isSyncing ? 'সিঙ্ক হচ্ছে...' : 'এখনই সিঙ্ক করুন'}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryBtn, { flex: 0.7, marginTop: 10 }]}
              onPress={signOut}
            >
              <Text style={styles.secondaryBtnText}>লগআউট</Text>
            </Pressable>
          </View>

          {!!lastSyncMessage && (
            <Text style={styles.syncMsg}>{lastSyncMessage}</Text>
          )}
        </View>

        {/* Quick Login */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="key-outline" size={20} color={THEME.primary} />
            <Text style={styles.cardTitle}>দ্রুত লগইন (PIN / বায়োমেট্রিক)</Text>
          </View>
          <Text style={styles.bodyText}>
            বর্তমান পদ্ধতি:{' '}
            <Text style={{ fontWeight: '700', color: THEME.text }}>
              {quickLockMethod === 'pin'
                ? 'পিন কোড'
                : quickLockMethod === 'biometric'
                  ? 'বায়োমেট্রিক'
                  : 'বন্ধ'}
            </Text>
          </Text>
          {biometricStatus && !biometricStatus.enrolled && (
            <Text style={styles.mutedText}>{biometricStatus.messageBn}</Text>
          )}

          <View style={styles.lockChipsRow}>
            <Pressable
              style={[
                styles.lockChip,
                quickLockMethod === 'none' && styles.lockChipActive,
              ]}
              onPress={handleDisableQuickLock}
            >
              <Text
                style={[
                  styles.lockChipText,
                  quickLockMethod === 'none' && styles.lockChipTextActive,
                ]}
              >
                বন্ধ
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.lockChip,
                quickLockMethod === 'pin' && styles.lockChipActive,
              ]}
              onPress={() => {
                setShowPinSetup(true);
                setLockMsg(null);
              }}
            >
              <Text
                style={[
                  styles.lockChipText,
                  quickLockMethod === 'pin' && styles.lockChipTextActive,
                ]}
              >
                পিন কোড
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.lockChip,
                quickLockMethod === 'biometric' && styles.lockChipActive,
              ]}
              onPress={handleEnableBiometric}
            >
              <Text
                style={[
                  styles.lockChipText,
                  quickLockMethod === 'biometric' && styles.lockChipTextActive,
                ]}
              >
                বায়োমেট্রিক
              </Text>
            </Pressable>
          </View>

          {showPinSetup && (
            <View style={styles.pinSetupBox}>
              <TextInput
                style={styles.pinInput}
                placeholder="৪ থেকে ৬ সংখ্যার নতুন পিন"
                placeholderTextColor={THEME.textMuted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                value={newPin}
                onChangeText={setNewPin}
              />
              <Pressable style={styles.actionBtn} onPress={handleSavePin}>
                <Text style={styles.actionBtnText}>পিন সংরক্ষণ করুন</Text>
              </Pressable>
            </View>
          )}

          {!!lockMsg && <Text style={styles.syncMsg}>{lockMsg}</Text>}
        </View>

        {/* Voice & Offline Privacy */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="shield-checkmark" size={20} color={THEME.success} />
            <Text style={styles.cardTitle}>ভয়েস ও ডাটা সুরক্ষা</Text>
          </View>
          <Text style={styles.bodyText}>
            • সব তথ্য আপনার ডিভাইসে অফলাইনে নিরাপদ থাকে।
          </Text>
          {speechStatus && (
            <Text style={styles.bodyText}>• {speechStatus.messageBn}</Text>
          )}
          {speechStatus?.canDownloadOfflineModel && (
            <Pressable
              style={styles.actionBtn}
              onPress={() =>
                getOfflineSpeechEngine().triggerOfflineModelDownload()
              }
            >
              <Text style={styles.actionBtnText}>
                অফলাইন বাংলা ভয়েস প্যাক ডাউনলোড
              </Text>
            </Pressable>
          )}
          {stats.totalCases > 0 && (
            <Pressable style={styles.dangerBtn} onPress={handleClearAll}>
              <Text style={styles.dangerBtnText}>
                সব লোকাল মামলা মুছে ফেলুন
              </Text>
            </Pressable>
          )}
        </View>

        {/* Developer Profile */}
        <View style={styles.devCard}>
          <View style={styles.devTop}>
            <View style={styles.devAvatar}>
              <Text style={styles.devAvatarText}>AS</Text>
            </View>
            <View style={styles.devInfo}>
              <Text style={styles.devLabel}>ডেভেলপার পরিচিতি</Text>
              <Text style={styles.devName}>Ashik Ali Shanto</Text>
              <Text style={styles.devRole}>
                Mobile & Full-Stack Developer
              </Text>
            </View>
          </View>
          <View style={styles.devDivider} />
          <Text style={styles.devBio}>
            আইনজীবীদের দৈনন্দিন মামলার হিসাব, শুনানির তারিখ ও তথ্য সহজ ও
            নিরাপদ রাখতে অফলাইন-ফার্স্ট স্মার্ট কেস ডায়েরি তৈরি করা হয়েছে।
          </Text>
          <View style={styles.devBadges}>
            <View style={styles.devBadge}>
              <Text style={styles.devBadgeText}>Smart Case Diary v1.0.0</Text>
            </View>
            <View style={styles.devBadge}>
              <Text style={styles.devBadgeText}>Offline-First</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.background },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  infoList: {
    gap: 3,
    marginBottom: 4,
  },
  loggedInText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.primary,
  },
  bodyText: {
    fontSize: 13,
    color: THEME.textSecondary,
    lineHeight: 19,
  },
  mutedText: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },
  rowBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  syncMsg: {
    marginTop: 8,
    fontSize: 12,
    color: THEME.primary,
    fontWeight: '600',
  },
  actionBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 10,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryBtn: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  secondaryBtnText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  dangerBtn: {
    backgroundColor: THEME.dangerLight,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 10,
  },
  dangerBtnText: {
    color: THEME.danger,
    fontWeight: '700',
    fontSize: 13,
  },
  lockChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  lockChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
  },
  lockChipActive: {
    backgroundColor: THEME.primary,
  },
  lockChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  lockChipTextActive: {
    color: '#FFFFFF',
  },
  pinSetupBox: {
    marginTop: 10,
  },
  pinInput: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: THEME.text,
  },
  devCard: {
    backgroundColor: THEME.primary,
    borderRadius: 14,
    padding: 16,
    marginTop: 4,
  },
  devTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  devAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  devAvatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  devInfo: {
    flex: 1,
  },
  devLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.75)',
  },
  devName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 1,
  },
  devRole: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 1,
  },
  devDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 12,
  },
  devBio: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 18,
  },
  devBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  devBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  devBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
