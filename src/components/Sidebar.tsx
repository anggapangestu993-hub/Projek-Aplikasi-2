import { useRef, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Download,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import type { DailyGoalType, ModuleTab } from '../types/learning';
import { DownloadAppButton } from './DownloadAppButton';

interface SidebarProps {
  activeTab: ModuleTab;
  onSelectTab: (tab: ModuleTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  completedDaysCount: number;
  dailyMinutesCompleted: number;
  todayReviewsCount: number;
  dailyGoalType: DailyGoalType;
  dailyGoalMinutes: number;
  dailyGoalCards: number;
  onSetDailyGoal: (type: DailyGoalType, targetValue: number) => void;
  dueCardsCount: number;
  cefrPercentage: number;
  saveIndicator: 'saved' | 'saving';
  daysSinceLastBackup: number | null;
  isBackupDue: boolean;
  onExportBackup: () => void;
  onImportBackupFile: (rawJson: string, fileName: string) => void;
  onNotify?: (msg: string) => void;
}

const NAV_ITEMS: Array<{
  id: ModuleTab;
  label: string;
  subtitle: string;
  icon: typeof Target;
}> = [
  {
    id: 'missions',
    label: 'Misi Harian & Visi',
    subtitle: 'Senin–Minggu · Hari 1–180',
    icon: Target,
  },
  {
    id: 'practice',
    label: 'Timer 60m & SRS',
    subtitle: 'Blok 15-20-15-10 & Audio TTS',
    icon: Timer,
  },
  {
    id: 'roadmap',
    label: 'Roadmap & KPI',
    subtitle: '24 Minggu & Audit Bulanan',
    icon: CalendarRange,
  },
  {
    id: 'ebook',
    label: 'E-Book & Toolkit',
    subtitle: '12 Bab & 9 Alat Gratis $0',
    icon: BookOpen,
  },
  {
    id: 'audit',
    label: 'Mitigasi & CEFR',
    subtitle: 'Atasi Plateau & Audit B2',
    icon: ShieldCheck,
  },
];

const MINUTE_PRESETS = [30, 45, 60, 90];
const CARD_PRESETS = [10, 20, 30, 50];

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  completedDaysCount,
  dailyMinutesCompleted,
  todayReviewsCount,
  dailyGoalType,
  dailyGoalMinutes,
  dailyGoalCards,
  onSetDailyGoal,
  dueCardsCount,
  cefrPercentage,
  saveIndicator,
  daysSinceLastBackup,
  isBackupDue,
  onExportBackup,
  onImportBackupFile,
  onNotify,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftType, setDraftType] = useState<DailyGoalType>(dailyGoalType);
  const [draftValue, setDraftValue] = useState<string>(
    String(dailyGoalType === 'minutes' ? dailyGoalMinutes : dailyGoalCards)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackupFile(reader.result, file.name);
      }
    };
    reader.onerror = () => {
      onNotify?.('Gagal membaca file JSON yang dipilih.');
    };
    reader.readAsText(file);
  };

  const backupStatusText =
    daysSinceLastBackup === null
      ? isBackupDue
        ? 'Belum pernah backup'
        : 'Cadangan lokal JSON'
      : daysSinceLastBackup === 0
      ? 'Backup: Hari ini'
      : `Backup: ${daysSinceLastBackup} hr lalu`;

  const progressPct = Math.round((completedDaysCount / 180) * 100);

  const currentValue =
    dailyGoalType === 'minutes' ? dailyMinutesCompleted : todayReviewsCount;
  const targetValue =
    dailyGoalType === 'minutes' ? dailyGoalMinutes : dailyGoalCards;
  const goalPct = Math.min(100, Math.round((currentValue / Math.max(1, targetValue)) * 100));
  const goalMet = currentValue >= targetValue;
  const remaining = Math.max(0, targetValue - currentValue);

  const handleOpenGoalEditor = () => {
    const nextOpen = !editingGoal;
    if (nextOpen) {
      setDraftType(dailyGoalType);
      setDraftValue(
        String(dailyGoalType === 'minutes' ? dailyGoalMinutes : dailyGoalCards)
      );
    }
    setEditingGoal(nextOpen);
  };

  const handleSwitchDraftType = (nextType: DailyGoalType) => {
    setDraftType(nextType);
    setDraftValue(
      String(nextType === 'minutes' ? dailyGoalMinutes : dailyGoalCards)
    );
  };

  const handleApplyGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseInt(draftValue, 10);
    const fallback = draftType === 'minutes' ? 60 : 20;
    onSetDailyGoal(draftType, Number.isFinite(numeric) ? numeric : fallback);
    setEditingGoal(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64 shrink-0 transition-colors">
      {/* Brand */}
      <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectTab('missions');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-teal-700 text-white font-mono font-bold text-sm flex items-center justify-center tabular-nums shrink-0">
            180
          </span>
          <span className="min-w-0">
            <span className="block font-bold text-slate-900 dark:text-slate-100 text-sm tracking-tight truncate">
              Mastering English
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
              A1/A2 → B2 Blueprint
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Modules */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Modul Belajar">
        <div className="px-3 pb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
          Modul Belajar
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-teal-700 dark:bg-teal-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight truncate">
                    {item.label}
                  </div>
                  <div
                    className={`text-xs leading-tight mt-0.5 truncate ${
                      isActive ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
              </div>
              {item.id === 'practice' && dueCardsCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                    isActive
                      ? 'bg-teal-800 dark:bg-teal-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {dueCardsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Daily Goal & Progress Summary Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-4 bg-slate-50/70 dark:bg-slate-900/60">
        {/* Daily Goal Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Daily Goal · {dailyGoalType === 'minutes' ? 'Menit' : 'Flashcard'}
            </span>
            <button
              type="button"
              onClick={handleOpenGoalEditor}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{editingGoal ? 'Tutup' : 'Atur'}</span>
            </button>
          </div>

          {/* Circular Progress Ring + Goal Summary */}
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label="Progres Daily Goal"
              aria-valuenow={goalPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="relative w-14 h-14 shrink-0 flex items-center justify-center"
            >
              <svg
                viewBox="0 0 56 56"
                className="w-14 h-14 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  strokeWidth="5"
                  className="stroke-slate-200 dark:stroke-slate-800"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 22}
                  strokeDashoffset={2 * Math.PI * 22 * (1 - goalPct / 100)}
                  className={`transition-[stroke-dashoffset,stroke] duration-500 ease-out ${
                    goalMet
                      ? 'stroke-emerald-600 dark:stroke-emerald-400'
                      : 'stroke-teal-600 dark:stroke-teal-400'
                  }`}
                />
              </svg>
              <span
                className={`absolute font-mono tabular-nums text-[11px] font-bold ${
                  goalMet
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {goalPct}%
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentValue}/{targetValue}{' '}
                <span className="font-sans text-xs font-normal text-slate-500 dark:text-slate-400">
                  {dailyGoalType === 'minutes' ? 'menit' : 'kartu'}
                </span>
              </div>
              <div
                className={`text-xs font-medium leading-snug ${
                  goalMet
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {goalMet
                  ? 'Target tercapai ✓'
                  : `Kurang ${remaining} ${dailyGoalType === 'minutes' ? 'menit' : 'kartu'}`}
              </div>
            </div>
          </div>

          {editingGoal && (
            <form
              onSubmit={handleApplyGoal}
              className="pt-2.5 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/80 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => handleSwitchDraftType('minutes')}
                  className={`py-1 rounded text-xs font-semibold cursor-pointer ${
                    draftType === 'minutes'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Menit
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchDraftType('flashcards')}
                  className={`py-1 rounded text-xs font-semibold cursor-pointer ${
                    draftType === 'flashcards'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Flashcard
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {(draftType === 'minutes' ? MINUTE_PRESETS : CARD_PRESETS).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraftValue(String(preset))}
                      className={`py-1 rounded border font-mono tabular-nums text-xs font-semibold cursor-pointer ${
                        Number(draftValue) === preset
                          ? 'bg-slate-900 dark:bg-teal-600 text-white border-slate-900 dark:border-teal-500'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                      }`}
                    >
                      {preset}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={5}
                  max={draftType === 'minutes' ? 240 : 200}
                  value={draftValue}
                  onChange={(e) => setDraftValue(e.target.value)}
                  aria-label="Target harian"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 180-Day Journey Bar */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Perjalanan 180 Hari
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {completedDaysCount}/180 ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-800 dark:bg-teal-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-0.5">
            <span>Audit CEFR B2</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              {cefrPercentage}%
            </span>
          </div>
        </div>

        {/* Weekly JSON Backup Export / Import */}
        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Cadangan Mingguan
            </span>
            <span
              className={`truncate font-medium ${
                isBackupDue
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {backupStatusText}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onExportBackup}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                isBackupDue
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700/70 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>Import</span>
            </button>
          </div>
        </div>

        {/* Direct App Download Action */}
        <DownloadAppButton onNotify={onNotify} />

        {/* Auto-save confirmation */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/80 dark:border-slate-800">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate">
            {saveIndicator === 'saving'
              ? 'Menyimpan otomatis...'
              : 'Tersimpan otomatis'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
