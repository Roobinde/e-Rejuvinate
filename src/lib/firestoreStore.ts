import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AssociatedPartner,
  BiometricReading,
  DietLog,
  IndividualProfile,
  MedicineItem,
  UserHealthSkill,
  WhatsAppActivity,
  WhatsAppContact,
} from '../types/erejuvinate';
import { db, handleFirestoreError, OperationType } from './firebase';

const sanitizeId = (raw: string, fallback = 'id-1'): string => {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
};

const clampStr = (val: string | undefined, max: number, fallback = ''): string => {
  const s = (val ?? fallback).trim();
  return s.slice(0, max);
};

export async function syncFirebaseUserAndIndividuals(
  firebaseUser: User,
  preferredDisplayName?: string
): Promise<IndividualProfile[]> {
  const uid = sanitizeId(firebaseUser.uid, 'usr-google');
  const displayName = clampStr(preferredDisplayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0], 80, 'eRejuvinate Member');
  const email = clampStr(firebaseUser.email || `${uid}@erejuvinate.org`, 160);

  // 1. Ensure /users/{uid} public profile exists (never assign admin/doctor role from client)
  const userPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName,
        role: 'individual',
        locale: 'en-SG',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        locale: snap.data().locale || 'en-SG',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // 2. Ensure isolated PII doc /users/{uid}/private/info exists
  const privatePath = `users/${uid}/private/info`;
  try {
    const privRef = doc(db, 'users', uid, 'private', 'info');
    await setDoc(privRef, {
      uid,
      email,
      phone: clampStr(firebaseUser.phoneNumber || '+65 9000 0000', 32),
      countryCode: 'SG',
      preferredCurrency: 'SGD',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  // 3. Load user's individuals from Firestore (where ownerUid == uid per allow list rule)
  const individualsPath = 'individuals';
  let loaded: IndividualProfile[] = [];
  try {
    const q = query(collection(db, 'individuals'), where('ownerUid', '==', uid));
    const snap = await getDocs(q);
    loaded = snap.docs.map((d) => {
      const data = d.data();
      return {
        individual_id: String(data.individualId || d.id),
        user_id: String(data.ownerUid || uid),
        full_name: String(data.fullName || displayName),
        relation_label: String(data.relationLabel || 'Me'),
        date_of_birth: '1980-01-01',
        age_group: data.ageGroup || '31-40',
        blood_group: data.bloodGroup || 'O',
        rh_factor: data.rhFactor || '+',
        country_code: data.countryCode || 'SG',
        preferred_currency: data.preferredCurrency || 'SGD',
        preferred_language: data.preferredLanguage || 'en',
        units_system: data.unitsSystem || 'metric',
        conditions: Array.isArray(data.conditions) ? data.conditions : ['blood_pressure'],
        avatar_url: '/assets/aistudio/Band2_68eb055d.jpg',
        current_risk: data.currentRisk || 'NO_RISK',
        last_sync_at: new Date().toISOString(),
      } as IndividualProfile;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, individualsPath);
  }

  if (loaded.length === 0) {
    const defaultIndId = sanitizeId(`ind-${uid}`, 'ind-self-google');
    const indPath = `individuals/${defaultIndId}`;
    try {
      await setDoc(doc(db, 'individuals', defaultIndId), {
        individualId: defaultIndId,
        ownerUid: uid,
        fullName: displayName,
        relationLabel: 'Me',
        ageGroup: '31-40',
        bloodGroup: 'O',
        rhFactor: '+',
        countryCode: 'SG',
        preferredCurrency: 'SGD',
        preferredLanguage: 'en',
        unitsSystem: 'metric',
        conditions: ['blood_pressure'],
        currentRisk: 'NO_RISK',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      loaded = [
        {
          individual_id: defaultIndId,
          user_id: uid,
          full_name: displayName,
          relation_label: 'Me',
          date_of_birth: '1980-01-01',
          age_group: '31-40',
          blood_group: 'O',
          rh_factor: '+',
          country_code: 'SG',
          preferred_currency: 'SGD',
          preferred_language: 'en',
          units_system: 'metric',
          conditions: ['blood_pressure'],
          avatar_url: '/assets/aistudio/Band2_68eb055d.jpg',
          current_risk: 'NO_RISK',
          last_sync_at: new Date().toISOString(),
        },
      ];
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, indPath);
    }
  }

  return loaded;
}

export async function persistProfileToFirestore(uidRaw: string, profile: IndividualProfile): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(profile.individual_id);
  const path = `individuals/${indId}`;
  try {
    const ref = doc(db, 'individuals', indId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        individualId: indId,
        ownerUid: uid,
        fullName: clampStr(profile.full_name, 80, 'Member'),
        relationLabel: clampStr(profile.relation_label, 40, 'Me'),
        ageGroup: profile.age_group,
        bloodGroup: profile.blood_group,
        rhFactor: profile.rh_factor,
        countryCode: profile.country_code,
        preferredCurrency: profile.preferred_currency,
        preferredLanguage: profile.preferred_language,
        unitsSystem: profile.units_system,
        conditions: (profile.conditions || []).slice(0, 10),
        currentRisk: profile.current_risk,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName: clampStr(profile.full_name, 80, 'Member'),
        relationLabel: clampStr(profile.relation_label, 40, 'Me'),
        ageGroup: profile.age_group,
        bloodGroup: profile.blood_group,
        rhFactor: profile.rh_factor,
        countryCode: profile.country_code,
        preferredCurrency: profile.preferred_currency,
        preferredLanguage: profile.preferred_language,
        unitsSystem: profile.units_system,
        conditions: (profile.conditions || []).slice(0, 10),
        currentRisk: profile.current_risk,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadSubcollectionsFromFirestore(
  uidRaw: string,
  individualIdRaw: string
): Promise<{
  readings: BiometricReading[];
  diet_logs: DietLog[];
  medicines: MedicineItem[];
  health_skills: UserHealthSkill[];
  whatsapp_contacts: WhatsAppContact[];
  whatsapp_activities: WhatsAppActivity[];
}> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(individualIdRaw);

  const fetchOwned = async <T,>(sub: string, mapper: (id: string, d: Record<string, unknown>) => T): Promise<T[]> => {
    const path = `individuals/${indId}/${sub}`;
    try {
      const q = query(collection(db, 'individuals', indId, sub), where('ownerUid', '==', uid));
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => mapper(docSnap.id, docSnap.data() as Record<string, unknown>));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [readings, diet_logs, medicines, health_skills, whatsapp_contacts, whatsapp_activities] = await Promise.all([
    fetchOwned('readings', (id, d) => ({
      reading_id: String(d.readingId || id),
      device_id: String(d.deviceId || 'dev-wearable'),
      individual_id: String(d.individualId || indId),
      metric: d.metric as BiometricReading['metric'],
      value_numeric: Number(d.valueNumeric || 0),
      value_secondary: d.valueSecondary !== undefined ? Number(d.valueSecondary) : undefined,
      unit: String(d.unit || ''),
      recorded_at: String(d.recordedAt || new Date().toISOString()),
      notes: d.notes ? String(d.notes) : undefined,
    })),
    fetchOwned('dietLogs', (id, d) => ({
      diet_log_id: String(d.dietLogId || id),
      individual_id: String(d.individualId || indId),
      log_date: String(d.logDate || new Date().toISOString().slice(0, 10)),
      sugar_g: Number(d.sugarG || 0),
      salt_g: Number(d.saltG || 0),
      water_ml: Number(d.waterMl || 0),
      meal_note: d.mealNote ? String(d.mealNote) : undefined,
      created_at: new Date().toISOString(),
    })),
    fetchOwned('medicines', (id, d) => ({
      medicine_id: String(d.medicineId || id),
      individual_id: String(d.individualId || indId),
      name: String(d.name || ''),
      dose: String(d.dose || ''),
      schedule_time: String(d.scheduleTime || '08:00'),
      frequency: String(d.frequency || 'Daily'),
      today_status: (d.todayStatus || 'pending') as MedicineItem['today_status'],
    })),
    fetchOwned('healthSkills', (id, d) => ({
      id: String(d.skillId || id),
      individual_id: String(d.individualId || indId),
      skill_id: String(d.skillId || id),
      skill_name: String(d.skillName || ''),
      health_domain: d.healthDomain as UserHealthSkill['health_domain'],
      mastery_level: Number(d.masteryLevel || 1) as UserHealthSkill['mastery_level'],
      target_frequency: d.targetFrequency ? String(d.targetFrequency) : undefined,
      care_notes: d.careNotes ? String(d.careNotes) : undefined,
      updated_at: new Date().toISOString(),
    })),
    fetchOwned('whatsappContacts', (id, d) => ({
      wa_contact_id: String(d.waContactId || id),
      individual_id: String(d.individualId || indId),
      category: d.category as WhatsAppContact['category'],
      name: String(d.name || ''),
      role_or_store: String(d.roleOrStore || ''),
      whatsapp_phone: String(d.whatsappPhone || ''),
      connected: Boolean(d.connected),
      auto_alerts: Boolean(d.autoAlerts),
      last_active_at: new Date().toISOString(),
    })),
    fetchOwned('whatsappActivities', (id, d) => ({
      activity_id: String(d.activityId || id),
      individual_id: String(d.individualId || indId),
      contact_id: String(d.contactId || ''),
      contact_name: String(d.contactName || ''),
      category: d.category as WhatsAppActivity['category'],
      action_type: d.actionType as WhatsAppActivity['action_type'],
      summary: String(d.summary || ''),
      message_body: String(d.messageBody || ''),
      whatsapp_url: '',
      status: (d.status || 'logged') as WhatsAppActivity['status'],
      created_at: new Date().toISOString(),
    })),
  ]);

  readings.sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  return { readings, diet_logs, medicines, health_skills, whatsapp_contacts, whatsapp_activities };
}

export async function persistReadingToFirestore(uidRaw: string, reading: BiometricReading): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(reading.individual_id);
  const readingId = sanitizeId(reading.reading_id);
  const path = `individuals/${indId}/readings/${readingId}`;
  try {
    const payload: Record<string, unknown> = {
      readingId,
      individualId: indId,
      ownerUid: uid,
      deviceId: sanitizeId(reading.device_id || 'dev-wearable'),
      metric: reading.metric,
      valueNumeric: Number(reading.value_numeric),
      unit: clampStr(reading.unit, 24, 'unit'),
      recordedAt: clampStr(reading.recorded_at, 64, new Date().toISOString()),
      createdAt: serverTimestamp(),
    };
    if (reading.value_secondary !== undefined) {
      payload.valueSecondary = Number(reading.value_secondary);
    }
    if (reading.notes) {
      payload.notes = clampStr(reading.notes, 240);
    }
    await setDoc(doc(db, 'individuals', indId, 'readings', readingId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistDietLogToFirestore(uidRaw: string, log: DietLog): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(log.individual_id);
  const dietLogId = sanitizeId(log.diet_log_id);
  const path = `individuals/${indId}/dietLogs/${dietLogId}`;
  try {
    const payload: Record<string, unknown> = {
      dietLogId,
      individualId: indId,
      ownerUid: uid,
      logDate: clampStr(log.log_date, 32, new Date().toISOString().slice(0, 10)),
      sugarG: Number(log.sugar_g),
      saltG: Number(log.salt_g),
      waterMl: Number(log.water_ml),
      createdAt: serverTimestamp(),
    };
    if (log.meal_note) {
      payload.mealNote = clampStr(log.meal_note, 240);
    }
    await setDoc(doc(db, 'individuals', indId, 'dietLogs', dietLogId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistMedicineToFirestore(
  uidRaw: string,
  individualIdRaw: string,
  med: MedicineItem
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(individualIdRaw);
  const medicineId = sanitizeId(med.medicine_id);
  const path = `individuals/${indId}/medicines/${medicineId}`;
  try {
    const ref = doc(db, 'individuals', indId, 'medicines', medicineId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        medicineId,
        individualId: indId,
        ownerUid: uid,
        name: clampStr(med.name, 80, 'Medication'),
        dose: clampStr(med.dose, 40, '1 tab'),
        scheduleTime: clampStr(med.schedule_time, 20, '08:00'),
        frequency: clampStr(med.frequency, 40, 'Daily'),
        todayStatus: med.today_status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        todayStatus: med.today_status,
        scheduleTime: clampStr(med.schedule_time, 20, '08:00'),
        dose: clampStr(med.dose, 40, '1 tab'),
        frequency: clampStr(med.frequency, 40, 'Daily'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistHealthSkillToFirestore(uidRaw: string, skill: UserHealthSkill): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(skill.individual_id);
  const skillId = sanitizeId(skill.id);
  const path = `individuals/${indId}/healthSkills/${skillId}`;
  try {
    const ref = doc(db, 'individuals', indId, 'healthSkills', skillId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        skillId,
        individualId: indId,
        ownerUid: uid,
        skillName: clampStr(skill.skill_name, 60, 'Daily Wellness'),
        healthDomain: skill.health_domain,
        masteryLevel: Math.min(5, Math.max(1, Math.round(skill.mastery_level))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (skill.target_frequency) payload.targetFrequency = clampStr(skill.target_frequency, 40);
      if (skill.care_notes) payload.careNotes = clampStr(skill.care_notes, 400);
      await setDoc(ref, payload);
    } else {
      const patch: Record<string, unknown> = {
        skillName: clampStr(skill.skill_name, 60, 'Daily Wellness'),
        healthDomain: skill.health_domain,
        masteryLevel: Math.min(5, Math.max(1, Math.round(skill.mastery_level))),
        updatedAt: serverTimestamp(),
      };
      if (skill.target_frequency !== undefined) patch.targetFrequency = clampStr(skill.target_frequency, 40);
      if (skill.care_notes !== undefined) patch.careNotes = clampStr(skill.care_notes, 400);
      await updateDoc(ref, patch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeHealthSkillFromFirestore(individualIdRaw: string, skillIdRaw: string): Promise<void> {
  const indId = sanitizeId(individualIdRaw);
  const skillId = sanitizeId(skillIdRaw);
  const path = `individuals/${indId}/healthSkills/${skillId}`;
  try {
    await deleteDoc(doc(db, 'individuals', indId, 'healthSkills', skillId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistWhatsAppContactToFirestore(uidRaw: string, contact: WhatsAppContact): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(contact.individual_id);
  const contactId = sanitizeId(contact.wa_contact_id);
  const path = `individuals/${indId}/whatsappContacts/${contactId}`;
  try {
    const ref = doc(db, 'individuals', indId, 'whatsappContacts', contactId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        waContactId: contactId,
        individualId: indId,
        ownerUid: uid,
        category: contact.category,
        name: clampStr(contact.name, 80, 'Contact'),
        roleOrStore: clampStr(contact.role_or_store, 80, 'Care Partner'),
        whatsappPhone: clampStr(contact.whatsapp_phone, 24, '+6590000000'),
        connected: Boolean(contact.connected),
        autoAlerts: Boolean(contact.auto_alerts),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        connected: Boolean(contact.connected),
        autoAlerts: Boolean(contact.auto_alerts),
        whatsappPhone: clampStr(contact.whatsapp_phone, 24, '+6590000000'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeWhatsAppContactFromFirestore(individualIdRaw: string, contactIdRaw: string): Promise<void> {
  const indId = sanitizeId(individualIdRaw);
  const contactId = sanitizeId(contactIdRaw);
  const path = `individuals/${indId}/whatsappContacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'individuals', indId, 'whatsappContacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistWhatsAppActivityToFirestore(uidRaw: string, activity: WhatsAppActivity): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const indId = sanitizeId(activity.individual_id);
  const activityId = sanitizeId(activity.activity_id);
  const path = `individuals/${indId}/whatsappActivities/${activityId}`;
  try {
    await setDoc(doc(db, 'individuals', indId, 'whatsappActivities', activityId), {
      activityId,
      individualId: indId,
      ownerUid: uid,
      contactId: sanitizeId(activity.contact_id),
      contactName: clampStr(activity.contact_name, 80, 'Contact'),
      category: activity.category,
      actionType: activity.action_type,
      summary: clampStr(activity.summary, 160, 'WhatsApp action'),
      messageBody: clampStr(activity.message_body, 1200, 'Care message'),
      status: activity.status,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const ensureMin2 = (val: string | undefined, max: number, fallback: string): string => {
  const s = clampStr(val, max, fallback);
  return s.length >= 2 ? s : fallback;
};

export async function persistCarePartnerToFirestore(
  uidRaw: string,
  partner: AssociatedPartner,
  countryCode: 'SG' | 'US' | 'GB' | 'IN' | 'AU' = 'SG'
): Promise<void> {
  const uid = sanitizeId(uidRaw);
  const partnerId = sanitizeId(partner.id || `cp-${uid}`, `cp-${uid}`);
  const path = `carePartners/${partnerId}`;
  try {
    const ref = doc(db, 'carePartners', partnerId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        partnerId,
        ownerUid: uid,
        partnerRole: partner.role,
        displayName: ensureMin2(partner.name, 80, 'Care Partner'),
        specialtyOrDepartment: ensureMin2(partner.specialty_or_department, 80, 'General Practice'),
        institutionName: ensureMin2(partner.institution_name, 120, 'eRejuvinate Partner Clinic'),
        countryCode,
        verificationStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: ensureMin2(partner.name, 80, 'Care Partner'),
        specialtyOrDepartment: ensureMin2(partner.specialty_or_department, 80, 'General Practice'),
        institutionName: ensureMin2(partner.institution_name, 120, 'eRejuvinate Partner Clinic'),
        countryCode,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCarePartnersFromFirestore(uidRaw: string): Promise<AssociatedPartner[]> {
  const uid = sanitizeId(uidRaw);
  const path = 'carePartners';
  try {
    const q = query(collection(db, 'carePartners'), where('ownerUid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: String(d.partnerId || docSnap.id),
        role: (d.partnerRole === 'institution_admin' ? 'institution_admin' : 'doctor') as AssociatedPartner['role'],
        name: String(d.displayName || 'Care Partner'),
        specialty_or_department: String(d.specialtyOrDepartment || 'General Practice'),
        institution_name: String(d.institutionName || 'eRejuvinate Partner Clinic'),
        verification_status: (d.verificationStatus || 'pending') as AssociatedPartner['verification_status'],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
