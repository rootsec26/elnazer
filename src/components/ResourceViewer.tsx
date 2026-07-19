import React from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import YouTubeThumbnailPlayer from './YouTubeThumbnailPlayer';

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
  const navigate = useNavigate();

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
          <p className="text-red-600">No video source provided.</p>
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
          <embed src={item.url} type="application/pdf" className="w-full h-96 rounded" />
        ) : (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline">
            Download File
          </a>
        )}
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
          Start Quiz
        </button>
      </div>
    );
  }

  return null;
};