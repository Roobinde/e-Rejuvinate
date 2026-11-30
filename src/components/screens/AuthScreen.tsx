import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  UserPlus,
  Users,
  Watch,
} from 'lucide-react';
import type { AssociatedPartner, UserAccount, UserRole } from '../../types/erejuvinate';
import { api, setSessionToken } from '../../lib/api';
import { setManualGoogleAuthInProgress, signInWithGoogleAccount } from '../../lib/googleAuth';
import {
  loadCarePartnersFromFirestore,
  loadSubcollectionsFromFirestore,
  persistCarePartnerToFirestore,
  syncFirebaseUserAndIndividuals,
} from '../../lib/firestoreStore';
import { LogoMark } from '../common/BrandAndFeedback';
import { HelpAndContactModal, type SupportModalMode } from '../common/HelpAndContactModal';
import { SeamlessWearableImage, WEARABLE_KITS, WearablePreviewModal } from '../common/WearablePreviewModal';

interface AuthScreenProps {
  currentUser?: UserAccount | null;
  initialRole?: UserRole;
  onSignedIn: (user: UserAccount, driveConnected?: boolean, driveEmail?: string, preferredPersonId?: string) => void;
  onStartOnboarding: (role?: UserRole) => void;
  onReplayIntro: () => void;
  onOpenAIAssistance: () => void;
  onLogoClick: () => void;
  onBackToHome: () => void;
  onLogout?: () => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  emailHint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { role: 'individual', label: 'Individual', emailHint: 'ranna.dey@erejuvinate.org', icon: User },
  { role: 'family', label: 'Family Member', emailHint: 'ananya.dey@erejuvinate.org', icon: Users },
  { role: 'doctor', label: 'Doctor', emailHint: 'dr.mayalin@mountelizabeth.sg', icon: Stethoscope },
  { role: 'institution_admin', label: 'Institute Admin', emailHint: 'ops@singaporegeneral.sg', icon: Building2 },
  { role: 'platform_admin', label: 'Admin', emailHint: 'platform.admin@erejuvinate.org', icon: ShieldCheck },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  currentUser,
  initialRole = 'individual',
  onSignedIn,
  onStartOnboarding,
  onReplayIntro,
  onOpenAIAssistance,
  onLogoClick,
  onBackToHome,
  onLogout,
  onToast,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [email, setEmail] = useState(
    ROLE_OPTIONS.find((r) => r.role === initialRole)?.emailHint || 'ranna.dey@erejuvinate.org'
  );
  const [password, setPassword] = useState('eRejuvinate2026!');
  const [mfaCode, setMfaCode] = useState('482910');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [supportModal, setSupportModal] = useState<SupportModalMode>(null);
  const [wearablePreviewId, setWearablePreviewId] = useState<'active' | 'senior' | null>(null);
  const [partners, setPartners] = useState<{
    doctors: AssociatedPartner[];
    institution_admins: AssociatedPartner[];
    total: number;
  }>({ doctors: [], institution_admins: [], total: 0 });
  const [showPartnersList, setShowPartnersList] = useState<boolean>(
    initialRole === 'doctor' || initialRole === 'institution_admin'
  );
  const [partnerFilter, setPartnerFilter] = useState<'all' | 'doctor' | 'institution_admin'>(
    initialRole === 'institution_admin' ? 'institution_admin' : initialRole === 'doctor' ? 'doctor' : 'all'
  );

  const fetchPartners = useCallback(async () => {
    try {
      const data = await api.getAssociatedPartners();
      setPartners(data);
    } catch {
      // Keep UI functional even if offline
    }
  }, []);

  useEffect(() => {
    void fetchPartners();
  }, [fetchPartners]);

  useEffect(() => {
    const matched = ROLE_OPTIONS.find((r) => r.role === initialRole);
    if (matched) {
      setSelectedRole(matched.role);
      setEmail(matched.emailHint);
    }
    if (initialRole === 'doctor' || initialRole === 'institution_admin') {
      setShowPartnersList(true);
      setPartnerFilter(initialRole);
    }
  }, [initialRole]);

  const handleRolePick = (role: UserRole, emailHint: string) => {
    setSelectedRole(role);
    setEmail(emailHint);
    setError('');
    if (role === 'doctor' || role === 'institution_admin') {
      setShowPartnersList(true);
      setPartnerFilter(role);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setSessionToken(res.token);
      onToast(`Signed in as ${res.user.name}`, 'success');
      onSignedIn(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRoleLaunch = async (role: UserRole) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.demoSession(role);
      setSessionToken(res.token);
      onToast(`Entered workspace as ${res.user.name} (${role.replace('_', ' ')})`, 'success');
      onSignedIn(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setManualGoogleAuthInProgress(true);
    setError('');
    try {
      const { user: fbUser, idToken } = await signInWithGoogleAccount();
      const signupRole = selectedRole !== 'platform_admin' ? selectedRole : undefined;
      const res = await api.googleSession(idToken, signupRole);
      setSessionToken(res.token);

      if (res.partner) {
        await persistCarePartnerToFirestore(fbUser.uid, res.partner).catch(() => {});
        void fetchPartners();
      }

      const individuals = await syncFirebaseUserAndIndividuals(fbUser, res.user.name);
      const primaryId = individuals[0]?.individual_id || res.primaryIndividualId;
      const [subs, carePartners] = await Promise.all([
        loadSubcollectionsFromFirestore(fbUser.uid, primaryId),
        loadCarePartnersFromFirestore(fbUser.uid).catch(() => []),
      ]);
      await api.hydrateFromFirestore({ individuals, ...subs, care_partners: carePartners });

      onToast(`Signed in with Google (${fbUser.email || res.user.name})`, 'success');
      onSignedIn(res.user, false, fbUser.email || undefined, primaryId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled or failed';
      setError(msg);
      onToast(msg, 'error');
    } finally {
      setManualGoogleAuthInProgress(false);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dawn-atmosphere text-[#0F2940] dark:text-[#E6F1F8] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-[#CFE5EE] dark:border-[#1D3B56] bg-white/80 dark:bg-[#091D30]/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-3 lg:gap-6">
          <LogoMark
            onClick={onLogoClick}
            ariaLabel={currentUser ? 'Go to your eRejuvinate Dashboard' : 'Go to eRejuvinate Home'}
          />
          <nav className="hidden md:flex items-center md:gap-2.5 lg:gap-5 md:text-xs lg:text-sm font-medium text-[#48657E] dark:text-[#95B3CC] min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Home className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Home</span>
            </button>
            <a
              href="#pillars"
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Features</span>
            </a>
            <a
              href="#roles"
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Care Roles</span>
            </a>
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Watch Intro</span>
            </button>
            <button
              type="button"
              onClick={() => setSupportModal('help')}
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Help</span>
            </button>
            <button
              type="button"
              onClick={onOpenAIAssistance}
              className="inline-flex items-center gap-1 lg:gap-1.5 hover:text-[#0077b6] dark:hover:text-[#00f5d4] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>AI Assistance</span>
            </button>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="md:hidden min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D8E7F0] dark:border-[#1F375C] bg-white dark:bg-[#112240] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 text-[#0077b6]" />
              <span>Home</span>
            </button>
            {currentUser && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] lg:min-h-[44px] px-3 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] text-[#B43C00] dark:text-[#FFA27A] font-semibold text-xs lg:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartOnboarding(selectedRole)}
              className="min-h-[40px] lg:min-h-[44px] px-3.5 lg:px-5 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-xs lg:text-sm transition-colors whitespace-nowrap shrink-0"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Hero & Feature Pillars */}
        <section className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="relative rounded-3xl overflow-hidden border border-[#1E2B3A] bg-black min-h-[340px] lg:min-h-[420px] flex items-end">
            <img
              src="/assets/aistudio/Band2_68eb055d.jpg"
              alt="eRejuvinate connected wearable health system"
              referrerPolicy="no-referrer"
              style={{
                maskImage: 'radial-gradient(ellipse 85% 90% at 55% 42%, black 50%, transparent 98%)',
                WebkitMaskImage: 'radial-gradient(ellipse 85% 90% at 55% 42%, black 50%, transparent 98%)',
              }}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/15" />
            <div className="relative z-10 p-6 sm:p-8 max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#00f5d4] mb-2">
                Connected Wearable Health · Watch · Mobile · Tablet · Web
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                Protect the people you love with timely, risk-tiered care.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#D3E5F5] leading-relaxed">
                Personalised by age group, blood group, and medical conditions—turning wearable readings into coordinated action across family circles, doctors, and hospitals.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onStartOnboarding(selectedRole)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Start 4-Step Onboarding</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm whitespace-nowrap shrink-0"
                >
                  Watch Startup Video
                </button>
                <button
                  type="button"
                  onClick={onOpenAIAssistance}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-[#00f5d4]" />
                  <span>AI Assistance</span>
                </button>
                <a
                  href="#wearables"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Watch className="w-4 h-4 text-[#00f5d4]" />
                  <span>Preview Devices</span>
                </a>
              </div>
            </div>
          </div>

          <div id="pillars" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C]">
              <BellRing className="w-5 h-5 text-[#0077b6] dark:text-[#00bbf9] mb-2.5" />
              <h2 className="font-display text-sm font-bold">Risk-Tiered Alerts</h2>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Automatic High, Medium, Low, and No-Risk routing with clinician safety limits.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C]">
              <Users className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4] mb-2.5" />
              <h2 className="font-display text-sm font-bold">Family & Doctor Sharing</h2>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Consent-first visibility across ageing parents, caregivers, and assigned doctors.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C]">
              <Stethoscope className="w-5 h-5 text-[#0077b6] dark:text-[#80ed99] mb-2.5" />
              <h2 className="font-display text-sm font-bold">Cost & Wait Transparency</h2>
              <p className="mt-1 text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                Compare private, public, GP, home-visit, and online care in local currency.
              </p>
            </div>
          </div>
        </section>

        {/* Right Sign-In & Role Portal Card */}
        <section id="roles" className="lg:col-span-5 bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold">Sign in to eRejuvinate</h2>
                <p className="text-xs text-[#48657E] dark:text-[#95B3CC] mt-0.5">
                  Role-aware access across all connected platforms
                </p>
              </div>
              <ShieldCheck className="w-6 h-6 text-[#0077b6] dark:text-[#00f5d4] shrink-0" />
            </div>

            {/* Role selector */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-2">
                Select User Role
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_OPTIONS.map((opt) => {
                  const RoleIcon = opt.icon;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => handleRolePick(opt.role, opt.emailHint)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        selectedRole === opt.role
                          ? 'bg-[#0077b6] border-[#0077b6] text-white'
                          : 'bg-[#F4F9FB] dark:bg-[#162B4D] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#C6DDF0] hover:border-[#00bbf9]'
                      }`}
                    >
                      <RoleIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                  Email or phone
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm focus:outline-none focus:ring-2 focus:ring-[#00bbf9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold mb-1">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm focus:outline-none focus:ring-2 focus:ring-[#00bbf9]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-mfa" className="block text-xs font-semibold mb-1">
                    MFA Code
                  </label>
                  <input
                    id="auth-mfa"
                    type="text"
                    inputMode="numeric"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] font-mono-tabular text-sm focus:outline-none focus:ring-2 focus:ring-[#00bbf9]"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-[#B43C00] dark:text-[#FFA27A] bg-[#FFF1EB] dark:bg-[#3A1A14] px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPartnersList((v) => !v)}
                  className={`min-h-[46px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                    showPartnersList
                      ? 'bg-[#EAF5FA] dark:bg-[#172C4E] border-[#0077b6] dark:border-[#00f5d4] text-[#0077b6] dark:text-[#00f5d4]'
                      : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#C6DDF0] hover:border-[#00bbf9]'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                  <span>Doctors &amp; Admins ({partners.total})</span>
                  {showPartnersList ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>
            </form>

            {showPartnersList && (
              <div className="mt-4 rounded-2xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F7FBFD] dark:bg-[#0B192C] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#0F2940] dark:text-[#E6F1F8]">
                      Associated Doctors &amp; Institute Admins
                    </h3>
                    <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC]">
                      Updates automatically with every Doctor or Institute Admin sign-up
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['all', 'doctor', 'institution_admin'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setPartnerFilter(tab)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          partnerFilter === tab
                            ? 'bg-[#0077b6] text-white'
                            : 'bg-white dark:bg-[#162B4D] text-[#48657E] dark:text-[#95B3CC] border border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        {tab === 'all'
                          ? `All (${partners.total})`
                          : tab === 'doctor'
                          ? `Doctors (${partners.doctors.length})`
                          : `Admins (${partners.institution_admins.length})`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {[
                    ...(partnerFilter === 'institution_admin' ? [] : partners.doctors),
                    ...(partnerFilter === 'doctor' ? [] : partners.institution_admins),
                  ].map((partner) => {
                    const isDoctor = partner.role === 'doctor';
                    return (
                      <div
                        key={`${partner.role}-${partner.id}`}
                        onClick={() => {
                          if (partner.email_hint) {
                            setSelectedRole(partner.role);
                            setEmail(partner.email_hint);
                            onToast(`Selected ${partner.name} for sign-in`, 'info');
                          }
                        }}
                        className={`p-2.5 rounded-xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] flex items-center justify-between gap-2 ${
                          partner.email_hint ? 'cursor-pointer hover:border-[#00bbf9]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isDoctor
                                ? 'bg-[#FFF4E5] dark:bg-[#2F2110] text-[#B45309] dark:text-[#FFC078]'
                                : 'bg-[#F0ECFF] dark:bg-[#241B4A] text-[#5B3CC4] dark:text-[#B9A7FF]'
                            }`}
                          >
                            {isDoctor ? <Stethoscope className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{partner.name}</p>
                            <p className="text-[11px] text-[#48657E] dark:text-[#95B3CC] truncate">
                              {partner.specialty_or_department} · {partner.institution_name}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                            partner.verification_status === 'verified' || partner.verification_status === 'active'
                              ? 'bg-[#EAFBF1] dark:bg-[#0F2D27] text-[#11643A] dark:text-[#80ed99]'
                              : 'bg-[#FFF8EB] dark:bg-[#2F2411] text-[#9A5B00] dark:text-[#FFD080]'
                          }`}
                        >
                          {partner.verification_status}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onStartOnboarding('doctor')}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] hover:border-[#00bbf9] text-[11px] font-semibold text-[#0077b6] dark:text-[#00f5d4] inline-flex items-center justify-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Sign up Doctor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartOnboarding('institution_admin')}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] hover:border-[#00bbf9] text-[11px] font-semibold text-[#5B3CC4] dark:text-[#B9A7FF] inline-flex items-center justify-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Sign up Institute Admin</span>
                  </button>
                </div>
              </div>
            )}

            <div className="my-4 flex items-center gap-3 text-xs text-[#48657E] dark:text-[#95B3CC]">
              <div className="h-px flex-1 bg-[#D8E7F0] dark:bg-[#1F375C]" />
              <span>or connect Workspace</span>
              <div className="h-px flex-1 bg-[#D8E7F0] dark:bg-[#1F375C]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {googleLoading ? 'Connecting Google...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>

          <div className="pt-4 border-t border-[#D8E7F0] dark:border-[#1F375C]">
            <p className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-2">
              Quick Demo Access (Pre-Seeded Accounts)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ROLE_OPTIONS.map((opt) => {
                const RoleIcon = opt.icon;
                return (
                  <button
                    key={`quick-${opt.role}`}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickRoleLaunch(opt.role)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EAF3F7] dark:bg-[#162B4D] hover:bg-[#D8EBF4] dark:hover:bg-[#1E3A66] text-xs font-semibold text-[#0077b6] dark:text-[#00bbf9] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <RoleIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Pre-Purchase Wearable Hardware Showcase */}
      <section id="wearables" className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-12">
        <div className="rounded-3xl bg-white/90 dark:bg-[#112240]/92 backdrop-blur-md border border-[#D8E7F0] dark:border-[#1F375C] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2EEF4] dark:border-[#1F375C] pb-5">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4]">
                Connected Hardware Preview · View Before Buying
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1 [text-wrap:balance]">
                Inspect the eRejuvinate Wearable System
              </h2>
              <p className="mt-1.5 text-sm text-[#48657E] dark:text-[#95B3CC]">
                Compare both complete kits—Bio-Telemetry Waist Belt, Dual Wrist Bands, and Sensor Gloves—and zoom into the sensors before ordering.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWearablePreviewId('active')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Eye className="w-4 h-4" />
              <span>Open Full Device Viewer</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {WEARABLE_KITS.map((kit) => (
              <article
                key={kit.id}
                className="rounded-2xl bg-black text-white border border-[#1E2A38] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setWearablePreviewId(kit.id)}
                    className="w-full h-[380px] sm:h-[420px] bg-black flex items-center justify-center overflow-hidden group cursor-pointer"
                    aria-label={`Inspect ${kit.modelName}`}
                  >
                    <SeamlessWearableImage
                      src={kit.image}
                      alt={kit.imageAlt}
                      className="transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-5 sm:p-6 pt-2 space-y-3 bg-gradient-to-b from-black to-[#070B11]">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#95B3CC]">{kit.audience}</p>
                        <h3 className="font-display text-xl font-bold text-white mt-0.5">{kit.modelName}</h3>
                      </div>
                      <span className="font-display text-xl font-bold font-mono tabular-nums text-[#00f5d4] shrink-0">
                        {kit.priceLabel}
                      </span>
                    </div>

                    <p className="text-xs text-[#A9C4DA]">
                      {kit.battery} · {kit.protection}
                    </p>

                    <ul className="space-y-1.5 text-xs text-[#C6DDF0] pt-1">
                      {kit.included.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#80ed99] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-2 bg-[#070B11] flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setWearablePreviewId(kit.id)}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0F1824] border border-[#24364B] hover:border-[#00bbf9] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 text-[#00f5d4]" />
                    <span>Inspect Hardware</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartOnboarding(selectedRole)}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Order &amp; Set Up</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#CFE5EE]/70 dark:border-[#1D3B56] bg-white/70 dark:bg-[#091D30]/80 backdrop-blur-md py-3 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#34516A] dark:text-[#A9C4DA]">
          <span>eRejuvinate Connected Health &amp; Risk Care</span>
          <div className="flex items-center gap-5">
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
