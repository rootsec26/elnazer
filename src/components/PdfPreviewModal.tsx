import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Loader2, FileWarning } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fetchPdfArrayBuffer, applyStudentWatermark, checkPdfWatermarkEnabled } from '../utils/pdfWatermark';
import { useLanguage } from '../contexts/LanguageContext';

interface StudentInfo {
  name: string;
  phone: string;
  email: string;
}

interface PdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl: string;
  title?: string;
  student?: StudentInfo | null;
}

export default function PdfPreviewModal({ isOpen, onClose, pdfUrl, title, student }: PdfPreviewModalProps) {
  const { language, t, dir } = useLanguage();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [useDirectUrl, setUseDirectUrl] = useState(false);
  const embedRef = useRef<HTMLEmbedElement>(null);
  const objectRef = useRef<HTMLObjectElement>(null);

  const reset = useCallback(() => {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
    setBlobUrl(null);
    setLoading(true);
    setError(null);
    setUseDirectUrl(false);
  }, [blobUrl]);

  useEffect(() => {
    if (!isOpen || !pdfUrl) return;
    reset();

    let cancelled = false;

    (async () => {
      try {
        const watermarkEnabled = student && (await checkPdfWatermarkEnabled(supabase));
        const useWatermark = watermarkEnabled && student;

        if (useWatermark) {
          const arrayBuffer = await fetchPdfArrayBuffer(pdfUrl);
          if (cancelled) return;
          const watermarkedBlob = await applyStudentWatermark(arrayBuffer, student);
          if (cancelled) return;
          const url = URL.createObjectURL(watermarkedBlob);
          if (!cancelled) setBlobUrl(url);
        } else {
          setUseDirectUrl(true);
        }
      } catch (err: any) {
        console.error('[PdfPreviewModal] Error processing PDF:', err);
        if (!cancelled) {
          setError(err.message || (language === 'ar' ? 'معرفناش نحمّل ملف PDF' : 'Failed to load PDF'));
          setUseDirectUrl(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, pdfUrl, student, reset]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayUrl = blobUrl || (useDirectUrl ? pdfUrl : null);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative w-[95vw] h-[95vh] max-w-6xl bg-zinc-900 rounded-2xl border border-zinc-700 shadow-2xl dark:shadow-none flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-700 bg-zinc-800/50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
              <FileWarning className="w-4 h-4 text-red-400 dark:text-red-300" />
            </div>
            <h3 className="text-white font-semibold truncate text-sm">
              {title || (language === 'ar' ? 'معاينة PDF' : 'PDF Preview')}
            </h3>
            {student && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-medium text-amber-400 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-full">
                {language === 'ar' ? 'علامة مائية' : 'Watermarked'}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-700 hover:bg-zinc-600 text-zinc-400 dark:text-muted-foreground hover:text-white transition-all shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 relative bg-zinc-950/50" onContextMenu={(e) => e.preventDefault()}>
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-zinc-400 dark:text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin text-amber-400 dark:text-amber-300" />
              <p className="text-sm">{language === 'ar' ? 'بنحمّل ملف PDF...' : 'Loading PDF...'}</p>
            </div>
          )}

          {!loading && error && useDirectUrl && !displayUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-zinc-400 dark:text-muted-foreground">
              <FileWarning className="w-12 h-12 text-red-400 dark:text-red-300" />
              <p className="text-sm text-red-300 dark:text-red-300">{error}</p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-zinc-800 rounded-lg text-sm text-zinc-300 dark:text-slate-200 hover:bg-zinc-700 transition-colors"
              >
{language === 'ar' ? 'اقفل' : 'Close'}
              </button>
            </div>
          )}

          {displayUrl && (
            <object
              ref={objectRef}
              data={displayUrl}
              type="application/pdf"
              className="w-full h-full"
              style={{ display: loading ? 'none' : 'block' }}
            >
              <embed
                ref={embedRef}
                src={displayUrl}
                type="application/pdf"
                className="w-full h-full"
              />
            </object>
          )}

          {student && !loading && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-black/60 backdrop-blur rounded-full border border-zinc-700/50">
              <p className="text-[10px] text-zinc-500 dark:text-muted-foreground whitespace-nowrap select-none">
                {language === 'ar'
                  ? `مرخص لـ: ${student.name} | ${student.phone || student.email}`
                  : `Licensed to: ${student.name} | ${student.phone || student.email}`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
