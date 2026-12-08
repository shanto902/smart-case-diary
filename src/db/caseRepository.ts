import {
  CaseActivity,
  CaseActivityInput,
  CaseSearchFilters,
  DashboardStats,
  LegalCase,
  LegalCaseInput,
} from "../types/case";
import {
  addDaysIsoDate,
  generateId,
  getTodayIsoDate,
  toEnglishDigits,
} from "../utils/bangla";
import { buildSearchTokens } from "../utils/searchQuery";
import { getDatabase } from "./database";

interface CaseRow {
  id: string;
  case_number: string;
  case_number_normalized: string;
  case_year: string;
  gr_number: string;
  case_type: LegalCase["caseType"];
  police_station: string;
  court_name: string;
  party_name: string;
  opposite_party_name: string;
  represented_side: string;
  sections_and_act: string;
  filing_date: string;
  next_hearing_date: string;
  status: LegalCase["status"];
  notes: string;
  client_phone: string;
  created_at: string;
  updated_at: string;
  sync_status: LegalCase["syncStatus"];
}

interface ActivityRow {
  id: string;
  case_id: string;
  activity_date: string;
  activity_type: CaseActivity["activityType"];
  title: string;
  description: string;
  next_date: string;
  created_at: string;
}

function mapCaseRow(row: CaseRow): LegalCase {
  return {
    id: row.id,
    caseNumber: row.case_number,
    caseYear: row.case_year ?? '',
    grNumber: row.gr_number ?? '',
    caseType: row.case_type,
    policeStation: row.police_station,
    courtName: row.court_name,
    partyName: row.party_name,
    oppositePartyName: row.opposite_party_name,
    representedSide: row.represented_side ?? "বাদী পক্ষ",
    sectionsAndAct: row.sections_and_act,
    filingDate: row.filing_date,
    nextHearingDate: row.next_hearing_date,
    status: row.status,
    notes: row.notes,
    clientPhone: row.client_phone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    syncStatus: row.sync_status,
  };
}

function mapActivityRow(row: ActivityRow): CaseActivity {
  return {
    id: row.id,
    caseId: row.case_id,
    activityDate: row.activity_date,
    activityType: row.activity_type,
    title: row.title,
    description: row.description,
    nextDate: row.next_date,
    createdAt: row.created_at,
  };
}

export async function getAllCases(): Promise<LegalCase[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<CaseRow>(
    `SELECT * FROM cases ORDER BY
      CASE WHEN next_hearing_date = '' THEN 1 ELSE 0 END,
      next_hearing_date ASC,
      updated_at DESC`,
  );
  return rows.map(mapCaseRow);
}

export async function getCaseById(id: string): Promise<LegalCase | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<CaseRow>(
    "SELECT * FROM cases WHERE id = ?",
    [id],
  );
  return row ? mapCaseRow(row) : null;
}

export async function createCase(input: LegalCaseInput): Promise<LegalCase> {
  const db = await getDatabase();
  const id = generateId("case");
  const now = new Date().toISOString();
  const normalizedNum = toEnglishDigits(input.caseNumber).trim();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO cases (
        id, case_number, case_number_normalized, case_year, gr_number, case_type, police_station,
        court_name, party_name, opposite_party_name, represented_side, sections_and_act,
        filing_date, next_hearing_date, status, notes, client_phone,
        created_at, updated_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.caseNumber.trim(),
        normalizedNum,
        (input.caseYear ?? '').trim(),
        (input.grNumber ?? '').trim(),
        input.caseType,
        input.policeStation.trim(),
        input.courtName.trim(),
        input.partyName.trim(),
        input.oppositePartyName.trim(),
        (input.representedSide ?? "বাদী পক্ষ").trim(),
        input.sectionsAndAct.trim(),
        input.filingDate.trim(),
        input.nextHearingDate.trim(),
        input.status,
        input.notes.trim(),
        input.clientPhone.trim(),
        now,
        now,
        "local_only",
      ],
    );

    const activityId = generateId("act");
    await db.runAsync(
      `INSERT INTO case_activities (
        id, case_id, activity_date, activity_type, title, description, next_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        activityId,
        id,
        input.filingDate.trim() || getTodayIsoDate(),
        "তৈরি",
        "নতুন মামলা ডায়েরিতে যুক্ত হয়েছে",
        `${input.caseType} মামলা নম্বর ${input.caseNumber.trim()} (${input.partyName.trim()})`,
        input.nextHearingDate.trim(),
        now,
      ],
    );
  });

  const created = await getCaseById(id);
  if (!created) {
    throw new Error("মামলা সংরক্ষণ করা যায়নি");
  }
  return created;
}

export async function updateCase(
  id: string,
  input: LegalCaseInput,
): Promise<LegalCase> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const normalizedNum = toEnglishDigits(input.caseNumber).trim();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE cases SET
        case_number = ?,
        case_number_normalized = ?,
        case_year = ?,
        gr_number = ?,
        case_type = ?,
        police_station = ?,
        court_name = ?,
        party_name = ?,
        opposite_party_name = ?,
        represented_side = ?,
        sections_and_act = ?,
        filing_date = ?,
        next_hearing_date = ?,
        status = ?,
        notes = ?,
        client_phone = ?,
        updated_at = ?,
        sync_status = 'pending_sync'
      WHERE id = ?`,
      [
        input.caseNumber.trim(),
        normalizedNum,
        (input.caseYear ?? '').trim(),
        (input.grNumber ?? '').trim(),
        input.caseType,
        input.policeStation.trim(),
        input.courtName.trim(),
        input.partyName.trim(),
        input.oppositePartyName.trim(),
        (input.representedSide ?? "বাদী পক্ষ").trim(),
        input.sectionsAndAct.trim(),
        input.filingDate.trim(),
        input.nextHearingDate.trim(),
        input.status,
        input.notes.trim(),
        input.clientPhone.trim(),
        now,
        id,
      ],
    );

    const activityId = generateId("act");
    await db.runAsync(
      `INSERT INTO case_activities (
        id, case_id, activity_date, activity_type, title, description, next_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        activityId,
        id,
        getTodayIsoDate(),
        "হালনাগাদ",
        "মামলার তথ্য হালনাগাদ করা হয়েছে",
        `অবস্থা: ${input.status}`,
        input.nextHearingDate.trim(),
        now,
      ],
    );
  });

  const updated = await getCaseById(id);
  if (!updated) {
    throw new Error("হালনাগাদ করা মামলা পাওয়া যায়নি");
  }
  return updated;
}

export async function deleteCase(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM cases WHERE id = ?", [id]);
    await db.runAsync(
      "INSERT OR REPLACE INTO sync_deletes (id, table_name, record_id, deleted_at) VALUES (?, ?, ?, ?)",
      [generateId("del"), "cases", id, now],
    );
  });
}

export async function searchCases(
  filters: CaseSearchFilters,
): Promise<LegalCase[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.query && filters.query.trim().length > 0) {
    const tokens = buildSearchTokens(filters.query);
    for (const token of tokens) {
      const likeRaw = `%${token.raw}%`;
      const likeEn = `%${token.enDigits}%`;
      const likeBn = `%${token.bnDigits}%`;
      const likeAlt = `%${token.altBangla}%`;

      conditions.push(`(
        case_number LIKE ? OR
        case_number LIKE ? OR
        case_number_normalized LIKE ? OR
        case_year LIKE ? OR
        case_year LIKE ? OR
        gr_number LIKE ? OR
        gr_number LIKE ? OR
        case_type LIKE ? OR
        party_name LIKE ? OR
        party_name LIKE ? OR
        opposite_party_name LIKE ? OR
        opposite_party_name LIKE ? OR
        police_station LIKE ? OR
        police_station LIKE ? OR
        court_name LIKE ? OR
        sections_and_act LIKE ? OR
        sections_and_act LIKE ? OR
        status LIKE ? OR
        client_phone LIKE ? OR
        notes LIKE ? OR
        EXISTS (
          SELECT 1 FROM case_activities ca
          WHERE ca.case_id = cases.id
            AND (ca.title LIKE ? OR ca.description LIKE ?)
        )
      )`);
      params.push(
        likeRaw,
        likeBn,
        likeEn,
        likeBn,
        likeEn,
        likeBn,
        likeEn,
        likeRaw,
        likeRaw,
        likeAlt,
        likeRaw,
        likeAlt,
        likeRaw,
        likeAlt,
        likeRaw,
        likeRaw,
        likeBn,
        likeRaw,
        likeEn,
        likeRaw,
        likeRaw,
        likeRaw,
      );
    }
  }

  if (filters.caseType && filters.caseType !== "সকল") {
    conditions.push("case_type = ?");
    params.push(filters.caseType);
  }

  if (filters.status && filters.status !== "সকল") {
    conditions.push("status = ?");
    params.push(filters.status);
  }

  if (filters.policeStation && filters.policeStation.trim().length > 0) {
    conditions.push("police_station LIKE ?");
    params.push(`%${filters.policeStation.trim()}%`);
  }

  if (filters.dateFrom && filters.dateFrom.trim().length > 0) {
    conditions.push("next_hearing_date != '' AND next_hearing_date >= ?");
    params.push(toEnglishDigits(filters.dateFrom.trim()));
  }

  if (filters.dateTo && filters.dateTo.trim().length > 0) {
    conditions.push("next_hearing_date != '' AND next_hearing_date <= ?");
    params.push(toEnglishDigits(filters.dateTo.trim()));
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = await db.getAllAsync<CaseRow>(
    `SELECT * FROM cases ${whereClause}
     ORDER BY
      CASE WHEN next_hearing_date = '' THEN 1 ELSE 0 END,
      next_hearing_date ASC,
      updated_at DESC`,
    params,
  );

  return rows.map(mapCaseRow);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDatabase();
  const today = getTodayIsoDate();
  const nextWeek = addDaysIsoDate(today, 7);

  const row = await db.getFirstAsync<{
    total_cases: number;
    active_cases: number;
    today_hearings: number;
    upcoming_hearings: number;
    disposed_cases: number;
  }>(
    `SELECT
      COUNT(*) AS total_cases,
      SUM(CASE WHEN status NOT IN ('রায়', 'নিষ্পত্তি') THEN 1 ELSE 0 END) AS active_cases,
      SUM(CASE WHEN next_hearing_date = ? AND status NOT IN ('রায়', 'নিষ্পত্তি') THEN 1 ELSE 0 END) AS today_hearings,
      SUM(CASE WHEN next_hearing_date >= ? AND next_hearing_date <= ? AND status NOT IN ('রায়', 'নিষ্পত্তি') THEN 1 ELSE 0 END) AS upcoming_hearings,
      SUM(CASE WHEN status IN ('রায়', 'নিষ্পত্তি') THEN 1 ELSE 0 END) AS disposed_cases
    FROM cases`,
    [today, today, nextWeek],
  );

  return {
    totalCases: row?.total_cases ?? 0,
    activeCases: row?.active_cases ?? 0,
    todayHearings: row?.today_hearings ?? 0,
    upcomingHearings: row?.upcoming_hearings ?? 0,
    disposedCases: row?.disposed_cases ?? 0,
  };
}

export async function getUpcomingHearings(limit = 5): Promise<LegalCase[]> {
  const db = await getDatabase();
  const today = getTodayIsoDate();
  const rows = await db.getAllAsync<CaseRow>(
    `SELECT * FROM cases
     WHERE next_hearing_date >= ? AND status NOT IN ('রায়', 'নিষ্পত্তি')
     ORDER BY next_hearing_date ASC
     LIMIT ?`,
    [today, limit],
  );
  return rows.map(mapCaseRow);
}

export async function getActivitiesByCaseId(
  caseId: string,
): Promise<CaseActivity[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ActivityRow>(
    `SELECT * FROM case_activities
     WHERE case_id = ?
     ORDER BY activity_date DESC, created_at DESC`,
    [caseId],
  );
  return rows.map(mapActivityRow);
}

export async function addCaseActivity(
  input: CaseActivityInput,
): Promise<CaseActivity> {
  const db = await getDatabase();
  const id = generateId("act");
  const now = new Date().toISOString();
  const cleanNextDate = toEnglishDigits(input.nextDate.trim());

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO case_activities (
        id, case_id, activity_date, activity_type, title, description, next_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.caseId,
        toEnglishDigits(input.activityDate.trim()),
        input.activityType,
        input.title.trim(),
        input.description.trim(),
        cleanNextDate,
        now,
      ],
    );

    if (cleanNextDate) {
      await db.runAsync(
        `UPDATE cases SET next_hearing_date = ?, updated_at = ?, sync_status = 'pending_sync' WHERE id = ?`,
        [cleanNextDate, now, input.caseId],
      );
    } else {
      await db.runAsync(
        `UPDATE cases SET updated_at = ?, sync_status = 'pending_sync' WHERE id = ?`,
        [now, input.caseId],
      );
    }
  });

  const row = await db.getFirstAsync<ActivityRow>(
    "SELECT * FROM case_activities WHERE id = ?",
    [id],
  );
  if (!row) {
    throw new Error("কার্যক্রম সংরক্ষণ করা যায়নি");
  }
  return mapActivityRow(row);
}

export async function deleteCaseActivity(id: string): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM case_activities WHERE id = ?", [id]);
    await db.runAsync(
      "INSERT OR REPLACE INTO sync_deletes (id, table_name, record_id, deleted_at) VALUES (?, ?, ?, ?)",
      [generateId("del"), "case_activities", id, now],
    );
  });
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM case_activities");
    await db.runAsync("DELETE FROM cases");
    await db.runAsync("DELETE FROM sync_deletes");
  });
}
