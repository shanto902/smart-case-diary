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
  | 'caseYear'
  | 'grNumber'
  | 'policeStation'
  | 'courtName'
  | 'partyName'
  | 'oppositePartyName'
  | 'representedSide'
  | 'sections'
  | 'filingDate'
  | 'nextHearing'
  | 'status'
  | 'clientPhone'
  | 'notes'
  | 'source';

export interface PrintColumnDef {
  id: PrintColumnId;
  label: string;
  required?: boolean;
}

export const PRINT_COLUMN_DEFS: PrintColumnDef[] = [
  { id: 'serial', label: 'ক্রমিক', required: true },
  { id: 'caseType', label: 'ধরন' },
  { id: 'caseNumber', label: 'মামলা নং' },
  { id: 'caseYear', label: 'সাল' },
  { id: 'grNumber', label: 'জি আর নং' },
  { id: 'policeStation', label: 'থানা' },
  { id: 'courtName', label: 'আদালত' },
  { id: 'partyName', label: 'পক্ষের নাম' },
  { id: 'oppositePartyName', label: 'বিপক্ষের নাম' },
  { id: 'representedSide', label: 'প্রতিনিধিত্ব' },
  { id: 'sections', label: 'ধারা / আইন' },
  { id: 'filingDate', label: 'দায়ের / পূর্ব তারিখ' },
  { id: 'nextHearing', label: 'পরবর্তী তারিখ' },
  { id: 'status', label: 'অবস্থা' },
  { id: 'clientPhone', label: 'মোবাইল' },
  { id: 'notes', label: 'মন্তব্য' },
  { id: 'source', label: 'উৎস' },
];

export type PrintColumnSelection = Record<PrintColumnId, boolean>;

export function createDefaultPrintColumns(): PrintColumnSelection {
  return PRINT_COLUMN_DEFS.reduce((acc, col) => {
    acc[col.id] = true;
    return acc;
  }, {} as PrintColumnSelection);
}

/** Escape HTML, then convert any remaining English digits to Bangla. */
function bnHtml(value: string): string {
  const escaped = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  return toBanglaDigits(escaped);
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
    parts.push(`খোঁজ: “${toBanglaDigits(filters.query.trim())}”`);
  }
  if (filters.caseType && filters.caseType !== 'সকল') {
    parts.push(`ধরন: ${filters.caseType}`);
  }
  if (filters.status && filters.status !== 'সকল') {
    parts.push(`অবস্থা: ${filters.status}`);
  }
  if (filters.policeStation?.trim()) {
    parts.push(`থানা: ${toBanglaDigits(filters.policeStation.trim())}`);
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
  return parts.map(escapeHtml).map((p) => toBanglaDigits(p)).join(' · ');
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
  if (selected.length === 0) {
    return PRINT_COLUMN_DEFS.filter((c) => c.id === 'serial');
  }
  if (!selected.some((c) => c.id === 'serial')) {
    const serial = PRINT_COLUMN_DEFS.find((c) => c.id === 'serial');
    return serial ? [serial, ...selected] : selected;
  }
  return selected;
}

function dash(): string {
  return '—';
}

function cellForColumn(
  col: PrintColumnDef,
  row: PrintCaseRow,
  index: number
): string {
  const { item, source, ownerName } = row;

  switch (col.id) {
    case 'serial':
      return `<td class="c-serial">${toBanglaDigits(String(index + 1))}</td>`;
    case 'caseType':
      return `<td class="c-type">${bnHtml(item.caseType || dash())}</td>`;
    case 'caseNumber':
      return `<td class="c-no">${bnHtml(item.caseNumber || dash())}</td>`;
    case 'caseYear':
      return `<td class="c-year">${bnHtml(item.caseYear || dash())}</td>`;
    case 'grNumber':
      return `<td class="c-no">${bnHtml(item.grNumber || dash())}</td>`;
    case 'policeStation':
      return `<td class="c-thana">${bnHtml(item.policeStation || dash())}</td>`;
    case 'courtName':
      return `<td class="c-court">${bnHtml(item.courtName || dash())}</td>`;
    case 'partyName':
      return `<td class="c-party">${bnHtml(item.partyName || dash())}</td>`;
    case 'oppositePartyName':
      return `<td class="c-party">${bnHtml(
        item.oppositePartyName || 'অজ্ঞাত বিপক্ষ'
      )}</td>`;
    case 'representedSide':
      return `<td class="c-side">${bnHtml(
        item.representedSide || 'বাদী পক্ষ'
      )}</td>`;
    case 'sections':
      return `<td class="c-section">${bnHtml(
        item.sectionsAndAct || dash()
      )}</td>`;
    case 'filingDate':
      return `<td class="c-date">${bnHtml(
        item.filingDate ? formatBanglaDate(item.filingDate) : dash()
      )}</td>`;
    case 'nextHearing':
      return `<td class="c-date">${bnHtml(
        item.nextHearingDate
          ? formatBanglaDate(item.nextHearingDate)
          : dash()
      )}</td>`;
    case 'status':
      return `<td class="c-status">${bnHtml(item.status || dash())}</td>`;
    case 'clientPhone':
      return `<td class="c-phone">${bnHtml(
        item.clientPhone?.trim() || dash()
      )}</td>`;
    case 'notes':
      return `<td class="c-note">${bnHtml(
        item.notes?.trim() ? item.notes.trim().slice(0, 120) : dash()
      )}</td>`;
    case 'source':
      return `<td class="c-source">${bnHtml(
        source === 'public'
          ? ownerName
            ? `পাবলিক (${ownerName})`
            : 'পাবলিক'
          : 'নিজ'
      )}</td>`;
    default:
      return `<td>${dash()}</td>`;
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
      font-size: 10px;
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
      font-size: 9.5px;
      font-weight: 700;
      padding: 5px 3px;
      border: 1px solid #0A3642;
      text-align: center;
      vertical-align: middle;
    }
    table.tali tbody td {
      border: 1px solid #9aa8ad;
      padding: 4px 3px;
      vertical-align: top;
      word-wrap: break-word;
    }
    table.tali tbody tr:nth-child(even) td {
      background: #f7fafb;
    }
    table.tali tbody tr {
      page-break-inside: avoid;
    }
    .c-serial { text-align: center; font-weight: 700; }
    .c-type { text-align: center; font-weight: 700; color: #0F4C5C; }
    .c-no { text-align: center; font-weight: 800; }
    .c-year { text-align: center; font-weight: 700; }
    .c-party { font-weight: 600; }
    .c-side { text-align: center; font-weight: 700; color: #0F4C5C; }
    .c-date {
      text-align: center;
      font-weight: 800;
      color: #0F4C5C;
      white-space: nowrap;
    }
    .c-status { text-align: center; font-weight: 700; }
    .c-phone { text-align: center; font-weight: 700; white-space: nowrap; }
    .c-note { font-size: 9px; color: #333; }
    .c-source { font-size: 9px; color: #555; }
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
      <h1>তারিখভিত্তিক তালি খাতা</h1>
      <p class="sub">স্মার্ট কেস ডায়েরি · নির্বাচিত তারিখের শুনানি তালিকা</p>
      <p class="meta">সাজানো: পরবর্তী শুনানির তারিখ অনুসারে</p>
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
      <div class="by-name">${bnHtml(printedByName || 'অজানা ব্যবহারকারী')}</div>
      ${
        printedByEmail
          ? `<div class="by-email">${bnHtml(printedByEmail)}</div>`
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
