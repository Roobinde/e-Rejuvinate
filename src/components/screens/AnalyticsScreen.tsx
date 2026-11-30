import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Lock,
  PhoneCall,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AlertItem,
  BiometricReading,
  EmergencyContact,
  IndividualProfile,
  MetricCode,
  NotificationRule,
  RiskEvent,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { formatShortDateTime } from '../../lib/constants';
import { RiskBadge } from '../common/BrandAndFeedback';

interface AnalyticsScreenProps {
  person: IndividualProfile | null;
  readings: BiometricReading[];
  riskEvents: RiskEvent[];
  alerts: AlertItem[];
  emergencyContacts: EmergencyContact[];
  onRefresh: () => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  person,
  readings,
  riskEvents,
  alerts,
  emergencyContacts,
  onRefresh,
  onToast,
}) => {
  const [selectedMetric, setSelectedMetric] = useState<MetricCode>('blood_pressure');
  const [rules, setRules] = useState<NotificationRule[]>([]);
  const [savingRules, setSavingRules] = useState(false);

  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelation, setEcRelation] = useState('');

  useEffect(() => {
    api
      .getNotificationRules()
      .then((res) => setRules(res.rules))
      .catch(() => {});
  }, [person?.individual_id]);

  if (!person) return null;

  const series = readings
    .filter((r) => r.metric === selectedMetric)
    .slice(0, 10)
    .reverse();

  const vals = series.map((s) => s.value_numeric);
  const min = vals.length ? Math.min(...vals) : 0;
  const max = vals.length ? Math.max(...vals) : 100;
  const range = max - min || 1;
  const svgW = 560;
  const svgH = 180;
  const padX = 42;
  const padTop = 32;
  const padBottom = 26;

  const points = series
    .map((pt, i) => {
      const x = series.length > 1 ? padX + (i / (series.length - 1)) * (svgW - padX * 2) : svgW / 2;
      const y = svgH - padBottom - ((pt.value_numeric - min) / range) * (svgH - padTop - padBottom);
      return { x, y, pt };
    });

  const handleToggleRuleField = (
    ruleId: string,
    field: 'notify_me' | 'notify_family' | 'notify_doctor' | 'notify_institution'
  ) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.rule_id !== ruleId) return r;
        if (r.clinician_locked && (field === 'notify_me' || field === 'notify_institution')) {
          onToast('High-risk self & clinic alert routing is clinician-locked for safety.', 'info');
          return r;
        }
        return { ...r, [field]: !r[field] };
      })
    );
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    try {
      const res = await api.saveNotificationRules(rules);
      setRules(res.rules);
      onToast('Notification routing preferences saved.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save rules', 'error');
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ecName.trim() || !ecPhone.trim()) return;
    try {
      await api.addEmergencyContact({
        individual_id: person.individual_id,
        name: ecName.trim(),
        phone: ecPhone.trim(),
        relationship: ecRelation.trim() || 'Family',
      });
      setEcName('');
      setEcPhone('');
      setEcRelation('');
      onToast('Emergency contact added.', 'success');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add contact', 'error');
    }
  };

  const personContacts = emergencyContacts.filter((c) => c.individual_id === person.individual_id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
          Biometric Analytics, Risk Details &amp; Alert Rules
        </h1>
        <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
          7-day physiological trends, rule threshold trace (S14), and safety notification matrix (S4 / M3)
        </p>
      </div>

      {/* Trend Chart Card */}
      <div className="min-w-0 overflow-hidden rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] truncate">
              Biometric Trend Comparison
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['blood_pressure', 'Blood Pressure'],
                ['heart_rate', 'Heart Rate'],
                ['glucose', 'Glucose'],
                ['sleep_hours', 'Sleep'],
                ['spo2', 'SpO₂'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setSelectedMetric(code)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  selectedMetric === code
                    ? 'bg-[#0077b6] text-white border-[#0077b6]'
                    : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#E6F1F8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {points.length < 2 ? (
          <div className="p-8 text-center text-sm text-[#48657E] dark:text-[#95B3CC]">
            Log at least 2 {selectedMetric.replace('_', ' ')} readings to view the trend curve.
          </div>
        ) : (
          <div className="w-full rounded-xl overflow-hidden bg-[#F8FCFE] dark:bg-[#0D1C34] border border-[#E2EEF4] dark:border-[#1F375C] p-3">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 sm:h-48 block overflow-hidden">
              <defs>
                <linearGradient id="trendGrad" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#00bbf9" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#80ed99" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[padTop, (padTop + (svgH - padBottom)) / 2, svgH - padBottom].map((gy, idx) => (
                <line
                  key={idx}
                  x1={padX - 10}
                  x2={svgW - padX + 10}
                  y1={gy}
                  y2={gy}
                  stroke="currentColor"
                  strokeDasharray="3 4"
                  className="text-[#DCE9F0] dark:text-[#1F375C]"
                />
              ))}
              <polygon
                fill="url(#trendGrad)"
                points={`${points[0].x},${svgH - padBottom} ${points.map((p) => `${p.x},${p.y}`).join(' ')} ${
                  points[points.length - 1].x
                },${svgH - padBottom}`}
              />
              <polyline
                fill="none"
                stroke="#0077b6"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              />
              {points.map((p, idx) => (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r="4.5" fill="#00f5d4" stroke="#0077b6" strokeWidth="2" />
                  <text
                    x={p.x}
                    y={Math.max(15, p.y - 11)}
                    textAnchor="middle"
                    className="fill-[#0F2940] dark:fill-[#E6F1F8] text-[10px] font-bold"
                  >
                    {p.pt.value_numeric}
                    {p.pt.value_secondary ? `/${p.pt.value_secondary}` : ''}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* S14 Risk Details & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#ff8800]" />
              <span>Risk Threshold Breakdown (S14)</span>
            </h2>
            <RiskBadge level={person.current_risk} size="sm" />
          </div>
          {riskEvents.length === 0 ? (
            <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">No triggered risk events for {person.full_name}.</p>
          ) : (
            <div className="space-y-3">
              {riskEvents.map((ev) => (
                <div
                  key={ev.risk_event_id}
                  className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                      {ev.rule_name} (v{ev.rule_version})
                    </span>
                    <RiskBadge level={ev.risk_level} size="sm" />
                  </div>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC] font-mono-tabular">
                    Reading: {ev.reading_summary} · Limit: {ev.limit_summary} · Trend: {ev.trend}
                  </p>
                  <p className="text-[11px] text-[#5B7890] dark:text-[#86A4BE]">
                    Status: <strong>{ev.status}</strong> · {formatShortDateTime(ev.started_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* High-risk Alert Delivery Log */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
            <span>Notification Delivery Timeline</span>
          </h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">No alert dispatches logged.</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((al) => (
                <div
                  key={al.alert_id}
                  className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">{al.title}</p>
                    <span className="text-[11px] font-bold uppercase text-[#0077b6] dark:text-[#00f5d4]">
                      {al.channel} · {al.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">{al.detail}</p>
                  <p className="text-[11px] text-[#5B7890] dark:text-[#86A4BE]">
                    Recipient: {al.recipient_type} · {formatShortDateTime(al.sent_at)}
                    {al.acknowledged_by ? ` · Ack by ${al.acknowledged_by}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* S4 / M3 Risk Notification Rules Matrix */}
      <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Risk Notification Rules &amp; Safety Locks (S4 / M3)
            </h2>
            <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
              Configure who receives notifications at each risk tier. High-risk self &amp; clinic alerts remain locked for safety.
            </p>
          </div>
          <button
            type="button"
            disabled={savingRules}
            onClick={handleSaveRules}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm whitespace-nowrap shrink-0"
          >
            {savingRules ? 'Saving...' : 'Save Alert Rules'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#E2EEF4] dark:border-[#1F375C] text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">
                <th className="py-3 pr-4">Risk Tier</th>
                <th className="py-3 px-3">Notify Me</th>
                <th className="py-3 px-3">Notify Family</th>
                <th className="py-3 px-3">Notify Doctor</th>
                <th className="py-3 px-3">Notify Clinic</th>
                <th className="py-3 pl-3">Delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF5F9] dark:divide-[#1A2F52] text-sm">
              {rules.map((r) => (
                <tr key={r.rule_id}>
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2">
                      <RiskBadge level={r.risk_level} size="sm" />
                      {r.clinician_locked && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#48657E] dark:text-[#95B3CC]">
                          <Lock className="w-3 h-3" /> Clinician Locked
                        </span>
                      )}
                    </div>
                  </td>
                  {(['notify_me', 'notify_family', 'notify_doctor', 'notify_institution'] as const).map((field) => {
                    const locked = r.clinician_locked && (field === 'notify_me' || field === 'notify_institution');
                    return (
                      <td key={field} className="py-3.5 px-3">
                        <input
                          type="checkbox"
                          checked={r[field]}
                          disabled={locked}
                          aria-label={`${r.risk_level} ${field}`}
                          onChange={() => handleToggleRuleField(r.rule_id, field)}
                          className="w-5 h-5 accent-[#0077b6] cursor-pointer disabled:opacity-60"
                        />
                      </td>
                    );
                  })}
                  <td className="py-3.5 pl-3 font-mono-tabular text-xs text-[#48657E] dark:text-[#95B3CC]">
                    {r.delay_seconds}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Emergency Contacts CRUD */}
      <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-[#ff8800]" />
          <span>Emergency Contacts</span>
        </h2>

        <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Contact Name"
            value={ecName}
            onChange={(e) => setEcName(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
          />
          <input
            type="tel"
            required
            placeholder="Phone (+65 ...)"
            value={ecPhone}
            onChange={(e) => setEcPhone(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
          />
          <input
            type="text"
            placeholder="Relationship"
            value={ecRelation}
            onChange={(e) => setEcRelation(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Contact</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {personContacts.map((c) => (
            <div
              key={c.contact_id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
            >
              <div>
                <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                  {c.name} <span className="text-xs font-normal text-[#48657E]">({c.relationship})</span>
                </p>
                <p className="font-mono-tabular text-xs text-[#0077b6] dark:text-[#00f5d4]">{c.phone}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${c.name}`}
                onClick={async () => {
                  await api.deleteEmergencyContact(c.contact_id);
                  onToast('Emergency contact removed.', 'info');
                  await onRefresh();
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
