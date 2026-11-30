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

export type CaseStatus =
  | 'চলমান'
  | 'শুনানির অপেক্ষায়'
  | 'রায়ের অপেক্ষায়'
  | 'স্থগিত'
  | 'নিষ্পত্তি';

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
  caseType: CaseType;
  policeStation: string;
  courtName: string;
  partyName: string;
  oppositePartyName: string;
  sectionsAndAct: string;
  filingDate: string;
  nextHearingDate: string;
  status: CaseStatus;
  notes: string;
  clientPhone: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface LegalCaseInput {
  caseNumber: string;
  caseType: CaseType;
  policeStation: string;
  courtName: string;
  partyName: string;
  oppositePartyName: string;
  sectionsAndAct: string;
  filingDate: string;
  nextHearingDate: string;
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

export interface CaseSearchFilters {
  query?: string;
  caseType?: CaseType | 'সকল';
  status?: CaseStatus | 'সকল';
  policeStation?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface DashboardStats {
  totalCases: number;
  activeCases: number;
  todayHearings: number;
  upcomingHearings: number;
  disposedCases: number;
}
