import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

export interface GlossaryTerm {
  id: string;
  term: string;
  definition: string;
  part_of_speech?: string;
  phonetic_spelling?: string;
  audio_url?: string;
  difficulty_level?: 'beginner' | 'intermediate' | 'advanced';
  category?: string;
  tags?: string[];
  search_count?: number;
}

export interface GlossaryExample {
  id: string;
  example_text: string;
  translation?: string;
  context_type?: string;
  source_title?: string;
  highlight_start?: number;
  highlight_end?: number;
}

export interface GlossaryTermDetail extends GlossaryTerm {
  examples: GlossaryExample[];
  synonyms: { id: string; term: string }[];
  antonyms: { id: string; term: string }[];
}

interface GlossaryHistoryItem {
  term_id: string;
  term: string;
  definition: string;
  phonetic_spelling?: string;
  is_favorite: boolean;
  notes?: string;
  viewed_count: number;
  last_viewed_at: string;
}

interface GlossaryContextType {
  isOpen: boolean;
  selectedTerm: GlossaryTermDetail | null;
  searchQuery: string;
  searchResults: GlossaryTerm[];
  history: GlossaryHistoryItem[];
  favorites: GlossaryHistoryItem[];
  isLoading: boolean;
  activeCategory: string | null;
  
  // Actions
  openGlossary: () => void;
  closeGlossary: () => void;
  toggleGlossary: () => void;
  setSearchQuery: (query: string) => void;
  selectTerm: (termId: string) => Promise<void>;
  clearSelection: () => void;
  toggleFavorite: (termId: string, isFavorite: boolean) => Promise<void>;
  addNote: (termId: string, note: string) => Promise<void>;
  setActiveCategory: (category: string | null) => void;
  playAudio: (audioUrl?: string, term?: string) => void;
  searchGlossary: (query: string, category?: string | null) => Promise<void>;
  refreshHistory: () => Promise<void>;
}

const GlossaryContext = createContext<GlossaryContextType | undefined>(undefined);

export function GlossaryProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<GlossaryTermDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlossaryTerm[]>([]);
  const [history, setHistory] = useState<GlossaryHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const openGlossary = useCallback(() => setIsOpen(true), []);
  const closeGlossary = useCallback(() => {
    setIsOpen(false);
    setSelectedTerm(null);
  }, []);
  const toggleGlossary = useCallback(() => setIsOpen(prev => !prev), []);
  const clearSelection = useCallback(() => setSelectedTerm(null), []);

  // Play audio pronunciation
  const playAudio = useCallback((audioUrl?: string, term?: string) => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.play().catch(console.error);
    } else if (term) {
      // Use Web Speech API as fallback
      const utterance = new SpeechSynthesisUtterance(term);
      utterance.lang = 'en-US';
      utterance.rate = 0.8;
      window.speechSynthesis.speak(utterance);
    }
  }, []);

  // Search glossary terms
  const searchGlossary = useCallback(async (query: string, category?: string | null) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    setIsLoading(true);
    try {
      const { supabase } = await import('../lib/supabase');
      
      // Use the search function
      const { data, error } = await supabase
        .rpc('search_glossary_terms', {
          search_query: query,
          category_filter: category,
          max_results: 20
        });

      if (error) throw error;
      setSearchResults(data || []);
    } catch (err) {
      console.error('Error searching glossary:', err);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Select a term and get full details
  const selectTerm = useCallback(async (termId: string) => {
    setIsLoading(true);
    try {
      const { supabase } = await import('../lib/supabase');
      const { getCurrentUser } = await import('../hooks/useCurrentUser');
      
      // Get term with examples
      const { data, error } = await supabase
        .rpc('get_glossary_term_with_examples', {
          term_id: termId
        });

      if (error) throw error;

      if (data) {
        const termDetail: GlossaryTermDetail = {
          ...data.term,
          examples: data.examples || [],
          synonyms: data.synonyms || [],
          antonyms: data.antonyms || []
        };
        setSelectedTerm(termDetail);

        // Record the search in history
        const user = await getCurrentUser();
        if (user) {
          await supabase.rpc('record_glossary_search', {
            p_student_id: user.id,
            p_term_id: termId
          });
        }
      }
    } catch (err) {
      console.error('Error fetching term details:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Toggle favorite status
  const toggleFavorite = useCallback(async (termId: string, isFavorite: boolean) => {
    try {
      const { supabase } = await import('../lib/supabase');
      const { getCurrentUser } = await import('../hooks/useCurrentUser');
      const user = await getCurrentUser();
      
      if (!user) return;

      const { error } = await supabase
        .from('student_glossary_history')
        .upsert({
          student_id: user.id,
          term_id: termId,
          is_favorite: isFavorite
        }, {
          onConflict: 'student_id,term_id'
        });

      if (error) throw error;
      
      // Refresh history
      await refreshHistory();
    } catch (err) {
      console.error('Error toggling favorite:', err);
    }
  }, []);

  // Add note to term
  const addNote = useCallback(async (termId: string, note: string) => {
    try {
      const { supabase } = await import('../lib/supabase');
      const { getCurrentUser } = await import('../hooks/useCurrentUser');
      const user = await getCurrentUser();
      
      if (!user) return;

      const { error } = await supabase
        .from('student_glossary_history')
        .upsert({
          student_id: user.id,
          term_id: termId,
          notes: note
        }, {
          onConflict: 'student_id,term_id'
        });

      if (error) throw error;
      
      await refreshHistory();
    } catch (err) {
      console.error('Error adding note:', err);
    }
  }, []);

  // Refresh history
  const refreshHistory = useCallback(async () => {
    try {
      const { supabase } = await import('../lib/supabase');
      const { getCurrentUser } = await import('../hooks/useCurrentUser');
      const user = await getCurrentUser();
      
      if (!user) return;

      const { data, error } = await supabase
        .rpc('get_student_glossary_history', {
          p_student_id: user.id,
          favorites_only: false,
          max_results: 50
        });

      if (error) throw error;
      setHistory(data || []);
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  }, []);

  // Get favorites from history
  const favorites = useMemo(() => 
    history.filter(item => item.is_favorite),
    [history]
  );

  // Load history on mount
  React.useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const value: GlossaryContextType = {
    isOpen,
    selectedTerm,
    searchQuery,
    searchResults,
    history,
    favorites,
    isLoading,
    activeCategory,
    openGlossary,
    closeGlossary,
    toggleGlossary,
    setSearchQuery: (query: string) => {
      setSearchQuery(query);
      searchGlossary(query, activeCategory);
    },
    selectTerm,
    clearSelection,
    toggleFavorite,
    addNote,
    setActiveCategory: (category: string | null) => {
      setActiveCategory(category);
      if (searchQuery) {
        searchGlossary(searchQuery, category);
      }
    },
    playAudio,
    searchGlossary,
    refreshHistory
  };

  return (
    <GlossaryContext.Provider value={value}>
      {children}
    </GlossaryContext.Provider>
  );
}

export function useGlossaryContext() {
  const context = useContext(GlossaryContext);
  if (context === undefined) {
    throw new Error('useGlossaryContext must be used within a GlossaryProvider');
  }
  return context;
}
