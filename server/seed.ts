import crypto from 'node:crypto';
import type {
  AlertItem,
  Appointment,
  AuditLogEntry,
  BiometricReading,
  ConsentRecord,
  DietLog,
  DoctorListing,
  EmergencyContact,
  FamilyLink,
  GuidedProgram,
  HealthSkillMaster,
  IndividualProfile,
  Institution,
  MedicineItem,
  NotificationRule,
  RecommendationItem,
  RiskEvent,
  RiskRule,
  UserAccount,
  UserHealthSkill,
  WearableDevice,
  WhatsAppActivity,
  WhatsAppContact,
} from '../src/types/erejuvinate.ts';

export interface DatabaseState {
  users: UserAccount[];
  individuals: IndividualProfile[];
  family_links: FamilyLink[];
  consents: ConsentRecord[];
  emergency_contacts: EmergencyContact[];
  devices: WearableDevice[];
  readings: BiometricReading[];
  risk_rules: RiskRule[];
  risk_events: RiskEvent[];
  notification_rules: NotificationRule[];
  alerts: AlertItem[];
  recommendations: RecommendationItem[];
  institutions: Institution[];
  doctors: DoctorListing[];
  appointments: Appointment[];
  medicines: MedicineItem[];
  diet_logs: DietLog[];
  health_skills_master: HealthSkillMaster[];
  user_health_skills: UserHealthSkill[];
  guided_programs: GuidedProgram[];
  audit_log: AuditLogEntry[];
  whatsapp_contacts: WhatsAppContact[];
  whatsapp_activities: WhatsAppActivity[];
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

const isoDaysAgo = (days: number, hour = 8, min = 30) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, min, 0, 0);
  return d.toISOString();
};

const isoDaysAhead = (days: number, hour = 10, min = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, min, 0, 0);
  return d.toISOString();
};

export function createSeedDatabase(): DatabaseState {
  const demoPass = hashPassword('eRejuvinate2026!');

  const users: UserAccount[] = [
    {
      user_id: 'usr-ind-1',
      email: 'ranna.dey@erejuvinate.org',
      phone: '+65 9123 4567',
      name: 'Ranna Dey',
      role: 'individual',
      status: 'active',
      mfa_enabled: true,
      locale: 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: demoPass,
      created_at: isoDaysAgo(45),
    },
    {
      user_id: 'usr-fam-1',
      email: 'ananya.dey@erejuvinate.org',
      phone: '+65 9222 8890',
      name: 'Ananya Dey',
      role: 'family',
      status: 'active',
      mfa_enabled: true,
      locale: 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: demoPass,
      created_at: isoDaysAgo(40),
    },
    {
      user_id: 'usr-doc-1',
      email: 'dr.mayalin@mountelizabeth.sg',
      phone: '+65 6737 2666',
      name: 'Dr. Maya Lin',
      role: 'doctor',
      status: 'active',
      mfa_enabled: true,
      locale: 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: demoPass,
      created_at: isoDaysAgo(60),
    },
    {
      user_id: 'usr-inst-1',
      email: 'ops@singaporegeneral.sg',
      phone: '+65 6222 3322',
      name: 'Singapore General Admin',
      role: 'institution_admin',
      status: 'active',
      mfa_enabled: true,
      locale: 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: demoPass,
      created_at: isoDaysAgo(60),
    },
    {
      user_id: 'usr-adm-1',
      email: 'platform.admin@erejuvinate.org',
      phone: '+65 6100 9000',
      name: 'Clinical Ops Admin',
      role: 'platform_admin',
      status: 'active',
      mfa_enabled: true,
      locale: 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: demoPass,
      created_at: isoDaysAgo(90),
    },
  ];

  const individuals: IndividualProfile[] = [
    {
      individual_id: 'ind-self',
      user_id: 'usr-ind-1',
      full_name: 'Ranna Dey',
      relation_label: 'Me',
      date_of_birth: '1972-04-18',
      age_group: '51-60',
      blood_group: 'O',
      rh_factor: '+',
      country_code: 'SG',
      preferred_currency: 'SGD',
      preferred_language: 'en',
      units_system: 'metric',
      conditions: ['blood_pressure', 'diabetes_type_2'],
      avatar_url: '/assets/aistudio/Band2_68eb055d.jpg',
      current_risk: 'MEDIUM',
      last_sync_at: isoDaysAgo(0, 7, 45),
    },
    {
      individual_id: 'ind-mum',
      user_id: 'usr-ind-1',
      full_name: 'Eleanor Dey',
      relation_label: 'Mum',
      date_of_birth: '1952-09-10',
      age_group: '60+',
      blood_group: 'A',
      rh_factor: '+',
      country_code: 'SG',
      preferred_currency: 'SGD',
      preferred_language: 'en',
      units_system: 'metric',
      conditions: ['blood_pressure', 'kidney'],
      avatar_url: '/assets/aistudio/Band1_079658dd.jpg',
      current_risk: 'HIGH',
      last_sync_at: isoDaysAgo(0, 7, 50),
    },
    {
      individual_id: 'ind-dad',
      user_id: 'usr-ind-1',
      full_name: 'Arthur Dey',
      relation_label: 'Dad',
      date_of_birth: '1949-11-22',
      age_group: '60+',
      blood_group: 'B',
      rh_factor: '+',
      country_code: 'SG',
      preferred_currency: 'SGD',
      preferred_language: 'en',
      units_system: 'metric',
      conditions: ['sleep_disorder'],
      avatar_url: '/assets/aistudio/image_e3425614_8115ed80.jpg',
      current_risk: 'LOW',
      last_sync_at: isoDaysAgo(0, 6, 30),
    },
  ];

  const family_links: FamilyLink[] = [
    {
      link_id: 'fl-1',
      individual_id: 'ind-self',
      family_user_id: 'usr-fam-1',
      family_name: 'Ananya Dey',
      relationship: 'Daughter',
      status: 'active',
      invited_at: isoDaysAgo(35),
      accepted_at: isoDaysAgo(34),
    },
    {
      link_id: 'fl-2',
      individual_id: 'ind-mum',
      family_user_id: 'usr-fam-1',
      family_name: 'Ananya Dey',
      relationship: 'Granddaughter',
      status: 'active',
      invited_at: isoDaysAgo(35),
      accepted_at: isoDaysAgo(34),
    },
  ];

  const consents: ConsentRecord[] = [
    {
      consent_id: 'con-1',
      grantor_individual_id: 'ind-self',
      grantee_name: 'Ananya Dey (Family)',
      grantee_type: 'family',
      grantee_id: 'usr-fam-1',
      scope: { risk_level: true, alerts: true, diet: false, full_readings: true, health_summary: true },
      status: 'granted',
      granted_at: isoDaysAgo(34),
    },
    {
      consent_id: 'con-2',
      grantor_individual_id: 'ind-self',
      grantee_name: 'Dr. Maya Lin (Cardiology)',
      grantee_type: 'doctor',
      grantee_id: 'doc-1',
      scope: { risk_level: true, alerts: true, diet: true, full_readings: true, health_summary: true },
      status: 'granted',
      granted_at: isoDaysAgo(20),
    },
    {
      consent_id: 'con-3',
      grantor_individual_id: 'ind-mum',
      grantee_name: 'Singapore General Hospital',
      grantee_type: 'institution',
      grantee_id: 'inst-2',
      scope: { risk_level: true, alerts: true, diet: true, full_readings: true, health_summary: true },
      status: 'granted',
      granted_at: isoDaysAgo(18),
    },
  ];

  const emergency_contacts: EmergencyContact[] = [
    { contact_id: 'ec-1', individual_id: 'ind-self', name: 'Ananya Dey', phone: '+65 9222 8890', relationship: 'Daughter', priority: 1 },
    { contact_id: 'ec-2', individual_id: 'ind-self', name: 'Dr. Maya Lin Clinic Desk', phone: '+65 6737 2666', relationship: 'Primary Cardiologist', priority: 2 },
    { contact_id: 'ec-3', individual_id: 'ind-mum', name: 'Ranna Dey', phone: '+65 9123 4567', relationship: 'Son / Caregiver', priority: 1 },
    { contact_id: 'ec-4', individual_id: 'ind-dad', name: 'Ranna Dey', phone: '+65 9123 4567', relationship: 'Son / Caregiver', priority: 1 },
  ];

  const devices: WearableDevice[] = [
    {
      device_id: 'dev-band-self',
      individual_id: 'ind-self',
      model: 'e-Rejuvenate Band Pro + Belt',
      serial_number: 'ERJ-2026-9941A',
      firmware_version: 'v3.4.2',
      battery_percent: 86,
      paired_at: isoDaysAgo(30),
      last_sync_at: isoDaysAgo(0, 7, 45),
      status: 'connected',
    },
    {
      device_id: 'dev-band-mum',
      individual_id: 'ind-mum',
      model: 'e-Rejuvenate Vital Wrist Guard',
      serial_number: 'ERJ-2026-5520C',
      firmware_version: 'v3.4.2',
      battery_percent: 72,
      paired_at: isoDaysAgo(25),
      last_sync_at: isoDaysAgo(0, 7, 50),
      status: 'connected',
    },
    {
      device_id: 'dev-band-dad',
      individual_id: 'ind-dad',
      model: 'e-Rejuvenate Sleep & Pulse Band',
      serial_number: 'ERJ-2026-3108B',
      firmware_version: 'v3.4.0',
      battery_percent: 91,
      paired_at: isoDaysAgo(25),
      last_sync_at: isoDaysAgo(0, 6, 30),
      status: 'connected',
    },
  ];

  // Generate 7-day trend readings for Self, Mum, Dad
  const readings: BiometricReading[] = [];
  const bpSelf = [
    [136, 86], [138, 88], [134, 84], [142, 90], [146, 92], [144, 91], [148, 94],
  ];
  const hrSelf = [74, 76, 72, 79, 82, 80, 84];
  const gluSelf = [124, 130, 121, 138, 145, 140, 148];
  const slpSelf = [7.1, 6.8, 7.4, 6.5, 6.2, 6.9, 6.4];
  const stepsSelf = [7420, 8110, 9350, 6840, 7920, 8650, 8240];
  const hrvSelf = [54, 52, 57, 49, 46, 48, 45];
  const spo2Self = [98, 98, 99, 98, 97, 98, 98];

  for (let i = 6; i >= 0; i--) {
    const idx = 6 - i;
    const ts = isoDaysAgo(i, 7, 30);
    readings.push(
      { reading_id: `rd-s-bp-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'blood_pressure', value_numeric: bpSelf[idx][0], value_secondary: bpSelf[idx][1], unit: 'mmHg', recorded_at: ts },
      { reading_id: `rd-s-hr-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'heart_rate', value_numeric: hrSelf[idx], unit: 'bpm', recorded_at: ts },
      { reading_id: `rd-s-gl-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'glucose', value_numeric: gluSelf[idx], unit: 'mg/dL', recorded_at: ts },
      { reading_id: `rd-s-sl-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'sleep_hours', value_numeric: slpSelf[idx], unit: 'h', recorded_at: ts },
      { reading_id: `rd-s-st-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'steps', value_numeric: stepsSelf[idx], unit: 'steps', recorded_at: ts },
      { reading_id: `rd-s-hv-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'hrv', value_numeric: hrvSelf[idx], unit: 'ms', recorded_at: ts },
      { reading_id: `rd-s-sp-${idx}`, device_id: 'dev-band-self', individual_id: 'ind-self', metric: 'spo2', value_numeric: spo2Self[idx], unit: '%', recorded_at: ts }
    );
  }

  // Mum's readings (including High Risk BP 168/104 today)
  const bpMum = [
    [144, 90], [148, 92], [150, 94], [156, 96], [158, 98], [162, 100], [168, 104],
  ];
  for (let i = 6; i >= 0; i--) {
    const idx = 6 - i;
    const ts = isoDaysAgo(i, 7, 40);
    readings.push(
      { reading_id: `rd-m-bp-${idx}`, device_id: 'dev-band-mum', individual_id: 'ind-mum', metric: 'blood_pressure', value_numeric: bpMum[idx][0], value_secondary: bpMum[idx][1], unit: 'mmHg', recorded_at: ts },
      { reading_id: `rd-m-hr-${idx}`, device_id: 'dev-band-mum', individual_id: 'ind-mum', metric: 'heart_rate', value_numeric: 88 + idx * 4, unit: 'bpm', recorded_at: ts },
      { reading_id: `rd-m-sl-${idx}`, device_id: 'dev-band-mum', individual_id: 'ind-mum', metric: 'sleep_hours', value_numeric: 6.1, unit: 'h', recorded_at: ts },
      { reading_id: `rd-m-sp-${idx}`, device_id: 'dev-band-mum', individual_id: 'ind-mum', metric: 'spo2', value_numeric: 96, unit: '%', recorded_at: ts },
      { reading_id: `rd-m-st-${idx}`, device_id: 'dev-band-mum', individual_id: 'ind-mum', metric: 'steps', value_numeric: 3200 + idx * 120, unit: 'steps', recorded_at: ts }
    );
  }

  // Dad's readings (Low Risk)
  for (let i = 6; i >= 0; i--) {
    const idx = 6 - i;
    const ts = isoDaysAgo(i, 6, 30);
    readings.push(
      { reading_id: `rd-d-bp-${idx}`, device_id: 'dev-band-dad', individual_id: 'ind-dad', metric: 'blood_pressure', value_numeric: 122 + (idx % 3), value_secondary: 78, unit: 'mmHg', recorded_at: ts },
      { reading_id: `rd-d-hr-${idx}`, device_id: 'dev-band-dad', individual_id: 'ind-dad', metric: 'heart_rate', value_numeric: 66 + (idx % 4), unit: 'bpm', recorded_at: ts },
      { reading_id: `rd-d-sl-${idx}`, device_id: 'dev-band-dad', individual_id: 'ind-dad', metric: 'sleep_hours', value_numeric: 7.3, unit: 'h', recorded_at: ts },
      { reading_id: `rd-d-sp-${idx}`, device_id: 'dev-band-dad', individual_id: 'ind-dad', metric: 'spo2', value_numeric: 98, unit: '%', recorded_at: ts },
      { reading_id: `rd-d-st-${idx}`, device_id: 'dev-band-dad', individual_id: 'ind-dad', metric: 'steps', value_numeric: 6400 + idx * 200, unit: 'steps', recorded_at: ts }
    );
  }

  const risk_rules: RiskRule[] = [
    {
      rule_id: 'rr-bp-high',
      name: 'Blood pressure, age 51-60+ severe elevation',
      condition: 'blood_pressure',
      age_group: '51-60',
      metric: 'blood_pressure',
      operator: '>=',
      threshold_value: 160,
      threshold_secondary: 100,
      risk_level: 'HIGH',
      version: 3,
      status: 'approved',
      approved_by: 'Dr. Maya Lin',
      approved_at: isoDaysAgo(40),
    },
    {
      rule_id: 'rr-bp-med',
      name: 'Blood pressure, moderate elevation',
      condition: 'blood_pressure',
      age_group: 'all',
      metric: 'blood_pressure',
      operator: '>=',
      threshold_value: 140,
      threshold_secondary: 90,
      risk_level: 'MEDIUM',
      version: 2,
      status: 'approved',
      approved_by: 'Dr. Maya Lin',
      approved_at: isoDaysAgo(40),
    },
    {
      rule_id: 'rr-glu-high',
      name: 'Hyperglycemia alert (Diabetes Type I/II)',
      condition: 'diabetes_type_2',
      age_group: 'all',
      metric: 'glucose',
      operator: '>=',
      threshold_value: 200,
      risk_level: 'HIGH',
      version: 2,
      status: 'approved',
      approved_by: 'Dr. Rajesh Patel',
      approved_at: isoDaysAgo(35),
    },
    {
      rule_id: 'rr-glu-med',
      name: 'Elevated fasting/post-meal glucose',
      condition: 'diabetes_type_2',
      age_group: 'all',
      metric: 'glucose',
      operator: '>=',
      threshold_value: 140,
      risk_level: 'MEDIUM',
      version: 2,
      status: 'approved',
      approved_by: 'Dr. Rajesh Patel',
      approved_at: isoDaysAgo(35),
    },
    {
      rule_id: 'rr-hr-high',
      name: 'Resting tachycardia warning',
      condition: 'general',
      age_group: 'all',
      metric: 'heart_rate',
      operator: '>=',
      threshold_value: 110,
      risk_level: 'HIGH',
      version: 1,
      status: 'approved',
      approved_by: 'Dr. Maya Lin',
      approved_at: isoDaysAgo(30),
    },
    {
      rule_id: 'rr-spo2-high',
      name: 'Low blood oxygen saturation',
      condition: 'general',
      age_group: 'all',
      metric: 'spo2',
      operator: '<',
      threshold_value: 92,
      risk_level: 'HIGH',
      version: 1,
      status: 'approved',
      approved_by: 'Dr. Maya Lin',
      approved_at: isoDaysAgo(30),
    },
  ];

  const risk_events: RiskEvent[] = [
    {
      risk_event_id: 're-mum-high',
      individual_id: 'ind-mum',
      rule_id: 'rr-bp-high',
      rule_name: 'Blood pressure, age 51-60+ severe elevation',
      rule_version: 3,
      reading_id: 'rd-m-bp-6',
      metric: 'blood_pressure',
      reading_summary: '168 / 104 mmHg (HR 112 bpm)',
      limit_summary: '160 / 100 mmHg',
      risk_level: 'HIGH',
      trend: 'rising',
      started_at: isoDaysAgo(0, 7, 42),
      status: 'open',
    },
    {
      risk_event_id: 're-self-med',
      individual_id: 'ind-self',
      rule_id: 'rr-bp-med',
      rule_name: 'Blood pressure, moderate elevation',
      rule_version: 2,
      reading_id: 'rd-s-bp-6',
      metric: 'blood_pressure',
      reading_summary: '148 / 94 mmHg · Glucose 148 mg/dL',
      limit_summary: '140 / 90 mmHg',
      risk_level: 'MEDIUM',
      trend: 'rising',
      started_at: isoDaysAgo(0, 7, 30),
      status: 'open',
    },
    {
      risk_event_id: 're-dad-low',
      individual_id: 'ind-dad',
      rule_id: 'rr-bp-med',
      rule_name: 'Sleep duration mild deficit watch',
      rule_version: 1,
      reading_id: 'rd-d-sl-6',
      metric: 'sleep_hours',
      reading_summary: '7.3 h sleep · BP 124 / 78 mmHg',
      limit_summary: '6.5 h minimum target',
      risk_level: 'LOW',
      trend: 'steady',
      started_at: isoDaysAgo(1, 6, 30),
      status: 'acknowledged',
    },
  ];

  const notification_rules: NotificationRule[] = [
    {
      rule_id: 'nr-high',
      individual_id: 'ind-self',
      risk_level: 'HIGH',
      notify_me: true,
      notify_family: true,
      notify_doctor: true,
      notify_institution: true,
      channels: ['app', 'sms', 'call'],
      delay_seconds: 30,
      quiet_hours: 'Bypassed for HIGH risk',
      clinician_locked: true,
    },
    {
      rule_id: 'nr-med',
      individual_id: 'ind-self',
      risk_level: 'MEDIUM',
      notify_me: true,
      notify_family: true,
      notify_doctor: false,
      notify_institution: false,
      channels: ['app', 'email'],
      delay_seconds: 120,
      quiet_hours: '22:00 - 06:30',
      clinician_locked: false,
    },
    {
      rule_id: 'nr-low',
      individual_id: 'ind-self',
      risk_level: 'LOW',
      notify_me: true,
      notify_family: false,
      notify_doctor: false,
      notify_institution: false,
      channels: ['app'],
      delay_seconds: 0,
      quiet_hours: '22:00 - 07:00',
      clinician_locked: false,
    },
  ];

  const alerts: AlertItem[] = [
    {
      alert_id: 'al-1',
      risk_event_id: 're-mum-high',
      individual_id: 'ind-mum',
      person_name: 'Eleanor Dey (Mum)',
      risk_level: 'HIGH',
      title: 'Blood pressure & heart rate above safe threshold',
      detail: 'BP 168/104 mmHg & HR 112 bpm detected on e-Rejuvenate Vital Wrist Guard.',
      recipient_type: 'family',
      channel: 'sms',
      status: 'delivered',
      sent_at: isoDaysAgo(0, 7, 43),
    },
    {
      alert_id: 'al-2',
      risk_event_id: 're-self-med',
      individual_id: 'ind-self',
      person_name: 'Ranna Dey (Me)',
      risk_level: 'MEDIUM',
      title: 'Morning blood pressure & glucose gently elevated',
      detail: 'BP 148/94 mmHg and fasting glucose 148 mg/dL. Review salt & hydration intake.',
      recipient_type: 'individual',
      channel: 'app',
      status: 'sent',
      sent_at: isoDaysAgo(0, 7, 32),
    },
    {
      alert_id: 'al-3',
      risk_event_id: 're-self-med',
      individual_id: 'ind-self',
      person_name: 'Ranna Dey (Me)',
      risk_level: 'MEDIUM',
      title: 'Morning Metformin 500mg scheduled at 08:00',
      detail: 'Take with breakfast and 250 ml water.',
      recipient_type: 'individual',
      channel: 'app',
      status: 'sent',
      sent_at: isoDaysAgo(0, 8, 0),
    },
  ];

  const recommendations: RecommendationItem[] = [
    {
      recommendation_id: 'rec-1',
      individual_id: 'ind-self',
      risk_event_id: 're-self-med',
      condition: 'blood_pressure',
      age_group: '51-60',
      risk_level: 'MEDIUM',
      title: 'Lower sodium below 4.5g today & add a 20-minute post-meal walk',
      body: 'Based on your 51-60 profile and morning BP of 148/94 mmHg, rest 10 minutes before re-checking, hydrate to 2,000 ml today, and keep dinner low-sodium.',
      author_doctor: 'Dr. Maya Lin',
      approved: true,
      sent_at: isoDaysAgo(0, 8, 5),
    },
    {
      recommendation_id: 'rec-2',
      individual_id: 'ind-mum',
      risk_event_id: 're-mum-high',
      condition: 'blood_pressure',
      age_group: '60+',
      risk_level: 'HIGH',
      title: 'Sit calmly, avoid caffeine, and re-check blood pressure in 15 minutes',
      body: 'BP 168/104 mmHg with elevated pulse requires immediate seated rest. Confirm medication adherence and schedule a cardiology tele-review if systolic stays above 160.',
      author_doctor: 'Dr. Maya Lin',
      approved: true,
      sent_at: isoDaysAgo(0, 7, 45),
    },
  ];

  const institutions: Institution[] = [
    {
      institution_id: 'inst-1',
      name: 'Mount Elizabeth Heart & Wellness Centre',
      institution_type: 'private',
      country_code: 'SG',
      address: '3 Mount Elizabeth, Singapore 228510',
      phone: '+65 6737 2666',
      status: 'active',
    },
    {
      institution_id: 'inst-2',
      name: 'Singapore General Hospital (SGH)',
      institution_type: 'public',
      country_code: 'SG',
      address: 'Outram Road, Singapore 169608',
      phone: '+65 6222 3322',
      status: 'active',
    },
    {
      institution_id: 'inst-3',
      name: 'SilverCare Home Visit & Nursing Clinic',
      institution_type: 'nursing_home_or_home_visit',
      country_code: 'SG',
      address: '18 Bukit Timah Rd, Singapore 229650',
      phone: '+65 6468 9100',
      status: 'active',
    },
    {
      institution_id: 'inst-4',
      name: 'Marina Specialist & Telehealth Hub',
      institution_type: 'specialist',
      country_code: 'SG',
      address: '8 Marina View, Singapore 018960',
      phone: '+65 6812 4400',
      status: 'active',
    },
  ];

  const doctors: DoctorListing[] = [
    {
      doctor_id: 'doc-1',
      name: 'Dr. Maya Lin',
      specialty: 'Cardiology',
      institution_id: 'inst-1',
      institution_name: 'Mount Elizabeth Heart & Wellness Centre',
      care_options: ['private', 'specialist', 'online'],
      fee_usd: 110,
      waiting_days: 1,
      distance_km: 3.4,
      verification_status: 'verified',
      licence_number: 'SMC-M40921A',
      next_slots: [
        { slot_id: 'sl-101', start: isoDaysAhead(1, 9, 0), visit_mode: 'in_person', status: 'open' },
        { slot_id: 'sl-102', start: isoDaysAhead(1, 10, 30), visit_mode: 'online', status: 'open' },
        { slot_id: 'sl-103', start: isoDaysAhead(2, 14, 0), visit_mode: 'in_person', status: 'open' },
      ],
    },
    {
      doctor_id: 'doc-2',
      name: 'Dr. Rajesh Patel',
      specialty: 'Endocrinology',
      institution_id: 'inst-2',
      institution_name: 'Singapore General Hospital (SGH)',
      care_options: ['public', 'specialist', 'online'],
      fee_usd: 42,
      waiting_days: 5,
      distance_km: 5.1,
      verification_status: 'verified',
      licence_number: 'SMC-M38104B',
      next_slots: [
        { slot_id: 'sl-201', start: isoDaysAhead(5, 9, 30), visit_mode: 'in_person', status: 'open' },
        { slot_id: 'sl-202', start: isoDaysAhead(5, 11, 15), visit_mode: 'online', status: 'open' },
      ],
    },
    {
      doctor_id: 'doc-3',
      name: 'Dr. Sarah Chen',
      specialty: 'General Practice',
      institution_id: 'inst-3',
      institution_name: 'SilverCare Home Visit & Nursing Clinic',
      care_options: ['general_practitioner', 'nursing_home_or_home_visit', 'online'],
      fee_usd: 65,
      waiting_days: 0,
      distance_km: 2.2,
      verification_status: 'verified',
      licence_number: 'SMC-M51982C',
      next_slots: [
        { slot_id: 'sl-301', start: isoDaysAhead(0, 15, 0), visit_mode: 'in_person', status: 'open' },
        { slot_id: 'sl-302', start: isoDaysAhead(1, 11, 0), visit_mode: 'online', status: 'open' },
      ],
    },
    {
      doctor_id: 'doc-4',
      name: 'Dr. Elena Rossi',
      specialty: 'Obstetrics',
      institution_id: 'inst-4',
      institution_name: 'Marina Specialist & Telehealth Hub',
      care_options: ['private', 'specialist', 'online'],
      fee_usd: 95,
      waiting_days: 2,
      distance_km: 4.8,
      verification_status: 'pending',
      licence_number: 'SMC-M62310D',
      next_slots: [], // Triggers "Send visit request" flow per Section 9.1!
    },
    {
      doctor_id: 'doc-5',
      name: 'Dr. Kenji Takahashi',
      specialty: 'Nephrology',
      institution_id: 'inst-2',
      institution_name: 'Singapore General Hospital (SGH)',
      care_options: ['public', 'specialist'],
      fee_usd: 48,
      waiting_days: 4,
      distance_km: 5.1,
      verification_status: 'verified',
      licence_number: 'SMC-M44711E',
      next_slots: [
        { slot_id: 'sl-501', start: isoDaysAhead(4, 10, 0), visit_mode: 'in_person', status: 'open' },
      ],
    },
  ];

  const appointments: Appointment[] = [
    {
      appointment_id: 'apt-1',
      individual_id: 'ind-mum',
      person_name: 'Eleanor Dey (Mum)',
      doctor_id: 'doc-1',
      doctor_name: 'Dr. Maya Lin',
      specialty: 'Cardiology',
      institution_name: 'Mount Elizabeth Heart & Wellness Centre',
      slot_start: isoDaysAhead(2, 9, 30),
      care_option: 'specialist',
      visit_mode: 'in_person',
      reason: 'Elevated blood pressure & renal monitoring review',
      urgency: 'urgent',
      status: 'confirmed',
      fee_amount: 148,
      currency_code: 'SGD',
      share_summary: true,
      notes: 'Morning wearable readings peaked at 168/104 mmHg.',
      created_at: isoDaysAgo(1),
    },
    {
      appointment_id: 'apt-2',
      individual_id: 'ind-self',
      person_name: 'Ranna Dey (Me)',
      doctor_id: 'doc-2',
      doctor_name: 'Dr. Rajesh Patel',
      specialty: 'Endocrinology',
      institution_name: 'Singapore General Hospital (SGH)',
      slot_start: isoDaysAhead(6, 11, 15),
      care_option: 'public',
      visit_mode: 'online',
      reason: 'Quarterly HbA1c & fasting glucose trend check',
      urgency: 'soon',
      status: 'confirmed',
      fee_amount: 57,
      currency_code: 'SGD',
      share_summary: true,
      created_at: isoDaysAgo(2),
    },
    {
      appointment_id: 'apt-3',
      individual_id: 'ind-self',
      person_name: 'Ranna Dey (Me)',
      doctor_id: 'doc-3',
      doctor_name: 'Dr. Sarah Chen',
      specialty: 'General Practice',
      institution_name: 'SilverCare Home Visit & Nursing Clinic',
      slot_start: isoDaysAgo(12, 10, 0),
      care_option: 'general_practitioner',
      visit_mode: 'in_person',
      reason: 'Baseline wearable calibration & medication sync',
      urgency: 'routine',
      status: 'completed',
      fee_amount: 88,
      currency_code: 'SGD',
      share_summary: true,
      created_at: isoDaysAgo(15),
    },
  ];

  const medicines: MedicineItem[] = [
    {
      medicine_id: 'med-1',
      individual_id: 'ind-self',
      name: 'Metformin XR',
      dose: '500 mg',
      schedule_time: '08:00',
      frequency: 'Daily with breakfast',
      prescribed_by: 'Dr. Rajesh Patel',
      today_status: 'pending',
    },
    {
      medicine_id: 'med-2',
      individual_id: 'ind-self',
      name: 'Amlodipine',
      dose: '5 mg',
      schedule_time: '20:00',
      frequency: 'Daily evening',
      prescribed_by: 'Dr. Maya Lin',
      today_status: 'pending',
    },
    {
      medicine_id: 'med-3',
      individual_id: 'ind-mum',
      name: 'Losartan Potassium',
      dose: '50 mg',
      schedule_time: '07:30',
      frequency: 'Daily morning',
      prescribed_by: 'Dr. Maya Lin',
      today_status: 'taken',
      last_action_at: isoDaysAgo(0, 7, 35),
    },
    {
      medicine_id: 'med-4',
      individual_id: 'ind-dad',
      name: 'Melatonin Sustained',
      dose: '2 mg',
      schedule_time: '21:30',
      frequency: 'Before sleep',
      prescribed_by: 'Dr. Sarah Chen',
      today_status: 'pending',
    },
  ];

  const diet_logs: DietLog[] = [
    {
      diet_log_id: 'dl-1',
      individual_id: 'ind-self',
      log_date: isoDaysAgo(0).slice(0, 10),
      sugar_g: 22,
      salt_g: 4.1,
      water_ml: 1450,
      meal_note: 'Oats with berries, grilled fish greens',
      created_at: isoDaysAgo(0, 13, 0),
    },
    {
      diet_log_id: 'dl-2',
      individual_id: 'ind-self',
      log_date: isoDaysAgo(1).slice(0, 10),
      sugar_g: 28,
      salt_g: 5.4,
      water_ml: 1750,
      meal_note: 'Wholegrain toast, steamed chicken soup',
      created_at: isoDaysAgo(1, 19, 10),
    },
    {
      diet_log_id: 'dl-3',
      individual_id: 'ind-mum',
      log_date: isoDaysAgo(0).slice(0, 10),
      sugar_g: 16,
      salt_g: 3.2,
      water_ml: 1200,
      meal_note: 'Low-sodium millet porridge & steamed vegetables',
      created_at: isoDaysAgo(0, 12, 15),
    },
  ];

  const health_skills_master: HealthSkillMaster[] = [
    { skill_id: 'hsm-1', skill_name: 'Blood Glucose Self-Monitoring', health_domain: 'Metabolic Health' },
    { skill_id: 'hsm-2', skill_name: 'Post-Meal Walking', health_domain: 'Mobility & Fitness' },
    { skill_id: 'hsm-3', skill_name: 'Home Blood Pressure Cuff Technique', health_domain: 'Chronic Care Management' },
    { skill_id: 'hsm-4', skill_name: 'Low-Sodium Meal Prep', health_domain: 'Nutrition' },
    { skill_id: 'hsm-5', skill_name: '4-7-8 Parasympathetic Breathing', health_domain: 'Mental Wellness' },
    { skill_id: 'hsm-6', skill_name: 'Consistent Sleep Wind-Down', health_domain: 'Sleep' },
    { skill_id: 'hsm-7', skill_name: 'Morning Hydration Before Coffee', health_domain: 'Nutrition' },
    { skill_id: 'hsm-8', skill_name: 'Seated Joint Mobility Flow', health_domain: 'Mobility & Fitness' },
    { skill_id: 'hsm-9', skill_name: 'Medication Organizer Weekly Check', health_domain: 'Chronic Care Management' },
    { skill_id: 'hsm-10', skill_name: 'Glycemic Label Reading', health_domain: 'Metabolic Health' },
    { skill_id: 'hsm-11', skill_name: 'Evening Blue-Light Curfew', health_domain: 'Sleep' },
    { skill_id: 'hsm-12', skill_name: 'Mindful Body Scan Meditation', health_domain: 'Mental Wellness' },
  ];

  const user_health_skills: UserHealthSkill[] = [
    {
      id: 'uhs-1',
      individual_id: 'ind-self',
      skill_id: 'hsm-1',
      skill_name: 'Blood Glucose Self-Monitoring',
      health_domain: 'Metabolic Health',
      mastery_level: 4,
      target_frequency: '2x Daily',
      care_notes: 'Check fasting morning reading and 2 hours post-dinner',
      updated_at: isoDaysAgo(0, 8, 10),
    },
    {
      id: 'uhs-2',
      individual_id: 'ind-self',
      skill_id: 'hsm-2',
      skill_name: 'Post-Meal Walking',
      health_domain: 'Mobility & Fitness',
      mastery_level: 3,
      target_frequency: 'Daily',
      care_notes: '15 to 20 minute gentle walk after dinner to blunt glucose spike',
      updated_at: isoDaysAgo(1, 20, 0),
    },
    {
      id: 'uhs-3',
      individual_id: 'ind-self',
      skill_id: 'hsm-4',
      skill_name: 'Low-Sodium Meal Prep',
      health_domain: 'Nutrition',
      mastery_level: 4,
      target_frequency: 'Daily',
      care_notes: 'Use lemon, ginger, and herbs instead of soy sauce',
      updated_at: isoDaysAgo(2, 12, 0),
    },
    {
      id: 'uhs-4',
      individual_id: 'ind-self',
      skill_id: 'hsm-5',
      skill_name: '4-7-8 Parasympathetic Breathing',
      health_domain: 'Mental Wellness',
      mastery_level: 5,
      target_frequency: 'Daily',
      care_notes: 'Helps calm heart rate prior to evening BP check',
      updated_at: isoDaysAgo(3, 21, 0),
    },
    {
      id: 'uhs-5',
      individual_id: 'ind-self',
      skill_id: 'hsm-6',
      skill_name: 'Consistent Sleep Wind-Down',
      health_domain: 'Sleep',
      mastery_level: 2,
      target_frequency: 'Daily',
      care_notes: 'Screens off by 22:15',
      updated_at: isoDaysAgo(4, 22, 30),
    },
  ];

  const guided_programs: GuidedProgram[] = [
    {
      program_id: 'gp-1',
      title: 'Sunrise Breath & Vascular Calm',
      category: 'Stress & Blood Pressure',
      duration_min: 12,
      intensity: 'Gentle',
      suitable_for: 'Blood Pressure · Age 40–60+',
      image_url: '/assets/aistudio/fitness_fbb81eed.jpg',
      description: 'Guided coastal breath cadence paired with gentle shoulder release to ease systolic tension.',
      steps: ['Seated posture alignment (2 min)', 'Slow 4-second nasal inhale / 6-second exhale (6 min)', 'Heart-rate recovery check-in (4 min)'],
    },
    {
      program_id: 'gp-2',
      title: 'Senior Mobility & Joint Balance',
      category: 'Mobility & Longevity',
      duration_min: 20,
      intensity: 'Gentle',
      suitable_for: 'Seniors 60+ · Parkinson’s & Kidney Support',
      image_url: '/assets/aistudio/image_e3425614_8115ed80.jpg',
      description: 'Low-impact supported lunges, ankle stability drills, and arm band posture resets.',
      steps: ['Warm-up ankle circles (4 min)', 'Supported lunge holds with breathing (10 min)', 'Seated hamstring & spine cool-down (6 min)'],
    },
    {
      program_id: 'gp-3',
      title: 'Metabolic Anti-Spike Walk & Jog',
      category: 'Glycemic & Cardio Control',
      duration_min: 25,
      intensity: 'Moderate',
      suitable_for: 'Diabetes Type I/II · Adults 20–60',
      image_url: '/assets/aistudio/running_11a397ee.jpg',
      description: 'Zone-2 brisk walking and light intervals timed after meals for insulin sensitivity.',
      steps: ['5 min steady brisk walk warm-up', '15 min Zone-2 aerobic cadence (HR 105–122 bpm)', '5 min hydration & cool-down'],
    },
    {
      program_id: 'gp-4',
      title: 'Whole-Food Glycemic & Renal Plate',
      category: 'Precision Nutrition',
      duration_min: 15,
      intensity: 'Gentle',
      suitable_for: 'Diabetes · Blood Pressure · Kidney',
      image_url: '/assets/aistudio/fruits_9795d3e4.jpg',
      description: 'Visual portion guide for potassium-balanced, low-sodium, high-fiber daily nourishment.',
      steps: ['Select low-glycemic berries & avocado base', 'Season with turmeric, citrus & garlic instead of salt', 'Log sugar, salt, and water targets'],
    },
    {
      program_id: 'gp-5',
      title: 'Partner Strength & Wearable Recovery',
      category: 'Strength & HRV',
      duration_min: 30,
      intensity: 'Active',
      suitable_for: 'Adults 20–50 · Preventive Care',
      image_url: '/assets/aistudio/image_4a6d1909_392522b8.jpg',
      description: 'Functional resistance circuit synced to your e-Rejuvenate arm band for HRV recovery tracking.',
      steps: ['Dynamic hip & thoracic opener (5 min)', 'Controlled bodyweight & band circuit (20 min)', 'Electrolyte hydration & pulse settle (5 min)'],
    },
    {
      program_id: 'gp-6',
      title: 'Multi-Generational Trail Stroll',
      category: 'Family Circle Wellness',
      duration_min: 30,
      intensity: 'Gentle',
      suitable_for: 'All Ages 5–60+ · Family Circle',
      image_url: '/assets/aistudio/image_4ca1d9fc_2afd059a.jpg',
      description: 'Nature-paced walking session linking family wearable belts and bands for shared vitality.',
      steps: ['Sync family circle bands before departure', '20 min steady conversational pace', 'Group hydration & readiness check'],
    },
    {
      program_id: 'gp-7',
      title: 'Evening Family Check-In & Sleep Prep',
      category: 'Sleep & Caregiver Calm',
      duration_min: 10,
      intensity: 'Gentle',
      suitable_for: 'Sleep Disorder · Family Caregivers',
      image_url: '/assets/aistudio/image_4de37e2_7f6c004b.jpg',
      description: 'Warm social wind-down routine verifying evening medicines and peaceful rest readiness.',
      steps: ['Confirm evening medicine checklist', 'Review day hydration & salt balance', 'Dim lights 45 minutes before bedtime'],
    },
  ];

  const audit_log: AuditLogEntry[] = [
    {
      audit_id: 'aud-1',
      actor_name: 'Risk Engine',
      actor_role: 'system',
      action: 'TRIGGER_HIGH_RISK_ALERT',
      entity_name: 'risk_events',
      entity_id: 're-mum-high',
      reason: 'Eleanor Dey BP 168/104 mmHg crossed rule rr-bp-high (v3)',
      created_at: isoDaysAgo(0, 7, 42),
    },
    {
      audit_id: 'aud-2',
      actor_name: 'Dr. Maya Lin',
      actor_role: 'doctor',
      action: 'READ_PATIENT_SUMMARY',
      entity_name: 'individuals',
      entity_id: 'ind-mum',
      reason: 'Reviewed consented High-risk alert and issued recommendation',
      created_at: isoDaysAgo(0, 7, 45),
    },
    {
      audit_id: 'aud-3',
      actor_name: 'Ranna Dey',
      actor_role: 'individual',
      action: 'GRANT_CONSENT',
      entity_name: 'consents',
      entity_id: 'con-2',
      reason: 'Shared health summary and full readings with Dr. Maya Lin',
      created_at: isoDaysAgo(20),
    },
  ];

  const whatsappSeed = createDefaultWhatsAppSeed();

  return {
    users,
    individuals,
    family_links,
    consents,
    emergency_contacts,
    devices,
    readings,
    risk_rules,
    risk_events,
    notification_rules,
    alerts,
    recommendations,
    institutions,
    doctors,
    appointments,
    medicines,
    diet_logs,
    health_skills_master,
    user_health_skills,
    guided_programs,
    audit_log,
    whatsapp_contacts: whatsappSeed.whatsapp_contacts,
    whatsapp_activities: whatsappSeed.whatsapp_activities,
  };
}

export function createDefaultWhatsAppSeed(): {
  whatsapp_contacts: WhatsAppContact[];
  whatsapp_activities: WhatsAppActivity[];
} {
  const whatsapp_contacts: WhatsAppContact[] = [
    {
      wa_contact_id: 'wa-fam-1',
      individual_id: 'ind-self',
      category: 'family',
      name: 'Ananya Dey',
      role_or_store: 'Daughter · Family Circle',
      whatsapp_phone: '+6591234567',
      connected: true,
      auto_alerts: true,
      last_active_at: isoDaysAgo(0, 7, 50),
    },
    {
      wa_contact_id: 'wa-fam-2',
      individual_id: 'ind-mum',
      category: 'family',
      name: 'Ranna Dey',
      role_or_store: 'Primary Caregiver · Family Circle',
      whatsapp_phone: '+6598765432',
      connected: true,
      auto_alerts: true,
      last_active_at: isoDaysAgo(0, 7, 45),
    },
    {
      wa_contact_id: 'wa-doc-1',
      individual_id: 'ind-self',
      category: 'doctor',
      name: 'Dr. Maya Lin',
      role_or_store: 'Cardiology · Mount Elizabeth',
      whatsapp_phone: '+6567372666',
      doctor_id: 'doc-1',
      connected: true,
      auto_alerts: true,
      last_active_at: isoDaysAgo(0, 8, 5),
    },
    {
      wa_contact_id: 'wa-doc-2',
      individual_id: 'ind-self',
      category: 'doctor',
      name: 'Dr. Arjun Nair',
      role_or_store: 'Endocrinology · Singapore General',
      whatsapp_phone: '+6562223322',
      doctor_id: 'doc-2',
      connected: true,
      auto_alerts: false,
      last_active_at: isoDaysAgo(1, 14, 20),
    },
    {
      wa_contact_id: 'wa-med-1',
      individual_id: 'ind-self',
      category: 'medicine_shop',
      name: 'Guardian Care Pharmacy',
      role_or_store: 'Orchard Medical Dispensary · Delivery 2h',
      whatsapp_phone: '+6563338811',
      connected: true,
      auto_alerts: false,
      last_active_at: isoDaysAgo(2, 10, 15),
    },
    {
      wa_contact_id: 'wa-med-2',
      individual_id: 'ind-mum',
      category: 'medicine_shop',
      name: 'Unity Senior Pharmacy',
      role_or_store: 'Novena Wellness Shop · Same-day Refill',
      whatsapp_phone: '+6564449922',
      connected: true,
      auto_alerts: false,
      last_active_at: isoDaysAgo(3, 11, 0),
    },
  ];

  const whatsapp_activities: WhatsAppActivity[] = [
    {
      activity_id: 'wact-1',
      individual_id: 'ind-self',
      contact_id: 'wa-fam-1',
      contact_name: 'Ananya Dey',
      category: 'family',
      action_type: 'message',
      summary: 'Shared morning readiness & blood pressure update',
      message_body: 'eRejuvinate Check-In for Ranna Dey: BP 148/94 mmHg, Glucose 148 mg/dL. Feeling steady and taking morning walk.',
      whatsapp_url: 'https://wa.me/6591234567?text=eRejuvinate%20Check-In%20for%20Ranna%20Dey%3A%20BP%20148%2F94%20mmHg.',
      status: 'sent_to_whatsapp',
      created_at: isoDaysAgo(0, 7, 52),
    },
    {
      activity_id: 'wact-2',
      individual_id: 'ind-self',
      contact_id: 'wa-med-1',
      contact_name: 'Guardian Care Pharmacy',
      category: 'medicine_shop',
      action_type: 'medicine',
      summary: 'Refill request: Metformin 500mg + Amlodipine 5mg (30 days)',
      message_body: 'Hello Guardian Care Pharmacy, medicine refill via eRejuvinate for Ranna Dey: Metformin 500mg (30-day) & Amlodipine 5mg (30-day) for home delivery.',
      whatsapp_url: 'https://wa.me/6563338811?text=Medicine%20refill%20request%20via%20eRejuvinate',
      status: 'sent_to_whatsapp',
      created_at: isoDaysAgo(1, 16, 10),
    },
  ];

  return { whatsapp_contacts, whatsapp_activities };
}
