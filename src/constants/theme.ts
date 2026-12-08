export const THEME = {
  primary: '#0F4C5C',
  primaryLight: '#E6F2F5',
  accent: '#B5651D',
  accentLight: '#FDF3E7',
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F3F6',
  text: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#B45309',
  warningLight: '#FEF3C7',
  danger: '#B91C1C',
  dangerLight: '#FEE2E2',
};

export function getStatusColors(status: string): { bg: string; fg: string } {
  switch (status) {
    case 'ওয়ারেন্ট':
      return { bg: '#FEE2E2', fg: '#B91C1C' };
    case 'তদন্ত':
    case 'সমন':
    case 'সমন ফেরত':
    case 'পত্রিকা বিজ্ঞপ্তি':
      return { bg: '#FEF3C7', fg: '#B45309' };
    case 'উপস্থিতি':
    case 'বদলী':
    case 'চার্জ':
    case 'চার্জশীট':
    case 'এডমিশন':
      return { bg: '#E0F2FE', fg: '#0369A1' };
    case 'সাক্ষী':
    case 'যুক্তিতর্ক':
    case '৩৪২':
      return { bg: '#F3E8FF', fg: '#7E22CE' };
    case 'নারাজী':
      return { bg: '#FFEDD5', fg: '#C2410C' };
    case 'রায়':
    case 'নিষ্পত্তি':
      return { bg: '#DCFCE7', fg: '#15803D' };
    default:
      return { bg: '#E6F2F5', fg: '#0F4C5C' };
  }
}
