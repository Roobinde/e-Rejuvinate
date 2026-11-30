import { z } from 'zod';

export type UserRole =
  | 'individual'
  | 'family'
  | 'doctor'
  | 'institution_admin'
  | 'support_agent'
  | 'platform_admin';

export type AgeGroup = '5-12' | '13-19' | '20-30' | '31-40' | '41-50' | '51-60' | '60+';
export type BloodGroup = 'A' | 'B' | 'AB' | 'O';
export type RhFactor = '+' | '-';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'NO_RISK';

export type SpecialNeedCode =
  | 'kidney'
  | 'liver'
  | 'blood_pressure'
  | 'sleep_disorder'
  | 'diabetes_type_1'
  | 'diabetes_type_2'
  | 'diabetes_type_3'
  | 'parkinsons'
  | 'pregnancy'
  | 'menstrual_cycle';

export type CareOption =
  | 'private'
  | 'public'
  | 'specialist'
  | 'general_practitioner'
  | 'nursing_home_or_home_visit'
  | 'online';

export type HealthSkillDomain =
  | 'Nutrition'
  | 'Mobility & Fitness'
  | 'Mental Wellness'
  | 'Sleep'
  | 'Chronic Care Management'
  | 'Metabolic Health';

export type MasteryLevel = 1 | 2 | 3 | 4 | 5;

export interface UserAccount {
  user_id: string;
  email: string;
  phone: string;
  name: string;
  role: UserRole;
  status: 'active' | 'locked' | 'pending' | 'suspended';
  mfa_enabled: boolean;
  locale: string;
  time_zone: string;
  password_hash?: string;
  created_at: string;
}

export interface AssociatedPartner {
  id: string;
  role: 'doctor' | 'institution_admin';
  name: string;
  specialty_or_department: string;
  institution_name: string;
  verification_status: 'verified' | 'pending' | 'active' | 'rejected';
  email_hint?: string;
  joined_at?: string;
}

export interface IndividualProfile {
  individual_id: string;
  user_id: string;
  full_name: string;
  relation_label: string;
  date_of_birth: string;
  age_group: AgeGroup;
  blood_group: BloodGroup;
  rh_factor: RhFactor;
  guardian_consent?: string;
  country_code: 'SG' | 'US' | 'GB' | 'IN' | 'AU';
  preferred_currency: 'SGD' | 'USD' | 'GBP' | 'INR' | 'AUD';
  preferred_language: 'en' | 'es' | 'zh' | 'hi';
  units_system: 'metric' | 'imperial';
  conditions: SpecialNeedCode[];
  avatar_url?: string;
  current_risk: RiskLevel;
  last_sync_at: string;
}

export interface FamilyLink {
  link_id: string;
  individual_id: string;
  family_user_id: string;
  family_name: string;
  relationship: string;
  status: 'invited' | 'active' | 'removed';
  invited_at: string;
  accepted_at?: string;
}

export interface ConsentRecord {
  consent_id: string;
  grantor_individual_id: string;
  grantee_name: string;
  grantee_type: 'family' | 'doctor' | 'institution';
  grantee_id: string;
  scope: {
    risk_level: boolean;
    alerts: boolean;
    diet: boolean;
    full_readings: boolean;
    health_summary: boolean;
  };
  status: 'granted' | 'revoked';
  granted_at: string;
  revoked_at?: string;
}

export interface EmergencyContact {
  contact_id: string;
  individual_id: string;
  name: string;
  phone: string;
  relationship: string;
  priority: number;
}

export interface WearableDevice {
  device_id: string;
  individual_id: string;
  model: string;
  serial_number: string;
  firmware_version: string;
  battery_percent: number;
  paired_at: string;
  last_sync_at: string;
  status: 'connected' | 'syncing' | 'disconnected';
}

export type MetricCode =
  | 'heart_rate'
  | 'blood_pressure'
  | 'glucose'
  | 'sleep_hours'
  | 'spo2'
  | 'steps'
  | 'hrv';

export interface BiometricReading {
  reading_id: string;
  device_id: string;
  individual_id: string;
  metric: MetricCode;
  value_numeric: number;
  value_secondary?: number;
  unit: string;
  recorded_at: string;
  notes?: string;
}

export interface RiskRule {
  rule_id: string;
  name: string;
  condition: SpecialNeedCode | 'general';
  age_group: AgeGroup | 'all';
  metric: MetricCode;
  operator: '>' | '<' | '>=' | '<=';
  threshold_value: number;
  threshold_secondary?: number;
  risk_level: RiskLevel;
  version: number;
  status: 'draft' | 'in_review' | 'approved' | 'retired';
  approved_by?: string;
  approved_at?: string;
}

export interface RiskEvent {
  risk_event_id: string;
  individual_id: string;
  rule_id: string;
  rule_name: string;
  rule_version: number;
  reading_id: string;
  metric: MetricCode;
  reading_summary: string;
  limit_summary: string;
  risk_level: RiskLevel;
  trend: 'rising' | 'steady' | 'improving';
  started_at: string;
  closed_at?: string;
  status: 'open' | 'acknowledged' | 'closed' | 'cancelled_safe';
}

export interface NotificationRule {
  rule_id: string;
  individual_id: string;
  risk_level: Exclude<RiskLevel, 'NO_RISK'>;
  notify_me: boolean;
  notify_family: boolean;
  notify_doctor: boolean;
  notify_institution: boolean;
  channels: ('app' | 'sms' | 'call' | 'email')[];
  delay_seconds: number;
  quiet_hours: string;
  clinician_locked: boolean;
}

export interface AlertItem {
  alert_id: string;
  risk_event_id: string;
  individual_id: string;
  person_name: string;
  risk_level: RiskLevel;
  title: string;
  detail: string;
  recipient_type: 'individual' | 'family' | 'doctor' | 'institution';
  channel: 'app' | 'sms' | 'call' | 'email';
  status: 'queued' | 'sent' | 'delivered' | 'acknowledged' | 'escalated';
  sent_at: string;
  acknowledged_at?: string;
  acknowledged_by?: string;
  action_note?: string;
}

export interface RecommendationItem {
  recommendation_id: string;
  individual_id: string;
  risk_event_id?: string;
  condition: SpecialNeedCode | 'general';
  age_group: AgeGroup | 'all';
  risk_level: RiskLevel;
  title: string;
  body: string;
  author_doctor: string;
  approved: boolean;
  sent_at: string;
  read_at?: string;
}

export interface Institution {
  institution_id: string;
  name: string;
  institution_type: CareOption;
  country_code: string;
  address: string;
  phone: string;
  status: 'active' | 'pending';
}

export interface DoctorListing {
  doctor_id: string;
  name: string;
  specialty: 'Cardiology' | 'Endocrinology' | 'Nephrology' | 'Neurology' | 'Obstetrics' | 'General Practice';
  institution_id: string;
  institution_name: string;
  care_options: CareOption[];
  fee_usd: number;
  waiting_days: number;
  distance_km: number;
  verification_status: 'verified' | 'pending' | 'rejected';
  licence_number: string;
  next_slots: { slot_id: string; start: string; visit_mode: 'in_person' | 'online'; status: 'open' | 'booked' }[];
}

export interface Appointment {
  appointment_id: string;
  individual_id: string;
  person_name: string;
  doctor_id: string;
  doctor_name: string;
  specialty: string;
  institution_name: string;
  slot_id?: string;
  slot_start: string;
  care_option: CareOption;
  visit_mode: 'in_person' | 'online';
  reason: string;
  urgency: 'routine' | 'soon' | 'urgent';
  status: 'requested' | 'confirmed' | 'rescheduled' | 'cancelled' | 'completed';
  fee_amount: number;
  currency_code: string;
  share_summary: boolean;
  notes?: string;
  created_at: string;
}

export interface MedicineItem {
  medicine_id: string;
  individual_id: string;
  name: string;
  dose: string;
  schedule_time: string;
  frequency: string;
  prescribed_by?: string;
  today_status: 'pending' | 'taken' | 'snoozed' | 'missed';
  last_action_at?: string;
}

export interface DietLog {
  diet_log_id: string;
  individual_id: string;
  log_date: string;
  sugar_g: number;
  salt_g: number;
  water_ml: number;
  meal_note?: string;
  created_at: string;
}

export interface HealthSkillMaster {
  skill_id: string;
  skill_name: string;
  health_domain: HealthSkillDomain;
}

export interface UserHealthSkill {
  id: string;
  individual_id: string;
  skill_id: string;
  skill_name: string;
  health_domain: HealthSkillDomain;
  mastery_level: MasteryLevel;
  target_frequency?: string;
  care_notes?: string;
  updated_at: string;
}

export interface AuditLogEntry {
  audit_id: string;
  actor_name: string;
  actor_role: UserRole | 'system';
  action: string;
  entity_name: string;
  entity_id: string;
  reason: string;
  created_at: string;
}

export interface GuidedProgram {
  program_id: string;
  title: string;
  category: string;
  duration_min: number;
  intensity: 'Gentle' | 'Moderate' | 'Active';
  suitable_for: string;
  image_url: string;
  description: string;
  steps: string[];
}

export interface AICoachPlan {
  headline: string;
  readinessSummary: string;
  morningRoutine: string[];
  middayRoutine: string[];
  eveningRoutine: string[];
  nutritionTargets: {
    waterMl: number;
    maxSugarG: number;
    maxSaltG: number;
    guidance: string;
  };
  safetyWatchouts: string[];
}

export interface DriveBackupFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
}

// Validation Schemas (Zod)
export const readingInputSchema = z.object({
  individual_id: z.string().min(1),
  metric: z.enum(['heart_rate', 'blood_pressure', 'glucose', 'sleep_hours', 'spo2', 'steps', 'hrv']),
  value_numeric: z.number().finite().min(0).max(100000),
  value_secondary: z.number().finite().min(0).max(300).optional(),
  notes: z.string().max(240).optional(),
});

export const dietLogSchema = z.object({
  individual_id: z.string().min(1),
  log_date: z.string().min(4),
  sugar_g: z.number().min(0).max(500),
  salt_g: z.number().min(0).max(50),
  water_ml: z.number().min(0).max(10000),
  meal_note: z.string().max(240).optional(),
});

export const healthSkillSchema = z.object({
  individual_id: z.string().min(1),
  skill_name: z.string().trim().min(2, 'Skill name must be 2 to 60 characters').max(60, 'Skill name must be 2 to 60 characters'),
  health_domain: z.enum([
    'Nutrition',
    'Mobility & Fitness',
    'Mental Wellness',
    'Sleep',
    'Chronic Care Management',
    'Metabolic Health',
  ]),
  mastery_level: z.number().int().min(1).max(5),
  target_frequency: z.string().max(40).optional(),
  care_notes: z.string().max(400).optional(),
});

export const appointmentCreateSchema = z.object({
  personId: z.string().min(1),
  doctorId: z.string().min(1),
  careOption: z.enum(['private', 'public', 'specialist', 'general_practitioner', 'nursing_home_or_home_visit', 'online']),
  slotId: z.string().optional(),
  slotStart: z.string().min(4),
  visitType: z.enum(['in_person', 'online']),
  reason: z.string().trim().min(2, 'Please provide a reason or condition').max(200),
  urgency: z.enum(['routine', 'soon', 'urgent']),
  shareHealthSummary: z.boolean(),
  notes: z.string().max(400).optional(),
});

export type WhatsAppPartnerCategory = 'family' | 'doctor' | 'medicine_shop';

export interface WhatsAppContact {
  wa_contact_id: string;
  individual_id: string;
  category: WhatsAppPartnerCategory;
  name: string;
  role_or_store: string;
  whatsapp_phone: string;
  doctor_id?: string;
  connected: boolean;
  auto_alerts: boolean;
  last_active_at: string;
}

export interface WhatsAppActivity {
  activity_id: string;
  individual_id: string;
  contact_id: string;
  contact_name: string;
  category: WhatsAppPartnerCategory;
  action_type: 'connect' | 'message' | 'booker' | 'medicine';
  summary: string;
  message_body: string;
  whatsapp_url: string;
  status: 'sent_to_whatsapp' | 'logged';
  created_at: string;
}

export const whatsappContactSchema = z.object({
  individual_id: z.string().min(1),
  category: z.enum(['family', 'doctor', 'medicine_shop']),
  name: z.string().trim().min(2, 'Contact name is required').max(80),
  role_or_store: z.string().trim().min(2, 'Role or pharmacy name is required').max(80),
  whatsapp_phone: z.string().trim().min(7, 'Enter a valid WhatsApp phone number with country code').max(24),
  doctor_id: z.string().optional(),
  auto_alerts: z.boolean().optional(),
});

export const whatsappDispatchSchema = z.object({
  individual_id: z.string().min(1),
  contact_id: z.string().min(1),
  action_type: z.enum(['connect', 'message', 'booker', 'medicine']),
  summary: z.string().trim().min(2).max(160),
  message_body: z.string().trim().min(2).max(1200),
  book_slot_start: z.string().optional(),
  book_visit_mode: z.enum(['in_person', 'online']).optional(),
  book_urgency: z.enum(['routine', 'soon', 'urgent']).optional(),
  save_appointment: z.boolean().optional(),
});
