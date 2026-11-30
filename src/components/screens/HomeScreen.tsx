import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Building2,
  Eye,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageCircle,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  UserPlus,
  Users,
  Watch,
} from 'lucide-react';
import type { UserAccount, UserRole } from '../../types/erejuvinate';
import { LogoMark } from '../common/BrandAndFeedback';
import { HelpAndContactModal, type SupportModalMode } from '../common/HelpAndContactModal';
import { SeamlessWearableImage, WEARABLE_KITS, WearablePreviewModal } from '../common/WearablePreviewModal';

interface HomeScreenProps {
  currentUser: UserAccount | null;
  onLogoClick: () => void;
  onGoToLogin: (preferredRole?: UserRole) => void;
  onStartOnboarding: () => void;
  onEnterWorkspace: () => void;
  onLogout: () => void;
  onReplayIntro: () => void;
  onOpenAIAssistance: () => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}[] = [
  {
    role: 'individual',
    title: 'Individual',
    subtitle: 'Personal Vitals & Risk Guard',
    description:
      'Track heart rate, blood pressure, glucose, SpO₂, and medicines with AI Coaching and WhatsApp Care.',
    icon: User,
    accentClass: 'bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#6CD4FF]',
  },
  {
    role: 'family',
    title: 'Family Members',
    subtitle: 'Consent-First Care Circle',
    description:
      'Monitor ageing parents or loved ones, receive risk-tiered alerts, and check in with one tap.',
    icon: Users,
    accentClass: 'bg-[#EAFBF1] dark:bg-[#0F2D27] text-[#11643A] dark:text-[#80ed99]',
  },
  {
    role: 'doctor',
    title: 'Doctors',
    subtitle: 'Clinical Triage & Guidance',
    description:
      'Review prioritized patient risk events, accept appointments, and publish approved care recommendations.',
    icon: Stethoscope,
    accentClass: 'bg-[#FFF4E5] dark:bg-[#2F2110] text-[#B45309] dark:text-[#FFC078]',
  },
  {
    role: 'institution_admin',
    title: 'Institute Admin',
    subtitle: 'Clinic & Hospital Operations',
    description:
      'Coordinate clinic capacity, escalations, doctor verifications, and institutional safety compliance.',
    icon: Building2,
    accentClass: 'bg-[#F0ECFF] dark:bg-[#241B4A] text-[#5B3CC4] dark:text-[#B9A7FF]',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  currentUser,
  onLogoClick,
  onGoToLogin,
  onStartOnboarding,
  onEnterWorkspace,
  onLogout,
  onReplayIntro,
  onOpenAIAssistance,
  onToast,
}) => {
  const [supportModal, setSupportModal] = useState<SupportModalMode>(null);
  const [wearablePreviewId, setWearablePreviewId] = useState<'active' | 'senior' | null>(null);

  return (
    <div className="min-h-screen bg-dawn-atmosphere text-[#0F2940] dark:text-[#E6F1F8] flex flex-col">
      {/* Top Header */}
      <header className="border-b border-[#CFE5EE] dark:border-[#1D3B56] bg-white/85 dark:bg-[#091D30]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-3">
          <LogoMark
            onClick={onLogoClick}
            ariaLabel={currentUser ? 'Go to your eRejuvinate Dashboard' : 'Go to eRejuvinate Home'}
          />

          <nav className="hidden md:flex items-center md:gap-3 lg:gap-5 md:text-xs lg:text-sm font-medium text-[#48657E] dark:text-[#95B3CC] min-w-0">
            <a
              href="#home-pillars"
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Features</span>
            </a>
            <a
              href="#home-roles"
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Roles</span>
            </a>
            <a
              href="#home-wearables"
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Watch className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Wearables</span>
            </a>
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Watch Intro</span>
            </button>
            <button
              type="button"
              onClick={onOpenAIAssistance}
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>AI Assistance</span>
            </button>
            <button
              type="button"
              onClick={() => setSupportModal('help')}
              className="inline-flex items-center gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Help</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={onEnterWorkspace}
                  className="min-h-[40px] lg:min-h-[44px] px-3.5 lg:px-4 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-xs lg:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Open Workspace</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[40px] lg:min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] text-[#B43C00] dark:text-[#FFA27A] font-semibold text-xs lg:text-sm inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-90"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onGoToLogin()}
                  className="min-h-[40px] lg:min-h-[44px] px-3.5 lg:px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] hover:border-[#00bbf9] text-[#0F2940] dark:text-[#E6F1F8] font-semibold text-xs lg:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={onStartOnboarding}
                  className="min-h-[40px] lg:min-h-[44px] px-3.5 lg:px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-xs lg:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Account</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-10">
        {/* Hero Banner */}
        <section className="relative rounded-3xl overflow-hidden border border-[#1E2B3A] bg-black min-h-[380px] lg:min-h-[440px] grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 relative z-10 p-6 sm:p-10 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-[#00f5d4]">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {currentUser
                  ? `Signed in as ${currentUser.name} · Active eRejuvinate Session`
                  : 'eRejuvinate Home · Connected Wearable Health & Risk Care'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight [text-wrap:balance]">
              {currentUser
                ? `Welcome back, ${currentUser.name.split(' ')[0]}.`
                : 'Proactive biometric care for individuals, families, and doctors.'}
            </h1>

            <p className="text-sm sm:text-base text-[#D3E5F5] leading-relaxed max-w-xl">
              Continuous wearable telemetry, risk-tiered alerts, WhatsApp Chat coordination with Family, Doctors, and Medicine Shops, and AI-guided wellness—across watch, mobile, tablet, and desktop.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={onEnterWorkspace}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Go to My Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAIAssistance}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 text-[#00f5d4]" />
                    <span>AI Assistance</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onGoToLogin()}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Login to Account</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartOnboarding}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>Start Free Onboarding</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAIAssistance}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 text-[#00f5d4]" />
                    <span>AI Assistance</span>
                  </button>
                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <PlayCircle className="w-4 h-4 text-[#00f5d4]" />
                    <span>Watch Intro</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative h-72 sm:h-80 lg:h-full min-h-[300px] bg-black flex items-center justify-center overflow-hidden">
            <SeamlessWearableImage
              src="/assets/aistudio/Band2_68eb055d.jpg"
              alt="eRejuvinate connected wearable belt, wrist guards, and biometric sensor gloves"
            />
          </div>
        </section>

        {/* Core Feature Pillars */}
        <section id="home-pillars" className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 shadow-sm">
            <BellRing className="w-6 h-6 text-[#0077b6] dark:text-[#00bbf9] mb-3" />
            <h2 className="font-display text-base font-bold">Risk-Tiered Safety Engine</h2>
            <p className="mt-1.5 text-sm text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
              Automatically classifies High, Medium, Low, and No-Risk vitals by age band, blood group, and personal thresholds.
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 shadow-sm">
            <MessageCircle className="w-6 h-6 text-[#11643A] dark:text-[#80ed99] mb-3" />
            <h2 className="font-display text-base font-bold">WhatsApp Chat Care Hub</h2>
            <p className="mt-1.5 text-sm text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
              Connect, send vitals check-ins, book doctor appointments, and order medicine refills with Family, Doctors, and Pharmacies.
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 shadow-sm flex flex-col justify-between gap-3">
            <div>
              <Sparkles className="w-6 h-6 text-[#ff8800] mb-3" />
              <h2 className="font-display text-base font-bold">AI Rejuvenation Coach</h2>
              <p className="mt-1.5 text-sm text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Personalized daily nutrition, hydration, sleep, and lifestyle guidance grounded in your live readings.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAIAssistance}
              className="self-start text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4] inline-flex items-center gap-1.5 hover:underline"
            >
              <span>Ask Gemini AI Assistance</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Care Roles Directory with Distinct Icons */}
        <section id="home-roles" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold">Role-Based Care Portals</h2>
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                Choose your role to sign in directly to your tailored workspace.
              </p>
            </div>
            {!currentUser && (
              <button
                type="button"
                onClick={() => onGoToLogin()}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#1F375C] bg-white dark:bg-[#112240] text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] inline-flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Go to Sign In Portal</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.role}
                  className="rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.accentClass}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold">{card.title}</h3>
                      <p className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">{card.subtitle}</p>
                    </div>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">{card.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => (currentUser ? onEnterWorkspace() : onGoToLogin(card.role))}
                    className="min-h-[40px] w-full px-3.5 py-2 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] hover:bg-[#EAF5FA] dark:hover:bg-[#1E3760] border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] inline-flex items-center justify-center gap-1.5"
                  >
                    <span>{currentUser ? 'Open Workspace' : `Sign in as ${card.title}`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pre-Purchase Wearable Hardware Showcase */}
        <section id="home-wearables" className="rounded-3xl bg-white/90 dark:bg-[#112240]/92 border border-[#D8E7F0] dark:border-[#1F375C] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2EEF4] dark:border-[#1F375C] pb-5">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">
                Connected Hardware Preview · View Before Buying
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Explore the eRejuvinate Wearable Kits
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setWearablePreviewId('active')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Eye className="w-4 h-4" />
              <span>Inspect Both Devices</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {WEARABLE_KITS.map((kit) => (
              <article
                key={kit.id}
                className="rounded-2xl bg-black text-white border border-[#1E2A38] overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setWearablePreviewId(kit.id)}
                  className="w-full h-[340px] sm:h-[380px] bg-black flex items-center justify-center overflow-hidden group cursor-pointer"
                  aria-label={`Inspect ${kit.modelName}`}
                >
                  <SeamlessWearableImage
                    src={kit.image}
                    alt={kit.imageAlt}
                    className="transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </button>
                <div className="p-5 sm:p-6 bg-[#070B11] flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#95B3CC]">{kit.audience}</p>
                    <h3 className="font-display text-lg font-bold text-white">{kit.modelName}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWearablePreviewId(kit.id)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F1824] border border-[#24364B] hover:border-[#00bbf9] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    View Specs · {kit.priceLabel}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#CFE5EE]/70 dark:border-[#1D3B56] bg-white/75 dark:bg-[#091D30]/85 backdrop-blur-md py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#34516A] dark:text-[#A9C4DA]">
          <span>eRejuvinate Connected Health &amp; Risk Care</span>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setSupportModal('help')}
              className="font-semibold text-[#0077b6] dark:text-[#00f5d4] hover:underline"
            >
              Help
            </button>
            <button
              type="button"
              onClick={() => setSupportModal('contact')}
              className="font-semibold text-[#0077b6] dark:text-[#00f5d4] hover:underline"
            >
              Contact Us
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={onLogout}
                className="font-semibold text-[#B43C00] dark:text-[#FFA27A] hover:underline inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onGoToLogin()}
                className="font-semibold text-[#0077b6] dark:text-[#00f5d4] hover:underline inline-flex items-center gap-1"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      <HelpAndContactModal
        mode={supportModal}
        onClose={() => setSupportModal(null)}
        onSwitchMode={(next) => setSupportModal(next)}
      />

      <WearablePreviewModal
        open={wearablePreviewId !== null}
        initialKitId={wearablePreviewId || 'active'}
        onClose={() => setWearablePreviewId(null)}
        onReserveKit={(kit, size) => {
          onToast(`${kit.modelName} (${size}) reserved.`, 'success');
        }}
      />
    </div>
  );
};
