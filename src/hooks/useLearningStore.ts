import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ASSESSMENT_ITEMS,
  createInitialFlashcards,
  DAILY_ARCHETYPES,
  TIMER_FORMULA_BLOCKS,
} from '../data/curriculum';
import type {
  BackupSummary,
  CelebrationEvent,
  DailyGoalType,
  LearningBackupFile,
  LearningProgressState,
  PendingBackupImport,
  SrsFlashcard,
  SrsRating,
  StudyCategoryMinutes,
  ThemeMode,
  ToastItem,
  TtsAccent,
} from '../types/learning';
import { BADGE_DEFINITIONS } from '../components/Badges';
import { playCelebrationSound, playCompletionChime } from '../utils/tts';

const STORAGE_KEY = 'mastering_english_180_app_v1';
const LEGACY_STORAGE_KEY = 'mastering_english_180_progress_v1';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function isDailyGoalMetForState(state: Pick<
  LearningProgressState,
  'dailyTasks' | 'dailyReviewsDate' | 'dailyReviewsCount' | 'dailyGoalType' | 'dailyGoalMinutes' | 'dailyGoalCards'
>): boolean {
  const todayKey = getTodayDateKey();
  const mins = TIMER_FORMULA_BLOCKS.reduce(
    (sum, blk) => (state.dailyTasks[blk.id] ? sum + blk.minutes : sum),
    0
  );
  const reviews = state.dailyReviewsDate === todayKey ? state.dailyReviewsCount : 0;
  return state.dailyGoalType === 'minutes'
    ? mins >= state.dailyGoalMinutes
    : reviews >= state.dailyGoalCards;
}

function syncTodayGoalDates(
  existingDates: string[],
  goalMetToday: boolean
): string[] {
  const todayKey = getTodayDateKey();
  const set = new Set(existingDates);
  if (goalMetToday) {
    set.add(todayKey);
  } else {
    set.delete(todayKey);
  }
  return Array.from(set).sort();
}

function calculateDailyStreak(goalCompletedDates: string[]): {
  dailyStreak: number;
  streakActiveToday: boolean;
} {
  const set = new Set(goalCompletedDates);
  const todayKey = getTodayDateKey();
  const yesterdayKey = shiftDateKey(todayKey, -1);

  if (set.has(todayKey)) {
    let streak = 0;
    let cursor = todayKey;
    while (set.has(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return { dailyStreak: streak, streakActiveToday: true };
  }

  if (set.has(yesterdayKey)) {
    let streak = 0;
    let cursor = yesterdayKey;
    while (set.has(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return { dailyStreak: streak, streakActiveToday: false };
  }

  return { dailyStreak: 0, streakActiveToday: false };
}

function calcCefrPercent(assessments: Record<string, boolean>): number {
  const checked = Object.values(assessments).filter(Boolean).length;
  return Math.round((checked / ASSESSMENT_ITEMS.length) * 100);
}

const TASK_CATEGORY_MAP: Record<string, { category: keyof StudyCategoryMinutes; minutes: number }> = {
  'task-1': { category: 'vocabulary', minutes: 15 },
  'task-2': { category: 'listening', minutes: 20 },
  'task-3': { category: 'speaking', minutes: 15 },
  'task-4': { category: 'grammar', minutes: 10 },
};

function computeCategoryMinutesFromTasks(
  dailyTasks: Record<string, boolean>
): StudyCategoryMinutes {
  return {
    vocabulary: dailyTasks['task-1'] ? 15 : 0,
    listening: dailyTasks['task-2'] ? 20 : 0,
    speaking: dailyTasks['task-3'] ? 15 : 0,
    grammar: dailyTasks['task-4'] ? 10 : 0,
  };
}

function syncTodayStudyLogs(
  existingLogs: Record<string, StudyCategoryMinutes>,
  dailyTasks: Record<string, boolean>
): Record<string, StudyCategoryMinutes> {
  const todayKey = getTodayDateKey();
  return {
    ...existingLogs,
    [todayKey]: computeCategoryMinutesFromTasks(dailyTasks),
  };
}

function applyTaskDeltaToTodayLogs(
  existingLogs: Record<string, StudyCategoryMinutes>,
  taskId: string,
  deltaMinutes: number
): Record<string, StudyCategoryMinutes> {
  const mapping = TASK_CATEGORY_MAP[taskId];
  if (!mapping || deltaMinutes === 0) return existingLogs;

  const todayKey = getTodayDateKey();
  const prevEntry: StudyCategoryMinutes = existingLogs[todayKey] ?? {
    vocabulary: 0,
    listening: 0,
    speaking: 0,
    grammar: 0,
  };

  return {
    ...existingLogs,
    [todayKey]: {
      ...prevEntry,
      [mapping.category]: Math.max(0, prevEntry[mapping.category] + deltaMinutes),
    },
  };
}

function buildBackupSummary(state: LearningProgressState): BackupSummary {
  const completedDaysCount = Object.values(state.completedDays).filter(Boolean).length;
  const journalsCount = Object.values(state.dailyJournals).filter(
    (txt) => typeof txt === 'string' && txt.trim().length > 0
  ).length;
  const assessmentsChecked = Object.values(state.assessments).filter(Boolean).length;
  const { dailyStreak } = calculateDailyStreak(state.goalCompletedDates);

  return {
    day: state.day,
    completedDaysCount,
    masteryXp: completedDaysCount * 100,
    flashcardsCount: state.flashcards.length,
    journalsCount,
    assessmentsChecked,
    streakCount: dailyStreak,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeBooleanMap(value: unknown): Record<string, boolean> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === true) result[k] = true;
  }
  return result;
}

function sanitizeNumberBooleanMap(value: unknown): Record<number, boolean> {
  if (!isPlainObject(value)) return {};
  const result: Record<number, boolean> = {};
  for (const [k, v] of Object.entries(value)) {
    const num = Number(k);
    if (Number.isInteger(num) && num >= 1 && num <= 180 && v === true) {
      result[num] = true;
    }
  }
  return result;
}

function sanitizeDailyJournals(value: unknown): Record<number, string> {
  if (!isPlainObject(value)) return {};
  const result: Record<number, string> = {};
  for (const [k, v] of Object.entries(value)) {
    const num = Number(k);
    if (Number.isInteger(num) && num >= 1 && num <= 180 && typeof v === 'string') {
      result[num] = v;
    }
  }
  return result;
}

function sanitizeDailyCefrHistory(
  value: unknown,
  fallbackDay: number,
  fallbackPct: number
): Record<number, number> {
  const result: Record<number, number> = {};
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      const num = Number(k);
      if (
        Number.isInteger(num) &&
        num >= 1 &&
        num <= 180 &&
        typeof v === 'number' &&
        Number.isFinite(v)
      ) {
        result[num] = Math.min(100, Math.max(0, Math.round(v)));
      }
    }
  }
  if (Object.keys(result).length === 0) {
    result[fallbackDay] = fallbackPct;
  }
  return result;
}

function sanitizeStudyLogs(
  value: unknown,
  fallbackTasks: Record<string, boolean>
): Record<string, StudyCategoryMinutes> {
  if (!isPlainObject(value)) {
    return syncTodayStudyLogs({}, fallbackTasks);
  }
  const result: Record<string, StudyCategoryMinutes> = {};
  for (const [dateKey, entry] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !isPlainObject(entry)) continue;
    const toNonNeg = (n: unknown) =>
      typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    result[dateKey] = {
      vocabulary: toNonNeg(entry.vocabulary),
      listening: toNonNeg(entry.listening),
      speaking: toNonNeg(entry.speaking),
      grammar: toNonNeg(entry.grammar),
    };
  }
  return result;
}

function sanitizeFlashcardLogs(value: unknown): Record<string, number> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, number> = {};
  for (const [dateKey, count] of Object.entries(value)) {
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(dateKey) &&
      typeof count === 'number' &&
      Number.isFinite(count) &&
      count >= 0
    ) {
      result[dateKey] = Math.round(count);
    }
  }
  return result;
}

function sanitizeFlashcards(value: unknown): SrsFlashcard[] {
  if (!Array.isArray(value)) return createInitialFlashcards();
  const valid: SrsFlashcard[] = [];
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== 'string' || typeof item.phrase !== 'string' || typeof item.meaning !== 'string') {
      continue;
    }
    const phase = item.phase === '2' || item.phase === '3' ? item.phase : '1';
    valid.push({
      id: item.id,
      phrase: item.phrase,
      meaning: item.meaning,
      example: typeof item.example === 'string' ? item.example : item.phrase,
      phase,
      category: typeof item.category === 'string' ? item.category : 'Sentence Mining',
      intervalDays:
        typeof item.intervalDays === 'number' && Number.isFinite(item.intervalDays)
          ? Math.max(0, item.intervalDays)
          : 0,
      easeFactor:
        typeof item.easeFactor === 'number' && Number.isFinite(item.easeFactor)
          ? Math.min(2.8, Math.max(1.3, item.easeFactor))
          : 2.5,
      repetitions:
        typeof item.repetitions === 'number' && Number.isFinite(item.repetitions)
          ? Math.max(0, Math.round(item.repetitions))
          : 0,
      nextReviewAt:
        typeof item.nextReviewAt === 'number' && Number.isFinite(item.nextReviewAt)
          ? item.nextReviewAt
          : Date.now(),
      isCustom: item.isCustom === true ? true : undefined,
    });
  }
  return valid.length > 0 ? valid : createInitialFlashcards();
}

function sanitizeImportedProgressState(raw: Record<string, unknown>): LearningProgressState {
  const todayKey = getTodayDateKey();
  const currentDay =
    typeof raw.day === 'number' && Number.isFinite(raw.day)
      ? Math.min(180, Math.max(1, Math.round(raw.day)))
      : 1;
  const dailyTasks = sanitizeBooleanMap(raw.dailyTasks);
  const completedDays = sanitizeNumberBooleanMap(raw.completedDays);
  const assessments = sanitizeBooleanMap(raw.assessments);
  const pct = calcCefrPercent(assessments);
  const dailyReviewsDate =
    typeof raw.dailyReviewsDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dailyReviewsDate)
      ? raw.dailyReviewsDate
      : todayKey;
  const sameDay = dailyReviewsDate === todayKey;

  return {
    day: currentDay,
    dailyTasks,
    completedDays,
    assessments,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    dailyJournals: sanitizeDailyJournals(raw.dailyJournals),
    flashcards: sanitizeFlashcards(raw.flashcards),
    totalReviewsDone:
      typeof raw.totalReviewsDone === 'number' && Number.isFinite(raw.totalReviewsDone)
        ? Math.max(0, Math.round(raw.totalReviewsDone))
        : 0,
    dailyReviewsCount:
      sameDay && typeof raw.dailyReviewsCount === 'number' && Number.isFinite(raw.dailyReviewsCount)
        ? Math.max(0, Math.round(raw.dailyReviewsCount))
        : 0,
    dailyReviewsDate: todayKey,
    dailyGoalType: raw.dailyGoalType === 'flashcards' ? 'flashcards' : 'minutes',
    dailyGoalMinutes:
      typeof raw.dailyGoalMinutes === 'number' && Number.isFinite(raw.dailyGoalMinutes)
        ? Math.min(240, Math.max(5, Math.round(raw.dailyGoalMinutes)))
        : 60,
    dailyGoalCards:
      typeof raw.dailyGoalCards === 'number' && Number.isFinite(raw.dailyGoalCards)
        ? Math.min(200, Math.max(5, Math.round(raw.dailyGoalCards)))
        : 20,
    goalCompletedDates: Array.isArray(raw.goalCompletedDates)
      ? Array.from(
          new Set(
            raw.goalCompletedDates.filter(
              (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          )
        ).sort()
      : [],
    dailyCefrHistory: sanitizeDailyCefrHistory(raw.dailyCefrHistory, currentDay, pct),
    studyLogsByDate: sanitizeStudyLogs(raw.studyLogsByDate, dailyTasks),
    flashcardLogsByDate: sanitizeFlashcardLogs(raw.flashcardLogsByDate),
    ttsAccent: raw.ttsAccent === 'en-GB' ? 'en-GB' : 'en-US',
    ttsRate:
      typeof raw.ttsRate === 'number' && Number.isFinite(raw.ttsRate)
        ? Math.min(1.5, Math.max(0.5, raw.ttsRate))
        : 0.95,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    lastSavedAt: new Date().toISOString(),
    lastBackupAt:
      typeof raw.lastBackupAt === 'string' && !Number.isNaN(new Date(raw.lastBackupAt).getTime())
        ? raw.lastBackupAt
        : undefined,
  };
}

function createDefaultState(): LearningProgressState {
  return {
    day: 1,
    dailyTasks: {},
    completedDays: {},
    assessments: {},
    notes: '',
    dailyJournals: {},
    flashcards: createInitialFlashcards(),
    totalReviewsDone: 0,
    dailyReviewsCount: 0,
    dailyReviewsDate: getTodayDateKey(),
    dailyGoalType: 'minutes',
    dailyGoalMinutes: 60,
    dailyGoalCards: 20,
    goalCompletedDates: [],
    dailyCefrHistory: { 1: 0 },
    studyLogsByDate: {},
    flashcardLogsByDate: {},
    ttsAccent: 'en-US',
    ttsRate: 0.95,
    theme: 'light',
    lastSavedAt: new Date().toISOString(),
  };
}

function hydrateStateFromStorage(): LearningProgressState {
  if (typeof window === 'undefined') return createDefaultState();
  const todayKey = getTodayDateKey();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LearningProgressState>;
      const fallbackCards = createInitialFlashcards();
      const sameDay = parsed.dailyReviewsDate === todayKey;
      const hydratedAssessments = parsed.assessments ?? {};
      const currentDay = typeof parsed.day === 'number' ? Math.min(180, Math.max(1, parsed.day)) : 1;
      const hydratedHistory = parsed.dailyCefrHistory ?? { [currentDay]: calcCefrPercent(hydratedAssessments) };

      return {
        day: currentDay,
        dailyTasks: parsed.dailyTasks ?? {},
        completedDays: parsed.completedDays ?? {},
        assessments: hydratedAssessments,
        notes: parsed.notes ?? '',
        dailyJournals: parsed.dailyJournals ?? {},
        flashcards: Array.isArray(parsed.flashcards) && parsed.flashcards.length > 0 ? parsed.flashcards : fallbackCards,
        totalReviewsDone: typeof parsed.totalReviewsDone === 'number' ? parsed.totalReviewsDone : 0,
        dailyReviewsCount: sameDay && typeof parsed.dailyReviewsCount === 'number' ? parsed.dailyReviewsCount : 0,
        dailyReviewsDate: todayKey,
        dailyGoalType: parsed.dailyGoalType === 'flashcards' ? 'flashcards' : 'minutes',
        dailyGoalMinutes:
          typeof parsed.dailyGoalMinutes === 'number'
            ? Math.min(240, Math.max(5, parsed.dailyGoalMinutes))
            : 60,
        dailyGoalCards:
          typeof parsed.dailyGoalCards === 'number'
            ? Math.min(200, Math.max(5, parsed.dailyGoalCards))
            : 20,
        goalCompletedDates: Array.isArray(parsed.goalCompletedDates)
          ? parsed.goalCompletedDates.filter((d): d is string => typeof d === 'string')
          : [],
        dailyCefrHistory: hydratedHistory,
        studyLogsByDate:
          parsed.studyLogsByDate && typeof parsed.studyLogsByDate === 'object'
            ? parsed.studyLogsByDate
            : syncTodayStudyLogs({}, parsed.dailyTasks ?? {}),
        flashcardLogsByDate:
          parsed.flashcardLogsByDate && typeof parsed.flashcardLogsByDate === 'object'
            ? parsed.flashcardLogsByDate
            : sameDay && typeof parsed.dailyReviewsCount === 'number' && parsed.dailyReviewsCount > 0
            ? { [todayKey]: parsed.dailyReviewsCount }
            : {},
        ttsAccent: parsed.ttsAccent === 'en-GB' ? 'en-GB' : 'en-US',
        ttsRate: typeof parsed.ttsRate === 'number' ? parsed.ttsRate : 0.95,
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        lastSavedAt: parsed.lastSavedAt ?? new Date().toISOString(),
        lastBackupAt:
          typeof parsed.lastBackupAt === 'string' &&
          !Number.isNaN(new Date(parsed.lastBackupAt).getTime())
            ? parsed.lastBackupAt
            : undefined,
      };
    }

    // Attempt one-time migration from legacy HTML storage key if present
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated = createDefaultState();
      migrated.day = typeof legacy.day === 'number' ? Math.min(180, Math.max(1, legacy.day)) : 1;
      migrated.dailyTasks = legacy.dailyTasks ?? {};
      migrated.completedDays = legacy.completedDays ?? {};
      migrated.assessments = legacy.assessments ?? {};
      migrated.notes = legacy.notes ?? '';
      migrated.dailyJournals = legacy.dailyJournals ?? {};
      migrated.dailyCefrHistory = { [migrated.day]: calcCefrPercent(migrated.assessments) };
      return migrated;
    }
  } catch {
    // Fallback cleanly if storage is unavailable or corrupted
  }

  return createDefaultState();
}

export function useLearningStore() {
  const [state, setState] = useState<LearningProgressState>(hydrateStateFromStorage);
  const [selectedMissionDay, setSelectedMissionDay] = useState<number>(() => state.day || 1);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [saveIndicator, setSaveIndicator] = useState<'saved' | 'saving'>('saved');

  // 60-Minute Formula Timer State (15 - 20 - 15 - 10)
  const [activeBlockIdx, setActiveBlockIdx] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(TIMER_FORMULA_BLOCKS[0].minutes * 60);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [showBreakModal, setShowBreakModal] = useState<boolean>(false);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [pendingBackup, setPendingBackup] = useState<PendingBackupImport | null>(null);

  const saveTimeoutRef = useRef<number | null>(null);
  const lastCelebrationRef = useRef<{ signature: string; at: number }>({
    signature: '',
    at: 0,
  });

  const triggerCelebration = useCallback(
    (payload: Omit<CelebrationEvent, 'id'>, signature: string) => {
      const now = Date.now();
      if (
        lastCelebrationRef.current.signature === signature &&
        now - lastCelebrationRef.current.at < 500
      ) {
        return;
      }
      lastCelebrationRef.current = { signature, at: now };
      const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;
      setCelebration({ id, ...payload });
      playCelebrationSound(payload.kind);
    },
    []
  );

  const dismissCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  // Sync Tailwind .dark class on <html> and PWA theme-color meta tag
  useEffect(() => {
    const isDark = state.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0f172a' : '#0f766e');
    }
  }, [state.theme]);

  const addToast = useCallback((message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Automatic real-time persistence to localStorage
  useEffect(() => {
    setSaveIndicator('saving');
    if (saveTimeoutRef.current) {
      window.clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = window.setTimeout(() => {
      try {
        const payload: LearningProgressState = {
          ...state,
          lastSavedAt: new Date().toISOString(),
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        setSaveIndicator('saved');
      } catch {
        setSaveIndicator('saved');
      }
    }, 180);

    return () => {
      if (saveTimeoutRef.current) {
        window.clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [state]);

  // Countdown tick for 60-Minute Formula Timer
  useEffect(() => {
    if (!isTimerRunning) return;

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);

          const finishedBlock = TIMER_FORMULA_BLOCKS[activeBlockIdx];
          setState((s) => {
            const wasDone = !!s.dailyTasks[finishedBlock.id];
            const prevAllDone = TIMER_FORMULA_BLOCKS.every((blk) => !!s.dailyTasks[blk.id]);
            const prevStreakInfo = calculateDailyStreak(s.goalCompletedDates);

            const nextTasks = {
              ...s.dailyTasks,
              [finishedBlock.id]: true,
            };
            const allBlocksDone = TIMER_FORMULA_BLOCKS.every((blk) => !!nextTasks[blk.id]);
            if (allBlocksDone || finishedBlock.index === TIMER_FORMULA_BLOCKS.length - 1) {
              queueMicrotask(() => setShowBreakModal(true));
            }
            const nextLogs = wasDone
              ? s.studyLogsByDate
              : applyTaskDeltaToTodayLogs(s.studyLogsByDate, finishedBlock.id, finishedBlock.minutes);
            const nextState = {
              ...s,
              dailyTasks: nextTasks,
              studyLogsByDate: nextLogs,
            };
            const nextGoalDates = syncTodayGoalDates(
              s.goalCompletedDates,
              isDailyGoalMetForState(nextState)
            );
            const nextStreakInfo = calculateDailyStreak(nextGoalDates);
            const streakIncreased =
              nextStreakInfo.dailyStreak > prevStreakInfo.dailyStreak ||
              (!prevStreakInfo.streakActiveToday &&
                nextStreakInfo.streakActiveToday &&
                nextStreakInfo.dailyStreak > 0);
            const completedFullSession = !prevAllDone && allBlocksDone;

            if (streakIncreased) {
              queueMicrotask(() =>
                triggerCelebration(
                  {
                    kind: 'streak',
                    title: `Streak Bertambah: ${nextStreakInfo.dailyStreak} Hari!`,
                    subtitle: completedFullSession
                      ? 'Sesi harian 60 menit tuntas · Konsistensi Anda terjaga.'
                      : 'Daily Goal hari ini tercapai · Pertahankan ritme belajar Anda.',
                    streakCount: nextStreakInfo.dailyStreak,
                  },
                  `streak-${nextStreakInfo.dailyStreak}-${getTodayDateKey()}`
                )
              );
            } else if (completedFullSession) {
              queueMicrotask(() =>
                triggerCelebration(
                  {
                    kind: 'session',
                    title: 'Sesi Harian 60 Menit Tuntas!',
                    subtitle: 'Keempat blok belajar hari ini telah selesai dikerjakan.',
                  },
                  `session-blocks-${getTodayDateKey()}`
                )
              );
            } else {
              queueMicrotask(() => playCompletionChime());
            }

            return {
              ...nextState,
              goalCompletedDates: nextGoalDates,
            };
          });
          addToast(`${finishedBlock.shortLabel} (${finishedBlock.minutes} menit) selesai dan otomatis dicentang!`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isTimerRunning, activeBlockIdx, addToast, triggerCelebration]);

  const selectTimerBlock = useCallback((idx: number) => {
    const safeIdx = Math.min(TIMER_FORMULA_BLOCKS.length - 1, Math.max(0, idx));
    setIsTimerRunning(false);
    setActiveBlockIdx(safeIdx);
    setRemainingSeconds(TIMER_FORMULA_BLOCKS[safeIdx].minutes * 60);
  }, []);

  const toggleTimerRunning = useCallback(() => {
    setRemainingSeconds((prev) => {
      if (prev <= 0) {
        return TIMER_FORMULA_BLOCKS[activeBlockIdx].minutes * 60;
      }
      return prev;
    });
    setIsTimerRunning((r) => !r);
  }, [activeBlockIdx]);

  const resetTimerBlock = useCallback(() => {
    setIsTimerRunning(false);
    setRemainingSeconds(TIMER_FORMULA_BLOCKS[activeBlockIdx].minutes * 60);
  }, [activeBlockIdx]);

  const completeCurrentTimerBlockEarly = useCallback(() => {
    setIsTimerRunning(false);
    setRemainingSeconds(0);
    const finishedBlock = TIMER_FORMULA_BLOCKS[activeBlockIdx];
    setState((s) => {
      const wasDone = !!s.dailyTasks[finishedBlock.id];
      const prevAllDone = TIMER_FORMULA_BLOCKS.every((blk) => !!s.dailyTasks[blk.id]);
      const prevStreakInfo = calculateDailyStreak(s.goalCompletedDates);

      const nextTasks = {
        ...s.dailyTasks,
        [finishedBlock.id]: true,
      };
      const allBlocksDone = TIMER_FORMULA_BLOCKS.every((blk) => !!nextTasks[blk.id]);
      if (allBlocksDone) {
        queueMicrotask(() => setShowBreakModal(true));
      }
      const nextLogs = wasDone
        ? s.studyLogsByDate
        : applyTaskDeltaToTodayLogs(s.studyLogsByDate, finishedBlock.id, finishedBlock.minutes);
      const nextState = {
        ...s,
        dailyTasks: nextTasks,
        studyLogsByDate: nextLogs,
      };
      const nextGoalDates = syncTodayGoalDates(
        s.goalCompletedDates,
        isDailyGoalMetForState(nextState)
      );
      const nextStreakInfo = calculateDailyStreak(nextGoalDates);
      const streakIncreased =
        nextStreakInfo.dailyStreak > prevStreakInfo.dailyStreak ||
        (!prevStreakInfo.streakActiveToday &&
          nextStreakInfo.streakActiveToday &&
          nextStreakInfo.dailyStreak > 0);
      const completedFullSession = !prevAllDone && allBlocksDone;

      if (streakIncreased) {
        queueMicrotask(() =>
          triggerCelebration(
            {
              kind: 'streak',
              title: `Streak Bertambah: ${nextStreakInfo.dailyStreak} Hari!`,
              subtitle: completedFullSession
                ? 'Sesi harian 60 menit tuntas · Konsistensi Anda terjaga.'
                : 'Daily Goal hari ini tercapai · Pertahankan ritme belajar Anda.',
              streakCount: nextStreakInfo.dailyStreak,
            },
            `streak-${nextStreakInfo.dailyStreak}-${getTodayDateKey()}`
          )
        );
      } else if (completedFullSession) {
        queueMicrotask(() =>
          triggerCelebration(
            {
              kind: 'session',
              title: 'Sesi Harian 60 Menit Tuntas!',
              subtitle: 'Keempat blok belajar hari ini telah selesai dikerjakan.',
            },
            `session-blocks-${getTodayDateKey()}`
          )
        );
      } else {
        queueMicrotask(() => playCompletionChime());
      }

      return {
        ...nextState,
        goalCompletedDates: nextGoalDates,
      };
    });
    addToast(`${finishedBlock.shortLabel} ditandai selesai pada checklist harian.`);
  }, [activeBlockIdx, addToast, triggerCelebration]);

  const openBreakModal = useCallback(() => {
    setShowBreakModal(true);
  }, []);

  const dismissBreakModal = useCallback(() => {
    setShowBreakModal(false);
  }, []);

  const toggleDailyTask = useCallback(
    (taskId: string, checked: boolean) => {
      setState((s) => {
        const wasDone = !!s.dailyTasks[taskId];
        if (wasDone === checked) return s;

        const prevAllDone = TIMER_FORMULA_BLOCKS.every((blk) => !!s.dailyTasks[blk.id]);
        const prevStreakInfo = calculateDailyStreak(s.goalCompletedDates);

        const nextTasks = { ...s.dailyTasks, [taskId]: checked };
        const allBlocksDone = TIMER_FORMULA_BLOCKS.every((blk) => !!nextTasks[blk.id]);
        const prevMins = TIMER_FORMULA_BLOCKS.reduce(
          (sum, blk) => (s.dailyTasks[blk.id] ? sum + blk.minutes : sum),
          0
        );
        const nextMins = TIMER_FORMULA_BLOCKS.reduce(
          (sum, blk) => (nextTasks[blk.id] ? sum + blk.minutes : sum),
          0
        );
        if (s.dailyGoalType === 'minutes' && prevMins < s.dailyGoalMinutes && nextMins >= s.dailyGoalMinutes) {
          addToast(`Daily Goal tercapai! ${nextMins}/${s.dailyGoalMinutes} menit belajar hari ini.`);
        }
        const taskMinutes = TASK_CATEGORY_MAP[taskId]?.minutes ?? 0;
        const delta = checked ? taskMinutes : -taskMinutes;
        const nextState = {
          ...s,
          dailyTasks: nextTasks,
          studyLogsByDate: applyTaskDeltaToTodayLogs(s.studyLogsByDate, taskId, delta),
        };
        const nextGoalDates = syncTodayGoalDates(
          s.goalCompletedDates,
          isDailyGoalMetForState(nextState)
        );
        const nextStreakInfo = calculateDailyStreak(nextGoalDates);

        if (checked) {
          const streakIncreased =
            nextStreakInfo.dailyStreak > prevStreakInfo.dailyStreak ||
            (!prevStreakInfo.streakActiveToday &&
              nextStreakInfo.streakActiveToday &&
              nextStreakInfo.dailyStreak > 0);
          const completedFullSession = !prevAllDone && allBlocksDone;

          if (streakIncreased) {
            queueMicrotask(() =>
              triggerCelebration(
                {
                  kind: 'streak',
                  title: `Streak Bertambah: ${nextStreakInfo.dailyStreak} Hari!`,
                  subtitle: completedFullSession
                    ? `Sesi harian ${nextMins} menit tuntas · Konsistensi Anda terjaga.`
                    : `Daily Goal ${nextMins}/${s.dailyGoalMinutes} menit tercapai hari ini.`,
                  streakCount: nextStreakInfo.dailyStreak,
                },
                `streak-${nextStreakInfo.dailyStreak}-${getTodayDateKey()}`
              )
            );
          } else if (completedFullSession) {
            queueMicrotask(() =>
              triggerCelebration(
                {
                  kind: 'session',
                  title: 'Sesi Harian 60 Menit Tuntas!',
                  subtitle: 'Keempat blok belajar hari ini telah selesai dicentang.',
                },
                `session-blocks-${getTodayDateKey()}`
              )
            );
          }
        }

        return {
          ...nextState,
          goalCompletedDates: nextGoalDates,
        };
      });
    },
    [addToast, triggerCelebration]
  );

  const toggleMissionComplete = useCallback(
    (day: number) => {
      const weekdayName = DAILY_ARCHETYPES[(day - 1) % 7].weekday;
      setState((s) => {
        const nextCompleted = { ...s.completedDays };
        const isCurrentlyDone = !!nextCompleted[day];
        let nextActiveDay = s.day;
        let nextDailyTasks = s.dailyTasks;

        if (isCurrentlyDone) {
          delete nextCompleted[day];
          addToast(`Status selesai untuk Misi ${weekdayName} (Hari ke-${day}) dibatalkan.`);
        } else {
          nextCompleted[day] = true;
          if (day === s.day && s.day < 180) {
            nextActiveDay = s.day + 1;
            nextDailyTasks = {};
            setSelectedMissionDay(nextActiveDay);
          }
          addToast(`Luar biasa! Misi ${weekdayName} (Hari ke-${day}) tuntas (+100 Mastery XP).`);
          queueMicrotask(() =>
            triggerCelebration(
              {
                kind: 'session',
                title: `Misi Hari ke-${day} Tuntas!`,
                subtitle: `${weekdayName} selesai · +100 Mastery XP berhasil diraih.`,
              },
              `mission-${day}`
            )
          );
        }

        const currentPct = calcCefrPercent(s.assessments);
        return {
          ...s,
          day: nextActiveDay,
          dailyTasks: nextDailyTasks,
          completedDays: nextCompleted,
          dailyCefrHistory: {
            ...s.dailyCefrHistory,
            [day]: currentPct,
            [nextActiveDay]: currentPct,
          },
        };
      });
    },
    [addToast, triggerCelebration]
  );

  const changeActiveDay = useCallback(
    (delta: number) => {
      setState((s) => {
        const nextDay = Math.min(180, Math.max(1, s.day + delta));
        if (nextDay === s.day) return s;

        const nextCompleted = { ...s.completedDays };
        let nextDailyTasks = s.dailyTasks;

        if (delta > 0) {
          const alreadyDone = !!nextCompleted[s.day];
          nextCompleted[s.day] = true;
          nextDailyTasks = {};
          const weekdayName = DAILY_ARCHETYPES[(s.day - 1) % 7].weekday;
          addToast(`Selamat! Misi ${weekdayName} (Hari ke-${s.day}) tuntas & lanjut ke Hari ke-${nextDay}.`);
          if (!alreadyDone) {
            const finishedDay = s.day;
            queueMicrotask(() =>
              triggerCelebration(
                {
                  kind: 'session',
                  title: `Misi Hari ke-${finishedDay} Tuntas!`,
                  subtitle: `Lanjut ke Hari ke-${nextDay} · +100 Mastery XP.`,
                },
                `mission-${finishedDay}`
              )
            );
          }
        }

        setSelectedMissionDay(nextDay);
        const currentPct = calcCefrPercent(s.assessments);
        return {
          ...s,
          day: nextDay,
          dailyTasks: nextDailyTasks,
          completedDays: nextCompleted,
          dailyCefrHistory: {
            ...s.dailyCefrHistory,
            [s.day]: currentPct,
            [nextDay]: currentPct,
          },
        };
      });
    },
    [addToast, triggerCelebration]
  );

  const updateDailyJournal = useCallback((day: number, text: string) => {
    setState((s) => ({
      ...s,
      dailyJournals: {
        ...s.dailyJournals,
        [day]: text,
      },
    }));
  }, []);

  const updateReflectionNotes = useCallback((text: string) => {
    setState((s) => ({
      ...s,
      notes: text,
    }));
  }, []);

  const toggleAssessment = useCallback((id: string, checked: boolean) => {
    setState((s) => {
      const nextAssessments = {
        ...s.assessments,
        [id]: checked,
      };
      const nextPct = calcCefrPercent(nextAssessments);
      return {
        ...s,
        assessments: nextAssessments,
        dailyCefrHistory: {
          ...s.dailyCefrHistory,
          [s.day]: nextPct,
        },
      };
    });
  }, []);

  const setDailyGoal = useCallback(
    (goalType: DailyGoalType, targetValue: number) => {
      const clamped =
        goalType === 'minutes'
          ? Math.min(240, Math.max(5, Math.round(targetValue)))
          : Math.min(200, Math.max(5, Math.round(targetValue)));

      setState((s) => {
        const nextState = {
          ...s,
          dailyGoalType: goalType,
          dailyGoalMinutes: goalType === 'minutes' ? clamped : s.dailyGoalMinutes,
          dailyGoalCards: goalType === 'flashcards' ? clamped : s.dailyGoalCards,
        };
        return {
          ...nextState,
          goalCompletedDates: syncTodayGoalDates(
            s.goalCompletedDates,
            isDailyGoalMetForState(nextState)
          ),
        };
      });
      addToast(
        goalType === 'minutes'
          ? `Daily Goal diatur ke ${clamped} menit belajar/hari.`
          : `Daily Goal diatur ke ${clamped} flashcard/hari.`
      );
    },
    [addToast]
  );

  const reviewFlashcard = useCallback(
    (cardId: string, rating: SrsRating) => {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const todayKey = getTodayDateKey();

      setState((s) => {
        const updatedCards = s.flashcards.map((card) => {
          if (card.id !== cardId) return card;

          let repetitions = card.repetitions;
          let intervalDays = card.intervalDays;
          let easeFactor = card.easeFactor;
          let nextReviewAt = now;

          if (rating === 'again') {
            repetitions = 0;
            intervalDays = 0;
            easeFactor = Math.max(1.3, easeFactor - 0.2);
            // Re-queue in 5 minutes
            nextReviewAt = now + 5 * 60 * 1000;
          } else if (rating === 'hard') {
            repetitions = repetitions + 1;
            intervalDays = intervalDays === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
            easeFactor = Math.max(1.3, easeFactor - 0.15);
            nextReviewAt = now + intervalDays * dayMs;
          } else if (rating === 'good') {
            repetitions = repetitions + 1;
            if (repetitions === 1) intervalDays = 1;
            else if (repetitions === 2) intervalDays = 3;
            else intervalDays = Math.round(intervalDays * easeFactor);
            nextReviewAt = now + intervalDays * dayMs;
          } else {
            // easy
            repetitions = repetitions + 1;
            if (repetitions === 1) intervalDays = 3;
            else if (repetitions === 2) intervalDays = 7;
            else intervalDays = Math.round(intervalDays * easeFactor * 1.3);
            easeFactor = Math.min(2.8, easeFactor + 0.15);
            nextReviewAt = now + intervalDays * dayMs;
          }

          return {
            ...card,
            repetitions,
            intervalDays,
            easeFactor,
            nextReviewAt,
          };
        });

        const prevDailyCount = s.dailyReviewsDate === todayKey ? s.dailyReviewsCount : 0;
        const nextDailyCount = prevDailyCount + 1;

        if (
          s.dailyGoalType === 'flashcards' &&
          prevDailyCount < s.dailyGoalCards &&
          nextDailyCount >= s.dailyGoalCards
        ) {
          addToast(`Daily Goal tercapai! ${nextDailyCount}/${s.dailyGoalCards} flashcard direview hari ini.`);
        }

        const prevStreakInfo = calculateDailyStreak(s.goalCompletedDates);
        const nextState = {
          ...s,
          flashcards: updatedCards,
          totalReviewsDone: s.totalReviewsDone + 1,
          dailyReviewsCount: nextDailyCount,
          dailyReviewsDate: todayKey,
          flashcardLogsByDate: {
            ...s.flashcardLogsByDate,
            [todayKey]: nextDailyCount,
          },
        };
        const nextGoalDates = syncTodayGoalDates(
          s.goalCompletedDates,
          isDailyGoalMetForState(nextState)
        );
        const nextStreakInfo = calculateDailyStreak(nextGoalDates);
        const streakIncreased =
          nextStreakInfo.dailyStreak > prevStreakInfo.dailyStreak ||
          (!prevStreakInfo.streakActiveToday &&
            nextStreakInfo.streakActiveToday &&
            nextStreakInfo.dailyStreak > 0);

        if (streakIncreased) {
          queueMicrotask(() =>
            triggerCelebration(
              {
                kind: 'streak',
                title: `Streak Bertambah: ${nextStreakInfo.dailyStreak} Hari!`,
                subtitle: `Daily Goal ${nextDailyCount}/${s.dailyGoalCards} flashcard tercapai hari ini.`,
                streakCount: nextStreakInfo.dailyStreak,
              },
              `streak-${nextStreakInfo.dailyStreak}-${todayKey}`
            )
          );
        }

        return {
          ...nextState,
          goalCompletedDates: nextGoalDates,
        };
      });
    },
    [addToast, triggerCelebration]
  );

  const addCustomFlashcard = useCallback(
    (payload: { phrase: string; meaning: string; example: string; phase: '1' | '2' | '3'; category: string }) => {
      const cleanPhrase = payload.phrase.trim();
      const cleanMeaning = payload.meaning.trim();
      if (!cleanPhrase || !cleanMeaning) {
        addToast('Isi minimal frasa bahasa Inggris dan artinya terlebih dahulu.');
        return false;
      }

      const newCard: SrsFlashcard = {
        id: `custom-${Date.now()}`,
        phrase: cleanPhrase,
        meaning: cleanMeaning,
        example: payload.example.trim() || cleanPhrase,
        phase: payload.phase,
        category: payload.category.trim() || 'Sentence Mining',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: Date.now(),
        isCustom: true,
      };

      setState((s) => ({
        ...s,
        flashcards: [newCard, ...s.flashcards],
      }));
      addToast(`Kartu SRS "${cleanPhrase}" ditambahkan ke antrean review.`);
      return true;
    },
    [addToast]
  );

  const deleteCustomFlashcard = useCallback(
    (cardId: string) => {
      setState((s) => ({
        ...s,
        flashcards: s.flashcards.filter((c) => c.id !== cardId),
      }));
      addToast('Kartu custom dihapus dari dek SRS.');
    },
    [addToast]
  );

  const setTtsPreferences = useCallback((accent: TtsAccent, rate: number) => {
    setState((s) => ({
      ...s,
      ttsAccent: accent,
      ttsRate: rate,
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((s) => {
      const nextTheme: ThemeMode = s.theme === 'dark' ? 'light' : 'dark';
      return {
        ...s,
        theme: nextTheme,
      };
    });
  }, []);

  const resetAllProgress = useCallback(() => {
    setState((s) => ({
      ...createDefaultState(),
      theme: s.theme,
      ttsAccent: s.ttsAccent,
      ttsRate: s.ttsRate,
    }));
    setSelectedMissionDay(1);
    setIsTimerRunning(false);
    setActiveBlockIdx(0);
    setRemainingSeconds(TIMER_FORMULA_BLOCKS[0].minutes * 60);
    addToast('Seluruh data tracker, misi harian, dan progres SRS telah diatur ulang ke Hari ke-1.');
  }, [addToast]);

  const exportProgressBackup = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
      const nowIso = new Date().toISOString();
      const dateKey = getTodayDateKey();
      const snapshot: LearningProgressState = {
        ...state,
        lastSavedAt: nowIso,
        lastBackupAt: nowIso,
      };
      const envelope: LearningBackupFile = {
        app: 'mastering-english-180',
        schemaVersion: 1,
        exportedAt: nowIso,
        summary: buildBackupSummary(snapshot),
        data: snapshot,
      };

      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mastering-english-180-backup-${dateKey}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1200);

      setState((s) => {
        const updated = { ...s, lastBackupAt: nowIso };
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // Ignore quota issues; debounced save effect will retry
        }
        return updated;
      });
      addToast(
        `Backup JSON berhasil diunduh (mastering-english-180-backup-${dateKey}.json). Simpan di cloud/drive agar aman!`
      );
      return true;
    } catch {
      addToast('Gagal membuat file backup JSON.');
      return false;
    }
  }, [state, addToast]);

  const previewBackupImport = useCallback(
    (rawJson: string, fileName: string): { ok: true } | { ok: false; error: string } => {
      try {
        const parsed = JSON.parse(rawJson) as unknown;
        if (!isPlainObject(parsed)) {
          const msg = 'Format file JSON tidak valid (harus berupa objek data).';
          addToast(msg);
          return { ok: false, error: msg };
        }

        let exportedAt: string | null = null;
        let dataCandidate: Record<string, unknown> | null = null;

        if (
          parsed.app === 'mastering-english-180' &&
          isPlainObject(parsed.data)
        ) {
          exportedAt =
            typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null;
          dataCandidate = parsed.data;
        } else {
          // Allow restoring raw LearningProgressState JSON exports as well
          dataCandidate = parsed;
        }

        const recognizedKeys = [
          'day',
          'completedDays',
          'dailyTasks',
          'flashcards',
          'assessments',
          'dailyJournals',
          'notes',
          'studyLogsByDate',
        ];
        const hasRecognized = recognizedKeys.some((k) => k in dataCandidate!);
        if (!hasRecognized) {
          const msg =
            'File JSON ini tidak berisi data cadangan Mastering English 180.';
          addToast(msg);
          return { ok: false, error: msg };
        }

        const sanitized = sanitizeImportedProgressState(dataCandidate);
        setPendingBackup({
          fileName,
          exportedAt,
          summary: buildBackupSummary(sanitized),
          data: sanitized,
        });
        return { ok: true };
      } catch {
        const msg = 'File JSON rusak atau tidak dapat dibaca.';
        addToast(msg);
        return { ok: false, error: msg };
      }
    },
    [addToast]
  );

  const confirmBackupImport = useCallback(() => {
    if (!pendingBackup) return;
    const restored: LearningProgressState = {
      ...pendingBackup.data,
      lastSavedAt: new Date().toISOString(),
    };
    setState(restored);
    setSelectedMissionDay(restored.day);
    setIsTimerRunning(false);
    setActiveBlockIdx(0);
    setRemainingSeconds(TIMER_FORMULA_BLOCKS[0].minutes * 60);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    } catch {
      // Fallback to debounced save effect
    }

    const s = pendingBackup.summary;
    setPendingBackup(null);
    addToast(
      `Backup berhasil dipulihkan! Hari ke-${s.day} · ${s.completedDaysCount} misi tuntas · ${s.flashcardsCount} kartu SRS.`
    );
  }, [pendingBackup, addToast]);

  const cancelBackupImport = useCallback(() => {
    setPendingBackup(null);
  }, []);

  // Derived metrics
  const completedDaysCount = Object.keys(state.completedDays).length;
  const masteryXp = completedDaysCount * 100;

  const prevProgressRef = useRef<{ days: number; xp: number }>({
    days: completedDaysCount,
    xp: masteryXp,
  });

  useEffect(() => {
    const prev = prevProgressRef.current;
    if (completedDaysCount > prev.days || masteryXp > prev.xp) {
      for (const badge of BADGE_DEFINITIONS) {
        const prevVal = badge.criterionType === 'days' ? prev.days : prev.xp;
        const nextVal = badge.criterionType === 'days' ? completedDaysCount : masteryXp;
        if (prevVal < badge.threshold && nextVal >= badge.threshold) {
          addToast(`Lencana baru terbuka: ${badge.title} (${badge.phaseLabel})!`);
        }
      }
    }
    prevProgressRef.current = { days: completedDaysCount, xp: masteryXp };
  }, [completedDaysCount, masteryXp, addToast]);

  const dailyMinutesCompleted = TIMER_FORMULA_BLOCKS.reduce(
    (sum, blk) => (state.dailyTasks[blk.id] ? sum + blk.minutes : sum),
    0
  );
  const todayReviewsCount =
    state.dailyReviewsDate === getTodayDateKey() ? state.dailyReviewsCount : 0;
  const { dailyStreak, streakActiveToday } = calculateDailyStreak(state.goalCompletedDates);
  const checkedAssessmentCount = Object.values(state.assessments).filter(Boolean).length;
  const cefrPercentage = Math.round((checkedAssessmentCount / ASSESSMENT_ITEMS.length) * 100);

  let cefrLevelLabel = 'A1/A2 Foundation';
  if (checkedAssessmentCount >= 11) cefrLevelLabel = 'B2 Upper-Intermediate';
  else if (checkedAssessmentCount >= 8) cefrLevelLabel = 'B1+ → B2 Transition';
  else if (checkedAssessmentCount >= 5) cefrLevelLabel = 'B1 Functional';
  else if (checkedAssessmentCount >= 3) cefrLevelLabel = 'A2+ Solid';

  const currentBackupSummary = buildBackupSummary(state);
  let daysSinceLastBackup: number | null = null;
  if (state.lastBackupAt) {
    const parsedTime = new Date(state.lastBackupAt).getTime();
    if (!Number.isNaN(parsedTime)) {
      daysSinceLastBackup = Math.max(
        0,
        Math.floor((Date.now() - parsedTime) / (24 * 60 * 60 * 1000))
      );
    }
  }
  const hasMeaningfulProgress =
    completedDaysCount > 0 ||
    dailyMinutesCompleted > 0 ||
    state.totalReviewsDone > 0 ||
    currentBackupSummary.journalsCount > 0 ||
    checkedAssessmentCount > 0;
  const isBackupDue =
    hasMeaningfulProgress &&
    (daysSinceLastBackup === null || daysSinceLastBackup >= 7);

  return {
    state,
    selectedMissionDay,
    setSelectedMissionDay,
    toasts,
    addToast,
    saveIndicator,
    // Timer
    activeBlockIdx,
    remainingSeconds,
    isTimerRunning,
    showBreakModal,
    openBreakModal,
    dismissBreakModal,
    celebration,
    dismissCelebration,
    selectTimerBlock,
    toggleTimerRunning,
    resetTimerBlock,
    completeCurrentTimerBlockEarly,
    // Actions
    toggleDailyTask,
    toggleMissionComplete,
    changeActiveDay,
    updateDailyJournal,
    updateReflectionNotes,
    toggleAssessment,
    setDailyGoal,
    reviewFlashcard,
    addCustomFlashcard,
    deleteCustomFlashcard,
    setTtsPreferences,
    toggleTheme,
    resetAllProgress,
    // Backup Export / Import
    pendingBackup,
    currentBackupSummary,
    daysSinceLastBackup,
    isBackupDue,
    exportProgressBackup,
    previewBackupImport,
    confirmBackupImport,
    cancelBackupImport,
    // Derived metrics
    completedDaysCount,
    masteryXp,
    dailyMinutesCompleted,
    todayReviewsCount,
    dailyStreak,
    streakActiveToday,
    checkedAssessmentCount,
    cefrPercentage,
    cefrLevelLabel,
  };
}
