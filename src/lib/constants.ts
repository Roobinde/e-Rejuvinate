import type {
  AgeGroup,
  BloodGroup,
  CareOption,
  HealthSkillDomain,
  MasteryLevel,
  RiskLevel,
  SpecialNeedCode,
} from '../types/erejuvinate';

export const AGE_GROUPS: AgeGroup[] = ['5-12', '13-19', '20-30', '31-40', '41-50', '51-60', '60+'];
export const BLOOD_GROUPS: BloodGroup[] = ['A', 'B', 'AB', 'O'];

export const SPECIAL_NEEDS: { code: SpecialNeedCode; label: string }[] = [
  { code: 'blood_pressure', label: 'Blood Pressure' },
  { code: 'diabetes_type_1', label: 'Diabetes Type I' },
  { code: 'diabetes_type_2', label: 'Diabetes Type II' },
  { code: 'diabetes_type_3', label: 'Diabetes Type III' },
  { code: 'kidney', label: 'Kidney Health' },
  { code: 'liver', label: 'Liver Health' },
  { code: 'sleep_disorder', label: 'Sleep Disorder' },
  { code: 'parkinsons', label: 'Parkinson’s Care' },
  { code: 'pregnancy', label: 'Pregnancy' },
  { code: 'menstrual_cycle', label: 'Menstrual Cycle' },
];

export const CARE_OPTIONS: { code: CareOption; label: string; desc: string }[] = [
  { code: 'private', label: 'Private Hospital / Clinic', desc: 'Fast specialist access with direct slots' },
  { code: 'public', label: 'Public / Government Hospital', desc: 'Subsidised care with published queue times' },
  { code: 'specialist', label: 'Specialist Clinic', desc: 'Cardiology, Endocrinology, Nephrology & more' },
  { code: 'general_practitioner', label: 'General Practitioner', desc: 'Routine check-ups & prescription renewals' },
  { code: 'nursing_home_or_home_visit', label: 'Nursing Home / Home Visit', desc: 'In-home clinician visit for seniors & mobility' },
  { code: 'online', label: 'Online Consultation', desc: 'Secure video review from home' },
];

export const HEALTH_SKILL_DOMAINS: HealthSkillDomain[] = [
  'Nutrition',
  'Mobility & Fitness',
  'Mental Wellness',
  'Sleep',
  'Chronic Care Management',
  'Metabolic Health',
];

export const MASTERY_LABELS: Record<MasteryLevel, string> = {
  1: '1 Just starting (needs guidance)',
  2: '2 Practising with support',
  3: '3 Building independence',
  4: '4 Consistent habit',
  5: '5 Fully mastered and self-sustaining',
};

export const MASTERY_SHORT: Record<MasteryLevel, string> = {
  1: '1 / 5 - Just starting',
  2: '2 / 5 - Practising with support',
  3: '3 / 5 - Building independence',
  4: '4 / 5 - Consistent habit',
  5: '5 / 5 - Fully mastered',
};

export const COUNTRIES: { code: 'SG' | 'US' | 'GB' | 'IN' | 'AU'; name: string; currency: 'SGD' | 'USD' | 'GBP' | 'INR' | 'AUD' }[] = [
  { code: 'SG', name: 'Singapore', currency: 'SGD' },
  { code: 'US', name: 'United States', currency: 'USD' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP' },
  { code: 'IN', name: 'India', currency: 'INR' },
  { code: 'AU', name: 'Australia', currency: 'AUD' },
];

export function getRiskMeta(level: RiskLevel) {
  switch (level) {
    case 'HIGH':
      return {
        label: 'HIGH RISK',
        short: 'High',
        bgClass: 'bg-[#FFF1EB] dark:bg-[#3A1A14] border-[#FFB899] dark:border-[#7C3626]',
        textClass: 'text-[#B43C00] dark:text-[#FFA27A]',
        accentHex: '#ff8800',
      };
    case 'MEDIUM':
      return {
        label: 'MEDIUM RISK',
        short: 'Medium',
        bgClass: 'bg-[#FFF8EB] dark:bg-[#2F2411] border-[#F6D58E] dark:border-[#6B4E1B]',
        textClass: 'text-[#9A5B00] dark:text-[#FFD080]',
        accentHex: '#ff8800',
      };
    case 'LOW':
      return {
        label: 'LOW RISK',
        short: 'Low',
        bgClass: 'bg-[#E9F8FE] dark:bg-[#102A43] border-[#B4E4FA] dark:border-[#1E4E75]',
        textClass: 'text-[#005B8E] dark:text-[#6CD4FF]',
        accentHex: '#00bbf9',
      };
    default:
      return {
        label: 'NO RISK',
        short: 'Optimal',
        bgClass: 'bg-[#EAFBF1] dark:bg-[#0F2D27] border-[#A7EBC3] dark:border-[#1F5C4D]',
        textClass: 'text-[#11643A] dark:text-[#80ed99]',
        accentHex: '#80ed99',
      };
  }
}

export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Nov 2026';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
