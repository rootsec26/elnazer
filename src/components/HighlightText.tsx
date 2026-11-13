import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Volume2, BookOpen } from 'lucide-react';
import { useGlossaryContext } from '../contexts/GlossaryContext';
import { useLanguage } from '../contexts/LanguageContext';

interface GlossaryMatch {
  term: string;
  termId: string;
  start: number;
  end: number;
}

interface HighlightTextProps {
  text: string;
  className?: string;
  enableGlossary?: boolean;
  glossaryTerms?: { term: string; id: string }[];
  variant?: 'default' | 'lesson' | 'quiz';
}

// Individual highlighted word component with golden effects
const GlossaryWord: React.FC<{
  word: string;
  termId: string;
  onClick: () => void;
}> = ({ word, onClick }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.span
      className="relative inline cursor-pointer"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
    >
      {/* Golden glow background */}
      <motion.span
        className="absolute inset-0 rounded px-1 -mx-1 pointer-events-none"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ 
          opacity: isHovered ? 1 : 0,
          scale: isHovered ? 1 : 0.8
        }}
        transition={{ duration: 0.2 }}
        style={{
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.3) 0%, rgba(234, 179, 8, 0.2) 100%)',
          boxShadow: isHovered 
            ? '0 0 20px rgba(245, 158, 11, 0.4), 0 0 40px rgba(245, 158, 11, 0.2), inset 0 0 10px rgba(255, 255, 255, 0.1)' 
            : 'none',
        }}
      />
      
      {/* Sparkle effect */}
      <AnimatePresence>
        {isHovered && (
          <>
            <motion.span
              className="absolute -top-1 -right-2 pointer-events-none"
              initial={{ opacity: 0, scale: 0, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, rotate: 180 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Sparkles className="w-3 h-3 text-amber-400 dark:text-amber-300" />
            </motion.span>
            <motion.span
              className="absolute -bottom-1 -left-2 pointer-events-none"
              initial={{ opacity: 0, scale: 0, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, rotate: -180 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <Sparkles className="w-2 h-2 text-yellow-400 dark:text-yellow-300" />
            </motion.span>
          </>
        )}
      </AnimatePresence>
      
      {/* Word text with styling */}
      <motion.span
        className="relative z-10 font-medium"
        animate={{
          color: isHovered ? '#fbbf24' : '#e5e7eb',
          textShadow: isHovered 
            ? '0 0 10px rgba(251, 191, 36, 0.5), 0 0 20px rgba(245, 158, 11, 0.3)' 
            : 'none'
        }}
        transition={{ duration: 0.2 }}
        style={{
          borderBottom: isHovered ? '2px solid rgba(251, 191, 36, 0.6)' : '2px solid transparent',
        }}
      >
        {word}
      </motion.span>
    </motion.span>
  );
};

// Tooltip that appears on hover
const GlossaryTooltip: React.FC<{
  term: string;
  definition: string;
  isVisible: boolean;
}> = ({ term, definition, isVisible }) => {
  const { t } = useLanguage();
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="fixed z-50 max-w-xs pointer-events-none"
          style={{
            filter: 'drop-shadow(0 10px 30px rgba(0, 0, 0, 0.5))',
          }}
        >
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-amber-500/30 rounded-xl p-4 backdrop-blur-xl">
            {/* Glow header */}
            <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500/10 via-transparent to-amber-500/10 pointer-events-none" />
            
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <BookOpen className="w-4 h-4 text-amber-400 dark:text-amber-300" />
                <span className="font-semibold text-amber-400 dark:text-amber-300">{term}</span>
                <Volume2 className="w-3 h-3 text-gray-500 dark:text-muted-foreground ms-auto" />
              </div>
              <p className="text-sm text-gray-300 dark:text-slate-200 line-clamp-3">{definition}</p>
              <p className="text-xs text-amber-500/80 dark:text-amber-400/80 mt-2">{t("highlight.clickToLearn")}</p>
            </div>
            
            {/* Decorative corner sparkles */}
            <div className="absolute -top-1 -right-1">
              <Sparkles className="w-4 h-4 text-amber-400/60 dark:text-amber-300/60" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Main HighlightText Component
export const HighlightText: React.FC<HighlightTextProps> = ({
  text,
  className = '',
  enableGlossary = true,
  glossaryTerms = [],
  variant = 'default'
}) => {
  const { openGlossary, selectTerm } = useGlossaryContext();
  const [hoveredTerm, setHoveredTerm] = useState<{ term: string; definition: string; x: number; y: number } | null>(null);
  const [foundTerms, setFoundTerms] = useState<GlossaryMatch[]>([]);

  // Find glossary terms in text
  useEffect(() => {
    if (!enableGlossary || !glossaryTerms.length) {
      setFoundTerms([]);
      return;
    }

    const lowerText = text.toLowerCase();
    const matches: GlossaryMatch[] = [];
    const usedPositions = new Set<number>();

    // Sort terms by length (longest first) to avoid partial matches
    const sortedTerms = [...glossaryTerms].sort((a, b) => b.term.length - a.term.length);

    for (const { term, id } of sortedTerms) {
      const lowerTerm = term.toLowerCase();
      let pos = 0;
      
      while ((pos = lowerText.indexOf(lowerTerm, pos)) !== -1) {
        // Check if this position is already used by a longer term
        const isOverlapping = Array.from(usedPositions).some(
          usedPos => pos >= usedPos && pos < usedPos + term.length
        );
        
        if (!isOverlapping) {
          matches.push({
            term,
            termId: id,
            start: pos,
            end: pos + term.length
          });
          
          // Mark positions as used
          for (let i = pos; i < pos + term.length; i++) {
            usedPositions.add(i);
          }
        }
        
        pos += term.length;
      }
    }

    // Sort by position
    matches.sort((a, b) => a.start - b.start);
    setFoundTerms(matches);
  }, [text, glossaryTerms, enableGlossary]);

  // Handle term click
  const handleTermClick = useCallback((termId: string) => {
    openGlossary();
    selectTerm(termId);
  }, [openGlossary, selectTerm]);

  // Handle term hover for tooltip
  const handleTermHover = useCallback((term: string, definition: string, event: React.MouseEvent) => {
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    setHoveredTerm({
      term,
      definition,
      x: rect.left + rect.width / 2 - 150,
      y: rect.top - 100
    });
  }, []);

  const handleTermLeave = useCallback(() => {
    setHoveredTerm(null);
  }, []);

  // Render text with highlighted terms
  const renderContent = useMemo(() => {
    if (!foundTerms.length) {
      return <span className="text-gray-300 dark:text-slate-200">{text}</span>;
    }

    const elements: React.ReactNode[] = [];
    let lastIndex = 0;

    foundTerms.forEach((match, index) => {
      // Add text before match
      if (match.start > lastIndex) {
        elements.push(
          <span key={`text-${index}`} className="text-gray-300 dark:text-slate-200">
            {text.slice(lastIndex, match.start)}
          </span>
        );
      }

      // Add highlighted term
      const matchedWord = text.slice(match.start, match.end);
      const termData = glossaryTerms.find(t => t.id === match.termId);
      
      elements.push(
        <span
          key={`term-${index}`}
          onMouseEnter={(e) => termData && handleTermHover(termData.term, termData.term, e)}
          onMouseLeave={handleTermLeave}
        >
          <GlossaryWord
            word={matchedWord}
            termId={match.termId}
            onClick={() => handleTermClick(match.termId)}
          />
        </span>
      );

      lastIndex = match.end;
    });

    // Add remaining text
    if (lastIndex < text.length) {
      elements.push(
        <span key="text-end" className="text-gray-300 dark:text-slate-200">
          {text.slice(lastIndex)}
        </span>
      );
    }

    return elements;
  }, [foundTerms, text, glossaryTerms, handleTermClick, handleTermHover, handleTermLeave]);

  // Variant-specific styling
  const variantStyles = {
    default: 'leading-relaxed',
    lesson: 'leading-loose text-lg',
    quiz: 'leading-relaxed font-medium'
  };

  return (
    <>
      <span className={`${variantStyles[variant]} ${className}`}>
        {renderContent}
      </span>
      
      {/* Tooltip */}
      {hoveredTerm && (
        <div style={{ position: 'fixed', left: hoveredTerm.x, top: hoveredTerm.y, zIndex: 100 }}>
          <GlossaryTooltip
            term={hoveredTerm.term}
            definition={hoveredTerm.definition}
            isVisible={!!hoveredTerm}
          />
        </div>
      )}
    </>
  );
};

// Inline glossary search component for content pages
export const GlossarySearchInline: React.FC<{
  className?: string;
}> = ({ className }) => {
  const { openGlossary, setSearchQuery } = useGlossaryContext();
  const { t } = useLanguage();
  const [localQuery, setLocalQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localQuery.trim()) {
      setSearchQuery(localQuery);
      openGlossary();
    }
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      className={`relative ${className}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="relative">
        <input
          type="text"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          placeholder={t("highlight.searchPlaceholder")}
          className="w-full px-4 py-2 ps-10 pe-12 rounded-xl bg-gray-800/50 border border-gray-700/50 text-white placeholder:text-gray-500 dark:placeholder:text-muted-foreground focus:border-amber-500/50 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all"
        />
        <BookOpen className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-muted-foreground" />
        
        <motion.button
          type="submit"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-amber-500/20 text-amber-400 dark:text-amber-300 hover:bg-amber-500/30 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.form>
  );
};

// Quick glossary button for lessons
export const QuickGlossaryButton: React.FC<{
  selectedText?: string;
  className?: string;
}> = ({ selectedText, className }) => {
  const { openGlossary, setSearchQuery } = useGlossaryContext();
  const { t } = useLanguage();
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleSelection = () => {
      const selection = window.getSelection();
      const text = selection?.toString().trim();
      
      if (text && text.length > 0 && text.length < 50) {
        const range = selection?.getRangeAt(0);
        const rect = range?.getBoundingClientRect();
        
        if (rect) {
          setPosition({
            x: rect.left + rect.width / 2,
            y: rect.top - 50
          });
          setIsVisible(true);
        }
      } else {
        setIsVisible(false);
      }
    };

    document.addEventListener('selectionchange', handleSelection);
    return () => document.removeEventListener('selectionchange', handleSelection);
  }, []);

  const handleClick = () => {
    const selection = window.getSelection()?.toString().trim();
    if (selection) {
      setSearchQuery(selection);
      openGlossary();
      setIsVisible(false);
      window.getSelection()?.removeAllRanges();
    }
  };

  if (!isVisible && !selectedText) return null;

  return (
    <AnimatePresence>
      {(isVisible || selectedText) && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={handleClick}
          className={`fixed z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-medium shadow-xl shadow-amber-500/30 ${className}`}
          style={{
            left: position.x,
            top: position.y,
            transform: 'translateX(-50%)',
          }}
        >
          <BookOpen className="w-4 h-4" />
          <span>{t("highlight.lookUp")}</span>
          <Sparkles className="w-3 h-3" />
        </motion.button>
      )}
    </AnimatePresence>
  );
};

export default HighlightText;
