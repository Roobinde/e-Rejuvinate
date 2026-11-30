import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import type { RiskLevel } from '../../types/erejuvinate';
import { getRiskMeta } from '../../lib/constants';

export const LogoMark: React.FC<{
  compact?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}> = ({ compact = false, onClick, ariaLabel = 'Go to eRejuvinate home page' }) => {
  const inner = (
    <>
      <img
        src="/assets/aistudio/Logo-eRejuvinate_fe218e38.jpg"
        alt="eRejuvinate logo"
        referrerPolicy="no-referrer"
        className="h-9 w-9 rounded-xl object-cover border border-[#D8E7F0] dark:border-[#1F375C] bg-white shrink-0"
      />
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-[#0F2940] dark:text-[#E6F1F8] whitespace-nowrap">
          eRejuvinate
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        title={ariaLabel}
        className="min-h-[44px] flex items-center gap-2.5 shrink-0 rounded-xl px-1.5 -ml-1.5 hover:bg-[#EAF5FA]/70 dark:hover:bg-[#172C4E]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00bbf9] transition-colors cursor-pointer text-left"
      >
        {inner}
      </button>
    );
  }

  return <div className="flex items-center gap-2.5 shrink-0">{inner}</div>;
};

export const RiskBadge: React.FC<{ level: RiskLevel; size?: 'sm' | 'md' }> = ({ level, size = 'md' }) => {
  const meta = getRiskMeta(level);
  const Icon =
    level === 'HIGH'
      ? ShieldAlert
      : level === 'MEDIUM'
      ? AlertTriangle
      : level === 'LOW'
      ? Info
      : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 ${meta.bgClass} ${meta.textClass} ${
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
};

export const ConcentricWearableRings: React.FC<{
  readiness: number;
  hydrationPct: number;
  sleepPct: number;
  riskLevel: RiskLevel;
}> = ({ readiness, hydrationPct, sleepPct, riskLevel }) => {
  const clamp = (v: number) => Math.max(8, Math.min(100, v));
  const r1 = 68;
  const r2 = 53;
  const r3 = 38;
  const c1 = 2 * Math.PI * r1;
  const c2 = 2 * Math.PI * r2;
  const c3 = 2 * Math.PI * r3;

  return (
    <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40 shrink-0 overflow-hidden">
      <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" aria-label={`Readiness ${readiness}%`}>
        {/* Track rings */}
        <circle cx="80" cy="80" r={r1} fill="none" stroke="currentColor" strokeWidth="9.5" className="text-[#E2EEF4] dark:text-[#1B3154]" />
        <circle cx="80" cy="80" r={r2} fill="none" stroke="currentColor" strokeWidth="9.5" className="text-[#E2EEF4] dark:text-[#1B3154]" />
        <circle cx="80" cy="80" r={r3} fill="none" stroke="currentColor" strokeWidth="9.5" className="text-[#E2EEF4] dark:text-[#1B3154]" />

        {/* Active progress arcs */}
        <circle
          cx="80"
          cy="80"
          r={r1}
          fill="none"
          stroke="#00bbf9"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeDasharray={c1}
          strokeDashoffset={c1 * (1 - clamp(readiness) / 100)}
          className="transition-all duration-500"
        />
        <circle
          cx="80"
          cy="80"
          r={r2}
          fill="none"
          stroke="#00f5d4"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeDasharray={c2}
          strokeDashoffset={c2 * (1 - clamp(hydrationPct) / 100)}
          className="transition-all duration-500"
        />
        <circle
          cx="80"
          cy="80"
          r={r3}
          fill="none"
          stroke="#80ed99"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeDasharray={c3}
          strokeDashoffset={c3 * (1 - clamp(sleepPct) / 100)}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
        <span className="font-mono-tabular text-xl font-bold leading-none text-[#0F2940] dark:text-[#E6F1F8]">
          {readiness}
        </span>
        <span className="mt-1 text-[10px] font-semibold leading-tight text-[#48657E] dark:text-[#95B3CC]">
          {riskLevel === 'HIGH' ? 'Alert' : riskLevel === 'MEDIUM' ? 'Steady' : 'Optimal'}
        </span>
      </div>
    </div>
  );
};

export const Sparkline: React.FC<{ values: number[]; stroke?: string; height?: number }> = ({
  values,
  stroke = '#00bbf9',
  height = 36,
}) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const width = 120;
  const padX = 4;
  const padY = 5;
  const points = values
    .map((v, i) => {
      const x = padX + (i / (values.length - 1)) * (width - padX * 2);
      const y = height - padY - ((v - min) / range) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-9 overflow-hidden block" aria-hidden="true">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => (
  <div className={`rounded-xl bg-[#E4EFF5] dark:bg-[#172C4E] animate-pulse ${className}`} />
);

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071322]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-modal-title" className="font-display text-lg font-bold text-[#0F2940] dark:text-[#E6F1F8]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#48657E] hover:bg-[#EAF3F7] dark:text-[#95B3CC] dark:hover:bg-[#183056]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-2 text-sm text-[#48657E] dark:text-[#95B3CC] leading-relaxed">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold text-[#0F2940] dark:text-[#E6F1F8] hover:bg-[#EAF3F7] dark:hover:bg-[#183056] transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              destructive
                ? 'bg-[#C9441A] hover:bg-[#AA3612]'
                : 'bg-[#0077b6] hover:bg-[#005f92]'
            } disabled:opacity-50`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export const ToastContainer: React.FC<{ toasts: ToastMessage[]; onDismiss: (id: string) => void }> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${
            t.tone === 'error'
              ? 'bg-[#FFF1EB] dark:bg-[#3A1A14] border-[#FFB899] dark:border-[#7C3626] text-[#B43C00] dark:text-[#FFA27A]'
              : t.tone === 'success'
              ? 'bg-[#EAFBF1] dark:bg-[#0F2D27] border-[#A7EBC3] dark:border-[#1F5C4D] text-[#11643A] dark:text-[#80ed99]'
              : 'bg-white dark:bg-[#112240] border-[#D8E7F0] dark:border-[#1F375C] text-[#0F2940] dark:text-[#E6F1F8]'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
