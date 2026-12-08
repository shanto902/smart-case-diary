import {
  createDefaultPrintColumns,
  PRINT_COLUMN_DEFS,
  PrintColumnId,
  PrintColumnSelection,
} from '../services/print/caseListPrint';
import { getDatabase } from './database';

const PRINT_COLUMNS_KEY = 'print_columns_v1';

function normalizeSelection(
  raw: Partial<Record<string, boolean>> | null | undefined
): PrintColumnSelection {
  const defaults = createDefaultPrintColumns();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const next = { ...defaults };
  for (const col of PRINT_COLUMN_DEFS) {
    if (typeof raw[col.id] === 'boolean') {
      next[col.id] = raw[col.id] as boolean;
    }
  }
  // Required columns always stay on
  for (const col of PRINT_COLUMN_DEFS) {
    if (col.required) next[col.id] = true;
  }
  return next;
}

export async function getSavedPrintColumns(): Promise<PrintColumnSelection> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    [PRINT_COLUMNS_KEY]
  );

  if (!row?.value) {
    return createDefaultPrintColumns();
  }

  try {
    const parsed = JSON.parse(row.value) as Partial<
      Record<PrintColumnId, boolean>
    >;
    return normalizeSelection(parsed);
  } catch {
    return createDefaultPrintColumns();
  }
}

export async function savePrintColumns(
  columns: PrintColumnSelection
): Promise<void> {
  const db = await getDatabase();
  const normalized = normalizeSelection(columns);
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    [PRINT_COLUMNS_KEY, JSON.stringify(normalized), now]
  );
}
