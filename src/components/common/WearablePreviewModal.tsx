import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, ShoppingBag, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface WearableKit {
  id: 'active' | 'senior';
  modelName: string;
  subtitle: string;
  priceLabel: string;
  image: string;
  imageAlt: string;
  audience: string;
  battery: string;
  protection: string;
  included: string[];
  highlights: string[];
}

export const WEARABLE_KITS: WearableKit[] = [
  {
    id: 'active',
    modelName: 'e-Rejuvenate Band Pro + Belt',
    subtitle: 'Active Recovery & Performance Edition',
    priceLabel: '$249',
    image: '/assets/aistudio/Band2_68eb055d.jpg',
    imageAlt: 'Adult wearing the eRejuvinate smart bio-belt, dual wrist bands, and sensor gloves',
    audience: 'Individuals & Athletes · Ages 18–59',
    battery: '7-day battery · 35-min fast USB-C charge',
    protection: 'IP68 sweat & swim proof · Soft-weave breathable straps',
    included: [
      'Core Bio-Telemetry Waist Belt (HRV, respiration & posture)',
      'Dual Optical Wrist Pulse Bands (continuous SpO2 & heart rate)',
      'Tactile Recovery Sensor Gloves (circulation & grip strain)',
    ],
    highlights: [
      'Streams live readiness & cardio recovery directly to watch, phone, and web.',
      'Triggers instant Medium or High risk coaching if heart rate spikes above safe ceiling.',
    ],
  },
  {
    id: 'senior',
    modelName: 'e-Rejuvenate Senior Care Kit',
    subtitle: 'Continuous Fall, Cardiac & Family Alert Edition',
    priceLabel: '$279',
    image: '/assets/aistudio/Band1_079658dd.jpg',
    imageAlt: 'Senior wearing the eRejuvinate continuous health belt, wrist monitors, and telemetry overlay',
    audience: 'Ageing Parents & Assisted Care · Ages 60+',
    battery: '10-day extended battery · Magnetic dock',
    protection: 'IP68 waterproof · Hypoallergenic medical silicone',
    included: [
      'Stabilizing Lumbar Fall & Gait Sensor Belt with SOS beacon',
      'High-Contrast Dual Wrist Vital Bands (ECG, blood pressure trend & SpO2)',
      'Dexterity-Friendly Grip & Tremor Telemetry Gloves',
    ],
    highlights: [
      'Automatically escalates High-risk anomalies to linked family circles and assigned doctors.',
      'Zero-setup bedside sync works even without smartphone interaction.',
    ],
  },
];

interface SeamlessWearableImageProps {
  src: string;
  alt: string;
  zoomed?: boolean;
  className?: string;
}

const FEATHER_MASK =
  'radial-gradient(ellipse 72% 86% at 50% 48%, rgba(0,0,0,1) 52%, rgba(0,0,0,0.72) 76%, rgba(0,0,0,0) 99%)';

export const SeamlessWearableImage: React.FC<SeamlessWearableImageProps> = ({
  src,
  alt,
  zoomed = false,
  className = '',
}) => (
  <div className={`relative w-full h-full bg-black flex items-center justify-center overflow-hidden ${className}`}>
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      style={{
        maskImage: FEATHER_MASK,
        WebkitMaskImage: FEATHER_MASK,
      }}
      className={`h-full w-auto max-w-full object-contain block transition-transform duration-200 ${
        zoomed ? 'scale-125' : 'scale-100'
      }`}
    />
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(0,0,0,0.55)_82%,#000000_100%)]"
    />
  </div>
);

interface WearablePreviewModalProps {
  open: boolean;
  initialKitId?: 'active' | 'senior';
  onClose: () => void;
  onReserveKit?: (kit: WearableKit, size: string) => void;
}

export const WearablePreviewModal: React.FC<WearablePreviewModalProps> = ({
  open,
  initialKitId = 'active',
  onClose,
  onReserveKit,
}) => {
  const [selectedId, setSelectedId] = useState<'active' | 'senior'>(initialKitId);
  const [selectedSize, setSelectedSize] = useState<'S-M' | 'M-L' | 'L-XL'>('M-L');
  const [zoomed, setZoomed] = useState(false);
  const [reserved, setReserved] = useState(false);

  React.useEffect(() => {
    if (open) {
      setSelectedId(initialKitId);
      setZoomed(false);
      setReserved(false);
    }
  }, [open, initialKitId]);

  if (!open) return null;

  const activeKit = WEARABLE_KITS.find((k) => k.id === selectedId) || WEARABLE_KITS[0];

  const handleReserve = () => {
    setReserved(true);
    onReserveKit?.(activeKit, selectedSize);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wearable-viewer-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#112240] border border-[#D8E7F0] dark:border-[#1F375C] text-[#0F2940] dark:text-[#E6F1F8] shadow-2xl grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Seamless Pure-Black Device Preview Gallery */}
        <div className="md:col-span-6 bg-black p-5 flex flex-col justify-between gap-4 border-b md:border-b-0 md:border-r border-[#182230]">
          <div className="flex items-center justify-between gap-2 text-xs text-[#A9C4DA]">
            <span>{activeKit.subtitle}</span>
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span>{zoomed ? 'Fit Full Kit' : 'Zoom Sensors'}</span>
            </button>
          </div>

          <div className="h-[380px] sm:h-[440px] rounded-2xl overflow-hidden bg-black">
            <SeamlessWearableImage src={activeKit.image} alt={activeKit.imageAlt} zoomed={zoomed} />
          </div>

          {/* Kit Switcher Thumbnails */}
          <div className="grid grid-cols-2 gap-3">
            {WEARABLE_KITS.map((kit) => {
              const isSelected = kit.id === activeKit.id;
              return (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(kit.id);
                    setReserved(false);
                  }}
                  className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-[#0C1824] border-[#00f5d4] text-white'
                      : 'bg-[#05080D] border-[#1F2C3D] text-[#95B3CC] hover:border-[#00bbf9]'
                  }`}
                >
                  <div className="w-11 h-14 rounded-lg overflow-hidden bg-black shrink-0">
                    <SeamlessWearableImage src={kit.image} alt={kit.modelName} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{kit.id === 'active' ? 'Active Kit' : 'Senior Kit'}</p>
                    <p className="text-xs font-mono tabular-nums text-[#80ed99]">{kit.priceLabel}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Contiguous Purchase & Spec Module */}
        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#48657E] dark:text-[#95B3CC]">{activeKit.audience}</p>
                <h2 id="wearable-viewer-title" className="font-display text-2xl font-bold mt-1 [text-wrap:balance]">
                  {activeKit.modelName}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close device preview"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8E7F0] dark:border-[#243E66] flex items-center justify-center hover:bg-[#F4F9FB] dark:hover:bg-[#172C4E] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-baseline gap-3 pb-4 border-b border-[#E2EEF4] dark:border-[#1F375C]">
              <span className="font-display text-2xl font-bold font-mono tabular-nums text-[#0077b6] dark:text-[#00f5d4]">
                {activeKit.priceLabel}
              </span>
              <span className="text-xs text-[#48657E] dark:text-[#95B3CC]">
                Includes Belt + Wrist Bands + Gloves · 1-year warranty
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-[#34516A] dark:text-[#C6DDF0]">
              <p>
                <span className="font-semibold text-[#0F2940] dark:text-white">Power:</span> {activeKit.battery}
              </p>
              <p>
                <span className="font-semibold text-[#0F2940] dark:text-white">Build:</span> {activeKit.protection}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F2940] dark:text-white">What’s inside the kit</p>
              <ul className="space-y-1.5 text-xs text-[#48657E] dark:text-[#A9C4DA]">
                {activeKit.included.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0077b6] dark:text-[#80ed99] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[#0F2940] dark:text-white">Belt &amp; Wrist Band Size</p>
              <div className="grid grid-cols-3 gap-2">
                {(['S-M', 'M-L', 'L-XL'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border transition-colors ${
                      selectedSize === sz
                        ? 'bg-[#0077b6] border-[#0077b6] text-white'
                        : 'bg-[#F4F9FB] dark:bg-[#0B192C] border-[#D8E7F0] dark:border-[#243E66] text-[#0F2940] dark:text-[#C6DDF0]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E2EEF4] dark:border-[#1F375C]">
            {reserved && (
              <div className="p-3 rounded-xl bg-[#EAFBF1] dark:bg-[#0F2D27] border border-[#80ed99] text-xs font-semibold text-[#11643A] dark:text-[#80ed99] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {activeKit.modelName} ({selectedSize}) reserved for setup — shipping dispatch in 24 hrs.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleReserve}
                className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#ff8800] hover:bg-[#e57a00] text-[#140B00] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{reserved ? 'Reserved · Ready to Pair' : `Reserve Kit · ${activeKit.priceLabel}`}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8E7F0] dark:border-[#243E66] text-sm font-semibold hover:bg-[#F4F9FB] dark:hover:bg-[#172C4E] whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
