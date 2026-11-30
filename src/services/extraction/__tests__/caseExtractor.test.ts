import { describe, expect, it } from 'vitest';
import { caseFormSchema } from '../../../schemas/caseSchema';
import {
  toBanglaDigits,
  toEnglishDigits,
  formatBanglaDate,
} from '../../../utils/bangla';
import {
  extractCaseFieldsFromText,
  parseDateToIso,
} from '../caseExtractor';

describe('Rule-based Bangla Case Extractor', () => {
  it('extracts all fields from the standard Bangla case string', () => {
    const input =
      'মামলার ধরন সি আর, থানা কিশোরগঞ্জ সদর, মামলা নম্বর ১২৫/২০২৬, পক্ষ আব্দুল করিম, বিপক্ষ রহিম উদ্দিন, ধারা ৪০৬/৪২০';
    const result = extractCaseFieldsFromText(input);

    expect(result.caseType.value).toBe('সি আর');
    expect(result.caseType.confidence).toBe('high');

    expect(result.policeStation.value).toBe('কিশোরগঞ্জ সদর');
    expect(result.policeStation.confidence).toBe('high');

    expect(result.caseNumber.value).toBe('১২৫/২০২৬');
    expect(result.caseNumber.confidence).toBe('high');

    expect(result.partyName.value).toBe('আব্দুল করিম');
    expect(result.partyName.confidence).toBe('high');

    expect(result.oppositePartyName.value).toBe('রহিম উদ্দিন');
    expect(result.oppositePartyName.confidence).toBe('high');

    expect(result.sectionsAndAct.value).toBe('৪০৬/৪২০');
    expect(result.sectionsAndAct.confidence).toBe('high');
  });

  it('normalizes English digits to Bangla for case numbers and sections', () => {
    const input =
      'জি আর মামলা নং 48/2026, থানা ভৈরব, বাদী সাইফুল ইসলাম, বিবাদী কামাল হোসেন, দণ্ডবিধি ধারা 302/34';
    const result = extractCaseFieldsFromText(input);

    expect(result.caseType.value).toBe('জি আর');
    expect(result.policeStation.value).toBe('ভৈরব');
    expect(result.caseNumber.value).toBe('৪৮/২০২৬');
    expect(result.partyName.value).toBe('সাইফুল ইসলাম');
    expect(result.oppositePartyName.value).toBe('কামাল হোসেন');
    expect(result.sectionsAndAct.value).toContain('দণ্ডবিধি');
    expect(result.sectionsAndAct.value).toContain('৩০২/৩৪');
  });

  it('leaves fields empty when information is not confidently identified', () => {
    const result = extractCaseFieldsFromText('আজ আদালতে অনেক ভিড় ছিল');

    expect(result.caseType.value).toBe('');
    expect(result.caseType.confidence).toBe('none');
    expect(result.caseNumber.value).toBe('');
    expect(result.partyName.value).toBe('');
    expect(result.oppositePartyName.value).toBe('');
    expect(result.policeStation.value).toBe('');
    expect(result.sectionsAndAct.value).toBe('');
  });

  it('parses Bangla and English dates into ISO YYYY-MM-DD', () => {
    expect(parseDateToIso('পরবর্তী তারিখ ১৫/১২/২০২৬').value).toBe(
      '2026-12-15'
    );
    expect(parseDateToIso('শুনানি 2026-12-20').value).toBe('2026-12-20');
    expect(parseDateToIso('তারিখ ০৫ ডিসেম্বর ২০২৬').value).toBe('2026-12-05');
  });
});

describe('Bangla utilities and Zod validation', () => {
  it('converts digits bidirectionally and formats Bangla dates', () => {
    expect(toEnglishDigits('১২৫/২০২৬')).toBe('125/2026');
    expect(toBanglaDigits('125/2026')).toBe('১২৫/২০২৬');
    expect(formatBanglaDate('2026-12-05')).toBe('০৫ ডিসেম্বর ২০২৬');
  });

  it('validates case form input with Zod and normalizes Bangla date digits', () => {
    const parsed = caseFormSchema.parse({
      caseNumber: '১২৫/২০২৬',
      caseType: 'সি আর',
      policeStation: 'কিশোরগঞ্জ সদর',
      courtName: '',
      partyName: 'আব্দুল করিম',
      oppositePartyName: 'রহিম উদ্দিন',
      sectionsAndAct: '৪০৬/৪২০',
      filingDate: '২০২৬-১১-৩০',
      nextHearingDate: '',
      status: 'চলমান',
      notes: '',
      clientPhone: '',
    });

    expect(parsed.filingDate).toBe('2026-11-30');
    expect(parsed.caseNumber).toBe('১২৫/২০২৬');
  });
});
