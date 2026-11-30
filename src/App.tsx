import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Database,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  User,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type {
  AlertItem,
  BiometricReading,
  ConsentRecord,
  DietLog,
  EmergencyContact,
  FamilyLink,
  IndividualProfile,
  MedicineItem,
  RecommendationItem,
  RiskEvent,
  UserAccount,
  UserRole,
  WearableDevice,
} from './types/erejuvinate';
import { api, getSessionToken, setSessionToken } from './lib/api';
import { isGoogleSignInActive, onFirebaseAuthChange, signOutGoogleDrive } from './lib/googleAuth';
import {
  loadCarePartnersFromFirestore,
  loadSubcollectionsFromFirestore,
  syncFirebaseUserAndIndividuals,
} from './lib/firestoreStore';
import { LogoMark, ToastContainer, type ToastMessage } from './components/common/BrandAndFeedback';
import { SplashIntro } from './components/screens/SplashIntro';
import { HomeScreen } from './components/screens/HomeScreen';
import { AuthScreen } from './components/screens/AuthScreen';
import { OnboardingWizard } from './components/screens/OnboardingWizard';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { WellnessLogScreen } from './components/screens/WellnessLogScreen';
import { AICoachScreen } from './components/screens/AICoachScreen';
import { CareAndProgramsScreen } from './components/screens/CareAndProgramsScreen';
import { AnalyticsScreen } from './components/screens/AnalyticsScreen';
import { RecordsManagerScreen } from './components/screens/RecordsManagerScreen';
import { ProfileSettingsScreen } from './components/screens/ProfileSettingsScreen';
import { WhatsAppChatScreen } from './components/screens/WhatsAppChatScreen';
import { AIAssistanceModal } from './components/common/AIAssistanceModal';

type EntryStage = 'splash' | 'home' | 'auth' | 'onboarding' | 'app';
type AppTab = 'home' | 'log' | 'coach' | 'whatsapp' | 'care' | 'analytics' | 'records' | 'profile';

export default function App() {
  const [stage, setStage] = useState<EntryStage>('splash');
  const [preferredLoginRole, setPreferredLoginRole] = useState<UserRole>('individual');
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [darkMode, setDarkMode] = useState(false);
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [aiAssistanceOpen, setAiAssistanceOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [people, setPeople] = useState<IndividualProfile[]>([]);
  const [activePersonId, setActivePersonId] = useState<string>('ind-self');
  const [familyLinks, setFamilyLinks] = useState<FamilyLink[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [devices, setDevices] = useState<WearableDevice[]>([]);

  const [person, setPerson] = useState<IndividualProfile | null>(null);
  const [readings, setReadings] = useState<BiometricReading[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [dietLogs, setDietLogs] = useState<DietLog[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loadingDash, setLoadingDash] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadFamilyAndDashboard = useCallback(
    async (preferredPersonId?: string) => {
      setLoadingDash(true);
      try {
        const fam = await api.getFamilyContext();
        setPeople(fam.people);
        setFamilyLinks(fam.family_links);
        setConsents(fam.consents);
        setEmergencyContacts(fam.emergency_contacts);
        setDevices(fam.devices);

        const targetId =
          preferredPersonId && fam.people.some((p) => p.individual_id === preferredPersonId)
            ? preferredPersonId
            : fam.people.some((p) => p.individual_id === activePersonId)
            ? activePersonId
            : fam.people[0]?.individual_id || 'ind-self';

        setActivePersonId(targetId);

        const dash = await api.getDashboard(targetId);
        setPerson(dash.person);
        setReadings(dash.readings);
        setAlerts(dash.alerts);
        setRiskEvents(dash.risk_events);
        setMedicines(dash.medicines);
        setDietLogs(dash.diet_logs);
        setRecommendations(dash.recommendations);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to sync dashboard', 'error');
      } finally {
        setLoadingDash(false);
      }
    },
    [activePersonId, pushToast]
  );

  const handleSelectPerson = async (personId: string) => {
    setActivePersonId(personId);
    await loadFamilyAndDashboard(personId);
  };

  const getStartingTabForUser = (user: UserAccount | null): AppTab => {
    if (!user) return 'home';
    if (user.role === 'doctor' || user.role === 'institution_admin' || user.role === 'platform_admin') {
      return 'records';
    }
    return 'home';
  };

  useEffect(() => {
    let active = true;
    const unsub = onFirebaseAuthChange(async (fbUser) => {
      if (!active || !fbUser || getSessionToken() || isGoogleSignInActive()) return;
      try {
        const idToken = await fbUser.getIdToken();
        const res = await api.googleSession(idToken);
        if (!active) return;
        setSessionToken(res.token);
        const individuals = await syncFirebaseUserAndIndividuals(fbUser, res.user.name);
        const primaryId = individuals[0]?.individual_id || res.primaryIndividualId;
        const [subs, carePartners] = await Promise.all([
          loadSubcollectionsFromFirestore(fbUser.uid, primaryId),
          loadCarePartnersFromFirestore(fbUser.uid).catch(() => []),
        ]);
        await api.hydrateFromFirestore({ individuals, ...subs, care_partners: carePartners });
        if (!active) return;
        setCurrentUser(res.user);
        await loadFamilyAndDashboard(primaryId);
      } catch {
        // Silent restore fallback: user can still sign in manually
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadFamilyAndDashboard]);

  const handleSignedIn = async (
    user: UserAccount,
    _driveConnected?: boolean,
    _driveEmail?: string,
    preferredPersonId?: string
  ) => {
    setCurrentUser(user);
    setStage('app');
    setActiveTab(getStartingTabForUser(user));
    await loadFamilyAndDashboard(preferredPersonId || (user.role === 'family' ? 'ind-mum' : undefined));
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive().catch(() => {});
    setSessionToken(null);
    setCurrentUser(null);
    setActiveTab('home');
    setTabletMenuOpen(false);
    setMobileMoreOpen(false);
    setStage('home');
    pushToast('Logged out safely.', 'info');
  };

  const handleLogoClick = () => {
    setTabletMenuOpen(false);
    setMobileMoreOpen(false);
    if (currentUser) {
      setStage('app');
      setActiveTab(getStartingTabForUser(currentUser));
    } else {
      setStage('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenAIAssistance = () => {
    setAiAssistanceOpen(true);
  };

  const handleOpenFullCoach = async () => {
    if (currentUser) {
      setStage('app');
      setActiveTab('coach');
      return;
    }
    try {
      const res = await api.demoSession('individual');
      setSessionToken(res.token);
      setCurrentUser(res.user);
      setStage('app');
      setActiveTab('coach');
      await loadFamilyAndDashboard('ind-self');
      pushToast('Opened AI Rejuvenation Coach', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to open AI Coach', 'error');
    }
  };

  const navItems: { id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Dashboard Home', shortLabel: 'Home', icon: Home },
    { id: 'log', label: 'Vitals, Diet & Skills', shortLabel: 'Log', icon: PlusCircle },
    { id: 'coach', label: 'AI Coach', shortLabel: 'AI Coach', icon: Sparkles },
    { id: 'whatsapp', label: 'WhatsApp Chat', shortLabel: 'WhatsApp', icon: MessageCircle },
    { id: 'care', label: 'Guided & Care', shortLabel: 'Care', icon: HeartHandshake },
    { id: 'analytics', label: 'Analytics & Rules', shortLabel: 'Analytics', icon: BarChart3 },
    { id: 'records', label: 'Records & Consoles', shortLabel: 'Records', icon: Database },
    { id: 'profile', label: 'Profile & Drive', shortLabel: 'Profile', icon: UserCircle },
  ];

  const handleNavigate = (tab: string) => {
    if (tab === 'programs') {
      setActiveTab('care');
    } else if (['home', 'log', 'coach', 'whatsapp', 'care', 'analytics', 'records', 'profile'].includes(tab)) {
      setActiveTab(tab as AppTab);
    }
    setTabletMenuOpen(false);
    setMobileMoreOpen(false);
  };

  if (stage === 'splash') {
    return (
      <>
        <SplashIntro
          currentUser={currentUser}
          onComplete={() => setStage(currentUser ? 'app' : 'home')}
          onLogoClick={handleLogoClick}
          onLogout={handleSignOut}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  if (stage === 'home') {
    return (
      <>
        <HomeScreen
          currentUser={currentUser}
          onLogoClick={handleLogoClick}
          onGoToLogin={(role) => {
            if (role) setPreferredLoginRole(role);
            setStage('auth');
          }}
          onStartOnboarding={(role) => {
            if (role) setPreferredLoginRole(role);
            setStage('onboarding');
          }}
          onEnterWorkspace={() => {
            if (currentUser) {
              setStage('app');
              setActiveTab(getStartingTabForUser(currentUser));
            } else {
              setStage('auth');
            }
          }}
          onLogout={handleSignOut}
          onReplayIntro={() => setStage('splash')}
          onOpenAIAssistance={handleOpenAIAssistance}
          onToast={pushToast}
        />
        <AIAssistanceModal
          open={aiAssistanceOpen}
          currentUser={currentUser}
          person={person}
          onClose={() => setAiAssistanceOpen(false)}
          onOpenFullCoach={handleOpenFullCoach}
          onGoToLogin={() => setStage('auth')}
          onToast={pushToast}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  if (stage === 'auth') {
    return (
      <>
        <AuthScreen
          currentUser={currentUser}
          initialRole={preferredLoginRole}
          onSignedIn={handleSignedIn}
          onStartOnboarding={(role) => {
            if (role) setPreferredLoginRole(role);
            setStage('onboarding');
          }}
          onReplayIntro={() => setStage('splash')}
          onOpenAIAssistance={handleOpenAIAssistance}
          onLogoClick={handleLogoClick}
          onBackToHome={() => setStage('home')}
          onLogout={handleSignOut}
          onToast={pushToast}
        />
        <AIAssistanceModal
          open={aiAssistanceOpen}
          currentUser={currentUser}
          person={person}
          onClose={() => setAiAssistanceOpen(false)}
          onOpenFullCoach={handleOpenFullCoach}
          onGoToLogin={() => setStage('auth')}
          onToast={pushToast}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  if (stage === 'onboarding') {
    return (
      <>
        <OnboardingWizard
          currentUser={currentUser}
          initialRole={preferredLoginRole}
          onComplete={(user, primaryIndividualId) => handleSignedIn(user, false, undefined, primaryIndividualId)}
          onCancel={() => setStage('home')}
          onLogoClick={handleLogoClick}
          onLogout={handleSignOut}
          onToast={pushToast}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-dawn-atmosphere text-[#0F2940] dark:text-[#E6F1F8] flex">
      {/* Desktop Fixed Left Sidebar (lg+) & Tablet Collapsible Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white/88 dark:bg-[#0D2136]/90 backdrop-blur-md border-r border-[#CFE5EE] dark:border-[#1D3B56] flex flex-col justify-between p-4 transition-transform duration-200 lg:translate-x-0 ${
          tabletMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } hidden md:flex`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <LogoMark
              onClick={handleLogoClick}
              ariaLabel={currentUser ? 'Go to your eRejuvinate starting page' : 'Go to eRejuvinate Home'}
            />
            <button
              type="button"
              onClick={() => setTabletMenuOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#48657E]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-[#0077b6] text-white shadow-sm'
                      : 'text-[#34516A] dark:text-[#A9C4DA] hover:bg-[#EAF5FA] dark:hover:bg-[#172C4E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#E2EEF4] dark:border-[#1F375C]">
          <button
            type="button"
            onClick={() => setStage('home')}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#243E66] hover:border-[#00bbf9] text-xs font-semibold flex items-center justify-between text-[#0F2940] dark:text-[#E6F1F8]"
          >
            <span>Home Screen</span>
            <Home className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
          </button>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] text-xs font-semibold flex items-center justify-between"
          >
            <span>{darkMode ? 'Light Canvas' : 'Deep Navy Dark'}</span>
            {darkMode ? <Sun className="w-4 h-4 text-[#ff8800]" /> : <Moon className="w-4 h-4 text-[#0077b6]" />}
          </button>

          {currentUser && (
            <div className="px-2 pt-1 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#EAF5FA] dark:bg-[#172C4E] text-[#0077b6] dark:text-[#00f5d4] flex items-center justify-center shrink-0">
                {currentUser.role === 'family' ? (
                  <Users className="w-4 h-4" />
                ) : currentUser.role === 'doctor' ? (
                  <Stethoscope className="w-4 h-4" />
                ) : currentUser.role === 'institution_admin' ? (
                  <Building2 className="w-4 h-4" />
                ) : currentUser.role === 'platform_admin' ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{currentUser.name}</p>
                <p className="text-[11px] text-[#5B7890] dark:text-[#86A4BE]">
                  {currentUser.role === 'institution_admin'
                    ? 'Institute Admin'
                    : currentUser.role === 'family'
                    ? 'Family Member'
                    : currentUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] hover:opacity-90 text-xs font-semibold text-[#B43C00] dark:text-[#FFA27A] flex items-center justify-between"
          >
            <span>Logout</span>
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-0 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile & Tablet Compact Top Bar (<=56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0F203A]/95 backdrop-blur-md border-b border-[#E2EEF4] dark:border-[#1F375C] px-3 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setTabletMenuOpen(true)}
              aria-label="Open navigation menu"
              className="hidden md:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#0F2940] dark:text-[#E6F1F8]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <LogoMark
              onClick={handleLogoClick}
              ariaLabel={currentUser ? 'Go to your eRejuvinate starting page' : 'Go to eRejuvinate Home'}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => (activeTab !== 'home' ? handleNavigate('home') : setStage('home'))}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#EAF5FA] dark:bg-[#172C4E] border border-[#CBE3F4] dark:border-[#244370] text-xs font-semibold text-[#0077b6] dark:text-[#6CD4FF] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{activeTab !== 'home' ? 'Dashboard' : 'Home'}</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#FFF1EB] dark:bg-[#3A1A14] border border-[#FFB899] dark:border-[#7C3626] text-xs font-semibold text-[#B43C00] dark:text-[#FFA27A] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#48657E] dark:text-[#95B3CC]"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#ff8800]" /> : <Moon className="w-4 h-4 text-[#0077b6]" />}
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8">
          {/* Desktop Top Workspace Bar (always shows Home Screen + Back to Dashboard Home + Logout) */}
          <div className="hidden lg:flex items-center justify-between gap-3 mb-5 pb-3 border-b border-[#DCEBF2] dark:border-[#1D3B56]">
            <div className="flex items-center gap-2.5">
              {activeTab !== 'home' ? (
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] hover:border-[#00bbf9] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] inline-flex items-center gap-2 shadow-xs transition-colors whitespace-nowrap"
                >
                  <Home className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                  <span>Back to Dashboard Home</span>
                </button>
              ) : (
                <span className="text-xs font-semibold text-[#48657E] dark:text-[#95B3CC]">
                  Dashboard Home · {person ? person.full_name : currentUser?.name}
                </span>
              )}
              <button
                type="button"
                onClick={() => setStage('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/80 dark:bg-[#112240]/80 border border-[#D8E7F0] dark:border-[#1F375C] hover:border-[#00bbf9] text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#00f5d4]" />
                <span>Home Screen</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {currentUser && (
                <span className="text-xs font-medium text-[#48657E] dark:text-[#95B3CC]">
                  Signed in as <strong className="text-[#0F2940] dark:text-[#E6F1F8]">{currentUser.name}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] hover:opacity-90 text-xs font-semibold text-[#B43C00] dark:text-[#FFA27A] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>

          {/* Mobile/Tablet Sub-Tab Back Bar */}
          {activeTab !== 'home' && (
            <div className="lg:hidden mb-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8] inline-flex items-center gap-1.5 shadow-xs"
              >
                <Home className="w-3.5 h-3.5 text-[#0077b6] dark:text-[#00f5d4]" />
                <span>Back to Dashboard Home</span>
              </button>
            </div>
          )}
          {activeTab === 'home' && (
            <DashboardScreen
              people={people}
              activePersonId={activePersonId}
              onSelectPerson={handleSelectPerson}
              person={person}
              readings={readings}
              alerts={alerts}
              riskEvents={riskEvents}
              medicines={medicines}
              dietLogs={dietLogs}
              recommendations={recommendations}
              devices={devices}
              emergencyContacts={emergencyContacts}
              loading={loadingDash}
              onCancelSafe={async (evId) => {
                await api.cancelRiskSafe(evId);
                await loadFamilyAndDashboard(activePersonId);
              }}
              onAcknowledgeAlert={async (alId, note) => {
                await api.acknowledgeAlert(alId, note);
                await loadFamilyAndDashboard(activePersonId);
              }}
              onMedicineAction={async (medId, status) => {
                await api.logMedicineAction(medId, status);
                await loadFamilyAndDashboard(activePersonId);
              }}
              onNavigate={handleNavigate}
              onToast={pushToast}
            />
          )}

          {activeTab === 'log' && (
            <WellnessLogScreen
              person={person}
              devices={devices}
              readings={readings}
              dietLogs={dietLogs}
              medicines={medicines}
              onRefresh={() => loadFamilyAndDashboard(activePersonId)}
              onToast={pushToast}
            />
          )}

          {activeTab === 'coach' && <AICoachScreen person={person} onToast={pushToast} />}

          {activeTab === 'whatsapp' && (
            <WhatsAppChatScreen
              person={person}
              readings={readings}
              medicines={medicines}
              onRefresh={() => loadFamilyAndDashboard(activePersonId)}
              onToast={pushToast}
            />
          )}

          {activeTab === 'care' && (
            <CareAndProgramsScreen
              person={person}
              onToast={pushToast}
              onRefreshDashboard={() => loadFamilyAndDashboard(activePersonId)}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsScreen
              person={person}
              readings={readings}
              riskEvents={riskEvents}
              alerts={alerts}
              emergencyContacts={emergencyContacts}
              onRefresh={() => loadFamilyAndDashboard(activePersonId)}
              onToast={pushToast}
            />
          )}

          {activeTab === 'records' && currentUser && (
            <RecordsManagerScreen
              currentUser={currentUser}
              person={person}
              readings={readings}
              dietLogs={dietLogs}
              medicines={medicines}
              alerts={alerts}
              onRefresh={() => loadFamilyAndDashboard(activePersonId)}
              onToast={pushToast}
            />
          )}

          {activeTab === 'profile' && currentUser && (
            <ProfileSettingsScreen
              currentUser={currentUser}
              person={person}
              familyLinks={familyLinks}
              consents={consents}
              devices={devices}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onRefresh={() => loadFamilyAndDashboard(activePersonId)}
              onSignOut={handleSignOut}
              onToast={pushToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Sticky Bottom Tab Bar (<768px, max 5 tabs) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#0F203A]/95 backdrop-blur-md border-t border-[#E2EEF4] dark:border-[#1F375C] grid grid-cols-5"
      >
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'log', label: 'Log', icon: PlusCircle },
          { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
          { id: 'coach', label: 'Coach', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                active ? 'text-[#0077b6] dark:text-[#00f5d4]' : 'text-[#5B7890] dark:text-[#86A4BE]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen((o) => !o)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            ['care', 'analytics', 'records', 'profile'].includes(activeTab)
              ? 'text-[#0077b6] dark:text-[#00f5d4]'
              : 'text-[#5B7890] dark:text-[#86A4BE]'
          }`}
        >
          <Activity className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#071322]/50 flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-[#112240] p-5 space-y-2 border-t border-[#E2EEF4] dark:border-[#1F375C]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-base">More Tools &amp; Consoles</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {navItems.slice(4).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] flex items-center gap-3 text-sm font-semibold"
                >
                  <Icon className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setStage('home');
              }}
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] flex items-center gap-3 text-sm font-semibold"
            >
              <Home className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Home Screen</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] text-[#B43C00] dark:text-[#FFA27A] flex items-center gap-3 text-sm font-semibold"
            >
              <LogOut className="w-5 h-5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      <AIAssistanceModal
        open={aiAssistanceOpen}
        currentUser={currentUser}
        person={person}
        onClose={() => setAiAssistanceOpen(false)}
        onOpenFullCoach={handleOpenFullCoach}
        onGoToLogin={() => setStage('auth')}
        onToast={pushToast}
      />

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}
