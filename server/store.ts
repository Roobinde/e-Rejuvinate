import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AlertItem,
  BiometricReading,
  IndividualProfile,
  RiskEvent,
  RiskLevel,
  UserRole,
} from '../src/types/erejuvinate.ts';
import { createDefaultWhatsAppSeed, createSeedDatabase, type DatabaseState } from './seed.ts';

const DATA_DIR =
  process.env.VERCEL === '1'
    ? path.resolve('/tmp', 'erejuvinate-data')
    : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'erejuvinate-db.json');

class PersistentStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.individuals) && Array.isArray(parsed.readings)) {
          if (!Array.isArray(parsed.whatsapp_contacts) || !Array.isArray(parsed.whatsapp_activities)) {
            const waSeed = createDefaultWhatsAppSeed();
            parsed.whatsapp_contacts = Array.isArray(parsed.whatsapp_contacts)
              ? parsed.whatsapp_contacts
              : waSeed.whatsapp_contacts;
            parsed.whatsapp_activities = Array.isArray(parsed.whatsapp_activities)
              ? parsed.whatsapp_activities
              : waSeed.whatsapp_activities;
            this.persist(parsed);
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
    const seed = createSeedDatabase();
    this.persist(seed);
    return seed;
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public save(): void {
    this.persist(this.state);
  }

  private persist(data: DatabaseState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }

  public appendAudit(
    actor_name: string,
    actor_role: UserRole | 'system',
    action: string,
    entity_name: string,
    entity_id: string,
    reason: string
  ): void {
    this.state.audit_log.unshift({
      audit_id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actor_name,
      actor_role,
      action,
      entity_name,
      entity_id,
      reason,
      created_at: new Date().toISOString(),
    });
    if (this.state.audit_log.length > 300) {
      this.state.audit_log = this.state.audit_log.slice(0, 300);
    }
  }

  public evaluateReadingForRisk(reading: BiometricReading, individual: IndividualProfile): {
    riskLevel: RiskLevel;
    riskEvent?: RiskEvent;
    alertsCreated: AlertItem[];
  } {
    const approvedRules = this.state.risk_rules.filter(
      (r) =>
        r.status === 'approved' &&
        r.metric === reading.metric &&
        (r.age_group === 'all' || r.age_group === individual.age_group) &&
        (r.condition === 'general' || individual.conditions.includes(r.condition))
    );

    const priority: Record<RiskLevel, number> = { HIGH: 3, MEDIUM: 2, LOW: 1, NO_RISK: 0 };
    let matchedRule = null;

    for (const rule of approvedRules) {
      let triggered = false;
      const v1 = reading.value_numeric;
      const v2 = reading.value_secondary;

      if (rule.operator === '>=' && (v1 >= rule.threshold_value || (rule.threshold_secondary && v2 !== undefined && v2 >= rule.threshold_secondary))) {
        triggered = true;
      } else if (rule.operator === '>' && (v1 > rule.threshold_value || (rule.threshold_secondary && v2 !== undefined && v2 > rule.threshold_secondary))) {
        triggered = true;
      } else if (rule.operator === '<' && v1 < rule.threshold_value) {
        triggered = true;
      } else if (rule.operator === '<=' && v1 <= rule.threshold_value) {
        triggered = true;
      }

      if (triggered) {
        if (!matchedRule || priority[rule.risk_level] > priority[matchedRule.risk_level]) {
          matchedRule = rule;
        }
      }
    }

    if (!matchedRule) {
      // Check if recent readings are all calm; if no open high/med events, keep current or set LOW/NO_RISK
      const openHigh = this.state.risk_events.some(
        (e) => e.individual_id === individual.individual_id && e.status === 'open' && e.risk_level === 'HIGH'
      );
      if (!openHigh) {
        individual.current_risk = 'NO_RISK';
      }
      individual.last_sync_at = reading.recorded_at;
      this.save();
      return { riskLevel: individual.current_risk, alertsCreated: [] };
    }

    individual.current_risk = matchedRule.risk_level;
    individual.last_sync_at = reading.recorded_at;

    const readingSummary =
      reading.value_secondary !== undefined
        ? `${reading.value_numeric}/${reading.value_secondary} ${reading.unit}`
        : `${reading.value_numeric} ${reading.unit}`;
    const limitSummary =
      matchedRule.threshold_secondary !== undefined
        ? `${matchedRule.threshold_value}/${matchedRule.threshold_secondary} ${reading.unit}`
        : `${matchedRule.threshold_value} ${reading.unit}`;

    const riskEvent: RiskEvent = {
      risk_event_id: `re-${crypto.randomUUID().slice(0, 8)}`,
      individual_id: individual.individual_id,
      rule_id: matchedRule.rule_id,
      rule_name: matchedRule.name,
      rule_version: matchedRule.version,
      reading_id: reading.reading_id,
      metric: reading.metric,
      reading_summary: readingSummary,
      limit_summary: limitSummary,
      risk_level: matchedRule.risk_level,
      trend: 'rising',
      started_at: reading.recorded_at,
      status: 'open',
    };
    this.state.risk_events.unshift(riskEvent);

    const notifRule = this.state.notification_rules.find(
      (n) => n.individual_id === individual.individual_id && n.risk_level === matchedRule!.risk_level
    ) || this.state.notification_rules.find((n) => n.risk_level === matchedRule!.risk_level);

    const alertsCreated: AlertItem[] = [];
    const recipients: ('individual' | 'family' | 'doctor' | 'institution')[] = [];
    if (!notifRule || notifRule.notify_me) recipients.push('individual');
    if (notifRule?.notify_family || matchedRule.risk_level === 'HIGH') recipients.push('family');
    if (notifRule?.notify_doctor || matchedRule.risk_level === 'HIGH') recipients.push('doctor');
    if (notifRule?.notify_institution || matchedRule.risk_level === 'HIGH') recipients.push('institution');

    for (const rType of recipients) {
      const alert: AlertItem = {
        alert_id: `al-${crypto.randomUUID().slice(0, 8)}`,
        risk_event_id: riskEvent.risk_event_id,
        individual_id: individual.individual_id,
        person_name: `${individual.full_name} (${individual.relation_label})`,
        risk_level: matchedRule.risk_level,
        title: `${matchedRule.risk_level} risk: ${matchedRule.name}`,
        detail: `${readingSummary} crossed clinical limit (${limitSummary}).`,
        recipient_type: rType,
        channel: matchedRule.risk_level === 'HIGH' && rType === 'family' ? 'sms' : 'app',
        status: 'sent',
        sent_at: new Date().toISOString(),
      };
      this.state.alerts.unshift(alert);
      alertsCreated.push(alert);
    }

    this.appendAudit(
      'Risk Engine',
      'system',
      `TRIGGER_${matchedRule.risk_level}_RISK`,
      'risk_events',
      riskEvent.risk_event_id,
      `${individual.full_name}: ${readingSummary} crossed rule ${matchedRule.name} (v${matchedRule.version})`
    );

    this.save();
    return { riskLevel: matchedRule.risk_level, riskEvent, alertsCreated };
  }
}

export const dbStore = new PersistentStore();

export function convertCurrency(amountUsd: number, currency: string): number {
  const rates: Record<string, number> = {
    USD: 1,
    SGD: 1.34,
    GBP: 0.79,
    INR: 84.5,
    AUD: 1.53,
  };
  const rate = rates[currency] ?? 1;
  return Math.round(amountUsd * rate);
}
