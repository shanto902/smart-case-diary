import { getDatabase } from '../../db/database';
import { toBanglaDigits, toEnglishDigits } from '../../utils/bangla';
import { getSupabaseClient } from './client';

export interface SyncResult {
  success: boolean;
  pushedCases: number;
  pulledCases: number;
  messageBn: string;
}

interface LocalCaseRow {
  id: string;
  case_number: string;
  case_number_normalized: string;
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
  sync_status: string;
}

interface LocalActivityRow {
  id: string;
  case_id: string;
  activity_date: string;
  activity_type: string;
  title: string;
  description: string;
  next_date: string;
  created_at: string;
}

interface SyncDeleteRow {
  id: string;
  table_name: string;
  record_id: string;
}

let activeSyncPromise: Promise<SyncResult> | null = null;

/**
 * Concurrency-safe two-way sync between local SQLite and Supabase PostgreSQL.
 * If already syncing, returns the in-flight promise.
 */
export function syncWithSupabase(): Promise<SyncResult> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  activeSyncPromise = runSync().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function runSync(): Promise<SyncResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      success: false,
      pushedCases: 0,
      pulledCases: 0,
      messageBn:
        'Supabase সংযুক্ত নয়। অফলাইন মোডে সব তথ্য লোকাল SQLite-এ নিরাপদ আছে।',
    };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;
    if (!user) {
      return {
        success: false,
        pushedCases: 0,
        pulledCases: 0,
        messageBn: 'ক্লাউড সিঙ্ক করতে অনুগ্রহ করে আগে লগইন করুন।',
      };
    }

    const db = await getDatabase();

    // 1. Push queued offline deletions first
    const pendingDeletes = await db.getAllAsync<SyncDeleteRow>(
      'SELECT id, table_name, record_id FROM sync_deletes'
    );
    for (const del of pendingDeletes) {
      if (del.table_name === 'cases' || del.table_name === 'case_activities') {
        const { error: delError } = await supabase
          .from(del.table_name)
          .delete()
          .eq('id', del.record_id)
          .eq('user_id', user.id);

        if (!delError) {
          await db.runAsync('DELETE FROM sync_deletes WHERE id = ?', [del.id]);
        }
      }
    }

    // 2. Push unsynced local cases & their activities
    const unsyncedCases = await db.getAllAsync<LocalCaseRow>(
      "SELECT * FROM cases WHERE sync_status != 'synced'"
    );

    let pushedCases = 0;
    if (unsyncedCases.length > 0) {
      const payload = unsyncedCases.map((c) => ({
        id: c.id,
        user_id: user.id,
        case_number: c.case_number,
        case_year: c.case_year ?? '',
        case_type: c.case_type,
        police_station: c.police_station,
        court_name: c.court_name,
        party_name: c.party_name,
        opposite_party_name: c.opposite_party_name,
        represented_side: c.represented_side ?? 'বাদী পক্ষ',
        sections_and_act: c.sections_and_act,
        filing_date: c.filing_date,
        next_hearing_date: c.next_hearing_date,
        next_hearing_time: c.next_hearing_time ?? '',
        status: c.status,
        notes: c.notes,
        client_phone: c.client_phone,
        created_at: c.created_at,
        updated_at: c.updated_at,
      }));

      const { error: pushError } = await supabase
        .from('cases')
        .upsert(payload, { onConflict: 'id' });

      if (pushError) {
        throw new Error(pushError.message);
      }

      const caseIds = unsyncedCases.map((c) => c.id);
      const placeholders = caseIds.map(() => '?').join(',');
      const activities = await db.getAllAsync<LocalActivityRow>(
        `SELECT * FROM case_activities WHERE case_id IN (${placeholders})`,
        caseIds
      );

      if (activities.length > 0) {
        const actPayload = activities.map((a) => ({
          id: a.id,
          case_id: a.case_id,
          user_id: user.id,
          activity_date: a.activity_date,
          activity_type: a.activity_type,
          title: a.title,
          description: a.description,
          next_date: a.next_date,
          created_at: a.created_at,
        }));

        const { error: actError } = await supabase
          .from('case_activities')
          .upsert(actPayload, { onConflict: 'id' });

        if (actError) {
          throw new Error(actError.message);
        }
      }

      for (const c of unsyncedCases) {
        await db.runAsync(
          "UPDATE cases SET sync_status = 'synced' WHERE id = ?",
          [c.id]
        );
      }
      pushedCases = unsyncedCases.length;
    }

    // 3. Pull remote cases owned by user into local SQLite
    const { data: remoteCases, error: pullError } = await supabase
      .from('cases')
      .select('*')
      .eq('user_id', user.id);

    if (pullError) {
      throw new Error(pullError.message);
    }

    let pulledCases = 0;
    if (remoteCases && remoteCases.length > 0) {
      for (const rc of remoteCases) {
        const existing = await db.getFirstAsync<{ updated_at: string }>(
          'SELECT updated_at FROM cases WHERE id = ?',
          [rc.id]
        );

        if (!existing || rc.updated_at > existing.updated_at) {
          await db.runAsync(
            `INSERT OR REPLACE INTO cases (
              id, case_number, case_number_normalized, case_year, case_type, police_station,
              court_name, party_name, opposite_party_name, represented_side, sections_and_act,
              filing_date, next_hearing_date, next_hearing_time, status, notes, client_phone,
              created_at, updated_at, sync_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
            [
              rc.id,
              rc.case_number,
              toEnglishDigits(rc.case_number ?? ''),
              rc.case_year ?? '',
              rc.case_type,
              rc.police_station ?? '',
              rc.court_name ?? '',
              rc.party_name,
              rc.opposite_party_name ?? '',
              rc.represented_side ?? 'বাদী পক্ষ',
              rc.sections_and_act ?? '',
              rc.filing_date ?? '',
              rc.next_hearing_date ?? '',
              rc.next_hearing_time ?? '',
              rc.status ?? 'চলমান',
              rc.notes ?? '',
              rc.client_phone ?? '',
              rc.created_at,
              rc.updated_at,
            ]
          );
          pulledCases++;
        }
      }

      // 4. Pull remote activities for user's cases
      const { data: remoteActs } = await supabase
        .from('case_activities')
        .select('*')
        .eq('user_id', user.id);

      if (remoteActs && remoteActs.length > 0) {
        for (const ra of remoteActs) {
          await db.runAsync(
            `INSERT OR IGNORE INTO case_activities (
              id, case_id, activity_date, activity_type, title, description, next_date, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              ra.id,
              ra.case_id,
              ra.activity_date,
              ra.activity_type,
              ra.title,
              ra.description ?? '',
              ra.next_date ?? '',
              ra.created_at,
            ]
          );
        }
      }
    }

    return {
      success: true,
      pushedCases,
      pulledCases,
      messageBn: `সিঙ্ক সম্পন্ন: ${toBanglaDigits(pushedCases)} টি আপলোড, ${toBanglaDigits(pulledCases)} টি ডাউনলোড হয়েছে।`,
    };
  } catch (err) {
    return {
      success: false,
      pushedCases: 0,
      pulledCases: 0,
      messageBn:
        err instanceof Error
          ? `সিঙ্ক ব্যর্থ (অফলাইন ডাটা নিরাপদ): ${err.message}`
          : 'ইন্টারনেট বা সার্ভার ত্রুটির কারণে সিঙ্ক করা যায়নি।',
    };
  }
}
