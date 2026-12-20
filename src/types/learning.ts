export type ModuleTab =
  | 'missions'
  | 'practice'
  | 'roadmap'
  | 'ebook'
  | 'audit';

export type PhaseNumber = '1' | '2' | '3';

export interface EbookChapter {
  num: string;
  part: '1' | '2' | '3' | '4';
  partLabel: string;
  title: string;
  summary: string;
  keyTakeaway: string;
}

export interface RoadmapWeek {
  week: string;
  weekNum: number;
  phase: PhaseNumber;
  phaseName: string;
  theme: string;
  input: string;
  output: string;
  milestone: string;
}

export interface MonthlyKPI {
  month: string;
  level: string;
  vocab: string;
  listening: string;
  speaking: string;
  habit: string;
}

export interface ResourceTool {
  name: string;
  category: 'srs' | 'listening' | 'speaking' | 'reading';
  catLabel: string;
  cost: string;
  role: string;
  strategy: string;
  url?: string;
}

export interface TroubleshootingProtocol {
  badge: string;
  tone: 'amber' | 'rose' | 'sky' | 'indigo';
  title: string;
  symptom: string;
  cause: string;
  protocol: string[];
}

export interface AssessmentItem {
  id: string;
  phase: string;
  text: string;
}

export interface DailyArchetype {
  dayNum: number;
  weekday: string;
  energyTag: string;
  label: string;
  focusTag: string;
  titlePrefix: string;
  b1Action: string;
  b2Action: string;
  b3Action: string;
  b4Action: string;
  speakingPrompt: string;
  starterChunk: string;
}

export interface MissionBlock {
  id: 'task-1' | 'task-2' | 'task-3' | 'task-4';
  time: string;
  minutes: number;
  name: string;
  desc: string;
  tone: 'teal' | 'sky' | 'amber' | 'rose';
}

export interface DailyMissionData {
  day: number;
  weekday: string;
  energyTag: string;
  weekLabel: string;
  phaseName: string;
  phaseNum: PhaseNumber;
  theme: string;
  milestone: string;
  archetypeLabel: string;
  focusTag: string;
  missionTitle: string;
  blocks: MissionBlock[];
  speakingPrompt: string;
  starterChunk: string;
  aiTutorPrompt: string;
}

export interface SrsFlashcard {
  id: string;
  phrase: string;
  meaning: string;
  example: string;
  phase: PhaseNumber;
  category: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number;
  isCustom?: boolean;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export type TtsAccent = 'en-US' | 'en-GB';

export type DailyGoalType = 'minutes' | 'flashcards';

export type ThemeMode = 'light' | 'dark';

export type StudyCategory = 'vocabulary' | 'listening' | 'speaking' | 'grammar';

export interface StudyCategoryMinutes {
  vocabulary: number;
  listening: number;
  speaking: number;
  grammar: number;
}

export interface TimerFormulaBlock {
  id: 'task-1' | 'task-2' | 'task-3' | 'task-4';
  index: number;
  title: string;
  shortLabel: string;
  minutes: number;
  description: string;
  accentTone: 'teal' | 'sky' | 'amber' | 'rose';
}

export interface LearningProgressState {
  day: number;
  dailyTasks: Record<string, boolean>;
  completedDays: Record<number, boolean>;
  assessments: Record<string, boolean>;
  notes: string;
  dailyJournals: Record<number, string>;
  flashcards: SrsFlashcard[];
  totalReviewsDone: number;
  dailyReviewsCount: number;
  dailyReviewsDate: string;
  dailyGoalType: DailyGoalType;
  dailyGoalMinutes: number;
  dailyGoalCards: number;
  goalCompletedDates: string[];
  dailyCefrHistory: Record<number, number>;
  studyLogsByDate: Record<string, StudyCategoryMinutes>;
  flashcardLogsByDate: Record<string, number>;
  ttsAccent: TtsAccent;
  ttsRate: number;
  theme: ThemeMode;
  lastSavedAt: string;
  lastBackupAt?: string;
}

export interface ToastItem {
  id: string;
  message: string;
}

export type CelebrationKind = 'session' | 'streak';

export interface CelebrationEvent {
  id: string;
  kind: CelebrationKind;
  title: string;
  subtitle: string;
  streakCount?: number;
}

export interface BackupSummary {
  day: number;
  completedDaysCount: number;
  masteryXp: number;
  flashcardsCount: number;
  journalsCount: number;
  assessmentsChecked: number;
  streakCount: number;
}

export interface LearningBackupFile {
  app: 'mastering-english-180';
  schemaVersion: 1;
  exportedAt: string;
  summary: BackupSummary;
  data: LearningProgressState;
}

export interface PendingBackupImport {
  fileName: string;
  exportedAt: string | null;
  summary: BackupSummary;
  data: LearningProgressState;
}
