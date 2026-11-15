import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Clock, Save, BookOpen, Tag, Pin, Star, 
  Globe, Palette, Type, Sparkles, Check,
  StickyNote, Bookmark
} from 'lucide-react';
import { Button, Input, Textarea, Badge, ScrollArea } from './ui';
import { sanitizeTextInput, validateSafeText } from '../utils/sanitize';
import { useLanguage } from '../contexts/LanguageContext';

const COLOR_AR: Record<string, string> = {
  blue: 'أزرق',
  green: 'أخضر',
  yellow: 'أصفر',
  orange: 'برتقالي',
  red: 'أحمر',
  purple: 'بنفسجي',
  pink: 'وردي',
};

const TEMPLATE_AR: Record<string, { label: string; text: string }> = {
  'Key Point': { label: 'نقطة أساسية', text: 'نقطة أساسية لازم تذكرها: ' },
  'Question': { label: 'سؤال', text: 'سؤال: ' },
  'Important': { label: 'مهم', text: 'مهم: ' },
  'Idea': { label: 'فكرة', text: 'فكرة: ' },
  'Definition': { label: 'تعريف', text: 'تعريف: ' },
  'Warning': { label: 'تحذير', text: 'ملاحظة: ' },
};

interface VideoNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (noteData: {
    noteText: string;
    noteTitle: string;
    colorTag: string;
    isPinned: boolean;
    isImportant: boolean;
    isPublic: boolean;
    tags: string[];
  }) => void;
  timestamp: number;
  formattedTimestamp: string;
  videoTitle: string;
  existingNote?: {
    id: string;
    noteText: string;
    noteTitle: string;
    colorTag: string;
    isPinned: boolean;
    isImportant: boolean;
    isPublic: boolean;
    tags: string[];
  } | null;
}

const COLOR_OPTIONS = [
  { value: 'blue', label: 'Blue', class: 'bg-blue-500', border: 'border-blue-500', glow: 'shadow-blue-500/50' },
  { value: 'green', label: 'Green', class: 'bg-emerald-500', border: 'border-emerald-500', glow: 'shadow-emerald-500/50' },
  { value: 'yellow', label: 'Yellow', class: 'bg-yellow-500', border: 'border-yellow-500', glow: 'shadow-yellow-500/50' },
  { value: 'orange', label: 'Orange', class: 'bg-orange-500', border: 'border-orange-500', glow: 'shadow-orange-500/50' },
  { value: 'red', label: 'Red', class: 'bg-red-500', border: 'border-red-500', glow: 'shadow-red-500/50' },
  { value: 'purple', label: 'Purple', class: 'bg-blue-500', border: 'border-blue-500', glow: 'shadow-blue-500/50' },
  { value: 'pink', label: 'Pink', class: 'bg-pink-500', border: 'border-pink-500', glow: 'shadow-pink-500/50' },
];

const QUICK_TEMPLATES = [
  { icon: '📝', label: 'Key Point', text: 'Key point to remember: ' },
  { icon: '❓', label: 'Question', text: 'Question: ' },
  { icon: '📌', label: 'Important', text: 'Important: ' },
  { icon: '💡', label: 'Idea', text: 'Idea: ' },
  { icon: '📖', label: 'Definition', text: 'Definition: ' },
  { icon: '⚠️', label: 'Warning', text: 'Note: ' },
];

export const VideoNoteModal: React.FC<VideoNoteModalProps> = ({
  isOpen,
  onClose,
  onSave,
  timestamp,
  formattedTimestamp,
  videoTitle,
  existingNote
}) => {
  const { language, t, dir } = useLanguage();
  const [noteText, setNoteText] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [selectedColor, setSelectedColor] = useState('blue');
  const [isPinned, setIsPinned] = useState(false);
  const [isImportant, setIsImportant] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [charCount, setCharCount] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const MAX_CHARS = 1000;

  // Load existing note data if editing
  useEffect(() => {
    if (existingNote) {
      setNoteText(existingNote.noteText);
      setNoteTitle(existingNote.noteTitle || '');
      setSelectedColor(existingNote.colorTag);
      setIsPinned(existingNote.isPinned);
      setIsImportant(existingNote.isImportant);
      setIsPublic(existingNote.isPublic);
      setTags(existingNote.tags || []);
      setCharCount(existingNote.noteText.length);
    } else {
      // Reset to defaults
      setNoteText('');
      setNoteTitle('');
      setSelectedColor('blue');
      setIsPinned(false);
      setIsImportant(false);
      setIsPublic(false);
      setTags([]);
      setCharCount(0);
    }
  }, [existingNote, isOpen]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    if (text.length <= MAX_CHARS) {
      setNoteText(text);
      setCharCount(text.length);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim().toLowerCase())) {
      setTags([...tags, tagInput.trim().toLowerCase()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleTemplateClick = (templateText: string) => {
    setNoteText(prev => {
      const newText = prev ? prev + '\n' + templateText : templateText;
      setCharCount(newText.length);
      return newText;
    });
  };

  const handleSave = () => {
    if (!noteText.trim()) return;
    
    // Validate note text
    const error = validateSafeText(noteText, 'Note');
    if (error) {
      setValidationError(error);
      return;
    }
    
    setValidationError(null);
    
    // Sanitize inputs before saving
    const safeText = sanitizeTextInput(noteText);
    const safeTitle = sanitizeTextInput(noteTitle);
    
    onSave({
      noteText: safeText,
      noteTitle: safeTitle,
      colorTag: selectedColor,
      isPinned,
      isImportant,
      isPublic,
      tags: tags.map(t => sanitizeTextInput(t))
    });
    
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.metaKey) {
      handleSave();
    }
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          onKeyDown={handleKeyDown}
          className="relative w-full max-w-lg max-h-[90vh] overflow-hidden"
        >
          <div className="relative bg-gradient-to-br from-gray-900 via-gray-900 to-gray-800 border border-gray-700/50 rounded-2xl shadow-2xl dark:shadow-none overflow-hidden">
            {/* Glassmorphism overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-blue-500/5 pointer-events-none" />
            
            {/* Header */}
            <div className="relative p-6 border-b border-gray-800/50">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className={`p-2 rounded-lg bg-gradient-to-br ${COLOR_OPTIONS.find(c => c.value === selectedColor)?.class} shadow-lg`}
                    >
                      <StickyNote className="w-5 h-5 text-white" />
                    </motion.div>
                    <h2 className="text-xl font-bold text-white">
                      {language === 'ar'
                        ? (existingNote ? 'تعديل الملاحظة' : 'ضيف ملاحظة')
                        : (existingNote ? 'Edit Note' : 'Add Note')}
                    </h2>
                  </div>
                  <p className="text-sm text-gray-400 dark:text-muted-foreground">{videoTitle}</p>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 dark:text-muted-foreground hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Timestamp Badge */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
                className="flex items-center gap-2 mt-4"
              >
                <Badge className="bg-amber-500/20 text-amber-400 dark:text-amber-300 border-amber-500/30">
                  <Clock className="w-3 h-3 mr-1" />
                  {formattedTimestamp}
                </Badge>
                <span className="text-xs text-gray-500 dark:text-muted-foreground">
                  {language === 'ar' ? 'ستُحفظ الملاحظة عند ده التوقيت' : 'Note will be saved at this timestamp'}
                </span>
              </motion.div>
            </div>

            <ScrollArea className="max-h-[60vh]">
              <div className="relative p-6 space-y-6">
                {/* Title Input */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground mb-2">
                    <Type className="w-4 h-4" />
                    {language === 'ar' ? 'عنوان الملاحظة (اختياري)' : 'Note Title (Optional)'}
                  </label>
                  <Input
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder={language === 'ar' ? 'أضف عنواناً لملاحظتك...' : 'Give your note a title...'}
                    className="bg-gray-800/50 border-gray-700/50 text-white placeholder:text-gray-600 dark:placeholder:text-muted-foreground"
                  />
                </div>

                {/* Quick Templates */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground mb-2">
                    <Sparkles className="w-4 h-4" />
                    {language === 'ar' ? 'قوالب سريعة' : 'Quick Templates'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_TEMPLATES.map((template) => {
                      const localized = language === 'ar' ? (TEMPLATE_AR[template.label] || template) : template;
                      return (
                        <button
                          key={template.label}
                          onClick={() => handleTemplateClick(localized.text)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800/50 border border-gray-700/50 text-sm text-gray-300 dark:text-slate-200 hover:bg-gray-800 hover:border-amber-500/30 transition-colors"
                        >
                          <span>{template.icon}</span>
                          <span>{localized.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Note Text */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground mb-2">
                    <BookOpen className="w-4 h-4" />
                    {language === 'ar' ? 'محتوى الملاحظة' : 'Note Content'}
                  </label>
                  <Textarea
                    value={noteText}
                    onChange={handleTextChange}
                    placeholder={language === 'ar' ? 'اكتب ملاحظتك هنا... (يدعم Markdown)' : 'Write your note here... (Markdown supported)'}
                    className="min-h-[120px] bg-gray-800/50 border-gray-700/50 text-white placeholder:text-gray-600 dark:placeholder:text-muted-foreground resize-none"
                    autoFocus
                  />
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-gray-500 dark:text-muted-foreground">
                      {language === 'ar' ? 'اضغط Cmd/Ctrl + Enter للحفظ' : 'Press Cmd/Ctrl + Enter to save'}
                    </span>
                    <span className={`text-xs ${charCount > MAX_CHARS * 0.9 ? 'text-amber-400 dark:text-amber-300' : 'text-gray-500 dark:text-muted-foreground'}`}>
                      {charCount}/{MAX_CHARS}
                    </span>
                  </div>
                  {validationError && (
                    <p className="mt-1 text-xs text-red-400 dark:text-red-300">{validationError}</p>
                  )}
                </div>

                {/* Color Selection */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground mb-2">
                    <Palette className="w-4 h-4" />
                    {language === 'ar' ? 'لون الملاحظة' : 'Note Color'}
                  </label>
                  <div className="flex gap-2">
                    {COLOR_OPTIONS.map((color) => (
                      <motion.button
                        key={color.value}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setSelectedColor(color.value)}
                        className={`w-10 h-10 rounded-xl ${color.class} transition-all ${
                          selectedColor === color.value
                            ? `ring-2 ring-white shadow-lg ${color.glow}`
                            : 'opacity-60 hover:opacity-100'
                        }`}
                        title={language === 'ar' ? (COLOR_AR[color.value] || color.label) : color.label}
                      >
                        {selectedColor === color.value && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="flex items-center justify-center h-full"
                          >
                            <Check className="w-5 h-5 text-white" />
                          </motion.div>
                        )}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground mb-2">
                    <Tag className="w-4 h-4" />
                    {language === 'ar' ? 'الوسوم' : 'Tags'}
                  </label>
                  <div className="flex gap-2 mb-2 flex-wrap">
                    {tags.map((tag) => (
                      <Badge
                        key={tag}
                        className="bg-gray-800 text-gray-300 dark:text-slate-200 border-gray-700 flex items-center gap-1"
                      >
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-red-400 dark:hover:text-red-300"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                      placeholder={language === 'ar' ? 'أضف وسم...' : 'Add a tag...'}
                      className="flex-1 bg-gray-800/50 border-gray-700/50 text-white placeholder:text-gray-600 dark:placeholder:text-muted-foreground"
                    />
                    <Button
                      onClick={handleAddTag}
                      variant="outline"
                      className="border-gray-700 text-gray-300 dark:text-slate-200 hover:bg-gray-800"
                    >
                      {language === 'ar' ? 'ضيف' : 'Add'}
                    </Button>
                  </div>
                </div>

                {/* Options */}
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-400 dark:text-muted-foreground">
                    <Bookmark className="w-4 h-4" />
                    {language === 'ar' ? 'الخيارات' : 'Options'}
                  </label>
                  
                  <div className="flex flex-wrap gap-3">
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setIsPinned(!isPinned)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                        isPinned
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 dark:text-amber-300'
                          : 'bg-gray-800/50 border-gray-700/50 text-gray-400 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'
                      }`}
                    >
                      <Pin className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`} />
                      {language === 'ar' ? 'تثبيت في الأعلى' : 'Pin to Top'}
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setIsImportant(!isImportant)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                        isImportant
                          ? 'bg-red-500/20 border-red-500/50 text-red-400 dark:text-red-300'
                          : 'bg-gray-800/50 border-gray-700/50 text-gray-400 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${isImportant ? 'fill-current' : ''}`} />
                      {language === 'ar' ? 'مهمة' : 'Important'}
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setIsPublic(!isPublic)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
                        isPublic
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 dark:text-emerald-300'
                          : 'bg-gray-800/50 border-gray-700/50 text-gray-400 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'
                      }`}
                    >
                      <Globe className="w-4 h-4" />
                      {language === 'ar' ? 'مشاركة عامة' : 'Share Publicly'}
                    </motion.button>
                  </div>
                </div>
              </div>
            </ScrollArea>

            {/* Footer */}
            <div className="relative p-6 border-t border-gray-800/50 bg-gray-900/50">
              <div className="flex justify-end gap-3">
                <Button
                  onClick={onClose}
                  variant="ghost"
                  className="text-gray-400 dark:text-muted-foreground hover:text-white"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={handleSave}
                    disabled={!noteText.trim()}
                    className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold px-6 hover:shadow-lg dark:hover:shadow-none hover:shadow-amber-500/30 disabled:opacity-50"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {language === 'ar'
                      ? (existingNote ? 'تحديث الملاحظة' : 'حفظ الملاحظة')
                      : (existingNote ? 'Update Note' : 'Save Note')}
                  </Button>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default VideoNoteModal;
