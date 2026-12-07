import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const LOCAL_OWNER_KEY = 'scd_local_db_owner_user_id';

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

export async function getLocalDbOwnerUserId(): Promise<string | null> {
  try {
    return await getItem(LOCAL_OWNER_KEY);
  } catch {
    return null;
  }
}

export async function setLocalDbOwnerUserId(userId: string): Promise<void> {
  await setItem(LOCAL_OWNER_KEY, userId);
}

export async function clearLocalDbOwnerUserId(): Promise<void> {
  await deleteItem(LOCAL_OWNER_KEY);
}
