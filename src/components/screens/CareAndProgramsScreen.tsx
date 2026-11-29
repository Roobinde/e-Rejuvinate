import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Play,
  Stethoscope,
  Video,
  X,
} from 'lucide-react';
import type {
  Appointment,
  CareOption,
  DoctorListing,
  GuidedProgram,
  IndividualProfile,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { CARE_OPTIONS, formatShortDateTime } from '../../lib/constants';
import { ConfirmModal } from '../common/BrandAndFeedback';

interface CareAndProgramsScreenProps {
  person: IndividualProfile | null;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  onRefreshDashboard: () => Promise<void>;
}

type CareSubTab = 'programs' | 'book' | 'appointments';

export const CareAndProgramsScreen: React.FC<CareAndProgramsScreenProps> = ({
  person,
  onToast,
  onRefreshDashboard,
}) => {
  const [subTab, setSubTab] = useState<CareSubTab>('programs');
  const [programs, setPrograms] = useState<GuidedProgram[]>([]);
  const [doctors, setDoctors] = useState<(DoctorListing & { fee_local: number; currency_code: string })[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  // Active Guided Session Modal
  const [activeProgram, setActiveProgram] = useState<GuidedProgram | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Book a Doctor 4-step Wizard (S12 / M4)
  const [bookStep, setBookStep] = useState<1 | 2 | 3 | 4>(1);
  const [careOption, setCareOption] = useState<CareOption>('specialist');
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'waiting_days' | 'cost' | 'distance'>('waiting_days');
  const [selectedDoctor, setSelectedDoctor] = useState<(DoctorListing & { fee_local: number; currency_code: string }) | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | undefined>(undefined);
  const [slotStart, setSlotStart] = useState('');
  const [visitMode, setVisitMode] = useState<'in_person' | 'online'>('in_person');
  const [reason, setReason] = useState('Elevated blood pressure follow-up');
  const [urgency, setUrgency] = useState<'routine' | 'soon' | 'urgent'>('soon');
  const [shareSummary, setShareSummary] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);

  // Appointments Tab
  const [aptFilter, setAptFilter] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [cancelAptId, setCancelAptId] = useState<string | null>(null);
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');

  const loadCareData = async () => {
    if (!person) return;
    setLoading(true);
    try {
      const [dirRes, aptRes] = await Promise.all([
        api.getCareDirectory({
          currency: person.preferred_currency,
          option: bookStep === 2 ? careOption : 'all',
          specialty: specialtyFilter,
          sort: sortBy,
        }),
        api.getAppointments(),
      ]);
      setDoctors(dirRes.doctors);
      setPrograms(dirRes.programs);
      setAppointments(aptRes.appointments);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load care directory', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCareData();
  }, [person?.individual_id, person?.preferred_currency, careOption, specialtyFilter, sortBy, bookStep]);

  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, secondsLeft]);

  if (!person) return null;

  const handleConfirmBooking = async () => {
    if (!selectedDoctor) return;
    setBookingBusy(true);
    try {
      const targetStart = slotStart || new Date(Date.now() + 86400000).toISOString();
      const res = await api.bookAppointment({
        personId: person.individual_id,
        doctorId: selectedDoctor.doctor_id,
        careOption,
        slotId: selectedSlotId,
        slotStart: targetStart,
        visitType: visitMode,
        reason: reason.trim() || 'Follow-up consultation',
        urgency,
        shareHealthSummary: shareSummary,
      });
      onToast(
        res.appointment.status === 'requested'
          ? `Visit request sent to ${selectedDoctor.name}.`
          : `Appointment confirmed with ${selectedDoctor.name}.`,
        'success'
      );
      setBookStep(1);
      setSelectedDoctor(null);
      setSubTab('appointments');
      await loadCareData();
      await onRefreshDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Booking failed', 'error');
    } finally {
      setBookingBusy(false);
    }
  };

  const filteredAppointments = appointments.filter((a) => {
    if (aptFilter === 'cancelled') return a.status === 'cancelled';
    if (aptFilter === 'past') return a.status === 'completed';
    return ['confirmed', 'requested', 'rescheduled'].includes(a.status);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            Guided Programs &amp; Clinical Care
          </h1>
          <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
            Curated wellness sessions and verified clinic booking in {person.preferred_currency}
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist">
          {[
            { id: 'programs', label: 'Guided Library' },
            { id: 'book', label: 'Book a Doctor' },
            { id: 'appointments', label: `Appointments (${appointments.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id as CareSubTab)}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id
                  ? 'bg-[#0077b6] text-white border-[#0077b6]'
                  : 'bg-white dark:bg-[#112240] text-[#0F2940] dark:text-[#E6F1F8] border-[#D8E7F0] dark:border-[#1F375C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* GUIDED REJUVENATION LIBRARY */}
      {subTab === 'programs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {programs.map((prog) => (
            <article
              key={prog.program_id}
              className="rounded-2xl overflow-hidden bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] shadow-sm flex flex-col"
            >
              <div className="relative h-48 overflow-hidden">
                <img
                  src={prog.image_url}
                  alt={prog.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#071628]/85 via-[#071628]/25 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00f5d4]">
                      {prog.category} · {prog.intensity}
                    </span>
                    <h2 className="font-display font-bold text-base leading-snug">{prog.title}</h2>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold px-2 py-1 rounded-lg bg-[#071628]/70 shrink-0">
                    {prog.duration_min} min
                  </span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF]">
                    Recommended for: {prog.suitable_for}
                  </p>
                  <p className="text-sm text-[#48657E] dark:text-[#95B3CC] leading-relaxed">{prog.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProgram(prog);
                    setSecondsLeft(prog.duration_min * 60);
                    setTimerRunning(true);
                  }}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>Start Session</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 4-STEP BOOK A DOCTOR WIZARD (S12 / M4) */}
      {subTab === 'book' && (
        <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2EEF4] dark:border-[#1F375C] pb-4">
            {[
              { n: 1, label: '1. Care Option' },
              { n: 2, label: '2. Pick Doctor' },
              { n: 3, label: '3. Date & Visit' },
              { n: 4, label: '4. Confirm' },
            ].map((s) => (
              <div
                key={s.n}
                className={`text-xs font-bold ${
                  bookStep >= s.n ? 'text-[#0077b6] dark:text-[#00f5d4]' : 'text-[#7F98AE]'
                }`}
              >
                {s.label}
              </div>
            ))}
          </div>

          {bookStep === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Where would {person.full_name} like to receive care?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {CARE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setCareOption(opt.code)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      careOption === opt.code
                        ? 'border-[#0077b6] bg-[#EAF5FA] dark:bg-[#162C4E]'
                        : 'border-[#E2EEF4] dark:border-[#243E66] hover:border-[#00bbf9]'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#0F2940] dark:text-[#E6F1F8]">{opt.label}</p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC] mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setBookStep(2)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm"
                >
                  Continue to Doctors
                </button>
              </div>
            </div>
          )}

          {bookStep === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                  Available Verified Clinicians
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={specialtyFilter}
                    onChange={(e) => setSpecialtyFilter(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-xs font-medium"
                  >
                    <option value="all">All Specialties</option>
                    <option value="Cardiology">Cardiology</option>
                    <option value="Endocrinology">Endocrinology</option>
                    <option value="Nephrology">Nephrology</option>
                    <option value="Neurology">Neurology</option>
                    <option value="General Practice">General Practice</option>
                  </select>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'waiting_days' | 'cost' | 'distance')}
                    className="min-h-[40px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-xs font-medium"
                  >
                    <option value="waiting_days">Soonest Wait</option>
                    <option value="cost">Lowest Fee</option>
                    <option value="distance">Nearest Clinic</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <p className="text-sm text-[#48657E]">Loading doctors...</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {doctors.map((doc) => (
                    <div
                      key={doc.doctor_id}
                      className="p-4 rounded-xl border border-[#E2EEF4] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#172C4E] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display font-bold text-base text-[#0F2940] dark:text-[#E6F1F8]">
                              {doc.name}
                            </h3>
                            <p className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">
                              {doc.specialty} · {doc.institution_name}
                            </p>
                          </div>
                          <span className="font-mono-tabular font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                            {doc.currency_code} {doc.fee_local}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#48657E] dark:text-[#95B3CC]">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Wait: {doc.waiting_days}d
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> {doc.distance_km} km
                          </span>
                          <span>Licence: {doc.licence_number}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDoctor(doc);
                          const openSlot = doc.next_slots.find((s) => s.status === 'open');
                          setSelectedSlotId(openSlot?.slot_id);
                          setSlotStart(openSlot?.start || new Date(Date.now() + 172800000).toISOString().slice(0, 16));
                          setVisitMode(openSlot?.visit_mode || (careOption === 'online' ? 'online' : 'in_person'));
                          setBookStep(3);
                        }}
                        className="min-h-[44px] w-full rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm"
                      >
                        {doc.next_slots.length > 0 ? 'Choose Time Slot' : 'Send Visit Request'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setBookStep(1)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
              >
                Back
              </button>
            </div>
          )}

          {bookStep === 3 && selectedDoctor && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Schedule with {selectedDoctor.name}
              </h2>

              {selectedDoctor.next_slots.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">Published Open Slots</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedDoctor.next_slots.map((sl) => (
                      <button
                        key={sl.slot_id}
                        type="button"
                        disabled={sl.status === 'booked'}
                        onClick={() => {
                          setSelectedSlotId(sl.slot_id);
                          setSlotStart(sl.start);
                          setVisitMode(sl.visit_mode);
                        }}
                        className={`min-h-[44px] p-3.5 rounded-xl border text-left text-sm font-medium ${
                          selectedSlotId === sl.slot_id
                            ? 'border-[#0077b6] bg-[#EAF5FA] dark:bg-[#162C4E]'
                            : 'border-[#E2EEF4] dark:border-[#243E66]'
                        } disabled:opacity-40`}
                      >
                        {formatShortDateTime(sl.start)} ({sl.visit_mode === 'online' ? 'Video Call' : 'In Person'})
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#FFF8EB] dark:bg-[#2F2411] border border-[#F6D58E] text-sm text-[#9A5B00] dark:text-[#FFD080]">
                  This clinician does not publish live calendar slots. Your booking will be sent as a{' '}
                  <strong>Visit Request</strong> for clinic confirmation.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">
                    Reason / Condition
                  </label>
                  <input
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-1">Urgency</label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as 'routine' | 'soon' | 'urgent')}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                  >
                    <option value="routine">Routine</option>
                    <option value="soon">Soon (2–5 days)</option>
                    <option value="urgent">Urgent Review</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setBookStep(2)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setBookStep(4)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm"
                >
                  Review &amp; Confirm
                </button>
              </div>
            </div>
          )}

          {bookStep === 4 && selectedDoctor && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Confirm Appointment Details
              </h2>
              <div className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-2 text-sm">
                <p>
                  <strong>Patient:</strong> {person.full_name} ({person.relation_label})
                </p>
                <p>
                  <strong>Doctor:</strong> {selectedDoctor.name} · {selectedDoctor.specialty}
                </p>
                <p>
                  <strong>Clinic:</strong> {selectedDoctor.institution_name}
                </p>
                <p>
                  <strong>Date / Mode:</strong> {formatShortDateTime(slotStart)} ·{' '}
                  {visitMode === 'online' ? 'Online Video' : 'In Person'}
                </p>
                <p>
                  <strong>Estimated Fee:</strong>{' '}
                  <span className="font-mono-tabular font-bold">
                    {selectedDoctor.currency_code} {selectedDoctor.fee_local}
                  </span>
                </p>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareSummary}
                  onChange={(e) => setShareSummary(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-[#0077b6]"
                />
                <span className="text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                  Share my 14-day eRejuvinate risk &amp; wearable summary with {selectedDoctor.name} for this visit.
                </span>
              </label>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setBookStep(3)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={bookingBusy}
                  onClick={handleConfirmBooking}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm"
                >
                  {bookingBusy
                    ? 'Submitting...'
                    : selectedDoctor.next_slots.length > 0
                    ? 'Confirm Booking'
                    : 'Send Visit Request'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MY APPOINTMENTS (S16 / M5) */}
      {subTab === 'appointments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(['upcoming', 'past', 'cancelled'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAptFilter(f)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
                    aptFilter === f
                      ? 'bg-[#0077b6] text-white border-[#0077b6]'
                      : 'bg-white dark:bg-[#112240] border-[#D8E7F0] dark:border-[#1F375C]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSubTab('book')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white text-sm font-semibold flex items-center gap-2"
            >
              <Stethoscope className="w-4 h-4" />
              <span>New Appointment</span>
            </button>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-8 text-center">
              <Calendar className="w-8 h-8 mx-auto text-[#0077b6] mb-2" />
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">No {aptFilter} appointments found.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAppointments.map((apt) => (
                <div
                  key={apt.appointment_id}
                  className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-base text-[#0F2940] dark:text-[#E6F1F8]">
                        {apt.doctor_name} · {apt.specialty}
                      </h3>
                      <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded-md bg-[#EAF5FA] dark:bg-[#162C4E] text-[#0077b6] dark:text-[#00f5d4]">
                        {apt.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      For {apt.person_name} · {apt.institution_name} ·{' '}
                      <span className="font-mono-tabular">{formatShortDateTime(apt.slot_start)}</span>
                    </p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      {apt.visit_mode === 'online' ? 'Video Consultation' : 'In-Person'} · Fee:{' '}
                      <strong className="font-mono-tabular">
                        {apt.currency_code} {apt.fee_amount}
                      </strong>{' '}
                      · Summary shared: {apt.share_summary ? 'Yes' : 'No'}
                    </p>
                  </div>

                  {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {apt.visit_mode === 'online' && (
                        <button
                          type="button"
                          onClick={() => onToast(`Video room opened for ${apt.doctor_name}`, 'info')}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0077b6] text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Join Call</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleApt(apt);
                          setRescheduleDate(apt.slot_start.slice(0, 16));
                        }}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelAptId(apt.appointment_id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] text-xs font-semibold text-[#B43C00] dark:text-[#FFA27A]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Guided Session Player Modal */}
      {activeProgram && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] overflow-hidden shadow-xl">
            <div className="relative h-44">
              <img src={activeProgram.image_url} alt={activeProgram.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071628]/90 to-transparent" />
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setActiveProgram(null);
                }}
                aria-label="Close session"
                className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-xl bg-black/50 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 left-4 text-white">
                <p className="text-xs font-semibold text-[#00f5d4]">{activeProgram.category}</p>
                <h3 className="font-display text-xl font-bold">{activeProgram.title}</h3>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E]">
                <span className="text-sm font-semibold text-[#48657E] dark:text-[#95B3CC]">Session Timer</span>
                <span className="font-mono-tabular text-2xl font-bold text-[#0077b6] dark:text-[#00f5d4]">
                  {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
                  {String(secondsLeft % 60).padStart(2, '0')}
                </span>
              </div>
              <ol className="space-y-2 text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                {activeProgram.steps.map((st, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#11643A] dark:text-[#80ed99] shrink-0 mt-0.5" />
                    <span>{st}</span>
                  </li>
                ))}
              </ol>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
                >
                  {timerRunning ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setActiveProgram(null);
                    onToast(`Completed ${activeProgram.title}!`, 'success');
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] text-white text-sm font-semibold"
                >
                  Finish Session
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#112240] p-6 space-y-4 border border-[#D8E7F0] dark:border-[#1F375C]">
            <h3 className="font-display font-bold text-lg text-[#0F2940] dark:text-[#E6F1F8]">
              Reschedule {rescheduleApt.doctor_name}
            </h3>
            <input
              type="datetime-local"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleApt(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.rescheduleAppointment(
                    rescheduleApt.appointment_id,
                    new Date(rescheduleDate).toISOString(),
                    rescheduleApt.visit_mode
                  );
                  setRescheduleApt(null);
                  onToast('Appointment rescheduled.', 'success');
                  await loadCareData();
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] text-white text-sm font-semibold"
              >
                Save Time
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelAptId)}
        title="Cancel Appointment"
        description="Are you sure you want to cancel this booked medical consultation?"
        confirmLabel="Cancel Appointment"
        destructive
        onCancel={() => setCancelAptId(null)}
        onConfirm={async () => {
          if (!cancelAptId) return;
          await api.cancelAppointment(cancelAptId);
          setCancelAptId(null);
          onToast('Appointment cancelled.', 'info');
          await loadCareData();
        }}
      />
    </div>
  );
};
