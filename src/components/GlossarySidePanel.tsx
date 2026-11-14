import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGlossaryContext, GlossaryTerm, GlossaryExample } from '../contexts/GlossaryContext';
import { 
  Search, X, Volume2, Heart, BookOpen, Clock, 
  ChevronRight, Star, BookMarked, Tag, ArrowLeft,
  PlayCircle, Headphones, Lightbulb, Layers, Filter,
  MoreHorizontal, Sparkles
} from 'lucide-react';
import { Input, Button, Badge, ScrollArea, Separator } from './ui';
import { sanitizeTextInput, validateSafeText } from '../utils/sanitize';
import { useLanguage } from '../contexts/LanguageContext';

// Arabic label maps for data-driven values
const DIFFICULTY_AR: Record<string, string> = {
  beginner: 'مبتدئ',
  intermediate: 'متوسط',
  advanced: 'متقدم',
};

const POS_AR: Record<string, string> = {
  noun: 'اسم',
  verb: 'فعل',
  adjective: 'صفة',
  adverb: 'ظرف',
  phrase: 'عبارة',
};

const CATEGORY_AR: Record<string, string> = {
  grammar: 'القواعد',
  vocabulary: 'المفردات',
  expressions: 'التعبيرات',
};

// Categories for filtering
const CATEGORIES = [
  { id: 'all', label: 'All Terms', icon: Layers, color: 'from-gray-500 to-gray-600' },
  { id: 'grammar', label: 'Grammar', icon: BookOpen, color: 'from-blue-500 to-blue-600' },
  { id: 'vocabulary', label: 'Vocabulary', icon: BookMarked, color: 'from-emerald-500 to-emerald-600' },
  { id: 'expressions', label: 'Expressions', icon: Sparkles, color: 'from-purple-500 to-purple-600' },
];

// Difficulty levels
const DIFFICULTY_LEVELS = [
  { value: 'beginner', label: 'Beginner', color: 'bg-emerald-500/20 text-emerald-400' },
  { value: 'intermediate', label: 'Intermediate', color: 'bg-yellow-500/20 text-yellow-400' },
  { value: 'advanced', label: 'Advanced', color: 'bg-red-500/20 text-red-400' },
];

// Part of speech colors
const POS_COLORS: Record<string, string> = {
  noun: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  verb: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  adjective: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  adverb: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  phrase: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
};

// Search Result Item Component
const SearchResultItem: React.FC<{
  term: GlossaryTerm;
  onClick: () => void;
}> = ({ term, onClick }) => {
  const { language, t, dir } = useLanguage();
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <motion.div
      className="group relative p-4 rounded-xl cursor-pointer overflow-hidden"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {/* Golden shimmer background on hover */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-amber-500/0 via-amber-500/10 to-amber-500/0"
        initial={{ x: '-100%', opacity: 0 }}
        animate={{ 
          x: isHovered ? '100%' : '-100%', 
          opacity: isHovered ? 1 : 0 
        }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
      />
      
      {/* Border glow */}
      <motion.div
        className="absolute inset-0 rounded-xl border border-amber-500/0"
        animate={{ borderColor: isHovered ? 'rgba(245, 158, 11, 0.5)' : 'rgba(245, 158, 11, 0)' }}
        transition={{ duration: 0.2 }}
      />
      
      <div className="relative z-10">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h4 className="font-semibold text-white group-hover:text-amber-400 transition-colors">
              {term.term}
            </h4>
            {term.phonetic_spelling && (
              <p className="text-xs text-gray-500 font-mono mt-0.5">
                {term.phonetic_spelling}
              </p>
            )}
          </div>
          {term.part_of_speech && (
            <Badge className={`${POS_COLORS[term.part_of_speech] || 'bg-gray-700 text-gray-400'} text-xs`}>
              {language === 'ar' ? POS_AR[term.part_of_speech] || term.part_of_speech : term.part_of_speech}
            </Badge>
          )}
        </div>
        <p className="text-sm text-gray-400 mt-2 line-clamp-2 group-hover:text-gray-300 transition-colors">
          {term.definition}
        </p>
        <div className="flex items-center gap-2 mt-2">
          {term.difficulty_level && (
            <Badge className={`${DIFFICULTY_LEVELS.find(d => d.value === term.difficulty_level)?.color} text-xs border-0`}>
              {language === 'ar' ? DIFFICULTY_AR[term.difficulty_level] || term.difficulty_level : term.difficulty_level}
            </Badge>
          )}
          <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-amber-400 ml-auto transition-colors" />
        </div>
      </div>
    </motion.div>
  );
};

// Example Card Component
const ExampleCard: React.FC<{
  example: GlossaryExample;
  term: string;
}> = ({ example, term }) => {
  const { language, t, dir } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);

  // Highlight the term in the example
  const renderHighlightedExample = () => {
    if (example.highlight_start !== undefined && example.highlight_end !== undefined) {
      const before = example.example_text.slice(0, example.highlight_start);
      const highlighted = example.example_text.slice(example.highlight_start, example.highlight_end + 1);
      const after = example.example_text.slice(example.highlight_end + 1);
      
      return (
        <>
          {before}
          <span className="bg-amber-500/30 text-amber-300 px-1 rounded font-semibold">
            {highlighted}
          </span>
          {after}
        </>
      );
    }
    
    // Fallback: try to find the term and highlight it
    const lowerExample = example.example_text.toLowerCase();
    const lowerTerm = term.toLowerCase();
    const index = lowerExample.indexOf(lowerTerm);
    
    if (index !== -1) {
      const before = example.example_text.slice(0, index);
      const highlighted = example.example_text.slice(index, index + term.length);
      const after = example.example_text.slice(index + term.length);
      
      return (
        <>
          {before}
          <span className="bg-amber-500/30 text-amber-300 px-1 rounded font-semibold">
            {highlighted}
          </span>
          {after}
        </>
      );
    }
    
    return example.example_text;
  };

  return (
    <motion.div 
      className="p-4 rounded-xl bg-gray-800/50 border border-gray-700/50 backdrop-blur-sm"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-500/20 shrink-0">
          <PlayCircle className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex-1">
          <p className="text-sm text-white leading-relaxed">
            {renderHighlightedExample()}
          </p>
          {example.translation && (
            <motion.div
              initial={false}
              animate={{ height: isExpanded ? 'auto' : 0, opacity: isExpanded ? 1 : 0 }}
              className="overflow-hidden"
            >
              <p className="text-sm text-gray-500 mt-2 italic border-r-2 border-amber-500/50 pr-3">
                {example.translation}
              </p>
            </motion.div>
          )}
          <div className="flex items-center justify-between mt-2">
            {example.source_title && (
              <span className="text-xs text-gray-600">
                {language === 'ar' ? 'من: ' : 'From: '}{example.source_title}
              </span>
            )}
            {example.translation && (
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-xs text-amber-400 hover:text-amber-300 transition-colors"
              >
                {language === 'ar'
                  ? (isExpanded ? 'إخفاء الترجمة' : 'عرض الترجمة')
                  : (isExpanded ? 'Hide translation' : 'Show translation')}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// Term Detail View Component
const TermDetailView: React.FC<{
  onBack: () => void;
}> = ({ onBack }) => {
  const { language, t, dir } = useLanguage();
  const { selectedTerm, playAudio, toggleFavorite, favorites, addNote, isLoading } = useGlossaryContext();
  const [isFavorite, setIsFavorite] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (selectedTerm) {
      const fav = favorites.find(f => f.term_id === selectedTerm.id);
      setIsFavorite(!!fav);
      if (fav?.notes) setNoteText(fav.notes);
    }
  }, [selectedTerm, favorites]);

  const handlePlayAudio = () => {
    if (isPlaying) return;
    setIsPlaying(true);
    playAudio(selectedTerm?.audio_url, selectedTerm?.term);
    setTimeout(() => setIsPlaying(false), 2000);
  };

  const handleToggleFavorite = async () => {
    if (!selectedTerm) return;
    await toggleFavorite(selectedTerm.id, !isFavorite);
    setIsFavorite(!isFavorite);
  };

  const handleSaveNote = async () => {
    if (!selectedTerm) return;
    
    // Validate note content
    const error = validateSafeText(noteText, 'Note');
    if (error) {
      console.warn(error);
      return;
    }
    
    // Sanitize before saving
    const safeNote = sanitizeTextInput(noteText);
    await addNote(selectedTerm.id, safeNote);
    setShowNoteInput(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full"
        />
      </div>
    );
  }

  if (!selectedTerm) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-6 border-b border-gray-800/50">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-400 hover:text-amber-400 transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">{language === 'ar' ? 'ارجع لـ النتائج' : 'Back to results'}</span>
        </button>

        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-3xl font-bold text-white">{selectedTerm.term}</h2>
            {selectedTerm.phonetic_spelling && (
              <p className="text-lg text-gray-500 font-mono mt-1">
                {selectedTerm.phonetic_spelling}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={handlePlayAudio}
              className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 text-black shadow-lg shadow-amber-500/30"
            >
              <motion.div
                animate={isPlaying ? { scale: [1, 1.2, 1] } : {}}
                transition={{ duration: 0.5, repeat: isPlaying ? Infinity : 0 }}
              >
                <Volume2 className="w-5 h-5" />
              </motion.div>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={handleToggleFavorite}
              className={`p-3 rounded-xl border transition-colors ${
                isFavorite 
                  ? 'bg-red-500/20 border-red-500/50 text-red-400' 
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-amber-500/50 hover:text-amber-400'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
            </motion.button>
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mt-4">
          {selectedTerm.part_of_speech && (
            <Badge className={`${POS_COLORS[selectedTerm.part_of_speech] || 'bg-gray-700 text-gray-400'}`}>
              {language === 'ar' ? POS_AR[selectedTerm.part_of_speech] || selectedTerm.part_of_speech : selectedTerm.part_of_speech}
            </Badge>
          )}
          {selectedTerm.difficulty_level && (
            <Badge className={DIFFICULTY_LEVELS.find(d => d.value === selectedTerm.difficulty_level)?.color}>
              {language === 'ar' ? DIFFICULTY_AR[selectedTerm.difficulty_level] || selectedTerm.difficulty_level : selectedTerm.difficulty_level}
            </Badge>
          )}
          {selectedTerm.category && (
            <Badge className="bg-gray-800 text-gray-400 border-gray-700">
              {language === 'ar' ? CATEGORY_AR[selectedTerm.category] || selectedTerm.category : selectedTerm.category}
            </Badge>
          )}
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          {/* Definition */}
          <div>
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              {language === 'ar' ? 'التعريف' : 'Definition'}
            </h3>
            <p className="text-lg text-white leading-relaxed">
              {selectedTerm.definition}
            </p>
          </div>

          {/* Synonyms & Antonyms */}
          {(selectedTerm.synonyms?.length > 0 || selectedTerm.antonyms?.length > 0) && (
            <>
              <Separator className="bg-gray-800" />
              <div className="grid grid-cols-2 gap-4">
                {selectedTerm.synonyms?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-emerald-400 mb-2 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {language === 'ar' ? 'المرادفات' : 'Synonyms'}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedTerm.synonyms.map((syn) => (
                        <Badge key={syn.id} className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          {syn.term}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {selectedTerm.antonyms?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-red-400 mb-2 flex items-center gap-1">
                      <X className="w-3 h-3" />
                      {language === 'ar' ? 'المتضادات' : 'Antonyms'}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedTerm.antonyms.map((ant) => (
                        <Badge key={ant.id} className="bg-red-500/10 text-red-400 border-red-500/30">
                          {ant.term}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Examples */}
          {selectedTerm.examples?.length > 0 && (
            <>
              <Separator className="bg-gray-800" />
              <div>
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" />
                  {language === 'ar' ? 'أمثلة استخدام' : 'Usage Examples'}
                </h3>
                <div className="space-y-3">
                  {selectedTerm.examples.map((example, index) => (
                    <motion.div
                      key={example.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <ExampleCard example={example} term={selectedTerm.term} />
                    </motion.div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Personal Notes */}
          <Separator className="bg-gray-800" />
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <BookMarked className="w-4 h-4" />
                {language === 'ar' ? 'ملاحظاتك' : 'Your Notes'}
              </h3>
              <button
                onClick={() => setShowNoteInput(!showNoteInput)}
                className="text-xs text-amber-400 hover:text-amber-300 transition-colors"
              >
                {language === 'ar'
                  ? (showNoteInput ? 'إلغاء' : noteText ? 'تعديل' : 'ضيف ملاحظة')
                  : (showNoteInput ? 'Cancel' : noteText ? 'Edit' : 'Add note')}
              </button>
            </div>
            
            {showNoteInput ? (
              <div className="space-y-2">
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={language === 'ar' ? 'أضف ملاحظاتك الشخصية حول ده المصطلح...' : 'Add your personal notes about this term...'}
                  className="w-full p-3 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder:text-gray-500 focus:border-amber-500/50 focus:outline-none resize-none"
                  rows={3}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    onClick={() => setShowNoteInput(false)}
                    variant="ghost"
                    className="text-gray-400 hover:text-white"
                    size="sm"
                  >
                    {language === 'ar' ? 'إلغاء' : 'Cancel'}
                  </Button>
                  <Button
                    onClick={handleSaveNote}
                    className="bg-amber-500 text-black hover:bg-amber-400"
                    size="sm"
                  >
                    {language === 'ar' ? 'حفظ الملاحظة' : 'Save Note'}
                  </Button>
                </div>
              </div>
            ) : noteText ? (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <p className="text-sm text-gray-300">{noteText}</p>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">
                {language === 'ar' ? 'مفيش ملاحظات بعد. انقر على "ضيف ملاحظة" لإنشاء واحدة.' : 'No notes yet. Click "Add note" to create one.'}
              </p>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
};

// History Item Component
const HistoryItem: React.FC<{
  item: { term_id: string; term: string; definition: string; is_favorite: boolean };
  onClick: () => void;
}> = ({ item, onClick }) => {
  return (
    <motion.button
      onClick={onClick}
      className="w-full p-3 rounded-lg bg-gray-800/50 border border-gray-700/50 hover:border-amber-500/30 hover:bg-gray-800 transition-all text-left group"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      <div className="flex items-center justify-between">
        <span className="font-medium text-white group-hover:text-amber-400 transition-colors">
          {item.term}
        </span>
        {item.is_favorite && <Star className="w-4 h-4 text-amber-400 fill-current" />}
      </div>
      <p className="text-xs text-gray-500 mt-1 line-clamp-1">{item.definition}</p>
    </motion.button>
  );
};

// Main Glossary Side Panel Component
export const GlossarySidePanel: React.FC = () => {
  const { language, t, dir } = useLanguage();
  const {
    isOpen,
    closeGlossary,
    searchQuery,
    setSearchQuery,
    searchResults,
    selectedTerm,
    selectTerm,
    clearSelection,
    history,
    activeCategory,
    setActiveCategory,
    isLoading
  } = useGlossaryContext();

  const searchInputRef = useRef<HTMLInputElement>(null);

  const categoryLabels: Record<string, string> = {
    all: language === 'ar' ? 'كل المصطلحات' : 'All Terms',
    grammar: language === 'ar' ? 'القواعد' : 'Grammar',
    vocabulary: language === 'ar' ? 'المفردات' : 'Vocabulary',
    expressions: language === 'ar' ? 'التعبيرات' : 'Expressions',
  };

  // Focus search input when panel opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeGlossary}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />

          {/* Side Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-gradient-to-b from-gray-900 via-gray-900 to-gray-950 border-l border-gray-800/50 shadow-2xl z-50 flex flex-col"
          >
            {/* Panel Header */}
            <div className="p-4 border-b border-gray-800/50 bg-gray-900/50 backdrop-blur-xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600">
                    <BookOpen className="w-5 h-5 text-black" />
                  </div>
                  <div>
                    <h2 className="font-bold text-white">{language === 'ar' ? 'المعجم الذكي' : 'Smart Glossary'}</h2>
                    <p className="text-xs text-gray-500">{language === 'ar' ? 'قاموس تفاعلي' : 'Interactive Dictionary'}</p>
                  </div>
                </div>
                <button
                  onClick={closeGlossary}
                  className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <Input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={language === 'ar' ? 'دوّر على كلمة أو عبارة...' : 'Search for a word or phrase...'}
                  className="pl-10 pr-10 bg-gray-800/50 border-gray-700/50 text-white placeholder:text-gray-500 focus:border-amber-500/50 focus:ring-amber-500/20"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Category Filter */}
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1 scrollbar-hide">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = (cat.id === 'all' && !activeCategory) || activeCategory === cat.id;
                  
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id === 'all' ? null : cat.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                        isActive
                          ? `bg-gradient-to-r ${cat.color} text-white`
                          : 'bg-gray-800/50 text-gray-400 hover:bg-gray-800 hover:text-gray-300'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {categoryLabels[cat.id] || cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                {selectedTerm ? (
                  <motion.div
                    key="detail"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="h-full"
                  >
                    <TermDetailView onBack={clearSelection} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="list"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-full flex flex-col"
                  >
                    <ScrollArea className="flex-1">
                      <div className="p-4">
                        {/* Search Results */}
                        {searchQuery && (
                          <>
                            <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
                              <Search className="w-4 h-4" />
                              {language === 'ar'
                                ? (isLoading ? 'بندوّر...' : `النتائج (${searchResults.length})`)
                                : (isLoading ? 'Searching...' : `Results (${searchResults.length})`)}
                            </h3>
                            
                            {isLoading ? (
                              <div className="flex items-center justify-center py-8">
                                <motion.div
                                  animate={{ rotate: 360 }}
                                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                                  className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full"
                                />
                              </div>
                            ) : searchResults.length > 0 ? (
                              <div className="space-y-2">
                                {searchResults.map((term) => (
                                  <SearchResultItem
                                    key={term.id}
                                    term={term}
                                    onClick={() => selectTerm(term.id)}
                                  />
                                ))}
                              </div>
                            ) : (
                              <div className="text-center py-8 text-gray-500">
                                <Search className="w-12 h-12 mx-auto mb-3 opacity-50" />
                                <p>{language === 'ar' ? 'مفيش نتائج' : 'No results found'}</p>
                                <p className="text-sm mt-1">{language === 'ar' ? 'جرّب مصطلح بحث مختلف' : 'Try a different search term'}</p>
                              </div>
                            )}
                          </>
                        )}

                        {/* Recent History */}
                        {!searchQuery && history.length > 0 && (
                          <>
                            <h3 className="text-sm font-semibold text-gray-400 mb-3 flex items-center gap-2">
                              <Clock className="w-4 h-4" />
                              {language === 'ar' ? 'آخر عمليات البحث' : 'Recent Searches'}
                            </h3>
                            <div className="space-y-2">
                              {history.slice(0, 5).map((item) => (
                                <HistoryItem
                                  key={item.term_id}
                                  item={item}
                                  onClick={() => selectTerm(item.term_id)}
                                />
                              ))}
                            </div>
                          </>
                        )}

                        {/* Empty State */}
                        {!searchQuery && history.length === 0 && (
                          <div className="text-center py-12">
                            <motion.div
                              animate={{ 
                                scale: [1, 1.1, 1],
                                rotate: [0, 5, -5, 0]
                              }}
                              transition={{ duration: 2, repeat: Infinity }}
                              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-600/20 flex items-center justify-center"
                            >
                              <BookOpen className="w-8 h-8 text-amber-400" />
                            </motion.div>
                            <h3 className="text-lg font-semibold text-white mb-2">
                              {language === 'ar' ? 'مرحباً بك في المعجم الذكي' : 'Welcome to Smart Glossary'}
                            </h3>
                            <p className="text-sm text-gray-500 max-w-xs mx-auto">
                              {language === 'ar' ? 'دوّر على أي كلمة أو عبارة لعرض التعريفات والأمثلة والاستماع إلى النطق.' : 'Search for any word or expression to see definitions, examples, and hear pronunciation.'}
                            </p>
                            
                            {/* Quick Categories */}
                            <div className="mt-6 grid grid-cols-2 gap-2 max-w-xs mx-auto">
                              {CATEGORIES.filter(c => c.id !== 'all').map((cat) => {
                                const Icon = cat.icon;
                                return (
                                  <button
                                    key={cat.id}
                                    onClick={() => {
                                      setActiveCategory(cat.id);
                                      setSearchQuery(' ');
                                    }}
                                    className={`p-3 rounded-xl bg-gradient-to-r ${cat.color} bg-opacity-10 border border-gray-700/50 hover:border-amber-500/30 transition-all text-left group`}
                                  >
                                    <Icon className="w-5 h-5 text-white mb-2" />
                                    <span className="text-xs font-medium text-white">{categoryLabels[cat.id] || cat.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Panel Footer */}
            <div className="p-3 border-t border-gray-800/50 bg-gray-900/30 text-center">
              <p className="text-xs text-gray-600">
              {language === 'ar' ? (
                <>اضغط <kbd className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">⌘K</kbd> أو <kbd className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">Ctrl+K</kbd> لفتح المعجم</>
              ) : (
                <>Press <kbd className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">⌘K</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">Ctrl+K</kbd> to open glossary</>
              )}
            </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

// Glossary Trigger Button Component
export const GlossaryTrigger: React.FC<{
  className?: string;
}> = ({ className }) => {
  const { toggleGlossary } = useGlossaryContext();

  return (
    <motion.button
      onClick={toggleGlossary}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      aria-label="فتح القاموس والمصطلحات"
      title="القاموس والمصطلحات"
      className={`fixed right-4 bottom-24 z-30 md:right-24 p-4 rounded-full bg-gradient-to-br from-amber-500 to-yellow-600 text-black shadow-xl shadow-amber-500/30 hover:shadow-amber-500/50 transition-shadow ${className}`}
    >
      <BookOpen className="w-6 h-6" aria-hidden="true" />
    </motion.button>
  );
};

export default GlossarySidePanel;
