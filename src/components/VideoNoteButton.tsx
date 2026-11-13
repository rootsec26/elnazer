import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StickyNote, Plus, Clock, Sparkles, BookOpen } from 'lucide-react';
import { VideoNoteModal } from './VideoNoteModal';
import { useVideoNotes } from '../hooks/useVideoNotes';
import { toast } from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';

interface VideoNoteButtonProps {
  videoId: string;
  videoTitle: string;
  courseId?: string;
  courseName?: string;
  chapterId?: string;
  chapterName?: string;
  currentTime: number; // Current video time in seconds
  onNoteAdded?: () => void;
  variant?: 'floating' | 'inline' | 'compact';
  className?: string;
}

export const VideoNoteButton: React.FC<VideoNoteButtonProps> = ({
  videoId,
  videoTitle,
  courseId,
  courseName,
  chapterId,
  chapterName,
  currentTime,
  onNoteAdded,
  variant = 'floating',
  className = ''
}) => {
  const { language, t, dir } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { formatTimestamp, addNote } = useVideoNotes();

  const formattedTime = formatTimestamp(Math.floor(currentTime));

  const handleOpenModal = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleSaveNote = useCallback(async (noteData: {
    noteText: string;
    noteTitle: string;
    colorTag: string;
    isPinned: boolean;
    isImportant: boolean;
    isPublic: boolean;
    tags: string[];
  }) => {
    try {
      await addNote({
        videoId,
        videoTitle,
        courseId,
        courseName,
        chapterId,
        chapterName,
        timestampSeconds: Math.floor(currentTime),
        noteText: noteData.noteText,
        noteTitle: noteData.noteTitle,
        colorTag: noteData.colorTag
      });

      toast.success(language === 'ar' ? 'تم حفظ الملاحظة بنجاح!' : 'Note saved successfully!', {
        icon: '📝',
        style: {
          background: '#1a1a1a',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          color: '#fff'
        }
      });

      onNoteAdded?.();
    } catch (err) {
      console.error('Error saving note:', err);
      toast.error(language === 'ar' ? 'معرفناش نحفظ الملاحظة' : 'Failed to save note');
    }
  }, [addNote, videoId, videoTitle, courseId, courseName, chapterId, chapterName, currentTime, onNoteAdded, language]);

  // Floating variant - Fixed button near video
  if (variant === 'floating') {
    return (
      <>
        <motion.button
          onClick={handleOpenModal}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={`group relative flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-medium shadow-lg shadow-amber-500/30 hover:shadow-amber-500/50 transition-all ${className}`}
        >
          <motion.div
            animate={{ rotate: isHovered ? [0, -10, 10, 0] : 0 }}
            transition={{ duration: 0.5 }}
          >
            <StickyNote className="w-5 h-5" />
          </motion.div>
          
          <span className="hidden sm:inline">{language === 'ar' ? 'ضيف ملاحظة' : 'Add Note'}</span>
          
          {/* Timestamp badge */}
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: isHovered ? 1 : 0.7, scale: 1 }}
            className="ml-1 px-2 py-0.5 rounded-full bg-black/20 text-xs font-mono"
          >
            {formattedTime}
          </motion.span>

          {/* Sparkle effect on hover */}
          <AnimatePresence>
            {isHovered && (
              <>
                <motion.span
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{ opacity: 1, scale: 1, x: 20, y: -20 }}
                  exit={{ opacity: 0 }}
                  className="absolute right-0 top-0 pointer-events-none"
                >
                  <Sparkles className="w-3 h-3 text-yellow-200 dark:text-yellow-300" />
                </motion.span>
                <motion.span
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{ opacity: 1, scale: 1, x: -15, y: -25 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 0.1 }}
                  className="absolute left-0 top-0 pointer-events-none"
                >
                  <Sparkles className="w-2 h-2 text-yellow-300 dark:text-yellow-300" />
                </motion.span>
              </>
            )}
          </AnimatePresence>
        </motion.button>

        <VideoNoteModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onSave={handleSaveNote}
          timestamp={Math.floor(currentTime)}
          formattedTimestamp={formattedTime}
          videoTitle={videoTitle}
        />
      </>
    );
  }

  // Inline variant - Inside control bars
  if (variant === 'inline') {
    return (
      <>
        <motion.button
          onClick={handleOpenModal}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800/80 border border-gray-700/50 text-gray-300 dark:text-slate-200 hover:text-amber-400 dark:hover:text-amber-300 hover:border-amber-500/30 transition-colors ${className}`}
        >
          <Plus className="w-4 h-4 group-hover:text-amber-400 dark:group-hover:text-amber-300" />
          <span className="text-sm">{language === 'ar' ? 'ملاحظة' : 'Note'}</span>
          <span className="text-xs text-gray-500 dark:text-muted-foreground font-mono border-l border-gray-700 pl-2 ml-1">
            {formattedTime}
          </span>
        </motion.button>

        <VideoNoteModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onSave={handleSaveNote}
          timestamp={Math.floor(currentTime)}
          formattedTimestamp={formattedTime}
          videoTitle={videoTitle}
        />
      </>
    );
  }

  // Compact variant - Small icon button
  return (
    <>
      <motion.button
        onClick={handleOpenModal}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        title={language === 'ar' ? `ضيف ملاحظة عند ${formattedTime}` : `Add note at ${formattedTime}`}
        className={`group relative p-2.5 rounded-xl bg-gray-800/80 border border-gray-700/50 text-gray-400 dark:text-muted-foreground hover:text-amber-400 dark:hover:text-amber-300 hover:border-amber-500/50 hover:bg-gray-800 transition-all ${className}`}
      >
        <StickyNote className="w-4 h-4" />
        
        {/* Time indicator */}
        <span className="absolute -bottom-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full bg-amber-500 text-black text-[8px] font-bold">
          {Math.floor(currentTime / 60)}
        </span>
      </motion.button>

      <VideoNoteModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSave={handleSaveNote}
        timestamp={Math.floor(currentTime)}
        formattedTimestamp={formattedTime}
        videoTitle={videoTitle}
      />
    </>
  );
};

// Video Notes Indicator - Shows number of notes at current position
export const VideoNotesIndicator: React.FC<{
  videoId: string;
  currentTime: number;
  onNoteClick: (time: number) => void;
}> = ({ videoId, currentTime, onNoteClick }) => {
  const { language, t, dir } = useLanguage();
  const [nearbyNotes, setNearbyNotes] = React.useState<number>(0);
  const { getNotesAtTimestamp } = useVideoNotes();

  React.useEffect(() => {
    const checkNotes = async () => {
      const notes = await getNotesAtTimestamp(videoId, Math.floor(currentTime), 10);
      setNearbyNotes(notes.length);
    };

    const timeout = setTimeout(checkNotes, 500);
    return () => clearTimeout(timeout);
  }, [videoId, currentTime, getNotesAtTimestamp]);

  if (nearbyNotes === 0) return null;

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={() => onNoteClick(Math.floor(currentTime))}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-400 dark:text-amber-300 text-sm hover:bg-amber-500/30 transition-colors"
    >
      <BookOpen className="w-4 h-4" />
      <span>{language === 'ar' ? `${nearbyNotes} ملاحظة قريبة` : `${nearbyNotes} note${nearbyNotes > 1 ? 's' : ''} nearby`}</span>
    </motion.button>
  );
};

export default VideoNoteButton;
