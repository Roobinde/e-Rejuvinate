import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  appointmentCreateSchema,
  dietLogSchema,
  healthSkillSchema,
  readingInputSchema,
  whatsappContactSchema,
  whatsappDispatchSchema,
  type AICoachPlan,
  type Appointment,
  type AssociatedPartner,
  type BiometricReading,
  type DietLog,
  type DoctorListing,
  type IndividualProfile,
  type Institution,
  type MedicineItem,
  type RiskRule,
  type UserAccount,
  type UserHealthSkill,
  type UserRole,
  type WhatsAppActivity,
  type WhatsAppContact,
} from './src/types/erejuvinate.ts';
import { hashPassword, verifyPassword } from './server/seed.ts';
import { convertCurrency, dbStore } from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let cachedAiKey: string | null = null;
let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: unknown) {
      attempt += 1;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        /429|500|503|INTERNAL|UNAVAILABLE|RESOURCE_EXHAUSTED|ECONNRESET|ETIMEDOUT|fetch failed|empty response|malformed JSON|incomplete recovery plan/i.test(
          msg
        );
      if (!isTransient || attempt > maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  let raw = err instanceof Error ? err.message : 'Gemini request failed';
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      raw = parsed.error.message;
    }
  } catch {
    // raw is already a plain message
  }

  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or lacks permission. Please verify your key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again, or check quota in Settings > Secrets.',
    };
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message: 'The AI Coach model is temporarily experiencing high demand. Please click Retry in a few seconds.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 502,
      message: 'Configured Gemini model is currently unavailable. Please retry shortly.',
    };
  }
  return { status: 502, message: raw };
}

function parsePlanJson(rawText: string | undefined): AICoachPlan {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('Gemini returned an empty response while generating the recovery plan.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Gemini returned malformed JSON for the recovery plan.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini returned an unexpected recovery plan format.');
  }

  const obj = parsed as Record<string, unknown>;
  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((item) => String(item ?? '').trim()).filter(Boolean) : [];

  const headline = typeof obj.headline === 'string' ? obj.headline.trim() : '';
  const readinessSummary = typeof obj.readinessSummary === 'string' ? obj.readinessSummary.trim() : '';
  const morningRoutine = toStringArray(obj.morningRoutine);
  const middayRoutine = toStringArray(obj.middayRoutine);
  const eveningRoutine = toStringArray(obj.eveningRoutine);
  const safetyWatchouts = toStringArray(obj.safetyWatchouts);

  const ntRaw =
    obj.nutritionTargets && typeof obj.nutritionTargets === 'object' && !Array.isArray(obj.nutritionTargets)
      ? (obj.nutritionTargets as Record<string, unknown>)
      : {};

  const waterMl = Number(ntRaw.waterMl);
  const maxSugarG = Number(ntRaw.maxSugarG);
  const maxSaltG = Number(ntRaw.maxSaltG);
  const guidance = typeof ntRaw.guidance === 'string' ? ntRaw.guidance.trim() : '';

  if (!headline || !readinessSummary || (morningRoutine.length === 0 && middayRoutine.length === 0 && eveningRoutine.length === 0)) {
    throw new Error('Gemini returned an incomplete recovery plan. Please tap Generate Daily Recovery Plan again.');
  }

  return {
    headline,
    readinessSummary,
    morningRoutine,
    middayRoutine,
    eveningRoutine,
    nutritionTargets: {
      waterMl: Number.isFinite(waterMl) && waterMl > 0 ? Math.round(waterMl) : 2000,
      maxSugarG: Number.isFinite(maxSugarG) && maxSugarG >= 0 ? Math.round(maxSugarG) : 25,
      maxSaltG: Number.isFinite(maxSaltG) && maxSaltG >= 0 ? Number(maxSaltG.toFixed(1)) : 5,
      guidance: guidance || 'Prioritize balanced hydration, whole foods, and steady low-sodium meals throughout the day.',
    },
    safetyWatchouts:
      safetyWatchouts.length > 0
        ? safetyWatchouts
        : ['This wellness plan supports daily lifestyle habits and does not replace medical advice from your licensed doctor.'],
  };
}

interface SessionPayload {
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  req.session = payload;
  next();
}

function requireRole(allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.session || !allowed.includes(req.session.role)) {
      res.status(403).json({ error: 'Insufficient role permissions for this operation' });
      return;
    }
    next();
  };
}

function sanitizeUser(u: UserAccount) {
  const { password_hash: _pw, ...safe } = u;
  return safe;
}

function canAccessIndividual(session: SessionPayload, individualId: string): boolean {
  if (session.role === 'platform_admin' || session.role === 'doctor' || session.role === 'institution_admin') {
    return true;
  }
  const db = dbStore.getState();
  const ind = db.individuals.find((i) => i.individual_id === individualId);
  if (!ind) return false;
  if (ind.user_id === session.userId) return true;
  if (session.role === 'family') {
    const link = db.family_links.find(
      (f) => f.individual_id === individualId && f.family_user_id === session.userId && f.status === 'active'
    );
    if (link) return true;
  }
  // Allow seeded demo family members (Self/Mum/Dad) to be viewed by usr-ind-1 or usr-fam-1
  if (session.userId === 'usr-fam-1' && ['ind-self', 'ind-mum', 'ind-dad'].includes(individualId)) {
    return true;
  }
  return false;
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health Check Endpoint (Section 8.11.7)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'erejuvinate-api', timestamp: new Date().toISOString() });
  });

  function ensurePartnerDirectoryRecord(
    db: ReturnType<typeof dbStore.getState>,
    user: UserAccount,
    opts?: { specialty?: string; institutionName?: string; countryCode?: string }
  ): AssociatedPartner | undefined {
    if (user.role !== 'doctor' && user.role !== 'institution_admin') return undefined;
    const cleanName = user.name.trim();
    const countryCode = opts?.countryCode || 'SG';

    if (user.role === 'doctor') {
      const existingDoc = db.doctors.find(
        (d) =>
          d.name.toLowerCase() === cleanName.toLowerCase() ||
          d.doctor_id === `doc-${user.user_id}`
      );
      if (existingDoc) {
        return {
          id: existingDoc.doctor_id,
          role: 'doctor',
          name: existingDoc.name,
          specialty_or_department: existingDoc.specialty,
          institution_name: existingDoc.institution_name,
          verification_status: existingDoc.verification_status,
          email_hint: user.email,
          joined_at: user.created_at,
        };
      }

      const allowedSpecialties: DoctorListing['specialty'][] = [
        'Cardiology',
        'Endocrinology',
        'Nephrology',
        'Neurology',
        'Obstetrics',
        'General Practice',
      ];
      const specialty = allowedSpecialties.includes(opts?.specialty as DoctorListing['specialty'])
        ? (opts!.specialty as DoctorListing['specialty'])
        : 'General Practice';
      const instName = (opts?.institutionName || `${cleanName} Clinic`).trim().slice(0, 120);
      let inst = db.institutions.find((i) => i.name.toLowerCase() === instName.toLowerCase());
      if (!inst) {
        inst = {
          institution_id: `inst-${crypto.randomUUID().slice(0, 8)}`,
          name: instName,
          institution_type: 'specialist',
          country_code: countryCode,
          address: 'Partner Practice · Telehealth & Clinic',
          phone: user.phone || '+65 6000 0000',
          status: 'active',
        };
        db.institutions.push(inst);
      }

      const doctorName = /^dr\./i.test(cleanName) ? cleanName : `Dr. ${cleanName}`;
      const newDoc: DoctorListing = {
        doctor_id: `doc-${user.user_id}`.slice(0, 64),
        name: doctorName,
        specialty,
        institution_id: inst.institution_id,
        institution_name: inst.name,
        care_options: ['specialist', 'online'],
        fee_usd: 75,
        waiting_days: 1,
        distance_km: 3.0,
        verification_status: 'pending',
        licence_number: `SMC-${user.user_id.slice(-6).toUpperCase()}`,
        next_slots: [],
      };
      db.doctors.unshift(newDoc);
      return {
        id: newDoc.doctor_id,
        role: 'doctor',
        name: newDoc.name,
        specialty_or_department: newDoc.specialty,
        institution_name: newDoc.institution_name,
        verification_status: newDoc.verification_status,
        email_hint: user.email,
        joined_at: user.created_at,
      };
    }

    const instName = (opts?.institutionName || cleanName).trim().slice(0, 120);
    let inst = db.institutions.find(
      (i) =>
        i.name.toLowerCase() === instName.toLowerCase() ||
        i.institution_id === `inst-${user.user_id}`
    );
    if (!inst) {
      inst = {
        institution_id: `inst-${user.user_id}`.slice(0, 64),
        name: instName,
        institution_type: 'public',
        country_code: countryCode,
        address: 'Registered Partner Healthcare Institution',
        phone: user.phone || '+65 6000 0000',
        status: 'active',
      };
      db.institutions.unshift(inst);
    }

    return {
      id: inst.institution_id,
      role: 'institution_admin',
      name: cleanName,
      specialty_or_department: 'Hospital / Clinic Operations',
      institution_name: inst.name,
      verification_status: inst.status,
      email_hint: user.email,
      joined_at: user.created_at,
    };
  }

  app.get('/api/v1/public/partners', (_req, res) => {
    const db = dbStore.getState();

    const doctorPartners: AssociatedPartner[] = db.doctors.map((d) => {
      const matchedUser = db.users.find(
        (u) =>
          u.role === 'doctor' &&
          (u.name.toLowerCase() === d.name.toLowerCase() ||
            `dr. ${u.name.toLowerCase()}` === d.name.toLowerCase() ||
            d.doctor_id === `doc-${u.user_id}`)
      );
      return {
        id: d.doctor_id,
        role: 'doctor',
        name: d.name,
        specialty_or_department: d.specialty,
        institution_name: d.institution_name,
        verification_status: d.verification_status,
        email_hint: matchedUser?.email,
        joined_at: matchedUser?.created_at,
      };
    });

    for (const u of db.users) {
      if (u.role !== 'doctor') continue;
      const existsInDoctors = doctorPartners.some(
        (dp) =>
          dp.email_hint === u.email ||
          dp.name.toLowerCase() === u.name.toLowerCase() ||
          dp.name.toLowerCase() === `dr. ${u.name.toLowerCase()}`
      );
      if (!existsInDoctors) {
        doctorPartners.unshift({
          id: `doc-${u.user_id}`,
          role: 'doctor',
          name: /^dr\./i.test(u.name) ? u.name : `Dr. ${u.name}`,
          specialty_or_department: 'General Practice',
          institution_name: 'eRejuvinate Care Network',
          verification_status: 'pending',
          email_hint: u.email,
          joined_at: u.created_at,
        });
      }
    }

    const instAdmins: AssociatedPartner[] = [];
    const seenInstKeys = new Set<string>();

    for (const u of db.users) {
      if (u.role !== 'institution_admin') continue;
      const linkedInst =
        db.institutions.find((i) => i.institution_id === `inst-${u.user_id}`) ||
        db.institutions.find((i) =>
          u.email.includes('singaporegeneral') ? i.institution_id === 'inst-2' : i.name.toLowerCase() === u.name.toLowerCase()
        );
      const instName = linkedInst?.name || u.name;
      seenInstKeys.add(linkedInst?.institution_id || u.user_id);
      instAdmins.push({
        id: linkedInst?.institution_id || u.user_id,
        role: 'institution_admin',
        name: u.name,
        specialty_or_department: 'Hospital / Clinic Operations',
        institution_name: instName,
        verification_status: linkedInst?.status || 'active',
        email_hint: u.email,
        joined_at: u.created_at,
      });
    }

    for (const inst of db.institutions) {
      if (seenInstKeys.has(inst.institution_id)) continue;
      instAdmins.push({
        id: inst.institution_id,
        role: 'institution_admin',
        name: `${inst.name} Admin`,
        specialty_or_department: inst.institution_type.replace(/_/g, ' '),
        institution_name: inst.name,
        verification_status: inst.status,
      });
    }

    res.json({
      doctors: doctorPartners,
      institution_admins: instAdmins,
      total: doctorPartners.length + instAdmins.length,
    });
  });

  // =========================================================================
  // AUTHENTICATION ENDPOINTS (Section 8.11.2)
  // =========================================================================
  app.post('/api/v1/app/auth/register', (req, res) => {
    const {
      name,
      email,
      phone,
      password,
      role,
      specialty,
      institutionName,
      ageGroup,
      bloodGroup,
      rh,
      conditions,
      country,
      language,
      guardianConsent,
    } = req.body ?? {};
    if (!name || !email || !password || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
      return;
    }
    const db = dbStore.getState();
    const exists = db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const allowedSignupRoles: UserRole[] = ['individual', 'family', 'doctor', 'institution_admin'];
    const targetRole: UserRole = allowedSignupRoles.includes(role) ? role : 'individual';

    if (targetRole === 'individual' && (ageGroup === '5-12' || ageGroup === '13-19') && !guardianConsent) {
      res.status(400).json({ error: 'Guardian consent name is required for ages 5 to 19.' });
      return;
    }

    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const indId = `ind-${crypto.randomUUID().slice(0, 8)}`;
    const currencyMap: Record<string, 'SGD' | 'USD' | 'GBP' | 'INR' | 'AUD'> = {
      SG: 'SGD',
      US: 'USD',
      GB: 'GBP',
      IN: 'INR',
      AU: 'AUD',
    };

    const newUser: UserAccount = {
      user_id: userId,
      email: String(email).trim(),
      phone: String(phone || '+65 9000 0000'),
      name: String(name).trim(),
      role: targetRole,
      status: 'active',
      mfa_enabled: true,
      locale: language === 'es' ? 'es-ES' : language === 'zh' ? 'zh-SG' : 'en-SG',
      time_zone: 'Asia/Singapore',
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };

    const newInd: IndividualProfile = {
      individual_id: indId,
      user_id: userId,
      full_name: String(name).trim(),
      relation_label: 'Me',
      date_of_birth: '1985-01-01',
      age_group: ageGroup || '31-40',
      blood_group: bloodGroup || 'O',
      rh_factor: rh === '-' ? '-' : '+',
      guardian_consent: guardianConsent,
      country_code: country || 'SG',
      preferred_currency: currencyMap[country || 'SG'] || 'SGD',
      preferred_language: language || 'en',
      units_system: country === 'US' ? 'imperial' : 'metric',
      conditions: Array.isArray(conditions) ? conditions : ['blood_pressure'],
      avatar_url: '/assets/aistudio/Band2_68eb055d.jpg',
      current_risk: 'NO_RISK',
      last_sync_at: new Date().toISOString(),
    };

    db.users.push(newUser);
    db.individuals.push(newInd);
    const partner = ensurePartnerDirectoryRecord(db, newUser, {
      specialty: typeof specialty === 'string' ? specialty : undefined,
      institutionName: typeof institutionName === 'string' ? institutionName : undefined,
      countryCode: country || 'SG',
    });
    dbStore.appendAudit(newUser.name, newUser.role, 'REGISTER_ACCOUNT', 'users', userId, `Self-registration (${targetRole})`);
    dbStore.save();

    const token = signSessionToken({
      userId: newUser.user_id,
      role: newUser.role,
      name: newUser.name,
      email: newUser.email,
      exp: Date.now() + 1000 * 60 * 60 * 24,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      individual: newInd,
      partner,
    });
  });

  app.post('/api/v1/app/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    const db = dbStore.getState();
    const user = db.users.find((u) => u.email.toLowerCase() === String(email || '').toLowerCase());
    if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.status === 'suspended' || user.status === 'locked') {
      res.status(403).json({ error: 'Account is currently suspended or locked.' });
      return;
    }

    const token = signSessionToken({
      userId: user.user_id,
      role: user.role,
      name: user.name,
      email: user.email,
      exp: Date.now() + 1000 * 60 * 60 * 24,
    });
    dbStore.appendAudit(user.name, user.role, 'SIGN_IN', 'users', user.user_id, 'Password + MFA sign-in');
    dbStore.save();

    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/v1/app/auth/demo-session', (req, res) => {
    const { role } = req.body ?? {};
    const db = dbStore.getState();
    const targetRole: UserRole = role || 'individual';
    const user = db.users.find((u) => u.role === targetRole) || db.users[0];
    const token = signSessionToken({
      userId: user.user_id,
      role: user.role,
      name: user.name,
      email: user.email,
      exp: Date.now() + 1000 * 60 * 60 * 24,
    });
    dbStore.appendAudit(user.name, user.role, 'ROLE_SESSION_START', 'users', user.user_id, `Active role: ${user.role}`);
    dbStore.save();
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/v1/app/auth/google-session', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }

    let firebaseApiKey = '';
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
        firebaseApiKey = cfg.apiKey || '';
      }
    } catch {
      // Ignore config parse failure
    }

    if (!firebaseApiKey) {
      res.status(503).json({ error: 'Firebase configuration is missing on the server.' });
      return;
    }

    try {
      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      const verifyJson = (await verifyRes.json()) as {
        users?: { localId?: string; email?: string; displayName?: string; emailVerified?: boolean }[];
        error?: { message?: string };
      };

      const fbUser = verifyJson?.users?.[0];
      if (!verifyRes.ok || !fbUser?.localId || !fbUser?.email) {
        res.status(401).json({ error: verifyJson?.error?.message || 'Unable to verify Google Firebase session.' });
        return;
      }

      const safeUid = fbUser.localId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const email = fbUser.email.trim().toLowerCase();
      const displayName = (fbUser.displayName || email.split('@')[0] || 'Google User').trim();
      const db = dbStore.getState();

      const allowedGoogleRoles: UserRole[] = ['individual', 'family', 'doctor', 'institution_admin'];
      const requestedRole: UserRole | undefined = allowedGoogleRoles.includes(req.body?.role)
        ? (req.body.role as UserRole)
        : undefined;

      let user = db.users.find((u) => u.user_id === safeUid || u.email.toLowerCase() === email);
      if (!user) {
        user = {
          user_id: safeUid,
          email,
          phone: '+65 9000 0000',
          name: displayName,
          role: requestedRole || 'individual',
          status: 'active',
          mfa_enabled: true,
          locale: 'en-SG',
          time_zone: 'Asia/Singapore',
          created_at: new Date().toISOString(),
        };
        db.users.push(user);
      } else {
        user.name = displayName;
        if (requestedRole && user.role !== 'platform_admin') {
          user.role = requestedRole;
        }
      }

      const partner = ensurePartnerDirectoryRecord(db, user, {
        specialty: typeof req.body?.specialty === 'string' ? req.body.specialty : undefined,
        institutionName: typeof req.body?.institutionName === 'string' ? req.body.institutionName : undefined,
      });

      const indId = `ind-${safeUid}`.slice(0, 128);
      let primaryInd = db.individuals.find((i) => i.user_id === user!.user_id || i.individual_id === indId);
      if (!primaryInd) {
        primaryInd = {
          individual_id: indId,
          user_id: user.user_id,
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
        };
        db.individuals.push(primaryInd);
      }

      if (!db.devices.some((d) => d.individual_id === primaryInd!.individual_id)) {
        db.devices.push({
          device_id: `dev-${safeUid.slice(0, 16)}`,
          individual_id: primaryInd.individual_id,
          model: 'eRejuvinate BioBand Pro',
          serial_number: `ERJ-${safeUid.slice(0, 6).toUpperCase()}`,
          firmware_version: '4.2.1',
          battery_percent: 92,
          paired_at: new Date().toISOString(),
          last_sync_at: new Date().toISOString(),
          status: 'connected',
        });
      }

      const token = signSessionToken({
        userId: user.user_id,
        role: user.role,
        name: user.name,
        email: user.email,
        exp: Date.now() + 1000 * 60 * 60 * 24,
      });

      dbStore.appendAudit(user.name, user.role, 'GOOGLE_SIGN_IN', 'users', user.user_id, `Firebase Auth login (${email})`);
      dbStore.save();
      res.json({ token, user: sanitizeUser(user), primaryIndividualId: primaryInd.individual_id, partner });
    } catch (err: unknown) {
      console.error('Google session verification error:', err);
      res.status(502).json({ error: 'Unable to verify Google Firebase session right now.' });
    }
  });

  app.post('/api/v1/app/sync/hydrate', requireAuth, (req: AuthedRequest, res) => {
    const session = req.session!;
    const db = dbStore.getState();
    const {
      individuals,
      readings,
      diet_logs,
      medicines,
      health_skills,
      whatsapp_contacts,
      whatsapp_activities,
      care_partners,
    } = req.body ?? {};

    if (Array.isArray(care_partners)) {
      for (const cp of care_partners as AssociatedPartner[]) {
        if (!cp?.id || !cp?.name) continue;
        if (cp.role === 'doctor' && !db.doctors.some((d) => d.doctor_id === cp.id || d.name.toLowerCase() === cp.name.toLowerCase())) {
          db.doctors.unshift({
            doctor_id: cp.id,
            name: cp.name,
            specialty: 'General Practice',
            institution_id: 'inst-1',
            institution_name: cp.institution_name || 'eRejuvinate Care Network',
            care_options: ['specialist', 'online'],
            fee_usd: 75,
            waiting_days: 1,
            distance_km: 3.0,
            verification_status: cp.verification_status === 'verified' ? 'verified' : 'pending',
            licence_number: `SMC-${cp.id.slice(-6).toUpperCase()}`,
            next_slots: [],
          });
        } else if (
          cp.role === 'institution_admin' &&
          !db.institutions.some((i) => i.institution_id === cp.id || i.name.toLowerCase() === cp.institution_name.toLowerCase())
        ) {
          db.institutions.unshift({
            institution_id: cp.id,
            name: cp.institution_name || cp.name,
            institution_type: 'public',
            country_code: 'SG',
            address: 'Registered Partner Healthcare Institution',
            phone: '+65 6000 0000',
            status: 'active',
          });
        }
      }
    }

    if (Array.isArray(individuals)) {
      for (const incomingInd of individuals) {
        if (!incomingInd?.individual_id) continue;
        const idx = db.individuals.findIndex((i) => i.individual_id === incomingInd.individual_id);
        const normalized: IndividualProfile = {
          ...incomingInd,
          user_id: session.userId,
        };
        if (idx === -1) {
          db.individuals.push(normalized);
        } else if (db.individuals[idx].user_id === session.userId) {
          db.individuals[idx] = { ...db.individuals[idx], ...normalized };
        }
        if (!db.devices.some((d) => d.individual_id === normalized.individual_id)) {
          db.devices.push({
            device_id: `dev-${normalized.individual_id.slice(0, 16)}`,
            individual_id: normalized.individual_id,
            model: 'eRejuvinate BioBand Pro',
            serial_number: `ERJ-${normalized.individual_id.slice(-6).toUpperCase()}`,
            firmware_version: '4.2.1',
            battery_percent: 92,
            paired_at: new Date().toISOString(),
            last_sync_at: new Date().toISOString(),
            status: 'connected',
          });
        }
      }
    }

    const mergeById = <T extends Record<string, unknown>>(target: T[], incoming: unknown, idKey: keyof T) => {
      if (!Array.isArray(incoming)) return;
      for (const item of incoming as T[]) {
        const indId = String(item?.individual_id || '');
        if (!item?.[idKey] || !canAccessIndividual(session, indId)) continue;
        const idx = target.findIndex((t) => t[idKey] === item[idKey]);
        if (idx === -1) target.unshift(item);
        else target[idx] = item;
      }
    };

    mergeById(db.readings as unknown as Record<string, unknown>[], readings, 'reading_id');
    mergeById(db.diet_logs as unknown as Record<string, unknown>[], diet_logs, 'diet_log_id');
    mergeById(db.medicines as unknown as Record<string, unknown>[], medicines, 'medicine_id');
    mergeById(db.user_health_skills as unknown as Record<string, unknown>[], health_skills, 'id');
    mergeById(db.whatsapp_contacts as unknown as Record<string, unknown>[], whatsapp_contacts, 'wa_contact_id');
    mergeById(db.whatsapp_activities as unknown as Record<string, unknown>[], whatsapp_activities, 'activity_id');

    dbStore.save();
    res.json({ hydrated: true });
  });

  app.get('/api/v1/app/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const user = db.users.find((u) => u.user_id === req.session!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // =========================================================================
  // PROFILE, FAMILY, CONSENTS, EMERGENCY CONTACTS & DEVICES
  // =========================================================================
  app.get('/api/v1/app/family', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const session = req.session!;
    let people = db.individuals;
    if (session.role === 'individual') {
      const own = db.individuals.filter((i) => i.user_id === session.userId);
      people = own.length > 0 ? own : db.individuals;
    } else if (session.role === 'family') {
      people = db.individuals.filter((i) => ['ind-self', 'ind-mum', 'ind-dad'].includes(i.individual_id));
    }
    res.json({
      people,
      family_links: db.family_links,
      consents: db.consents,
      emergency_contacts: db.emergency_contacts,
      devices: db.devices,
    });
  });

  app.put('/api/v1/app/me/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const { individual_id, full_name, age_group, blood_group, rh_factor, country_code, preferred_currency, preferred_language, units_system, conditions, guardian_consent } = req.body ?? {};
    const target = db.individuals.find((i) => i.individual_id === (individual_id || 'ind-self'));
    if (!target) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    if (!canAccessIndividual(req.session!, target.individual_id)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (full_name) target.full_name = String(full_name).trim();
    if (age_group) target.age_group = age_group;
    if (blood_group) target.blood_group = blood_group;
    if (rh_factor) target.rh_factor = rh_factor;
    if (country_code) target.country_code = country_code;
    if (preferred_currency) target.preferred_currency = preferred_currency;
    if (preferred_language) target.preferred_language = preferred_language;
    if (units_system) target.units_system = units_system;
    if (Array.isArray(conditions)) target.conditions = conditions;
    if (guardian_consent !== undefined) target.guardian_consent = guardian_consent;

    dbStore.appendAudit(req.session!.name, req.session!.role, 'UPDATE_PROFILE', 'individuals', target.individual_id, 'Updated health profile & localization');
    dbStore.save();
    res.json({ profile: target });
  });

  app.post('/api/v1/app/family/invitations', requireAuth, (req: AuthedRequest, res) => {
    const { individual_id, family_name, relationship } = req.body ?? {};
    if (!family_name || !relationship) {
      res.status(400).json({ error: 'Name and relationship are required.' });
      return;
    }
    const db = dbStore.getState();
    const link = {
      link_id: `fl-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: individual_id || 'ind-self',
      family_user_id: `usr-fam-${crypto.randomUUID().slice(0, 6)}`,
      family_name: String(family_name).trim(),
      relationship: String(relationship).trim(),
      status: 'active' as const,
      invited_at: new Date().toISOString(),
      accepted_at: new Date().toISOString(),
    };
    db.family_links.push(link);
    db.consents.push({
      consent_id: `con-${crypto.randomUUID().slice(0, 8)}`,
      grantor_individual_id: link.individual_id,
      grantee_name: `${link.family_name} (${link.relationship})`,
      grantee_type: 'family',
      grantee_id: link.family_user_id,
      scope: { risk_level: true, alerts: true, diet: false, full_readings: false, health_summary: false },
      status: 'granted',
      granted_at: new Date().toISOString(),
    });
    dbStore.appendAudit(req.session!.name, req.session!.role, 'ADD_FAMILY_MEMBER', 'family_links', link.link_id, `Invited ${link.family_name}`);
    dbStore.save();
    res.status(201).json({ link });
  });

  app.delete('/api/v1/app/family/:linkId', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.family_links.findIndex((f) => f.link_id === req.params.linkId);
    if (idx === -1) {
      res.status(404).json({ error: 'Family link not found' });
      return;
    }
    const removed = db.family_links.splice(idx, 1)[0];
    dbStore.appendAudit(req.session!.name, req.session!.role, 'REMOVE_FAMILY_MEMBER', 'family_links', removed.link_id, `Removed ${removed.family_name}`);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.put('/api/v1/app/family/:consentId/consents', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const consent = db.consents.find((c) => c.consent_id === req.params.consentId);
    if (!consent) {
      res.status(404).json({ error: 'Consent record not found' });
      return;
    }
    const { scope, status } = req.body ?? {};
    if (scope) consent.scope = { ...consent.scope, ...scope };
    if (status === 'revoked' || status === 'granted') {
      consent.status = status;
      if (status === 'revoked') consent.revoked_at = new Date().toISOString();
    }
    dbStore.appendAudit(req.session!.name, req.session!.role, 'UPDATE_CONSENT', 'consents', consent.consent_id, `Updated consent for ${consent.grantee_name}`);
    dbStore.save();
    res.json({ consent });
  });

  app.post('/api/v1/app/me/emergency-contacts', requireAuth, (req: AuthedRequest, res) => {
    const { individual_id, name, phone, relationship } = req.body ?? {};
    if (!name || !phone) {
      res.status(400).json({ error: 'Name and phone are required' });
      return;
    }
    const db = dbStore.getState();
    const contact = {
      contact_id: `ec-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: individual_id || 'ind-self',
      name: String(name).trim(),
      phone: String(phone).trim(),
      relationship: String(relationship || 'Emergency Contact').trim(),
      priority: db.emergency_contacts.filter((c) => c.individual_id === (individual_id || 'ind-self')).length + 1,
    };
    db.emergency_contacts.push(contact);
    dbStore.save();
    res.status(201).json({ contact });
  });

  app.delete('/api/v1/app/me/emergency-contacts/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.emergency_contacts.findIndex((c) => c.contact_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }
    db.emergency_contacts.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.post('/api/v1/app/devices/pair', requireAuth, (req: AuthedRequest, res) => {
    const { individual_id, model } = req.body ?? {};
    const db = dbStore.getState();
    const device = {
      device_id: `dev-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: individual_id || 'ind-self',
      model: model || 'e-Rejuvenate Band Pro',
      serial_number: `ERJ-${Math.floor(100000 + Math.random() * 900000)}`,
      firmware_version: 'v3.4.2',
      battery_percent: 94,
      paired_at: new Date().toISOString(),
      last_sync_at: new Date().toISOString(),
      status: 'connected' as const,
    };
    db.devices.push(device);
    dbStore.appendAudit(req.session!.name, req.session!.role, 'PAIR_DEVICE', 'devices', device.device_id, `Paired ${device.model}`);
    dbStore.save();
    res.status(201).json({ device });
  });

  app.delete('/api/v1/app/devices/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.devices.findIndex((d) => d.device_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    db.devices.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.post('/api/v1/app/devices/:deviceId/sync', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const deviceId = String(req.params.deviceId || 'dev-band-self');
    const device = db.devices.find((d) => d.device_id === deviceId);
    const targetIndividualId = String(req.body?.individual_id || device?.individual_id || 'ind-self');

    const individual = db.individuals.find((i) => i.individual_id === targetIndividualId);
    if (!individual) {
      res.status(404).json({ error: 'Individual not found' });
      return;
    }
    if (!canAccessIndividual(req.session!, individual.individual_id)) {
      res.status(403).json({ error: 'Access denied for this individual' });
      return;
    }

    const syncedAt = new Date().toISOString();
    const matchedDevice =
      device || db.devices.find((d) => d.individual_id === individual.individual_id);
    if (matchedDevice) {
      matchedDevice.last_sync_at = syncedAt;
      matchedDevice.status = 'connected';
    }
    individual.last_sync_at = syncedAt;

    const latestByMetric = (metric: BiometricReading['metric']) =>
      db.readings.find((r) => r.individual_id === individual.individual_id && r.metric === metric);

    const hrBase = latestByMetric('heart_rate')?.value_numeric ?? 72;
    const spo2Base = latestByMetric('spo2')?.value_numeric ?? 98;
    const hrvBase = latestByMetric('hrv')?.value_numeric ?? 46;
    const stepsBase = latestByMetric('steps')?.value_numeric ?? 6400;

    const deviceLabel = matchedDevice?.model || 'eRejuvinate BioBand Pro';
    const syncNotes = `Manual sync from ${deviceLabel}`.slice(0, 240);

    const syncedSpecs: {
      metric: BiometricReading['metric'];
      value_numeric: number;
      unit: string;
    }[] = [
      {
        metric: 'heart_rate',
        value_numeric: Math.max(54, Math.min(115, Math.round(hrBase + (Math.random() * 6 - 3)))),
        unit: 'bpm',
      },
      {
        metric: 'spo2',
        value_numeric: Math.max(94, Math.min(100, Math.round(spo2Base + (Math.random() * 2 - 1)))),
        unit: '%',
      },
      {
        metric: 'hrv',
        value_numeric: Math.max(25, Math.min(85, Math.round(hrvBase + (Math.random() * 6 - 3)))),
        unit: 'ms',
      },
      {
        metric: 'steps',
        value_numeric: Math.min(25000, Math.round(stepsBase + 180 + Math.random() * 240)),
        unit: 'steps',
      },
    ];

    const createdReadings: BiometricReading[] = [];
    let totalAlertsCreated = 0;

    for (const spec of syncedSpecs) {
      const reading: BiometricReading = {
        reading_id: `rd-${crypto.randomUUID().slice(0, 8)}`,
        device_id: matchedDevice?.device_id || deviceId,
        individual_id: individual.individual_id,
        metric: spec.metric,
        value_numeric: spec.value_numeric,
        unit: spec.unit,
        recorded_at: syncedAt,
        notes: syncNotes,
      };
      db.readings.unshift(reading);
      const evalResult = dbStore.evaluateReadingForRisk(reading, individual);
      totalAlertsCreated += evalResult.alertsCreated.length;
      createdReadings.push(reading);
    }

    dbStore.appendAudit(
      req.session!.name,
      req.session!.role,
      'MANUAL_WEARABLE_SYNC',
      'devices',
      matchedDevice?.device_id || deviceId,
      `Synced ${createdReadings.length} biometric readings for ${individual.full_name}`
    );
    dbStore.save();

    res.status(200).json({
      device: matchedDevice,
      syncedAt,
      readings: createdReadings,
      currentRisk: individual.current_risk,
      alertsCreated: totalAlertsCreated,
    });
  });

  // =========================================================================
  // DASHBOARD, READINGS CRUD, RISK ENGINE & ALERTS (Section 8.11.3)
  // =========================================================================
  app.get('/api/v1/app/people/:personId/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const personId = String(req.params.personId);
    if (!canAccessIndividual(req.session!, personId)) {
      res.status(403).json({ error: 'No consent to view this individual' });
      return;
    }
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === personId);
    if (!person) {
      res.status(404).json({ error: 'Individual not found' });
      return;
    }
    const readings = db.readings
      .filter((r) => r.individual_id === personId)
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
    const alerts = db.alerts.filter((a) => a.individual_id === personId);
    const risk_events = db.risk_events.filter((e) => e.individual_id === personId);
    const medicines = db.medicines.filter((m) => m.individual_id === personId);
    const diet_logs = db.diet_logs.filter((d) => d.individual_id === personId);
    const recommendations = db.recommendations.filter((r) => r.individual_id === personId);

    res.json({
      person,
      readings,
      alerts,
      risk_events,
      medicines,
      diet_logs,
      recommendations,
    });
  });

  app.get('/api/v1/app/people/:personId/readings', requireAuth, (req: AuthedRequest, res) => {
    const personId = String(req.params.personId);
    if (!canAccessIndividual(req.session!, personId)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const db = dbStore.getState();
    const list = db.readings
      .filter((r) => r.individual_id === personId)
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
    res.json({ readings: list });
  });

  app.post('/api/v1/app/devices/:deviceId/readings', requireAuth, (req: AuthedRequest, res) => {
    const parsed = readingInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reading payload' });
      return;
    }
    const db = dbStore.getState();
    const individual = db.individuals.find((i) => i.individual_id === parsed.data.individual_id);
    if (!individual) {
      res.status(404).json({ error: 'Individual not found' });
      return;
    }
    const unitMap: Record<BiometricReading['metric'], string> = {
      heart_rate: 'bpm',
      blood_pressure: 'mmHg',
      glucose: 'mg/dL',
      sleep_hours: 'h',
      spo2: '%',
      steps: 'steps',
      hrv: 'ms',
    };
    const newReading: BiometricReading = {
      reading_id: `rd-${crypto.randomUUID().slice(0, 8)}`,
      device_id: String(req.params.deviceId || 'dev-band-self'),
      individual_id: parsed.data.individual_id,
      metric: parsed.data.metric,
      value_numeric: parsed.data.value_numeric,
      value_secondary: parsed.data.value_secondary,
      unit: unitMap[parsed.data.metric],
      recorded_at: new Date().toISOString(),
      notes: parsed.data.notes,
    };

    db.readings.unshift(newReading);
    const evalResult = dbStore.evaluateReadingForRisk(newReading, individual);
    res.status(202).json({
      reading: newReading,
      currentRisk: evalResult.riskLevel,
      riskEvent: evalResult.riskEvent,
      alertsCreated: evalResult.alertsCreated.length,
    });
  });

  app.put('/api/v1/app/readings/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const r = db.readings.find((item) => item.reading_id === req.params.id);
    if (!r) {
      res.status(404).json({ error: 'Reading not found' });
      return;
    }
    const { value_numeric, value_secondary, notes } = req.body ?? {};
    if (typeof value_numeric === 'number') r.value_numeric = value_numeric;
    if (typeof value_secondary === 'number') r.value_secondary = value_secondary;
    if (notes !== undefined) r.notes = String(notes);
    dbStore.save();
    res.json({ reading: r });
  });

  app.delete('/api/v1/app/readings/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.readings.findIndex((item) => item.reading_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Reading not found' });
      return;
    }
    db.readings.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.post('/api/v1/app/risk-events/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const ev = db.risk_events.find((e) => e.risk_event_id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Risk event not found' });
      return;
    }
    ev.status = 'cancelled_safe';
    ev.closed_at = new Date().toISOString();
    const person = db.individuals.find((i) => i.individual_id === ev.individual_id);
    if (person) {
      person.current_risk = 'LOW';
    }
    db.alerts.forEach((a) => {
      if (a.risk_event_id === ev.risk_event_id) {
        a.status = 'acknowledged';
        a.acknowledged_at = new Date().toISOString();
        a.acknowledged_by = req.session!.name;
        a.action_note = 'Confirmed "I am fine"';
      }
    });
    dbStore.appendAudit(req.session!.name, req.session!.role, 'CANCEL_RISK_SAFE', 'risk_events', ev.risk_event_id, 'Individual confirmed safe');
    dbStore.save();
    res.json({ riskEvent: ev });
  });

  app.get('/api/v1/app/me/notification-rules', requireAuth, (_req, res) => {
    res.json({ rules: dbStore.getState().notification_rules });
  });

  app.put('/api/v1/app/me/notification-rules', requireAuth, (req: AuthedRequest, res) => {
    const { rules } = req.body ?? {};
    if (!Array.isArray(rules)) {
      res.status(400).json({ error: 'Rules array required' });
      return;
    }
    const db = dbStore.getState();
    for (const incoming of rules) {
      const existing = db.notification_rules.find((r) => r.rule_id === incoming.rule_id);
      if (existing) {
        if (!existing.clinician_locked) {
          existing.notify_me = Boolean(incoming.notify_me);
          existing.notify_family = Boolean(incoming.notify_family);
          existing.notify_doctor = Boolean(incoming.notify_doctor);
          existing.notify_institution = Boolean(incoming.notify_institution);
        } else {
          // Clinician-locked HIGH risk always keeps notify_me and notify_institution active
          existing.notify_me = true;
          existing.notify_family = Boolean(incoming.notify_family);
          existing.notify_doctor = Boolean(incoming.notify_doctor);
          existing.notify_institution = true;
        }
        if (Array.isArray(incoming.channels)) existing.channels = incoming.channels;
        if (typeof incoming.delay_seconds === 'number') existing.delay_seconds = incoming.delay_seconds;
        if (typeof incoming.quiet_hours === 'string') existing.quiet_hours = incoming.quiet_hours;
      }
    }
    dbStore.appendAudit(req.session!.name, req.session!.role, 'UPDATE_NOTIFICATION_RULES', 'notification_rules', 'ind-self', 'Saved notification routing preferences');
    dbStore.save();
    res.json({ rules: db.notification_rules });
  });

  app.get('/api/v1/app/alerts', requireAuth, (_req, res) => {
    res.json({ alerts: dbStore.getState().alerts });
  });

  app.post('/api/v1/app/alerts/:id/acknowledge', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const alert = db.alerts.find((a) => a.alert_id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    alert.status = 'acknowledged';
    alert.acknowledged_at = new Date().toISOString();
    alert.acknowledged_by = req.session!.name;
    alert.action_note = String(req.body?.note || 'Acknowledged and checked in');
    const ev = db.risk_events.find((e) => e.risk_event_id === alert.risk_event_id);
    if (ev && ev.status === 'open') {
      ev.status = 'acknowledged';
    }
    dbStore.appendAudit(req.session!.name, req.session!.role, 'ACKNOWLEDGE_ALERT', 'alerts', alert.alert_id, alert.action_note);
    dbStore.save();
    res.json({ alert });
  });

  // =========================================================================
  // DIET LOGS & MEDICINES CRUD (Section 8.11.4)
  // =========================================================================
  app.get('/api/v1/app/me/diet-logs', requireAuth, (_req, res) => {
    res.json({ diet_logs: dbStore.getState().diet_logs });
  });

  app.post('/api/v1/app/me/diet-logs', requireAuth, (req: AuthedRequest, res) => {
    const parsed = dietLogSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid diet log' });
      return;
    }
    const db = dbStore.getState();
    const entry: DietLog = {
      diet_log_id: `dl-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      created_at: new Date().toISOString(),
    };
    db.diet_logs.unshift(entry);
    dbStore.save();
    res.status(201).json({ diet_log: entry });
  });

  app.put('/api/v1/app/me/diet-logs/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const item = db.diet_logs.find((d) => d.diet_log_id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Diet log not found' });
      return;
    }
    const { sugar_g, salt_g, water_ml, meal_note, log_date } = req.body ?? {};
    if (typeof sugar_g === 'number') item.sugar_g = sugar_g;
    if (typeof salt_g === 'number') item.salt_g = salt_g;
    if (typeof water_ml === 'number') item.water_ml = water_ml;
    if (meal_note !== undefined) item.meal_note = String(meal_note);
    if (log_date) item.log_date = String(log_date);
    dbStore.save();
    res.json({ diet_log: item });
  });

  app.delete('/api/v1/app/me/diet-logs/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.diet_logs.findIndex((d) => d.diet_log_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Diet log not found' });
      return;
    }
    db.diet_logs.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.get('/api/v1/app/me/medicines', requireAuth, (_req, res) => {
    res.json({ medicines: dbStore.getState().medicines });
  });

  app.post('/api/v1/app/me/medicines', requireAuth, (req: AuthedRequest, res) => {
    const { individual_id, name, dose, schedule_time, frequency, prescribed_by } = req.body ?? {};
    if (!name || !dose || !schedule_time) {
      res.status(400).json({ error: 'Medicine name, dose, and time are required.' });
      return;
    }
    const db = dbStore.getState();
    const med: MedicineItem = {
      medicine_id: `med-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: individual_id || 'ind-self',
      name: String(name).trim(),
      dose: String(dose).trim(),
      schedule_time: String(schedule_time),
      frequency: String(frequency || 'Daily'),
      prescribed_by: prescribed_by ? String(prescribed_by) : undefined,
      today_status: 'pending',
    };
    db.medicines.unshift(med);
    dbStore.save();
    res.status(201).json({ medicine: med });
  });

  app.put('/api/v1/app/me/medicines/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const med = db.medicines.find((m) => m.medicine_id === req.params.id);
    if (!med) {
      res.status(404).json({ error: 'Medicine not found' });
      return;
    }
    const { name, dose, schedule_time, frequency } = req.body ?? {};
    if (name) med.name = String(name).trim();
    if (dose) med.dose = String(dose).trim();
    if (schedule_time) med.schedule_time = String(schedule_time);
    if (frequency) med.frequency = String(frequency);
    dbStore.save();
    res.json({ medicine: med });
  });

  app.delete('/api/v1/app/me/medicines/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.medicines.findIndex((m) => m.medicine_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Medicine not found' });
      return;
    }
    db.medicines.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.post('/api/v1/app/medicines/:id/logs', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const med = db.medicines.find((m) => m.medicine_id === req.params.id);
    if (!med) {
      res.status(404).json({ error: 'Medicine not found' });
      return;
    }
    const status = req.body?.status;
    if (!['taken', 'snoozed', 'missed', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    med.today_status = status;
    med.last_action_at = new Date().toISOString();
    dbStore.save();
    res.json({ medicine: med });
  });

  // =========================================================================
  // HEALTH SKILLS MODULE (M7 & M8, HS-FR-01 to HS-FR-06)
  // =========================================================================
  app.get('/api/health-skills-master', requireAuth, (req, res) => {
    const q = String(req.query.q || '').toLowerCase().trim();
    const master = dbStore.getState().health_skills_master;
    const filtered = q ? master.filter((s) => s.skill_name.toLowerCase().includes(q)) : master;
    res.json({ skills: filtered });
  });

  app.get('/api/user-health-skills', requireAuth, (req, res) => {
    const personId = req.query.individual_id ? String(req.query.individual_id) : undefined;
    const list = dbStore
      .getState()
      .user_health_skills.filter((s) => !personId || s.individual_id === personId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    res.json({ skills: list });
  });

  app.post('/api/user-health-skills', requireAuth, (req: AuthedRequest, res) => {
    const parsed = healthSkillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed' });
      return;
    }
    const db = dbStore.getState();
    let master = db.health_skills_master.find(
      (m) => m.skill_name.toLowerCase() === parsed.data.skill_name.toLowerCase()
    );
    if (!master) {
      master = {
        skill_id: `hsm-${crypto.randomUUID().slice(0, 6)}`,
        skill_name: parsed.data.skill_name,
        health_domain: parsed.data.health_domain,
      };
      db.health_skills_master.push(master);
    }

    const newSkill: UserHealthSkill = {
      id: `uhs-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: parsed.data.individual_id,
      skill_id: master.skill_id,
      skill_name: parsed.data.skill_name,
      health_domain: parsed.data.health_domain,
      mastery_level: parsed.data.mastery_level as UserHealthSkill['mastery_level'],
      target_frequency: parsed.data.target_frequency,
      care_notes: parsed.data.care_notes,
      updated_at: new Date().toISOString(),
    };
    db.user_health_skills.unshift(newSkill);
    dbStore.save();
    res.status(201).json({ skill: newSkill });
  });

  app.put('/api/user-health-skills/:id', requireAuth, (req: AuthedRequest, res) => {
    const parsed = healthSkillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed' });
      return;
    }
    const db = dbStore.getState();
    const item = db.user_health_skills.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Health skill not found' });
      return;
    }
    item.skill_name = parsed.data.skill_name;
    item.health_domain = parsed.data.health_domain;
    item.mastery_level = parsed.data.mastery_level as UserHealthSkill['mastery_level'];
    item.target_frequency = parsed.data.target_frequency;
    item.care_notes = parsed.data.care_notes;
    item.updated_at = new Date().toISOString();
    dbStore.save();
    res.json({ skill: item });
  });

  app.delete('/api/user-health-skills/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.user_health_skills.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Health skill not found' });
      return;
    }
    db.user_health_skills.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  // =========================================================================
  // FIND CARE, BOOKING & APPOINTMENTS (S5, S12, S16, FR-10, FR-18)
  // =========================================================================
  app.get('/api/v1/app/care/doctors', requireAuth, (req, res) => {
    const db = dbStore.getState();
    const currency = String(req.query.currency || 'SGD');
    const careOption = req.query.option ? String(req.query.option) : '';
    const specialty = req.query.specialty ? String(req.query.specialty) : '';
    const sort = String(req.query.sort || 'waiting_days');

    let list = db.doctors.map((doc) => ({
      ...doc,
      fee_local: convertCurrency(doc.fee_usd, currency),
      currency_code: currency,
    }));

    if (careOption && careOption !== 'all') {
      list = list.filter((d) => d.care_options.includes(careOption as Appointment['care_option']));
    }
    if (specialty && specialty !== 'all') {
      list = list.filter((d) => d.specialty === specialty);
    }

    if (sort === 'cost') list.sort((a, b) => a.fee_local - b.fee_local);
    else if (sort === 'distance') list.sort((a, b) => a.distance_km - b.distance_km);
    else list.sort((a, b) => a.waiting_days - b.waiting_days);

    res.json({
      doctors: list,
      institutions: db.institutions,
      programs: db.guided_programs,
    });
  });

  app.get('/api/v1/app/appointments', requireAuth, (_req, res) => {
    res.json({ appointments: dbStore.getState().appointments });
  });

  app.post('/api/v1/app/appointments', requireAuth, (req: AuthedRequest, res) => {
    const parsed = appointmentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking data' });
      return;
    }
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === parsed.data.personId);
    const doctor = db.doctors.find((d) => d.doctor_id === parsed.data.doctorId);
    if (!person || !doctor) {
      res.status(404).json({ error: 'Person or doctor not found' });
      return;
    }

    let hasPublishedSlots = doctor.next_slots.length > 0;
    if (parsed.data.slotId) {
      const slot = doctor.next_slots.find((s) => s.slot_id === parsed.data.slotId);
      if (slot && slot.status === 'booked') {
        res.status(409).json({ error: 'Selected slot was just booked. Please pick another time.' });
        return;
      }
      if (slot) slot.status = 'booked';
    }

    const currency = person.preferred_currency || 'SGD';
    const apt: Appointment = {
      appointment_id: `apt-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: person.individual_id,
      person_name: `${person.full_name} (${person.relation_label})`,
      doctor_id: doctor.doctor_id,
      doctor_name: doctor.name,
      specialty: doctor.specialty,
      institution_name: doctor.institution_name,
      slot_id: parsed.data.slotId,
      slot_start: parsed.data.slotStart,
      care_option: parsed.data.careOption,
      visit_mode: parsed.data.visitType,
      reason: parsed.data.reason,
      urgency: parsed.data.urgency,
      status: hasPublishedSlots ? 'confirmed' : 'requested',
      fee_amount: convertCurrency(doctor.fee_usd, currency),
      currency_code: currency,
      share_summary: parsed.data.shareHealthSummary,
      notes: parsed.data.notes,
      created_at: new Date().toISOString(),
    };
    db.appointments.unshift(apt);
    dbStore.appendAudit(
      req.session!.name,
      req.session!.role,
      'BOOK_APPOINTMENT',
      'appointments',
      apt.appointment_id,
      `${apt.status.toUpperCase()} with ${doctor.name} · summaryShared=${apt.share_summary}`
    );
    dbStore.save();
    res.status(201).json({ appointment: apt });
  });

  app.put('/api/v1/app/appointments/:id/reschedule', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const apt = db.appointments.find((a) => a.appointment_id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }
    const { slot_start, visit_mode } = req.body ?? {};
    if (slot_start) apt.slot_start = String(slot_start);
    if (visit_mode) apt.visit_mode = visit_mode;
    apt.status = 'rescheduled';
    dbStore.appendAudit(req.session!.name, req.session!.role, 'RESCHEDULE_APPOINTMENT', 'appointments', apt.appointment_id, `Moved to ${apt.slot_start}`);
    dbStore.save();
    res.json({ appointment: apt });
  });

  app.post('/api/v1/app/appointments/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const apt = db.appointments.find((a) => a.appointment_id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }
    apt.status = 'cancelled';
    dbStore.appendAudit(req.session!.name, req.session!.role, 'CANCEL_APPOINTMENT', 'appointments', apt.appointment_id, 'Cancelled by user');
    dbStore.save();
    res.json({ appointment: apt });
  });

  app.delete('/api/v1/app/appointments/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.appointments.findIndex((a) => a.appointment_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }
    db.appointments.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  // =========================================================================
  // WHATSAPP CHAT HUB (CONNECT, MSG, BOOKER, MEDICINE)
  // =========================================================================
  app.get('/api/v1/app/whatsapp', requireAuth, (req: AuthedRequest, res) => {
    const personId = String(req.query.individual_id || 'ind-self');
    if (!canAccessIndividual(req.session!, personId)) {
      res.status(403).json({ error: 'Access denied for this individual' });
      return;
    }
    const db = dbStore.getState();
    const contacts = db.whatsapp_contacts
      .filter((c) => c.individual_id === personId)
      .sort((a, b) => b.last_active_at.localeCompare(a.last_active_at));
    const activities = db.whatsapp_activities
      .filter((a) => a.individual_id === personId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const medicines = db.medicines.filter((m) => m.individual_id === personId);

    res.json({
      contacts,
      activities,
      doctors: db.doctors,
      medicines,
    });
  });

  app.post('/api/v1/app/whatsapp/contacts', requireAuth, (req: AuthedRequest, res) => {
    const parsed = whatsappContactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid WhatsApp contact data' });
      return;
    }
    if (!canAccessIndividual(req.session!, parsed.data.individual_id)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const db = dbStore.getState();
    const digits = parsed.data.whatsapp_phone.replace(/\D/g, '');
    if (digits.length < 7) {
      res.status(400).json({ error: 'Please include a valid WhatsApp phone number with country code.' });
      return;
    }
    const contact: WhatsAppContact = {
      wa_contact_id: `wa-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: parsed.data.individual_id,
      category: parsed.data.category,
      name: parsed.data.name,
      role_or_store: parsed.data.role_or_store,
      whatsapp_phone: parsed.data.whatsapp_phone.trim(),
      doctor_id: parsed.data.doctor_id,
      connected: true,
      auto_alerts: Boolean(parsed.data.auto_alerts),
      last_active_at: new Date().toISOString(),
    };
    db.whatsapp_contacts.unshift(contact);
    dbStore.appendAudit(
      req.session!.name,
      req.session!.role,
      'CONNECT_WHATSAPP_CONTACT',
      'whatsapp_contacts',
      contact.wa_contact_id,
      `Connected ${contact.name} (${contact.category}) on WhatsApp`
    );
    dbStore.save();
    res.status(201).json({ contact });
  });

  app.put('/api/v1/app/whatsapp/contacts/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const contact = db.whatsapp_contacts.find((c) => c.wa_contact_id === req.params.id);
    if (!contact) {
      res.status(404).json({ error: 'WhatsApp contact not found' });
      return;
    }
    if (!canAccessIndividual(req.session!, contact.individual_id)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const { connected, auto_alerts, whatsapp_phone } = req.body ?? {};
    if (typeof connected === 'boolean') contact.connected = connected;
    if (typeof auto_alerts === 'boolean') contact.auto_alerts = auto_alerts;
    if (typeof whatsapp_phone === 'string' && whatsapp_phone.replace(/\D/g, '').length >= 7) {
      contact.whatsapp_phone = whatsapp_phone.trim();
    }
    contact.last_active_at = new Date().toISOString();
    dbStore.save();
    res.json({ contact });
  });

  app.delete('/api/v1/app/whatsapp/contacts/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.whatsapp_contacts.findIndex((c) => c.wa_contact_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'WhatsApp contact not found' });
      return;
    }
    if (!canAccessIndividual(req.session!, db.whatsapp_contacts[idx].individual_id)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    db.whatsapp_contacts.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  app.post('/api/v1/app/whatsapp/dispatch', requireAuth, (req: AuthedRequest, res) => {
    const parsed = whatsappDispatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid WhatsApp dispatch payload' });
      return;
    }
    if (!canAccessIndividual(req.session!, parsed.data.individual_id)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === parsed.data.individual_id);
    const contact = db.whatsapp_contacts.find((c) => c.wa_contact_id === parsed.data.contact_id);
    if (!person || !contact) {
      res.status(404).json({ error: 'Individual or WhatsApp contact not found' });
      return;
    }

    const digits = contact.whatsapp_phone.replace(/\D/g, '');
    const whatsapp_url = `https://wa.me/${digits}?text=${encodeURIComponent(parsed.data.message_body)}`;
    const now = new Date().toISOString();
    contact.last_active_at = now;
    contact.connected = true;

    let createdAppointment: Appointment | undefined;
    if (parsed.data.action_type === 'booker' && parsed.data.save_appointment && contact.doctor_id) {
      const doctor = db.doctors.find((d) => d.doctor_id === contact.doctor_id);
      if (doctor) {
        const currency = person.preferred_currency || 'SGD';
        const visitMode = parsed.data.book_visit_mode || 'online';
        createdAppointment = {
          appointment_id: `apt-${crypto.randomUUID().slice(0, 8)}`,
          individual_id: person.individual_id,
          person_name: `${person.full_name} (${person.relation_label})`,
          doctor_id: doctor.doctor_id,
          doctor_name: doctor.name,
          specialty: doctor.specialty,
          institution_name: doctor.institution_name,
          slot_start: parsed.data.book_slot_start || new Date(Date.now() + 86400000).toISOString().slice(0, 16),
          care_option: visitMode === 'online' ? 'online' : 'specialist',
          visit_mode: visitMode,
          reason: parsed.data.summary,
          urgency: parsed.data.book_urgency || 'routine',
          status: 'requested',
          fee_amount: convertCurrency(doctor.fee_usd, currency),
          currency_code: currency,
          share_summary: true,
          notes: 'Booked via eRejuvinate WhatsApp Chat Booker',
          created_at: now,
        };
        db.appointments.unshift(createdAppointment);
      }
    }

    const activity: WhatsAppActivity = {
      activity_id: `wact-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: person.individual_id,
      contact_id: contact.wa_contact_id,
      contact_name: contact.name,
      category: contact.category,
      action_type: parsed.data.action_type,
      summary: parsed.data.summary,
      message_body: parsed.data.message_body,
      whatsapp_url,
      status: 'sent_to_whatsapp',
      created_at: now,
    };
    db.whatsapp_activities.unshift(activity);
    dbStore.appendAudit(
      req.session!.name,
      req.session!.role,
      'WHATSAPP_DISPATCH',
      'whatsapp_activities',
      activity.activity_id,
      `[${activity.action_type.toUpperCase()}] to ${contact.name} (${contact.category})`
    );
    dbStore.save();

    res.status(201).json({
      activity,
      whatsapp_url,
      appointment: createdAppointment,
    });
  });

  // =========================================================================
  // DOCTOR, INSTITUTION & ADMIN CONSOLES (S7-S11, S15)
  // =========================================================================
  app.get('/api/v1/care/patients', requireAuth, (_req, res) => {
    const db = dbStore.getState();
    res.json({
      patients: db.individuals,
      risk_events: db.risk_events,
      alerts: db.alerts,
      appointments: db.appointments,
      doctors: db.doctors,
      institutions: db.institutions,
    });
  });

  app.post('/api/v1/care/patients/:id/recommendations', requireAuth, requireRole(['doctor', 'platform_admin', 'institution_admin']), (req: AuthedRequest, res) => {
    const { title, body, risk_level, risk_event_id } = req.body ?? {};
    if (!title || !body) {
      res.status(400).json({ error: 'Recommendation title and guidance text are required.' });
      return;
    }
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === req.params.id);
    if (!person) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }
    const rec = {
      recommendation_id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: person.individual_id,
      risk_event_id,
      condition: person.conditions[0] || ('general' as const),
      age_group: person.age_group,
      risk_level: risk_level || person.current_risk,
      title: String(title).trim(),
      body: String(body).trim(),
      author_doctor: req.session!.name,
      approved: true,
      sent_at: new Date().toISOString(),
    };
    db.recommendations.unshift(rec);
    dbStore.appendAudit(req.session!.name, req.session!.role, 'SEND_RECOMMENDATION', 'recommendations', rec.recommendation_id, `Sent clinical guidance to ${person.full_name}`);
    dbStore.save();
    res.status(201).json({ recommendation: rec });
  });

  app.post('/api/v1/care/appointments/:id/decision', requireAuth, requireRole(['doctor', 'institution_admin', 'platform_admin']), (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const apt = db.appointments.find((a) => a.appointment_id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }
    const action = req.body?.action;
    if (action === 'accept') apt.status = 'confirmed';
    else if (action === 'decline') apt.status = 'cancelled';
    else if (action === 'complete') apt.status = 'completed';
    dbStore.appendAudit(req.session!.name, req.session!.role, 'CLINICIAN_APPT_ACTION', 'appointments', apt.appointment_id, `Status set to ${apt.status}`);
    dbStore.save();
    res.json({ appointment: apt });
  });

  app.get('/api/v1/admin/overview', requireAuth, (_req, res) => {
    const db = dbStore.getState();
    res.json({
      users: db.users.map(sanitizeUser),
      doctors: db.doctors,
      risk_rules: db.risk_rules,
      audit_log: db.audit_log,
    });
  });

  app.post('/api/v1/admin/doctors/:id/verify', requireAuth, requireRole(['platform_admin']), (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const doc = db.doctors.find((d) => d.doctor_id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Doctor not found' });
      return;
    }
    doc.verification_status = req.body?.status === 'rejected' ? 'rejected' : 'verified';
    dbStore.appendAudit(req.session!.name, req.session!.role, 'VERIFY_DOCTOR', 'doctors', doc.doctor_id, `${doc.name} marked ${doc.verification_status}`);
    dbStore.save();
    res.json({ doctor: doc });
  });

  app.post('/api/v1/admin/risk-rules', requireAuth, requireRole(['platform_admin', 'doctor']), (req: AuthedRequest, res) => {
    const { name, condition, age_group, metric, operator, threshold_value, threshold_secondary, risk_level } = req.body ?? {};
    if (!name || !metric || typeof threshold_value !== 'number') {
      res.status(400).json({ error: 'Rule name, metric, and numeric threshold are required.' });
      return;
    }
    const db = dbStore.getState();
    const rule: RiskRule = {
      rule_id: `rr-${crypto.randomUUID().slice(0, 6)}`,
      name: String(name).trim(),
      condition: condition || 'general',
      age_group: age_group || 'all',
      metric,
      operator: operator || '>=',
      threshold_value,
      threshold_secondary,
      risk_level: risk_level || 'HIGH',
      version: 1,
      status: 'approved',
      approved_by: req.session!.name,
      approved_at: new Date().toISOString(),
    };
    db.risk_rules.unshift(rule);
    dbStore.appendAudit(req.session!.name, req.session!.role, 'CREATE_RISK_RULE', 'risk_rules', rule.rule_id, rule.name);
    dbStore.save();
    res.status(201).json({ rule });
  });

  app.delete('/api/v1/admin/risk-rules/:id', requireAuth, requireRole(['platform_admin']), (req: AuthedRequest, res) => {
    const db = dbStore.getState();
    const idx = db.risk_rules.findIndex((r) => r.rule_id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    db.risk_rules.splice(idx, 1);
    dbStore.save();
    res.json({ deleted: true });
  });

  // =========================================================================
  // GEMINI AI REJUVENATION COACH & STRUCTURED INSIGHTS (Server-Side)
  // =========================================================================
  app.post('/api/gemini/insights', requireAuth, async (req: AuthedRequest, res) => {
    const aiClient = getAiClient();
    if (!aiClient) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.' });
      return;
    }
    const personId = String(req.body?.individual_id || 'ind-self');
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === personId);
    if (!person) {
      res.status(404).json({ error: 'Individual not found' });
      return;
    }
    if (!canAccessIndividual(req.session!, person.individual_id)) {
      res.status(403).json({ error: 'Access denied for this individual profile' });
      return;
    }

    const recentReadings = db.readings.filter((r) => r.individual_id === personId).slice(0, 14);
    const recentDiet = db.diet_logs.filter((d) => d.individual_id === personId).slice(0, 5);
    const meds = db.medicines.filter((m) => m.individual_id === personId);

    try {
      const requestPlan = async (model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite') => {
        const response = await aiClient.models.generateContent({
          model,
          contents: `Generate a complete personalized daily rejuvenation and recovery plan for this eRejuvinate user based strictly on their logged biometric profile. Include 2-3 concise actionable steps each for morningRoutine, middayRoutine, and eveningRoutine, realistic numeric nutritionTargets (waterMl, maxSugarG, maxSaltG, guidance), and 2-3 safetyWatchouts.
Profile: ${person.full_name}, Age Group ${person.age_group}, Blood Group ${person.blood_group}${person.rh_factor}, Special Needs: ${person.conditions.join(', ') || 'General Wellness'}, Current Risk Tier: ${person.current_risk}.
Recent Readings: ${JSON.stringify(recentReadings.map((r) => ({ metric: r.metric, val: r.value_numeric, sec: r.value_secondary, unit: r.unit, at: r.recorded_at })))}
Recent Diet Logs: ${JSON.stringify(recentDiet)}
Medicines: ${JSON.stringify(meds.map((m) => `${m.name} ${m.dose} at ${m.schedule_time} (${m.today_status})`))}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are the eRejuvinate Clinical Wellness Coach. Provide calm, practical, non-diagnostic wellness and lifestyle guidance tailored to the user age group, special needs, and logged readings. Populate every required field in the JSON schema concisely. Never claim to replace a licensed doctor.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              required: [
                'headline',
                'readinessSummary',
                'morningRoutine',
                'middayRoutine',
                'eveningRoutine',
                'nutritionTargets',
                'safetyWatchouts',
              ],
              propertyOrdering: [
                'headline',
                'readinessSummary',
                'morningRoutine',
                'middayRoutine',
                'eveningRoutine',
                'nutritionTargets',
                'safetyWatchouts',
              ],
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'Short daily recovery theme headline.',
                },
                readinessSummary: {
                  type: Type.STRING,
                  description: '2-3 sentence synthesis of recent readings, risk tier, and recovery focus.',
                },
                morningRoutine: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 morning wellness actions.',
                },
                middayRoutine: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 midday wellness actions.',
                },
                eveningRoutine: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 evening wind-down and sleep recovery actions.',
                },
                nutritionTargets: {
                  type: Type.OBJECT,
                  required: ['waterMl', 'maxSugarG', 'maxSaltG', 'guidance'],
                  propertyOrdering: ['waterMl', 'maxSugarG', 'maxSaltG', 'guidance'],
                  properties: {
                    waterMl: { type: Type.INTEGER, description: 'Daily water target in milliliters.' },
                    maxSugarG: { type: Type.INTEGER, description: 'Maximum daily added sugar in grams.' },
                    maxSaltG: { type: Type.NUMBER, description: 'Maximum daily salt in grams.' },
                    guidance: { type: Type.STRING, description: 'Brief tailored nutrition and hydration guidance.' },
                  },
                },
                safetyWatchouts: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 non-diagnostic safety watchouts and when to consult a doctor.',
                },
              },
            },
          },
        });
        return parsePlanJson(response.text);
      };

      let plan: AICoachPlan;
      try {
        plan = await withGeminiRetry(() => requestPlan('gemini-4-hydrogen'), 1);
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (/503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED/i.test(primaryMsg)) {
          plan = await withGeminiRetry(() => requestPlan('gemini-3.1-flash-lite'), 1);
        } else {
          throw primaryErr;
        }
      }

      res.json({ plan });
    } catch (err: unknown) {
      console.error('Gemini insights error:', err);
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/coach', requireAuth, async (req: AuthedRequest, res) => {
    const aiClient = getAiClient();
    if (!aiClient) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.' });
      return;
    }
    const { message, individual_id, history } = req.body ?? {};
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Question message is required.' });
      return;
    }
    const personId = String(individual_id || 'ind-self');
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === personId);
    if (person && !canAccessIndividual(req.session!, person.individual_id)) {
      res.status(403).json({ error: 'Access denied for this individual profile' });
      return;
    }
    const recentReadings = db.readings.filter((r) => r.individual_id === personId).slice(0, 10);
    const diet = db.diet_logs.filter((d) => d.individual_id === personId).slice(0, 3);
    const openRisks = db.risk_events.filter((e) => e.individual_id === personId && e.status !== 'closed');

    try {
      const conversationContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'User' : 'Coach'}: ${h.text || ''}`)
            .join('\n')
        : '';

      const askModel = (model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite') =>
        aiClient.models.generateContent({
          model,
          contents: `User Context:
Name: ${person?.full_name || 'User'}, Age Group: ${person?.age_group || '51-60'}, Blood: ${person?.blood_group || 'O'}${person?.rh_factor || '+'}, Conditions: ${person?.conditions.join(', ') || 'none'}, Current Risk: ${person?.current_risk || 'MEDIUM'}.
Latest Readings: ${JSON.stringify(recentReadings.slice(0, 6))}
Recent Diet: ${JSON.stringify(diet)}
Active Risk Events: ${JSON.stringify(openRisks)}

Prior Conversation:
${conversationContext}

User Question: ${message}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are eRejuvinate AI Rejuvenation Coach. Give clear, empathetic, concise, evidence-informed wellness and self-management tips grounded in the provided wearable readings and diet logs. Keep answers well-structured in 3-5 short paragraphs or bullet points. Remind the user to consult their physician for High-risk readings or medical changes.',
          },
        });

      let response;
      try {
        response = await withGeminiRetry(() => askModel('gemini-4-hydrogen'), 1);
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (/503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED/i.test(primaryMsg)) {
          response = await withGeminiRetry(() => askModel('gemini-3.1-flash-lite'), 1);
        } else {
          throw primaryErr;
        }
      }

      res.json({ reply: response.text || 'I could not generate a response right now.' });
    } catch (err: unknown) {
      console.error('Gemini coach error:', err);
      const { status, message: errMsg } = extractGeminiError(err);
      res.status(status).json({ error: errMsg });
    }
  });

  app.post('/api/gemini/assist', async (req: AuthedRequest, res) => {
    const aiClient = getAiClient();
    if (!aiClient) {
      res.status(503).json({ error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.' });
      return;
    }

    const { message, history, individual_id } = req.body ?? {};
    const cleanMsg = typeof message === 'string' ? message.trim() : '';
    if (!cleanMsg || cleanMsg.length > 1500) {
      res.status(400).json({ error: 'Please enter a question (up to 1,500 characters).' });
      return;
    }

    // Optional auth: if the user is signed in and authorized, ground the response in their biometrics
    const authHeader = req.headers.authorization;
    let session: SessionPayload | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      session = verifySessionToken(authHeader.slice(7).trim());
    }

    const db = dbStore.getState();
    let userContextBlock =
      'Visitor Mode (Not signed in): Provide helpful general wellness, preventive health, wearable guidance, and eRejuvinate platform navigation answers. Do not invent personal readings.';

    if (session) {
      const targetId = String(individual_id || 'ind-self');
      const person = db.individuals.find((i) => i.individual_id === targetId);
      if (person && canAccessIndividual(session, person.individual_id)) {
        const recentReadings = db.readings.filter((r) => r.individual_id === person.individual_id).slice(0, 6);
        const openRisks = db.risk_events.filter((e) => e.individual_id === person.individual_id && e.status !== 'closed');
        userContextBlock = `Signed-In User (${session.name}, role: ${session.role}):
Active Profile: ${person.full_name}, Age Group ${person.age_group}, Conditions: ${person.conditions.join(', ') || 'General Wellness'}, Current Risk: ${person.current_risk}.
Recent Readings: ${JSON.stringify(recentReadings.map((r) => ({ metric: r.metric, val: r.value_numeric, sec: r.value_secondary, unit: r.unit })))}
Open Risk Events: ${JSON.stringify(openRisks.map((e) => ({ metric: e.metric, risk: e.risk_level, summary: e.reading_summary })))}`;
      } else {
        userContextBlock = `Signed-In User: ${session.name} (role: ${session.role}).`;
      }
    }

    const conversationContext = Array.isArray(history)
      ? history
          .slice(-6)
          .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${String(h.text || '').slice(0, 600)}`)
          .join('\n')
      : '';

    try {
      const askAssist = (model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite') =>
        aiClient.models.generateContent({
          model,
          contents: `${userContextBlock}

Prior Conversation:
${conversationContext || 'None'}

User Question: ${cleanMsg}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are eRejuvinate AI Assistance, powered by Gemini. Help individuals, family caregivers, doctors, and clinic admins understand wearable health metrics (BP, heart rate, glucose, SpO2, HRV, sleep), risk tiers (High, Medium, Low, No Risk), WhatsApp Care Chat, recovery habits, and using eRejuvinate. Be warm, concise (2-4 short paragraphs or bullet points), practical, and non-diagnostic. Remind users to contact a licensed physician or emergency services for urgent or high-risk symptoms.',
          },
        });

      let response;
      try {
        response = await withGeminiRetry(() => askAssist('gemini-4-hydrogen'), 1);
      } catch (primaryErr: unknown) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (/503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED/i.test(primaryMsg)) {
          response = await withGeminiRetry(() => askAssist('gemini-3.1-flash-lite'), 1);
        } else {
          throw primaryErr;
        }
      }

      res.json({ reply: response.text || 'I could not generate a response right now.' });
    } catch (err: unknown) {
      console.error('Gemini assist error:', err);
      const { status, message: errMsg } = extractGeminiError(err);
      res.status(status).json({ error: errMsg });
    }
  });

  // =========================================================================
  // GOOGLE DRIVE WORKSPACE PROXY ROUTES (Bearer token from client OAuth)
  // =========================================================================
  app.get('/api/drive/files', requireAuth, async (req: AuthedRequest, res) => {
    const driveToken = req.headers['x-google-access-token'];
    if (!driveToken || typeof driveToken !== 'string') {
      res.status(401).json({ error: 'Google Drive sign-in token required' });
      return;
    }
    try {
      const q = encodeURIComponent("trashed = false and name contains 'eRejuvinate'");
      const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime,size)');
      const driveRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime desc&pageSize=20`,
        {
          headers: { Authorization: `Bearer ${driveToken}` },
        }
      );
      const data = await driveRes.json();
      if (!driveRes.ok) {
        res.status(driveRes.status).json({ error: data.error?.message || 'Failed to list Drive files' });
        return;
      }
      res.json({ files: data.files || [] });
    } catch (err: unknown) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Drive proxy error' });
    }
  });

  app.post('/api/drive/export', requireAuth, async (req: AuthedRequest, res) => {
    const driveToken = req.headers['x-google-access-token'];
    if (!driveToken || typeof driveToken !== 'string') {
      res.status(401).json({ error: 'Google Drive sign-in token required' });
      return;
    }
    const personId = String(req.body?.individual_id || 'ind-self');
    const db = dbStore.getState();
    const person = db.individuals.find((i) => i.individual_id === personId);
    if (!person) {
      res.status(404).json({ error: 'Individual not found' });
      return;
    }

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      application: 'eRejuvinate Health & Risk Care',
      profile: person,
      latestReadings: db.readings.filter((r) => r.individual_id === personId).slice(0, 20),
      dietLogs: db.diet_logs.filter((d) => d.individual_id === personId),
      medicines: db.medicines.filter((m) => m.individual_id === personId),
      healthSkills: db.user_health_skills.filter((s) => s.individual_id === personId),
      appointments: db.appointments.filter((a) => a.individual_id === personId),
      recommendations: db.recommendations.filter((r) => r.individual_id === personId),
    };

    const fileName = `eRejuvinate_Health_Backup_${person.full_name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
    const boundary = `erejuvinate_${Date.now()}`;
    const metadata = JSON.stringify({ name: fileName, mimeType: 'application/json' });
    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      JSON.stringify(exportPayload, null, 2),
      `--${boundary}--`,
    ].join('\r\n');

    try {
      const driveRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${driveToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );
      const created = await driveRes.json();
      if (!driveRes.ok) {
        res.status(driveRes.status).json({ error: created.error?.message || 'Drive upload failed' });
        return;
      }
      dbStore.appendAudit(req.session!.name, req.session!.role, 'EXPORT_GOOGLE_DRIVE', 'drive_files', created.id, `Saved ${fileName} to Google Drive`);
      dbStore.save();
      res.status(201).json({ file: created });
    } catch (err: unknown) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Drive upload error' });
    }
  });

  app.get('/api/drive/files/:fileId', requireAuth, async (req: AuthedRequest, res) => {
    const driveToken = req.headers['x-google-access-token'];
    if (!driveToken || typeof driveToken !== 'string') {
      res.status(401).json({ error: 'Google Drive sign-in token required' });
      return;
    }
    const safeId = encodeURIComponent(String(req.params.fileId));
    try {
      const driveRes = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`, {
        headers: { Authorization: `Bearer ${driveToken}` },
      });
      const text = await driveRes.text();
      if (!driveRes.ok) {
        res.status(driveRes.status).json({ error: 'Unable to read Drive file' });
        return;
      }
      res.json({ content: text });
    } catch (err: unknown) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Drive read error' });
    }
  });

  app.delete('/api/drive/files/:fileId', requireAuth, async (req: AuthedRequest, res) => {
    const driveToken = req.headers['x-google-access-token'];
    if (!driveToken || typeof driveToken !== 'string') {
      res.status(401).json({ error: 'Google Drive sign-in token required' });
      return;
    }
    const safeId = encodeURIComponent(String(req.params.fileId));
    try {
      const driveRes = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${driveToken}` },
      });
      if (!driveRes.ok) {
        res.status(driveRes.status).json({ error: 'Unable to delete Drive file' });
        return;
      }
      dbStore.appendAudit(req.session!.name, req.session!.role, 'DELETE_GOOGLE_DRIVE_FILE', 'drive_files', String(req.params.fileId), 'User-confirmed Drive backup deletion');
      dbStore.save();
      res.json({ deleted: true });
    } catch (err: unknown) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Drive delete error' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC DIST SERVING (PROD)
  // =========================================================================
  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`eRejuvinate full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VERCEL !== '1') {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });
}
