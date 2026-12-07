export type CaseType =
  | 'সি আর'
  | 'জি আর'
  | 'দেওয়ানী'
  | 'ফৌজদারি'
  | 'আপিল'
  | 'রিভিশন'
  | 'মিস কেস'
  | 'পারিবারিক'
  | 'অন্যান্য';

export type CaseStatus = string;

export type SyncStatus = 'local_only' | 'pending_sync' | 'synced';

export type ActivityType =
  | 'শুনানি'
  | 'আদেশ'
  | 'সাক্ষ্য'
  | 'যুক্তিতর্ক'
  | 'নোট'
  | 'তৈরি'
  | 'হালনাগাদ';

export interface LegalCase {
  id: string;
  caseNumber: string;
  caseYear?: string;
  caseType: CaseType;
  policeStation: string;
  courtName: string;
  partyName: string;
  oppositePartyName: string;
  representedSide?: string;
  sectionsAndAct: string;
  filingDate: string;
  nextHearingDate: string;
  nextHearingTime?: string;
  status: CaseStatus;
  notes: string;
  clientPhone: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface LegalCaseInput {
  caseNumber: string;
  caseYear?: string;
  caseType: CaseType;
  policeStation: string;
  courtName: string;
  partyName: string;
  oppositePartyName: string;
  representedSide?: string;
  sectionsAndAct: string;
  filingDate: string;
  nextHearingDate: string;
  nextHearingTime?: string;
  status: CaseStatus;
  notes: string;
  clientPhone: string;
}

export interface CaseActivity {
  id: string;
  caseId: string;
  activityDate: string;
  activityType: ActivityType;
  title: string;
  description: string;
  nextDate: string;
  createdAt: string;
}

export interface CaseActivityInput {
  caseId: string;
  activityDate: string;
  activityType: ActivityType;
  title: string;
  description: string;
  nextDate: string;
}

export type DiaryScopeFilter = 'all' | 'mine' | 'public';

export interface CaseSearchFilters {
  query?: string;
  caseType?: CaseType | 'সকল';
  status?: CaseStatus | 'সকল';
  policeStation?: string;
  dateFrom?: string;
  dateTo?: string;
  /** Unified list scope: all cases, only mine, or only public feed */
  diaryScope?: DiaryScopeFilter;
}

export interface DashboardStats {
  totalCases: number;
  activeCases: number;
  todayHearings: number;
  upcomingHearings: number;
  disposedCases: number;
}
