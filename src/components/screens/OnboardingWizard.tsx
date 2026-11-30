import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Home,
  LogOut,
  Shield,
  Stethoscope,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AgeGroup, BloodGroup, RhFactor, SpecialNeedCode, UserAccount, UserRole } from '../../types/erejuvinate';
import { AGE_GROUPS, BLOOD_GROUPS, COUNTRIES, SPECIAL_NEEDS } from '../../lib/constants';
import { api, setSessionToken } from '../../lib/api';
import { LogoMark } from '../common/BrandAndFeedback';
import { SeamlessWearableImage, WEARABLE_KITS, WearablePreviewModal } from '../common/WearablePreviewModal';

interface OnboardingWizardProps {
  currentUser?: UserAccount | null;
  initialRole?: UserRole;
  onComplete: (user: UserAccount, primaryIndividualId?: string) => void;
  onCancel: () => void;
  onLogoClick?: () => void;
  onLogout?: () => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

type SignupRole = 'individual' | 'family' | 'doctor' | 'institution_admin';

const SIGNUP_ROLES: {
  role: SignupRole;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { role: 'individual', label: 'Individual', icon: User },
  { role: 'family', label: 'Family Member', icon: Users },
  { role: 'doctor', label: 'Doctor', icon: Stethoscope },
  { role: 'institution_admin', label: 'Institute Admin', icon: Building2 },
];

const SPECIALTY_OPTIONS = [
  'Cardiology',
  'Endocrinology',
  'Nephrology',
  'Neurology',
  'Obstetrics',
  'General Practice',
] as const;

const toSignupRole = (role?: UserRole): SignupRole =>
  role === 'family' || role === 'doctor' || role === 'institution_admin' ? role : 'individual';

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  currentUser,
  initialRole,
  onComplete,
  onCancel,
  onLogoClick,
  onLogout,
  onToast,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [accountRole, setAccountRole] = useState<SignupRole>(toSignupRole(initialRole));
  const [specialty, setSpecialty] = useState<(typeof SPECIALTY_OPTIONS)[number]>('General Practice');
  const [institutionName, setInstitutionName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+65 9100 0000');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState<'SG' | 'US' | 'GB' | 'IN' | 'AU'>('SG');
  const [language, setLanguage] = useState<'en' | 'es' | 'zh' | 'hi'>('en');

  const [ageGroup, setAgeGroup] = useState<AgeGroup>('41-50');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O');
  const [rh, setRh] = useState<RhFactor>('+');
  const [conditions, setConditions] = useState<SpecialNeedCode[]>(['blood_pressure']);

  const [deviceStatus, setDeviceStatus] = useState<'idle' | 'scanning' | 'paired'>('idle');
  const [deviceModel, setDeviceModel] = useState('e-Rejuvenate Band Pro + Belt');
  const [previewKitId, setPreviewKitId] = useState<'active' | 'senior' | null>(null);

  const [shareFamily, setShareFamily] = useState(true);
  const [shareDoctor, setShareDoctor] = useState(true);
  const [shareInstitution, setShareInstitution] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(true);
  const [guardianConsent, setGuardianConsent] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const needsGuardian = accountRole === 'individual' && (ageGroup === '5-12' || ageGroup === '13-19');

  useEffect(() => {
    setAccountRole(toSignupRole(initialRole));
  }, [initialRole]);

  const toggleCondition = (code: SpecialNeedCode) => {
    setConditions((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const handleScanDevice = () => {
    setDeviceStatus('scanning');
    window.setTimeout(() => {
      setDeviceStatus('paired');
      onToast(`${deviceModel} paired via Bluetooth`, 'success');
    }, 900);
  };

  const validateStep = (): boolean => {
    setError('');
    if (step === 1) {
      if (!name.trim() || !email.trim() || password.length < 6) {
        setError('Please enter your full name, valid email, and a password of at least 6 characters.');
        return false;
      }
      if ((accountRole === 'doctor' || accountRole === 'institution_admin') && institutionName.trim().length < 2) {
        setError('Please enter your clinic, hospital, or medical institute name.');
        return false;
      }
    }
    if (step === 4) {
      if (!acceptPrivacy) {
        setError('Please accept the Privacy Policy and Terms to create your health record.');
        return false;
      }
      if (needsGuardian && !guardianConsent.trim()) {
        setError('Guardian name and consent is required for age groups 5–12 and 13–19.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s));
  };

  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        phone,
        password,
        role: accountRole,
        specialty: accountRole === 'doctor' ? specialty : undefined,
        institutionName:
          accountRole === 'doctor' || accountRole === 'institution_admin'
            ? institutionName.trim()
            : undefined,
        ageGroup,
        bloodGroup,
        rh,
        conditions,
        country,
        language,
        guardianConsent: needsGuardian ? guardianConsent.trim() : undefined,
        consents: {
          privacyAndTerms: acceptPrivacy,
          shareHighRiskWithFamily: shareFamily,
          shareDoctor,
          shareInstitution,
        },
      });
      setSessionToken(res.token);
      if (deviceStatus === 'paired') {
        await api.pairDevice(res.individual.individual_id, deviceModel).catch(() => {});
      }
      onToast(
        accountRole === 'doctor' || accountRole === 'institution_admin'
          ? `Welcome to eRejuvinate! You are now listed in the ${accountRole === 'doctor' ? 'Associated Doctors' : 'Institute Admins'} directory.`
          : 'Welcome to eRejuvinate! Your baseline health profile is active.',
        'success'
      );
      onComplete(res.user, res.individual.individual_id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-dawn-atmosphere text-[#0F2940] dark:text-[#E6F1F8] flex flex-col">
      <header className="border-b border-[#CFE5EE] dark:border-[#1D3B56] bg-white/80 dark:bg-[#091D30]/85 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
        <LogoMark
          onClick={onLogoClick || onCancel}
          ariaLabel={currentUser ? 'Go to your eRejuvinate Dashboard' : 'Go to eRejuvinate Home'}
        />
        <div className="flex items-center gap-2">
          {currentUser && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] text-sm font-semibold text-[#B43C00] dark:text-[#FFA27A] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#0F2940] dark:text-[#E6F1F8] border border-[#D8E7F0] dark:border-[#1F375C] bg-white dark:bg-[#112240] hover:bg-[#EAF3F7] dark:hover:bg-[#162B4D] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Home className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
            <span>Back to Home</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Progress Stepper */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-semibold text-[#48657E] dark:text-[#95B3CC] mb-3">
            <span>Step {step} of 4</span>
            <span>
              {step === 1 && 'Account & Region'}
              {step === 2 && 'Baseline Health Profile'}
              {step === 3 && 'Pair Wearable Sensor'}
              {step === 4 && 'Consent & Alert Sharing'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((num) => (
              <div
                key={num}
                className={`h-2 rounded-full transition-colors ${
                  num <= step ? 'bg-[#0077b6] dark:bg-[#00bbf9]' : 'bg-[#DCE9F0] dark:bg-[#1B3154]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] rounded-3xl p-6 sm:p-8 shadow-sm">
          {step === 1 && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">Create your eRejuvinate Account</h1>
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                Choose your account role. Doctors and Institute Admins automatically appear in the associated care directory upon sign-up.
              </p>

              <div>
                <label className="block text-xs font-semibold mb-2">Account Role *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SIGNUP_ROLES.map((item) => {
                    const RoleIcon = item.icon;
                    const active = accountRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => setAccountRole(item.role)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 ${
                          active
                            ? 'bg-[#0077b6] border-[#0077b6] text-white'
                            : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#C6DDF0] hover:border-[#00bbf9]'
                        }`}
                      >
                        <RoleIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      accountRole === 'doctor'
                        ? 'e.g., Dr. Elena Tan'
                        : accountRole === 'institution_admin'
                        ? 'e.g., Alex Koh (Clinic Ops)'
                        : 'e.g., Clara Tan'
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Email Address *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="clara@example.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  />
                </div>
                {(accountRole === 'doctor' || accountRole === 'institution_admin') && (
                  <div className={accountRole === 'institution_admin' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs font-semibold mb-1">
                      {accountRole === 'doctor' ? 'Affiliated Clinic / Hospital *' : 'Hospital / Medical Institute Name *'}
                    </label>
                    <input
                      type="text"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder="e.g., Mount Elizabeth Heart Centre"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                    />
                  </div>
                )}
                {accountRole === 'doctor' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Medical Specialty</label>
                    <select
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value as (typeof SPECIALTY_OPTIONS)[number])}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                    >
                      {SPECIALTY_OPTIONS.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Password (6+ characters) *</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Country & Local Currency</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value as typeof country)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as typeof language)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] text-sm"
                  >
                    <option value="en">English</option>
                    <option value="zh">中文 (Chinese)</option>
                    <option value="es">Español</option>
                    <option value="hi">हिन्दी</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-bold">Baseline Health Profile</h1>
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                Risk rules and doctor-approved suggestions adapt directly to your age band, blood group, and special needs.
              </p>

              <div>
                <label className="block text-xs font-semibold mb-2">Age Group</label>
                <div className="flex flex-wrap gap-2">
                  {AGE_GROUPS.map((ag) => (
                    <button
                      key={ag}
                      type="button"
                      onClick={() => setAgeGroup(ag)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        ageGroup === ag
                          ? 'bg-[#0077b6] border-[#0077b6] text-white'
                          : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66]'
                      }`}
                    >
                      {ag} yrs
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-2">Blood Group</label>
                  <div className="grid grid-cols-4 gap-2">
                    {BLOOD_GROUPS.map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setBloodGroup(bg)}
                        className={`min-h-[44px] rounded-xl text-sm font-bold border ${
                          bloodGroup === bg
                            ? 'bg-[#0077b6] border-[#0077b6] text-white'
                            : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-2">Rh Factor</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['+', '-'] as RhFactor[]).map((factor) => (
                      <button
                        key={factor}
                        type="button"
                        onClick={() => setRh(factor)}
                        className={`min-h-[44px] rounded-xl text-sm font-bold border ${
                          rh === factor
                            ? 'bg-[#0077b6] border-[#0077b6] text-white'
                            : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        Rh {factor === '+' ? 'Positive (+)' : 'Negative (-)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-2">Special Needs & Conditions</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SPECIAL_NEEDS.map((sn) => {
                    const active = conditions.includes(sn.code);
                    return (
                      <button
                        key={sn.code}
                        type="button"
                        onClick={() => toggleCondition(sn.code)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border text-left transition-colors ${
                          active
                            ? 'bg-[#EAFBF1] dark:bg-[#0F2D27] border-[#80ed99] text-[#11643A] dark:text-[#80ed99]'
                            : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        {sn.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-bold">Pair Your Wearable Device</h1>
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                Connect your eRejuvinate band or belt sensor so continuous vitals sync across your watch, phone, tablet, and web dashboard.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center p-4 rounded-2xl bg-[#F4F9FB] dark:bg-[#0B192C] border border-[#D8E7F0] dark:border-[#1F375C]">
                <div className="space-y-2.5">
                  <div className="w-full h-72 rounded-xl bg-black border border-[#1E2A38] overflow-hidden flex items-center justify-center">
                    <SeamlessWearableImage
                      src={
                        deviceModel.includes('Senior')
                          ? '/assets/aistudio/Band1_079658dd.jpg'
                          : '/assets/aistudio/Band2_68eb055d.jpg'
                      }
                      alt="eRejuvinate wearable belt, wrist bands, and sensor gloves"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {WEARABLE_KITS.map((kit) => (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => setDeviceModel(kit.modelName)}
                        className={`p-2 rounded-lg border text-left text-xs transition-colors flex items-center gap-2 ${
                          (kit.id === 'senior' && deviceModel.includes('Senior')) ||
                          (kit.id === 'active' && !deviceModel.includes('Senior'))
                            ? 'bg-white dark:bg-[#112240] border-[#0077b6] dark:border-[#00f5d4] font-semibold'
                            : 'bg-white/60 dark:bg-[#112240]/50 border-[#D8E7F0] dark:border-[#243E66]'
                        }`}
                      >
                        <div className="w-8 h-10 rounded overflow-hidden bg-black shrink-0">
                          <SeamlessWearableImage src={kit.image} alt={kit.modelName} />
                        </div>
                        <span className="truncate">{kit.id === 'active' ? 'Active Kit' : 'Senior Kit'}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Device Model</label>
                    <select
                      value={deviceModel}
                      onChange={(e) => setDeviceModel(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] text-sm"
                    >
                      <option>e-Rejuvenate Band Pro + Belt</option>
                      <option>e-Rejuvenate Senior Care Kit</option>
                      <option>e-Rejuvenate Vital Wrist Guard</option>
                      <option>e-Rejuvenate Sleep &amp; Pulse Band</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {deviceStatus === 'paired' ? (
                      <span className="inline-flex items-center gap-1.5 text-[#11643A] dark:text-[#80ed99] font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Connected · Battery 94% · Firmware v3.4.2
                      </span>
                    ) : deviceStatus === 'scanning' ? (
                      <span className="text-[#0077b6] dark:text-[#00bbf9] font-semibold">
                        Scanning nearby Bluetooth sensors...
                      </span>
                    ) : (
                      <span className="text-[#48657E] dark:text-[#95B3CC]">Status: Not connected yet (optional)</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleScanDevice}
                      disabled={deviceStatus === 'scanning'}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Bluetooth className="w-4 h-4" />
                      <span>{deviceStatus === 'paired' ? 'Re-scan Sensor' : 'Scan for Device'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewKitId(deviceModel.includes('Senior') ? 'senior' : 'active')}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-white dark:bg-[#112240] hover:border-[#00bbf9] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4 text-[#0077b6] dark:text-[#00f5d4]" />
                      <span>Full Preview</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-bold">Consent & Alert Sharing</h1>
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                Consent comes first: you choose who sees your readings and receives High-risk notifications.
              </p>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] cursor-pointer min-h-[48px]">
                  <input
                    type="checkbox"
                    checked={shareFamily}
                    onChange={(e) => setShareFamily(e.target.checked)}
                    className="w-4 h-4 accent-[#0077b6]"
                  />
                  <span className="text-sm font-medium">Share High-risk alerts with linked Family Circle</span>
                </label>

                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] cursor-pointer min-h-[48px]">
                  <input
                    type="checkbox"
                    checked={shareDoctor}
                    onChange={(e) => setShareDoctor(e.target.checked)}
                    className="w-4 h-4 accent-[#0077b6]"
                  />
                  <span className="text-sm font-medium">Share High-risk alerts & trend summary with assigned Doctor</span>
                </label>

                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F4F9FB] dark:bg-[#0B192C] cursor-pointer min-h-[48px]">
                  <input
                    type="checkbox"
                    checked={shareInstitution}
                    onChange={(e) => setShareInstitution(e.target.checked)}
                    className="w-4 h-4 accent-[#0077b6]"
                  />
                  <span className="text-sm font-medium">Escalate unacknowledged High-risk alerts to linked Hospital/Clinic</span>
                </label>
              </div>

              {needsGuardian && (
                <div className="p-4 rounded-2xl bg-[#FFF8EB] dark:bg-[#2F2411] border border-[#F6D58E] dark:border-[#6B4E1B] space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#9A5B00] dark:text-[#FFD080]">
                    <UserCheck className="w-4 h-4" />
                    <span>Guardian Consent Required (Age {ageGroup})</span>
                  </div>
                  <input
                    type="text"
                    value={guardianConsent}
                    onChange={(e) => setGuardianConsent(e.target.value)}
                    placeholder="Parent or legal guardian full name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#F6D58E] bg-white dark:bg-[#0B192C] text-sm"
                  />
                </div>
              )}

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptPrivacy}
                  onChange={(e) => setAcceptPrivacy(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#0077b6]"
                />
                <span className="text-xs text-[#48657E] dark:text-[#95B3CC] leading-relaxed">
                  I accept the eRejuvinate Privacy Policy and Terms. I understand eRejuvinate supports personal health monitoring and does not replace emergency medical services or licensed physician care.
                </span>
              </label>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-[#FFF1EB] dark:bg-[#3A1A14] border border-[#FFB899] dark:border-[#7C3626] text-xs font-medium text-[#B43C00] dark:text-[#FFA27A]">
              {error}
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-[#D8E7F0] dark:border-[#1F375C] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4) : onCancel())}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#EAF3F7] dark:hover:bg-[#183056]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <span>Continue</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Shield className="w-4 h-4" />
                <span>{submitting ? 'Creating Account...' : 'Save & Launch Dashboard'}</span>
              </button>
            )}
          </div>
        </div>
      </main>

      <WearablePreviewModal
        open={previewKitId !== null}
        initialKitId={previewKitId || 'active'}
        onClose={() => setPreviewKitId(null)}
        onReserveKit={(kit, size) => {
          setDeviceModel(kit.modelName);
          onToast(`Selected ${kit.modelName} (${size}) for onboarding.`, 'success');
        }}
      />
    </div>
  );
};
