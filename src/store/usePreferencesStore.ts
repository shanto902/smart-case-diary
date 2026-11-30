import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

export type VoiceButtonSide = 'left' | 'right';

const VOICE_SIDE_KEY = 'scd_voice_btn_side';
const AUTO_VOICE_KEY = 'scd_auto_voice_on_select';

async function getPref(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function setPref(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

interface PreferencesState {
  voiceButtonSide: VoiceButtonSide;
  autoVoiceOnFieldSelect: boolean;
  loaded: boolean;
  loadPreferences: () => Promise<void>;
  setVoiceButtonSide: (side: VoiceButtonSide) => Promise<void>;
  setAutoVoiceOnFieldSelect: (enabled: boolean) => Promise<void>;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  voiceButtonSide: 'right',
  autoVoiceOnFieldSelect: false,
  loaded: false,

  loadPreferences: async () => {
    try {
      const [side, autoVoice] = await Promise.all([
        getPref(VOICE_SIDE_KEY),
        getPref(AUTO_VOICE_KEY),
      ]);
      set({
        voiceButtonSide: side === 'left' ? 'left' : 'right',
        autoVoiceOnFieldSelect: autoVoice === 'true',
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },

  setVoiceButtonSide: async (side) => {
    set({ voiceButtonSide: side });
    await setPref(VOICE_SIDE_KEY, side);
  },

  setAutoVoiceOnFieldSelect: async (enabled) => {
    set({ autoVoiceOnFieldSelect: enabled });
    await setPref(AUTO_VOICE_KEY, enabled ? 'true' : 'false');
  },
}));
