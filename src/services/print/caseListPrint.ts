import * as Print from 'expo-print';
import { CaseSearchFilters, LegalCase } from '../../types/case';
import { formatBanglaDate, toBanglaDigits } from '../../utils/bangla';

export interface PrintCaseRow {
  item: LegalCase;
  source: 'local' | 'public';
  ownerName?: string;
}

export type PrintColumnId =
  | 'serial'
  | 'caseType'
  | 'caseNumber'
  | 'policeStation'
  | 'parties'
  | 'sections'
  | 'nextHearing'
  | 'status'
  | 'notes';

export interface PrintColumnDef {
  id: PrintColumnId;
  label: string;
  /** Serial is always useful; keep selectable but default on */
  required?: boolean;
}

export const PRINT_COLUMN_DEFS: PrintColumnDef[] = [
  { id: 'serial', label: 'ক্রমিক', required: true },
  { id: 'caseType', label: 'ধরন' },
  { id: 'caseNumber', label: 'মামলা নং' },
  { id: 'policeStation', label: 'থানা' },
  { id: 'parties', label: 'পক্ষদ্বয় / প্রতিনিধিত্ব' },
  { id: 'sections', label: 'ধারা / আইন' },
  { id: 'nextHearing', label: 'পরবর্তী তারিখ' },
  { id: 'status', label: 'অবস্থা' },
  { id: 'notes', label: 'মন্তব্য' },
];

export type PrintColumnSelection = Record<PrintColumnId, boolean>;

export function createDefaultPrintColumns(): PrintColumnSelection {
  return PRINT_COLUMN_DEFS.reduce((acc, col) => {
    acc[col.id] = true;
    return acc;
  }, {} as PrintColumnSelection);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function scopeLabel(scope: CaseSearchFilters['diaryScope']): string {
  if (scope === 'mine') return 'আমার মামলা';
  if (scope === 'public') return 'পাবলিক মামলা';
  return 'সকল মামলা';
}

function buildFilterSummary(filters: CaseSearchFilters): string {
  const parts: string[] = [scopeLabel(filters.diaryScope)];
  if (filters.query?.trim()) {
    parts.push(`খোঁজ: “${filters.query.trim()}”`);
  }
  if (filters.caseType && filters.caseType !== 'সকল') {
    parts.push(`ধরন: ${filters.caseType}`);
  }
  if (filters.status && filters.status !== 'সকল') {
    parts.push(`অবস্থা: ${filters.status}`);
  }
  if (filters.policeStation?.trim()) {
    parts.push(`থানা: ${filters.policeStation.trim()}`);
  }
  if (filters.dateFrom?.trim() || filters.dateTo?.trim()) {
    const from = filters.dateFrom?.trim()
      ? formatBanglaDate(filters.dateFrom.trim())
      : '…';
    const to = filters.dateTo?.trim()
      ? formatBanglaDate(filters.dateTo.trim())
      : '…';
    parts.push(`তারিখ: ${from} – ${to}`);
  }
  return parts.map(escapeHtml).join(' · ');
}

function caseNumberLabel(item: LegalCase): string {
  const num = toBanglaDigits(item.caseNumber);
  const year = item.caseYear ? `/${toBanglaDigits(item.caseYear)}` : '';
  return `${num}${year}`;
}

function sortForTaliKhata(rows: PrintCaseRow[]): PrintCaseRow[] {
  return [...rows].sort((a, b) => {
    const aDate = a.item.nextHearingDate || '9999-99-99';
    const bDate = b.item.nextHearingDate || '9999-99-99';
    if (aDate !== bDate) return aDate.localeCompare(bDate);
    const aNo = `${a.item.caseNumber}-${a.item.caseYear ?? ''}`;
    const bNo = `${b.item.caseNumber}-${b.item.caseYear ?? ''}`;
    return aNo.localeCompare(bNo, 'bn');
  });
}

function activeColumns(columns: PrintColumnSelection): PrintColumnDef[] {
  const selected = PRINT_COLUMN_DEFS.filter((col) => columns[col.id]);
  // Always keep at least serial so the table is usable
  if (selected.length === 0) {
    return PRINT_COLUMN_DEFS.filter((c) => c.id === 'serial');
  }
  if (!selected.some((c) => c.id === 'serial')) {
    const serial = PRINT_COLUMN_DEFS.find((c) => c.id === 'serial');
    return serial ? [serial, ...selected] : selected;
  }
  return selected;
}

function cellForColumn(
  col: PrintColumnDef,
  row: PrintCaseRow,
  index: number
): string {
  const { item, source, ownerName } = row;
  const parties = `${escapeHtml(item.partyName)} বনাম ${escapeHtml(
    item.oppositePartyName || 'অজ্ঞাত বিপক্ষ'
  )}`;
  const sourceNote =
    source === 'public'
      ? escapeHtml(ownerName ? `পাবলিক (${ownerName})` : 'পাবলিক')
      : 'নিজ';

  switch (col.id) {
    case 'serial':
      return `<td class="c-serial">${toBanglaDigits(String(index + 1))}</td>`;
    case 'caseType':
      return `<td class="c-type">${escapeHtml(item.caseType)}</td>`;
    case 'caseNumber':
      return `<td class="c-no">${escapeHtml(caseNumberLabel(item))}</td>`;
    case 'policeStation':
      return `<td class="c-thana">${escapeHtml(item.policeStation || '—')}</td>`;
    case 'parties':
      return `<td class="c-party">${parties}<div class="side">${escapeHtml(
        item.representedSide || 'বাদী পক্ষ'
      )}</div></td>`;
    case 'sections':
      return `<td class="c-section">${escapeHtml(
        item.sectionsAndAct || '—'
      )}</td>`;
    case 'nextHearing':
      return `<td class="c-date">${escapeHtml(
        item.nextHearingDate
          ? formatBanglaDate(item.nextHearingDate)
          : '—'
      )}</td>`;
    case 'status':
      return `<td class="c-status">${escapeHtml(item.status || '—')}</td>`;
    case 'notes':
      return `<td class="c-note">${escapeHtml(
        item.notes?.trim() ? item.notes.trim().slice(0, 80) : sourceNote
      )}</td>`;
    default:
      return '<td>—</td>';
  }
}

function renderTaliRow(
  row: PrintCaseRow,
  index: number,
  cols: PrintColumnDef[]
): string {
  return `<tr>${cols.map((col) => cellForColumn(col, row, index)).join('')}</tr>`;
}

export function buildCaseListPrintHtml(options: {
  rows: PrintCaseRow[];
  filters: CaseSearchFilters;
  printedByName: string;
  printedByEmail?: string;
  columns?: PrintColumnSelection;
}): string {
  const {
    filters,
    printedByName,
    printedByEmail,
    columns = createDefaultPrintColumns(),
  } = options;
  const cols = activeColumns(columns);
  const rows = sortForTaliKhata(options.rows);
  const now = new Date();
  const printedAt = `${formatBanglaDate(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`
  )} · ${toBanglaDigits(
    `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`
  )}`;
  const filterLine = buildFilterSummary(filters);
  const tableRows = rows.map((row, i) => renderTaliRow(row, i, cols)).join('');
  const headerCells = cols
    .map((col) => `<th>${escapeHtml(col.label)}</th>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>তালি খাতা — স্মার্ট কেস ডায়েরি</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 12mm 10mm 18mm 10mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #1a1a1a;
      font-family: "Noto Sans Bengali", "Kalpurush", "SolaimanLipi", "Hind Siliguri", serif;
      font-size: 10.5px;
      line-height: 1.35;
      background: #fff;
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2.5px solid #0F4C5C;
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .title-block h1 {
      margin: 0;
      font-size: 18px;
      color: #0F4C5C;
      letter-spacing: 0.4px;
    }
    .title-block .sub {
      margin: 2px 0 0;
      font-size: 11px;
      color: #444;
      font-weight: 600;
    }
    .title-block .meta {
      margin: 2px 0 0;
      font-size: 10px;
      color: #666;
    }
    .right-meta {
      text-align: right;
      font-size: 10px;
      color: #444;
    }
    .right-meta strong {
      display: block;
      font-size: 12px;
      color: #0F4C5C;
      margin-bottom: 2px;
    }
    .filter-line {
      border: 1px solid #0F4C5C;
      background: #f3f8f9;
      padding: 5px 8px;
      margin-bottom: 8px;
      font-size: 10px;
      font-weight: 600;
      color: #0F4C5C;
    }
    table.tali {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
    }
    table.tali thead th {
      background: #0F4C5C;
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      padding: 6px 4px;
      border: 1px solid #0A3642;
      text-align: center;
      vertical-align: middle;
    }
    table.tali tbody td {
      border: 1px solid #9aa8ad;
      padding: 5px 4px;
      vertical-align: top;
      word-wrap: break-word;
    }
    table.tali tbody tr:nth-child(even) td {
      background: #f7fafb;
    }
    table.tali tbody tr {
      page-break-inside: avoid;
    }
    .c-serial { width: 4%; text-align: center; font-weight: 700; }
    .c-type { text-align: center; font-weight: 700; color: #0F4C5C; }
    .c-no { text-align: center; font-weight: 800; font-size: 11px; }
    .c-party { font-weight: 600; }
    .c-party .side {
      margin-top: 2px;
      font-size: 9px;
      color: #0F4C5C;
      font-weight: 700;
    }
    .c-date {
      text-align: center;
      font-weight: 800;
      color: #0F4C5C;
      white-space: nowrap;
    }
    .c-status { text-align: center; font-weight: 700; }
    .c-note { font-size: 9.5px; color: #333; }
    .empty {
      border: 1px dashed #999;
      padding: 28px;
      text-align: center;
      color: #666;
    }
    .spacer { height: 28px; }
    .page-footer-fixed {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1px solid #0F4C5C;
      padding-top: 4px;
      background: #fff;
      font-size: 9.5px;
    }
    .footer-left { color: #777; }
    .footer-right {
      text-align: right;
      margin-left: auto;
      color: #0F4C5C;
    }
    .footer-right .by-label {
      font-size: 8.5px;
      color: #666;
      font-weight: 600;
    }
    .footer-right .by-name {
      font-size: 11px;
      font-weight: 800;
    }
    .footer-right .by-email {
      font-size: 9px;
      color: #666;
    }
  </style>
</head>
<body>
  <div class="top">
    <div class="title-block">
      <h1>তালি খাতা</h1>
      <p class="sub">স্মার্ট কেস ডায়েরি · আইনজীবীর দৈনন্দিন মামলার তালিকা</p>
      <p class="meta">সাজানো: পরবর্তী শুনানির তারিখ অনুসারে (সহজে খুঁজে পাওয়ার জন্য)</p>
    </div>
    <div class="right-meta">
      <strong>মোট ${toBanglaDigits(String(rows.length))} টি মামলা</strong>
      মুদ্রণ: ${escapeHtml(printedAt)}
    </div>
  </div>

  <div class="filter-line">ফিল্টার: ${filterLine}</div>

  ${
    rows.length === 0
      ? `<div class="empty">নির্বাচিত ফিল্টারে কোনো মামলা পাওয়া যায়নি।</div>`
      : `<table class="tali">
    <thead>
      <tr>${headerCells}</tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>`
  }

  <div class="spacer"></div>

  <footer class="page-footer-fixed">
    <div class="footer-left">Smart Case Diary · তালি খাতা</div>
    <div class="footer-right">
      <div class="by-label">প্রিন্ট করেছেন</div>
      <div class="by-name">${escapeHtml(printedByName || 'অজানা ব্যবহারকারী')}</div>
      ${
        printedByEmail
          ? `<div class="by-email">${escapeHtml(printedByEmail)}</div>`
          : ''
      }
    </div>
  </footer>
</body>
</html>`;
}

export async function printFilteredCases(options: {
  rows: PrintCaseRow[];
  filters: CaseSearchFilters;
  printedByName: string;
  printedByEmail?: string;
  columns?: PrintColumnSelection;
}): Promise<void> {
  const html = buildCaseListPrintHtml(options);
  await Print.printAsync({
    html,
    orientation: Print.Orientation.landscape,
  });
}
