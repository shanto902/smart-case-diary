import { CaseType } from '../../types/case';
import { toBanglaDigits, toEnglishDigits } from '../../utils/bangla';
import {
  BANGLA_MONTH_MAP,
  CASE_TYPE_RULES,
  KNOWN_ACTS_KEYWORDS,
  POLICE_STATION_DICTIONARY,
} from './dictionaries';

export type ExtractionConfidence = 'high' | 'medium' | 'none';

export interface ExtractedField<T = string> {
  value: T;
  confidence: ExtractionConfidence;
  matchedBy?: string;
}

export interface ExtractedCaseResult {
  rawText: string;
  caseType: ExtractedField<CaseType | ''>;
  policeStation: ExtractedField<string>;
  caseNumber: ExtractedField<string>;
  partyName: ExtractedField<string>;
  oppositePartyName: ExtractedField<string>;
  sectionsAndAct: ExtractedField<string>;
  courtName: ExtractedField<string>;
  hearingDate: ExtractedField<string>;
}

const CLAUSE_BOUNDARY =
  '(?=,|;|\\n|\\r|$|\\s+(?:মামলার\\s*ধরন|মামলা\\s*(?:নং|নম্বর)|থানা|আদালত|কোর্ট|বিপক্ষ|বিবাদী|আসামী|প্রতিপক্ষ|পক্ষ|বাদী|ধারা|আইন|তারিখ|শুনানি))';

function cleanValue(val: string | undefined): string {
  if (!val) return '';
  return val
    .replace(/^[:\-\s–—।,]+/, '')
    .replace(/[:\-\s–—।,]+$/, '')
    .trim();
}

function extractCaseType(text: string): ExtractedField<CaseType | ''> {
  // Prefer explicit label match first
  const labeledMatch = text.match(
    /(?:মামলার\s*ধরন|মামলার\s*প্রকার|ধরন)\s*[:\-–]?\s*([^\n,;]+)/i
  );
  if (labeledMatch?.[1]) {
    const candidate = labeledMatch[1].toLowerCase().trim();
    for (const rule of CASE_TYPE_RULES) {
      if (rule.keywords.some((kw) => candidate.includes(kw.toLowerCase()))) {
        return {
          value: rule.caseType,
          confidence: 'high',
          matchedBy: 'লেবেল ও ক্যাটাগরি অভিধান',
        };
      }
    }
  }

  // Fallback to keyword match anywhere in text
  const lower = text.toLowerCase();
  for (const rule of CASE_TYPE_RULES) {
    for (const kw of rule.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        return {
          value: rule.caseType,
          confidence: 'medium',
          matchedBy: `কীওয়ার্ড (${kw})`,
        };
      }
    }
  }

  return { value: '', confidence: 'none' };
}

function extractPoliceStation(text: string): ExtractedField<string> {
  const labeledRegex = new RegExp(
    `(?:থানার\\s*নাম|থানা)\\s*[:\\-–]?\\s*([^\\n,;]+?)${CLAUSE_BOUNDARY}`,
    'i'
  );
  const labeled = text.match(labeledRegex);
  if (labeled?.[1]) {
    const cleaned = cleanValue(labeled[1]);
    if (cleaned.length >= 2) {
      return {
        value: cleaned,
        confidence: 'high',
        matchedBy: 'থানা লেবেল',
      };
    }
  }

  // Dictionary match
  for (const thana of POLICE_STATION_DICTIONARY) {
    if (text.includes(thana)) {
      return {
        value: thana,
        confidence: 'medium',
        matchedBy: 'থানা অভিধান',
      };
    }
  }

  return { value: '', confidence: 'none' };
}

function extractCaseNumber(text: string): ExtractedField<string> {
  const labeled = text.match(
    /(?:মামলা\s*(?:নং|নম্বর|নংঃ|#)|কেস\s*(?:নং|নম্বর))\s*[:\-–]?\s*([০-৯0-9]+\s*[/\-]\s*[০-৯0-9]+|[০-৯0-9]+)/i
  );
  if (labeled?.[1]) {
    const cleaned = cleanValue(labeled[1]).replace(/\s+/g, '');
    return {
      value: toBanglaDigits(cleaned),
      confidence: 'high',
      matchedBy: 'মামলা নম্বর লেবেল',
    };
  }

  // Standalone pattern like 125/2026 or ১২৫/২০২৬
  const slashNumber = text.match(/\b([০-৯0-9]{1,5}\s*\/\s*[০-৯0-9]{4})\b/);
  if (slashNumber?.[1]) {
    const cleaned = cleanValue(slashNumber[1]).replace(/\s+/g, '');
    return {
      value: toBanglaDigits(cleaned),
      confidence: 'medium',
      matchedBy: 'নম্বর/সাল ফরম্যাট',
    };
  }

  return { value: '', confidence: 'none' };
}

function extractPartyName(text: string): ExtractedField<string> {
  // Negative lookbehind-free approach: avoid matching বিপক্ষ or প্রতিপক্ষ as পক্ষ
  const regex = new RegExp(
    `(?:^|[\\s,;\\n])(?:পক্ষের\\s*নাম|পক্ষ|বাদী|আবেদনকারী)\\s*[:\\-–]?\\s*([^\\n,;]+?)${CLAUSE_BOUNDARY}`,
    'i'
  );
  const match = text.match(regex);
  if (match?.[1]) {
    const cleaned = cleanValue(match[1]);
    if (cleaned.length >= 2) {
      return {
        value: cleaned,
        confidence: 'high',
        matchedBy: 'পক্ষ/বাদী লেবেল',
      };
    }
  }
  return { value: '', confidence: 'none' };
}

function extractOppositePartyName(text: string): ExtractedField<string> {
  const regex = new RegExp(
    `(?:বিপক্ষের\\s*নাম|বিপক্ষ|বিবাদী|প্রতিপক্ষ|আসামী)\\s*[:\\-–]?\\s*([^\\n,;]+?)${CLAUSE_BOUNDARY}`,
    'i'
  );
  const match = text.match(regex);
  if (match?.[1]) {
    const cleaned = cleanValue(match[1]);
    if (cleaned.length >= 2) {
      return {
        value: cleaned,
        confidence: 'high',
        matchedBy: 'বিপক্ষ/বিবাদী লেবেল',
      };
    }
  }
  return { value: '', confidence: 'none' };
}

function extractSectionsAndAct(text: string): ExtractedField<string> {
  const regex = new RegExp(
    `(?:সংশ্লিষ্ট\\s*আইন\\s*ও\\s*ধারা|আইন\\s*ও\\s*ধারা|ধারা|Section)\\s*[:\\-–]?\\s*([^\\n,;]+?)${CLAUSE_BOUNDARY}`,
    'i'
  );
  const match = text.match(regex);
  if (match?.[1]) {
    const cleaned = cleanValue(match[1]);
    if (cleaned.length >= 1) {
      const formatted = toBanglaDigits(cleaned);
      // Check if an act name precedes or is inside
      const matchedAct = KNOWN_ACTS_KEYWORDS.find((act) => text.includes(act));
      const value =
        matchedAct && !formatted.includes(matchedAct)
          ? `${matchedAct} ${formatted}`
          : formatted;
      return {
        value,
        confidence: 'high',
        matchedBy: 'ধারা/আইন লেবেল',
      };
    }
  }

  // Fallback: known act keyword + numbers nearby
  for (const act of KNOWN_ACTS_KEYWORDS) {
    if (text.includes(act)) {
      return {
        value: act,
        confidence: 'medium',
        matchedBy: 'আইনের নাম অভিধান',
      };
    }
  }

  return { value: '', confidence: 'none' };
}

function extractCourtName(text: string): ExtractedField<string> {
  const regex = new RegExp(
    `(?:আদালতের\\s*নাম|আদালত|কোর্ট)\\s*[:\\-–]?\\s*([^\\n,;]+?)${CLAUSE_BOUNDARY}`,
    'i'
  );
  const match = text.match(regex);
  if (match?.[1]) {
    const cleaned = cleanValue(match[1]);
    if (cleaned.length >= 3) {
      return {
        value: cleaned,
        confidence: 'high',
        matchedBy: 'আদালত লেবেল',
      };
    }
  }
  return { value: '', confidence: 'none' };
}

export function parseDateToIso(text: string): ExtractedField<string> {
  const normalized = toEnglishDigits(text);

  // YYYY-MM-DD
  const isoMatch = normalized.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return {
      value: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      confidence: 'high',
      matchedBy: 'YYYY-MM-DD তারিখ',
    };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = normalized.match(/\b(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})\b/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const day = Number(d);
    const month = Number(m);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return {
        value: `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        confidence: 'high',
        matchedBy: 'DD/MM/YYYY তারিখ',
      };
    }
  }

  // Bangla month format e.g. 15 ডিসেম্বর 2026
  for (const [bnMonth, monthNum] of Object.entries(BANGLA_MONTH_MAP)) {
    const bnDateRegex = new RegExp(
      `(\\d{1,2})\\s+${bnMonth}[,\\s]+(\\d{4})`
    );
    const m = normalized.match(bnDateRegex);
    if (m) {
      return {
        value: `${m[2]}-${monthNum}-${m[1].padStart(2, '0')}`,
        confidence: 'high',
        matchedBy: 'বাংলা মাসের তারিখ',
      };
    }
  }

  return { value: '', confidence: 'none' };
}

/**
 * Rule-based Bangla & English legal text extraction engine.
 * Runs 100% locally on-device with zero external AI or network calls.
 * Leaves fields empty when not confidently identified.
 */
export function extractCaseFieldsFromText(rawText: string): ExtractedCaseResult {
  const text = rawText.trim();
  if (!text) {
    return {
      rawText: '',
      caseType: { value: '', confidence: 'none' },
      policeStation: { value: '', confidence: 'none' },
      caseNumber: { value: '', confidence: 'none' },
      partyName: { value: '', confidence: 'none' },
      oppositePartyName: { value: '', confidence: 'none' },
      sectionsAndAct: { value: '', confidence: 'none' },
      courtName: { value: '', confidence: 'none' },
      hearingDate: { value: '', confidence: 'none' },
    };
  }

  return {
    rawText: text,
    caseType: extractCaseType(text),
    policeStation: extractPoliceStation(text),
    caseNumber: extractCaseNumber(text),
    partyName: extractPartyName(text),
    oppositePartyName: extractOppositePartyName(text),
    sectionsAndAct: extractSectionsAndAct(text),
    courtName: extractCourtName(text),
    hearingDate: parseDateToIso(text),
  };
}
