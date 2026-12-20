import { Flame, Menu, Moon, Play, Sun, Timer } from 'lucide-react';
import type { ModuleTab, ThemeMode } from '../types/learning';
import { DownloadAppButton } from './DownloadAppButton';

interface TopBarProps {
  activeTab: ModuleTab;
  activeDay: number;
  masteryXp: number;
  dailyStreak: number;
  streakActiveToday: boolean;
  streakBumpKey?: string | null;
  isTimerRunning: boolean;
  remainingSeconds: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onQuickOpenTimer: () => void;
  onNotify?: (msg: string) => void;
}

const TAB_TITLES: Record<ModuleTab, string> = {
  missions: 'Misi Harian & Visi Program',
  practice: 'Timer 60 Menit & Flashcard SRS',
  roadmap: 'Roadmap 24 Minggu & KPI Bulanan',
  ebook: 'Struktur E-Book 12 Bab & Toolkit Gratis',
  audit: 'Mitigasi Plateau & Audit CEFR B2',
};

function formatClock(totalSecs: number): string {
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TopBar({
  activeTab,
  activeDay,
  masteryXp,
  dailyStreak,
  streakActiveToday,
  streakBumpKey,
  isTimerRunning,
  remainingSeconds,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onQuickOpenTimer,
  onNotify,
}: TopBarProps) {
  const isDark = theme === 'dark';
  const streakTitle = streakActiveToday
    ? `Daily Streak aktif: ${dailyStreak} hari berturut-turut memenuhi Daily Goal`
    : dailyStreak > 0
    ? `Daily Streak ${dailyStreak} hari — selesaikan Daily Goal hari ini untuk melanjutkan`
    : 'Selesaikan Daily Goal hari ini untuk memulai Daily Streak';

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30 no-print transition-colors">
      {/* Left: Mobile drawer button + Active Module Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {TAB_TITLES[activeTab]}
          </h1>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Hari ke-{activeDay} dari 180</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{masteryXp} XP</span>
          </div>
        </div>
      </div>

      {/* Right: Daily Streak Counter + Install App + Dark Mode Toggle + Primary Action Button */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <div
          key={streakBumpKey ?? 'streak-static'}
          title={streakTitle}
          aria-label={streakTitle}
          className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            streakBumpKey ? 'animate-streak-pop' : ''
          } ${
            streakActiveToday
              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-700/60 text-amber-900 dark:text-amber-200'
              : dailyStreak > 0
              ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Flame
            className={`w-4 h-4 shrink-0 ${
              streakActiveToday
                ? 'text-amber-600 dark:text-amber-400 fill-amber-500 dark:fill-amber-400'
                : dailyStreak > 0
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <span className="font-mono tabular-nums font-bold">{dailyStreak}</span>
          <span className="hidden md:inline text-xs font-medium">
            Hari Streak
          </span>
        </div>

        <DownloadAppButton variant="topbar" onNotify={onNotify} />

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          className="p-2 sm:px-3 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden lg:inline">Terang</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-700 shrink-0" />
              <span className="hidden lg:inline">Gelap</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onQuickOpenTimer}
          className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            isTimerRunning
              ? 'bg-slate-900 dark:bg-teal-600 text-white hover:bg-slate-800 dark:hover:bg-teal-500'
              : 'bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500'
          }`}
        >
          {isTimerRunning ? (
            <>
              <Timer className="w-4 h-4 text-teal-300 dark:text-teal-100" />
              <span className="font-mono tabular-nums">
                <span className="hidden sm:inline">Timer </span>
                {formatClock(remainingSeconds)}
              </span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span className="sm:hidden">60m</span>
              <span className="hidden sm:inline">Mulai Sesi 60m</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
