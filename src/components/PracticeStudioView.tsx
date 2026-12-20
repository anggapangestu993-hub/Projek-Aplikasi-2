import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Maximize2,
  Moon,
  PanelLeft,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Volume2,
  Wind,
} from 'lucide-react';
import { TIMER_FORMULA_BLOCKS } from '../data/curriculum';
import type {
  PhaseNumber,
  SrsFlashcard,
  SrsRating,
  ThemeMode,
  TtsAccent,
} from '../types/learning';
import {
  isSpeechSynthesisSupported,
  speakEnglish,
  stopSpeaking,
} from '../utils/tts';

interface PracticeStudioViewProps {
  // Timer Props
  activeBlockIdx: number;
  remainingSeconds: number;
  isTimerRunning: boolean;
  dailyTasks: Record<string, boolean>;
  onSelectTimerBlock: (idx: number) => void;
  onToggleTimerRunning: () => void;
  onResetTimerBlock: () => void;
  onCompleteBlockEarly: () => void;
  onOpenBreakModal: () => void;
  // Focus Mode Props
  isFocusMode: boolean;
  autoFocusEnabled: boolean;
  onToggleAutoFocus: () => void;
  onEnterFocusMode: () => void;
  onExitFocusMode: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  // SRS & TTS Props
  flashcards: SrsFlashcard[];
  totalReviewsDone: number;
  ttsAccent: TtsAccent;
  ttsRate: number;
  onSetTtsPreferences: (accent: TtsAccent, rate: number) => void;
  onReviewFlashcard: (cardId: string, rating: SrsRating) => void;
  onAddCustomFlashcard: (payload: {
    phrase: string;
    meaning: string;
    example: string;
    phase: PhaseNumber;
    category: string;
  }) => boolean;
  onDeleteCustomFlashcard: (cardId: string) => void;
  onNotify: (msg: string) => void;
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PracticeStudioView({
  activeBlockIdx,
  remainingSeconds,
  isTimerRunning,
  dailyTasks,
  onSelectTimerBlock,
  onToggleTimerRunning,
  onResetTimerBlock,
  onCompleteBlockEarly,
  onOpenBreakModal,
  isFocusMode,
  autoFocusEnabled,
  onToggleAutoFocus,
  onEnterFocusMode,
  onExitFocusMode,
  theme,
  onToggleTheme,
  flashcards,
  totalReviewsDone,
  ttsAccent,
  ttsRate,
  onSetTtsPreferences,
  onReviewFlashcard,
  onAddCustomFlashcard,
  onDeleteCustomFlashcard,
  onNotify,
}: PracticeStudioViewProps) {
  const activeBlock = TIMER_FORMULA_BLOCKS[activeBlockIdx];
  const blockTotalSecs = activeBlock.minutes * 60;
  const elapsedPct = Math.min(
    100,
    Math.max(0, Math.round(((blockTotalSecs - remainingSeconds) / blockTotalSecs) * 100))
  );
  const nextIncompleteBlockIdx = TIMER_FORMULA_BLOCKS.findIndex(
    (blk, idx) => idx !== activeBlockIdx && !dailyTasks[blk.id]
  );

  // Flashcard Deck State
  const [phaseFilter, setPhaseFilter] = useState<'all' | PhaseNumber>('all');
  const [practiceMode, setPracticeMode] = useState<'due' | 'all'>('due');
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [freeIndex, setFreeIndex] = useState<number>(0);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [isSpeakingNow, setIsSpeakingNow] = useState<boolean>(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // New card form state
  const [newPhrase, setNewPhrase] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newPhase, setNewPhase] = useState<PhaseNumber>('1');
  const [newCategory, setNewCategory] = useState('Sentence Mining');

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => {
      window.clearInterval(id);
      stopSpeaking();
    };
  }, []);

  const filteredDeck = useMemo(() => {
    return flashcards.filter((c) => phaseFilter === 'all' || c.phase === phaseFilter);
  }, [flashcards, phaseFilter]);

  const dueCards = useMemo(() => {
    return filteredDeck.filter((c) => c.nextReviewAt <= nowTick);
  }, [filteredDeck, nowTick]);

  const activeQueue = practiceMode === 'due' ? dueCards : filteredDeck;
  const currentCard: SrsFlashcard | null =
    activeQueue.length > 0
      ? activeQueue[practiceMode === 'due' ? 0 : freeIndex % activeQueue.length]
      : null;

  const ttsSupported = isSpeechSynthesisSupported();

  const handleSpeak = (text: string) => {
    speakEnglish(text, {
      accent: ttsAccent,
      rate: ttsRate,
      onStart: () => setIsSpeakingNow(true),
      onEnd: () => setIsSpeakingNow(false),
      onError: (msg) => {
        setIsSpeakingNow(false);
        onNotify(msg);
      },
    });
  };

  const handleRateCard = (rating: SrsRating) => {
    if (!currentCard) return;
    stopSpeaking();
    setIsSpeakingNow(false);
    setIsFlipped(false);
    onReviewFlashcard(currentCard.id, rating);
    setNowTick(Date.now());
    if (practiceMode === 'all') {
      setFreeIndex((i) => i + 1);
    }
  };

  // Keyboard shortcuts for fast SRS review (Space: flip, 1-4: rate, A: speak)
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (!currentCard) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (document.querySelector('[role="dialog"]')) return;

    if (e.code === 'Space') {
      e.preventDefault();
      setIsFlipped((f) => !f);
    } else if (e.key.toLowerCase() === 'a' && ttsSupported) {
      e.preventDefault();
      handleSpeak(currentCard.phrase);
    } else if (isFlipped) {
      if (e.key === '1') {
        e.preventDefault();
        handleRateCard('again');
      } else if (e.key === '2') {
        e.preventDefault();
        handleRateCard('hard');
      } else if (e.key === '3') {
        e.preventDefault();
        handleRateCard('good');
      } else if (e.key === '4') {
        e.preventDefault();
        handleRateCard('easy');
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onAddCustomFlashcard({
      phrase: newPhrase,
      meaning: newMeaning,
      example: newExample,
      phase: newPhase,
      category: newCategory,
    });
    if (ok) {
      setNewPhrase('');
      setNewMeaning('');
      setNewExample('');
      setShowAddForm(false);
      setIsFlipped(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* FOCUS MODE BAR (Visible when Sidebar & Header are hidden) */}
      {isFocusMode && (
        <div className="bg-slate-900 text-white rounded-xl border border-slate-800 dark:border-slate-700 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
            <Maximize2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="font-bold text-white">Focus Mode Aktif</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-slate-300">{activeBlock.shortLabel}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-bold text-teal-300">
              {formatTimer(remainingSeconds)}
            </span>
            <span className="hidden md:inline text-xs text-slate-400 ml-1">
              (Tekan Esc untuk menampilkan navigasi)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-200" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleTimerRunning}
              className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Jeda Timer</span>
            </button>
            <button
              type="button"
              onClick={onExitFocusMode}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span>Tampilkan Sidebar & Header</span>
            </button>
          </div>
        </div>
      )}

      {/* SECTION A: 60-MINUTE FORMULA TIMER (15 - 20 - 15 - 10) */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
              Daily Execution Timer · Formula 15 - 20 - 15 - 10
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Timer Fokus 60 Menit per Blok
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isTimerRunning && !isFocusMode && (
              <button
                type="button"
                onClick={onEnterFocusMode}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-teal-400 dark:text-white" />
                <span>Masuk Focus Mode</span>
              </button>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={autoFocusEnabled}
              onClick={onToggleAutoFocus}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                autoFocusEnabled
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
              title="Sembunyikan sidebar dan header otomatis saat timer berjalan"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>
                Auto Focus Mode: {autoFocusEnabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-stretch">
          {/* Left: Active Digital Clock Stage */}
          <div className="lg:col-span-5 bg-slate-900 dark:bg-slate-950 text-white rounded-xl p-6 flex flex-col justify-between border border-slate-800">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                <span className="font-semibold text-teal-300">
                  {activeBlock.title}
                </span>
                <span className="font-mono tabular-nums">
                  {activeBlock.minutes} Menit
                </span>
              </div>

              {/* Large Tabular Countdown */}
              <div className="py-5 text-center">
                <div className="font-mono tabular-nums text-5xl sm:text-6xl font-bold tracking-tight text-white">
                  {formatTimer(remainingSeconds)}
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
                  {activeBlock.description}
                </p>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-teal-400 transition-all duration-300"
                  style={{ width: `${elapsedPct}%` }}
                />
              </div>
            </div>

            {/* Timer Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-6 pt-5 border-t border-slate-800">
              <button
                type="button"
                onClick={onToggleTimerRunning}
                className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {isTimerRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>
                      {remainingSeconds === 0
                        ? 'Ulangi Blok'
                        : remainingSeconds < blockTotalSecs
                        ? 'Lanjutkan'
                        : 'Mulai Blok'}
                    </span>
                  </>
                )}
              </button>

              {remainingSeconds === 0 && nextIncompleteBlockIdx !== -1 && (
                <button
                  type="button"
                  onClick={() => onSelectTimerBlock(nextIncompleteBlockIdx)}
                  className="px-3.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Blok Berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={onResetTimerBlock}
                className="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={onCompleteBlockEarly}
                className="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Selesai Cepat</span>
              </button>

              <button
                type="button"
                onClick={onOpenBreakModal}
                title="Buka panduan latihan pernapasan 2 menit"
                className="px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Napas 2m</span>
              </button>
            </div>
          </div>

          {/* Right: 4 Selectable Formula Blocks */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {TIMER_FORMULA_BLOCKS.map((blk, idx) => {
              const isSelected = idx === activeBlockIdx;
              const isDone = !!dailyTasks[blk.id];
              return (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => onSelectTimerBlock(idx)}
                  className={`p-4 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-600 dark:border-teal-500'
                      : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono tabular-nums text-xs font-bold text-teal-800 dark:text-teal-300">
                        {blk.minutes} Menit
                      </span>
                      <span
                        className={`text-xs font-semibold flex items-center gap-1 ${
                          isDone
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isDone ? 'Selesai' : 'Belum'}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {blk.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {blk.description}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 pt-1">
                    {isSelected ? 'Sedang aktif di timer' : 'Pilih blok ini →'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION B: INTERACTIVE FLASHCARD SRS + AUDIO TTS */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        {/* Header & TTS Settings */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1">
              Spaced Repetition System (SRS) & Text-to-Speech
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Flashcard Lexical Chunks + Audio Pelafalan
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                {dueCards.length} kartu jatuh tempo
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{filteredDeck.length} total kartu</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{totalReviewsDone} kali review</span>
            </div>
          </div>

          {/* TTS Accent, Speed & Add Card Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onSetTtsPreferences('en-US', ttsRate)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  ttsAccent === 'en-US'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                US English
              </button>
              <button
                type="button"
                onClick={() => onSetTtsPreferences('en-GB', ttsRate)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  ttsAccent === 'en-GB'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                UK English
              </button>
            </div>

            <select
              aria-label="Kecepatan suara TTS"
              value={ttsRate}
              onChange={(e) => onSetTtsPreferences(ttsAccent, parseFloat(e.target.value))}
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value={0.75}>Audio 0.75x (Lambat)</option>
              <option value={0.95}>Audio 0.95x (Normal)</option>
              <option value={1.1}>Audio 1.10x (Cepat)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Kartu</span>
            </button>
          </div>
        </div>

        {/* Optional Add Custom Flashcard Form (Sentence Mining) */}
        {showAddForm && (
          <form
            onSubmit={handleCreateCard}
            className="mt-5 p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sentence Mining · Tambah Frasa Baru ke Dek SRS
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Frasa / Lexical Chunk (Bahasa Inggris) *
                </label>
                <input
                  type="text"
                  required
                  value={newPhrase}
                  onChange={(e) => setNewPhrase(e.target.value)}
                  placeholder="Contoh: On the flip side..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Arti / Fungsi Konteks (Indonesia) *
                </label>
                <input
                  type="text"
                  required
                  value={newMeaning}
                  onChange={(e) => setNewMeaning(e.target.value)}
                  placeholder="Contoh: Di sisi lain / Sebaliknya..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kalimat Contoh Lengkap (Opsional, dibacakan oleh TTS)
                </label>
                <input
                  type="text"
                  value={newExample}
                  onChange={(e) => setNewExample(e.target.value)}
                  placeholder="On the flip side, remote work requires stronger communication."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fase
                  </label>
                  <select
                    value={newPhase}
                    onChange={(e) => setNewPhase(e.target.value as PhaseNumber)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="1">Fase 1 (A1/A2)</option>
                    <option value="2">Fase 2 (B1)</option>
                    <option value="3">Fase 3 (B2)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
              >
                Simpan ke Dek SRS
              </button>
            </div>
          </form>
        )}

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', '1', '2', '3'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPhaseFilter(p);
                  setFreeIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  phaseFilter === p
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p === 'all' ? 'Semua Fase' : `Fase ${p}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setPracticeMode('due');
                setIsFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                practiceMode === 'due'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Antrean Jatuh Tempo ({dueCards.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeMode('all');
                setIsFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                practiceMode === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Latihan Bebas ({filteredDeck.length})
            </button>
          </div>
        </div>

        {/* Active Flashcard Stage */}
        <div className="mt-6">
          {!currentCard ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Semua Kartu Jatuh Tempo Sudah Selesai Direview!
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Otak Anda sudah mengulang seluruh frasa yang dijadwalkan hari ini. Anda dapat berlatih bebas atau menambahkan kartu baru dari Sentence Mining.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode('all');
                    setIsFlipped(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Masuk Mode Latihan Bebas
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Tambah Frasa Baru
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Flashcard Surface */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-6 sm:p-8 min-h-[270px] flex flex-col justify-between">
                {/* Metadata row (unboxed text) */}
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <span className="font-semibold text-teal-800 dark:text-teal-300">
                      Fase {currentCard.phase}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{currentCard.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Interval: {currentCard.intervalDays}h
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentCard.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomFlashcard(currentCard.id)}
                        aria-label="Hapus kartu custom"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!ttsSupported}
                      onClick={() => handleSpeak(currentCard.phrase)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isSpeakingNow
                          ? 'bg-teal-700 dark:bg-teal-600 text-white border-teal-700 dark:border-teal-500'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-teal-600 dark:hover:border-teal-500'
                      } disabled:opacity-40`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Dengar Frasa</span>
                    </button>
                  </div>
                </div>

                {/* Card Center Content */}
                <div
                  onClick={() => setIsFlipped((f) => !f)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsFlipped((f) => !f);
                    }
                  }}
                  className="py-8 text-center cursor-pointer select-none"
                >
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-snug">
                    {currentCard.phrase}
                  </div>

                  {isFlipped ? (
                    <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3 text-left max-w-xl mx-auto">
                      <div>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                          Arti & Makna Kontekstual:
                        </span>
                        <span className="text-base font-bold text-teal-800 dark:text-teal-300">
                          {currentCard.meaning}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3">
                        <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                            Contoh Kalimat:
                          </span>
                          "{currentCard.example}"
                        </div>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleSpeak(currentCard.example);
                          }}
                          aria-label="Putar contoh kalimat TTS"
                          className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-teal-700 dark:text-teal-300 shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-4">
                      Klik kartu atau tekan tombol di bawah untuk melihat arti & contoh kalimat
                    </p>
                  )}
                </div>

                {/* Flip / SRS Grading Controls */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                  {!isFlipped ? (
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="w-full py-3 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                    >
                      Tampilkan Jawaban & Contoh Kalimat
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRateCard('again')}
                        className="py-2.5 px-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-200 text-xs font-bold cursor-pointer"
                      >
                        Ulangi · 5m
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('hard')}
                        className="py-2.5 px-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer"
                      >
                        Sulit ·{' '}
                        {currentCard.intervalDays === 0
                          ? '1h'
                          : `${Math.max(1, Math.round(currentCard.intervalDays * 1.2))}h`}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('good')}
                        className="py-2.5 px-3 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 text-xs font-bold cursor-pointer"
                      >
                        Baik ·{' '}
                        {currentCard.repetitions === 0
                          ? '1h'
                          : currentCard.repetitions === 1
                          ? '3h'
                          : `${Math.max(3, Math.round(currentCard.intervalDays * currentCard.easeFactor))}h`}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('easy')}
                        className="py-2.5 px-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        Mudah ·{' '}
                        {currentCard.repetitions === 0
                          ? '3h'
                          : currentCard.repetitions === 1
                          ? '7h'
                          : `${Math.max(5, Math.round(currentCard.intervalDays * currentCard.easeFactor * 1.3))}h`}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="text-center text-xs text-slate-400 dark:text-slate-500">
                Pintasan keyboard: Spasi balik kartu · 1–4 nilai recall · A putar audio
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
