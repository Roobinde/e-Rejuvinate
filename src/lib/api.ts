import type {
  AICoachPlan,
  AlertItem,
  Appointment,
  AssociatedPartner,
  AuditLogEntry,
  BiometricReading,
  ConsentRecord,
  DietLog,
  DoctorListing,
  DriveBackupFile,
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
  UserRole,
  WearableDevice,
  WhatsAppActivity,
  WhatsAppContact,
} from '../types/erejuvinate';
import { getDriveAccessToken } from './googleAuth';
import { auth } from './firebase';
import {
  persistDietLogToFirestore,
  persistHealthSkillToFirestore,
  persistMedicineToFirestore,
  persistProfileToFirestore,
  persistReadingToFirestore,
  persistWhatsAppActivityToFirestore,
  persistWhatsAppContactToFirestore,
  removeHealthSkillFromFirestore,
  removeWhatsAppContactFromFirestore,
} from './firestoreStore';

// Strictly in-memory session token (never persisted in localStorage/sessionStorage)
let sessionToken: string | null = null;

export function setSessionToken(token: string | null) {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  const driveToken = getDriveAccessToken();
  if (driveToken && url.startsWith('/api/drive')) {
    headers['X-Google-Access-Token'] = driveToken;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ token: string; user: UserAccount }>('/api/v1/app/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: Record<string, unknown>) =>
    request<{ token: string; user: UserAccount; individual: IndividualProfile; partner?: AssociatedPartner }>(
      '/api/v1/app/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  demoSession: (role: UserRole) =>
    request<{ token: string; user: UserAccount }>('/api/v1/app/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  googleSession: (
    idToken: string,
    role?: UserRole,
    partnerMeta?: { specialty?: string; institutionName?: string }
  ) =>
    request<{ token: string; user: UserAccount; primaryIndividualId: string; partner?: AssociatedPartner }>(
      '/api/v1/app/auth/google-session',
      {
        method: 'POST',
        body: JSON.stringify({ idToken, role, ...partnerMeta }),
      }
    ),
  getAssociatedPartners: () =>
    request<{ doctors: AssociatedPartner[]; institution_admins: AssociatedPartner[]; total: number }>(
      '/api/v1/public/partners'
    ),
  hydrateFromFirestore: (payload: {
    individuals?: IndividualProfile[];
    readings?: BiometricReading[];
    diet_logs?: DietLog[];
    medicines?: MedicineItem[];
    health_skills?: UserHealthSkill[];
    whatsapp_contacts?: WhatsAppContact[];
    whatsapp_activities?: WhatsAppActivity[];
    care_partners?: AssociatedPartner[];
  }) =>
    request<{ hydrated: boolean }>('/api/v1/app/sync/hydrate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Family, Profile & Consents
  getFamilyContext: () =>
    request<{
      people: IndividualProfile[];
      family_links: FamilyLink[];
      consents: ConsentRecord[];
      emergency_contacts: EmergencyContact[];
      devices: WearableDevice[];
    }>('/api/v1/app/family'),

  updateProfile: async (payload: Partial<IndividualProfile> & { individual_id: string }) => {
    const res = await request<{ profile: IndividualProfile }>('/api/v1/app/me/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistProfileToFirestore(auth.currentUser.uid, res.profile);
    }
    return res;
  },

  addFamilyMember: (individual_id: string, family_name: string, relationship: string) =>
    request<{ link: FamilyLink }>('/api/v1/app/family/invitations', {
      method: 'POST',
      body: JSON.stringify({ individual_id, family_name, relationship }),
    }),

  removeFamilyMember: (linkId: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/family/${linkId}`, { method: 'DELETE' }),

  updateConsent: (consentId: string, scope: ConsentRecord['scope'], status?: 'granted' | 'revoked') =>
    request<{ consent: ConsentRecord }>(`/api/v1/app/family/${consentId}/consents`, {
      method: 'PUT',
      body: JSON.stringify({ scope, status }),
    }),

  addEmergencyContact: (payload: { individual_id: string; name: string; phone: string; relationship: string }) =>
    request<{ contact: EmergencyContact }>('/api/v1/app/me/emergency-contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteEmergencyContact: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/me/emergency-contacts/${id}`, { method: 'DELETE' }),

  pairDevice: (individual_id: string, model: string) =>
    request<{ device: WearableDevice }>('/api/v1/app/devices/pair', {
      method: 'POST',
      body: JSON.stringify({ individual_id, model }),
    }),

  removeDevice: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/devices/${id}`, { method: 'DELETE' }),

  syncDeviceBiometrics: async (deviceId: string, individualId: string) => {
    const res = await request<{
      device?: WearableDevice;
      syncedAt: string;
      readings: BiometricReading[];
      currentRisk: string;
      alertsCreated: number;
    }>(`/api/v1/app/devices/${encodeURIComponent(deviceId)}/sync`, {
      method: 'POST',
      body: JSON.stringify({ individual_id: individualId }),
    });
    if (auth.currentUser && Array.isArray(res.readings) && res.readings.length > 0) {
      await Promise.all(res.readings.map((r) => persistReadingToFirestore(auth.currentUser!.uid, r)));
    }
    return res;
  },

  // Dashboard & Biometric Readings
  getDashboard: (personId: string) =>
    request<{
      person: IndividualProfile;
      readings: BiometricReading[];
      alerts: AlertItem[];
      risk_events: RiskEvent[];
      medicines: MedicineItem[];
      diet_logs: DietLog[];
      recommendations: RecommendationItem[];
    }>(`/api/v1/app/people/${personId}/dashboard`),

  logReading: async (
    deviceId: string,
    payload: {
      individual_id: string;
      metric: BiometricReading['metric'];
      value_numeric: number;
      value_secondary?: number;
      notes?: string;
    }
  ) => {
    const res = await request<{ reading: BiometricReading; currentRisk: string; riskEvent?: RiskEvent; alertsCreated: number }>(
      `/api/v1/app/devices/${deviceId}/readings`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
    if (auth.currentUser) {
      await persistReadingToFirestore(auth.currentUser.uid, res.reading);
    }
    return res;
  },

  updateReading: (id: string, payload: { value_numeric: number; value_secondary?: number; notes?: string }) =>
    request<{ reading: BiometricReading }>(`/api/v1/app/readings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteReading: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/readings/${id}`, { method: 'DELETE' }),

  cancelRiskSafe: (eventId: string) =>
    request<{ riskEvent: RiskEvent }>(`/api/v1/app/risk-events/${eventId}/cancel`, { method: 'POST' }),

  getNotificationRules: () => request<{ rules: NotificationRule[] }>('/api/v1/app/me/notification-rules'),
  saveNotificationRules: (rules: NotificationRule[]) =>
    request<{ rules: NotificationRule[] }>('/api/v1/app/me/notification-rules', {
      method: 'PUT',
      body: JSON.stringify({ rules }),
    }),

  acknowledgeAlert: (alertId: string, note: string) =>
    request<{ alert: AlertItem }>(`/api/v1/app/alerts/${alertId}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),

  // Diet & Medicines
  getDietLogs: () => request<{ diet_logs: DietLog[] }>('/api/v1/app/me/diet-logs'),
  createDietLog: async (payload: Omit<DietLog, 'diet_log_id' | 'created_at'>) => {
    const res = await request<{ diet_log: DietLog }>('/api/v1/app/me/diet-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistDietLogToFirestore(auth.currentUser.uid, res.diet_log);
    }
    return res;
  },
  updateDietLog: (id: string, payload: Partial<DietLog>) =>
    request<{ diet_log: DietLog }>(`/api/v1/app/me/diet-logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteDietLog: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/me/diet-logs/${id}`, { method: 'DELETE' }),

  getMedicines: () => request<{ medicines: MedicineItem[] }>('/api/v1/app/me/medicines'),
  createMedicine: async (payload: { individual_id: string; name: string; dose: string; schedule_time: string; frequency: string }) => {
    const res = await request<{ medicine: MedicineItem }>('/api/v1/app/me/medicines', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistMedicineToFirestore(auth.currentUser.uid, res.medicine.individual_id, res.medicine);
    }
    return res;
  },
  updateMedicine: async (id: string, payload: Partial<MedicineItem>) => {
    const res = await request<{ medicine: MedicineItem }>(`/api/v1/app/me/medicines/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistMedicineToFirestore(auth.currentUser.uid, res.medicine.individual_id, res.medicine);
    }
    return res;
  },
  deleteMedicine: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/me/medicines/${id}`, { method: 'DELETE' }),
  logMedicineAction: async (id: string, status: MedicineItem['today_status']) => {
    const res = await request<{ medicine: MedicineItem }>(`/api/v1/app/medicines/${id}/logs`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    if (auth.currentUser) {
      await persistMedicineToFirestore(auth.currentUser.uid, res.medicine.individual_id, res.medicine);
    }
    return res;
  },

  // Health Skills (M7 & M8)
  searchMasterSkills: (q: string) =>
    request<{ skills: HealthSkillMaster[] }>(`/api/health-skills-master?q=${encodeURIComponent(q)}`),
  getUserHealthSkills: (individualId?: string) =>
    request<{ skills: UserHealthSkill[] }>(
      individualId ? `/api/user-health-skills?individual_id=${encodeURIComponent(individualId)}` : '/api/user-health-skills'
    ),
  createUserHealthSkill: async (payload: Omit<UserHealthSkill, 'id' | 'skill_id' | 'updated_at'>) => {
    const res = await request<{ skill: UserHealthSkill }>('/api/user-health-skills', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistHealthSkillToFirestore(auth.currentUser.uid, res.skill);
    }
    return res;
  },
  updateUserHealthSkill: async (id: string, payload: Omit<UserHealthSkill, 'id' | 'skill_id' | 'updated_at'>) => {
    const res = await request<{ skill: UserHealthSkill }>(`/api/user-health-skills/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistHealthSkillToFirestore(auth.currentUser.uid, res.skill);
    }
    return res;
  },
  deleteUserHealthSkill: async (id: string, individualId?: string) => {
    const res = await request<{ deleted: boolean }>(`/api/user-health-skills/${id}`, { method: 'DELETE' });
    if (auth.currentUser && individualId) {
      await removeHealthSkillFromFirestore(individualId, id);
    }
    return res;
  },

  // Care & Appointments
  getCareDirectory: (params: { currency?: string; option?: string; specialty?: string; sort?: string }) => {
    const qs = new URLSearchParams();
    if (params.currency) qs.set('currency', params.currency);
    if (params.option) qs.set('option', params.option);
    if (params.specialty) qs.set('specialty', params.specialty);
    if (params.sort) qs.set('sort', params.sort);
    return request<{
      doctors: (DoctorListing & { fee_local: number; currency_code: string })[];
      institutions: Institution[];
      programs: GuidedProgram[];
    }>(`/api/v1/app/care/doctors?${qs.toString()}`);
  },

  getAppointments: () => request<{ appointments: Appointment[] }>('/api/v1/app/appointments'),
  bookAppointment: (payload: Record<string, unknown>) =>
    request<{ appointment: Appointment }>('/api/v1/app/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  rescheduleAppointment: (id: string, slot_start: string, visit_mode: 'in_person' | 'online') =>
    request<{ appointment: Appointment }>(`/api/v1/app/appointments/${id}/reschedule`, {
      method: 'PUT',
      body: JSON.stringify({ slot_start, visit_mode }),
    }),
  cancelAppointment: (id: string) =>
    request<{ appointment: Appointment }>(`/api/v1/app/appointments/${id}/cancel`, { method: 'POST' }),
  deleteAppointment: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/app/appointments/${id}`, { method: 'DELETE' }),

  // Doctor, Institution & Admin Portals
  getCarePortal: () =>
    request<{
      patients: IndividualProfile[];
      risk_events: RiskEvent[];
      alerts: AlertItem[];
      appointments: Appointment[];
      doctors: DoctorListing[];
      institutions: Institution[];
    }>('/api/v1/care/patients'),

  sendRecommendation: (patientId: string, payload: { title: string; body: string; risk_level: string; risk_event_id?: string }) =>
    request<{ recommendation: RecommendationItem }>(`/api/v1/care/patients/${patientId}/recommendations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  decideAppointment: (id: string, action: 'accept' | 'decline' | 'complete') =>
    request<{ appointment: Appointment }>(`/api/v1/care/appointments/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  getAdminOverview: () =>
    request<{
      users: UserAccount[];
      doctors: DoctorListing[];
      risk_rules: RiskRule[];
      audit_log: AuditLogEntry[];
    }>('/api/v1/admin/overview'),

  verifyDoctor: (doctorId: string, status: 'verified' | 'rejected') =>
    request<{ doctor: DoctorListing }>(`/api/v1/admin/doctors/${doctorId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  createRiskRule: (payload: Record<string, unknown>) =>
    request<{ rule: RiskRule }>('/api/v1/admin/risk-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteRiskRule: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/admin/risk-rules/${id}`, { method: 'DELETE' }),

  // Gemini AI Coach
  generateAIPlan: (individual_id: string) =>
    request<{ plan: AICoachPlan }>('/api/gemini/insights', {
      method: 'POST',
      body: JSON.stringify({ individual_id }),
    }),

  askAICoach: (individual_id: string, message: string, history: { role: 'user' | 'assistant'; text: string }[]) =>
    request<{ reply: string }>('/api/gemini/coach', {
      method: 'POST',
      body: JSON.stringify({ individual_id, message, history }),
    }),

  askGeminiAssistance: (
    message: string,
    history: { role: 'user' | 'assistant'; text: string }[],
    individual_id?: string
  ) =>
    request<{ reply: string }>('/api/gemini/assist', {
      method: 'POST',
      body: JSON.stringify({ message, history, individual_id }),
    }),

  // Google Drive
  listDriveFiles: () => request<{ files: DriveBackupFile[] }>('/api/drive/files'),
  exportToDrive: (individual_id: string) =>
    request<{ file: DriveBackupFile }>('/api/drive/export', {
      method: 'POST',
      body: JSON.stringify({ individual_id }),
    }),
  readDriveFile: (fileId: string) => request<{ content: string }>(`/api/drive/files/${fileId}`),
  deleteDriveFile: (fileId: string) =>
    request<{ deleted: boolean }>(`/api/drive/files/${fileId}`, { method: 'DELETE' }),

  // WhatsApp Chat (Connect, Msg, Booker, Medicine)
  getWhatsAppHub: (individualId: string) =>
    request<{
      contacts: WhatsAppContact[];
      activities: WhatsAppActivity[];
      doctors: DoctorListing[];
      medicines: MedicineItem[];
    }>(`/api/v1/app/whatsapp?individual_id=${encodeURIComponent(individualId)}`),

  createWhatsAppContact: async (payload: {
    individual_id: string;
    category: WhatsAppContact['category'];
    name: string;
    role_or_store: string;
    whatsapp_phone: string;
    doctor_id?: string;
    auto_alerts?: boolean;
  }) => {
    const res = await request<{ contact: WhatsAppContact }>('/api/v1/app/whatsapp/contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistWhatsAppContactToFirestore(auth.currentUser.uid, res.contact);
    }
    return res;
  },

  updateWhatsAppContact: async (
    id: string,
    payload: Partial<Pick<WhatsAppContact, 'connected' | 'auto_alerts' | 'whatsapp_phone'>>
  ) => {
    const res = await request<{ contact: WhatsAppContact }>(`/api/v1/app/whatsapp/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (auth.currentUser) {
      await persistWhatsAppContactToFirestore(auth.currentUser.uid, res.contact);
    }
    return res;
  },

  deleteWhatsAppContact: async (id: string, individualId?: string) => {
    const res = await request<{ deleted: boolean }>(`/api/v1/app/whatsapp/contacts/${id}`, { method: 'DELETE' });
    if (auth.currentUser && individualId) {
      await removeWhatsAppContactFromFirestore(individualId, id);
    }
    return res;
  },

  dispatchWhatsApp: async (payload: {
    individual_id: string;
    contact_id: string;
    action_type: WhatsAppActivity['action_type'];
    summary: string;
    message_body: string;
    book_slot_start?: string;
    book_visit_mode?: 'in_person' | 'online';
    book_urgency?: 'routine' | 'soon' | 'urgent';
    save_appointment?: boolean;
  }) => {
    const res = await request<{ activity: WhatsAppActivity; whatsapp_url: string; appointment?: Appointment }>(
      '/api/v1/app/whatsapp/dispatch',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (auth.currentUser) {
      await persistWhatsAppActivityToFirestore(auth.currentUser.uid, res.activity);
    }
    return res;
  },
};
