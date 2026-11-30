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
    case 'চলমান':
      return { bg: '#E0F2FE', fg: '#0369A1' };
    case 'শুনানির অপেক্ষায়':
      return { bg: '#FEF3C7', fg: '#B45309' };
    case 'রায়ের অপেক্ষায়':
      return { bg: '#F3E8FF', fg: '#7E22CE' };
    case 'স্থগিত':
      return { bg: '#F3F4F6', fg: '#4B5563' };
    case 'নিষ্পত্তি':
      return { bg: '#DCFCE7', fg: '#15803D' };
    default:
      return { bg: '#F3F4F6', fg: '#374151' };
  }
}
