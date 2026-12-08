import { create } from 'zustand';
import * as caseRepo from '../db/caseRepository';
import {
  clearLocalDbOwnerUserId,
  getLocalDbOwnerUserId,
  setLocalDbOwnerUserId,
} from '../services/auth/localAccountService';
import {
  getPublicDashboardStats,
  getUpcomingPublicHearings,
  searchPublicCases,
} from '../services/supabase/diarySharingService';
import { syncWithSupabase } from '../services/supabase/syncService';
import {
  CaseActivity,
  CaseActivityInput,
  CaseSearchFilters,
  DashboardStats,
  LegalCase,
  LegalCaseInput,
} from '../types/case';
import { PublicSearchCase } from '../types/sharing';

interface CaseStoreState {
  cases: LegalCase[];
  publicCases: PublicSearchCase[];
  upcomingHearings: LegalCase[];
  upcomingPublicHearings: PublicSearchCase[];
  selectedCase: LegalCase | null;
  activities: CaseActivity[];
  stats: DashboardStats;
  filters: CaseSearchFilters;
  isLoading: boolean;
  isPublicSearching: boolean;
  error: string | null;
  initialized: boolean;
  activeUserId: string | null;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncMessage: string | null;

  initialize: (userId: string) => Promise<void>;
  resetOnSignOut: () => Promise<void>;
  refreshAll: () => Promise<void>;
  triggerAutoSync: (silent?: boolean) => Promise<void>;
  setFilters: (filters: Partial<CaseSearchFilters>) => Promise<void>;
  resetFilters: () => Promise<void>;
  loadCaseDetails: (caseId: string) => Promise<void>;
  createCase: (input: LegalCaseInput) => Promise<LegalCase>;
  updateCase: (id: string, input: LegalCaseInput) => Promise<LegalCase>;
  deleteCase: (id: string) => Promise<void>;
  addActivity: (input: CaseActivityInput) => Promise<CaseActivity>;
  deleteActivity: (id: string, caseId: string) => Promise<void>;
  clearAllData: () => Promise<void>;
}

const DEFAULT_FILTERS: CaseSearchFilters = {
  query: '',
  caseType: 'সকল',
  status: 'সকল',
  policeStation: '',
  dateFrom: '',
  dateTo: '',
  diaryScope: 'all',
};

const DEFAULT_STATS: DashboardStats = {
  totalCases: 0,
  activeCases: 0,
  todayHearings: 0,
  upcomingHearings: 0,
  disposedCases: 0,
};

let publicSearchSeq = 0;

async function runPublicSearch(
  filters: CaseSearchFilters,
  set: (partial: Partial<CaseStoreState>) => void
): Promise<void> {
  if (filters.diaryScope === 'mine') {
    set({ publicCases: [], isPublicSearching: false });
    return;
  }

  const seq = ++publicSearchSeq;
  set({ isPublicSearching: true });
  const res = await searchPublicCases(filters);
  if (seq !== publicSearchSeq) return;
  set({
    publicCases: res.success ? res.cases : [],
    isPublicSearching: false,
  });
}

export const useCaseStore = create<CaseStoreState>((set, get) => ({
  cases: [],
  publicCases: [],
  upcomingHearings: [],
  upcomingPublicHearings: [],
  selectedCase: null,
  activities: [],
  stats: DEFAULT_STATS,
  filters: DEFAULT_FILTERS,
  isLoading: false,
  isPublicSearching: false,
  error: null,
  initialized: false,
  activeUserId: null,
  isSyncing: false,
  lastSyncedAt: null,
  lastSyncMessage: null,

  initialize: async (userId: string) => {
    if (!userId) return;

    // Same account already bound to this session's in-memory store
    if (get().initialized && get().activeUserId === userId) return;

    set({ isLoading: true, error: null });
    try {
      const localOwner = await getLocalDbOwnerUserId();
      // Different account on same device → wipe previous user's local diary
      if (localOwner && localOwner !== userId) {
        await caseRepo.clearAllLocalData();
      }
      await setLocalDbOwnerUserId(userId);

      set({
        activeUserId: userId,
        selectedCase: null,
        activities: [],
        publicCases: [],
        upcomingPublicHearings: [],
        filters: DEFAULT_FILTERS,
        lastSyncMessage: null,
      });

      await get().refreshAll();
      set({ initialized: true, isLoading: false });
      void get().triggerAutoSync(true);
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error
            ? err.message
            : 'ডাটাবেস লোড করতে সমস্যা হয়েছে',
      });
    }
  },

  resetOnSignOut: async () => {
    try {
      await caseRepo.clearAllLocalData();
      await clearLocalDbOwnerUserId();
    } catch {
      // still reset memory even if disk clear fails
    }
    set({
      cases: [],
      publicCases: [],
      upcomingHearings: [],
      upcomingPublicHearings: [],
      selectedCase: null,
      activities: [],
      stats: DEFAULT_STATS,
      filters: DEFAULT_FILTERS,
      isLoading: false,
      isPublicSearching: false,
      error: null,
      initialized: false,
      activeUserId: null,
      isSyncing: false,
      lastSyncedAt: null,
      lastSyncMessage: null,
    });
  },

  refreshAll: async () => {
    const { filters } = get();
    const [
      cases,
      localStats,
      upcomingHearings,
      publicUpcomingRes,
      publicStatsRes,
    ] = await Promise.all([
      caseRepo.searchCases(filters),
      caseRepo.getDashboardStats(),
      caseRepo.getUpcomingHearings(6),
      getUpcomingPublicHearings(12),
      getPublicDashboardStats(),
    ]);

    const publicStats = publicStatsRes.success
      ? publicStatsRes.stats
      : {
          totalCases: 0,
          activeCases: 0,
          todayHearings: 0,
          upcomingHearings: 0,
          disposedCases: 0,
        };

    const stats: DashboardStats = {
      totalCases: localStats.totalCases + publicStats.totalCases,
      activeCases: localStats.activeCases + publicStats.activeCases,
      todayHearings: localStats.todayHearings + publicStats.todayHearings,
      upcomingHearings:
        localStats.upcomingHearings + publicStats.upcomingHearings,
      disposedCases: localStats.disposedCases + publicStats.disposedCases,
    };

    set({
      cases,
      stats,
      upcomingHearings,
      upcomingPublicHearings: publicUpcomingRes.success
        ? publicUpcomingRes.cases
        : [],
    });
    void runPublicSearch(filters, set);
  },

  triggerAutoSync: async (silent = true) => {
    if (get().isSyncing) return;
    set({ isSyncing: true });
    try {
      const res = await syncWithSupabase();
      if (res.success) {
        if (res.pulledCases > 0) {
          await get().refreshAll();
          const currentSelected = get().selectedCase;
          if (currentSelected) {
            await get().loadCaseDetails(currentSelected.id);
          }
        }
        set({
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          lastSyncMessage: res.messageBn,
        });
      } else {
        set({
          isSyncing: false,
          ...(silent ? {} : { lastSyncMessage: res.messageBn }),
        });
      }
    } catch {
      set({ isSyncing: false });
    }
  },

  setFilters: async (partial) => {
    const nextFilters = { ...get().filters, ...partial };
    set({ filters: nextFilters, isLoading: true, error: null });
    try {
      const cases = await caseRepo.searchCases(nextFilters);
      set({ cases, isLoading: false });
      void runPublicSearch(nextFilters, set);
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error
            ? err.message
            : 'অনুসন্ধান করতে সমস্যা হয়েছে',
      });
    }
  },

  resetFilters: async () => {
    set({
      filters: DEFAULT_FILTERS,
      isLoading: true,
      error: null,
    });
    try {
      const cases = await caseRepo.searchCases(DEFAULT_FILTERS);
      set({ cases, isLoading: false });
      void runPublicSearch(DEFAULT_FILTERS, set);
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error
            ? err.message
            : 'ফিল্টার রিসেট করতে সমস্যা হয়েছে',
      });
    }
  },

  loadCaseDetails: async (caseId: string) => {
    set({ isLoading: true, error: null });
    try {
      const [selectedCase, activities] = await Promise.all([
        caseRepo.getCaseById(caseId),
        caseRepo.getActivitiesByCaseId(caseId),
      ]);
      set({ selectedCase, activities, isLoading: false });
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error
            ? err.message
            : 'মামলার তথ্য লোড করা যায়নি',
      });
    }
  },

  createCase: async (input: LegalCaseInput) => {
    set({ isLoading: true, error: null });
    try {
      const created = await caseRepo.createCase(input);
      await get().refreshAll();
      set({ isLoading: false });
      void get().triggerAutoSync(true);
      return created;
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'মামলা তৈরি করা যায়নি',
      });
      throw err;
    }
  },

  updateCase: async (id: string, input: LegalCaseInput) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await caseRepo.updateCase(id, input);
      await Promise.all([get().refreshAll(), get().loadCaseDetails(id)]);
      set({ isLoading: false });
      void get().triggerAutoSync(true);
      return updated;
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'মামলা হালনাগাদ করা যায়নি',
      });
      throw err;
    }
  },

  deleteCase: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await caseRepo.deleteCase(id);
      if (get().selectedCase?.id === id) {
        set({ selectedCase: null, activities: [] });
      }
      await get().refreshAll();
      set({ isLoading: false });
      void get().triggerAutoSync(true);
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'মামলা মুছে ফেলা যায়নি',
      });
      throw err;
    }
  },

  addActivity: async (input: CaseActivityInput) => {
    set({ isLoading: true, error: null });
    try {
      const created = await caseRepo.addCaseActivity(input);
      await Promise.all([
        get().refreshAll(),
        get().loadCaseDetails(input.caseId),
      ]);
      set({ isLoading: false });
      void get().triggerAutoSync(true);
      return created;
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'কার্যক্রম যোগ করা যায়নি',
      });
      throw err;
    }
  },

  deleteActivity: async (id: string, caseId: string) => {
    set({ isLoading: true, error: null });
    try {
      await caseRepo.deleteCaseActivity(id);
      await get().loadCaseDetails(caseId);
      set({ isLoading: false });
      void get().triggerAutoSync(true);
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'কার্যক্রম মুছে ফেলা যায়নি',
      });
      throw err;
    }
  },

  clearAllData: async () => {
    set({ isLoading: true, error: null });
    try {
      await caseRepo.clearAllLocalData();
      set({ selectedCase: null, activities: [], publicCases: [] });
      await get().refreshAll();
      set({ isLoading: false });
    } catch (err) {
      set({
        isLoading: false,
        error:
          err instanceof Error ? err.message : 'ডাটা মুছে ফেলা যায়নি',
      });
      throw err;
    }
  },
}));
