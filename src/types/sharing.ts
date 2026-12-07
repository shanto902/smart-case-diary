import { ActivityType, CaseStatus, CaseType, LegalCase, CaseActivity } from './case';

export type DiaryVisibility = 'private' | 'public';
export type DiaryPermission = 'read' | 'edit';

export interface DiarySharingSettings {
  visibility: DiaryVisibility;
  permission: DiaryPermission;
}

export interface PublicProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  diaryVisibility: DiaryVisibility;
  diaryPermission: DiaryPermission;
}

export interface PublicSearchCase {
  caseItem: LegalCase;
  ownerId: string;
  ownerName: string;
  permission: DiaryPermission;
}

export interface RemoteCaseRow {
  id: string;
  user_id: string;
  case_number: string;
  case_year: string;
  case_type: string;
  police_station: string;
  court_name: string;
  party_name: string;
  opposite_party_name: string;
  represented_side: string;
  sections_and_act: string;
  filing_date: string;
  next_hearing_date: string;
  next_hearing_time: string;
  status: string;
  notes: string;
  client_phone: string;
  created_at: string;
  updated_at: string;
}

export interface RemoteActivityRow {
  id: string;
  case_id: string;
  user_id: string;
  activity_date: string;
  activity_type: string;
  title: string;
  description: string;
  next_date: string;
  created_at: string;
}

export function mapRemoteCaseToLegalCase(row: RemoteCaseRow): LegalCase {
  return {
    id: row.id,
    caseNumber: row.case_number,
    caseYear: row.case_year ?? '',
    caseType: (row.case_type as CaseType) || 'অন্যান্য',
    policeStation: row.police_station ?? '',
    courtName: row.court_name ?? '',
    partyName: row.party_name,
    oppositePartyName: row.opposite_party_name ?? '',
    representedSide: row.represented_side ?? 'বাদী পক্ষ',
    sectionsAndAct: row.sections_and_act ?? '',
    filingDate: row.filing_date ?? '',
    nextHearingDate: row.next_hearing_date ?? '',
    nextHearingTime: row.next_hearing_time ?? '',
    status: (row.status as CaseStatus) || 'চলমান',
    notes: row.notes ?? '',
    clientPhone: row.client_phone ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    syncStatus: 'synced',
  };
}

export function mapRemoteActivityToCaseActivity(
  row: RemoteActivityRow
): CaseActivity {
  return {
    id: row.id,
    caseId: row.case_id,
    activityDate: row.activity_date,
    activityType: (row.activity_type as ActivityType) || 'নোট',
    title: row.title,
    description: row.description ?? '',
    nextDate: row.next_date ?? '',
    createdAt: row.created_at,
  };
}
