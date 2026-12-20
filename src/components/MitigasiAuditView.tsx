import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ASSESSMENT_ITEMS,
  DAILY_ARCHETYPES,
  TROUBLESHOOTING_PROTOCOLS,
} from '../data/curriculum';
import type { StudyCategory, StudyCategoryMinutes } from '../types/learning';

interface MitigasiAuditViewProps {
  activeDay: number;
  completedDays: Record<number, boolean>;
  completedDaysCount: number;
  masteryXp: number;
  dailyMinutesCompleted: number;
  assessments: Record<string, boolean>;
  dailyCefrHistory: Record<number, number>;
  studyLogsByDate: Record<string, StudyCategoryMinutes>;
  checkedAssessmentCount: number;
  cefrPercentage: number;
  cefrLevelLabel: string;
  reflectionNotes: string;
  isDark: boolean;
  lastBackupAt?: string;
  daysSinceLastBackup: number | null;
  isBackupDue: boolean;
  flashcardsCount: number;
  journalsCount: number;
  onToggleAssessment: (id: string, checked: boolean) => void;
  onUpdateReflectionNotes: (notes: string) => void;
  onResetAllProgress: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (rawJson: string, fileName: string) => { ok: true } | { ok: false; error: string };
  onNotify: (msg: string) => void;
}

type ChartRange = 'all' | 'p1' | 'p2' | 'p3';

interface CefrChartPoint {
  day: number;
  weekNum: number;
  weekday: string;
  targetCefr: number;
  actualCefr: number | null;
  missionPace: number | null;
  isCompleted: boolean;
}

function getCefrBandFromPct(pct: number): string {
  if (pct >= 90) return 'B2 Mastery';
  if (pct >= 65) return 'B1+ Transisi B2';
  if (pct >= 40) return 'B1 Functional';
  if (pct >= 20) return 'A2+ Solid';
  return 'A1/A2 Foundation';
}

function getTargetCefrForDay(day: number): number {
  // Phase 1 (D1-60): 12% -> 40%
  if (day <= 60) {
    return Math.round(12 + ((day - 1) / 59) * 28);
  }
  // Phase 2 (D61-120): 40% -> 72%
  if (day <= 120) {
    return Math.round(40 + ((day - 60) / 60) * 32);
  }
  // Phase 3 (D121-180): 72% -> 100%
  return Math.round(72 + ((day - 120) / 60) * 28);
}

const SHORT_WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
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

interface CategoryMetaItem {
  key: StudyCategory;
  label: string;
  subtitle: string;
  lightColor: string;
  darkColor: string;
  dotClass: string;
}

const STUDY_CATEGORY_META: readonly CategoryMetaItem[] = [
  {
    key: 'vocabulary',
    label: 'Vocabulary',
    subtitle: 'SRS & Chunks',
    lightColor: '#0f766e',
    darkColor: '#2dd4bf',
    dotClass: 'bg-teal-700 dark:bg-teal-400',
  },
  {
    key: 'listening',
    label: 'Listening',
    subtitle: 'Input & Shadowing',
    lightColor: '#0284c7',
    darkColor: '#38bdf8',
    dotClass: 'bg-sky-600 dark:bg-sky-400',
  },
  {
    key: 'speaking',
    label: 'Speaking',
    subtitle: 'Forced Speaking',
    lightColor: '#d97706',
    darkColor: '#fbbf24',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
  },
  {
    key: 'grammar',
    label: 'Grammar',
    subtitle: 'Active Recall',
    lightColor: '#6366f1',
    darkColor: '#818cf8',
    dotClass: 'bg-indigo-500 dark:bg-indigo-400',
  },
] as const;

interface WeeklyDayPoint {
  dateKey: string;
  axisLabel: string;
  fullDateLabel: string;
  isToday: boolean;
  vocabulary: number;
  listening: number;
  speaking: number;
  grammar: number;
  total: number;
}

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MitigasiAuditView({
  activeDay,
  completedDays,
  completedDaysCount,
  masteryXp,
  dailyMinutesCompleted,
  assessments,
  dailyCefrHistory,
  studyLogsByDate,
  checkedAssessmentCount,
  cefrPercentage,
  cefrLevelLabel,
  reflectionNotes,
  isDark,
  lastBackupAt,
  daysSinceLastBackup,
  isBackupDue,
  flashcardsCount,
  journalsCount,
  onToggleAssessment,
  onUpdateReflectionNotes,
  onResetAllProgress,
  onExportBackup,
  onImportBackupFile,
  onNotify,
}: MitigasiAuditViewProps) {
  const [resetPending, setResetPending] = useState(false);
  const [chartRange, setChartRange] = useState<ChartRange>('all');
  const [importError, setImportError] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!resetPending) return;
    const timer = window.setTimeout(() => setResetPending(false), 4000);
    return () => window.clearTimeout(timer);
  }, [resetPending]);

  const formattedLastBackup = useMemo(() => {
    if (!lastBackupAt) return 'Belum pernah dicadangkan';
    const parsed = new Date(lastBackupAt);
    if (Number.isNaN(parsed.getTime())) return 'Belum pernah dicadangkan';
    return parsed.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [lastBackupAt]);

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    try {
      const rawJson = await file.text();
      const result = onImportBackupFile(rawJson, file.name);
      if (!result.ok) {
        setImportError(result.error);
      }
    } catch {
      const msg = 'Gagal membaca file cadangan. Pastikan file berformat JSON yang valid.';
      setImportError(msg);
      onNotify(msg);
    }
  };

  const fullChartData = useMemo<CefrChartPoint[]>(() => {
    const historyKeys = Object.keys(dailyCefrHistory).map((k) => Number(k));
    const maxCompletedDay = Object.keys(completedDays).reduce(
      (max, k) => Math.max(max, Number(k)),
      0
    );
    const maxTrackedDay = Math.max(activeDay, maxCompletedDay, ...historyKeys, 1);

    // Build sorted anchor points for clean interpolation between recorded CEFR snapshots
    const anchorsMap = new Map<number, number>();
    anchorsMap.set(1, dailyCefrHistory[1] ?? 0);
    for (const k of historyKeys) {
      if (k >= 1 && k <= 180) {
        anchorsMap.set(k, dailyCefrHistory[k]);
      }
    }
    anchorsMap.set(activeDay, cefrPercentage);

    const sortedAnchors = Array.from(anchorsMap.entries()).sort((a, b) => a[0] - b[0]);

    const interpolateActual = (day: number): number => {
      if (anchorsMap.has(day)) return anchorsMap.get(day)!;
      let prev = sortedAnchors[0];
      let next = sortedAnchors[sortedAnchors.length - 1];
      for (let i = 0; i < sortedAnchors.length; i++) {
        if (sortedAnchors[i][0] <= day) prev = sortedAnchors[i];
        if (sortedAnchors[i][0] >= day) {
          next = sortedAnchors[i];
          break;
        }
      }
      if (next[0] === prev[0]) return prev[1];
      const ratio = (day - prev[0]) / (next[0] - prev[0]);
      return Math.round(prev[1] + ratio * (next[1] - prev[1]));
    };

    const points: CefrChartPoint[] = [];
    let cumulativeCompleted = 0;

    for (let d = 1; d <= 180; d++) {
      const isCompleted = !!completedDays[d];
      if (isCompleted) cumulativeCompleted += 1;

      const weekday = DAILY_ARCHETYPES[(d - 1) % 7].weekday;
      const weekNum = Math.min(24, Math.floor((d - 1) / 7) + 1);
      const isWithinTracked = d <= maxTrackedDay;

      points.push({
        day: d,
        weekNum,
        weekday,
        targetCefr: getTargetCefrForDay(d),
        actualCefr: isWithinTracked ? interpolateActual(d) : null,
        missionPace: isWithinTracked
          ? Math.round((cumulativeCompleted / 180) * 100)
          : null,
        isCompleted,
      });
    }

    return points;
  }, [activeDay, completedDays, dailyCefrHistory, cefrPercentage]);

  const visibleChartData = useMemo(() => {
    if (chartRange === 'p1') return fullChartData.slice(0, 60);
    if (chartRange === 'p2') return fullChartData.slice(60, 120);
    if (chartRange === 'p3') return fullChartData.slice(120, 180);
    return fullChartData;
  }, [fullChartData, chartRange]);

  const weeklyStudyData = useMemo(() => {
    const now = new Date();
    const dailySeries: WeeklyDayPoint[] = [];
    const totals: Record<StudyCategory, number> = {
      vocabulary: 0,
      listening: 0,
      speaking: 0,
      grammar: 0,
    };

    for (let offset = -6; offset <= 0; offset++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const dateKey = formatLocalDateKey(dt);
      const entry = studyLogsByDate[dateKey];
      const vocabulary = entry?.vocabulary ?? 0;
      const listening = entry?.listening ?? 0;
      const speaking = entry?.speaking ?? 0;
      const grammar = entry?.grammar ?? 0;
      const total = vocabulary + listening + speaking + grammar;

      totals.vocabulary += vocabulary;
      totals.listening += listening;
      totals.speaking += speaking;
      totals.grammar += grammar;

      const weekdayShort = SHORT_WEEKDAYS_ID[dt.getDay()];
      const dayNum = dt.getDate();
      const monthShort = SHORT_MONTHS_ID[dt.getMonth()];
      const isToday = offset === 0;

      dailySeries.push({
        dateKey,
        axisLabel: isToday ? 'Hari Ini' : weekdayShort,
        fullDateLabel: `${weekdayShort}, ${dayNum} ${monthShort}`,
        isToday,
        vocabulary,
        listening,
        speaking,
        grammar,
        total,
      });
    }

    const totalWeeklyMinutes =
      totals.vocabulary + totals.listening + totals.speaking + totals.grammar;
    const avgDailyMinutes = Math.round(totalWeeklyMinutes / 7);
    const activeDaysInWeek = dailySeries.filter((d) => d.total > 0).length;

    const categoryBreakdown = STUDY_CATEGORY_META.map((cat) => {
      const minutes = totals[cat.key];
      const percent =
        totalWeeklyMinutes > 0 ? Math.round((minutes / totalWeeklyMinutes) * 100) : 0;
      return {
        ...cat,
        minutes,
        percent,
        color: isDark ? cat.darkColor : cat.lightColor,
      };
    });

    const activePieSlices = categoryBreakdown.filter((item) => item.minutes > 0);
    const sortedCategories = [...categoryBreakdown].sort((a, b) => b.minutes - a.minutes);
    const topCategory =
      totalWeeklyMinutes > 0 ? sortedCategories[0] : null;

    return {
      dailySeries,
      categoryBreakdown,
      activePieSlices,
      totalWeeklyMinutes,
      avgDailyMinutes,
      activeDaysInWeek,
      topCategory,
    };
  }, [studyLogsByDate, isDark]);

  const handleCopyReport = async () => {
    const report = [
      `=== LAPORAN PROGRES MASTERING ENGLISH 180 HARI ===`,
      `Hari Aktif: Hari ke-${activeDay} / 180`,
      `Total Misi Tuntas: ${completedDaysCount} / 180 (${masteryXp} Mastery XP)`,
      `Checklist Harian Hari Ini: ${dailyMinutesCompleted} / 60 Menit`,
      `Total Waktu Belajar 7 Hari Terakhir: ${weeklyStudyData.totalWeeklyMinutes} Menit (${weeklyStudyData.activeDaysInWeek}/7 hari aktif)`,
      `Kesiapan Kompetensi CEFR B2: ${cefrPercentage}% (${checkedAssessmentCount}/${ASSESSMENT_ITEMS.length} indikator) — ${cefrLevelLabel}`,
      `Catatan Evaluasi: ${reflectionNotes.trim() || '-'}`,
    ].join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(report);
      } else {
        const ta = document.createElement('textarea');
        ta.value = report;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onNotify('Laporan progres lengkap berhasil disalin ke clipboard.');
    } catch {
      onNotify('Gagal menyalin laporan progres.');
    }
  };

  const handleResetClick = () => {
    if (!resetPending) {
      setResetPending(true);
      onNotify('Klik tombol Reset sekali lagi dalam 4 detik untuk mengatur ulang seluruh data.');
      return;
    }
    setResetPending(false);
    onResetAllProgress();
  };

  return (
    <div className="space-y-8">
      {/* SECTION A: 180-DAY CEFR PROGRESS CHART (RECHARTS) */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
              Analitik Kurva Belajar 180 Hari
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Grafik Kemajuan CEFR Harian (A1/A2 → B2)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Membandingkan skor kesiapan CEFR aktual dan laju misi harian Anda terhadap target kurikulum 180 hari.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start lg:self-auto no-print">
            {(
              [
                { id: 'all', label: '180 Hari' },
                { id: 'p1', label: 'Fase 1 (H1–60)' },
                { id: 'p2', label: 'Fase 2 (H61–120)' },
                { id: 'p3', label: 'Fase 3 (H121–180)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartRange(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  chartRange === tab.id
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Level Saat Ini</div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
              {cefrLevelLabel}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Kesiapan CEFR B2</div>
            <div className="font-mono tabular-nums text-lg font-bold text-teal-700 dark:text-teal-400 mt-0.5">
              {cefrPercentage}%
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Target Hari ke-{activeDay}</div>
            <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {getTargetCefrForDay(activeDay)}%
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Misi Harian Tuntas</div>
            <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {completedDaysCount} / 180
            </div>
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="w-full min-w-0 h-[310px]">
          <ResponsiveContainer width="100%" height={310}>
            <ComposedChart
              data={visibleChartData}
              margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
            >
              <defs>
                <linearGradient id="cefrActualFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={isDark ? '#2dd4bf' : '#0f766e'}
                    stopOpacity={isDark ? 0.28 : 0.22}
                  />
                  <stop
                    offset="95%"
                    stopColor={isDark ? '#2dd4bf' : '#0f766e'}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? '#1e293b' : '#e2e8f0'}
                vertical={false}
              />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: isDark ? '#334155' : '#cbd5e1' }}
                tickFormatter={(val: number) => `H${val}`}
                minTickGap={22}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                width={58}
                tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val: number) => {
                  if (val === 0) return '0% A1';
                  if (val === 25) return '25% A2';
                  if (val === 50) return '50% B1';
                  if (val === 75) return '75% B1+';
                  if (val === 100) return '100% B2';
                  return `${val}%`;
                }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as CefrChartPoint;
                  return (
                    <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-lg border border-slate-700 dark:border-slate-600 px-3.5 py-2.5 text-xs shadow-lg space-y-1.5">
                      <div className="font-bold text-teal-300">
                        {pt.weekday} · Hari ke-{pt.day} (Minggu {pt.weekNum})
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-300">Target Kurikulum:</span>
                        <span className="font-mono tabular-nums font-semibold">
                          {pt.targetCefr}% ({getCefrBandFromPct(pt.targetCefr)})
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-300">Audit CEFR Aktual:</span>
                        <span className="font-mono tabular-nums font-semibold text-teal-300">
                          {pt.actualCefr !== null
                            ? `${pt.actualCefr}% (${getCefrBandFromPct(pt.actualCefr)})`
                            : 'Belum dicapai'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-300">Laju Misi Kumulatif:</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-300">
                          {pt.missionPace !== null ? `${pt.missionPace}%` : '—'}
                        </span>
                      </div>
                      <div className="pt-1 border-t border-slate-700 text-slate-300">
                        Status Hari:{' '}
                        <strong className="text-white">
                          {pt.isCompleted
                            ? 'Misi Selesai ✓'
                            : pt.day === activeDay
                            ? 'Hari Aktif'
                            : 'Terjadwal'}
                        </strong>
                      </div>
                    </div>
                  );
                }}
              />
              {(chartRange === 'all' || chartRange === 'p2') && (
                <ReferenceLine
                  x={90}
                  stroke={isDark ? '#f59e0b' : '#d97706'}
                  strokeDasharray="4 4"
                  label={{
                    value: 'H90 Plateau',
                    position: 'top',
                    fill: isDark ? '#fbbf24' : '#b45309',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
              )}
              <ReferenceLine
                x={activeDay}
                stroke={isDark ? '#e2e8f0' : '#0f172a'}
                strokeDasharray="3 3"
                label={{
                  value: `Aktif H${activeDay}`,
                  position: 'insideTopRight',
                  fill: isDark ? '#f1f5f9' : '#0f172a',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <Line
                type="monotone"
                dataKey="targetCefr"
                name="Target Kurikulum CEFR"
                stroke={isDark ? '#64748b' : '#94a3b8'}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, fill: isDark ? '#94a3b8' : '#64748b' }}
              />
              <Area
                type="monotone"
                dataKey="actualCefr"
                name="Skor Audit CEFR Aktual"
                stroke={isDark ? '#2dd4bf' : '#0f766e'}
                strokeWidth={2.5}
                fill="url(#cefrActualFill)"
                connectNulls={false}
                dot={false}
                activeDot={{
                  r: 5,
                  fill: isDark ? '#2dd4bf' : '#0f766e',
                  stroke: isDark ? '#0f172a' : '#ffffff',
                  strokeWidth: 2,
                }}
              />
              <Line
                type="monotone"
                dataKey="missionPace"
                name="Laju Misi Kumulatif"
                stroke={isDark ? '#34d399' : '#059669'}
                strokeWidth={1.75}
                connectNulls={false}
                dot={false}
                activeDot={{ r: 4, fill: isDark ? '#34d399' : '#059669' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-teal-700 dark:bg-teal-400 inline-block" />
            <span>Skor Audit CEFR Aktual (%)</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-emerald-600 dark:bg-emerald-400 inline-block" />
            <span>Laju Misi Harian Kumulatif (%)</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-slate-400 dark:border-slate-500 inline-block" />
            <span>Target Kurikulum 180 Hari (A1/A2 → B2)</span>
          </span>
        </div>
      </section>

      {/* SECTION B: WEEKLY STUDY TIME DISTRIBUTION BY CATEGORY (RECHARTS) */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
              Analitik Fokus 7 Hari Terakhir
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Distribusi Waktu Belajar per Kategori
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Melacak keseimbangan 4 pilar harian (Vocabulary, Listening, Speaking, Grammar) dari sesi timer &amp; checklist 7 hari terakhir.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg self-start lg:self-auto">
            {weeklyStudyData.dailySeries[0]?.fullDateLabel} – {weeklyStudyData.dailySeries[6]?.fullDateLabel}
          </div>
        </div>

        {/* 4-Card Weekly Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Waktu 7 Hari</div>
            <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {weeklyStudyData.totalWeeklyMinutes} menit
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Rata-rata Harian</div>
            <div className="font-mono tabular-nums text-lg font-bold text-teal-700 dark:text-teal-400 mt-0.5">
              {weeklyStudyData.avgDailyMinutes} mnt/hari
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Kategori Terkuat</div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
              {weeklyStudyData.topCategory
                ? `${weeklyStudyData.topCategory.label} (${weeklyStudyData.topCategory.minutes}m)`
                : 'Belum ada data'}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Hari Aktif (7 Hari)</div>
            <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {weeklyStudyData.activeDaysInWeek} / 7 hari
            </div>
          </div>
        </div>

        {/* Dual Chart Layout: 7-Day Stacked BarChart + Category Donut PieChart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 7-Day Stacked Bar Chart */}
          <div className="lg:col-span-7 min-w-0 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Aktivitas Harian per Kategori (Menit)
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Target 60m/hari
              </span>
            </div>

            <div className="w-full min-w-0 h-[250px]">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={weeklyStudyData.dailySeries}
                  margin={{ top: 10, right: 10, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1e293b' : '#e2e8f0'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: isDark ? '#334155' : '#cbd5e1' }}
                  />
                  <YAxis
                    domain={[0, (dataMax: number) => Math.max(60, dataMax)]}
                    tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val: number) => `${val}m`}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0].payload as WeeklyDayPoint;
                      return (
                        <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-lg border border-slate-700 dark:border-slate-600 px-3.5 py-2.5 text-xs shadow-lg space-y-1.5 min-w-[180px]">
                          <div className="font-bold text-teal-300">
                            {pt.fullDateLabel} {pt.isToday ? '(Hari Ini)' : ''}
                          </div>
                          {STUDY_CATEGORY_META.map((cat) => (
                            <div key={cat.key} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-slate-300">
                                <span
                                  className="w-2 h-2 rounded-full inline-block"
                                  style={{ backgroundColor: isDark ? cat.darkColor : cat.lightColor }}
                                />
                                <span>{cat.label}</span>
                              </span>
                              <span className="font-mono tabular-nums font-semibold">
                                {pt[cat.key]}m
                              </span>
                            </div>
                          ))}
                          <div className="pt-1 border-t border-slate-700 flex items-center justify-between gap-4">
                            <span className="text-slate-300">Total Hari:</span>
                            <span className="font-mono tabular-nums font-bold text-white">
                              {pt.total} menit
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="vocabulary"
                    stackId="study"
                    name="Vocabulary"
                    fill={isDark ? '#2dd4bf' : '#0f766e'}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="listening"
                    stackId="study"
                    name="Listening"
                    fill={isDark ? '#38bdf8' : '#0284c7'}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="speaking"
                    stackId="study"
                    name="Speaking"
                    fill={isDark ? '#fbbf24' : '#d97706'}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={34}
                  />
                  <Bar
                    dataKey="grammar"
                    stackId="study"
                    name="Grammar"
                    fill={isDark ? '#818cf8' : '#6366f1'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Weekly Category Proportion Donut Chart & Breakdown */}
          <div className="lg:col-span-5 min-w-0 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Proporsi Kategori (Minggu Ini)
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                4 Blok Belajar
              </span>
            </div>

            <div className="relative w-full min-w-0 h-[176px] flex items-center justify-center">
              {weeklyStudyData.totalWeeklyMinutes > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={176}>
                    <PieChart>
                      <Pie
                        data={weeklyStudyData.activePieSlices}
                        dataKey="minutes"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={weeklyStudyData.activePieSlices.length > 1 ? 3 : 0}
                        stroke="none"
                      >
                        {weeklyStudyData.activePieSlices.map((slice) => (
                          <Cell key={slice.key} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const item = payload[0].payload as (typeof weeklyStudyData.categoryBreakdown)[number];
                          return (
                            <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-lg border border-slate-700 dark:border-slate-600 px-3 py-2 text-xs shadow-lg">
                              <div className="font-bold">{item.label}</div>
                              <div className="font-mono tabular-nums text-teal-300 mt-0.5">
                                {item.minutes} menit ({item.percent}%)
                              </div>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="font-mono tabular-nums text-xl font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                      {weeklyStudyData.totalWeeklyMinutes}m
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      7 Hari
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center gap-2">
                  <div className="w-[132px] h-[132px] rounded-full border-[14px] border-slate-200 dark:border-slate-700/70 flex flex-col items-center justify-center">
                    <span className="font-mono tabular-nums text-lg font-extrabold text-slate-700 dark:text-slate-200 leading-none">
                      0m
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Belum ada sesi
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[220px]">
                    Centang blok harian atau selesaikan timer untuk melihat distribusi kategori.
                  </p>
                </div>
              )}
            </div>

            {/* Category Breakdown Legend Rows */}
            <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
              {weeklyStudyData.categoryBreakdown.map((cat) => (
                <div
                  key={cat.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${cat.dotClass}`} />
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {cat.label}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 truncate hidden sm:inline">
                      · {cat.subtitle}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    {cat.minutes}m{' '}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      ({cat.percent}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C: CEFR B2 Competency Self-Assessment & Reflection */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
              Lembar Monitoring & Evaluasi Kompetensi
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Audit Kompetensi Fungsional (A1/A2 → B2 CEFR)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Setiap centang langsung memperbarui grafik kemajuan CEFR di atas dan tersimpan otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleCopyReport}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Laporan Progres</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleResetClick}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                resetPending
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{resetPending ? 'Klik Lagi = Konfirmasi' : 'Reset Data'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
          {/* Left: 12 CEFR Checkpoints */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Indikator Kemampuan Nyata ({checkedAssessmentCount} / {ASSESSMENT_ITEMS.length})
              </div>
              <div className="font-mono tabular-nums text-xs font-bold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-3 py-1 rounded-md">
                {cefrLevelLabel} ({cefrPercentage}%)
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
                style={{ width: `${cefrPercentage}%` }}
              />
            </div>

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {ASSESSMENT_ITEMS.map((item) => {
                const checked = !!assessments[item.id];
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-teal-50/40 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700'
                        : 'bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => onToggleAssessment(item.id, e.target.checked)}
                      className="mt-1 w-4 h-4 accent-teal-700 dark:accent-teal-500 rounded cursor-pointer"
                    />
                    <div className="text-xs sm:text-sm">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-0.5">
                        {item.phase}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 leading-relaxed">
                        {item.text}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Weekly Reflection Journal */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-5 border border-slate-200 dark:border-slate-800 space-y-3 flex-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="reflection-notes"
                  className="text-sm font-bold text-slate-900 dark:text-slate-100"
                >
                  Catatan Evaluasi Diri & Hambatan Mingguan
                </label>
                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  Auto-Save
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Catat pola kesalahan yang sering muncul, perubahan minat materi (Narrow Immersion), atau hasil perbandingan rekaman suara Anda dari minggu ke minggu.
              </p>
              <textarea
                id="reflection-notes"
                rows={9}
                value={reflectionNotes}
                onChange={(e) => onUpdateReflectionNotes(e.target.value)}
                placeholder="Contoh: Minggu ke-10 mulai merasa bosan dengan podcast berita, ganti ke topik teknologi & bisnis..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B2: Weekly JSON Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <FileJson className="w-4 h-4 shrink-0" />
              <span>Cadangan &amp; Pemulihan Data (JSON)</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Amankan Catatan 180 Hari dengan Cadangan Mingguan
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Seluruh progres, flashcard SRS, jurnal harian, log belajar, dan audit CEFR tersimpan di penyimpanan lokal perangkat. Unduh file JSON sekali seminggu agar catatan Anda aman dari hapus cache, pembaruan browser, atau saat pindah perangkat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <input
              ref={backupFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileChange}
              className="sr-only"
              aria-label="Pilih file cadangan JSON"
            />
            <button
              type="button"
              onClick={() => {
                setImportError(null);
                onExportBackup();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export Backup (.JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Import / Pulihkan (.JSON)</span>
            </button>
          </div>
        </div>

        {/* Status Summary Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-2.5 text-xs">
            {isBackupDue ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p
                className={`font-semibold ${
                  isBackupDue
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {isBackupDue
                  ? daysSinceLastBackup === null
                    ? 'Pengingat Mingguan: Anda belum pernah mengunduh cadangan JSON.'
                    : `Pengingat Mingguan: Sudah ${daysSinceLastBackup} hari sejak cadangan terakhir.`
                  : daysSinceLastBackup === 0
                  ? 'Cadangan terbaru sudah dibuat hari ini.'
                  : `Cadangan terbaru berumur ${daysSinceLastBackup} hari (aman untuk minggu ini).`}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Terakhir dicadangkan:{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                  {formattedLastBackup}
                </span>
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {completedDaysCount} hari tuntas · {flashcardsCount} flashcard · {journalsCount} jurnal · {checkedAssessmentCount}/{ASSESSMENT_ITEMS.length} CEFR
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span>{importError}</span>
          </div>
        )}
      </section>

      {/* SECTION C: Psychological Troubleshooting Protocols */}
      <section className="space-y-5">
        <div>
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
            Psychological Troubleshooting
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            Protokol Mitigasi Gangguan Motivasi & Month-3 Plateau
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
            Sistem pertahanan psikologis berbasis sains perilaku untuk mencegah berhenti di tengah jalan, menurunkan kecemasan bicara, dan memotong kebiasaan menerjemahkan di kepala.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {TROUBLESHOOTING_PROTOCOLS.map((item) => {
            const toneColor =
              item.tone === 'amber'
                ? 'text-amber-700 dark:text-amber-400'
                : item.tone === 'rose'
                ? 'text-rose-700 dark:text-rose-400'
                : item.tone === 'sky'
                ? 'text-sky-700 dark:text-sky-400'
                : 'text-indigo-700 dark:text-indigo-400';

            return (
              <article
                key={item.title}
                className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <div>
                  <div className={`text-xs font-bold mb-1 ${toneColor}`}>
                    {item.badge}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </h3>
                </div>

                <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <p>
                    <strong className="text-slate-900 dark:text-slate-100">Gejala:</strong> {item.symptom}
                  </p>
                  <p>
                    <strong className="text-slate-900 dark:text-slate-100">Akar Kognitif:</strong> {item.cause}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Protokol Intervensi Segera
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                    {item.protocol.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
