import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  LogIn,
  RefreshCw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { IndividualProfile, UserAccount } from '../../types/erejuvinate';
import { api } from '../../lib/api';

interface AIAssistanceModalProps {
  open: boolean;
  currentUser: UserAccount | null;
  person: IndividualProfile | null;
  onClose: () => void;
  onOpenFullCoach: () => void;
  onGoToLogin: () => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

interface AssistMessage {
  role: 'user' | 'assistant';
  text: string;
}

export const AIAssistanceModal: React.FC<AIAssistanceModalProps> = ({
  open,
  currentUser,
  person,
  onClose,
  onOpenFullCoach,
  onGoToLogin,
  onToast,
}) => {
  const greetingText = currentUser
    ? `Hi ${currentUser.name.split(' ')[0]}! I am eRejuvinate AI Assistance powered by Gemini. Ask me about ${person ? `${person.full_name}’s` : 'your'} vitals, risk levels, sleep recovery, or WhatsApp care coordination.`
    : 'Welcome to eRejuvinate AI Assistance, powered by Gemini. Ask anything about blood pressure, glucose, sleep recovery, wearable care plans, or how eRejuvinate supports families and clinicians.';

  const [messages, setMessages] = useState<AssistMessage[]>([{ role: 'assistant', text: greetingText }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setErrorMsg('');
      setMessages((prev) => (prev.length <= 1 ? [{ role: 'assistant', text: greetingText }] : prev));
    }
  }, [open, greetingText]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!open) return null;

  const quickPrompts = currentUser
    ? [
        'Summarize my latest readings and risk tier.',
        'What daily hydration and salt targets fit my profile?',
        'Suggest a gentle 15-minute evening wind-down routine.',
      ]
    : [
        'How does eRejuvinate turn wearable readings into risk alerts?',
        'What should I do if a High-Risk blood pressure alert triggers?',
        'Suggest daily habits to improve sleep recovery and HRV.',
      ];

  const handleSend = async (customPrompt?: string) => {
    const q = (customPrompt ?? input).trim();
    if (!q || loading) return;

    const nextHistory: AssistMessage[] = [...messages, { role: 'user', text: q }];
    setMessages(nextHistory);
    if (!customPrompt) setInput('');
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.askGeminiAssistance(q, nextHistory, person?.individual_id);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI Assistance';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#051120]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-assistance-title"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#0D2136] border border-[#CFE5EE] dark:border-[#1F375C] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2EEF4] dark:border-[#1F375C] bg-[#F4F9FB] dark:bg-[#112240] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0077b6] to-[#00bbf9] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="ai-assistance-title"
                className="font-display text-base sm:text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] truncate"
              >
                eRejuvinate AI Assistance
              </h2>
              <p className="text-xs text-[#48657E] dark:text-[#95B3CC] truncate">
                Connected with Gemini ·{' '}
                {currentUser
                  ? `Personalized for ${person?.full_name || currentUser.name}`
                  : 'Instant Wellness & Platform Guidance'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistance"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#172C4E] text-[#48657E] dark:text-[#95B3CC] flex items-center justify-center hover:border-[#00bbf9] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 min-h-[260px]">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  m.role === 'user'
                    ? 'bg-[#0077b6] text-white'
                    : 'bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#00f5d4]'
                }`}
              >
                {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#0077b6] text-white'
                    : 'bg-[#F4F9FB] dark:bg-[#172C4E] text-[#0F2940] dark:text-[#E6F1F8] border border-[#E2EEF4] dark:border-[#243E66]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#48657E] dark:text-[#95B3CC] pl-10">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Gemini is preparing your guidance...</span>
            </div>
          )}

          {errorMsg && !loading && (
            <div className="rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] p-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#B43C00] dark:text-[#FFA27A] shrink-0 mt-0.5" />
                <p className="text-xs text-[#6B2714] dark:text-[#FFD6C9]">{errorMsg}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                  if (lastUser) {
                    setErrorMsg('');
                    handleSend(lastUser.text);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-[#B43C00] text-white text-xs font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Input & Quick Actions */}
        <div className="p-4 sm:p-5 border-t border-[#E2EEF4] dark:border-[#1F375C] bg-[#FAFCFE] dark:bg-[#0B192C] space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => handleSend(qp)}
                disabled={loading}
                className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#6CD4FF] hover:bg-[#DCEFF8] transition-colors text-left"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Gemini about vitals, recovery plans, or eRejuvinate..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] text-sm text-[#0F2940] dark:text-[#E6F1F8] focus:outline-none focus:ring-2 focus:ring-[#00bbf9]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question to Gemini"
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[#5B7890] dark:text-[#86A4BE]">
              Wellness support only — consult a physician for medical diagnosis.
            </span>
            <div className="flex items-center gap-2">
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToLogin();
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] font-semibold text-[#0F2940] dark:text-[#E6F1F8] inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#0077b6]" />
                  <span>Sign In</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullCoach();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold inline-flex items-center gap-1.5"
              >
                <span>{currentUser ? 'Open Full AI Recovery Plan' : 'Try Full AI Coach Demo'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
