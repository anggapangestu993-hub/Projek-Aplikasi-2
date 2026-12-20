import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { MONTHLY_KPIS, ROADMAP_WEEKS } from '../data/curriculum';
import type { PhaseNumber } from '../types/learning';

export function RoadmapKpiView() {
  const [phaseFilter, setPhaseFilter] = useState<'all' | PhaseNumber>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredWeeks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return ROADMAP_WEEKS.filter((w) => {
      const matchPhase = phaseFilter === 'all' || w.phase === phaseFilter;
      const matchSearch =
        !q ||
        w.week.toLowerCase().includes(q) ||
        w.theme.toLowerCase().includes(q) ||
        w.input.toLowerCase().includes(q) ||
        w.output.toLowerCase().includes(q) ||
        w.milestone.toLowerCase().includes(q);
      return matchPhase && matchSearch;
    });
  }, [phaseFilter, searchQuery]);

  return (
    <div className="space-y-8">
      {/* 24-Week Roadmap Section */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
              Kurikulum Operasional 24 Minggu
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Peta Jalan Belajar Minggu demi Minggu (Minggu 1–24)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              Setiap minggu memadukan rutinitas Input & Immersion (35 menit) dengan Drill Output & Active Recall (25 menit) menuju target CEFR B2.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari topik atau minggu..."
                aria-label="Cari minggu atau topik roadmap"
                className="pl-9 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600 w-full sm:w-56"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: '24 Minggu' },
                  { id: '1', label: 'Fase 1 (W1–8)' },
                  { id: '2', label: 'Fase 2 (W9–16)' },
                  { id: '3', label: 'Fase 3 (W17–24)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPhaseFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    phaseFilter === tab.id
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 dark:bg-slate-950 text-white text-xs tracking-wide border-b border-slate-800">
                  <th className="py-3.5 px-4 font-semibold w-36">Minggu / Fase</th>
                  <th className="py-3.5 px-4 font-semibold min-w-[200px]">Tema & Fokus Kognitif</th>
                  <th className="py-3.5 px-4 font-semibold min-w-[240px]">Rutinitas Input (35m)</th>
                  <th className="py-3.5 px-4 font-semibold min-w-[240px]">Drill Output (25m)</th>
                  <th className="py-3.5 px-4 font-semibold min-w-[190px]">Milestone Mingguan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredWeeks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400 text-sm">
                      Tidak ada minggu yang cocok dengan pencarian "{searchQuery}".
                    </td>
                  </tr>
                ) : (
                  filteredWeeks.map((w) => {
                    const phaseTextColor =
                      w.phase === '1'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : w.phase === '2'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-indigo-700 dark:text-indigo-400';

                    return (
                      <tr key={w.weekNum} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors align-top">
                        <td className="py-4 px-4">
                          <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {w.week}
                          </div>
                          <div className={`text-xs font-semibold mt-0.5 ${phaseTextColor}`}>
                            {w.phaseName}
                          </div>
                        </td>
                        <td className="py-4 px-4 font-semibold text-slate-900 dark:text-slate-100 text-xs sm:text-sm leading-snug">
                          {w.theme}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {w.input}
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {w.output}
                        </td>
                        <td className="py-4 px-4 text-xs font-medium text-teal-900 dark:text-teal-200 bg-teal-50/40 dark:bg-teal-950/30 leading-relaxed">
                          {w.milestone}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Monthly KPI Evaluation Matrix */}
      <section className="bg-white dark:bg-slate-900 rounded-xl p-6 sm:p-7 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Quality Assurance & Benchmarking
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              Matriks Evaluasi Kemajuan (KPI) Bulanan (Bulan 1 – 6)
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Audit setiap akhir Minggu ke-4, 8, 12, 16, 20, 24
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MONTHLY_KPIS.map((k) => (
            <div
              key={k.month}
              className="rounded-xl p-5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                  {k.month}
                </span>
                <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                  {k.level}
                </span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Kosakata:</strong> {k.vocab}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Listening:</strong> {k.listening}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Speaking:</strong> {k.speaking}
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-slate-100">Konsistensi:</strong> {k.habit}
                </li>
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
