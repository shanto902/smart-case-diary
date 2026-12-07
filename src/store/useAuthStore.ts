import { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import {
  getQuickLockMethod,
  QuickLockMethod,
} from '../services/auth/quickLockService';
import { getStoredSession, signOutUser } from '../services/supabase/authService';
import { getSupabaseClient } from '../services/supabase/client';
import { useCaseStore } from './useCaseStore';

interface AuthState {
  session: Session | null;
  user: User | null;
  authChecked: boolean;
  quickLockMethod: QuickLockMethod;
  isLocked: boolean;
  initAuth: () => Promise<void>;
  setSession: (session: Session | null) => void;
  setQuickLockMethodState: (method: QuickLockMethod) => void;
  unlockApp: () => void;
  signOut: () => Promise<void>;
}

let listenerRegistered = false;

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  authChecked: false,
  quickLockMethod: 'none',
  isLocked: false,

  initAuth: async () => {
    const [session, lockMethod] = await Promise.all([
      getStoredSession(),
      getQuickLockMethod(),
    ]);
    set({
      session,
      user: session?.user ?? null,
      authChecked: true,
      quickLockMethod: lockMethod,
      isLocked: Boolean(session && lockMethod !== 'none'),
    });

    const supabase = getSupabaseClient();
    if (supabase && !listenerRegistered) {
      listenerRegistered = true;
      supabase.auth.onAuthStateChange((_event, nextSession) => {
        set((state) => ({
          session: nextSession,
          user: nextSession?.user ?? null,
          authChecked: true,
          isLocked: nextSession ? state.isLocked : false,
        }));
      });
    }
  },

  setSession: (session) => {
    set({
      session,
      user: session?.user ?? null,
      authChecked: true,
      isLocked: false,
    });
  },

  setQuickLockMethodState: (method) => {
    set({ quickLockMethod: method });
  },

  unlockApp: () => {
    set({ isLocked: false });
  },

  signOut: async () => {
    await useCaseStore.getState().resetOnSignOut();
    await signOutUser();
    set({ session: null, user: null, isLocked: false });
  },
}));
