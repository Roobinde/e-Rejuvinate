import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Mail, Phone, ShieldAlert, X } from 'lucide-react';

export type SupportModalMode = 'help' | 'contact' | null;

interface HelpAndContactModalProps {
  mode: SupportModalMode;
  onClose: () => void;
  onSwitchMode: (next: 'help' | 'contact') => void;
}

export const HelpAndContactModal: React.FC<HelpAndContactModalProps> = ({
  mode,
  onClose,
  onSwitchMode,
}) => {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [topic, setTopic] = useState('Account & Wearable Setup');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  if (!mode) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !senderEmail.trim() || !message.trim()) return;
    setSent(true);
  };

  const resetAndClose = () => {
    setSent(false);
    setMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto text-[#0F2940] dark:text-[#E6F1F8]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2EEF4] dark:border-[#1F375C]">
          <div className="flex items-center gap-2.5">
            {mode === 'help' ? (
              <HelpCircle className="w-6 h-6 text-[#0077b6] dark:text-[#00f5d4]" />
            ) : (
              <Mail className="w-6 h-6 text-[#0077b6] dark:text-[#00f5d4]" />
            )}
            <h2 id="support-modal-title" className="font-display text-xl font-bold">
              {mode === 'help' ? 'eRejuvinate Help Center' : 'Contact Us'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#48657E] hover:bg-[#EAF3F7] dark:text-[#95B3CC] dark:hover:bg-[#183056]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex gap-2 mt-4 mb-5">
          <button
            type="button"
            onClick={() => {
              setSent(false);
              onSwitchMode('help');
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              mode === 'help'
                ? 'bg-[#0077b6] text-white border-[#0077b6]'
                : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66]'
            }`}
          >
            Help &amp; Quick Guide
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('contact')}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              mode === 'contact'
                ? 'bg-[#0077b6] text-white border-[#0077b6]'
                : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66]'
            }`}
          >
            Contact Us
          </button>
        </div>

        {mode === 'help' ? (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
              <h3 className="font-display font-bold text-sm text-[#0077b6] dark:text-[#00f5d4]">
                1. Getting Started &amp; Roles
              </h3>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Use <strong>Create Account</strong> for the 4-step baseline health onboarding (age band, blood group,
                special needs, and wearable pairing), or launch any pre-seeded demo account (Individual, Family,
                Doctor, Institution, or Admin) from the Sign-In panel.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
              <h3 className="font-display font-bold text-sm text-[#0077b6] dark:text-[#00f5d4]">
                2. Risk-Tiered Alerts &amp; Safety Locks
              </h3>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Logged vitals are evaluated against age- and condition-specific thresholds (HIGH, MEDIUM, LOW, NO_RISK).
                High-risk self and clinic alert routing stays clinician-locked for safety, with a countdown escalation
                and a quick <em>&ldquo;Cancel, I am fine&rdquo;</em> check-in option on the dashboard.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
              <h3 className="font-display font-bold text-sm text-[#0077b6] dark:text-[#00f5d4]">
                3. AI Coach, Appointments &amp; Google Drive Vault
              </h3>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Ask the AI Rejuvenation Coach for recovery plans grounded in your readings, compare doctor fees and wait
                times in your local currency, or export encrypted JSON health backups to your personal Google Drive from
                <strong> Profile &amp; Drive</strong>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FFF8EB] dark:bg-[#2F2411] border border-[#F6D58E] dark:border-[#6B4E1B] flex items-start gap-2.5 text-xs text-[#9A5B00] dark:text-[#FFD080]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                For urgent medical emergencies, always dial your local emergency number (e.g., 995 / 911 / 999)
                immediately.
              </span>
            </div>
          </div>
        ) : sent ? (
          <div className="p-6 rounded-2xl bg-[#EAFBF1] dark:bg-[#0F2D27] border border-[#A7EBC3] dark:border-[#1F5C4D] text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#11643A] dark:text-[#80ed99]" />
            <h3 className="font-display text-lg font-bold text-[#11643A] dark:text-[#80ed99]">
              Message Received
            </h3>
            <p className="text-xs text-[#2B5940] dark:text-[#BCEFD0]">
              Thank you, {senderName}. Our care support team will reply to <strong>{senderEmail}</strong> regarding{' '}
              <em>{topic}</em> within 1 business day.
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3.5 rounded-2xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66]">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                <span>support@erejuvinate.org</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                <span>+65 6800 4210 (Care Desk)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Full name"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              >
                <option>Account &amp; Wearable Setup</option>
                <option>Family Circle &amp; Alerts</option>
                <option>Clinic / Doctor Onboarding</option>
                <option>Privacy &amp; Data Export</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Message *</label>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can our care support team help you?"
                className="w-full p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-white text-sm font-semibold"
              >
                Send Message
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
