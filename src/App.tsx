/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { EbookToolkitView } from './components/EbookToolkitView';
import { MisiHarianView } from './components/MisiHarianView';
import { MitigasiAuditView } from './components/MitigasiAuditView';
import { PracticeStudioView } from './components/PracticeStudioView';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { RoadmapKpiView } from './components/RoadmapKpiView';
import { Sidebar } from './components/Sidebar';
import { TakeABreakModal } from './components/TakeABreakModal';
import { TopBar } from './components/TopBar';
import { useLearningStore } from './hooks/useLearningStore';
import type { ModuleTab } from './types/learning';

const VALID_TABS: ModuleTab[] = ['missions', 'practice', 'roadmap', 'ebook', 'audit'];

function getInitialTabFromUrl(): ModuleTab {
  if (typeof window === 'undefined') return 'missions';
  const param = new URLSearchParams(window.location.search).get('tab');
  return param && VALID_TABS.includes(param as ModuleTab)
    ? (param as ModuleTab)
    : 'missions';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ModuleTab>(getInitialTabFromUrl);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [autoFocusEnabled, setAutoFocusEnabled] = useState(true);
  const [manualExitFocus, setManualExitFocus] = useState(false);

  const store = useLearningStore();

  const isFocusMode =
    activeTab === 'practice' &&
    store.isTimerRunning &&
    autoFocusEnabled &&
    !manualExitFocus;

  useEffect(() => {
    if (!isFocusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setManualExitFocus(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFocusMode]);

  const [dueTick, setDueTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setDueTick(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dueCardsCount = useMemo(() => {
    return store.state.flashcards.filter((c) => c.nextReviewAt <= dueTick).length;
  }, [store.state.flashcards, dueTick]);

  const handleOpenTimerForBlock = (blockIndex: number) => {
    store.selectTimerBlock(blockIndex);
    setManualExitFocus(false);
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickOpenTimer = () => {
    setManualExitFocus(false);
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTimerRunning = () => {
    if (!store.isTimerRunning) {
      setManualExitFocus(false);
    }
    store.toggleTimerRunning();
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      {/* Sidebar Navigation (hidden in Focus Mode) */}
      {!isFocusMode && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          completedDaysCount={store.completedDaysCount}
          dailyMinutesCompleted={store.dailyMinutesCompleted}
          todayReviewsCount={store.todayReviewsCount}
          dailyGoalType={store.state.dailyGoalType}
          dailyGoalMinutes={store.state.dailyGoalMinutes}
          dailyGoalCards={store.state.dailyGoalCards}
          onSetDailyGoal={store.setDailyGoal}
          dueCardsCount={dueCardsCount}
          cefrPercentage={store.cefrPercentage}
          saveIndicator={store.saveIndicator}
          daysSinceLastBackup={store.daysSinceLastBackup}
          isBackupDue={store.isBackupDue}
          onExportBackup={store.exportProgressBackup}
          onImportBackupFile={store.previewBackupImport}
          onNotify={store.addToast}
        />
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {!isFocusMode && (
          <TopBar
            activeTab={activeTab}
            activeDay={store.state.day}
            masteryXp={store.masteryXp}
            dailyStreak={store.dailyStreak}
            streakActiveToday={store.streakActiveToday}
            streakBumpKey={
              store.celebration?.kind === 'streak' ? store.celebration.id : null
            }
            isTimerRunning={store.isTimerRunning}
            remainingSeconds={store.remainingSeconds}
            theme={store.state.theme}
            onToggleTheme={store.toggleTheme}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onQuickOpenTimer={handleQuickOpenTimer}
            onNotify={store.addToast}
          />
        )}

        <main
          className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 ${
            isFocusMode ? 'max-w-5xl py-6 sm:py-10' : 'max-w-6xl py-6 sm:py-8'
          }`}
        >
          {activeTab === 'missions' && (
            <MisiHarianView
              activeDay={store.state.day}
              selectedMissionDay={store.selectedMissionDay}
              onSelectMissionDay={store.setSelectedMissionDay}
              completedDays={store.state.completedDays}
              dailyTasks={store.state.dailyTasks}
              dailyJournals={store.state.dailyJournals}
              dailyMinutesCompleted={store.dailyMinutesCompleted}
              completedDaysCount={store.completedDaysCount}
              masteryXp={store.masteryXp}
              studyLogsByDate={store.state.studyLogsByDate}
              flashcardLogsByDate={store.state.flashcardLogsByDate}
              goalCompletedDates={store.state.goalCompletedDates}
              ttsAccent={store.state.ttsAccent}
              ttsRate={store.state.ttsRate}
              onToggleDailyTask={store.toggleDailyTask}
              onToggleMissionComplete={store.toggleMissionComplete}
              onChangeActiveDay={store.changeActiveDay}
              onUpdateDailyJournal={store.updateDailyJournal}
              onOpenTimerForBlock={handleOpenTimerForBlock}
              onNotify={store.addToast}
            />
          )}

          {activeTab === 'practice' && (
            <PracticeStudioView
              activeBlockIdx={store.activeBlockIdx}
              remainingSeconds={store.remainingSeconds}
              isTimerRunning={store.isTimerRunning}
              dailyTasks={store.state.dailyTasks}
              onSelectTimerBlock={store.selectTimerBlock}
              onToggleTimerRunning={handleToggleTimerRunning}
              onResetTimerBlock={store.resetTimerBlock}
              onCompleteBlockEarly={store.completeCurrentTimerBlockEarly}
              onOpenBreakModal={store.openBreakModal}
              isFocusMode={isFocusMode}
              autoFocusEnabled={autoFocusEnabled}
              onToggleAutoFocus={() => {
                setAutoFocusEnabled((prev) => !prev);
                setManualExitFocus(false);
              }}
              onEnterFocusMode={() => {
                setAutoFocusEnabled(true);
                setManualExitFocus(false);
              }}
              onExitFocusMode={() => setManualExitFocus(true)}
              theme={store.state.theme}
              onToggleTheme={store.toggleTheme}
              flashcards={store.state.flashcards}
              totalReviewsDone={store.state.totalReviewsDone}
              ttsAccent={store.state.ttsAccent}
              ttsRate={store.state.ttsRate}
              onSetTtsPreferences={store.setTtsPreferences}
              onReviewFlashcard={store.reviewFlashcard}
              onAddCustomFlashcard={store.addCustomFlashcard}
              onDeleteCustomFlashcard={store.deleteCustomFlashcard}
              onNotify={store.addToast}
            />
          )}

          {activeTab === 'roadmap' && <RoadmapKpiView />}

          {activeTab === 'ebook' && <EbookToolkitView />}

          {activeTab === 'audit' && (
            <MitigasiAuditView
              activeDay={store.state.day}
              completedDays={store.state.completedDays}
              completedDaysCount={store.completedDaysCount}
              masteryXp={store.masteryXp}
              dailyMinutesCompleted={store.dailyMinutesCompleted}
              assessments={store.state.assessments}
              dailyCefrHistory={store.state.dailyCefrHistory}
              studyLogsByDate={store.state.studyLogsByDate}
              checkedAssessmentCount={store.checkedAssessmentCount}
              cefrPercentage={store.cefrPercentage}
              cefrLevelLabel={store.cefrLevelLabel}
              reflectionNotes={store.state.notes}
              isDark={store.state.theme === 'dark'}
              lastBackupAt={store.state.lastBackupAt}
              daysSinceLastBackup={store.daysSinceLastBackup}
              isBackupDue={store.isBackupDue}
              flashcardsCount={store.currentBackupSummary.flashcardsCount}
              journalsCount={store.currentBackupSummary.journalsCount}
              onToggleAssessment={store.toggleAssessment}
              onUpdateReflectionNotes={store.updateReflectionNotes}
              onResetAllProgress={store.resetAllProgress}
              onExportBackup={store.exportProgressBackup}
              onImportBackupFile={store.previewBackupImport}
              onNotify={store.addToast}
            />
          )}
        </main>

        {!isFocusMode && (
          <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 sm:px-6 lg:px-8 text-xs text-slate-500 dark:text-slate-400 no-print">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Mastering English: Panduan Strategis 180 Hari (A1/A2 → B2)
              </span>
              <span>
                Habit Stacking · Spaced Repetition (SRS) · Audio TTS · Active Recall
              </span>
            </div>
          </footer>
        )}
      </div>

      {/* Take a Break Modal (auto-triggered when 60-minute timer session completes) */}
      <TakeABreakModal
        isOpen={store.showBreakModal}
        completedMinutes={store.dailyMinutesCompleted}
        onClose={store.dismissBreakModal}
      />

      {/* Celebration Animation Overlay (daily session & streak milestones) */}
      <CelebrationOverlay
        celebration={store.celebration}
        isFocusMode={isFocusMode}
        onDismiss={store.dismissCelebration}
      />

      {/* Restore JSON Backup Confirmation Modal */}
      <RestoreBackupModal
        pendingBackup={store.pendingBackup}
        currentSummary={store.currentBackupSummary}
        onConfirm={store.confirmBackupImport}
        onCancel={store.cancelBackupImport}
      />

      {/* Non-blocking Toast Container */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm no-print"
      >
        {store.toasts.map((toast) => (
          <div
            key={toast.id}
            className="bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium px-4 py-3 rounded-lg border border-slate-700 dark:border-slate-600 shadow-lg pointer-events-auto"
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
