import { toBanglaDigits, toEnglishDigits } from './bangla';

const SPOKEN_FILLER_WORDS = new Set([
  'মামলা',
  'মামলার',
  'নম্বর',
  'নং',
  'থানা',
  'থানার',
  'ধারা',
  'পক্ষ',
  'বিপক্ষ',
  'খুঁজুন',
  'দেখাও',
  'case',
  'number',
  'thana',
  'section',
  'find',
  'search',
]);

export interface SearchToken {
  raw: string;
  enDigits: string;
  bnDigits: string;
  altBangla: string;
}

function swapBanglaVariants(str: string): string {
  return str
    .normalize('NFC')
    .replace(/য়/g, 'য়')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়');
}

/**
 * Splits a typed or spoken search query into normalized tokens for cross-field matching.
 */
export function buildSearchTokens(query: string): SearchToken[] {
  const cleaned = query
    .replace(/[।,;:!?'"()]/g, ' ')
    .trim();
  if (!cleaned) return [];

  const parts = cleaned.split(/\s+/).filter(Boolean);
  const meaningful = parts.filter(
    (p) => !SPOKEN_FILLER_WORDS.has(p.toLowerCase())
  );
  const activeParts = meaningful.length > 0 ? meaningful : parts;

  return activeParts.map((part) => ({
    raw: part,
    enDigits: toEnglishDigits(part),
    bnDigits: toBanglaDigits(toEnglishDigits(part)),
    altBangla: swapBanglaVariants(part),
  }));
}
