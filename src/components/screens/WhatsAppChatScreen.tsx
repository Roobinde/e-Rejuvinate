import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  Pill,
  Plus,
  Send,
  Stethoscope,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  BiometricReading,
  DoctorListing,
  IndividualProfile,
  MedicineItem,
  WhatsAppActivity,
  WhatsAppContact,
  WhatsAppPartnerCategory,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { formatShortDateTime } from '../../lib/constants';
import { RiskBadge, SkeletonBlock } from '../common/BrandAndFeedback';

type FeatureModule = 'connect' | 'msg' | 'booker' | 'medicine';

interface WhatsAppChatScreenProps {
  person: IndividualProfile | null;
  readings: BiometricReading[];
  medicines: MedicineItem[];
  onRefresh: () => Promise<void>;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_META: Record<
  WhatsAppPartnerCategory,
  {
    label: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  family: {
    label: 'Family Circle',
    badge: 'bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#6CD4FF] border-[#CBE3F4] dark:border-[#244370]',
    icon: Users,
  },
  doctor: {
    label: 'Doctors',
    badge: 'bg-[#EAFBF1] dark:bg-[#0F2D27] text-[#11643A] dark:text-[#80ed99] border-[#A7EBC3] dark:border-[#1F5C4D]',
    icon: Stethoscope,
  },
  medicine_shop: {
    label: 'Medicine Shop',
    badge: 'bg-[#FFF4E5] dark:bg-[#2F2110] text-[#B45309] dark:text-[#FFC078] border-[#F6D58E] dark:border-[#6B4E1B]',
    icon: Store,
  },
};

export const WhatsAppChatScreen: React.FC<WhatsAppChatScreenProps> = ({
  person,
  readings,
  medicines,
  onRefresh,
  onToast,
}) => {
  const [moduleTab, setModuleTab] = useState<FeatureModule>('connect');
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<WhatsAppContact[]>([]);
  const [activities, setActivities] = useState<WhatsAppActivity[]>([]);
  const [doctors, setDoctors] = useState<DoctorListing[]>([]);
  const [hubMedicines, setHubMedicines] = useState<MedicineItem[]>([]);
  const [busy, setBusy] = useState(false);

  // Connect tab state
  const [newCategory, setNewCategory] = useState<WhatsAppPartnerCategory>('family');
  const [newName, setNewName] = useState('');
  const [newRoleOrStore, setNewRoleOrStore] = useState('');
  const [newPhone, setNewPhone] = useState('+65 ');
  const [newAutoAlerts, setNewAutoAlerts] = useState(true);
  const [selectedDoctorLinkId, setSelectedDoctorLinkId] = useState('');

  // Msg tab state
  const [msgCategoryFilter, setMsgCategoryFilter] = useState<WhatsAppPartnerCategory | 'all'>('all');
  const [msgContactId, setMsgContactId] = useState('');
  const [msgBody, setMsgBody] = useState('');

  // Booker tab state
  const [bookContactId, setBookContactId] = useState('');
  const [bookDateTime, setBookDateTime] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    tomorrow.setHours(10, 0, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [bookVisitMode, setBookVisitMode] = useState<'online' | 'in_person'>('online');
  const [bookUrgency, setBookUrgency] = useState<'routine' | 'soon' | 'urgent'>('routine');
  const [bookReason, setBookReason] = useState('Follow-up review of recent blood pressure & glucose readings');
  const [saveAppointment, setSaveAppointment] = useState(true);

  // Medicine tab state
  const [shopContactId, setShopContactId] = useState('');
  const [selectedMedIds, setSelectedMedIds] = useState<string[]>([]);
  const [customMedText, setCustomMedText] = useState('');
  const [supplyDays, setSupplyDays] = useState<'15-day' | '30-day' | '60-day'>('30-day');
  const [fulfillment, setFulfillment] = useState<'Home Delivery' | 'Store Pickup'>('Home Delivery');
  const [deliveryNote, setDeliveryNote] = useState('');

  // Latest prepared WhatsApp link banner
  const [lastPreparedUrl, setLastPreparedUrl] = useState<string | null>(null);
  const [lastPreparedLabel, setLastPreparedLabel] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    if (!person) return;
    setLoading(true);
    try {
      const res = await api.getWhatsAppHub(person.individual_id);
      setContacts(res.contacts);
      setActivities(res.activities);
      setDoctors(res.doctors);
      setHubMedicines(res.medicines.length > 0 ? res.medicines : medicines);

      if (res.contacts.length > 0) {
        setMsgContactId((prev) =>
          res.contacts.some((c) => c.wa_contact_id === prev) ? prev : res.contacts[0].wa_contact_id
        );
        const firstDoc = res.contacts.find((c) => c.category === 'doctor');
        setBookContactId((prev) =>
          res.contacts.some((c) => c.wa_contact_id === prev && c.category === 'doctor')
            ? prev
            : firstDoc?.wa_contact_id || ''
        );
        const firstShop = res.contacts.find((c) => c.category === 'medicine_shop');
        setShopContactId((prev) =>
          res.contacts.some((c) => c.wa_contact_id === prev && c.category === 'medicine_shop')
            ? prev
            : firstShop?.wa_contact_id || ''
        );
      } else {
        setMsgContactId('');
        setBookContactId('');
        setShopContactId('');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load WhatsApp Chat hub', 'error');
    } finally {
      setLoading(false);
    }
  }, [person, medicines, onToast]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const effectiveMedicines = hubMedicines.length > 0 ? hubMedicines : medicines;

  useEffect(() => {
    setSelectedMedIds(effectiveMedicines.map((m) => m.medicine_id));
  }, [effectiveMedicines]);

  const liveVitalsSummary = useMemo(() => {
    if (!person) return '';
    const bp = readings.find((r) => r.metric === 'blood_pressure');
    const hr = readings.find((r) => r.metric === 'heart_rate');
    const gl = readings.find((r) => r.metric === 'glucose');
    const sp = readings.find((r) => r.metric === 'spo2');
    const parts: string[] = [];
    if (bp) parts.push(`BP ${bp.value_numeric}/${bp.value_secondary ?? 80} mmHg`);
    if (hr) parts.push(`HR ${hr.value_numeric} bpm`);
    if (gl) parts.push(`Glucose ${gl.value_numeric} mg/dL`);
    if (sp) parts.push(`SpO2 ${sp.value_numeric}%`);
    return parts.length > 0 ? parts.join(', ') : 'Wearable synced today';
  }, [person, readings]);

  useEffect(() => {
    if (!person) return;
    if (!msgBody.trim()) {
      setMsgBody(
        `Hi! eRejuvinate update for ${person.full_name} (${person.current_risk.replace('_', ' ')}): ${liveVitalsSummary}.`
      );
    }
  }, [person, liveVitalsSummary, msgBody]);

  if (!person) return null;

  const familyContacts = contacts.filter((c) => c.category === 'family');
  const doctorContacts = contacts.filter((c) => c.category === 'doctor');
  const shopContacts = contacts.filter((c) => c.category === 'medicine_shop');

  const filteredMsgContacts =
    msgCategoryFilter === 'all' ? contacts : contacts.filter((c) => c.category === msgCategoryFilter);

  const selectedMsgContact = contacts.find((c) => c.wa_contact_id === msgContactId) || filteredMsgContacts[0];
  const selectedBookContact = doctorContacts.find((c) => c.wa_contact_id === bookContactId) || doctorContacts[0];
  const selectedShopContact = shopContacts.find((c) => c.wa_contact_id === shopContactId) || shopContacts[0];

  const makeDirectWaUrl = (phone: string, text: string) =>
    `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onToast('WhatsApp message copied to clipboard.', 'info');
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      onToast('Clipboard unavailable in this browser context.', 'error');
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newRoleOrStore.trim() || !newPhone.trim()) {
      onToast('Please enter name, role/shop label, and WhatsApp phone number.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.createWhatsAppContact({
        individual_id: person.individual_id,
        category: newCategory,
        name: newName.trim(),
        role_or_store: newRoleOrStore.trim(),
        whatsapp_phone: newPhone.trim(),
        doctor_id: newCategory === 'doctor' && selectedDoctorLinkId ? selectedDoctorLinkId : undefined,
        auto_alerts: newAutoAlerts,
      });
      setNewName('');
      setNewRoleOrStore('');
      setNewPhone('+65 ');
      setSelectedDoctorLinkId('');
      setLastPreparedUrl(
        makeDirectWaUrl(
          res.contact.whatsapp_phone,
          `Hello ${res.contact.name}, you are now connected with ${person.full_name} on eRejuvinate WhatsApp Care.`
        )
      );
      setLastPreparedLabel(`Connected ${res.contact.name}`);
      onToast(`Connected ${res.contact.name} to WhatsApp Chat.`, 'success');
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to add WhatsApp contact', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickConnectDoctor = async (doc: DoctorListing) => {
    setBusy(true);
    try {
      await api.createWhatsAppContact({
        individual_id: person.individual_id,
        category: 'doctor',
        name: doc.name,
        role_or_store: `${doc.specialty} · ${doc.institution_name}`,
        whatsapp_phone: '+6567372666',
        doctor_id: doc.doctor_id,
        auto_alerts: true,
      });
      onToast(`Connected ${doc.name} to WhatsApp Chat.`, 'success');
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to connect doctor', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleContact = async (contact: WhatsAppContact, field: 'connected' | 'auto_alerts') => {
    try {
      await api.updateWhatsAppContact(contact.wa_contact_id, {
        [field]: !contact[field],
      });
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleRemoveContact = async (contact: WhatsAppContact) => {
    try {
      await api.deleteWhatsAppContact(contact.wa_contact_id, person?.individual_id);
      onToast(`Removed ${contact.name} from WhatsApp Chat.`, 'info');
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleDispatchMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMsgContact || !msgBody.trim()) {
      onToast('Select a WhatsApp recipient and enter your message.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.dispatchWhatsApp({
        individual_id: person.individual_id,
        contact_id: selectedMsgContact.wa_contact_id,
        action_type: 'message',
        summary: `Message to ${selectedMsgContact.name} (${selectedMsgContact.category.replace('_', ' ')})`,
        message_body: msgBody.trim(),
      });
      setLastPreparedUrl(res.whatsapp_url);
      setLastPreparedLabel(`Message ready for ${selectedMsgContact.name}`);
      onToast(`WhatsApp message logged for ${selectedMsgContact.name}. Click Open in WhatsApp to send.`, 'success');
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Message dispatch failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const composedBookingText = selectedBookContact
    ? `Hello ${selectedBookContact.name}, appointment request via eRejuvinate for ${person.full_name} (Age ${person.age_group}, Blood ${person.blood_group}${person.rh_factor}):\n• Preferred Slot: ${bookDateTime.replace('T', ' ')}\n• Mode: ${bookVisitMode === 'online' ? 'Online Video Consultation' : 'In-Person Clinic Visit'}\n• Urgency: ${bookUrgency.toUpperCase()}\n• Reason: ${bookReason}\n• Latest Vitals: ${liveVitalsSummary}`
    : '';

  const handleBookViaWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookContact) {
      onToast('Connect a doctor on WhatsApp first in the Connect tab.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.dispatchWhatsApp({
        individual_id: person.individual_id,
        contact_id: selectedBookContact.wa_contact_id,
        action_type: 'booker',
        summary: `${bookVisitMode === 'online' ? 'Online' : 'In-person'} booking · ${bookDateTime.replace('T', ' ')}`,
        message_body: composedBookingText,
        book_slot_start: bookDateTime,
        book_visit_mode: bookVisitMode,
        book_urgency: bookUrgency,
        save_appointment: saveAppointment,
      });
      setLastPreparedUrl(res.whatsapp_url);
      setLastPreparedLabel(`Booking link ready for ${selectedBookContact.name}`);
      onToast(
        res.appointment
          ? `Appointment requested in eRejuvinate and WhatsApp booking ready for ${selectedBookContact.name}.`
          : `WhatsApp booking prepared for ${selectedBookContact.name}.`,
        'success'
      );
      await Promise.all([loadHub(), onRefresh()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Booking failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const chosenMedLines = effectiveMedicines
    .filter((m) => selectedMedIds.includes(m.medicine_id))
    .map((m) => `${m.name} (${m.dose}, ${m.frequency})`);
  if (customMedText.trim()) {
    chosenMedLines.push(customMedText.trim());
  }

  const composedMedicineText = selectedShopContact
    ? `Hello ${selectedShopContact.name}, medicine order via eRejuvinate for ${person.full_name}:\n• Items (${supplyDays} supply): ${
        chosenMedLines.length > 0 ? chosenMedLines.join('; ') : 'Please advise on prescription renewal'
      }\n• Fulfillment: ${fulfillment}${deliveryNote.trim() ? `\n• Notes: ${deliveryNote.trim()}` : ''}`
    : '';

  const handleMedicineOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopContact) {
      onToast('Connect a Medicine Shop on WhatsApp first in the Connect tab.', 'error');
      return;
    }
    if (chosenMedLines.length === 0) {
      onToast('Select at least one medicine or enter a custom pharmacy item.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.dispatchWhatsApp({
        individual_id: person.individual_id,
        contact_id: selectedShopContact.wa_contact_id,
        action_type: 'medicine',
        summary: `${fulfillment} (${supplyDays}): ${chosenMedLines[0]}${chosenMedLines.length > 1 ? ` +${chosenMedLines.length - 1} more` : ''}`,
        message_body: composedMedicineText,
      });
      setLastPreparedUrl(res.whatsapp_url);
      setLastPreparedLabel(`Medicine order ready for ${selectedShopContact.name}`);
      onToast(`Medicine order logged for ${selectedShopContact.name}. Click Open in WhatsApp to confirm.`, 'success');
      await loadHub();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Medicine order dispatch failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 text-[#11643A] dark:text-[#63E69A] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </span>
            <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              WhatsApp Chat
            </h1>
            <RiskBadge level={person.current_risk} size="sm" />
          </div>
          <p className="mt-1 text-sm font-medium text-[#34516A] dark:text-[#B8D4EA]">
            Connect, message, book doctors, and order medicine on WhatsApp for <strong>{person.full_name}</strong> with Family, Doctors, and Medicine Shops.
          </p>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-center">
            <p className="font-mono-tabular text-base font-bold text-[#0077b6] dark:text-[#6CD4FF]">{familyContacts.length}</p>
            <p className="text-[11px] font-semibold text-[#48657E] dark:text-[#95B3CC]">Family</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-center">
            <p className="font-mono-tabular text-base font-bold text-[#11643A] dark:text-[#80ed99]">{doctorContacts.length}</p>
            <p className="text-[11px] font-semibold text-[#48657E] dark:text-[#95B3CC]">Doctors</p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-center">
            <p className="font-mono-tabular text-base font-bold text-[#B45309] dark:text-[#FFC078]">{shopContacts.length}</p>
            <p className="text-[11px] font-semibold text-[#48657E] dark:text-[#95B3CC]">Pharmacies</p>
          </div>
        </div>
      </div>

      {/* Feature Group Tabs: Connect | Msg | Booker | Medicine */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="tablist" aria-label="WhatsApp Chat feature modules">
        {(
          [
            { id: 'connect', label: 'Connect', sub: 'Family, Doctors & Shops', icon: Link2 },
            { id: 'msg', label: 'Msg', sub: 'Check-ins & Vitals', icon: Send },
            { id: 'booker', label: 'Booker', sub: 'Doctor Appointments', icon: CalendarClock },
            { id: 'medicine', label: 'Medicine', sub: 'Pharmacy Refills', icon: Pill },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = moduleTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setModuleTab(tab.id)}
              className={`min-h-[56px] px-4 py-2.5 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                active
                  ? 'bg-[#0077b6] border-[#0077b6] text-white shadow-sm'
                  : 'bg-white dark:bg-[#112240] border-[#D8E7F0] dark:border-[#1F375C] text-[#0F2940] dark:text-[#E6F1F8] hover:border-[#00bbf9]'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/15 text-white' : 'bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#00f5d4]'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{tab.label}</p>
                <p className={`text-[11px] truncate ${active ? 'text-white/85' : 'text-[#48657E] dark:text-[#95B3CC]'}`}>
                  {tab.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Prepared WhatsApp Action Banner */}
      {lastPreparedUrl && (
        <div className="rounded-2xl border border-[#80ed99] dark:border-[#1F5C4D] bg-[#EAFBF1] dark:bg-[#0F2D27] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-[#11643A] dark:text-[#80ed99] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#11643A] dark:text-[#80ed99] truncate">{lastPreparedLabel}</p>
              <p className="text-xs text-[#245A41] dark:text-[#A9E5C1]">
                Tap Open in WhatsApp to continue directly in your WhatsApp chat window.
              </p>
            </div>
          </div>
          <a
            href={lastPreparedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#11643A] hover:bg-[#0D4F2E] text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open in WhatsApp</span>
          </a>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SkeletonBlock className="lg:col-span-7 h-72" />
          <SkeletonBlock className="lg:col-span-5 h-72" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Workspace Panel */}
          <div className="lg:col-span-8 space-y-5">
            {/* TAB 1: CONNECT */}
            {moduleTab === 'connect' && (
              <div className="space-y-5">
                <form
                  onSubmit={handleAddContact}
                  className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                      Connect Family, Doctor or Medicine Shop
                    </h2>
                    <span className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">
                      Individual: {person.full_name}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['family', 'doctor', 'medicine_shop'] as WhatsAppPartnerCategory[]).map((cat) => {
                      const meta = CATEGORY_META[cat];
                      const Icon = meta.icon;
                      const selected = newCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setNewCategory(cat)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                            selected
                              ? 'bg-[#0077b6] text-white border-[#0077b6]'
                              : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#E6F1F8]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {newCategory === 'doctor' && doctors.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold mb-1 text-[#48657E] dark:text-[#95B3CC]">
                        Prefill from eRejuvinate Verified Doctors (optional)
                      </label>
                      <select
                        value={selectedDoctorLinkId}
                        onChange={(e) => {
                          const docId = e.target.value;
                          setSelectedDoctorLinkId(docId);
                          const doc = doctors.find((d) => d.doctor_id === docId);
                          if (doc) {
                            setNewName(doc.name);
                            setNewRoleOrStore(`${doc.specialty} · ${doc.institution_name}`);
                            setNewPhone('+65 6737 2666');
                          }
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                      >
                        <option value="">-- Enter manually or select clinic doctor --</option>
                        {doctors.map((d) => (
                          <option key={d.doctor_id} value={d.doctor_id}>
                            {d.name} ({d.specialty} · {d.institution_name})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {newCategory === 'medicine_shop' ? 'Pharmacy / Shop Name *' : 'Contact Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder={
                          newCategory === 'family'
                            ? 'e.g., Priya Dey'
                            : newCategory === 'doctor'
                            ? 'e.g., Dr. Rajesh Patel'
                            : 'e.g., HealthFirst Pharmacy'
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        {newCategory === 'medicine_shop' ? 'Branch & Service *' : 'Relation / Specialty *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={newRoleOrStore}
                        onChange={(e) => setNewRoleOrStore(e.target.value)}
                        placeholder={
                          newCategory === 'family'
                            ? 'Daughter / Spouse'
                            : newCategory === 'doctor'
                            ? 'Cardiology · Clinic'
                            : 'Orchard · 2h Delivery'
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">WhatsApp Phone *</label>
                      <input
                        type="tel"
                        required
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="+65 9123 4567"
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAutoAlerts}
                        onChange={(e) => setNewAutoAlerts(e.target.checked)}
                        className="w-4 h-4 accent-[#0077b6]"
                      />
                      <span>Enable WhatsApp alert updates for High-risk readings</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Connect WhatsApp</span>
                    </button>
                  </div>
                </form>

                {/* Connected Contacts Directory */}
                <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                    Connected WhatsApp Directory
                  </h2>

                  {contacts.length === 0 ? (
                    <div className="p-5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-3">
                      <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                        No WhatsApp contacts connected for {person.full_name} yet. Add one above or quick-connect a verified clinic doctor below:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {doctors.slice(0, 2).map((doc) => (
                          <button
                            key={doc.doctor_id}
                            type="button"
                            disabled={busy}
                            onClick={() => handleQuickConnectDoctor(doc)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0077b6] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Connect {doc.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {contacts.map((c) => {
                        const meta = CATEGORY_META[c.category];
                        const Icon = meta.icon;
                        const directUrl = makeDirectWaUrl(
                          c.whatsapp_phone,
                          `Hello ${c.name}, checking in via eRejuvinate for ${person.full_name}.`
                        );
                        return (
                          <div
                            key={c.wa_contact_id}
                            className="p-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex flex-col justify-between gap-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badge}`}
                                >
                                  <Icon className="w-3 h-3" />
                                  <span>{meta.label}</span>
                                </span>
                                <h3 className="mt-1.5 font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8] truncate">
                                  {c.name}
                                </h3>
                                <p className="text-xs text-[#48657E] dark:text-[#95B3CC] truncate">{c.role_or_store}</p>
                                <p className="mt-0.5 font-mono-tabular text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">
                                  {c.whatsapp_phone}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${c.name}`}
                                onClick={() => handleRemoveContact(c)}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A] shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCE9F0] dark:border-[#243E66]">
                              <button
                                type="button"
                                onClick={() => handleToggleContact(c, 'auto_alerts')}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border ${
                                  c.auto_alerts
                                    ? 'bg-[#EAFBF1] dark:bg-[#0F2D27] border-[#A7EBC3] dark:border-[#1F5C4D] text-[#11643A] dark:text-[#80ed99]'
                                    : 'bg-white dark:bg-[#112240] border-[#D8E7F0] dark:border-[#294773] text-[#48657E] dark:text-[#95B3CC]'
                                }`}
                              >
                                <BellRing className="w-3 h-3" />
                                <span>{c.auto_alerts ? 'Alerts On' : 'Alerts Off'}</span>
                              </button>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMsgContactId(c.wa_contact_id);
                                    setModuleTab(
                                      c.category === 'medicine_shop'
                                        ? 'medicine'
                                        : c.category === 'doctor'
                                        ? 'booker'
                                        : 'msg'
                                    );
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#294773] text-[11px] font-semibold text-[#0F2940] dark:text-[#E6F1F8]"
                                >
                                  {c.category === 'medicine_shop'
                                    ? 'Order Meds'
                                    : c.category === 'doctor'
                                    ? 'Book Slot'
                                    : 'Message'}
                                </button>
                                <a
                                  href={directUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#11643A] hover:bg-[#0D4F2E] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Chat</span>
                                </a>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: MSG */}
            {moduleTab === 'msg' && (
              <form
                onSubmit={handleDispatchMessage}
                className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                    Message Family, Doctors or Medicine Shop
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', 'All'],
                        ['family', 'Family'],
                        ['doctor', 'Doctors'],
                        ['medicine_shop', 'Pharmacies'],
                      ] as const
                    ).map(([cat, label]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMsgCategoryFilter(cat)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                          msgCategoryFilter === cat
                            ? 'bg-[#0077b6] text-white border-[#0077b6]'
                            : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Select Connected Recipient</label>
                  {filteredMsgContacts.length === 0 ? (
                    <p className="text-xs text-[#B43C00] dark:text-[#FFA27A]">
                      No recipients in this group yet. Switch to the Connect tab to add a contact.
                    </p>
                  ) : (
                    <select
                      value={selectedMsgContact?.wa_contact_id || ''}
                      onChange={(e) => setMsgContactId(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                    >
                      {filteredMsgContacts.map((c) => (
                        <option key={c.wa_contact_id} value={c.wa_contact_id}>
                          {c.name} ({CATEGORY_META[c.category].label}) · {c.whatsapp_phone}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Quick Templates */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">Quick Check-In Templates</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        label: 'Share Live Vitals',
                        text: `Hi ${selectedMsgContact?.name || ''}, sharing ${person.full_name}'s live eRejuvinate vitals (${person.current_risk.replace('_', ' ')}): ${liveVitalsSummary}.`,
                      },
                      {
                        label: 'Morning Safe Check-In',
                        text: `Good morning ${selectedMsgContact?.name || ''}! ${person.full_name} completed morning medicines and feels steady today. Latest readings: ${liveVitalsSummary}.`,
                      },
                      {
                        label: 'High-Risk Alert Follow-up',
                        text: `Urgent check-in for ${person.full_name}: eRejuvinate recorded ${liveVitalsSummary}. Please call or confirm availability.`,
                      },
                    ].map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setMsgBody(tpl.text)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#EAF5FA] dark:bg-[#172C4E] border border-[#CBE3F4] dark:border-[#244370] text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] hover:border-[#00bbf9]"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">WhatsApp Message</label>
                  <textarea
                    rows={4}
                    required
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="Type a message to send via WhatsApp..."
                    className="w-full p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyText(msgBody, 'msg-draft')}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {copiedId === 'msg-draft' ? <Check className="w-4 h-4 text-[#11643A]" /> : <Copy className="w-4 h-4" />}
                    <span>Copy Text</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !selectedMsgContact}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{busy ? 'Preparing...' : 'Prepare & Log WhatsApp Msg'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: BOOKER */}
            {moduleTab === 'booker' && (
              <form
                onSubmit={handleBookViaWhatsApp}
                className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                      WhatsApp Doctor Appointment Booker
                    </h2>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      Send structured appointment requests to your doctor on WhatsApp and optionally log the booking inside eRejuvinate.
                    </p>
                  </div>
                </div>

                {doctorContacts.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#FFF4E5] dark:bg-[#2F2110] border border-[#F6D58E] dark:border-[#6B4E1B] space-y-2.5">
                    <p className="text-xs font-semibold text-[#B45309] dark:text-[#FFC078]">
                      No doctor WhatsApp connection found for {person.full_name}. Quick-connect a specialist:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {doctors.slice(0, 2).map((doc) => (
                        <button
                          key={doc.doctor_id}
                          type="button"
                          onClick={() => handleQuickConnectDoctor(doc)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0077b6] text-white text-xs font-semibold"
                        >
                          + Connect {doc.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Doctor on WhatsApp</label>
                        <select
                          value={selectedBookContact?.wa_contact_id || ''}
                          onChange={(e) => setBookContactId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          {doctorContacts.map((d) => (
                            <option key={d.wa_contact_id} value={d.wa_contact_id}>
                              {d.name} · {d.role_or_store}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Preferred Date &amp; Time</label>
                        <input
                          type="datetime-local"
                          required
                          value={bookDateTime}
                          onChange={(e) => setBookDateTime(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Consultation Mode</label>
                        <select
                          value={bookVisitMode}
                          onChange={(e) => setBookVisitMode(e.target.value as 'online' | 'in_person')}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          <option value="online">Online Video Consultation</option>
                          <option value="in_person">In-Person Clinic Visit</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Urgency Tier</label>
                        <select
                          value={bookUrgency}
                          onChange={(e) => setBookUrgency(e.target.value as 'routine' | 'soon' | 'urgent')}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          <option value="routine">Routine Check-up</option>
                          <option value="soon">Soon (24–48 hours)</option>
                          <option value="urgent">Urgent Clinical Review</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1">Reason / Symptoms</label>
                      <input
                        type="text"
                        required
                        value={bookReason}
                        onChange={(e) => setBookReason(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                      />
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#48657E] dark:text-[#95B3CC] mb-1">
                        WhatsApp Booking Preview
                      </p>
                      <pre className="whitespace-pre-wrap font-sans text-xs text-[#0F2940] dark:text-[#E6F1F8] leading-relaxed">
                        {composedBookingText}
                      </pre>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveAppointment}
                          onChange={(e) => setSaveAppointment(e.target.checked)}
                          className="w-4 h-4 accent-[#0077b6]"
                        />
                        <span>Also add booking to eRejuvinate Appointments</span>
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <CalendarClock className="w-4 h-4" />
                        <span>{busy ? 'Booking...' : 'Book & Prepare WhatsApp'}</span>
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* TAB 4: MEDICINE */}
            {moduleTab === 'medicine' && (
              <form
                onSubmit={handleMedicineOrder}
                className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4"
              >
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                    WhatsApp Medicine Shop &amp; Refill Order
                  </h2>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                    Pick scheduled prescriptions or add wellness items and send a refill request straight to your connected pharmacy on WhatsApp.
                  </p>
                </div>

                {shopContacts.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#FFF4E5] dark:bg-[#2F2110] border border-[#F6D58E] dark:border-[#6B4E1B] flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-[#B45309] dark:text-[#FFC078]">
                      Connect a Medicine Shop in the Connect tab first to place pharmacy orders via WhatsApp.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewCategory('medicine_shop');
                        setModuleTab('connect');
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0077b6] text-white text-xs font-semibold shrink-0"
                    >
                      Add Medicine Shop
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-semibold mb-1">Medicine Shop</label>
                        <select
                          value={selectedShopContact?.wa_contact_id || ''}
                          onChange={(e) => setShopContactId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          {shopContacts.map((s) => (
                            <option key={s.wa_contact_id} value={s.wa_contact_id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Supply Duration</label>
                        <select
                          value={supplyDays}
                          onChange={(e) => setSupplyDays(e.target.value as typeof supplyDays)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          <option value="15-day">15-day supply</option>
                          <option value="30-day">30-day supply</option>
                          <option value="60-day">60-day supply</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Fulfillment</label>
                        <select
                          value={fulfillment}
                          onChange={(e) => setFulfillment(e.target.value as typeof fulfillment)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        >
                          <option value="Home Delivery">Home Delivery</option>
                          <option value="Store Pickup">Store Pickup</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-2">
                        Scheduled Prescriptions for {person.full_name}
                      </label>
                      {effectiveMedicines.length === 0 ? (
                        <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                          No scheduled prescriptions listed—enter medicines manually below.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {effectiveMedicines.map((m) => {
                            const checked = selectedMedIds.includes(m.medicine_id);
                            return (
                              <label
                                key={m.medicine_id}
                                className={`min-h-[44px] p-3 rounded-xl border cursor-pointer flex items-center gap-2.5 text-xs ${
                                  checked
                                    ? 'bg-[#EAF5FA] dark:bg-[#172C4E] border-[#0077b6] dark:border-[#00bbf9]'
                                    : 'bg-[#F8FCFE] dark:bg-[#0D1C34] border-[#D8E7F0] dark:border-[#243E66]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedMedIds((prev) =>
                                      prev.includes(m.medicine_id)
                                        ? prev.filter((id) => id !== m.medicine_id)
                                        : [...prev, m.medicine_id]
                                    )
                                  }
                                  className="w-4 h-4 accent-[#0077b6]"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F2940] dark:text-[#E6F1F8] truncate">
                                    {m.name} · {m.dose}
                                  </p>
                                  <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC] truncate">
                                    {m.schedule_time} · {m.frequency}
                                  </p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Additional Medicine / Strips</label>
                        <input
                          type="text"
                          value={customMedText}
                          onChange={(e) => setCustomMedText(e.target.value)}
                          placeholder="e.g., Glucose test strips (50 pack)"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Delivery / Pickup Note</label>
                        <input
                          type="text"
                          value={deliveryNote}
                          onChange={(e) => setDeliveryNote(e.target.value)}
                          placeholder="e.g., Ring doorbell after 5 PM"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                        />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#48657E] dark:text-[#95B3CC] mb-1">
                        WhatsApp Pharmacy Order Preview
                      </p>
                      <pre className="whitespace-pre-wrap font-sans text-xs text-[#0F2940] dark:text-[#E6F1F8] leading-relaxed">
                        {composedMedicineText}
                      </pre>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-[#11643A] hover:bg-[#0D4F2E] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                      >
                        <Pill className="w-4 h-4" />
                        <span>{busy ? 'Sending...' : 'Order Medicine via WhatsApp'}</span>
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>

          {/* Right Sidebar: Recent WhatsApp Dispatches */}
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                Recent WhatsApp Dispatches
              </h2>
              <span className="font-mono-tabular text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">
                {activities.length}
              </span>
            </div>

            {activities.length === 0 ? (
              <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                Dispatches from Msg, Booker, and Medicine will appear here with instant WhatsApp reopen links.
              </p>
            ) : (
              <div className="space-y-3">
                {activities.slice(0, 8).map((act) => {
                  const meta = CATEGORY_META[act.category];
                  return (
                    <div
                      key={act.activity_id}
                      className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${meta.badge}`}>
                          {act.action_type} · {meta.label}
                        </span>
                        <span className="text-[11px] text-[#5B7890] dark:text-[#86A4BE]">
                          {formatShortDateTime(act.created_at)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#0F2940] dark:text-[#E6F1F8]">{act.contact_name}</p>
                      <p className="text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">{act.summary}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopyText(act.message_body, act.activity_id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#294773] text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          {copiedId === act.activity_id ? (
                            <Check className="w-3 h-3 text-[#11643A]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copy</span>
                        </button>
                        <a
                          href={act.whatsapp_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#11643A] hover:bg-[#0D4F2E] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
