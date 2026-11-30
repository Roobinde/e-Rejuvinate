import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Droplets,
  Moon,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  User,
} from 'lucide-react';
import type { AICoachPlan, IndividualProfile } from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { SkeletonBlock } from '../common/BrandAndFeedback';

interface AICoachScreenProps {
  person: IndividualProfile | null;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

interface ChatEntry {
  role: 'user' | 'assistant';
  text: string;
}

const DEFAULT_GREETING: ChatEntry = {
  role: 'assistant',
  text: 'Hello! I am your eRejuvinate Recovery & Wellness Coach. Ask me about today’s blood pressure, sleep recovery, hydration targets, or gentle mobility tailored to your logged readings.',
};

export const AICoachScreen: React.FC<AICoachScreenProps> = ({ person, onToast }) => {
  const [plan, setPlan] = useState<AICoachPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');

  const [messages, setMessages] = useState<ChatEntry[]>([DEFAULT_GREETING]);
  const [prompt, setPrompt] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    setPlan(null);
    setPlanError('');
    setPlanLoading(false);
    setMessages([DEFAULT_GREETING]);
    setPrompt('');
  }, [person?.individual_id]);

  if (!person) return null;

  const handleGeneratePlan = async () => {
    setPlanLoading(true);
    setPlanError('');
    try {
      const res = await api.generateAIPlan(person.individual_id);
      setPlan(res.plan);
      onToast('Personalized daily rejuvenation plan generated.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Coach service';
      setPlanError(msg);
      onToast(msg, 'error');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleSendChat = async (customText?: string) => {
    const q = (customText ?? prompt).trim();
    if (!q || chatLoading) return;
    const nextHistory: ChatEntry[] = [...messages, { role: 'user', text: q }];
    setMessages(nextHistory);
    if (!customText) setPrompt('');
    setChatLoading(true);
    try {
      const res = await api.askAICoach(person.individual_id, q, nextHistory);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Coach failed to respond';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `I could not complete that request right now: ${msg}` },
      ]);
      onToast(msg, 'error');
    } finally {
      setChatLoading(false);
    }
  };

  const quickPrompts = [
    'How can I lower my blood pressure safely today?',
    'Review my hydration and salt balance for this week.',
    'Suggest a 15-minute evening sleep wind-down routine.',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#0077b6] dark:text-[#00f5d4]" />
            <span>AI Rejuvenation Coach &amp; Smart Insights</span>
          </h1>
          <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
            Server-side Gemini insights grounded in <strong>{person.full_name}</strong>’s live biometrics &amp; diet logs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGeneratePlan}
          disabled={planLoading}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white font-semibold text-sm flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${planLoading ? 'animate-spin' : ''}`} />
          <span>{planLoading ? 'Generating Plan...' : 'Generate Daily Recovery Plan'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Structured Plan Column */}
        <div className="lg:col-span-7 space-y-4">
          {planLoading && (
            <div className="space-y-3">
              <SkeletonBlock className="h-28" />
              <SkeletonBlock className="h-44" />
              <SkeletonBlock className="h-32" />
            </div>
          )}

          {planError && !planLoading && (
            <div className="rounded-2xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] p-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#B43C00] dark:text-[#FFA27A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-[#B43C00] dark:text-[#FFA27A]">Plan Generation Unavailable</p>
                  <p className="text-xs text-[#6B2714] dark:text-[#FFD6C9] mt-1">{planError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGeneratePlan}
                className="px-3 py-1.5 rounded-lg bg-[#B43C00] hover:bg-[#912f00] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {!plan && !planLoading && !planError && (
            <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <img
                  src="/assets/aistudio/image_4a6d1909_392522b8.jpg"
                  alt="Rejuvenation guidance"
                  referrerPolicy="no-referrer"
                  className="w-full sm:w-36 h-28 rounded-xl object-cover shrink-0"
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                    Structured Daily Recovery Blueprint
                  </h2>
                  <p className="text-sm text-[#48657E] dark:text-[#95B3CC] mt-1 leading-relaxed">
                    Tap <strong>Generate Daily Recovery Plan</strong> to synthesize {person.full_name}’s latest wearable
                    readings, medicines, and diet records into morning, midday, and evening actions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {plan && !planLoading && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0077b6] dark:text-[#00f5d4]">
                  Personalized Recovery Plan
                </p>
                <h2 className="font-display text-xl font-bold text-[#0F2940] dark:text-[#E6F1F8] mt-1">
                  {plan.headline}
                </h2>
                <p className="text-sm text-[#48657E] dark:text-[#95B3CC] mt-2 leading-relaxed">
                  {plan.readinessSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { title: 'Morning', items: plan.morningRoutine, icon: Sunrise },
                  { title: 'Midday', items: plan.middayRoutine, icon: Sun },
                  { title: 'Evening', items: plan.eveningRoutine, icon: Moon },
                ].map((block) => {
                  const Icon = block.icon;
                  const routineItems = Array.isArray(block.items) ? block.items : [];
                  return (
                    <div
                      key={block.title}
                      className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-4 shadow-sm"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <Icon className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                        <h3 className="font-display font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                          {block.title}
                        </h3>
                      </div>
                      {routineItems.length > 0 ? (
                        <ul className="space-y-2 text-xs text-[#48657E] dark:text-[#95B3CC]">
                          {routineItems.map((step, i) => (
                            <li key={i} className="leading-relaxed">
                              • {step}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#708CA3] dark:text-[#7F9EB8] italic">
                          Maintain gentle pacing and hydration check-ins.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {plan.nutritionTargets && (
                <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <Droplets className="w-4 h-4 text-[#00bbf9]" />
                    <h3 className="font-display font-bold text-sm text-[#0F2940] dark:text-[#E6F1F8]">
                      Daily Nutrition &amp; Hydration Targets
                    </h3>
                  </div>
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <div className="p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E]">
                      <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Water Goal</p>
                      <p className="font-mono-tabular font-bold text-base text-[#0F2940] dark:text-[#E6F1F8]">
                        {plan.nutritionTargets.waterMl} ml
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E]">
                      <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Max Sugar</p>
                      <p className="font-mono-tabular font-bold text-base text-[#0F2940] dark:text-[#E6F1F8]">
                        {plan.nutritionTargets.maxSugarG} g
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E]">
                      <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">Max Salt</p>
                      <p className="font-mono-tabular font-bold text-base text-[#0F2940] dark:text-[#E6F1F8]">
                        {plan.nutritionTargets.maxSaltG} g
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">{plan.nutritionTargets.guidance}</p>
                </div>
              )}

              {plan.safetyWatchouts && plan.safetyWatchouts.length > 0 && (
                <div className="rounded-2xl bg-[#FFF8EB] dark:bg-[#2F2411] border border-[#F6D58E] dark:border-[#6B4E1B] p-4">
                  <div className="flex items-center gap-2 mb-2 text-[#9A5B00] dark:text-[#FFD080]">
                    <ShieldAlert className="w-4 h-4" />
                    <h3 className="font-display font-bold text-xs uppercase tracking-wider">Safety Watchouts</h3>
                  </div>
                  <ul className="space-y-1 text-xs text-[#6B4812] dark:text-[#FFE4AD]">
                    {plan.safetyWatchouts.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Conversational Assistant */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-5 shadow-sm flex flex-col h-[560px]">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2EEF4] dark:border-[#1F375C]">
            <Bot className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
            <h2 className="font-display text-base font-bold text-[#0F2940] dark:text-[#E6F1F8]">
              Interactive Coach Chat
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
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
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#0077b6] text-white'
                      : 'bg-[#F4F9FB] dark:bg-[#172C4E] text-[#0F2940] dark:text-[#E6F1F8] border border-[#E2EEF4] dark:border-[#243E66]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs text-[#48657E] dark:text-[#95B3CC] pl-10">Coach is reviewing readings...</div>
            )}
          </div>

          <div className="pt-2 space-y-2 border-t border-[#E2EEF4] dark:border-[#1F375C]">
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => handleSendChat(qp)}
                  disabled={chatLoading}
                  className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#6CD4FF] hover:bg-[#DCEFF8] transition-colors text-left"
                >
                  {qp}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about vitals, sleep, diet, or recovery..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm text-[#0F2940] dark:text-[#E6F1F8]"
              />
              <button
                type="submit"
                disabled={chatLoading || !prompt.trim()}
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white flex items-center justify-center disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
