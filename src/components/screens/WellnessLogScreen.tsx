import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  Edit3,
  HeartPulse,
  Info,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Utensils,
  Watch,
  X,
} from 'lucide-react';
import type {
  BiometricReading,
  DietLog,
  HealthSkillDomain,
  HealthSkillMaster,
  IndividualProfile,
  MasteryLevel,
  MedicineItem,
  MetricCode,
  UserHealthSkill,
  WearableDevice,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { formatMonthYear, HEALTH_SKILL_DOMAINS, MASTERY_LABELS, MASTERY_SHORT } from '../../lib/constants';
import { ConfirmModal } from '../common/BrandAndFeedback';

interface WellnessLogScreenProps {
  person: IndividualProfile | null;
  devices: WearableDevice[];
  readings: BiometricReading[];
  dietLogs: DietLog[];
  medicines: MedicineItem[];
  onRefresh: () => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type LogSubTab = 'vitals' | 'diet' | 'medicines' | 'skills';

export const WellnessLogScreen: React.FC<WellnessLogScreenProps> = ({
  person,
  devices,
  readings,
  dietLogs,
  medicines,
  onRefresh,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<LogSubTab>('vitals');

  // Vitals Form
  const [metric, setMetric] = useState<MetricCode>('blood_pressure');
  const [valPrimary, setValPrimary] = useState('126');
  const [valSecondary, setValSecondary] = useState('82');
  const [readingNotes, setReadingNotes] = useState('');
  const [submittingVital, setSubmittingVital] = useState(false);
  const [syncingWearable, setSyncingWearable] = useState(false);

  // Diet Form
  const [dietDate, setDietDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sugarG, setSugarG] = useState('24');
  const [saltG, setSaltG] = useState('3.2');
  const [waterMl, setWaterMl] = useState('1800');
  const [mealNote, setMealNote] = useState('');
  const [editingDietId, setEditingDietId] = useState<string | null>(null);
  const [submittingDiet, setSubmittingDiet] = useState(false);

  // Medicine Form
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medFreq, setMedFreq] = useState('Daily');
  const [editingMedId, setEditingMedId] = useState<string | null>(null);
  const [submittingMed, setSubmittingMed] = useState(false);

  // Health Skills (M7 & M8)
  const [skills, setSkills] = useState<UserHealthSkill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<UserHealthSkill | null>(null);
  const [skillName, setSkillName] = useState('');
  const [skillDomain, setSkillDomain] = useState<HealthSkillDomain>('Nutrition');
  const [skillMastery, setSkillMastery] = useState<MasteryLevel>(3);
  const [skillFreq, setSkillFreq] = useState('Daily');
  const [skillNotes, setSkillNotes] = useState('');
  const [skillError, setSkillError] = useState('');
  const [masterSuggestions, setMasterSuggestions] = useState<HealthSkillMaster[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [deleteSkillId, setDeleteSkillId] = useState<string | null>(null);
  const [skillBusy, setSkillBusy] = useState(false);

  const loadSkills = async () => {
    if (!person) return;
    setSkillsLoading(true);
    try {
      const res = await api.getUserHealthSkills(person.individual_id);
      setSkills(res.skills);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load health skills', 'error');
    } finally {
      setSkillsLoading(false);
    }
  };

  useEffect(() => {
    loadSkills();
  }, [person?.individual_id]);

  // 300ms debounced autocomplete against /api/health-skills-master
  useEffect(() => {
    if (!skillModalOpen) return;
    const t = window.setTimeout(async () => {
      try {
        const res = await api.searchMasterSkills(skillName);
        setMasterSuggestions(res.skills);
      } catch {
        setMasterSuggestions([]);
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [skillName, skillModalOpen]);

  if (!person) return null;

  const activeDevice =
    devices.find((d) => d.individual_id === person.individual_id) || devices[0] || { device_id: 'dev-band-self' };

  const handleVitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(valPrimary);
    if (!Number.isFinite(num) || num < 0) {
      onToast('Enter a valid positive reading value.', 'error');
      return;
    }
    setSubmittingVital(true);
    try {
      const res = await api.logReading(activeDevice.device_id, {
        individual_id: person.individual_id,
        metric,
        value_numeric: num,
        value_secondary: metric === 'blood_pressure' ? Number(valSecondary) : undefined,
        notes: readingNotes.trim() || undefined,
      });
      await onRefresh();
      setReadingNotes('');
      if (res.currentRisk === 'HIGH') {
        onToast('Reading saved. High-risk threshold triggered — emergency routing active.', 'error');
      } else {
        onToast(`Vital logged. Risk level evaluated: ${res.currentRisk}.`, 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to log reading', 'error');
    } finally {
      setSubmittingVital(false);
    }
  };

  const handleWearableSync = async () => {
    setSyncingWearable(true);
    try {
      const res = await api.syncDeviceBiometrics(activeDevice.device_id, person.individual_id);
      await onRefresh();
      const count = res.readings?.length || 0;
      if (res.currentRisk === 'HIGH') {
        onToast(`Synced ${count} wearable readings. High-risk alert triggered.`, 'error');
      } else {
        onToast(`Synced ${count} wearable biometric readings (${res.currentRisk}).`, 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to synchronize wearable data', 'error');
    } finally {
      setSyncingWearable(false);
    }
  };

  const handleDietSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDiet(true);
    try {
      const payload = {
        individual_id: person.individual_id,
        log_date: dietDate,
        sugar_g: Number(sugarG) || 0,
        salt_g: Number(saltG) || 0,
        water_ml: Number(waterMl) || 0,
        meal_note: mealNote.trim() || undefined,
      };
      if (editingDietId) {
        await api.updateDietLog(editingDietId, payload);
        onToast('Diet entry updated.', 'success');
      } else {
        await api.createDietLog(payload);
        onToast('Diet & hydration entry logged.', 'success');
      }
      setEditingDietId(null);
      setMealNote('');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save diet log', 'error');
    } finally {
      setSubmittingDiet(false);
    }
  };

  const handleMedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !medDose.trim()) {
      onToast('Medicine name and dose are required.', 'error');
      return;
    }
    setSubmittingMed(true);
    try {
      if (editingMedId) {
        await api.updateMedicine(editingMedId, {
          name: medName.trim(),
          dose: medDose.trim(),
          schedule_time: medTime,
          frequency: medFreq,
        });
        onToast('Medicine reminder updated.', 'success');
      } else {
        await api.createMedicine({
          individual_id: person.individual_id,
          name: medName.trim(),
          dose: medDose.trim(),
          schedule_time: medTime,
          frequency: medFreq,
        });
        onToast('Medicine added to daily schedule.', 'success');
      }
      setEditingMedId(null);
      setMedName('');
      setMedDose('');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save medicine', 'error');
    } finally {
      setSubmittingMed(false);
    }
  };

  const openNewSkillModal = () => {
    setEditingSkill(null);
    setSkillName('');
    setSkillDomain('Nutrition');
    setSkillMastery(3);
    setSkillFreq('Daily');
    setSkillNotes('');
    setSkillError('');
    setSkillModalOpen(true);
  };

  const openEditSkillModal = (skill: UserHealthSkill) => {
    setEditingSkill(skill);
    setSkillName(skill.skill_name);
    setSkillDomain(skill.health_domain);
    setSkillMastery(skill.mastery_level);
    setSkillFreq(skill.target_frequency || 'Daily');
    setSkillNotes(skill.care_notes || '');
    setSkillError('');
    setSkillModalOpen(true);
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = skillName.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setSkillError('Skill name must be 2 to 60 characters.');
      return;
    }
    if (skillNotes.length > 400) {
      setSkillError('Care notes cannot exceed 400 characters.');
      return;
    }
    setSkillBusy(true);
    setSkillError('');
    try {
      const payload = {
        individual_id: person.individual_id,
        skill_name: trimmed,
        health_domain: skillDomain,
        mastery_level: skillMastery,
        target_frequency: skillFreq.trim() || undefined,
        care_notes: skillNotes.trim() || undefined,
      };
      if (editingSkill) {
        await api.updateUserHealthSkill(editingSkill.id, payload);
        onToast('Health skill updated.', 'success');
      } else {
        await api.createUserHealthSkill(payload);
        onToast('Health skill added to tracker.', 'success');
      }
      setSkillModalOpen(false);
      await loadSkills();
    } catch (err) {
      setSkillError(err instanceof Error ? err.message : 'Unable to save skill');
    } finally {
      setSkillBusy(false);
    }
  };

  const handleConfirmDeleteSkill = async () => {
    if (!deleteSkillId) return;
    setSkillBusy(true);
    try {
      await api.deleteUserHealthSkill(deleteSkillId, person?.individual_id);
      setDeleteSkillId(null);
      onToast('Health skill removed.', 'info');
      await loadSkills();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove skill', 'error');
    } finally {
      setSkillBusy(false);
    }
  };

  const metricHints: Record<MetricCode, { label: string; unit: string; defaultVal: string }> = {
    blood_pressure: { label: 'Blood Pressure (Systolic / Diastolic)', unit: 'mmHg', defaultVal: '126' },
    heart_rate: { label: 'Heart Rate', unit: 'bpm', defaultVal: '72' },
    glucose: { label: 'Blood Glucose', unit: 'mg/dL', defaultVal: '108' },
    sleep_hours: { label: 'Sleep Duration', unit: 'hours', defaultVal: '7.5' },
    spo2: { label: 'Blood Oxygen (SpO₂)', unit: '%', defaultVal: '98' },
    steps: { label: 'Daily Steps', unit: 'steps', defaultVal: '7500' },
    hrv: { label: 'Heart Rate Variability (HRV)', unit: 'ms', defaultVal: '46' },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            Wellness, Vitals &amp; Health Skills
          </h1>
          <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
            Logging for <strong>{person.full_name}</strong> ({person.relation_label}) · Instant Risk Engine evaluation
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Logging forms">
          {(
            [
              { id: 'vitals', label: 'Vitals', icon: HeartPulse },
              { id: 'diet', label: 'Diet & Water', icon: Utensils },
              { id: 'medicines', label: 'Medicines', icon: Pill },
              { id: 'skills', label: 'Health Skills', icon: Award },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0077b6] text-white border-[#0077b6]'
                    : 'bg-white dark:bg-[#112240] text-[#0F2940] dark:text-[#E6F1F8] border-[#D8E7F0] dark:border-[#1F375C] hover:border-[#00bbf9]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VITALS FORM */}
      {subTab === 'vitals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleVitalSubmit}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Record Biometric Reading</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1.5">
                Metric Type
              </label>
              <select
                value={metric}
                onChange={(e) => {
                  const next = e.target.value as MetricCode;
                  setMetric(next);
                  setValPrimary(metricHints[next].defaultVal);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm text-[#0F2940] dark:text-[#E6F1F8]"
              >
                {Object.entries(metricHints).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1.5">
                  {metric === 'blood_pressure' ? 'Systolic (mmHg)' : `Value (${metricHints[metric].unit})`}
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={valPrimary}
                  onChange={(e) => setValPrimary(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm text-[#0F2940] dark:text-[#E6F1F8]"
                />
              </div>

              {metric === 'blood_pressure' && (
                <div>
                  <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1.5">
                    Diastolic (mmHg)
                  </label>
                  <input
                    type="number"
                    required
                    value={valSecondary}
                    onChange={(e) => setValSecondary(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm text-[#0F2940] dark:text-[#E6F1F8]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1.5">
                Context Notes (optional)
              </label>
              <input
                type="text"
                maxLength={240}
                placeholder="e.g., After 15 min morning walk or fasting"
                value={readingNotes}
                onChange={(e) => setReadingNotes(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm text-[#0F2940] dark:text-[#E6F1F8]"
              />
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={submittingVital}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submittingVital ? 'Evaluating Risk...' : 'Save & Evaluate Risk'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMetric('blood_pressure');
                  setValPrimary('172');
                  setValSecondary('106');
                  setReadingNotes('Simulated high-BP reading test');
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] hover:bg-[#F4F9FB] dark:hover:bg-[#172C4E] whitespace-nowrap shrink-0"
              >
                Test High-Risk BP
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                  Recent Logged Readings ({readings.length})
                </h3>
                <p className="text-xs text-[#48657E] dark:text-[#95B3CC] inline-flex items-center gap-1.5 mt-0.5">
                  <Watch className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#00f5d4]" />
                  <span>
                    {'model' in activeDevice && activeDevice.model ? activeDevice.model : 'Connected Wearable'} · Last sync{' '}
                    {new Date(person.last_sync_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleWearableSync}
                disabled={syncingWearable}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${syncingWearable ? 'animate-spin' : ''}`} />
                <span>{syncingWearable ? 'Syncing Wearable...' : 'Sync Wearable Data'}</span>
              </button>
            </div>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {readings.slice(0, 12).map((r) => (
                <div
                  key={r.reading_id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F2940] dark:text-[#E6F1F8] capitalize">
                      {r.metric.replace('_', ' ')}
                    </p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      {new Date(r.recorded_at).toLocaleString()} {r.notes ? `· ${r.notes}` : ''}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-bold text-sm text-[#0077b6] dark:text-[#00f5d4] whitespace-nowrap">
                    {r.value_numeric}
                    {r.value_secondary ? `/${r.value_secondary}` : ''} {r.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DIET & WATER FORM */}
      {subTab === 'diet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleDietSubmit}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              {editingDietId ? 'Edit Diet & Hydration Log' : 'Daily Diet & Hydration Log'}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Log Date</label>
              <input
                type="date"
                required
                value={dietDate}
                onChange={(e) => setDietDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm text-[#0F2940] dark:text-[#E6F1F8]"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Sugar (g)</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={sugarG}
                  onChange={(e) => setSugarG(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Salt (g)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={50}
                  value={saltG}
                  onChange={(e) => setSaltG(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Water (ml)</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] font-mono-tabular text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Meal Summary</label>
              <input
                type="text"
                placeholder="e.g., Steamed greens, oats, fresh berries"
                value={mealNote}
                onChange={(e) => setMealNote(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submittingDiet}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm whitespace-nowrap shrink-0"
              >
                {submittingDiet ? 'Saving...' : editingDietId ? 'Update Entry' : 'Log Nutrition'}
              </button>
              {editingDietId && (
                <button
                  type="button"
                  onClick={() => setEditingDietId(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-3">
            <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">Diet History</h3>
            {dietLogs.map((d) => (
              <div
                key={d.diet_log_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
              >
                <div>
                  <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                    {d.log_date} · <span className="font-mono-tabular">{d.water_ml} ml</span> water
                  </p>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC] font-mono-tabular">
                    Sugar: {d.sugar_g}g · Salt: {d.salt_g}g {d.meal_note ? `· ${d.meal_note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Edit diet log"
                    onClick={() => {
                      setEditingDietId(d.diet_log_id);
                      setDietDate(d.log_date);
                      setSugarG(String(d.sugar_g));
                      setSaltG(String(d.salt_g));
                      setWaterMl(String(d.water_ml));
                      setMealNote(d.meal_note || '');
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#D8E7F0] dark:border-[#243E66] text-[#0077b6] dark:text-[#6CD4FF]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete diet log"
                    onClick={async () => {
                      await api.deleteDietLog(d.diet_log_id);
                      onToast('Diet entry removed.', 'info');
                      await onRefresh();
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEDICINES FORM */}
      {subTab === 'medicines' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleMedSubmit}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              {editingMedId ? 'Edit Medicine Reminder' : 'Add Medicine Reminder'}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Medicine Name</label>
              <input
                type="text"
                required
                placeholder="e.g., Amlodipine"
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Dose</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 5 mg"
                  value={medDose}
                  onChange={(e) => setMedDose(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Schedule Time</label>
                <input
                  type="time"
                  required
                  value={medTime}
                  onChange={(e) => setMedTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Frequency</label>
              <select
                value={medFreq}
                onChange={(e) => setMedFreq(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              >
                <option>Daily</option>
                <option>Twice daily</option>
                <option>With dinner</option>
                <option>As needed</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submittingMed}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm whitespace-nowrap shrink-0"
            >
              {submittingMed ? 'Saving...' : editingMedId ? 'Save Changes' : 'Add Medicine'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-3">
            <h3 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Active Medication Schedule
            </h3>
            {medicines.map((m) => (
              <div
                key={m.medicine_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]"
              >
                <div>
                  <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                    {m.name} · {m.dose}
                  </p>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                    {m.schedule_time} · {m.frequency} · Status: <strong>{m.today_status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.logMedicineAction(m.medicine_id, m.today_status === 'taken' ? 'pending' : 'taken');
                      await onRefresh();
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#0077b6] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{m.today_status === 'taken' ? 'Taken' : 'Take'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Edit medicine"
                    onClick={() => {
                      setEditingMedId(m.medicine_id);
                      setMedName(m.name);
                      setMedDose(m.dose);
                      setMedTime(m.schedule_time);
                      setMedFreq(m.frequency);
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#D8E7F0] dark:border-[#243E66]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete medicine"
                    onClick={async () => {
                      await api.deleteMedicine(m.medicine_id);
                      onToast('Medicine removed.', 'info');
                      await onRefresh();
                    }}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HEALTH SKILLS TRACKER (M7 & M8) */}
      {subTab === 'skills' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                  My Health Skills (Rejuvenation &amp; Self-Management)
                </h2>
                <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                  Track daily wellness habits, dietary skills, and chronic self-care mastery (1–5).
                </p>
              </div>
              <button
                type="button"
                onClick={openNewSkillModal}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Health Skill</span>
              </button>
            </div>

            {skillsLoading ? (
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">Loading health skills...</p>
            ) : skills.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#B4D4E6] dark:border-[#244370] p-8 text-center">
                <Award className="w-10 h-10 mx-auto text-[#0077b6] dark:text-[#00f5d4] mb-2" />
                <p className="font-semibold text-[#0F2940] dark:text-[#E6F1F8]">
                  No health skills tracked yet
                </p>
                <p className="text-sm text-[#48657E] dark:text-[#95B3CC] mt-1">
                  Add your first rejuvenation skill such as Glycemic Meal Planning or Blood Pressure Self-Monitoring.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {skills.map((sk) => (
                  <div
                    key={sk.id}
                    className="rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0077b6] dark:text-[#00f5d4]">
                            {sk.health_domain}
                          </span>
                          <h3 className="font-display font-bold text-base text-[#0F2940] dark:text-[#E6F1F8] mt-0.5">
                            {sk.skill_name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditSkillModal(sk)}
                            aria-label={`Edit ${sk.skill_name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#243E66] text-[#0077b6] dark:text-[#6CD4FF]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSkillId(sk.id)}
                            aria-label={`Delete ${sk.skill_name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-[#112240] border border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-[#0F2940] dark:text-[#E6F1F8]">
                            {MASTERY_SHORT[sk.mastery_level]}
                          </span>
                          {sk.target_frequency && (
                            <span className="text-[#48657E] dark:text-[#95B3CC]">{sk.target_frequency}</span>
                          )}
                        </div>
                        <div className="h-2 rounded-full bg-[#DCEBF3] dark:bg-[#0D1C34] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0077b6] via-[#00bbf9] to-[#80ed99]"
                            style={{ width: `${(sk.mastery_level / 5) * 100}%` }}
                          />
                        </div>
                      </div>

                      {sk.care_notes && (
                        <p className="mt-2.5 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                          {sk.care_notes}
                        </p>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5B7890] dark:text-[#86A4BE]">
                      Updated {formatMonthYear(sk.updated_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Mandatory HS-FR-06 Non-Diagnostic Disclaimer */}
            <div className="mt-5 rounded-xl bg-[#EAF5FA] dark:bg-[#162C4E] border border-[#D4E7F2] dark:border-[#244370] p-3.5 flex items-start gap-2.5 text-xs text-[#34516A] dark:text-[#A9C4DA]">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0077b6] dark:text-[#00f5d4]" />
              <p>
                <strong>Self-Management Tracking Notice (HS-FR-06):</strong> Health Skills mastery ratings represent
                personal self-management habits and wellness routines only. They are non-diagnostic and do not replace
                professional clinical assessment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* M8 Add / Edit Health Skill Modal */}
      {skillModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="skill-modal-title"
        >
          <form
            onSubmit={handleSaveSkill}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 id="skill-modal-title" className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                {editingSkill ? 'Edit Health Skill' : 'Add Health Skill'}
              </h3>
              <button
                type="button"
                onClick={() => setSkillModalOpen(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#48657E] hover:bg-[#F4F9FB] dark:hover:bg-[#183056]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {skillError && (
              <div className="p-3 rounded-xl bg-[#FFF1EB] dark:bg-[#3A1A14] border border-[#FFB899] text-xs font-medium text-[#B43C00] dark:text-[#FFA27A]">
                {skillError}
              </div>
            )}

            <div className="relative">
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">
                Skill Name (2–60 chars, searchable)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#5B7890]" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={skillName}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSkillName(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Start typing e.g. Glycemic, Blood Pressure, Sleep..."
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
              {showSuggestions && masterSuggestions.length > 0 && (
                <div className="mt-1 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#0D1C34] shadow-lg max-h-40 overflow-y-auto divide-y divide-[#EEF5F9] dark:divide-[#1A2F52]">
                  {masterSuggestions.map((s) => (
                    <button
                      key={s.skill_id}
                      type="button"
                      onClick={() => {
                        setSkillName(s.skill_name);
                        setSkillDomain(s.health_domain);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#EAF5FA] dark:hover:bg-[#172C4E] flex items-center justify-between"
                    >
                      <span className="font-semibold text-[#0F2940] dark:text-[#E6F1F8]">{s.skill_name}</span>
                      <span className="text-[#0077b6] dark:text-[#00f5d4]">{s.health_domain}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">
                  Health Domain
                </label>
                <select
                  value={skillDomain}
                  onChange={(e) => setSkillDomain(e.target.value as HealthSkillDomain)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                >
                  {HEALTH_SKILL_DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">
                  Target Frequency
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={skillFreq}
                  onChange={(e) => setSkillFreq(e.target.value)}
                  placeholder="e.g., Daily, 3x / week"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
            </div>

            {/* Segmented Control 1-5 with exact HS-FR-02 labels */}
            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1.5">
                Mastery Level (1–5)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as MasteryLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSkillMastery(lvl)}
                    className={`min-h-[44px] rounded-xl border font-mono-tabular font-bold text-sm transition-colors ${
                      skillMastery === lvl
                        ? 'bg-[#0077b6] text-white border-[#0077b6]'
                        : 'bg-[#F8FCFE] dark:bg-[#0D1C34] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#E6F1F8]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs font-medium text-[#0077b6] dark:text-[#00f5d4]">
                {MASTERY_LABELS[skillMastery]}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">
                Care Notes (up to 400 chars)
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={skillNotes}
                onChange={(e) => setSkillNotes(e.target.value)}
                placeholder="Notes on triggers, routines, or clinician guidance..."
                className="w-full p-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSkillModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={skillBusy}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm whitespace-nowrap shrink-0"
              >
                {skillBusy ? 'Saving...' : editingSkill ? 'Update Skill' : 'Save Skill'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteSkillId)}
        title="Remove Health Skill"
        description="Remove this health skill from your tracker?"
        confirmLabel="Remove"
        destructive
        loading={skillBusy}
        onCancel={() => setDeleteSkillId(null)}
        onConfirm={handleConfirmDeleteSkill}
      />
    </div>
  );
};
