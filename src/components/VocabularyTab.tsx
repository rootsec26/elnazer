import { useState, useEffect } from "react";
import { Volume2, BookOpen, Trash2, Plus, Search, Speaker } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "react-hot-toast";

interface VocabularyWord {
  id: string;
  word: string;
  meaning_arabic: string;
  example_sentence: string | null;
  phonetic: string | null;
  audio_url: string | null;
  secondary_level: string;
  unit_name: string;
  order_index: number;
  created_at: string;
}

interface VocabularyTabProps {
  secondaryLevel: string;
  unitName: string;
}

export default function VocabularyTab({ secondaryLevel, unitName }: VocabularyTabProps) {
  const { user, isAdmin, adminRole } = useAuth();
  const [vocabulary, setVocabulary] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const isSuperAdmin = adminRole === "super_admin";

  // New word form state
  const [newWord, setNewWord] = useState({
    word: "",
    meaning_arabic: "",
    example_sentence: "",
    phonetic: "",
  });

  useEffect(() => {
    if (secondaryLevel && unitName) {
      fetchVocabulary();
    }
  }, [secondaryLevel, unitName]);

  const fetchVocabulary = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("vocabulary")
        .select("*")
        .eq("secondary_level", secondaryLevel)
        .eq("unit_name", unitName)
        .order("order_index", { ascending: true })
        .order("word", { ascending: true });

      if (error) throw error;
      setVocabulary(data || []);
    } catch (error) {
      console.error("Error fetching vocabulary:", error);
      toast.error("Failed to load vocabulary");
    } finally {
      setLoading(false);
    }
  };

  const handleSpeak = (word: string, wordId: string) => {
    if (!window.speechSynthesis) {
      toast.error("Text-to-speech is not supported in your browser");
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US"; // English (US)
    utterance.rate = 0.9; // Slightly slower for learning
    utterance.pitch = 1;
    utterance.volume = 1;

    // Try to find an English voice
    const voices = window.speechSynthesis.getVoices();
    const englishVoice = voices.find((voice) => voice.lang.startsWith("en"));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.onstart = () => setSpeakingId(wordId);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    window.speechSynthesis.speak(utterance);
  };

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error("Only admins can add vocabulary");
      return;
    }

    if (!newWord.word.trim() || !newWord.meaning_arabic.trim()) {
      toast.error("Word and Arabic meaning are required");
      return;
    }

    try {
      const payload = {
        word: newWord.word.trim(),
        meaning_arabic: newWord.meaning_arabic.trim(),
        example_sentence: newWord.example_sentence.trim() || null,
        phonetic: newWord.phonetic.trim() || null,
        secondary_level: secondaryLevel,
        unit_name: unitName,
        order_index: vocabulary.length,
      };

      const { error } = await supabase.from("vocabulary").insert([payload]);

      if (error) throw error;

      toast.success("Word added successfully!");
      setShowAddModal(false);
      setNewWord({ word: "", meaning_arabic: "", example_sentence: "", phonetic: "" });
      fetchVocabulary();
    } catch (error) {
      console.error("Error adding word:", error);
      toast.error("Failed to add word");
    }
  };

  const handleDeleteWord = async (wordId: string) => {
    if (!isSuperAdmin) {
      toast.error("Only admins can delete vocabulary");
      return;
    }

    if (!confirm("Are you sure you want to delete this word?")) return;

    try {
      const { error } = await supabase.from("vocabulary").delete().eq("id", wordId);

      if (error) throw error;

      // Optimistic UI: remove from state immediately
      setVocabulary(prev => prev.filter(item => item.id !== wordId));
      toast.success("Word deleted successfully!");
    } catch (error) {
      console.error("Error deleting word:", error);
      toast.error("Failed to delete word");
    }
  };

  // Filter vocabulary based on search query
  const filteredVocabulary = vocabulary.filter((item) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      item.word.toLowerCase().includes(query) ||
      item.meaning_arabic.includes(query) ||
      item.example_sentence?.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Search and Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative flex-1 w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Search vocabulary..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
          />
        </div>

        {isSuperAdmin && (
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-gold text-black rounded-lg hover:bg-brand-gold-bright transition-colors text-sm font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Word
          </button>
        )}
      </div>

      {/* Vocabulary Count */}
      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
        <BookOpen className="w-4 h-4" />
        <span>
          {filteredVocabulary.length} {filteredVocabulary.length === 1 ? "word" : "words"}
          {searchQuery && vocabulary.length !== filteredVocabulary.length && (
            <span className="text-zinc-500">
              {" "}
              (filtered from {vocabulary.length})
            </span>
          )}
        </span>
      </div>

      {/* Vocabulary Table */}
      {filteredVocabulary.length === 0 ? (
        <div className="modern-card p-12 text-center">
          <BookOpen className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            {searchQuery ? "No Words Found" : "No Vocabulary Available"}
          </h3>
          <p className="text-slate-600 dark:text-slate-400">
            {searchQuery
              ? "Try adjusting your search query"
              : "Vocabulary words for this unit are being prepared."}
          </p>
        </div>
      ) : (
        <div className="modern-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Word
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Meaning (Arabic)
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    Example
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider w-24">
                    Listen
                  </th>
                  {isSuperAdmin && (
                    <th className="px-6 py-4 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider w-20">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredVocabulary.map((item, index) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900 dark:text-white text-base">
                          {item.word}
                        </span>
                        {item.phonetic && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            {item.phonetic}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-slate-700 dark:text-slate-300">
                        {item.meaning_arabic}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {item.example_sentence ? (
                        <span className="text-sm text-slate-600 dark:text-slate-400 italic">
                          {item.example_sentence}
                        </span>
                      ) : (
                        <span className="text-sm text-slate-400 dark:text-slate-600 italic">
                          No example
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleSpeak(item.word, item.id)}
                        disabled={speakingId === item.id}
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition-all ${
                          speakingId === item.id
                            ? "bg-brand-gold text-black scale-110"
                            : "bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 hover:scale-105"
                        }`}
                        title={speakingId === item.id ? "Playing..." : "Listen to pronunciation"}
                      >
                        {speakingId === item.id ? (
                          <Speaker className="w-5 h-5 animate-pulse" />
                        ) : (
                          <Volume2 className="w-5 h-5" />
                        )}
                      </button>
                    </td>
                    {isSuperAdmin && (
                      <td className="px-6 py-4 text-center">
                        <button
                          onClick={() => handleDeleteWord(item.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete word"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Word Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-brand-navy/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl max-w-md w-full p-6 shadow-2xl dark:shadow-none border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Add New Word
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewWord({ word: "", meaning_arabic: "", example_sentence: "", phonetic: "" });
                }}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleAddWord} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1">
                  Word (English) *
                </label>
                <input
                  type="text"
                  required
                  value={newWord.word}
                  onChange={(e) => setNewWord({ ...newWord, word: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., Hello"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1">
                  Meaning (Arabic) *
                </label>
                <input
                  type="text"
                  required
                  value={newWord.meaning_arabic}
                  onChange={(e) => setNewWord({ ...newWord, meaning_arabic: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., hello"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1">
                  Phonetic (Optional)
                </label>
                <input
                  type="text"
                  value={newWord.phonetic}
                  onChange={(e) => setNewWord({ ...newWord, phonetic: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="e.g., /həˈloʊ/"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-1">
                  Example Sentence (Optional)
                </label>
                <textarea
                  value={newWord.example_sentence}
                  onChange={(e) => setNewWord({ ...newWord, example_sentence: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  rows={2}
                  placeholder="e.g., Hello, how are you?"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewWord({ word: "", meaning_arabic: "", example_sentence: "", phonetic: "" });
                  }}
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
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