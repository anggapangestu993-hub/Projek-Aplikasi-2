import { useMemo, useState } from 'react';
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Lock,
  ShieldCheck,
  Trophy,
  Zap,
} from 'lucide-react';

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  criterionType: 'days' | 'xp';
  threshold: number;
  phaseLabel: string;
  iconKey: 'flame' | 'calendar' | 'compass' | 'zap' | 'shield' | 'award' | 'crown' | 'trophy';
}

export const BADGE_DEFINITIONS: BadgeItem[] = [
  {
    id: 'badge-first-spark',
    title: 'First Spark',
    description: 'Menyelesaikan misi harian pertama dan memulai kebiasaan 60 menit.',
    criterionType: 'days',
    threshold: 1,
    phaseLabel: 'Hari ke-1',
    iconKey: 'flame',
  },
  {
    id: 'badge-habit-builder',
    title: 'Habit Builder',
    description: 'Menuntaskan 7 hari misi harian penuh dari siklus Senin–Minggu.',
    criterionType: 'days',
    threshold: 7,
    phaseLabel: 'Minggu ke-1',
    iconKey: 'calendar',
  },
  {
    id: 'badge-month-one',
    title: 'Month-1 Survivor',
    description: 'Menyelesaikan 30 hari latihan aktif dan mengunci fondasi A2 dasar.',
    criterionType: 'days',
    threshold: 30,
    phaseLabel: 'Bulan 1 · Fase 1',
    iconKey: 'compass',
  },
  {
    id: 'badge-foundation-xp',
    title: 'Foundation Graduate',
    description: 'Mengumpulkan 6.000 Mastery XP dan menuntaskan Fase 1 Fondasi (A2+).',
    criterionType: 'xp',
    threshold: 6000,
    phaseLabel: 'Bulan 2 · 6.000 XP',
    iconKey: 'zap',
  },
  {
    id: 'badge-plateau-breaker',
    title: 'Plateau Breaker',
    description: 'Menembus 90 hari perjalanan dan melewati Month-3 Learning Plateau.',
    criterionType: 'days',
    threshold: 90,
    phaseLabel: 'Bulan 3 · Fase 2',
    iconKey: 'shield',
  },
  {
    id: 'badge-immersionist-xp',
    title: 'B1+ Immersionist',
    description: 'Mencapai 12.000 Mastery XP dengan kemampuan berpikir langsung dalam Inggris.',
    criterionType: 'xp',
    threshold: 12000,
    phaseLabel: 'Bulan 4 · 12.000 XP',
    iconKey: 'award',
  },
  {
    id: 'badge-executive-speaker',
    title: 'Executive Speaker',
    description: 'Menuntaskan 150 hari latihan aktif untuk komunikasi rapat & negosiasi.',
    criterionType: 'days',
    threshold: 150,
    phaseLabel: 'Bulan 5 · Fase 3',
    iconKey: 'crown',
  },
  {
    id: 'badge-b2-master',
    title: 'B2 180-Day Master',
    description: 'Menuntaskan seluruh 180 hari (18.000 Mastery XP) dan meraih kefasihan B2.',
    criterionType: 'xp',
    threshold: 18000,
    phaseLabel: 'Graduasi · Hari 180',
    iconKey: 'trophy',
  },
];

interface BadgesProps {
  masteryXp: number;
  completedDaysCount: number;
}

type BadgeFilter = 'all' | 'unlocked' | 'locked';

function renderBadgeIcon(iconKey: BadgeItem['iconKey'], unlocked: boolean) {
  const cls = `w-5 h-5 ${
    unlocked ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'
  }`;
  switch (iconKey) {
    case 'flame':
      return <Flame className={cls} />;
    case 'calendar':
      return <CalendarCheck className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'award':
      return <Award className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
  }
}

export function Badges({ masteryXp, completedDaysCount }: BadgesProps) {
  const [filter, setFilter] = useState<BadgeFilter>('all');

  const evaluatedBadges = useMemo(() => {
    return BADGE_DEFINITIONS.map((badge) => {
      const currentVal =
        badge.criterionType === 'days' ? completedDaysCount : masteryXp;
      const unlocked = currentVal >= badge.threshold;
      const pct = Math.min(100, Math.round((currentVal / badge.threshold) * 100));
      return {
        ...badge,
        currentVal,
        unlocked,
        pct,
      };
    });
  }, [completedDaysCount, masteryXp]);

  const unlockedCount = evaluatedBadges.filter((b) => b.unlocked).length;
  const lockedCount = evaluatedBadges.length - unlockedCount;
  const nextBadge = evaluatedBadges.find((b) => !b.unlocked) ?? null;

  const visibleBadges = useMemo(() => {
    if (filter === 'unlocked') return evaluatedBadges.filter((b) => b.unlocked);
    if (filter === 'locked') return evaluatedBadges.filter((b) => !b.unlocked);
    return evaluatedBadges;
  }, [evaluatedBadges, filter]);

  return (
    <section
      aria-labelledby="achievements-heading"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
            Achievements · Penghargaan Konsistensi
          </div>
          <h3
            id="achievements-heading"
            className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100"
          >
            Lencana Pencapaian 180 Hari
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
              {unlockedCount} / {evaluatedBadges.length} lencana terbuka
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{completedDaysCount} hari selesai</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{masteryXp.toLocaleString('id-ID')} XP</span>
          </div>
        </div>

        {/* Segmented Filter */}
        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start lg:self-auto">
          {(
            [
              { id: 'all', label: `Semua (${evaluatedBadges.length})` },
              { id: 'unlocked', label: `Terbuka (${unlockedCount})` },
              { id: 'locked', label: `Terkunci (${lockedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-slate-900 dark:bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Next Milestone Banner */}
      {nextBadge ? (
        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Target Lencana Berikutnya · {nextBadge.phaseLabel}
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {nextBadge.title} — {nextBadge.description}
            </div>
          </div>
          <div className="sm:w-56 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                {nextBadge.currentVal.toLocaleString('id-ID')} /{' '}
                {nextBadge.threshold.toLocaleString('id-ID')}{' '}
                {nextBadge.criterionType === 'days' ? 'hari' : 'XP'}
              </span>
              <span className="font-mono tabular-nums font-bold text-teal-700 dark:text-teal-400">
                {nextBadge.pct}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
                style={{ width: `${nextBadge.pct}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
          <Trophy className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>
            Selamat! Seluruh 8 lencana perjalanan 180 hari (18.000 Mastery XP) telah terbuka.
          </span>
        </div>
      )}

      {/* Badges Grid */}
      {visibleBadges.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-800/40">
          {filter === 'unlocked'
            ? 'Belum ada lencana yang terbuka. Selesaikan Misi Hari ke-1 untuk membuka lencana First Spark.'
            : 'Semua lencana sudah berhasil Anda buka!'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleBadges.map((badge) => (
            <article
              key={badge.id}
              className={`rounded-lg border p-4 flex flex-col justify-between gap-3 transition-colors ${
                badge.unlocked
                  ? 'bg-teal-50/40 dark:bg-teal-950/30 border-teal-300 dark:border-teal-700/70'
                  : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                      badge.unlocked
                        ? 'bg-white dark:bg-slate-800 border-teal-200 dark:border-teal-700/60'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {renderBadgeIcon(badge.iconKey, badge.unlocked)}
                  </div>
                  <span
                    className={`text-xs font-semibold flex items-center gap-1 ${
                      badge.unlocked
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {badge.unlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Terbuka</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Terkunci</span>
                      </>
                    )}
                  </span>
                </div>

                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {badge.phaseLabel} ·{' '}
                    <span className="font-mono tabular-nums">
                      {badge.threshold.toLocaleString('id-ID')}{' '}
                      {badge.criterionType === 'days' ? 'hari' : 'XP'}
                    </span>
                  </div>
                  <h4
                    className={`text-sm font-bold mt-0.5 ${
                      badge.unlocked
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {badge.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {badge.description}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/70 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {Math.min(badge.currentVal, badge.threshold).toLocaleString('id-ID')} /{' '}
                    {badge.threshold.toLocaleString('id-ID')}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {badge.pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      badge.unlocked
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-400 dark:bg-slate-500'
                    }`}
                    style={{ width: `${badge.pct}%` }}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
