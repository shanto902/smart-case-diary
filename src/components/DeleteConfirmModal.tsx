import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { THEME } from '../constants/theme';
import { verifyAccountPassword } from '../services/supabase/authService';

interface DeleteConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirmed: () => void | Promise<void>;
}

export function DeleteConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'স্থায়ীভাবে মুছে ফেলুন',
  onClose,
  onConfirmed,
}: DeleteConfirmModalProps) {
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (visible) {
      setPassword('');
      setErrorMsg(null);
      setChecking(false);
      setShowPassword(false);
    }
  }, [visible]);

  const handleConfirm = async () => {
    if (checking) return;
    if (!password.trim()) {
      setErrorMsg('মুছে ফেলতে আপনার লগইন পাসওয়ার্ড লিখুন।');
      return;
    }

    setChecking(true);
    setErrorMsg(null);
    const verified = await verifyAccountPassword(password);
    if (!verified.success) {
      setChecking(false);
      setErrorMsg(verified.messageBn);
      setPassword('');
      return;
    }

    try {
      await onConfirmed();
      setChecking(false);
      onClose();
    } catch (err) {
      setChecking(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'মুছে ফেলা যায়নি। আবার চেষ্টা করুন।'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={checking ? undefined : onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={styles.backdropTap}
          onPress={checking ? undefined : onClose}
        />
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="warning" size={28} color={THEME.danger} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.warnBox}>
            <Ionicons
              name="alert-circle-outline"
              size={16}
              color={THEME.danger}
            />
            <Text style={styles.warnText}>
              এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না। নিশ্চিত হতে লগইন পাসওয়ার্ড
              দিন।
            </Text>
          </View>

          <Text style={styles.label}>লগইন পাসওয়ার্ড</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="পাসওয়ার্ড লিখুন"
              placeholderTextColor={THEME.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!checking}
              onSubmitEditing={handleConfirm}
            />
            <Pressable
              style={styles.eyeBtn}
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={8}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={THEME.textMuted}
              />
            </Pressable>
          </View>

          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

          <View style={styles.actions}>
            <Pressable
              style={[styles.cancelBtn, checking && styles.disabled]}
              disabled={checking}
              onPress={onClose}
            >
              <Text style={styles.cancelText}>বাতিল</Text>
            </Pressable>
            <Pressable
              style={[
                styles.deleteBtn,
                (checking || !password.trim()) && styles.disabled,
              ]}
              disabled={checking || !password.trim()}
              onPress={handleConfirm}
            >
              {checking ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.deleteText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  backdropTap: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.dangerLight,
    zIndex: 1,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: THEME.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.textSecondary,
    textAlign: 'center',
    marginBottom: 14,
  },
  warnBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: THEME.dangerLight,
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
  },
  warnText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: THEME.danger,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 6,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    backgroundColor: THEME.surfaceAlt,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
    color: THEME.text,
  },
  eyeBtn: {
    padding: 6,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: THEME.danger,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: THEME.surface,
  },
  cancelText: {
    color: THEME.textSecondary,
    fontWeight: '700',
    fontSize: 14,
  },
  deleteBtn: {
    flex: 1.3,
    borderRadius: 10,
    backgroundColor: THEME.danger,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  deleteText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.55,
  },
});
