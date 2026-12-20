import { useMemo, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import { EBOOK_CHAPTERS, RESOURCE_TOOLS } from '../data/curriculum';

export function EbookToolkitView() {
  const [partFilter, setPartFilter] = useState<'all' | '1' | '2' | '3' | '4'>('all');
  const [toolFilter, setToolFilter] = useState<'all' | 'srs' | 'listening' | 'speaking' | 'reading'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.toLowerCase().trim();

  const filteredChapters = useMemo(() => {
    return EBOOK_CHAPTERS.filter((c) => {
      const matchPart = partFilter === 'all' || c.part === partFilter;
      const matchSearch =
        !q ||
        c.num.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.keyTakeaway.toLowerCase().includes(q);
      return matchPart && matchSearch;
    });
  }, [partFilter, q]);

  const filteredTools = useMemo(() => {
    return RESOURCE_TOOLS.filter((t) => {
      const matchCat = toolFilter === 'all' || t.category === toolFilter;
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.strategy.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [toolFilter, q]);

  return (
    <div className="space-y-10">
      {/* Quick Search Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari bab e-book, teknik belajar, atau alat gratis..."
            aria-label="Cari bab e-book atau alat digital"
            className="w-full pl-9 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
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
        <div className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
          {filteredChapters.length} bab · {filteredTools.length} alat digital
        </div>
      </div>

      {/* 12-Chapter E-Book Structure */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1">
              Blueprint Naskah Lengkap
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Struktur E-Book Mastering English (12 Bab Utama)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              Memadukan psikologi kognitif, teknik akuisisi bahasa praktis, dan lembar kerja aplikatif untuk pembelajar dewasa.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua (12 Bab)' },
                { id: '1', label: 'Bagian I: Sistem' },
                { id: '2', label: 'Bagian II: Input' },
                { id: '3', label: 'Bagian III: Output' },
                { id: '4', label: 'Bagian IV: B2' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPartFilter(btn.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  partFilter === btn.id
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {filteredChapters.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Tidak ada bab yang cocok dengan kata kunci "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredChapters.map((chap) => (
              <article
                key={chap.num}
                className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {chap.num}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                      {chap.partLabel}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base leading-snug mb-2">
                    {chap.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {chap.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">
                    Output Praktis:
                  </strong>
                  {chap.keyTakeaway}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* $0 Resource Toolkit */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400 mb-1">
              Ekosistem Belajar Rp 0 ($0 Free Tier)
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Resource Toolkit Digital Terkurasi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              Alat digital gratis dengan strategi pemanfaatan taktis untuk menyamai kualitas kursus privat profesional.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua Alat' },
                { id: 'srs', label: 'SRS & Kosakata' },
                { id: 'listening', label: 'Podcast & Audio' },
                { id: 'speaking', label: 'Speaking' },
                { id: 'reading', label: 'Reading & Tes' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setToolFilter(btn.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  toolFilter === btn.id
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Tidak ada alat digital yang cocok dengan kata kunci "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTools.map((tool) => (
              <article
                key={tool.name}
                className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-sky-700 dark:text-sky-400">
                        {tool.catLabel}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {tool.cost}
                      </span>
                    </div>
                    {tool.url && (
                      <a
                        href={tool.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>Buka Situs</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base leading-snug">
                    {tool.name}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    {tool.role}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100 block mb-1">
                    Strategi Taktis:
                  </strong>
                  {tool.strategy}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
