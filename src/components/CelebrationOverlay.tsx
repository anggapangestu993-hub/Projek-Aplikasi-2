import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flame, X } from 'lucide-react';
import type { CelebrationEvent } from '../types/learning';

interface CelebrationOverlayProps {
  celebration: CelebrationEvent | null;
  isFocusMode?: boolean;
  onDismiss: () => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  rotation: number;
  rotationSpeed: number;
  tiltPhase: number;
  tiltSpeed: number;
  color: string;
  shape: 'ribbon' | 'circle';
  alpha: number;
}

const SESSION_COLORS = [
  '#0f766e',
  '#14b8a6',
  '#5eead4',
  '#059669',
  '#34d399',
  '#fbbf24',
  '#e2e8f0',
];

const STREAK_COLORS = [
  '#d97706',
  '#f59e0b',
  '#fbbf24',
  '#fcd34d',
  '#ea580c',
  '#fb923c',
  '#0d9488',
];

const AUTO_DISMISS_MS = 4600;
const EXIT_DURATION_MS = 280;

function spawnBurstParticles(
  width: number,
  height: number,
  kind: 'session' | 'streak'
): ConfettiParticle[] {
  const palette = kind === 'streak' ? STREAK_COLORS : SESSION_COLORS;
  const particles: ConfettiParticle[] = [];

  // Origin clusters: upper center fan + gentle left & right side arcs
  const origins = [
    { x: width * 0.5, y: Math.min(height * 0.22, 180), count: kind === 'streak' ? 38 : 34, spread: 1.0 },
    { x: width * 0.22, y: Math.min(height * 0.28, 220), count: 16, spread: 0.72 },
    { x: width * 0.78, y: Math.min(height * 0.28, 220), count: 16, spread: 0.72 },
  ];

  for (const origin of origins) {
    for (let i = 0; i < origin.count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.85 * origin.spread;
      const speed = 3.2 + Math.random() * 5.6;
      const shape: 'ribbon' | 'circle' = Math.random() < 0.72 ? 'ribbon' : 'circle';
      particles.push({
        x: origin.x + (Math.random() - 0.5) * 32,
        y: origin.y + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed * (0.85 + Math.random() * 0.45),
        vy: Math.sin(angle) * speed - Math.random() * 1.6,
        width: shape === 'ribbon' ? 6 + Math.random() * 5 : 5 + Math.random() * 4,
        height: shape === 'ribbon' ? 3 + Math.random() * 3.5 : 5 + Math.random() * 4,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.16,
        tiltPhase: Math.random() * Math.PI * 2,
        tiltSpeed: 0.08 + Math.random() * 0.12,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape,
        alpha: 1,
      });
    }
  }

  return particles;
}

export function CelebrationOverlay({
  celebration,
  isFocusMode = false,
  onDismiss,
}: CelebrationOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isExiting, setIsExiting] = useState(false);
  const [useCompactTop, setUseCompactTop] = useState(false);
  const exitTimerRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (exitTimerRef.current) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  };

  const handleClose = () => {
    clearTimers();
    setIsExiting(true);
    dismissTimerRef.current = window.setTimeout(() => {
      setIsExiting(false);
      onDismiss();
    }, EXIT_DURATION_MS);
  };

  // Auto-dismiss banner lifecycle
  useEffect(() => {
    clearTimers();
    if (!celebration) {
      setIsExiting(false);
      return;
    }

    setIsExiting(false);
    setUseCompactTop(isFocusMode || Boolean(document.querySelector('[role="dialog"]')));

    exitTimerRef.current = window.setTimeout(() => {
      setIsExiting(true);
      dismissTimerRef.current = window.setTimeout(() => {
        setIsExiting(false);
        onDismiss();
      }, EXIT_DURATION_MS);
    }, AUTO_DISMISS_MS);

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebration?.id, isFocusMode]);

  // Canvas confetti burst animation
  useEffect(() => {
    if (!celebration) return;
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const particles = spawnBurstParticles(width, height, celebration.kind);
    const startTime = performance.now();
    const maxDurationMs = 3100;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      let aliveCount = 0;
      const fadeProgress = Math.max(0, (elapsed - 1650) / (maxDurationMs - 1650));

      for (const p of particles) {
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.14; // Gentle gravity
        p.x += p.vx + Math.sin(p.tiltPhase) * 0.35;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tiltPhase += p.tiltSpeed;
        p.alpha = Math.max(0, 1 - fadeProgress);

        if (p.alpha <= 0.02 || p.y > height + 40) continue;
        aliveCount += 1;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          const scaleY = 0.35 + Math.abs(Math.cos(p.tiltPhase)) * 0.65;
          ctx.scale(1, scaleY);
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.width * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (aliveCount > 0 && elapsed < maxDurationMs) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [celebration?.id, celebration?.kind]);

  if (!celebration || typeof document === 'undefined') {
    return null;
  }

  const isStreak = celebration.kind === 'streak';

  return createPortal(
    <>
      {/* Non-blocking particle canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[60] pointer-events-none no-print"
      />

      {/* Compact celebratory banner */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md pointer-events-none no-print ${
          useCompactTop ? 'top-5' : 'top-20'
        }`}
      >
        <div
          key={celebration.id}
          className={`pointer-events-auto rounded-xl border px-4 py-3.5 shadow-lg backdrop-blur-sm flex items-center gap-3.5 ${
            isStreak
              ? 'bg-white/95 dark:bg-slate-900/95 border-amber-300 dark:border-amber-600/70'
              : 'bg-white/95 dark:bg-slate-900/95 border-teal-300 dark:border-teal-600/70'
          } ${isExiting ? 'animate-celebration-exit' : 'animate-celebration-enter'}`}
        >
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 animate-celebration-icon ${
              isStreak
                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400'
                : 'bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300'
            }`}
          >
            {isStreak ? (
              <Flame className="w-5 h-5 fill-amber-500 dark:fill-amber-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug truncate">
              {celebration.title}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
              {celebration.subtitle}
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup ucapan selamat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>,
    document.body
  );
}
