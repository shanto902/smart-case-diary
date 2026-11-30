import { describe, expect, it } from 'vitest';
import { parseBanglaSpokenTime } from '../banglaTime';

describe('parseBanglaSpokenTime', () => {
  it('parses Banglish afternoon/morning times accurately', () => {
    expect(parseBanglaSpokenTime('bikal 4 ta')).toBe('04:00 PM');
    expect(parseBanglaSpokenTime('shokal 4 ta')).toBe('04:00 AM');
    expect(parseBanglaSpokenTime('dupur 1 ta 30')).toBe('01:30 PM');
    expect(parseBanglaSpokenTime('rat 10 ta')).toBe('10:00 PM');
  });

  it('parses Bangla script times and modifiers', () => {
    expect(parseBanglaSpokenTime('বিকাল ৪টা')).toBe('04:00 PM');
    expect(parseBanglaSpokenTime('সকাল ৯টা ৩০')).toBe('09:30 AM');
    expect(parseBanglaSpokenTime('সাড়ে ১০টা সকাল')).toBe('10:30 AM');
    expect(parseBanglaSpokenTime('সন্ধ্যা ৬:১৫')).toBe('06:15 PM');
  });
});
