import { toEnglishDigits } from './bangla';

const BANGLA_NUMBER_WORDS: Record<string, number> = {
  এক: 1,
  দুই: 2,
  তিন: 3,
  চার: 4,
  পাঁচ: 5,
  ছয়: 6,
  ছয়: 6,
  সাত: 7,
  আট: 8,
  নয়: 9,
  নয়: 9,
  দশ: 10,
  এগারো: 11,
  বারো: 12,
};

/**
 * Parses spoken Bangla or Banglish time phrases into normalized 12-hour format (e.g. "04:00 PM").
 * Examples:
 *  - "bikal 4 ta" / "বিকাল ৪টা" -> "04:00 PM"
 *  - "shokal 4 ta" / "সকাল ৪টা" -> "04:00 AM"
 *  - "dupur 1 ta 30" / "দুপুর ১:৩০" -> "01:30 PM"
 *  - "rat 10 ta" / "সন্ধ্যা ৬টা" -> "10:00 PM" / "06:00 PM"
 *  - "সাড়ে ৪টা বিকাল" -> "04:30 PM"
 */
export function parseBanglaSpokenTime(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const normalized = toEnglishDigits(trimmed).toLowerCase();

  // Already in clean HH:MM AM/PM format
  const alreadyFormatted = normalized.match(
    /^(\d{1,2}):(\d{2})\s*(am|pm)$/i
  );
  if (alreadyFormatted) {
    const h = Math.min(12, Math.max(1, Number(alreadyFormatted[1])));
    const m = Math.min(59, Math.max(0, Number(alreadyFormatted[2])));
    const period = alreadyFormatted[3].toUpperCase();
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
  }

  let period: 'AM' | 'PM' | null = null;
  if (
    /(বিকাল|বিকেল|বৈকাল|দুপুর|সন্ধ্যা|সন্ধ্যে|রাত|রাত্রি|bikal|bikel|dupur|shondha|sondha|rat|pm)/i.test(
      normalized
    )
  ) {
    period = 'PM';
  }
  if (/(সকাল|ভোর|প্রভাত|shokal|sokal|bhor|vor|am)/i.test(normalized)) {
    period = 'AM';
  }

  // Extract numeric hour & optional minute (e.g. 4:30, 4 ta 30, 4টা)
  let hour: number | null = null;
  let minute = 0;

  const colonMatch = normalized.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (colonMatch) {
    hour = Number(colonMatch[1]);
    minute = Number(colonMatch[2]);
  } else {
    const numMatch = normalized.match(
      /(\d{1,2})(?:\s*(?:টা|তা|ta|টার|টের)?\s*(\d{1,2}))?/
    );
    if (numMatch) {
      hour = Number(numMatch[1]);
      if (numMatch[2]) {
        minute = Number(numMatch[2]);
      }
    }
  }

  if (hour === null) {
    for (const [word, val] of Object.entries(BANGLA_NUMBER_WORDS)) {
      if (normalized.includes(word)) {
        hour = val;
        break;
      }
    }
  }

  if (hour === null || Number.isNaN(hour)) {
    return trimmed;
  }

  // Handle Bangla half/quarter modifiers
  if (/(সাড়ে|সাড়ে|sare|share)/i.test(normalized) && minute === 0) {
    minute = 30;
  } else if (/(সোয়া|সোয়া|soya)/i.test(normalized) && minute === 0) {
    minute = 15;
  } else if (/(পৌনে|poune)/i.test(normalized) && minute === 0) {
    hour = hour === 1 ? 12 : hour - 1;
    minute = 45;
  }

  // Handle 24-hour input if no explicit AM/PM
  if (hour > 12 && hour <= 23) {
    period = 'PM';
    hour = hour - 12;
  } else if (hour === 0) {
    period = 'AM';
    hour = 12;
  }

  // Midnight ("রাত ১২টা") vs Noon ("দুপুর ১২টা")
  if (hour === 12 && /(রাত|rat)/i.test(normalized)) {
    period = 'AM';
  }

  const clampedHour = Math.min(12, Math.max(1, hour));
  const clampedMin = Math.min(59, Math.max(0, minute));
  const finalPeriod = period ?? (clampedHour >= 8 && clampedHour <= 11 ? 'AM' : 'PM');

  return `${String(clampedHour).padStart(2, '0')}:${String(clampedMin).padStart(2, '0')} ${finalPeriod}`;
}
