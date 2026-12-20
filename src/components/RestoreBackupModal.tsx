import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, FileJson, RotateCcw, X } from 'lucide-react';
import type { BackupSummary, PendingBackupImport } from '../types/learning';

interface RestoreBackupModalProps {
  pendingBackup: PendingBackupImport | null;
  currentSummary: BackupSummary;
  onConfirm: () => void;
  onCancel: () => void;
}

function formatBackupDate(iso: string | null): string {
  if (!iso) return 'Tidak diketahui';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Tidak diketahui';
  return dt.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RestoreBackupModal({
  pendingBackup,
  currentSummary,
  onConfirm,
  onCancel,
}: RestoreBackupModalProps) {
  useEffect(() => {
    if (!pendingBackup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingBackup, onCancel]);

  if (!pendingBackup || typeof document === 'undefined') {
    return null;
  }

  const incoming = pendingBackup.summary;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-backup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
              <FileJson className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="restore-backup-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Konfirmasi Pulihkan Backup JSON
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {pendingBackup.fileName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal pulihkan backup"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3.5 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            Memulihkan backup akan <strong>mengganti seluruh data saat ini</strong> dengan isi file cadangan ini. Pastikan Anda sudah menyimpan backup terbaru bila diperlukan.
          </span>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
            <span className="text-slate-500 dark:text-slate-400">Waktu Export</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {formatBackupDate(pendingBackup.exportedAt)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pb-1">
            <span>Data</span>
            <span className="text-right">Saat Ini</span>
            <span className="text-right text-teal-700 dark:text-teal-400">Backup</span>
          </div>

          {(
            [
              {
                label: 'Hari Aktif',
                curr: `Hari ${currentSummary.day}`,
                next: `Hari ${incoming.day}`,
              },
              {
                label: 'Misi Tuntas',
                curr: `${currentSummary.completedDaysCount}/180`,
                next: `${incoming.completedDaysCount}/180`,
              },
              {
                label: 'Mastery XP',
                curr: `${currentSummary.masteryXp}`,
                next: `${incoming.masteryXp}`,
              },
              {
                label: 'Flashcard SRS',
                curr: `${currentSummary.flashcardsCount}`,
                next: `${incoming.flashcardsCount}`,
              },
              {
                label: 'Jurnal Harian',
                curr: `${currentSummary.journalsCount}`,
                next: `${incoming.journalsCount}`,
              },
              {
                label: 'Audit CEFR',
                curr: `${currentSummary.assessmentsChecked}/12`,
                next: `${incoming.assessmentsChecked}/12`,
              },
              {
                label: 'Daily Streak',
                curr: `${currentSummary.streakCount} hr`,
                next: `${incoming.streakCount} hr`,
              },
            ] as const
          ).map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-3 gap-2 items-center text-xs"
            >
              <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
              <span className="font-mono tabular-nums text-right text-slate-500 dark:text-slate-400">
                {row.curr}
              </span>
              <span className="font-mono tabular-nums text-right font-bold text-slate-900 dark:text-slate-100">
                {row.next}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Pulihkan Data Sekarang</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
