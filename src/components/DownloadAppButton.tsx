import { Capacitor } from '@capacitor/core';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  FileDown,
  HelpCircle,
  Smartphone,
  X,
} from 'lucide-react';

interface DownloadAppButtonProps {
  variant?: 'sidebar' | 'topbar' | 'banner';
  onNotify?: (msg: string) => void;
}

function AppMark({ sizeClass = 'w-12 h-12' }: { sizeClass?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-xl bg-gradient-to-br from-slate-900 to-teal-700 text-white font-mono font-extrabold text-sm flex flex-col items-center justify-center border border-teal-500/30 shadow-xs shrink-0 select-none`}
    >
      <span className="leading-none">180</span>
      <span className="text-[8px] font-sans font-semibold tracking-wider text-teal-200 mt-0.5">
        ENG→B2
      </span>
    </div>
  );
}

function triggerDirectUrlDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function DownloadAppButton({
  variant = 'sidebar',
  onNotify,
}: DownloadAppButtonProps) {
  const [showGuideModal, setShowGuideModal] = useState(false);

  const isNativeApp =
    typeof window !== 'undefined' &&
    (Capacitor.isNativePlatform() || window.location.protocol === 'file:');

  // Hide APK download triggers when already running inside the installed Android APK
  if (isNativeApp) {
    return null;
  }

  const handleDownloadApk = () => {
    if (typeof document === 'undefined') return;
    triggerDirectUrlDownload(
      `/Mastering-English-180.apk?v=${Date.now()}`,
      'Mastering-English-180.apk'
    );
    onNotify?.(
      'Mengunduh Mastering-English-180.apk! Buka file dari folder Downloads di HP Android untuk langsung menginstal.'
    );
  };

  const handleDownloadWebBundle = () => {
    if (typeof document === 'undefined') return;
    triggerDirectUrlDownload(
      `/Mastering-English-180-App.html?v=${Date.now()}`,
      'Mastering-English-180-App.html'
    );
    onNotify?.('Mengunduh versi desktop/web Mastering-English-180-App.html.');
  };

  const modalContent =
    showGuideModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="android-apk-download-title"
          >
            <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AppMark sizeClass="w-11 h-11" />
                  <div className="min-w-0">
                    <h3
                      id="android-apk-download-title"
                      className="text-base font-bold text-slate-900 dark:text-slate-100"
                    >
                      Download Aplikasi Android (.APK)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Mastering-English-180.apk · Siap instal tanpa Chrome
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Tutup dialog"
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 p-4 space-y-3">
                <div className="text-xs sm:text-sm font-bold text-teal-950 dark:text-teal-100 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>Installer Android Asli (.APK)</span>
                </div>
                <p className="text-xs text-teal-900/85 dark:text-teal-200/85 leading-relaxed">
                  Dikompilasi dengan <strong>Java 17 JDK</strong>, <strong>Android SDK 34</strong>, dan <strong>Capacitor</strong>. Dapat diunduh berkali-kali dan langsung dipasang lewat Package Installer Android tanpa Chrome.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadApk}
                  className="w-full px-4 py-2.5 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Mastering-English-180.apk</span>
                </button>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  Cara Instal di HP Android:
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 leading-relaxed">
                  <li>
                    Ketuk tombol <strong>Download Mastering-English-180.apk</strong> di atas.
                  </li>
                  <li>
                    Buka file hasil unduhan di folder <strong>Downloads / Pengelola File</strong>.
                  </li>
                  <li>
                    Jika muncul izin <em>Install unknown apps / Sumber tidak dikenal</em>, pilih <strong>Izinkan</strong> lalu ketuk <strong>Install</strong>.
                  </li>
                </ol>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleDownloadWebBundle}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Versi Desktop/Web (.html)</span>
                </button>
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Signed APK</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  if (variant === 'topbar') {
    return (
      <>
        <button
          type="button"
          onClick={handleDownloadApk}
          title="Download Mastering-English-180.apk (bisa diunduh berkali-kali)"
          aria-label="Download APK Android"
          className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-teal-200 dark:border-teal-700/70 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Download className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <span className="hidden sm:inline">Download APK</span>
        </button>
        {modalContent}
      </>
    );
  }

  if (variant === 'banner') {
    return (
      <>
        <section
          aria-label="Download Aplikasi Android APK"
          className="bg-white dark:bg-slate-900 rounded-xl border border-teal-200 dark:border-teal-800/70 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <AppMark sizeClass="w-12 h-12" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Download Aplikasi Android (.APK)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                Unduh langsung file installer <strong>Mastering-English-180.apk</strong> — dapat didownload berkali-kali dan dipasang langsung di HP Android tanpa lewat Chrome atau file HTML.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadApk}
              className="px-4 py-2.5 rounded-lg bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download APK (.apk)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <HelpCircle className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>Cara Instal</span>
            </button>
          </div>
        </section>
        {modalContent}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleDownloadApk}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 text-left transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-teal-900 dark:text-teal-100 truncate">
            Download APK Android
          </div>
          <div className="text-[11px] text-teal-700/80 dark:text-teal-300/80 truncate">
            File installer .apk asli
          </div>
        </div>
      </button>
      {modalContent}
    </>
  );
}
