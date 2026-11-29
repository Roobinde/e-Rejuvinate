import React, { useEffect, useState } from 'react';
import {
  Check,
  Database,
  Edit3,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AlertItem,
  Appointment,
  AuditLogEntry,
  BiometricReading,
  DietLog,
  DoctorListing,
  IndividualProfile,
  MedicineItem,
  RiskRule,
  UserAccount,
  UserRole,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { formatShortDateTime } from '../../lib/constants';
import { ConfirmModal, RiskBadge } from '../common/BrandAndFeedback';

interface RecordsManagerScreenProps {
  currentUser: UserAccount;
  person: IndividualProfile | null;
  readings: BiometricReading[];
  dietLogs: DietLog[];
  medicines: MedicineItem[];
  alerts: AlertItem[];
  onRefresh: () => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type ManagerMode = 'records' | 'family_alerts' | 'doctor_console' | 'admin_console';

export const RecordsManagerScreen: React.FC<RecordsManagerScreenProps> = ({
  currentUser,
  person,
  readings,
  dietLogs,
  medicines,
  alerts,
  onRefresh,
  onToast,
}) => {
  const defaultMode: ManagerMode =
    currentUser.role === 'doctor' || currentUser.role === 'institution_admin'
      ? 'doctor_console'
      : currentUser.role === 'platform_admin'
      ? 'admin_console'
      : currentUser.role === 'family'
      ? 'family_alerts'
      : 'records';

  const [mode, setMode] = useState<ManagerMode>(defaultMode);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<'readings' | 'diet' | 'medicines' | 'appointments'>('readings');

  // Inline Reading Edit Modal
  const [editingReading, setEditingReading] = useState<BiometricReading | null>(null);
  const [editVal, setEditVal] = useState('');
  const [editSec, setEditSec] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ kind: string; id: string; label: string } | null>(null);

  // Care Portal & Admin Data
  const [carePatients, setCarePatients] = useState<IndividualProfile[]>([]);
  const [careAlerts, setCareAlerts] = useState<AlertItem[]>([]);
  const [careAppointments, setCareAppointments] = useState<Appointment[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserAccount[]>([]);
  const [adminDoctors, setAdminDoctors] = useState<DoctorListing[]>([]);
  const [riskRules, setRiskRules] = useState<RiskRule[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Doctor send recommendation form
  const [recPatientId, setRecPatientId] = useState('ind-mum');
  const [recTitle, setRecTitle] = useState('');
  const [recBody, setRecBody] = useState('');

  // Admin create risk rule form
  const [ruleName, setRuleName] = useState('');
  const [ruleMetric, setRuleMetric] = useState<BiometricReading['metric']>('blood_pressure');
  const [ruleThreshold, setRuleThreshold] = useState('160');

  const loadWorkspaceData = async () => {
    try {
      const [careRes, adminRes] = await Promise.all([api.getCarePortal(), api.getAdminOverview()]);
      setCarePatients(careRes.patients);
      setCareAlerts(careRes.alerts);
      setCareAppointments(careRes.appointments);
      setAdminUsers(adminRes.users);
      setAdminDoctors(adminRes.doctors);
      setRiskRules(adminRes.risk_rules);
      setAuditLogs(adminRes.audit_log);
    } catch {
      // ignore if restricted
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [currentUser.role, mode]);

  const query = search.toLowerCase().trim();
  const canClinicianAct = ['doctor', 'institution_admin', 'platform_admin'].includes(currentUser.role);
  const isAdmin = currentUser.role === 'platform_admin';

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'reading') await api.deleteReading(deleteTarget.id);
      else if (deleteTarget.kind === 'diet') await api.deleteDietLog(deleteTarget.id);
      else if (deleteTarget.kind === 'medicine') await api.deleteMedicine(deleteTarget.id);
      else if (deleteTarget.kind === 'appointment') await api.deleteAppointment(deleteTarget.id);
      else if (deleteTarget.kind === 'rule') await api.deleteRiskRule(deleteTarget.id);
      onToast(`${deleteTarget.label} deleted.`, 'info');
      setDeleteTarget(null);
      await onRefresh();
      await loadWorkspaceData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            Records Manager &amp; Care Consoles
          </h1>
          <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
            Full CRUD database inspector, Family Alert feed (S6/M6), Doctor Console (S7/S8/S15), and Admin Governance (S9–S11)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'records', label: 'Database CRUD', icon: Database },
            { id: 'family_alerts', label: 'Family Alerts', icon: Users },
            { id: 'doctor_console', label: 'Doctor & Clinic', icon: Stethoscope },
            { id: 'admin_console', label: 'Admin & Rules', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as ManagerMode)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-[#0077b6] text-white border-[#0077b6]'
                    : 'bg-white dark:bg-[#112240] text-[#0F2940] dark:text-[#E6F1F8] border-[#D8E7F0] dark:border-[#1F375C]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODE 1: SEARCHABLE DATABASE CRUD */}
      {mode === 'records' && (
        <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['readings', `Readings (${readings.length})`],
                  ['diet', `Diet Logs (${dietLogs.length})`],
                  ['medicines', `Medicines (${medicines.length})`],
                  ['appointments', `Appointments (${careAppointments.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEntityFilter(id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
                    entityFilter === id
                      ? 'bg-[#0077b6] text-white border-[#0077b6]'
                      : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#5B7890]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search records..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>
          </div>

          {entityFilter === 'readings' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[560px]">
                <thead>
                  <tr className="border-b border-[#E2EEF4] dark:border-[#1F375C] text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">
                    <th className="py-3">Metric</th>
                    <th className="py-3">Value</th>
                    <th className="py-3">Recorded</th>
                    <th className="py-3">Notes</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF5F9] dark:divide-[#1A2F52] text-sm">
                  {readings
                    .filter((r) => !query || `${r.metric} ${r.notes || ''}`.toLowerCase().includes(query))
                    .map((r) => (
                      <tr key={r.reading_id}>
                        <td className="py-3 font-semibold capitalize">{r.metric.replace('_', ' ')}</td>
                        <td className="py-3 font-mono-tabular">
                          {r.value_numeric}
                          {r.value_secondary ? `/${r.value_secondary}` : ''} {r.unit}
                        </td>
                        <td className="py-3 text-xs text-[#48657E] dark:text-[#95B3CC]">
                          {formatShortDateTime(r.recorded_at)}
                        </td>
                        <td className="py-3 text-xs text-[#48657E] dark:text-[#95B3CC]">{r.notes || '—'}</td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              aria-label="Edit reading"
                              onClick={() => {
                                setEditingReading(r);
                                setEditVal(String(r.value_numeric));
                                setEditSec(r.value_secondary ? String(r.value_secondary) : '');
                                setEditNotes(r.notes || '');
                              }}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#D8E7F0] dark:border-[#243E66] text-[#0077b6]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete reading"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'reading',
                                  id: r.reading_id,
                                  label: `${r.metric} reading`,
                                })
                              }
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#FFB899] text-[#B43C00]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {entityFilter === 'diet' && (
            <div className="space-y-2.5">
              {dietLogs
                .filter((d) => !query || `${d.log_date} ${d.meal_note || ''}`.toLowerCase().includes(query))
                .map((d) => (
                  <div
                    key={d.diet_log_id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {d.log_date} · Sugar {d.sugar_g}g · Salt {d.salt_g}g · Water {d.water_ml}ml
                      </p>
                      <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">{d.meal_note || 'No meal note'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'diet', id: d.diet_log_id, label: 'Diet log' })}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] text-[#B43C00]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          )}

          {entityFilter === 'medicines' && (
            <div className="space-y-2.5">
              {medicines
                .filter((m) => !query || m.name.toLowerCase().includes(query))
                .map((m) => (
                  <div
                    key={m.medicine_id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {m.name} ({m.dose}) · {m.schedule_time}
                      </p>
                      <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                        {m.frequency} · Today: {m.today_status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'medicine', id: m.medicine_id, label: m.name })}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] text-[#B43C00]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          )}

          {entityFilter === 'appointments' && (
            <div className="space-y-2.5">
              {careAppointments
                .filter((a) => !query || `${a.doctor_name} ${a.person_name}`.toLowerCase().includes(query))
                .map((a) => (
                  <div
                    key={a.appointment_id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {a.doctor_name} ({a.specialty}) — {a.person_name}
                      </p>
                      <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                        {formatShortDateTime(a.slot_start)} · Status: {a.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ kind: 'appointment', id: a.appointment_id, label: 'Appointment' })
                      }
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] text-[#B43C00]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: FAMILY ALERTS & CHECK-IN (S6 / M6) */}
      {mode === 'family_alerts' && (
        <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            Family Alert Feed &amp; Caregiver Check-In (S6 / M6)
          </h2>
          <div className="space-y-3">
            {(careAlerts.length > 0 ? careAlerts : alerts).map((al) => (
              <div
                key={al.alert_id}
                className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                      {al.person_name}
                    </span>
                    <RiskBadge level={al.risk_level} size="sm" />
                    <span className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">
                      {al.channel.toUpperCase()} · {al.status}
                    </span>
                  </div>
                  <p className="text-sm text-[#0F2940] dark:text-[#E6F1F8]">{al.title}</p>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">{al.detail}</p>
                </div>
                {al.status !== 'acknowledged' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.acknowledgeAlert(al.alert_id, 'Checked in by family caregiver');
                      onToast('Alert acknowledged.', 'success');
                      await onRefresh();
                      await loadWorkspaceData();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Check className="w-4 h-4" />
                    <span>Acknowledge Check-In</span>
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#11643A] dark:text-[#80ed99]">
                    Ack by {al.acknowledged_by || 'Caregiver'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODE 3: DOCTOR & CLINIC CONSOLE (S7 / S8 / S15) */}
      {mode === 'doctor_console' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Monitored Patient Triage Queue (S7 / S8)
            </h2>
            <div className="space-y-3">
              {carePatients.map((p) => (
                <div
                  key={p.individual_id}
                  className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                      {p.full_name} ({p.age_group} · {p.blood_group}
                      {p.rh_factor})
                    </p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      Conditions: {p.conditions.join(', ')}
                    </p>
                  </div>
                  <RiskBadge level={p.current_risk} size="sm" />
                </div>
              ))}
            </div>

            <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8] pt-3">
              Clinic Appointment Requests (S15)
            </h3>
            <div className="space-y-2.5">
              {careAppointments.map((apt) => (
                <div
                  key={apt.appointment_id}
                  className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm">
                      {apt.person_name} → {apt.doctor_name}
                    </p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      {formatShortDateTime(apt.slot_start)} · Status: <strong>{apt.status}</strong>
                    </p>
                  </div>
                  {canClinicianAct && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.decideAppointment(apt.appointment_id, 'accept');
                          onToast('Appointment confirmed.', 'success');
                          await loadWorkspaceData();
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-[#0077b6] text-white text-xs font-semibold"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.decideAppointment(apt.appointment_id, 'complete');
                          onToast('Marked completed.', 'success');
                          await loadWorkspaceData();
                        }}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold"
                      >
                        Complete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!canClinicianAct) {
                onToast('Sign in with Doctor or Clinic Admin demo role to send recommendations.', 'info');
                return;
              }
              try {
                await api.sendRecommendation(recPatientId, {
                  title: recTitle,
                  body: recBody,
                  risk_level: 'HIGH',
                });
                setRecTitle('');
                setRecBody('');
                onToast('Clinical recommendation sent to patient dashboard.', 'success');
                await onRefresh();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to send', 'error');
              }
            }}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Send Clinical Guidance (S8)
            </h2>
            {!canClinicianAct && (
              <p className="text-xs text-[#9A5B00] dark:text-[#FFD080] p-3 rounded-xl bg-[#FFF8EB] dark:bg-[#2F2411]">
                Viewing in read-only mode. Switch to the Doctor demo account on Sign In to publish clinician notes.
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Patient</label>
              <select
                value={recPatientId}
                onChange={(e) => setRecPatientId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              >
                {carePatients.map((p) => (
                  <option key={p.individual_id} value={p.individual_id}>
                    {p.full_name} ({p.current_risk})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Recommendation Title</label>
              <input
                type="text"
                required
                placeholder="e.g., Rest & Repeat BP Check"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Guidance Message</label>
              <textarea
                rows={4}
                required
                placeholder="Clear lifestyle, hydration, or clinic follow-up instructions..."
                value={recBody}
                onChange={(e) => setRecBody(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Approve &amp; Send Note</span>
            </button>
          </form>
        </div>
      )}

      {/* MODE 4: ADMIN, DOCTOR VERIFICATION, RISK RULES & AUDIT LOG (S9-S11) */}
      {mode === 'admin_console' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Doctor Licence Verification (S9)
              </h2>
              {adminDoctors.map((doc) => (
                <div
                  key={doc.doctor_id}
                  className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm">{doc.name}</p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      {doc.licence_number} · Status: <strong>{doc.verification_status}</strong>
                    </p>
                  </div>
                  {isAdmin && doc.verification_status !== 'verified' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.verifyDoctor(doc.doctor_id, 'verified');
                        onToast(`${doc.name} verified.`, 'success');
                        await loadWorkspaceData();
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-[#0077b6] text-white text-xs font-semibold"
                    >
                      Verify
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Clinical Risk Rules (S10)
              </h2>
              {isAdmin && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.createRiskRule({
                      name: ruleName,
                      metric: ruleMetric,
                      threshold_value: Number(ruleThreshold),
                      operator: '>=',
                      risk_level: 'HIGH',
                    });
                    setRuleName('');
                    onToast('New risk rule published.', 'success');
                    await loadWorkspaceData();
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  <input
                    type="text"
                    required
                    placeholder="Rule Name"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-xs"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Threshold"
                    value={ruleThreshold}
                    onChange={(e) => setRuleThreshold(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-xs font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3 rounded-xl bg-[#0077b6] text-white text-xs font-semibold"
                  >
                    Publish Rule
                  </button>
                </form>
              )}
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {riskRules.map((rr) => (
                  <div
                    key={rr.rule_id}
                    className="p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold">{rr.name}</p>
                      <p className="text-[#48657E] dark:text-[#95B3CC] font-mono-tabular">
                        {rr.metric} {rr.operator} {rr.threshold_value}
                        {rr.threshold_secondary ? ` / ${rr.threshold_secondary}` : ''} → {rr.risk_level}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'rule', id: rr.rule_id, label: rr.name })}
                        className="p-2 text-[#B43C00]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Audit Log (S11) */}
          <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Immutable Audit Log (S11) · {adminUsers.length} Registered Accounts
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {auditLogs.slice(0, 20).map((log) => (
                <div
                  key={log.audit_id}
                  className="p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <span>
                    <strong>{log.actor_name}</strong> ({log.actor_role}) · <code>{log.action}</code> on{' '}
                    {log.entity_name} — {log.reason}
                  </span>
                  <span className="font-mono-tabular text-[#5B7890]">{formatShortDateTime(log.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Reading Modal */}
      {editingReading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#112240] p-6 space-y-4 border border-[#D8E7F0] dark:border-[#1F375C]">
            <h3 className="font-display font-bold text-lg capitalize">
              Edit {editingReading.metric.replace('_', ' ')} Reading
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={editVal}
                onChange={(e) => setEditVal(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm"
              />
              {editingReading.metric === 'blood_pressure' && (
                <input
                  type="number"
                  value={editSec}
                  onChange={(e) => setEditSec(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm"
                />
              )}
            </div>
            <input
              type="text"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Notes"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingReading(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.updateReading(editingReading.reading_id, {
                    value_numeric: Number(editVal),
                    value_secondary: editSec ? Number(editSec) : undefined,
                    notes: editNotes,
                  });
                  setEditingReading(null);
                  onToast('Reading updated.', 'success');
                  await onRefresh();
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] text-white text-sm font-semibold"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        description={`Delete "${deleteTarget?.label || ''}" permanently from the database?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
