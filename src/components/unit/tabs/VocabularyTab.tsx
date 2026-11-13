import { useState, useEffect, useRef } from "react";
import { BookOpen, Plus, Trash2, Sparkles, Volume2, X } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/AuthContext";
import { toast } from "react-hot-toast";

interface VocabularyWord {
  id: string;
  word: string;
  meaning_arabic: string;
  example_sentence: string | null;
  phonetic: string | null;
  secondary_level: string;
  unit_name: string;
  unit_id?: string;
  order_index: number;
  created_at: string;
}

interface VocabularyTabProps {
  unitId?: string;
}

export default function VocabularyTab({ unitId }: VocabularyTabProps) {
  const { adminRole } = useAuth();
  const isSuperAdmin = adminRole === "super_admin";
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state
  const [newWord, setNewWord] = useState({
    word: "",
    meaning_arabic: "",
    example_sentence: "",
    phonetic: "",
  });

  // Fetch vocabulary words
  const fetchWords = async () => {
    if (!unitId) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("unit_vocabulary")
        .select("*")
        .eq("unit_id", unitId)
        .order("order_index", { ascending: true });

      if (error) throw error;
      setWords(data || []);
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (unitId) fetchWords();
  }, [unitId]);

  // Add vocabulary word
  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !unitId) return;

    if (!newWord.word.trim() || !newWord.meaning_arabic.trim()) {
      toast.error("Word and Arabic meaning are required");
      return;
    }

    try {
      const payload = {
        unit_id: unitId,
        word: newWord.word.trim(),
        meaning_arabic: newWord.meaning_arabic.trim(),
        example_sentence: newWord.example_sentence.trim() || null,
        phonetic: newWord.phonetic.trim() || null,
        order_index: words.length,
      };

      const { error } = await supabase.from("unit_vocabulary").insert([payload]);

      if (error) throw error;

      toast.success("Word added successfully!");
      setShowAddModal(false);
      setNewWord({ word: "", meaning_arabic: "", example_sentence: "", phonetic: "" });
      fetchWords();
    } catch (error: any) {
      console.error("Error adding word:", error);
      toast.error(`Failed to add word: ${error?.message || "Unknown error"}`);
    }
  };

  // Delete vocabulary word
  const handleDeleteWord = async (wordId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm("Are you sure you want to delete this word?")) return;

    try {
      const { error } = await supabase.from("unit_vocabulary").delete().eq("id", wordId);
      if (error) throw error;

      toast.success("Word deleted successfully");
      fetchWords();
    } catch (error) {
      console.error("Error deleting word:", error);
      toast.error("Failed to delete word");
    }
  };

  // Speak word using TTS
  const speakWord = (word: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = "en-US";
      utterance.rate = 0.9;
      speechSynthesis.speak(utterance);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Add Word Button - Super Admin Only */}
      {isSuperAdmin && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Word
          </button>
        </div>
      )}

      {words.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="relative">
            <div className="absolute inset-0 bg-green-400/20 blur-3xl rounded-full animate-pulse" />
            <div className="relative bg-gradient-to-br from-green-500 to-emerald-600 p-6 rounded-full mb-6 shadow-2xl">
              <BookOpen className="h-16 w-16 text-white" />
            </div>
          </div>
          <h3 className="text-3xl font-bold text-gray-800 dark:text-foreground dark:text-white mb-3">
            📚 Vocabulary Coming Soon
          </h3>
          <p className="text-lg text-muted-foreground max-w-md mb-6 leading-relaxed">
            Key words and terms with pronunciation will be added here to help you learn effectively!
          </p>
          <div className="flex items-center gap-2 bg-green-100 dark:bg-green-500/15 dark:bg-green-900/30 text-green-700 dark:text-green-400 dark:text-green-300 px-5 py-3 rounded-full font-medium">
            <Sparkles className="h-5 w-5 animate-bounce" />
            <span>Stay tuned for updates!</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {words.map((word, index) => (
            <div
              key={word.id}
              className="modern-card p-5 group relative hover:border-green-500/50 transition-all duration-300"
            >
              {/* Delete Button - Super Admin Only */}
              {isSuperAdmin && (
                <button
                  onClick={() => handleDeleteWord(word.id)}
                  className="absolute top-3 right-3 p-2 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:bg-red-900/20 rounded-lg transition-colors z-10"
                  title="Delete word"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              {/* Word Number */}
              <div className="absolute top-3 left-3 w-7 h-7 bg-green-100 dark:bg-green-500/15 dark:bg-green-900/30 text-green-700 dark:text-green-400 dark:text-green-300 rounded-full flex items-center justify-center text-xs font-bold">
                {index + 1}
              </div>

              <div className="pt-6">
                {/* Word */}
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-foreground dark:text-white">
                    {word.word}
                  </h3>
                  {word.phonetic && (
                    <span className="text-sm text-muted-foreground dark:text-slate-400 italic">
                      /{word.phonetic}/
                    </span>
                  )}
                  <button
                    onClick={() => speakWord(word.word)}
                    className="p-1.5 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-500/10 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                    title="Listen to pronunciation"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Arabic Meaning */}
                <div className="mb-2">
                  <span className="text-base font-medium text-green-700 dark:text-green-400 dark:text-green-400" dir="rtl">
                    {word.meaning_arabic}
                  </span>
                </div>

                {/* Example Sentence */}
                {word.example_sentence && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-border dark:border-slate-800">
                    <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 italic leading-relaxed">
                      "{word.example_sentence}"
                    </p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-brand-navy/80 flex items-center justify-center z-50 p-4">
          <div className="bg-card dark:bg-slate-900 rounded-xl max-w-md w-full p-6 shadow-2xl border border-border dark:border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground dark:text-white">Add New Word</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 hover:bg-muted dark:hover:bg-slate-800 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddWord} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-muted-foreground dark:text-slate-300 mb-1">
                  English Word <span className="text-red-500 dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newWord.word}
                  onChange={(e) => setNewWord({ ...newWord, word: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg"
                  placeholder="e.g., Abandon"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-muted-foreground dark:text-slate-300 mb-1">
                  Arabic Meaning <span className="text-red-500 dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newWord.meaning_arabic}
                  onChange={(e) => setNewWord({ ...newWord, meaning_arabic: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg"
                  placeholder="e.g., to abandon, to give up on"
                  dir="rtl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-muted-foreground dark:text-slate-300 mb-1">
                  Phonetic <span className="text-slate-400 dark:text-muted-foreground">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={newWord.phonetic}
                  onChange={(e) => setNewWord({ ...newWord, phonetic: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg"
                  placeholder="e.g., əˈbændən"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-muted-foreground dark:text-slate-300 mb-1">
                  Example Sentence <span className="text-slate-400 dark:text-muted-foreground">(Optional)</span>
                </label>
                <textarea
                  value={newWord.example_sentence}
                  onChange={(e) => setNewWord({ ...newWord, example_sentence: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg"
                  rows={2}
                  placeholder="e.g., He decided to abandon the project."
                  dir="ltr"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-white/15 dark:border-slate-600 rounded-lg hover:bg-muted dark:hover:bg-slate-800 text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-gold-primary flex-1 px-4 py-2 rounded-lg"
                >
                  Add Word
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}