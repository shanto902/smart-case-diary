import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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
import { DeleteConfirmModal } from '../../src/components/DeleteConfirmModal';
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
import {
  deleteOwnAccount,
  updateAccountName,
  updateAccountPassword,
} from '../../src/services/supabase/authService';
import { isSupabaseConfigured } from '../../src/services/supabase/client';
import {
  getMyDiarySharingSettings,
  updateMyDiarySharingSettings,
} from '../../src/services/supabase/diarySharingService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useCaseStore } from '../../src/store/useCaseStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';
import {
  DiaryPermission,
  DiaryVisibility,
} from '../../src/types/sharing';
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
  const {
    voiceButtonSide,
    autoVoiceOnFieldSelect,
    setVoiceButtonSide,
    setAutoVoiceOnFieldSelect,
  } = usePreferencesStore();

  const [speechStatus, setSpeechStatus] = useState<SpeechAvailability | null>(
    null
  );
  const [biometricStatus, setBiometricStatus] =
    useState<BiometricStatus | null>(null);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [lockMsg, setLockMsg] = useState<string | null>(null);

  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [editName, setEditName] = useState(
    String(user?.user_metadata?.full_name ?? '')
  );
  const [editPassword, setEditPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [diaryVisibility, setDiaryVisibility] =
    useState<DiaryVisibility>('private');
  const [diaryPermission, setDiaryPermission] =
    useState<DiaryPermission>('read');
  const [sharingMsg, setSharingMsg] = useState<string | null>(null);
  const [savingSharing, setSavingSharing] = useState(false);
  const [loadingSharing, setLoadingSharing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    'account' | 'local' | null
  >(null);
  const cloudReady = isSupabaseConfigured() && !!user;

  useEffect(() => {
    Promise.all([
      getOfflineSpeechEngine().checkAvailability(),
      getBiometricStatus(),
    ]).then(([sp, bio]) => {
      setSpeechStatus(sp);
      setBiometricStatus(bio);
    });
  }, []);

  useEffect(() => {
    if (!cloudReady) return;
    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setLoadingSharing(true);
      const res = await getMyDiarySharingSettings();
      if (cancelled) return;
      setDiaryVisibility(res.settings.visibility);
      setDiaryPermission(res.settings.permission);
      if (!res.success) {
        setSharingMsg(res.messageBn);
      }
      setLoadingSharing(false);
    });
    return () => {
      cancelled = true;
    };
  }, [cloudReady]);

  const handleSaveSharing = async (
    visibility: DiaryVisibility,
    permission: DiaryPermission
  ) => {
    if (!cloudReady || savingSharing) return;
    setSavingSharing(true);
    setSharingMsg(null);
    setDiaryVisibility(visibility);
    setDiaryPermission(visibility === 'private' ? 'read' : permission);
    const res = await updateMyDiarySharingSettings(
      visibility,
      visibility === 'private' ? 'read' : permission
    );
    setSharingMsg(res.messageBn);
    if (res.success && visibility === 'public') {
      void triggerAutoSync(true);
    }
    setSavingSharing(false);
  };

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

  const handleUpdateName = async () => {
    setSavingProfile(true);
    setProfileMsg(null);
    const res = await updateAccountName(editName);
    setSavingProfile(false);
    setProfileMsg(res.messageBn);
  };

  const handleUpdatePassword = async () => {
    if (editPassword !== editConfirmPassword) {
      setProfileMsg('নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মিলছে না।');
      return;
    }
    setSavingProfile(true);
    setProfileMsg(null);
    const res = await updateAccountPassword(editPassword);
    setSavingProfile(false);
    setProfileMsg(res.messageBn);
    if (res.success) {
      setEditPassword('');
      setEditConfirmPassword('');
    }
  };

  const handleDeleteAccount = () => {
    setDeleteTarget('account');
  };

  const handleClearAll = () => {
    setDeleteTarget('local');
  };

  const confirmDangerousDelete = async () => {
    if (deleteTarget === 'account') {
      const res = await deleteOwnAccount();
      if (!res.success) {
        throw new Error(res.messageBn);
      }
      await clearAllData();
      setDeleteTarget(null);
      await signOut();
      return;
    }

    if (deleteTarget === 'local') {
      await clearAllData();
      setDeleteTarget(null);
      Alert.alert('সম্পন্ন', 'সব লোকাল ডাটা মুছে ফেলা হয়েছে।');
    }
  };

  return (
    <>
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
              {!!user.user_metadata?.full_name && (
                <Text style={styles.loggedInText}>
                  {String(user.user_metadata.full_name)}
                </Text>
              )}
              <Text style={styles.bodyText}>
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

          {user && (
            <View style={{ marginTop: 10 }}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  setShowProfileEdit((prev) => !prev);
                  setProfileMsg(null);
                }}
              >
                <Text style={styles.secondaryBtnText}>
                  {showProfileEdit
                    ? 'প্রোফাইল সম্পাদনা বন্ধ করুন'
                    : 'নাম ও পাসওয়ার্ড পরিবর্তন করুন'}
                </Text>
              </Pressable>

              {showProfileEdit && (
                <View style={styles.profileEditBox}>
                  <Text style={styles.fieldMiniLabel}>নাম পরিবর্তন</Text>
                  <TextInput
                    style={styles.pinInput}
                    placeholder="আপনার নাম লিখুন"
                    placeholderTextColor={THEME.textMuted}
                    value={editName}
                    onChangeText={setEditName}
                  />
                  <Pressable
                    style={[styles.actionBtn, savingProfile && { opacity: 0.6 }]}
                    disabled={savingProfile}
                    onPress={handleUpdateName}
                  >
                    <Text style={styles.actionBtnText}>নাম সংরক্ষণ করুন</Text>
                  </Pressable>

                  <Text style={[styles.fieldMiniLabel, { marginTop: 14 }]}>
                    নতুন পাসওয়ার্ড
                  </Text>
                  <TextInput
                    style={styles.pinInput}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    placeholderTextColor={THEME.textMuted}
                    secureTextEntry
                    value={editPassword}
                    onChangeText={setEditPassword}
                  />
                  <TextInput
                    style={[styles.pinInput, { marginTop: 8 }]}
                    placeholder="নতুন পাসওয়ার্ড নিশ্চিত করুন"
                    placeholderTextColor={THEME.textMuted}
                    secureTextEntry
                    value={editConfirmPassword}
                    onChangeText={setEditConfirmPassword}
                  />
                  <Pressable
                    style={[styles.actionBtn, savingProfile && { opacity: 0.6 }]}
                    disabled={savingProfile}
                    onPress={handleUpdatePassword}
                  >
                    <Text style={styles.actionBtnText}>
                      পাসওয়ার্ড পরিবর্তন করুন
                    </Text>
                  </Pressable>

                  {!!profileMsg && (
                    <Text style={styles.syncMsg}>{profileMsg}</Text>
                  )}

                  <Pressable
                    style={styles.dangerBtn}
                    onPress={handleDeleteAccount}
                  >
                    <Text style={styles.dangerBtnText}>
                      অ্যাকাউন্ট স্থায়ীভাবে মুছুন
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Diary Sharing */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="share-social-outline" size={20} color={THEME.primary} />
            <Text style={styles.cardTitle}>ডায়েরি শেয়ারিং</Text>
          </View>
          <Text style={styles.bodyText}>
            পাবলিক করলে আপনার সিঙ্ক করা সব মামলা অন্য লগইন করা আইনজীবীরা দেখতে
            পারবে। অনুমতি দিলে তারা সম্পাদনাও করতে পারবে।
          </Text>

          {!cloudReady ? (
            <Text style={styles.mutedText}>
              শেয়ারিং চালু করতে Supabase কনফিগার ও লগইন প্রয়োজন।
            </Text>
          ) : (
            <>
              <Text style={[styles.bodyText, { marginTop: 10 }]}>
                দৃশ্যমানতা:
              </Text>
              <View style={styles.lockChipsRow}>
                <Pressable
                  style={[
                    styles.lockChip,
                    diaryVisibility === 'private' && styles.lockChipActive,
                    (savingSharing || loadingSharing) && { opacity: 0.6 },
                  ]}
                  disabled={savingSharing || loadingSharing}
                  onPress={() => handleSaveSharing('private', 'read')}
                >
                  <Text
                    style={[
                      styles.lockChipText,
                      diaryVisibility === 'private' &&
                        styles.lockChipTextActive,
                    ]}
                  >
                    প্রাইভেট
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.lockChip,
                    diaryVisibility === 'public' && styles.lockChipActive,
                    (savingSharing || loadingSharing) && { opacity: 0.6 },
                  ]}
                  disabled={savingSharing || loadingSharing}
                  onPress={() =>
                    handleSaveSharing('public', diaryPermission)
                  }
                >
                  <Text
                    style={[
                      styles.lockChipText,
                      diaryVisibility === 'public' &&
                        styles.lockChipTextActive,
                    ]}
                  >
                    পাবলিক
                  </Text>
                </Pressable>
              </View>

              {diaryVisibility === 'public' && (
                <>
                  <Text style={[styles.bodyText, { marginTop: 12 }]}>
                    অন্যদের অনুমতি:
                  </Text>
                  <View style={styles.lockChipsRow}>
                    <Pressable
                      style={[
                        styles.lockChip,
                        diaryPermission === 'read' && styles.lockChipActive,
                        (savingSharing || loadingSharing) && { opacity: 0.6 },
                      ]}
                      disabled={savingSharing || loadingSharing}
                      onPress={() => handleSaveSharing('public', 'read')}
                    >
                      <Text
                        style={[
                          styles.lockChipText,
                          diaryPermission === 'read' &&
                            styles.lockChipTextActive,
                        ]}
                      >
                        শুধু পড়া
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[
                        styles.lockChip,
                        diaryPermission === 'edit' && styles.lockChipActive,
                        (savingSharing || loadingSharing) && { opacity: 0.6 },
                      ]}
                      disabled={savingSharing || loadingSharing}
                      onPress={() => handleSaveSharing('public', 'edit')}
                    >
                      <Text
                        style={[
                          styles.lockChipText,
                          diaryPermission === 'edit' &&
                            styles.lockChipTextActive,
                        ]}
                      >
                        সম্পাদনাযোগ্য
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}

              {!!sharingMsg && (
                <Text style={styles.syncMsg}>{sharingMsg}</Text>
              )}

              <Pressable
                style={styles.secondaryBtn}
                onPress={() => router.push('/public-diaries')}
              >
                <Text style={styles.secondaryBtnText}>
                  পাবলিক ডায়েরি দেখুন
                </Text>
              </Pressable>
            </>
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

        {/* Voice & Entry Preferences */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="mic-outline" size={20} color={THEME.primary} />
            <Text style={styles.cardTitle}>ভয়েস ও এন্ট্রি সেটিংস</Text>
          </View>
          <Text style={styles.bodyText}>ভাসমান ভয়েস বাটনের অবস্থান:</Text>
          <View style={styles.lockChipsRow}>
            <Pressable
              style={[
                styles.lockChip,
                voiceButtonSide === 'left' && styles.lockChipActive,
              ]}
              onPress={() => setVoiceButtonSide('left')}
            >
              <Text
                style={[
                  styles.lockChipText,
                  voiceButtonSide === 'left' && styles.lockChipTextActive,
                ]}
              >
                বাম পাশে (Left)
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.lockChip,
                voiceButtonSide === 'right' && styles.lockChipActive,
              ]}
              onPress={() => setVoiceButtonSide('right')}
            >
              <Text
                style={[
                  styles.lockChipText,
                  voiceButtonSide === 'right' && styles.lockChipTextActive,
                ]}
              >
                ডান পাশে (Right)
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.bodyText, { marginTop: 12 }]}>
            ফিল্ড সিলেক্ট করলেই স্বয়ংক্রিয় ভয়েস:
          </Text>
          <View style={styles.lockChipsRow}>
            <Pressable
              style={[
                styles.lockChip,
                autoVoiceOnFieldSelect && styles.lockChipActive,
              ]}
              onPress={() => setAutoVoiceOnFieldSelect(true)}
            >
              <Text
                style={[
                  styles.lockChipText,
                  autoVoiceOnFieldSelect && styles.lockChipTextActive,
                ]}
              >
                চালু
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.lockChip,
                !autoVoiceOnFieldSelect && styles.lockChipActive,
              ]}
              onPress={() => setAutoVoiceOnFieldSelect(false)}
            >
              <Text
                style={[
                  styles.lockChipText,
                  !autoVoiceOnFieldSelect && styles.lockChipTextActive,
                ]}
              >
                বন্ধ
              </Text>
            </Pressable>
          </View>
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

    <DeleteConfirmModal
      visible={deleteTarget !== null}
      title={
        deleteTarget === 'account'
          ? 'অ্যাকাউন্ট স্থায়ীভাবে মুছুন'
          : 'সব লোকাল ডাটা মুছুন'
      }
      message={
        deleteTarget === 'account'
          ? 'আপনার অ্যাকাউন্ট এবং ক্লাউড ও ডিভাইসের সব মামলা স্থায়ীভাবে মুছে যাবে। নিশ্চিত হলে লগইন পাসওয়ার্ড দিন।'
          : 'ডিভাইসের সব মামলা ও কার্যক্রমের ইতিহাস স্থায়ীভাবে মুছে যাবে। নিশ্চিত হলে লগইন পাসওয়ার্ড দিন।'
      }
      confirmLabel={
        deleteTarget === 'account'
          ? 'অ্যাকাউন্ট মুছে ফেলুন'
          : 'সব মুছে ফেলুন'
      }
      onClose={() => setDeleteTarget(null)}
      onConfirmed={confirmDangerousDelete}
    />
    </>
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
  profileEditBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceAlt,
  },
  fieldMiniLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginBottom: 6,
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
