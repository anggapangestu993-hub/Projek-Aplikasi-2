import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Coffee, Pause, Play, RotateCcw, Wind, X } from 'lucide-react';
import { playCompletionChime } from '../utils/tts';

interface TakeABreakModalProps {
  isOpen: boolean;
  completedMinutes: number;
  onClose: () => void;
}

const BREATHING_TOTAL_SECONDS = 120;
const CYCLE_SECONDS = 14; // 4s Inhale + 4s Hold + 6s Exhale

function getBreathingPhase(elapsedSeconds: number): {
  label: string;
  hint: string;
  phaseRemaining: number;
  toneClass: string;
} {
  const pos = elapsedSeconds % CYCLE_SECONDS;
  if (pos < 4) {
    return {
      label: 'Tarik Napas',
      hint: 'Tarik napas perlahan melalui hidung',
      phaseRemaining: 4 - pos,
      toneClass: 'text-teal-700 dark:text-teal-300',
    };
  }
  if (pos < 8) {
    return {
      label: 'Tahan Sebentar',
      hint: 'Tahan napas dengan bahu tetap rileks',
      phaseRemaining: 8 - pos,
      toneClass: 'text-sky-700 dark:text-sky-300',
    };
  }
  return {
    label: 'Hembuskan Perlahan',
    hint: 'Lepaskan ketegangan lewat mulut secara perlahan',
    phaseRemaining: 14 - pos,
    toneClass: 'text-emerald-700 dark:text-emerald-300',
  };
}

function formatClock(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TakeABreakModal({
  isOpen,
  completedMinutes,
  onClose,
}: TakeABreakModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(BREATHING_TOTAL_SECONDS);
  const [isBreathingActive, setIsBreathingActive] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsBreathingActive(false);
      setSecondsLeft(BREATHING_TOTAL_SECONDS);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isBreathingActive) return;

    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsBreathingActive(false);
          playCompletionChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isOpen, isBreathingActive]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const elapsed = BREATHING_TOTAL_SECONDS - secondsLeft;
  const progressPct = Math.round((elapsed / BREATHING_TOTAL_SECONDS) * 100);
  const isFinished = secondsLeft === 0;
  const phase = getBreathingPhase(elapsed);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressPct / 100);

  const handlePrimaryToggle = () => {
    if (isFinished) {
      setSecondsLeft(BREATHING_TOTAL_SECONDS);
      setIsBreathingActive(true);
      return;
    }
    setIsBreathingActive((prev) => !prev);
  };

  const handleReset = () => {
    setIsBreathingActive(false);
    setSecondsLeft(BREATHING_TOTAL_SECONDS);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="take-a-break-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                Take a Break · {completedMinutes} Menit Selesai
              </div>
              <h3
                id="take-a-break-title"
                className="text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-snug"
              >
                Waktunya Istirahat Sejenak
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal istirahat"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Sesi fokus 60 menit Anda telah berakhir. Beri jeda sejenak agar otak memproses dan mengunci kosakata baru dengan latihan pernapasan 2 menit berikut.
        </p>

        {/* 2-Minute 4-4-6 Breathing Exercise Card */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              <Wind className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>Latihan Napas 4-4-6 (2 Menit)</span>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              4s · 4s · 6s
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Circular Countdown Ring */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 104 104" className="w-24 h-24 -rotate-90" aria-hidden="true">
                <circle
                  cx="52"
                  cy="52"
                  r={radius}
                  fill="none"
                  strokeWidth="6"
                  className="stroke-slate-200 dark:stroke-slate-700"
                />
                <circle
                  cx="52"
                  cy="52"
                  r={radius}
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={`transition-[stroke-dashoffset,stroke] duration-500 ease-out ${
                    isFinished
                      ? 'stroke-emerald-600 dark:stroke-emerald-400'
                      : 'stroke-teal-600 dark:stroke-teal-400'
                  }`}
                />
              </svg>
              <span className="absolute font-mono tabular-nums text-base font-extrabold text-slate-900 dark:text-slate-100">
                {formatClock(secondsLeft)}
              </span>
            </div>

            {/* Active Phase Cue */}
            <div className="min-w-0 flex-1 space-y-1">
              {isFinished ? (
                <>
                  <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    Latihan Napas Selesai ✓
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Pikiran kembali segar. Minum air putih sebelum melanjutkan aktivitas Anda.
                  </p>
                </>
              ) : isBreathingActive ? (
                <>
                  <div className={`text-sm font-bold ${phase.toneClass}`}>
                    {phase.label} ·{' '}
                    <span className="font-mono tabular-nums">{phase.phaseRemaining}d</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {phase.hint}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Siap Relaksasi 2 Menit
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tarik napas 4 detik, tahan 4 detik, lalu hembuskan perlahan 6 detik.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handlePrimaryToggle}
              className="flex-1 px-4 py-2 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {isBreathingActive ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Jeda Latihan</span>
                </>
              ) : isFinished ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi 2 Menit</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{elapsed > 0 ? 'Lanjutkan' : 'Mulai Napas 2 Menit'}</span>
                </>
              )}
            </button>

            {elapsed > 0 && !isFinished && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset latihan napas"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-transparent dark:border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            {isFinished ? 'Selesai Istirahat' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
