import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Clock, Play, Pin, Star, Globe, Trash2, Edit2, 
  Tag, ChevronRight, MoreVertical, BookOpen, 
  Sparkles, ExternalLink, Bookmark, Heart
} from 'lucide-react';
import { Badge, Button } from './ui';
import type { VideoNote } from '../hooks/useVideoNotes';
import { useLanguage } from '../contexts/LanguageContext';

interface NoteCardProps {
  note: VideoNote;
  onJumpToVideo: (note: VideoNote) => void;
  onDelete: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
  onToggleImportant: (noteId: string) => void;
  onEdit?: (note: VideoNote) => void;
  variant?: 'default' | 'compact' | 'timeline';
}

const COLOR_STYLES: Record<string, { bg: string; border: string; glow: string; badge: string }> = {
  blue: {
    bg: 'from-blue-500/10 to-blue-600/5',
    border: 'border-blue-500/20',
    glow: 'group-hover:shadow-blue-500/20',
    badge: 'bg-blue-500/20 text-blue-400 dark:text-blue-300 border-blue-500/30'
  },
  green: {
    bg: 'from-emerald-500/10 to-emerald-600/5',
    border: 'border-emerald-500/20',
    glow: 'group-hover:shadow-emerald-500/20',
    badge: 'bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 border-emerald-500/30'
  },
  yellow: {
    bg: 'from-yellow-500/10 to-yellow-600/5',
    border: 'border-yellow-500/20',
    glow: 'group-hover:shadow-yellow-500/20',
    badge: 'bg-yellow-500/20 text-yellow-400 dark:text-yellow-300 border-yellow-500/30'
  },
  orange: {
    bg: 'from-orange-500/10 to-orange-600/5',
    border: 'border-orange-500/20',
    glow: 'group-hover:shadow-orange-500/20',
    badge: 'bg-orange-500/20 text-orange-400 dark:text-orange-300 border-orange-500/30'
  },
  red: {
    bg: 'from-red-500/10 to-red-600/5',
    border: 'border-red-500/20',
    glow: 'group-hover:shadow-red-500/20',
    badge: 'bg-red-500/20 text-red-400 dark:text-red-300 border-red-500/30'
  },
  purple: {
    bg: 'from-purple-500/10 to-purple-600/5',
    border: 'border-purple-500/20',
    glow: 'group-hover:shadow-purple-500/20',
    badge: 'bg-purple-500/20 text-purple-400 dark:text-purple-300 border-purple-500/30'
  },
  pink: {
    bg: 'from-pink-500/10 to-pink-600/5',
    border: 'border-pink-500/20',
    glow: 'group-hover:shadow-pink-500/20',
    badge: 'bg-pink-500/20 text-pink-400 dark:text-pink-300 border-pink-500/30'
  }
};

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  onJumpToVideo,
  onDelete,
  onTogglePin,
  onToggleImportant,
  onEdit,
  variant = 'default'
}) => {
  const { language, t, dir } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const colorStyle = COLOR_STYLES[note.color_tag] || COLOR_STYLES.blue;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(language === 'ar' ? 'ar' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Compact variant for list views
  if (variant === 'compact') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`group relative p-3 rounded-xl bg-gradient-to-br ${colorStyle.bg} border ${colorStyle.border} backdrop-blur-sm cursor-pointer transition-all hover:scale-[1.02] ${colorStyle.glow}`}
        onClick={() => onJumpToVideo(note)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Hover glow effect */}
        <div className={`absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500/0 via-amber-500/5 to-amber-500/0 transition-opacity duration-500 ${isHovered ? 'opacity-100' : 'opacity-0'}`} />

        <div className="relative flex items-center gap-3">
          {/* Color indicator */}
          <div className={`w-1 h-10 rounded-full bg-gradient-to-b ${colorStyle.bg.split(' ')[0].replace('/10', '')}`} />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {note.note_title && (
                <h4 className="font-medium text-white truncate">{note.note_title}</h4>
              )}
              <Badge className={`${colorStyle.badge} text-xs shrink-0`}>
                <Clock className="w-3 h-3 mr-1" />
                {note.timestamp_formatted}
              </Badge>
            </div>
            <p className="text-sm text-gray-400 dark:text-muted-foreground truncate mt-1">{note.note_text}</p>
            <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-muted-foreground">
              <BookOpen className="w-3 h-3" />
              <span className="truncate">{note.video_title}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0">
            {note.is_pinned && <Pin className="w-4 h-4 text-amber-400 dark:text-amber-300 fill-current" />}
            {note.is_important && <Star className="w-4 h-4 text-red-400 dark:text-red-300 fill-current" />}
            <motion.div
              animate={{ x: isHovered ? 0 : 10, opacity: isHovered ? 1 : 0 }}
              className="flex items-center"
            >
              <ChevronRight className="w-5 h-5 text-gray-500 dark:text-muted-foreground" />
            </motion.div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Timeline variant for chronological view
  if (variant === 'timeline') {
    return (
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="relative pl-8 pb-8 last:pb-0"
      >
        {/* Timeline line */}
        <div className="absolute left-3 top-2 bottom-0 w-0.5 bg-gradient-to-b from-amber-500/50 to-gray-800" />
        
        {/* Timeline dot */}
        <motion.div
          whileHover={{ scale: 1.3 }}
          className={`absolute left-1 top-2 w-4 h-4 rounded-full bg-gradient-to-r ${colorStyle.bg.split(' ')[0].replace('/10', '')} border-2 border-gray-900 shadow-lg cursor-pointer`}
          onClick={() => onJumpToVideo(note)}
        />

        <div className={`group relative p-4 rounded-xl bg-gradient-to-br ${colorStyle.bg} border ${colorStyle.border} backdrop-blur-sm transition-all hover:border-amber-500/30`}>
          {/* Header */}
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center gap-2">
              <Badge className={`${colorStyle.badge}`}>
                <Clock className="w-3 h-3 mr-1" />
                {note.timestamp_formatted}
              </Badge>
              <span className="text-xs text-gray-500 dark:text-muted-foreground">{formatDate(note.created_at)}</span>
            </div>
            <div className="flex items-center gap-1">
              {note.is_pinned && <Pin className="w-4 h-4 text-amber-400 dark:text-amber-300 fill-current" />}
              {note.is_important && <Star className="w-4 h-4 text-red-400 dark:text-red-300 fill-current" />}
              {note.is_public && <Globe className="w-4 h-4 text-emerald-400 dark:text-emerald-300" />}
            </div>
          </div>

          {/* Content */}
          {note.note_title && (
            <h4 className="font-semibold text-white mb-1">{note.note_title}</h4>
          )}
          <p className="text-sm text-gray-300 dark:text-slate-200 leading-relaxed">{note.note_text}</p>

          {/* Tags */}
          {note.tags && note.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {note.tags.map((tag) => (
                <Badge key={tag} className="bg-gray-800/50 text-gray-400 dark:text-muted-foreground text-xs border-0">
                  <Tag className="w-3 h-3 mr-1" />
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-800/50">
            <Button
              onClick={() => onJumpToVideo(note)}
              variant="ghost"
              className="text-amber-400 dark:text-amber-300 hover:text-amber-300 dark:hover:text-amber-300 hover:bg-amber-500/10"
            >
              <Play className="w-4 h-4 mr-2" />
              {language === 'ar' ? 'شاهد في ده الوقت' : 'Watch at this time'}
            </Button>

            <div className="flex items-center gap-1">
              <button
                onClick={() => onTogglePin(note.id)}
                className={`p-2 rounded-lg transition-colors ${note.is_pinned ? 'text-amber-400 dark:text-amber-300 bg-amber-500/10' : 'text-gray-500 dark:text-muted-foreground hover:text-amber-400 dark:hover:text-amber-300 hover:bg-gray-800'}`}
              >
                <Pin className={`w-4 h-4 ${note.is_pinned ? 'fill-current' : ''}`} />
              </button>
              <button
                onClick={() => onToggleImportant(note.id)}
                className={`p-2 rounded-lg transition-colors ${note.is_important ? 'text-red-400 dark:text-red-300 bg-red-500/10' : 'text-gray-500 dark:text-muted-foreground hover:text-red-400 dark:hover:text-red-300 hover:bg-gray-800'}`}
              >
                <Star className={`w-4 h-4 ${note.is_important ? 'fill-current' : ''}`} />
              </button>
              <button
                onClick={() => onDelete(note.id)}
                className="p-2 rounded-lg text-gray-500 dark:text-muted-foreground hover:text-red-400 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Default card variant
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className={`group relative rounded-2xl bg-gradient-to-br ${colorStyle.bg} border ${colorStyle.border} backdrop-blur-xl overflow-hidden transition-all duration-300 hover:border-amber-500/30 hover:shadow-lg ${colorStyle.glow}`}
    >
      {/* Decorative elements */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-white/5 to-transparent rounded-full blur-3xl pointer-events-none" />
      
      {/* Pin indicator */}
      {note.is_pinned && (
        <div className="absolute top-3 right-3 z-10">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="p-1.5 rounded-lg bg-amber-500/20"
          >
            <Pin className="w-4 h-4 text-amber-400 dark:text-amber-300 fill-current" />
          </motion.div>
        </div>
      )}

      <div className="relative p-5">
        {/* Header with timestamp */}
        <div className="flex items-center gap-2 mb-3">
          <motion.div
            whileHover={{ scale: 1.1, rotate: 5 }}
            className={`p-2 rounded-xl bg-gradient-to-br ${colorStyle.bg.split(' ')[0].replace('/10', '')}`}
          >
            <Clock className="w-4 h-4 text-white" />
          </motion.div>
          <Badge className={`${colorStyle.badge} font-mono`}>
            {note.timestamp_formatted}
          </Badge>
          <span className="text-xs text-gray-500 dark:text-muted-foreground ml-auto">{formatDate(note.created_at)}</span>
        </div>

        {/* Title */}
        {note.note_title && (
          <h3 className="font-semibold text-white text-lg mb-2 group-hover:text-amber-400 dark:group-hover:text-amber-300 transition-colors">
            {note.note_title}
          </h3>
        )}

        {/* Note content */}
        <div className="relative">
          <p className={`text-gray-300 dark:text-slate-200 text-sm leading-relaxed ${!isExpanded && note.note_text.length > 150 ? 'line-clamp-3' : ''}`}>
            {note.note_text}
          </p>
          
          {note.note_text.length > 150 && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-xs text-amber-400 dark:text-amber-300 hover:text-amber-300 dark:hover:text-amber-300 mt-2"
            >
              {isExpanded
                ? language === 'ar'
                  ? 'عرض أقل'
                  : 'Show less'
                : language === 'ar'
                ? 'اقرأ المزيد'
                : 'Read more'}
            </button>
          )}
        </div>

        {/* Tags */}
        {note.tags && note.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {note.tags.map((tag) => (
              <motion.span
                key={tag}
                whileHover={{ scale: 1.05 }}
                className="px-2 py-1 rounded-md bg-gray-800/50 text-gray-400 dark:text-muted-foreground text-xs border border-gray-700/50"
              >
                #{tag}
              </motion.span>
            ))}
          </div>
        )}

        {/* Video info */}
        <div className="flex items-center gap-2 mt-4 p-3 rounded-xl bg-gray-900/30 border border-gray-800/50">
          <BookOpen className="w-4 h-4 text-gray-500 dark:text-muted-foreground" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-gray-300 dark:text-slate-200 truncate">{note.video_title}</p>
            {note.chapter_name && (
              <p className="text-xs text-gray-500 dark:text-muted-foreground">{note.chapter_name}</p>
            )}
          </div>
        </div>

        {/* Action bar */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-800/30">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onJumpToVideo(note)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-600/20 text-amber-400 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 transition-colors text-sm font-medium"
          >
            <Play className="w-4 h-4" />
            <span>{language === 'ar' ? 'شاهد' : 'Watch'}</span>
            <ExternalLink className="w-3 h-3 ml-1" />
          </motion.button>

          <div className="flex items-center gap-1">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onTogglePin(note.id)}
              className={`p-2 rounded-lg transition-colors ${
                note.is_pinned 
                  ? 'text-amber-400 dark:text-amber-300 bg-amber-500/20' 
                  : 'text-gray-500 dark:text-muted-foreground hover:text-amber-400 dark:hover:text-amber-300 hover:bg-gray-800'
              }`}
              title={
                  note.is_pinned
                    ? language === 'ar'
                      ? 'إزالة التثبيت'
                      : 'Unpin note'
                    : language === 'ar'
                    ? 'تثبيت الملاحظة'
                    : 'Pin note'
                }
            >
              <Pin className={`w-4 h-4 ${note.is_pinned ? 'fill-current' : ''}`} />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onToggleImportant(note.id)}
              className={`p-2 rounded-lg transition-colors ${
                note.is_important 
                  ? 'text-red-400 dark:text-red-300 bg-red-500/20' 
                  : 'text-gray-500 dark:text-muted-foreground hover:text-red-400 dark:hover:text-red-300 hover:bg-gray-800'
              }`}
              title={
                  note.is_important
                    ? language === 'ar'
                      ? 'إزالة الأهمية'
                      : 'Remove importance'
                    : language === 'ar'
                    ? 'تحديد كأهم'
                    : 'Mark important'
                }
            >
              <Star className={`w-4 h-4 ${note.is_important ? 'fill-current' : ''}`} />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onEdit?.(note)}
              className="p-2 rounded-lg text-gray-500 dark:text-muted-foreground hover:text-blue-400 dark:hover:text-blue-300 hover:bg-gray-800 transition-colors"
              title={language === 'ar' ? 'تعديل الملاحظة' : 'Edit note'}
            >
              <Edit2 className="w-4 h-4" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onDelete(note.id)}
              className="p-2 rounded-lg text-gray-500 dark:text-muted-foreground hover:text-red-400 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors"
              title={language === 'ar' ? 'حذف الملاحظة' : 'Delete note'}
            >
              <Trash2 className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Hover gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-amber-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
    </motion.div>
  );
};

export default NoteCard;
