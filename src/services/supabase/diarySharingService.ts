import {
  CaseActivity,
  CaseActivityInput,
  CaseSearchFilters,
  DashboardStats,
  LegalCase,
  LegalCaseInput,
} from '../../types/case';
import {
  DiaryPermission,
  DiarySharingSettings,
  DiaryVisibility,
  mapRemoteActivityToCaseActivity,
  mapRemoteCaseToLegalCase,
  PublicProfile,
  PublicSearchCase,
  RemoteActivityRow,
  RemoteCaseRow,
} from '../../types/sharing';
import {
  addDaysIsoDate,
  getTodayIsoDate,
  toEnglishDigits,
} from '../../utils/bangla';
import { buildSearchTokens } from '../../utils/searchQuery';
import { getSupabaseClient, isSupabaseConfigured } from './client';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mapProfile(row: {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  diary_visibility?: string;
  diary_permission?: string;
}): PublicProfile {
  return {
    id: row.id,
    email: row.email ?? '',
    fullName: row.full_name ?? '',
    phone: row.phone ?? '',
    diaryVisibility:
      row.diary_visibility === 'public' ? 'public' : 'private',
    diaryPermission: row.diary_permission === 'edit' ? 'edit' : 'read',
  };
}

export async function getMyDiarySharingSettings(): Promise<{
  success: boolean;
  settings: DiarySharingSettings;
  messageBn: string;
}> {
  const defaults: DiarySharingSettings = {
    visibility: 'private',
    permission: 'read',
  };

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      settings: defaults,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) {
      return {
        success: false,
        settings: defaults,
        messageBn: 'লগইন প্রয়োজন।',
      };
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('diary_visibility, diary_permission')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return {
        success: false,
        settings: defaults,
        messageBn: `সেটিংস লোড ব্যর্থ: ${error.message}`,
      };
    }

    return {
      success: true,
      settings: {
        visibility:
          data?.diary_visibility === 'public' ? 'public' : 'private',
        permission: data?.diary_permission === 'edit' ? 'edit' : 'read',
      },
      messageBn: 'সেটিংস লোড হয়েছে।',
    };
  } catch {
    return {
      success: false,
      settings: defaults,
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function updateMyDiarySharingSettings(
  visibility: DiaryVisibility,
  permission: DiaryPermission
): Promise<{ success: boolean; messageBn: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, messageBn: 'Supabase সংযুক্ত নয়।' };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) {
      return { success: false, messageBn: 'লগইন প্রয়োজন।' };
    }

    const safePermission: DiaryPermission =
      visibility === 'private' ? 'read' : permission;

    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      email: user.email ?? '',
      full_name: String(
        user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''
      ),
      phone: String(user.user_metadata?.phone ?? ''),
      diary_visibility: visibility,
      diary_permission: safePermission,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return {
        success: false,
        messageBn: `সেটিংস সংরক্ষণ ব্যর্থ: ${error.message}`,
      };
    }

    return {
      success: true,
      messageBn:
        visibility === 'public'
          ? safePermission === 'edit'
            ? 'ডায়েরি পাবলিক ও সম্পাদনাযোগ্য করা হয়েছে। সিঙ্ক করলে অন্যরা দেখতে ও সম্পাদনা করতে পারবে।'
            : 'ডায়েরি পাবলিক করা হয়েছে (শুধু পড়া)। সিঙ্ক করলে অন্যরা দেখতে পারবে।'
          : 'ডায়েরি প্রাইভেট করা হয়েছে।',
    };
  } catch {
    return { success: false, messageBn: 'ইন্টারনেট সংযোগ নেই।' };
  }
}

export async function listPublicProfiles(): Promise<{
  success: boolean;
  profiles: PublicProfile[];
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    return {
      success: false,
      profiles: [],
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    const myId = userData.user?.id;

    const { data, error } = await supabase
      .from('profiles')
      .select(
        'id, email, full_name, phone, diary_visibility, diary_permission'
      )
      .eq('diary_visibility', 'public')
      .order('full_name', { ascending: true });

    if (error) {
      return {
        success: false,
        profiles: [],
        messageBn: `পাবলিক ডায়েরি লোড ব্যর্থ: ${error.message}`,
      };
    }

    const profiles = (data ?? [])
      .filter((row) => row.id !== myId)
      .map(mapProfile);

    return {
      success: true,
      profiles,
      messageBn:
        profiles.length === 0
          ? 'এখনো কোনো পাবলিক ডায়েরি নেই।'
          : `${profiles.length} টি পাবলিক ডায়েরি পাওয়া গেছে।`,
    };
  } catch {
    return {
      success: false,
      profiles: [],
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function getPublicProfile(
  ownerId: string
): Promise<{
  success: boolean;
  profile: PublicProfile | null;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      profile: null,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(
        'id, email, full_name, phone, diary_visibility, diary_permission'
      )
      .eq('id', ownerId)
      .maybeSingle();

    if (error || !data) {
      return {
        success: false,
        profile: null,
        messageBn: error?.message ?? 'প্রোফাইল পাওয়া যায়নি।',
      };
    }

    const profile = mapProfile(data);
    if (profile.diaryVisibility !== 'public') {
      return {
        success: false,
        profile: null,
        messageBn: 'এই ডায়েরি প্রাইভেট।',
      };
    }

    return { success: true, profile, messageBn: 'প্রোফাইল লোড হয়েছে।' };
  } catch {
    return {
      success: false,
      profile: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

function matchesPublicSearchQuery(
  row: RemoteCaseRow,
  query: string | undefined
): boolean {
  const tokens = buildSearchTokens(query ?? '');
  if (tokens.length === 0) return true;

  const haystack = [
    row.case_number,
    row.case_year,
    row.gr_number,
    row.case_type,
    row.party_name,
    row.opposite_party_name,
    row.police_station,
    row.court_name,
    row.sections_and_act,
    row.status,
    row.client_phone,
    row.notes,
    row.represented_side,
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((token) => {
    const candidates = [
      token.raw,
      token.enDigits,
      token.bnDigits,
      token.altBangla,
    ]
      .filter(Boolean)
      .map((v) => v.toLowerCase());
    return candidates.some((c) => haystack.includes(c));
  });
}

/**
 * Search other users' public diary cases (RLS + client text match).
 * Own cases are excluded — those come from local SQLite search.
 */
export async function searchPublicCases(
  filters: CaseSearchFilters
): Promise<{
  success: boolean;
  cases: PublicSearchCase[];
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured()) {
    return {
      success: false,
      cases: [],
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    const myId = userData.user?.id;
    if (!myId) {
      return {
        success: false,
        cases: [],
        messageBn: 'লগইন প্রয়োজন।',
      };
    }

    let query = supabase.from('cases').select('*').neq('user_id', myId);

    if (filters.caseType && filters.caseType !== 'সকল') {
      query = query.eq('case_type', filters.caseType);
    }
    if (filters.status && filters.status !== 'সকল') {
      query = query.eq('status', filters.status);
    }
    if (filters.policeStation?.trim()) {
      query = query.ilike(
        'police_station',
        `%${filters.policeStation.trim()}%`
      );
    }
    if (filters.dateFrom?.trim()) {
      query = query
        .neq('next_hearing_date', '')
        .gte('next_hearing_date', toEnglishDigits(filters.dateFrom.trim()));
    }
    if (filters.dateTo?.trim()) {
      query = query
        .neq('next_hearing_date', '')
        .lte('next_hearing_date', toEnglishDigits(filters.dateTo.trim()));
    }

    const { data, error } = await query
      .order('updated_at', { ascending: false })
      .limit(300);

    if (error) {
      return {
        success: false,
        cases: [],
        messageBn: `পাবলিক অনুসন্ধান ব্যর্থ: ${error.message}`,
      };
    }

    const rows = ((data as RemoteCaseRow[]) ?? []).filter((row) =>
      matchesPublicSearchQuery(row, filters.query)
    );

    const ownerIds = [...new Set(rows.map((r) => r.user_id))];
    const profileById = new Map<
      string,
      { name: string; permission: DiaryPermission }
    >();

    if (ownerIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email, diary_permission, diary_visibility')
        .in('id', ownerIds)
        .eq('diary_visibility', 'public');

      for (const p of profiles ?? []) {
        profileById.set(p.id, {
          name: p.full_name || p.email || 'পাবলিক ডায়েরি',
          permission: p.diary_permission === 'edit' ? 'edit' : 'read',
        });
      }
    }

    const cases: PublicSearchCase[] = rows
      .filter((row) => profileById.has(row.user_id))
      .map((row) => {
        const meta = profileById.get(row.user_id)!;
        return {
          caseItem: mapRemoteCaseToLegalCase(row),
          ownerId: row.user_id,
          ownerName: meta.name,
          permission: meta.permission,
        };
      });

    return {
      success: true,
      cases,
      messageBn:
        cases.length === 0
          ? 'পাবলিক ডায়েরিতে মিল পাওয়া যায়নি।'
          : `${cases.length} টি পাবলিক মামলা পাওয়া গেছে।`,
    };
  } catch {
    return {
      success: false,
      cases: [],
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

/**
 * Dashboard counts from other users' public diaries (merged with local stats).
 */
export async function getPublicDashboardStats(): Promise<{
  success: boolean;
  stats: DashboardStats;
  messageBn: string;
}> {
  const today = getTodayIsoDate();
  const nextWeek = addDaysIsoDate(today, 7);
  const empty: DashboardStats = {
    totalCases: 0,
    activeCases: 0,
    todayHearings: 0,
    upcomingHearings: 0,
    disposedCases: 0,
  };

  const res = await searchPublicCases({
    query: '',
    caseType: 'সকল',
    status: 'সকল',
    policeStation: '',
    dateFrom: '',
    dateTo: '',
    diaryScope: 'public',
  });

  if (!res.success) {
    return {
      success: false,
      stats: empty,
      messageBn: res.messageBn,
    };
  }

  const disposed = new Set(['রায়', 'নিষ্পত্তি']);
  let activeCases = 0;
  let todayHearings = 0;
  let upcomingHearings = 0;
  let disposedCases = 0;

  for (const row of res.cases) {
    const item = row.caseItem;
    const isDisposed = disposed.has(item.status);
    if (isDisposed) {
      disposedCases += 1;
    } else {
      activeCases += 1;
    }

    const hearing = item.nextHearingDate?.trim() || '';
    if (!hearing || isDisposed) continue;
    if (hearing === today) todayHearings += 1;
    if (hearing >= today && hearing <= nextWeek) upcomingHearings += 1;
  }

  return {
    success: true,
    stats: {
      totalCases: res.cases.length,
      activeCases,
      todayHearings,
      upcomingHearings,
      disposedCases,
    },
    messageBn: `${res.cases.length} টি পাবলিক মামলা গণনা হয়েছে।`,
  };
}

/**
 * Upcoming hearings from other users' public diaries (for dashboard feed).
 */
export async function getUpcomingPublicHearings(
  limit = 12
): Promise<{
  success: boolean;
  cases: PublicSearchCase[];
  messageBn: string;
}> {
  const today = getTodayIsoDate();
  const res = await searchPublicCases({
    query: '',
    caseType: 'সকল',
    status: 'সকল',
    policeStation: '',
    dateFrom: today,
    dateTo: '',
    diaryScope: 'public',
  });

  if (!res.success) {
    return res;
  }

  const disposed = new Set(['রায়', 'নিষ্পত্তি']);
  const upcoming = res.cases
    .filter(
      (c) =>
        !!c.caseItem.nextHearingDate &&
        c.caseItem.nextHearingDate >= today &&
        !disposed.has(c.caseItem.status)
    )
    .sort((a, b) =>
      a.caseItem.nextHearingDate.localeCompare(b.caseItem.nextHearingDate)
    )
    .slice(0, limit);

  return {
    success: true,
    cases: upcoming,
    messageBn:
      upcoming.length === 0
        ? 'পাবলিক আসন্ন শুনানি নেই।'
        : `${upcoming.length} টি পাবলিক আসন্ন শুনানি।`,
  };
}

export async function listPublicCases(ownerId: string): Promise<{
  success: boolean;
  cases: LegalCase[];
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      cases: [],
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('cases')
      .select('*')
      .eq('user_id', ownerId)
      .order('updated_at', { ascending: false });

    if (error) {
      return {
        success: false,
        cases: [],
        messageBn: `মামলা লোড ব্যর্থ: ${error.message}`,
      };
    }

    const cases = ((data as RemoteCaseRow[]) ?? []).map(
      mapRemoteCaseToLegalCase
    );
    return {
      success: true,
      cases,
      messageBn:
        cases.length === 0
          ? 'এই ডায়েরিতে কোনো মামলা নেই।'
          : 'মামলা লোড হয়েছে।',
    };
  } catch {
    return {
      success: false,
      cases: [],
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function getPublicCase(caseId: string): Promise<{
  success: boolean;
  caseItem: LegalCase | null;
  ownerId: string | null;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      caseItem: null,
      ownerId: null,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('cases')
      .select('*')
      .eq('id', caseId)
      .maybeSingle();

    if (error || !data) {
      return {
        success: false,
        caseItem: null,
        ownerId: null,
        messageBn: error?.message ?? 'মামলা পাওয়া যায়নি।',
      };
    }

    const row = data as RemoteCaseRow;
    return {
      success: true,
      caseItem: mapRemoteCaseToLegalCase(row),
      ownerId: row.user_id,
      messageBn: 'মামলা লোড হয়েছে।',
    };
  } catch {
    return {
      success: false,
      caseItem: null,
      ownerId: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function getPublicActivities(caseId: string): Promise<{
  success: boolean;
  activities: CaseActivity[];
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      activities: [],
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const { data, error } = await supabase
      .from('case_activities')
      .select('*')
      .eq('case_id', caseId)
      .order('activity_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      return {
        success: false,
        activities: [],
        messageBn: `কার্যক্রম লোড ব্যর্থ: ${error.message}`,
      };
    }

    return {
      success: true,
      activities: ((data as RemoteActivityRow[]) ?? []).map(
        mapRemoteActivityToCaseActivity
      ),
      messageBn: 'কার্যক্রম লোড হয়েছে।',
    };
  } catch {
    return {
      success: false,
      activities: [],
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function updatePublicCase(
  caseId: string,
  ownerId: string,
  input: LegalCaseInput
): Promise<{ success: boolean; caseItem: LegalCase | null; messageBn: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      caseItem: null,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const profile = await getPublicProfile(ownerId);
    if (
      !profile.success ||
      !profile.profile ||
      profile.profile.diaryPermission !== 'edit'
    ) {
      return {
        success: false,
        caseItem: null,
        messageBn: 'শুধু পড়ার অনুমতিতে সম্পাদনা করা যায় না।',
      };
    }

    const updatedAt = new Date().toISOString();
    const { data, error } = await supabase
      .from('cases')
      .update({
        case_number: input.caseNumber,
        case_year: input.caseYear ?? '',
        gr_number: input.grNumber ?? '',
        case_type: input.caseType,
        police_station: input.policeStation,
        court_name: input.courtName,
        party_name: input.partyName,
        opposite_party_name: input.oppositePartyName,
        represented_side: input.representedSide ?? 'বাদী পক্ষ',
        sections_and_act: input.sectionsAndAct,
        filing_date: input.filingDate,
        next_hearing_date: input.nextHearingDate,
        status: input.status,
        notes: input.notes,
        client_phone: input.clientPhone,
        updated_at: updatedAt,
      })
      .eq('id', caseId)
      .eq('user_id', ownerId)
      .select('*')
      .maybeSingle();

    if (error || !data) {
      return {
        success: false,
        caseItem: null,
        messageBn:
          error?.message ??
          'সম্পাদনা ব্যর্থ। মালিক সম্পাদনার অনুমতি দিয়েছেন কিনা যাচাই করুন।',
      };
    }

    return {
      success: true,
      caseItem: mapRemoteCaseToLegalCase(data as RemoteCaseRow),
      messageBn: 'মামলা সফলভাবে হালনাগাদ হয়েছে।',
    };
  } catch {
    return {
      success: false,
      caseItem: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}

export async function deletePublicCase(
  caseId: string,
  ownerId: string
): Promise<{ success: boolean; messageBn: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, messageBn: 'Supabase সংযুক্ত নয়।' };
  }

  try {
    const profile = await getPublicProfile(ownerId);
    if (
      !profile.success ||
      !profile.profile ||
      profile.profile.diaryPermission !== 'edit'
    ) {
      return {
        success: false,
        messageBn: 'শুধু পড়ার অনুমতিতে মামলা মুছে ফেলা যায় না।',
      };
    }

    const { error } = await supabase
      .from('cases')
      .delete()
      .eq('id', caseId)
      .eq('user_id', ownerId);

    if (error) {
      return {
        success: false,
        messageBn: `মামলা মুছে ফেলা যায়নি: ${error.message}`,
      };
    }

    return { success: true, messageBn: 'মামলা মুছে ফেলা হয়েছে।' };
  } catch {
    return { success: false, messageBn: 'ইন্টারনেট সংযোগ নেই।' };
  }
}

export async function addPublicActivity(
  ownerId: string,
  input: CaseActivityInput
): Promise<{
  success: boolean;
  activity: CaseActivity | null;
  messageBn: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      activity: null,
      messageBn: 'Supabase সংযুক্ত নয়।',
    };
  }

  try {
    const profile = await getPublicProfile(ownerId);
    if (
      !profile.success ||
      !profile.profile ||
      profile.profile.diaryPermission !== 'edit'
    ) {
      return {
        success: false,
        activity: null,
        messageBn: 'শুধু পড়ার অনুমতিতে কার্যক্রম যোগ করা যায় না।',
      };
    }

    const activityId = makeId();
    const createdAt = new Date().toISOString();
    const payload = {
      id: activityId,
      case_id: input.caseId,
      user_id: ownerId,
      activity_date: input.activityDate,
      activity_type: input.activityType,
      title: input.title,
      description: input.description,
      next_date: input.nextDate,
      created_at: createdAt,
    };

    const { error } = await supabase.from('case_activities').insert(payload);
    if (error) {
      return {
        success: false,
        activity: null,
        messageBn:
          error.message ||
          'কার্যক্রম যোগ ব্যর্থ। সম্পাদনার অনুমতি আছে কিনা যাচাই করুন।',
      };
    }

    if (input.nextDate.trim()) {
      await supabase
        .from('cases')
        .update({
          next_hearing_date: input.nextDate.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', input.caseId)
        .eq('user_id', ownerId);
    }

    return {
      success: true,
      activity: {
        id: activityId,
        caseId: input.caseId,
        activityDate: input.activityDate,
        activityType: input.activityType,
        title: input.title,
        description: input.description,
        nextDate: input.nextDate,
        createdAt,
      },
      messageBn: 'কার্যক্রম সংরক্ষণ হয়েছে।',
    };
  } catch {
    return {
      success: false,
      activity: null,
      messageBn: 'ইন্টারনেট সংযোগ নেই।',
    };
  }
}
