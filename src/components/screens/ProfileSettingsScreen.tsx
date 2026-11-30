import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  CloudUpload,
  Eye,
  FolderOpen,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Shield,
  Sun,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  ConsentRecord,
  DriveBackupFile,
  FamilyLink,
  IndividualProfile,
  SpecialNeedCode,
  UserAccount,
  WearableDevice,
} from '../../types/erejuvinate';
import { api } from '../../lib/api';
import { AGE_GROUPS, BLOOD_GROUPS, COUNTRIES, SPECIAL_NEEDS } from '../../lib/constants';
import { getDriveAccessToken, signInWithGoogleDrive, signOutGoogleDrive } from '../../lib/googleAuth';
import { ConfirmModal } from '../common/BrandAndFeedback';
import { SeamlessWearableImage, WEARABLE_KITS, WearablePreviewModal } from '../common/WearablePreviewModal';

interface ProfileSettingsScreenProps {
  currentUser: UserAccount;
  person: IndividualProfile | null;
  familyLinks: FamilyLink[];
  consents: ConsentRecord[];
  devices: WearableDevice[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
  onToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  currentUser,
  person,
  familyLinks,
  consents,
  devices,
  darkMode,
  onToggleDarkMode,
  onRefresh,
  onSignOut,
  onToast,
}) => {
  const [fullName, setFullName] = useState(person?.full_name || '');
  const [ageGroup, setAgeGroup] = useState(person?.age_group || '51-60');
  const [bloodGroup, setBloodGroup] = useState(person?.blood_group || 'O');
  const [rh, setRh] = useState(person?.rh_factor || '+');
  const [country, setCountry] = useState(person?.country_code || 'SG');
  const [currency, setCurrency] = useState(person?.preferred_currency || 'SGD');
  const [conditions, setConditions] = useState<SpecialNeedCode[]>(person?.conditions || []);
  const [savingProfile, setSavingProfile] = useState(false);
  const [previewKitId, setPreviewKitId] = useState<'active' | 'senior' | null>(null);

  // Family & Devices
  const [newFamName, setNewFamName] = useState('');
  const [newFamRel, setNewFamRel] = useState('Spouse');
  const [newDeviceModel, setNewDeviceModel] = useState('e-Rejuvenate Band Pro');

  // Google Drive Vault
  const [driveConnected, setDriveConnected] = useState(Boolean(getDriveAccessToken()));
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [previewJson, setPreviewJson] = useState<string | null>(null);
  const [confirmExportOpen, setConfirmExportOpen] = useState(false);
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<DriveBackupFile | null>(null);

  useEffect(() => {
    if (person) {
      setFullName(person.full_name);
      setAgeGroup(person.age_group);
      setBloodGroup(person.blood_group);
      setRh(person.rh_factor);
      setCountry(person.country_code);
      setCurrency(person.preferred_currency);
      setConditions(person.conditions);
    }
  }, [person?.individual_id]);

  const loadDriveFiles = async () => {
    if (!getDriveAccessToken()) return;
    setDriveLoading(true);
    try {
      const res = await api.listDriveFiles();
      setDriveFiles(res.files);
      setDriveConnected(true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to fetch Drive backups', 'error');
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    if (getDriveAccessToken()) {
      loadDriveFiles();
    }
  }, []);

  if (!person) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({
        individual_id: person.individual_id,
        full_name: fullName,
        age_group: ageGroup,
        blood_group: bloodGroup,
        rh_factor: rh,
        country_code: country,
        preferred_currency: currency,
        conditions,
      });
      onToast('Profile & localization preferences saved.', 'success');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConnectDrive = async () => {
    try {
      await signInWithGoogleDrive();
      setDriveConnected(true);
      onToast('Google Drive connected for encrypted health backups.', 'success');
      await loadDriveFiles();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Google Drive authorization cancelled', 'error');
    }
  };

  const handleConfirmDriveExport = async () => {
    setDriveLoading(true);
    try {
      await api.exportToDrive(person.individual_id);
      setConfirmExportOpen(false);
      onToast('Health summary exported to Google Drive!', 'success');
      await loadDriveFiles();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Drive export failed', 'error');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleConfirmDriveDelete = async () => {
    if (!confirmDeleteFile) return;
    setDriveLoading(true);
    try {
      await api.deleteDriveFile(confirmDeleteFile.id);
      setConfirmDeleteFile(null);
      onToast('Backup removed from Google Drive.', 'info');
      await loadDriveFiles();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Drive delete failed', 'error');
    } finally {
      setDriveLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            Profile, Consents &amp; Google Drive Vault
          </h1>
          <p className="text-sm font-medium text-[#0A2438] dark:text-[#C8E4F2]">
            Signed in as <strong>{currentUser.name}</strong> ({currentUser.role})
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#ff8800]" /> : <Moon className="w-4 h-4 text-[#0077b6]" />}
            <span>{darkMode ? 'Soothing Light Mode' : 'Deep Navy Dark'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await signOutGoogleDrive().catch(() => {});
              onSignOut();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FFB899] dark:border-[#7C3626] bg-[#FFF1EB] dark:bg-[#3A1A14] text-sm font-semibold text-[#B43C00] dark:text-[#FFA27A] flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Health Profile & Localization */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
          Baseline Health Profile &amp; Currency
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Age Group</label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as IndividualProfile['age_group'])}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            >
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Blood Group &amp; Rh</label>
            <div className="flex gap-2">
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as IndividualProfile['blood_group'])}
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              >
                {BLOOD_GROUPS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={rh}
                onChange={(e) => setRh(e.target.value as '+' | '-')}
                className="w-20 min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
              >
                <option value="+">+</option>
                <option value="-">-</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Country &amp; Currency</label>
            <select
              value={country}
              onChange={(e) => {
                const code = e.target.value as IndividualProfile['country_code'];
                setCountry(code);
                const found = COUNTRIES.find((c) => c.code === code);
                if (found) setCurrency(found.currency);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.currency})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-2">Tracked Special Health Needs</label>
          <div className="flex flex-wrap gap-2">
            {SPECIAL_NEEDS.map((sn) => {
              const active = conditions.includes(sn.code);
              return (
                <button
                  key={sn.code}
                  type="button"
                  onClick={() =>
                    setConditions((prev) =>
                      prev.includes(sn.code) ? prev.filter((c) => c !== sn.code) : [...prev, sn.code]
                    )
                  }
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0077b6] text-white border-[#0077b6]'
                      : 'bg-[#F4F9FB] dark:bg-[#172C4E] border-[#D8E7F0] dark:border-[#243E66]'
                  }`}
                >
                  {sn.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] hover:bg-[#005f92] text-white font-semibold text-sm"
        >
          {savingProfile ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>

      {/* Google Drive Personal Health Vault */}
      <div className="rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
              <span>Google Drive Personal Health Vault</span>
            </h2>
            <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
              Export your biometrics, diet logs, medicines, and health skills JSON backups to your personal Google Drive (`drive.file` scope).
            </p>
          </div>

          {!driveConnected ? (
            <button
              type="button"
              onClick={handleConnectDrive}
              className="gsi-material-button whitespace-nowrap shrink-0"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" className="w-5 h-5">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Connect Google Drive</span>
              </div>
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadDriveFiles}
                disabled={driveLoading}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-4 h-4 ${driveLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmExportOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff8800] hover:bg-[#e57800] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <CloudUpload className="w-4 h-4" />
                <span>Export Health Backup</span>
              </button>
            </div>
          )}
        </div>

        {driveConnected && (
          <div className="space-y-2.5">
            {driveFiles.length === 0 ? (
              <p className="text-sm text-[#48657E] dark:text-[#95B3CC]">
                No eRejuvinate backups found in your Drive yet. Click Export Health Backup to create one.
              </p>
            ) : (
              driveFiles.map((f) => (
                <div
                  key={f.id}
                  className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm">{f.name}</p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                      Modified {f.modifiedTime ? new Date(f.modifiedTime).toLocaleString() : 'recently'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.readDriveFile(f.id);
                        setPreviewJson(res.content);
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-[#D8E7F0] dark:border-[#243E66] text-xs font-semibold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFile(f)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#FFB899] text-xs font-semibold text-[#B43C00]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Family Consents & Wearables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0077b6] dark:text-[#00f5d4]" />
            <span>Family Circle &amp; Granular Consents</span>
          </h2>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newFamName.trim()) return;
              await api.addFamilyMember(person.individual_id, newFamName.trim(), newFamRel);
              setNewFamName('');
              onToast('Family member invited with default alert consent.', 'success');
              await onRefresh();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              placeholder="Family Member Name"
              value={newFamName}
              onChange={(e) => setNewFamName(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            />
            <input
              type="text"
              placeholder="Relationship"
              value={newFamRel}
              onChange={(e) => setNewFamRel(e.target.value)}
              className="w-full sm:w-32 min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#0077b6] text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Invite</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {consents.map((con) => (
              <div
                key={con.consent_id}
                className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{con.grantee_name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateConsent(
                        con.consent_id,
                        con.scope,
                        con.status === 'granted' ? 'revoked' : 'granted'
                      );
                      onToast(`Consent ${con.status === 'granted' ? 'revoked' : 'granted'}.`, 'info');
                      await onRefresh();
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                      con.status === 'granted'
                        ? 'bg-[#EAFBF1] text-[#11643A] border border-[#A7EBC3]'
                        : 'bg-[#FFF1EB] text-[#B43C00] border border-[#FFB899]'
                    }`}
                  >
                    {con.status === 'granted' ? 'Granted (Revoke)' : 'Revoked (Grant)'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {(['risk_level', 'alerts', 'diet', 'full_readings'] as const).map((k) => (
                    <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={con.scope[k]}
                        onChange={async () => {
                          await api.updateConsent(con.consent_id, {
                            ...con.scope,
                            [k]: !con.scope[k],
                          });
                          await onRefresh();
                        }}
                        className="w-4 h-4 accent-[#0077b6]"
                      />
                      <span className="capitalize">{k.replace('_', ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {familyLinks.map((fl) => (
              <div key={fl.link_id} className="flex items-center justify-between text-xs px-2 text-[#48657E]">
                <span>
                  Linked: {fl.family_name} ({fl.relationship})
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await api.removeFamilyMember(fl.link_id);
                    await onRefresh();
                  }}
                  className="text-[#B43C00] hover:underline"
                >
                  Remove link
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Paired Wearables */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#112240] border border-[#E2EEF4] dark:border-[#1F375C] p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8] flex items-center gap-2">
            <Bluetooth className="w-5 h-5 text-[#00bbf9]" />
            <span>Paired Wearable Devices</span>
          </h2>
          <div className="flex gap-2">
            <select
              value={newDeviceModel}
              onChange={(e) => setNewDeviceModel(e.target.value)}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] bg-[#F8FCFE] dark:bg-[#0D1C34] text-sm"
            >
              <option>e-Rejuvenate Band Pro</option>
              <option>e-Rejuvenate Care Patch</option>
              <option>e-Rejuvenate Senior Watch</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                await api.pairDevice(person.individual_id, newDeviceModel);
                onToast(`${newDeviceModel} paired.`, 'success');
                await onRefresh();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#0077b6] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Pair Band</span>
            </button>
          </div>
          <div className="space-y-2.5">
            {devices.map((dev) => (
              <div
                key={dev.device_id}
                className="p-3.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm">{dev.model}</p>
                  <p className="font-mono-tabular text-xs text-[#48657E] dark:text-[#95B3CC]">
                    SN: {dev.serial_number} · FW {dev.firmware_version} · Battery {dev.battery_percent}%
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Unpair device"
                  onClick={async () => {
                    await api.removeDevice(dev.device_id);
                    onToast('Wearable device unpaired.', 'info');
                    await onRefresh();
                  }}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#FFB899] text-[#B43C00]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E2EEF4] dark:border-[#1F375C] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0F2940] dark:text-[#E6F1F8]">
                Preview Hardware Kits Before Buying
              </p>
              <button
                type="button"
                onClick={() => setPreviewKitId('active')}
                className="text-xs font-semibold text-[#0077b6] dark:text-[#00f5d4] hover:underline whitespace-nowrap"
              >
                Compare Specs
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WEARABLE_KITS.map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => setPreviewKitId(kit.id)}
                  className="p-2.5 rounded-xl bg-[#F4F9FB] dark:bg-[#172C4E] border border-[#E2EEF4] dark:border-[#243E66] hover:border-[#00bbf9] text-left flex items-center gap-3 transition-colors"
                >
                  <div className="w-16 h-20 rounded-lg overflow-hidden bg-black shrink-0">
                    <SeamlessWearableImage src={kit.image} alt={kit.imageAlt} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0F2940] dark:text-white truncate">{kit.modelName}</p>
                    <p className="text-xs text-[#48657E] dark:text-[#95B3CC] truncate">{kit.subtitle}</p>
                    <p className="mt-1 text-xs font-semibold font-mono tabular-nums text-[#0077b6] dark:text-[#00f5d4] inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview · {kit.priceLabel}</span>
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Backup Modal */}
      {previewJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#112240] p-6 space-y-4 border border-[#D8E7F0] dark:border-[#1F375C]">
            <h3 className="font-display font-bold text-lg">Google Drive Health Backup Preview</h3>
            <pre className="p-4 rounded-xl bg-[#0B192C] text-[#80ed99] text-xs font-mono-tabular max-h-96 overflow-auto">
              {previewJson}
            </pre>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewJson(null)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0077b6] text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmExportOpen}
        title="Export Health Data to Google Drive"
        description={`Upload a snapshot of ${person.full_name}'s baseline profile, recent biometric readings, diet logs, medicines, and health skills to your Google Drive?`}
        confirmLabel="Upload to Drive"
        loading={driveLoading}
        onCancel={() => setConfirmExportOpen(false)}
        onConfirm={handleConfirmDriveExport}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteFile)}
        title="Delete Google Drive Backup"
        description={`Permanently delete "${confirmDeleteFile?.name || ''}" from your Google Drive?`}
        confirmLabel="Delete from Drive"
        destructive
        loading={driveLoading}
        onCancel={() => setConfirmDeleteFile(null)}
        onConfirm={handleConfirmDriveDelete}
      />

      <WearablePreviewModal
        open={previewKitId !== null}
        initialKitId={previewKitId || 'active'}
        onClose={() => setPreviewKitId(null)}
        onReserveKit={async (kit, size) => {
          if (person) {
            await api.pairDevice(person.individual_id, kit.modelName).catch(() => {});
            await onRefresh();
          }
          onToast(`${kit.modelName} (${size}) reserved and added to your profile.`, 'success');
        }}
      />
    </div>
  );
};
