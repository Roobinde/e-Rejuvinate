import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Battery,
  Bluetooth,
  Check,
  Clock,
  Droplets,
  HeartPulse,
  MessageCircle,
  Moon,
  PhoneCall,
  Pill,
  Plus,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import type {
  AlertItem,
  BiometricReading,
  DietLog,
  EmergencyContact,
  IndividualProfile,
  MedicineItem,
  RecommendationItem,
  RiskEvent,
  WearableDevice,
} from '../../types/erejuvinate';
import { formatShortDateTime, getRiskMeta, SPECIAL_NEEDS } from '../../lib/constants';
import { ConcentricWearableRings, RiskBadge, SkeletonBlock, Sparkline } from '../common/BrandAndFeedback';

interface DashboardScreenProps {
  people: IndividualProfile[];
  activePersonId: string;
  onSelectPerson: (id: string) => void;
  person: IndividualProfile | null;
  readings: BiometricReading[];
  alerts: AlertItem[];
  riskEvents: RiskEvent[];
  medicines: MedicineItem[];
  dietLogs: DietLog[];
  recommendations: RecommendationItem[];
  devices: WearableDevice[];
  emergencyContacts: EmergencyContact[];
  loading: boolean;
  onCancelSafe: (eventId: string) => Promise<void>;
  onAcknowledgeAlert: (alertId: string, note: string) => Promise<void>;
  onMedicineAction: (medId: string, status: MedicineItem['today_status']) => Promise<void>;
  onNavigate: (tab: string) => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  people,
  activePersonId,
  onSelectPerson,
  person,
  readings,
  alerts,
  riskEvents,
  medicines,
  dietLogs,
  recommendations,
  devices,
  emergencyContacts,
  loading,
  onCancelSafe,
  onAcknowledgeAlert,
  onMedicineAction,
  onNavigate,
  onToast,
}) => {
  const [countdown, setCountdown] = useState(45);
  const [actionBusy, setActionBusy] = useState(false);

  const activeHighRiskEvent = riskEvents.find((e) => e.risk_level === 'HIGH' && e.status === 'open');

  useEffect(() => {
    if (!activeHighRiskEvent) return;
    setCountdown(45);
    const id = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeHighRiskEvent?.risk_event_id]);

  if (loading || !person) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-14 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SkeletonBlock className="lg:col-span-5 h-64" />
          <SkeletonBlock className="lg:col-span-7 h-64" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
      </div>
    );
  }

  const latestMetric = (metric: BiometricReading['metric']) =>
    readings.find((r) => r.metric === metric);

  const metricSeries = (metric: BiometricReading['metric']) =>
    readings
      .filter((r) => r.metric === metric)
      .slice(0, 7)
      .reverse()
      .map((r) => r.value_numeric);

  const hr = latestMetric('heart_rate');
  const bp = latestMetric('blood_pressure');
  const gl = latestMetric('glucose');
  const sl = latestMetric('sleep_hours');
  const sp = latestMetric('spo2');
  const st = latestMetric('steps');

  const todayDiet = dietLogs[0];
  const waterPct = todayDiet ? Math.round((todayDiet.water_ml / 2000) * 100) : 72;
  const sleepPct = sl ? Math.round((sl.value_numeric / 8) * 100) : 82;
  const readinessScore =
    person.current_risk === 'HIGH'
      ? 54
      : person.current_risk === 'MEDIUM'
      ? 74
      : person.current_risk === 'LOW'
      ? 88
      : 94;

  const personDevice = devices.find((d) => d.individual_id === person.individual_id) || devices[0];
  const primaryContact =
    emergencyContacts.find((c) => c.individual_id === person.individual_id) || emergencyContacts[0];
  const openAlert = alerts.find((a) => a.status !== 'acknowledged');
  const riskMeta = getRiskMeta(person.current_risk);

  const handleSafeCancel = async () => {
    if (!activeHighRiskEvent) return;
    setActionBusy(true);
    try {
      await onCancelSafe(activeHighRiskEvent.risk_event_id);
      onToast('Safety check confirmed. Risk escalation paused.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to cancel alert', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAck = async () => {
    if (!openAlert) return;
    setActionBusy(true);
    try {
      await onAcknowledgeAlert(openAlert.alert_id, 'Checked in from Home Dashboard');
      onToast('Alert acknowledged and logged.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to acknowledge alert', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Family Switcher + Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Tracked family members">
          {people.map((p) => {
            const active = p.individual_id === activePersonId;
            const MemberIcon = p.relation_label === 'Me' ? User : Users;
            return (
              <button
                key={p.individual_id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectPerson(p.individual_id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0077b6] text-white border-[#0077b6] shadow-sm'
                    : 'bg-white dark:bg-[#112240] text-[#0F2940] dark:text-[#E6F1F8] border-[#D8E7F0] dark:border-[#1F375C] hover:border-[#00bbf9]'
                }`}
              >
                <MemberIcon className="w-4 h-4 shrink-0" />
                <span>{p.relation_label}</span>
                <span className="text-xs opacity-80 font-normal hidden sm:inline">({p.full_name.split(' ')[0]})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('log')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Log Vitals</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('coach')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] hover:border-[#00bbf9] text-[#0077b6] dark:text-[#6CD4FF] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask AI Coach</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('whatsapp')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EAFBF1] dark:bg-[#0F2D27] border border-[#A7EBC3] dark:border-[#1F5C4D] hover:border-[#25D366] text-[#11643A] dark:text-[#80ed99] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Chat</span>
          </button>
        </div>
      </div>

      {/* High Risk Escalation Banner (S3 / FR-15) */}
      {activeHighRiskEvent && (
        <section
          aria-live="assertive"
          className="rounded-2xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#2F1510] p-5 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#C9441A] text-white flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display text-base font-bold text-[#9A2D0C] dark:text-[#FFB399]">
                    High-Risk Alert: {activeHighRiskEvent.rule_name}
                  </h2>
                  <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#112240] text-[#B43C00] dark:text-[#FFA27A]">
                    Escalating in {countdown}s
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#6B2714] dark:text-[#FFD6C9]">
                  {person.full_name} recorded <strong>{activeHighRiskEvent.reading_summary}</strong> (limit:{' '}
                  {activeHighRiskEvent.limit_summary}). Notify rule routes to family &amp; care clinic.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleSafeCancel}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#E6F1F8] font-semibold text-sm hover:bg-[#F4F9FB] transition-colors whitespace-nowrap shrink-0"
              >
                Cancel, I am fine
              </button>
              {primaryContact && (
                <a
                  href={`tel:${primaryContact.phone.replace(/\s+/g, '')}`}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Call {primaryContact.name.split(' ')[0]}</span>
                </a>
              )}
              {openAlert && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleAck}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  Acknowledge
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Hero Row: Readiness Wearable Rings + Risk Status Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 min-w-0 overflow-hidden rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
          <ConcentricWearableRings
            readiness={readinessScore}
            hydrationPct={waterPct}
            sleepPct={sleepPct}
            riskLevel={person.current_risk}
          />
          <div className="flex-1 w-full min-w-0 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#48657E] dark:text-[#95B3CC] truncate">
                  Rejuvenation Readiness
                </p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F2940] dark:text-[#E6F1F8] truncate">
                  {person.full_name}
                </h2>
              </div>
              <RiskBadge level={person.current_risk} size="sm" />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#48657E] dark:text-[#95B3CC] min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00bbf9] shrink-0" /> Readiness Score
                </span>
                <span className="font-mono-tabular font-semibold text-[#0F2940] dark:text-[#E6F1F8] shrink-0">
                  {readinessScore}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#48657E] dark:text-[#95B3CC] min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00f5d4] shrink-0" /> Daily Hydration
                </span>
                <span className="font-mono-tabular font-semibold text-[#0F2940] dark:text-[#E6F1F8] shrink-0">
                  {todayDiet ? `${todayDiet.water_ml} ml` : '1,450 ml'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#48657E] dark:text-[#95B3CC] min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#80ed99] shrink-0" /> Sleep Target
                </span>
                <span className="font-mono-tabular font-semibold text-[#0F2940] dark:text-[#E6F1F8] shrink-0">
                  {sl ? `${sl.value_numeric} h` : '7.1 h'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2EEF4] dark:border-[#1F375C] flex items-center justify-between gap-2 text-xs text-[#48657E] dark:text-[#95B3CC]">
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <Bluetooth className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#00f5d4] shrink-0" />
                <span className="truncate">{personDevice ? personDevice.model : 'e-Rejuvenate Band'}</span>
              </span>
              {personDevice && (
                <span className="flex items-center gap-1 font-mono-tabular shrink-0">
                  <Battery className="w-3.5 h-3.5 text-[#11643A] dark:text-[#80ed99]" />
                  {personDevice.battery_percent}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Profile & Active Risk Breakdown Card */}
        <div className="lg:col-span-7 min-w-0 overflow-hidden rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#48657E] dark:text-[#95B3CC]">
                Clinical Profile &amp; Active Thresholds
              </p>
              <h3 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] mt-0.5">
                Age {person.age_group} · Blood {person.blood_group}
                {person.rh_factor} · {person.country_code} ({person.preferred_currency})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#1F375C] text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] hover:bg-[#F4F9FB] dark:hover:bg-[#183056] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Why this risk?</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {person.conditions.map((code) => {
              const label = SPECIAL_NEEDS.find((s) => s.code === code)?.label || code;
              return (
                <span
                  key={code}
                  className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#EAF5FA] dark:bg-[#162C4E] text-[#0F2940] dark:text-[#CBE3F4] border border-[#D4E7F2] dark:border-[#244370]"
                >
                  {label}
                </span>
              );
            })}
          </div>

          {/* Latest Active Event or Recommendation */}
          <div className={`rounded-xl border p-4 ${riskMeta.bgClass}`}>
            {riskEvents[0] ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className={`text-xs font-bold uppercase tracking-wide ${riskMeta.textClass}`}>
                    Latest Triggered Rule · {riskEvents[0].rule_name}
                  </p>
                  <p className="text-sm text-[#0F2940] dark:text-[#E6F1F8] mt-0.5">
                    Reading <strong className="font-mono-tabular">{riskEvents[0].reading_summary}</strong> vs limit{' '}
                    <span className="font-mono-tabular">{riskEvents[0].limit_summary}</span> ({riskEvents[0].trend})
                  </p>
                </div>
                <span className="text-xs text-[#48657E] dark:text-[#95B3CC] whitespace-nowrap">
                  {formatShortDateTime(riskEvents[0].started_at)}
                </span>
              </div>
            ) : (
              <p className="text-sm font-medium text-[#11643A] dark:text-[#80ed99]">
                All recent readings are comfortably inside safe personal bounds.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('care')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] hover:bg-[#E7F3F8] dark:hover:bg-[#1E3760] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Stethoscope className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4] shrink-0" />
              <span className="truncate">Book Doctor</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('whatsapp')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#EAFBF1] dark:bg-[#0F2D27] hover:bg-[#DCF7E8] dark:hover:bg-[#153D34] text-xs font-semibold text-[#11643A] dark:text-[#80ed99] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('log')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] hover:bg-[#E7F3F8] dark:hover:bg-[#1E3760] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Utensils className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4] shrink-0" />
              <span className="truncate">Diet &amp; Skills</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] hover:bg-[#E7F3F8] dark:hover:bg-[#1E3760] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <AlertTriangle className="w-4 h-4 text-[#ff8800] shrink-0" />
              <span className="truncate">Alert Rules</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6 Biometric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {[
          {
            title: 'Heart Rate',
            value: hr ? `${hr.value_numeric}` : '--',
            unit: 'bpm',
            series: metricSeries('heart_rate'),
            stroke: '#0077b6',
            icon: HeartPulse,
            time: hr ? formatShortDateTime(hr.recorded_at) : 'No data',
          },
          {
            title: 'Blood Pressure',
            value: bp ? `${bp.value_numeric}/${bp.value_secondary ?? 80}` : '--',
            unit: 'mmHg',
            series: metricSeries('blood_pressure'),
            stroke: person.current_risk === 'HIGH' ? '#ff8800' : '#00bbf9',
            icon: Activity,
            time: bp ? formatShortDateTime(bp.recorded_at) : 'No data',
          },
          {
            title: 'Blood Glucose',
            value: gl ? `${gl.value_numeric}` : '--',
            unit: 'mg/dL',
            series: metricSeries('glucose'),
            stroke: '#00f5d4',
            icon: Droplets,
            time: gl ? formatShortDateTime(gl.recorded_at) : 'No data',
          },
          {
            title: 'Sleep Duration',
            value: sl ? `${sl.value_numeric}` : '--',
            unit: 'hrs',
            series: metricSeries('sleep_hours'),
            stroke: '#80ed99',
            icon: Moon,
            time: sl ? formatShortDateTime(sl.recorded_at) : 'No data',
          },
          {
            title: 'Blood Oxygen (SpO₂)',
            value: sp ? `${sp.value_numeric}` : '98',
            unit: '%',
            series: metricSeries('spo2'),
            stroke: '#00bbf9',
            icon: Activity,
            time: sp ? formatShortDateTime(sp.recorded_at) : 'Band auto-sync',
          },
          {
            title: 'Daily Steps',
            value: st ? st.value_numeric.toLocaleString() : '6,420',
            unit: 'steps',
            series: metricSeries('steps'),
            stroke: '#80ed99',
            icon: Clock,
            time: st ? formatShortDateTime(st.recorded_at) : 'Today',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="min-w-0 overflow-hidden rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] truncate">{card.title}</p>
                  <div className="mt-1 flex items-baseline gap-1.5 min-w-0">
                    <span className="font-mono-tabular text-xl sm:text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8] truncate">
                      {card.value}
                    </span>
                    <span className="text-xs font-medium text-[#48657E] dark:text-[#95B3CC] shrink-0">{card.unit}</span>
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[#EAF5FA] dark:bg-[#162C4E] flex items-center justify-center text-[#0077b6] dark:text-[#00f5d4] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="w-full rounded-xl overflow-hidden bg-[#F4F9FB] dark:bg-[#0D1E38] px-2.5 py-1.5 border border-[#E2EEF4] dark:border-[#1F375C]">
                <Sparkline values={card.series.length > 1 ? card.series : [60, 62, 61, 63]} stroke={card.stroke} />
              </div>
              <p className="text-[11px] text-[#5B7890] dark:text-[#86A4BE] truncate">Last synced {card.time}</p>
            </div>
          );
        })}
      </div>

      {/* Bottom Row: Today's Medicine Minder + Diet & Clinician Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Medicines */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Pill className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
              <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Medicine Minder Today
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('log')}
              className="text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] hover:underline"
            >
              Manage schedule
            </button>
          </div>
          {medicines.length === 0 ? (
            <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">No medicines scheduled for {person.full_name}.</p>
          ) : (
            <div className="space-y-3">
              {medicines.map((m) => (
                <div
                  key={m.medicine_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                      {m.name} <span className="font-normal text-[#48657E] dark:text-[#95B3CC]">({m.dose})</span>
                    </p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC] font-mono-tabular">
                      {m.schedule_time} · {m.frequency}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMedicineAction(m.medicine_id, m.today_status === 'taken' ? 'pending' : 'taken')}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        m.today_status === 'taken'
                          ? 'bg-[#11643A] text-white'
                          : 'bg-[#0077b6] hover:bg-[#005f92] text-white'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{m.today_status === 'taken' ? 'Taken' : 'Mark Taken'}</span>
                    </button>
                    {m.today_status !== 'taken' && (
                      <button
                        type="button"
                        onClick={() => onMedicineAction(m.medicine_id, 'snoozed')}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8E7F0] dark:border-[#294773] text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] hover:bg-white dark:hover:bg-[#112240] whitespace-nowrap shrink-0"
                      >
                        {m.today_status === 'snoozed' ? 'Snoozed' : 'Snooze'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Clinician Recommendations & Diet Snapshot */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Doctor Recommendations &amp; Nutrition
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('programs')}
                className="text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] hover:underline"
              >
                Guided wellness
              </button>
            </div>
            {recommendations.length > 0 ? (
              <div className="space-y-3">
                {recommendations.slice(0, 2).map((rec) => (
                  <div
                    key={rec.recommendation_id}
                    className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#0F2940] dark:text-[#E6F1F8]">{rec.title}</p>
                      <span className="text-[11px] font-medium text-[#0077b6] dark:text-[#6CD4FF] whitespace-nowrap">
                        {rec.author_doctor}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">{rec.body}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">No pending clinician notes.</p>
            )}
          </div>

          {todayDiet && (
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E2EEF4] dark:border-[#1F375C] text-center">
              <div className="p-2.5 rounded-xl bg-[#EAF5FA] dark:bg-[#162C4E]">
                <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Sugar</p>
                <p className="font-mono-tabular font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                  {todayDiet.sugar_g} g
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF5FA] dark:bg-[#162C4E]">
                <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Salt</p>
                <p className="font-mono-tabular font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                  {todayDiet.salt_g} g
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF5FA] dark:bg-[#162C4E]">
                <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Water</p>
                <p className="font-mono-tabular font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                  {todayDiet.water_ml} ml
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
