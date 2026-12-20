import { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Flame,
  Grid3X3,
  Layers,
  Mic,
  PenLine,
  Play,
  Volume2,
} from 'lucide-react';
import {
  DAILY_ARCHETYPES,
  getMissionDataForDay,
  INDONESIAN_WEEKDAYS,
  TIMER_FORMULA_BLOCKS,
} from '../data/curriculum';
import type { StudyCategoryMinutes, TtsAccent } from '../types/learning';
import { speakEnglish, stopSpeaking } from '../utils/tts';
import { Badges } from './Badges';
import { DownloadAppButton } from './DownloadAppButton';

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface MisiHarianViewProps {
  activeDay: number;
  selectedMissionDay: number;
  onSelectMissionDay: (day: number) => void;
  completedDays: Record<number, boolean>;
  dailyTasks: Record<string, boolean>;
  dailyJournals: Record<number, string>;
  dailyMinutesCompleted: number;
  completedDaysCount: number;
  masteryXp: number;
  studyLogsByDate: Record<string, StudyCategoryMinutes>;
  flashcardLogsByDate: Record<string, number>;
  goalCompletedDates: string[];
  ttsAccent: TtsAccent;
  ttsRate: number;
  onToggleDailyTask: (taskId: string, checked: boolean) => void;
  onToggleMissionComplete: (day: number) => void;
  onChangeActiveDay: (delta: number) => void;
  onUpdateDailyJournal: (day: number, text: string) => void;
  onOpenTimerForBlock: (blockIndex: number) => void;
  onNotify: (msg: string) => void;
}

export function MisiHarianView({
  activeDay,
  selectedMissionDay,
  onSelectMissionDay,
  completedDays,
  dailyTasks,
  dailyJournals,
  dailyMinutesCompleted,
  completedDaysCount,
  masteryXp,
  studyLogsByDate,
  flashcardLogsByDate,
  goalCompletedDates,
  ttsAccent,
  ttsRate,
  onToggleDailyTask,
  onToggleMissionComplete,
  onChangeActiveDay,
  onUpdateDailyJournal,
  onOpenTimerForBlock,
  onNotify,
}: MisiHarianViewProps) {
  const [showMap180, setShowMap180] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);

  const mission = getMissionDataForDay(selectedMissionDay);
  const isMissionDone = !!completedDays[mission.day];
  const savedDayNote = dailyJournals[mission.day] ?? '';

  const weekStartDay = Math.floor((selectedMissionDay - 1) / 7) * 7 + 1;
  const weekEndDay = Math.min(180, weekStartDay + 6);
  const weekNumber = Math.floor((selectedMissionDay - 1) / 7) + 1;

  const todayWeekdayIdx = new Date().getDay();
  const todayWeekdayLabel = INDONESIAN_WEEKDAYS[todayWeekdayIdx];

  const weeklyRecap = useMemo(() => {
    const now = new Date();
    const goalSet = new Set(goalCompletedDates);
    let totalMinutes = 0;
    let totalFlashcards = 0;
    let activeStudyDays = 0;
    let goalMetDays = 0;
    let startLabel = '';
    let endLabel = '';
    let todayFlashcards = 0;

    for (let offset = -6; offset <= 0; offset++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const key = formatLocalDateKey(dt);
      const label = `${dt.getDate()} ${SHORT_MONTHS_ID[dt.getMonth()]}`;
      if (offset === -6) startLabel = label;
      if (offset === 0) endLabel = label;

      const entry = studyLogsByDate[key];
      const dayMinutes = entry
        ? entry.vocabulary + entry.listening + entry.speaking + entry.grammar
        : 0;
      const dayCards = flashcardLogsByDate[key] ?? 0;

      totalMinutes += dayMinutes;
      totalFlashcards += dayCards;
      if (dayMinutes > 0 || dayCards > 0) {
        activeStudyDays += 1;
      }
      if (goalSet.has(key)) {
        goalMetDays += 1;
      }
      if (offset === 0) {
        todayFlashcards = dayCards;
      }
    }

    return {
      totalMinutes,
      totalFlashcards,
      avgMinutesPerDay: Math.round(totalMinutes / 7),
      avgFlashcardsPerDay: Math.round(totalFlashcards / 7),
      activeStudyDays,
      goalMetDays,
      todayFlashcards,
      dateRangeLabel: `${startLabel} – ${endLabel}`,
    };
  }, [studyLogsByDate, flashcardLogsByDate, goalCompletedDates]);

  const handleJumpToday = () => {
    const monBasedOffset = todayWeekdayIdx === 0 ? 6 : todayWeekdayIdx - 1;
    const currentWeekStart = Math.floor((activeDay - 1) / 7) * 7 + 1;
    const targetDay = Math.min(180, currentWeekStart + monBasedOffset);
    onSelectMissionDay(targetDay);
    onNotify(`Menampilkan misi hari ${todayWeekdayLabel} (Hari ke-${targetDay}).`);
  };

  const handleCopyAiPrompt = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(mission.aiTutorPrompt);
      } else {
        const ta = document.createElement('textarea');
        ta.value = mission.aiTutorPrompt;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onNotify(`Prompt AI Tutor untuk ${mission.weekday} (Hari ke-${mission.day}) disalin.`);
    } catch {
      onNotify('Gagal menyalin prompt ke clipboard.');
    }
  };

  const handlePlayTts = (text: string, label: string) => {
    const ok = speakEnglish(text, {
      accent: ttsAccent,
      rate: ttsRate,
      onError: (msg) => onNotify(msg),
    });
    if (ok) {
      onNotify(`Memutar Audio TTS: ${label}`);
    }
  };

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero Summary Banner */}
      <section className="bg-slate-900 text-white rounded-xl p-6 sm:p-8 border border-slate-800 dark:border-slate-700/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold text-teal-300 tracking-wide mb-2">
              Panduan Strategis 180 Hari · A1/A2 menuju B2 CEFR
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug text-white">
              Sistem Akselerasi Bahasa Inggris 60 Menit per Hari
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-2 leading-relaxed">
              Dirancang untuk pembelajar dewasa sibuk berbasis <em>Habit Stacking</em>,{' '}
              <em>Spaced Repetition (SRS)</em>, dan <em>Solo-Output Engine</em> tanpa biaya kursus mahal.
            </p>
          </div>

          {/* Tabular Summary Strip */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-slate-800/80 border border-slate-700 rounded-lg px-4 py-3">
              <div className="text-xs text-slate-400">Misi Tuntas</div>
              <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                {completedDaysCount} / 180
              </div>
            </div>
            <div className="bg-slate-800/80 border border-slate-700 rounded-lg px-4 py-3">
              <div className="text-xs text-slate-400">Mastery XP</div>
              <div className="font-mono tabular-nums text-xl font-bold text-teal-300 mt-0.5">
                {masteryXp}
              </div>
            </div>
            <div className="bg-slate-800/80 border border-slate-700 rounded-lg px-4 py-3">
              <div className="text-xs text-slate-400">Sesi Hari Ini</div>
              <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                {dailyMinutesCompleted} / 60m
              </div>
            </div>
          </div>
        </div>

        {/* Toggle Executive Blueprint Accordion */}
        <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Formula Harian <span className="font-mono font-semibold text-teal-300">15 - 20 - 15 - 10</span> · 3 Fase Transformasi · Target 3.500+ Active Word Families
          </div>
          <button
            type="button"
            onClick={() => setShowBlueprint((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 border border-slate-700 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>{showBlueprint ? 'Tutup Visi & Sistem' : 'Lihat Visi & Arsitektur 3 Fase'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showBlueprint ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </section>

      {/* Direct App Download Card on Main View */}
      <DownloadAppButton variant="banner" onNotify={onNotify} />

      {/* Collapsible Executive Summary & 3-Phase Architecture */}
      {showBlueprint && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
              <Layers className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-3" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                1. Habit Stacking (Jangkar Kebiasaan)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Menghindari <em>decision fatigue</em> dengan menempelkan sesi 15 menit pada rutinitas yang sudah otomatis (kopi pagi, komuter, sebelum tidur) lewat formula:{' '}
                <strong className="text-slate-900 dark:text-white">
                  "Setelah [Kebiasaan Lama], saya lakukan [Micro-Drill]."
                </strong>
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
              <Brain className="w-5 h-5 text-indigo-700 dark:text-indigo-400 mb-3" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                2. Spaced Repetition Kontekstual
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Melawan kurva lupa Ebbinghaus dengan mengulang <em>lexical chunks</em> (frasa utuh siap pakai) tepat sebelum otak melupakannya pada interval hari ke-1, 3, 7, dan seterusnya.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
              <Mic className="w-5 h-5 text-amber-700 dark:text-amber-400 mb-3" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2">
                3. Active Recall & Solo-Output Engine
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Mengatasi kendala minimnya partner bicara lewat <strong>Shadowing</strong>,{' '}
                <strong>4-3-2 Fluency Drill</strong>, <strong>Feynman Voice Notes</strong>, dan{' '}
                <strong>Roleplay terstruktur</strong>.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
              Arsitektur 3 Fase Transformasi (180 Hari)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="pt-3 border-t-2 border-emerald-600">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                  Fase 1 · Bulan 1–2 (Minggu 1–8) · A1/A2 → A2+
                </div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1.5">
                  Fondasi Neuro-Linguistik & Otomatisasi
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Menguasai 1.200 kata frekuensi tertinggi, pola kalimat inti (Present, Past, Future), dan kalibrasi otot artikulasi via phonetic shadowing.
                </p>
              </div>
              <div className="pt-3 border-t-2 border-amber-600">
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                  Fase 2 · Bulan 3–4 (Minggu 9–16) · A2+ → B1+
                </div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1.5">
                  Ekspansi & Penembus Month-3 Plateau
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Peralihan ke konten autentik berkecepatan normal, penguasaan discourse markers opini, storytelling runtut, dan menghentikan translasi mental.
                </p>
              </div>
              <div className="pt-3 border-t-2 border-indigo-600">
                <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1">
                  Fase 3 · Bulan 5–6 (Minggu 17–24) · B1+ → B2
                </div>
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-1.5">
                  Fluency, Nuansa & Aplikasi Profesional
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Komunikasi spontan untuk rapat, negosiasi win-win, pitching ide kompleks, wawancara metode STAR, dan diskusi isu abstrak.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Split: Mission Engine + Daily 60m Habit Checklist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Main: Daily Mission Workspace */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Day Navigation Controls */}
          <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectMissionDay(Math.max(1, selectedMissionDay - 1))}
                aria-label="Hari sebelumnya"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Pilih Hari 1 sampai 180"
                value={selectedMissionDay}
                onChange={(e) => onSelectMissionDay(parseInt(e.target.value, 10))}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 cursor-pointer"
              >
                {Array.from({ length: 180 }, (_, idx) => {
                  const d = idx + 1;
                  const done = !!completedDays[d];
                  const wd = DAILY_ARCHETYPES[(d - 1) % 7].weekday;
                  const wk = d <= 168 ? `Minggu ${Math.floor((d - 1) / 7) + 1}` : 'Capstone B2';
                  return (
                    <option key={d} value={d}>
                      {wd} · Hari {d} ({wk}) {done ? '✓' : ''}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => onSelectMissionDay(Math.min(180, selectedMissionDay + 1))}
                aria-label="Hari berikutnya"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CalendarCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Hari Ini ({todayWeekdayLabel})</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMissionDay(activeDay)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>Hari Aktif (#{activeDay})</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMap180((v) => !v)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Grid3X3 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                <span>Peta 180 Hari</span>
              </button>
            </div>
          </div>

          {/* Collapsible 180-Day Visual Matrix */}
          {showMap180 && (
            <div className="p-5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Peta Perjalanan 180 Hari (Klik angka untuk membuka misi)
                </span>
                <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400">
                  <span>Hijau: Selesai</span>
                  <span aria-hidden="true">·</span>
                  <span>Lingkar Teal: Hari Aktif</span>
                  <span aria-hidden="true">·</span>
                  <span>Gelap: Dibuka</span>
                </div>
              </div>
              <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {Array.from({ length: 180 }, (_, idx) => {
                  const d = idx + 1;
                  const done = !!completedDays[d];
                  const selected = d === selectedMissionDay;
                  const isCurrentActive = d === activeDay;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onSelectMissionDay(d)}
                      title={`${DAILY_ARCHETYPES[(d - 1) % 7].weekday} · Hari ke-${d}`}
                      className={`h-7 rounded font-mono tabular-nums text-xs border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 dark:bg-teal-600 text-white border-slate-900 dark:border-teal-500 font-bold'
                          : done
                          ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                      } ${!selected && isCurrentActive ? 'ring-2 ring-teal-500/75' : ''}`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monday-Sunday Weekly Strip */}
          <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {weekNumber <= 24
                  ? `Jadwal Senin – Minggu (Minggu ke-${weekNumber})`
                  : 'Final B2 Capstone Sprint (Hari 169–180)'}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Ritme 7 hari eksekusi mingguan
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {Array.from({ length: weekEndDay - weekStartDay + 1 }, (_, idx) => {
                const d = weekStartDay + idx;
                const arch = DAILY_ARCHETYPES[(d - 1) % 7];
                const done = !!completedDays[d];
                const selected = d === selectedMissionDay;

                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSelectMissionDay(d)}
                    className={`p-3 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-slate-900 dark:bg-teal-700 text-white border-slate-900 dark:border-teal-500'
                        : done
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-slate-900 dark:text-emerald-100 border-emerald-300 dark:border-emerald-700 hover:border-emerald-500'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-bold ${
                          selected
                            ? 'text-teal-300 dark:text-teal-100'
                            : done
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {arch.weekday}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          selected
                            ? 'text-slate-300 dark:text-teal-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        H{d}{done ? '✓' : ''}
                      </span>
                    </div>
                    <div
                      className={`text-xs leading-snug line-clamp-2 ${
                        selected
                          ? 'text-slate-200 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {arch.focusTag}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Day Briefing */}
          <div className="p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="font-bold text-teal-700 dark:text-teal-400">{mission.weekday}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    Hari #{String(mission.day).padStart(3, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{mission.phaseName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{mission.weekLabel}</span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                  {mission.missionTitle}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">
                  <strong className="text-slate-900 dark:text-slate-100">Milestone Minggu Ini:</strong>{' '}
                  {mission.milestone}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleMissionComplete(mission.day)}
                className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isMissionDone
                    ? 'bg-emerald-700 dark:bg-emerald-600 hover:bg-emerald-800 dark:hover:bg-emerald-500 text-white'
                    : 'bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isMissionDone
                    ? `Selesai (Hari ${mission.day})`
                    : `Tandai Misi Selesai`}
                </span>
              </button>
            </div>

            {/* 4-Block Execution Guide */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eksekusi 4 Blok Harian (Total 60 Menit)
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Klik "Jalankan Timer" untuk langsung membuka timer blok terkait
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mission.blocks.map((block, idx) => (
                  <div
                    key={block.id}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {block.name}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {block.time}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {block.desc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {dailyTasks[block.id] ? '✓ Sudah dicentang hari ini' : 'Belum selesai'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenTimerForBlock(idx)}
                        className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Jalankan Timer {block.minutes}m</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Speaking Challenge & TTS Pronunciation */}
            <div className="bg-slate-900 text-white rounded-xl p-5 sm:p-6 border border-slate-800 dark:border-slate-700">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <div>
                  <div className="text-xs font-semibold text-amber-300">
                    Tantangan Speaking Hari Ini
                  </div>
                  <h4 className="text-base font-bold text-white mt-0.5">
                    Solo Monolog & Starter Chunks
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePlayTts(mission.starterChunk, 'Starter Chunks')}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-teal-300" />
                    <span>Dengar Starter TTS</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAiPrompt}
                    className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Prompt AI Tutor</span>
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-200 bg-slate-800/80 border border-slate-700 rounded-lg p-3.5 leading-relaxed">
                "{mission.speakingPrompt}"
              </p>
              <div className="mt-3 flex items-start justify-between gap-3 text-xs text-slate-300">
                <div>
                  <span className="font-semibold text-teal-300">Starter Chunks: </span>
                  <span className="italic">"{mission.starterChunk}"</span>
                </div>
              </div>
            </div>

            {/* Auto-Saved Daily Journal */}
            <div className="pt-2">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="daily-mission-journal"
                  className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <PenLine className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>
                    Catatan & Kosakata Baru ({mission.weekday} · Hari ke-{mission.day})
                  </span>
                </label>
                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  Tersimpan otomatis
                </span>
              </div>
              <textarea
                id="daily-mission-journal"
                rows={3}
                value={savedDayNote}
                onChange={(e) => onUpdateDailyJournal(mission.day, e.target.value)}
                placeholder="Tuliskan 3–5 frasa baru, hasil latihan bicara, atau hal yang perlu diperbaiki hari ini..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Right: Daily 60-Min Habit Stack Checklist */}
        <aside className="xl:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                Checklist 60 Menit Hari Ini
              </h3>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 rounded-md border border-teal-200 dark:border-teal-800">
              {dailyMinutesCompleted} / 60m
            </span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Centang setiap blok yang tuntas hari ini atau gunakan Timer 60 Menit agar otomatis tercatat.
          </p>

          <div className="space-y-2.5">
            {TIMER_FORMULA_BLOCKS.map((blk) => {
              const checked = !!dailyTasks[blk.id];
              return (
                <label
                  key={blk.id}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    checked
                      ? 'bg-teal-50/50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700'
                      : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onToggleDailyTask(blk.id, e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-teal-700 dark:accent-teal-500 rounded cursor-pointer"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {blk.title} ({blk.minutes}m)
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {blk.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Active Day Stepper */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Hari Berjalan</span>
              <span className="font-mono tabular-nums text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Hari ke-{activeDay}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/ 180</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeActiveDay(-1)}
                disabled={activeDay <= 1}
                aria-label="Mundur satu hari"
                className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => onChangeActiveDay(1)}
                disabled={activeDay >= 180}
                className="px-3.5 h-9 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                +1 Hari Selesai
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Weekly Recap (Last 7 Days Summary Cards) */}
      <section
        aria-labelledby="weekly-recap-heading"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Weekly Recap · 7 Hari Terakhir
            </div>
            <h3
              id="weekly-recap-heading"
              className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-0.5"
            >
              Ringkasan Belajar Mingguan
            </h3>
          </div>
          <span className="font-mono tabular-nums text-xs font-medium text-slate-500 dark:text-slate-400 self-start sm:self-auto">
            {weeklyRecap.dateRangeLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Waktu Belajar
              </span>
              <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {weeklyRecap.totalMinutes}{' '}
              <span className="font-sans text-xs font-semibold text-slate-500 dark:text-slate-400">
                menit
              </span>
            </div>
            <div className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
              Rata-rata {weeklyRecap.avgMinutesPerDay} mnt/hari
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Flashcard Selesai
              </span>
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {weeklyRecap.totalFlashcards}{' '}
              <span className="font-sans text-xs font-semibold text-slate-500 dark:text-slate-400">
                kartu
              </span>
            </div>
            <div className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
              Hari ini: {weeklyRecap.todayFlashcards} · Rata-rata {weeklyRecap.avgFlashcardsPerDay}/hari
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Hari Belajar Aktif
              </span>
              <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
              {weeklyRecap.activeStudyDays}{' '}
              <span className="font-sans text-xs font-semibold text-slate-500 dark:text-slate-400">
                / 7 hari
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Sesi timer, checklist, atau SRS
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Daily Goal Tercapai
              </span>
              <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-extrabold text-amber-700 dark:text-amber-400">
              {weeklyRecap.goalMetDays}{' '}
              <span className="font-sans text-xs font-semibold text-slate-500 dark:text-slate-400">
                / 7 hari
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Konsistensi target harian minggu ini
            </div>
          </div>
        </div>
      </section>

      {/* Achievements & Milestone Badges */}
      <Badges masteryXp={masteryXp} completedDaysCount={completedDaysCount} />
    </div>
  );
}
