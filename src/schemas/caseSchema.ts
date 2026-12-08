import { z } from 'zod';
import { ActivityType, CaseStatus, CaseType } from '../types/case';
import { toEnglishDigits } from '../utils/bangla';

export const CASE_TYPES: CaseType[] = [
  'সি আর',
  'জি আর',
  'দেওয়ানী',
  'ফৌজদারি',
  'আপিল',
  'রিভিশন',
  'মিস কেস',
  'পারিবারিক',
  'অন্যান্য',
];

export const CASE_STATUSES: CaseStatus[] = [
  'তদন্ত',
  'সমন',
  'সমন ফেরত',
  'ওয়ারেন্ট',
  'পত্রিকা বিজ্ঞপ্তি',
  'উপস্থিতি',
  'বদলী',
  'চার্জ',
  'চার্জশীট',
  'সাক্ষী',
  'যুক্তিতর্ক',
  'নারাজী',
  'রায়',
  '৩৪২',
  'ক্রি: মিসকেইস',
  'ক্রি: রিভিশন',
  'এডমিশন',
  'অন্যান্য',
];

export const ACTIVITY_TYPES: ActivityType[] = [
  'শুনানি',
  'আদেশ',
  'সাক্ষ্য',
  'যুক্তিতর্ক',
  'নোট',
];

const isoDateOrEmpty = z
  .string()
  .transform((val) => toEnglishDigits(val.trim()))
  .refine(
    (val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val),
    'তারিখ YYYY-MM-DD ফরম্যাটে হতে হবে (যেমন: 2026-12-15)'
  );

export const caseFormSchema = z.object({
  caseNumber: z
    .string()
    .trim()
    .min(1, 'মামলা নম্বর আবশ্যক'),
  caseYear: z
    .string()
    .transform((val) => val.trim())
    .default(''),
  grNumber: z
    .string()
    .transform((val) => val.trim())
    .default(''),
  caseType: z.enum([
    'সি আর',
    'জি আর',
    'দেওয়ানী',
    'ফৌজদারি',
    'আপিল',
    'রিভিশন',
    'মিস কেস',
    'পারিবারিক',
    'অন্যান্য',
  ]),
  policeStation: z.string().trim().default(''),
  courtName: z.string().trim().default(''),
  partyName: z
    .string()
    .trim()
    .min(1, 'পক্ষের নাম আবশ্যক'),
  oppositePartyName: z.string().trim().default(''),
  representedSide: z.string().trim().default('বাদী পক্ষ'),
  sectionsAndAct: z.string().trim().default(''),
  filingDate: isoDateOrEmpty,
  nextHearingDate: isoDateOrEmpty,
  status: z.string().trim().min(1, 'মামলার অবস্থা আবশ্যক').default('তদন্ত'),
  notes: z.string().trim().default(''),
  clientPhone: z.string().trim().default(''),
});

export type CaseFormValues = z.infer<typeof caseFormSchema>;

export const caseActivitySchema = z.object({
  activityDate: z
    .string()
    .transform((val) => toEnglishDigits(val.trim()))
    .refine(
      (val) => /^\d{4}-\d{2}-\d{2}$/.test(val),
      'কার্যক্রমের তারিখ YYYY-MM-DD ফরম্যাটে হতে হবে'
    ),
  activityType: z.enum([
    'শুনানি',
    'আদেশ',
    'সাক্ষ্য',
    'যুক্তিতর্ক',
    'নোট',
    'তৈরি',
    'হালনাগাদ',
  ]),
  title: z
    .string()
    .trim()
    .min(1, 'কার্যক্রমের শিরোনাম আবশ্যক'),
  description: z.string().trim().default(''),
  nextDate: isoDateOrEmpty,
});

export type CaseActivityFormValues = z.infer<typeof caseActivitySchema>;
