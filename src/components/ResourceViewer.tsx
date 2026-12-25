import { lazy, Suspense } from "react";

const PdfPreviewModal = lazy(() => import("./PdfPreviewModal"));
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import YouTubeThumbnailPlayer from './YouTubeThumbnailPlayer';

import { useLanguage } from '../contexts/LanguageContext';

/**
 * ResourceViewer – Renders a single content item based on its type.
 *   video: responsive iframe (url or embed_code)
 *   file: download link (or embed if PDF)
 *   quiz: button that navigates to the quiz interface (assumed route /quiz/:id)
 */
export const ResourceViewer: React.FC<{
  item: {
    id: number;
    title: string;
    type: 'video' | 'file' | 'quiz';
    url?: string;
    embed_code?: string;
  };
}> = ({ item }) => {
  const { language, t, dir } = useLanguage();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [studentInfo, setStudentInfo] = useState<{ name: string; phone: string; email: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, phone, email')
        .eq('id', user.id)
        .single();
      if (profile) {
        setStudentInfo({
          name: profile.full_name || profile.email?.split('@')[0] || (language === 'ar' ? 'مش معروف' : 'Unknown'),
          phone: profile.phone || '',
          email: profile.email || '',
        });
      }
    })();
  }, [user]);

  const handleQuiz = () => {
    navigate(`/quiz-exam/${item.id}`);
  };

  if (item.type === 'video') {
    return (
      <div className="my-4">
        <h3 className="text-lg font-medium mb-2">{item.title}</h3>
        {item.embed_code?.trim() ? (
          <div className="aspect-video w-full rounded overflow-hidden">
            <iframe
              src={`data:text/html;charset=utf-8,${encodeURIComponent(item.embed_code)}`}
              title={item.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
        ) : item.url ? (
          <YouTubeThumbnailPlayer videoUrl={item.url} title={item.title} />
        ) : (
          <p className="text-red-600 dark:text-red-400">
            {language === 'ar' ? 'لا يوجد مصدر فيديو.' : 'No video source provided.'}
          </p>
        )}
      </div>
    );
  }

  if (item.type === 'file') {
    const isPdf = item.url?.toLowerCase().endsWith('.pdf');
    return (
      <div className="my-4">
        <h3 className="text-lg font-medium mb-2">{item.title}</h3>
        {isPdf ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                onClick={() => setPreviewUrl(item.url!)}
                className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm font-medium transition-colors"
              >
                {language === 'ar' ? 'معاينة PDF' : 'Preview PDF'}
              </button>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-zinc-700 text-zinc-200 dark:text-slate-200 rounded hover:bg-zinc-600 text-sm font-medium transition-colors inline-block"
              >
                {language === 'ar' ? 'تحميل' : 'Download'}
              </a>
            </div>
          </div>
        ) : (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline">
            {language === 'ar' ? 'تحميل الملف' : 'Download File'}
          </a>
        )}
        <Suspense fallback={null}>
        <PdfPreviewModal
          isOpen={!!previewUrl}
          onClose={() => setPreviewUrl(null)}
          pdfUrl={previewUrl || ''}
          title={item.title}
          student={studentInfo}
        />
      </Suspense>
      </div>
    );
  }

  if (item.type === 'quiz') {
    return (
      <div className="my-4">
        <h3 className="text-lg font-medium mb-2">{item.title}</h3>
        <button
          onClick={handleQuiz}
          className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">
          {language === 'ar' ? 'ابدأ الاختبار' : 'Start Quiz'}
        </button>
      </div>
    );
  }

  return null;
};