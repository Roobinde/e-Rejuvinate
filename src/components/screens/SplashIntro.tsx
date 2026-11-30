import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, LogOut, Play, Volume2, VolumeX } from 'lucide-react';
import type { UserAccount } from '../../types/erejuvinate';
import { LogoMark } from '../common/BrandAndFeedback';
import { HelpAndContactModal, type SupportModalMode } from '../common/HelpAndContactModal';

interface SplashIntroProps {
  currentUser?: UserAccount | null;
  onComplete: () => void;
  onLogoClick?: () => void;
  onLogout?: () => void;
}

const MOBILE_VIDEO_SRC = '/assets/aistudio/joined_with_logo-2_ee88eda1.mp4';
const WIDE_VIDEO_SRC = '/assets/aistudio/joined_with_logo_16x9_833c94a4.mp4';

export const SplashIntro: React.FC<SplashIntroProps> = ({
  currentUser,
  onComplete,
  onLogoClick,
  onLogout,
}) => {
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [supportModal, setSupportModal] = useState<SupportModalMode>(null);
  const [isWideViewport, setIsWideViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => setIsWideViewport(e.matches);
    setIsWideViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          return 100;
        }
        return prev + 1.4;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  const videoSrc = isWideViewport ? WIDE_VIDEO_SRC : MOBILE_VIDEO_SRC;

  return (
    <div
      className="min-h-screen text-[#0A1E30] flex flex-col justify-between p-4 sm:p-8"
      style={{
        background:
          'radial-gradient(circle at 42% 52%, rgba(214,209,202,0.45) 0%, rgba(184,182,180,0.2) 55%, transparent 100%), linear-gradient(180deg, #959391 0%, #B4B2AF 46%, #C6C3BF 78%, #B6B4B7 100%)',
      }}
    >
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onLogoClick || onComplete}
          aria-label={currentUser ? 'Go to your eRejuvinate Dashboard' : 'Go to eRejuvinate Home page'}
          className="min-h-[44px] flex items-center gap-3 px-3 py-1.5 rounded-2xl bg-white/75 hover:bg-white backdrop-blur-md border border-white/60 shadow-xs transition-colors cursor-pointer"
        >
          <LogoMark compact />
          <span className="font-display text-xl font-bold tracking-tight text-[#0A1E30]">eRejuvinate</span>
        </button>
        <div className="flex items-center gap-2">
          {currentUser && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FFB899] bg-[#FFF1EB] text-sm font-semibold text-[#B43C00] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          )}
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/70 bg-white/80 hover:bg-white text-sm font-semibold text-[#0A1E30] transition-colors backdrop-blur-md shadow-xs whitespace-nowrap shrink-0"
          >
            {currentUser ? 'Back to Dashboard' : 'Skip Intro'}
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        {/* Mobile (<768px): 9:16 portrait video | Tablet & Desktop (>=768px): 16:9 widescreen video */}
        <div className={isWideViewport ? 'lg:col-span-7 flex justify-center w-full' : 'lg:col-span-6 flex justify-center'}>
          <div
            className={`relative rounded-3xl overflow-hidden bg-transparent shadow-[0_24px_60px_rgba(15,25,38,0.22)] ${
              isWideViewport ? 'w-full aspect-video' : 'aspect-[9/16] h-[58vh] max-h-[620px]'
            }`}
          >
            <video
              key={videoSrc}
              ref={videoRef}
              src={videoSrc}
              autoPlay
              playsInline
              muted={muted}
              onEnded={onComplete}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
              className="absolute bottom-4 right-4 min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-white/85 backdrop-blur-md border border-white/70 text-[#0A1E30] flex items-center gap-2 text-xs font-semibold hover:bg-white transition-colors shadow-sm"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </div>
        </div>

        <div
          className={`${
            isWideViewport ? 'lg:col-span-5' : 'lg:col-span-6'
          } flex flex-col gap-5 bg-white/78 backdrop-blur-md border border-white/75 rounded-3xl p-6 sm:p-8 shadow-lg`}
        >
          <img
            src="/assets/aistudio/Logo-eRejuvinate_fe218e38.jpg"
            alt="eRejuvinate Emblem"
            className="w-20 h-20 rounded-2xl object-cover border border-[#D4D1CB] bg-white p-1 shadow-xs"
          />
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A1E30] leading-tight [text-wrap:balance]">
            Connected Wearable Care for Every Generation
          </h1>
          <p className="text-base text-[#274056] leading-relaxed">
            Turn real-time wearable signals into risk-tiered alerts that notify individuals, family circles, doctors, and clinics at the right moment.
          </p>

          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#365169]">
              <span>Startup Experience</span>
              <span className="font-mono-tabular">{Math.min(100, Math.round(progress))}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#C6C3BF] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0077b6] via-[#00bbf9] to-[#00f5d4] transition-all duration-150"
                style={{ width: `${Math.min(100, progress)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-white font-bold text-sm inline-flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap shrink-0"
            >
              <span>Enter eRejuvinate</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.currentTime = 0;
                  videoRef.current.play().catch(() => {});
                }
                setProgress(0);
              }}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-[#B7B5B8] bg-white/85 text-[#0A1E30] hover:bg-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              <span>Replay</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-[#0A1E30] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-white/65 backdrop-blur-md border border-white/60">
        <span className="font-medium">eRejuvinate Health &amp; Risk Care Platform</span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="hidden sm:inline">Supports Watch · Mobile · Tablet · Desktop Web</span>
          <button
            type="button"
            onClick={() => setSupportModal('help')}
            className="font-semibold text-[#0077b6] hover:underline whitespace-nowrap"
          >
            Help
          </button>
          <button
            type="button"
            onClick={() => setSupportModal('contact')}
            className="font-semibold text-[#0077b6] hover:underline whitespace-nowrap"
          >
            Contact Us
          </button>
        </div>
      </footer>

      <HelpAndContactModal
        mode={supportModal}
        onClose={() => setSupportModal(null)}
        onSwitchMode={(next) => setSupportModal(next)}
      />
    </div>
  );
};
