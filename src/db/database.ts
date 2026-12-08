import * as SQLite from "expo-sqlite";

const DB_NAME = "smart_case_diary.db";

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!initPromise) {
    initPromise = initializeDatabase();
  }
  return initPromise;
}

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY NOT NULL,
      case_number TEXT NOT NULL,
      case_number_normalized TEXT NOT NULL DEFAULT '',
      case_year TEXT NOT NULL DEFAULT '',
      gr_number TEXT NOT NULL DEFAULT '',
      case_type TEXT NOT NULL,
      police_station TEXT NOT NULL DEFAULT '',
      court_name TEXT NOT NULL DEFAULT '',
      party_name TEXT NOT NULL,
      opposite_party_name TEXT NOT NULL DEFAULT '',
      represented_side TEXT NOT NULL DEFAULT 'বাদী পক্ষ',
      sections_and_act TEXT NOT NULL DEFAULT '',
      filing_date TEXT NOT NULL DEFAULT '',
      next_hearing_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'চলমান',
      notes TEXT NOT NULL DEFAULT '',
      client_phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'local_only'
    );

    CREATE TABLE IF NOT EXISTS case_activities (
      id TEXT PRIMARY KEY NOT NULL,
      case_id TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      next_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (case_id) REFERENCES cases (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_cases_number ON cases (case_number_normalized);
    CREATE INDEX IF NOT EXISTS idx_cases_next_date ON cases (next_hearing_date);
    CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status);
    CREATE INDEX IF NOT EXISTS idx_cases_type ON cases (case_type);
    CREATE INDEX IF NOT EXISTS idx_activities_case_id ON case_activities (case_id);
    CREATE INDEX IF NOT EXISTS idx_activities_date ON case_activities (activity_date);

    CREATE TABLE IF NOT EXISTS sync_deletes (
      id TEXT PRIMARY KEY NOT NULL,
      table_name TEXT NOT NULL,
      record_id TEXT NOT NULL,
      deleted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
  `);

  const cols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(cases)'
  );
  if (cols.some((c) => c.name === 'next_hearing_time')) {
    await db.execAsync('ALTER TABLE cases DROP COLUMN next_hearing_time;');
  }
  if (!cols.some((c) => c.name === 'case_year')) {
    await db.execAsync(
      "ALTER TABLE cases ADD COLUMN case_year TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!cols.some((c) => c.name === 'gr_number')) {
    await db.execAsync(
      "ALTER TABLE cases ADD COLUMN gr_number TEXT NOT NULL DEFAULT '';"
    );
  }
  if (!cols.some((c) => c.name === 'represented_side')) {
    await db.execAsync(
      "ALTER TABLE cases ADD COLUMN represented_side TEXT NOT NULL DEFAULT 'বাদী পক্ষ';"
    );
  }

  dbInstance = db;
  return db;
}
