import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useVideoNotes, VideoNote, NoteSummary } from '../hooks/useVideoNotes';
import { NoteCard } from '../components/NoteCard';
import { 
  BookOpen, Search, Filter, Grid, List, Clock, 
  Pin, Star, ChevronDown, Sparkles, StickyNote,
  BarChart3, Calendar, Trash2, GraduationCap, Layers,
  Bookmark, Heart, ArrowRight, X, Plus
} from 'lucide-react';
import { Input, Button, Badge, ScrollArea, Separator, Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui';
import { VideoNoteModal } from '../components/VideoNoteModal';
import { useLanguage } from '../contexts/LanguageContext';

// View modes
const VIEW_MODES = {
  grid: 'grid',
  list: 'list',
  timeline: 'timeline'
} as const;

// Filter types
const FILTER_TYPES = {
  all: 'all',
  pinned: 'pinned',
  important: 'important',
  recent: 'recent'
} as const;

export const StudentNotebook: React.FC = () => {
  const { language, t, dir } = useLanguage();
  const navigate = useNavigate();
  const {
    notes,
    summaries,
    stats,
    loading,
    COLOR_OPTIONS,
    fetchNotes,
    fetchSummaries,
    deleteNote,
    togglePin,
    toggleImportant,
    searchNotes,
    groupedNotes
  } = useVideoNotes();

  const [viewMode, setViewMode] = useState<keyof typeof VIEW_MODES>('grid');
  const [activeFilter, setActiveFilter] = useState<keyof typeof FILTER_TYPES>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<VideoNote | null>(null);
  const [showStats, setShowStats] = useState(true);

  const filterTypeLabels: Record<string, string> = {
    all: language === 'ar' ? 'الكل' : 'All',
    pinned: language === 'ar' ? 'المثبتة' : 'Pinned',
    important: language === 'ar' ? 'المهمة' : 'Important',
    recent: language === 'ar' ? 'الأخيرة' : 'Recent',
  };

  // Load notes on mount
  useEffect(() => {
    fetchNotes();
    fetchSummaries();
  }, [fetchNotes, fetchSummaries]);

  // Filter notes based on active filter
  const filteredNotes = React.useMemo(() => {
    let filtered = notes;

    // Apply search filter
    if (searchQuery.trim()) {
      // Search results are already filtered by the API
    }

    // Apply type filter
    switch (activeFilter) {
      case 'pinned':
        filtered = filtered.filter(n => n.is_pinned);
        break;
      case 'important':
        filtered = filtered.filter(n => n.is_important);
        break;
      case 'recent':
        filtered = filtered.slice(0, 10);
        break;
      default:
        break;
    }

    // Apply course/chapter filter
    if (selectedCourse) {
      filtered = filtered.filter(n => n.course_id === selectedCourse);
    }
    if (selectedChapter) {
      filtered = filtered.filter(n => n.chapter_id === selectedChapter);
    }

    return filtered;
  }, [notes, activeFilter, searchQuery, selectedCourse, selectedChapter]);

  // Handle search
  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    if (query.trim()) {
      searchNotes(query);
    } else {
      fetchNotes();
    }
  }, [searchNotes, fetchNotes]);

  // Handle jump to video
  const handleJumpToVideo = useCallback((note: VideoNote) => {
    let path = `/courses/${note.course_id}`;
    if (note.chapter_id) {
      path += `/learn?chapter=${note.chapter_id}&video=${note.video_id}&t=${note.timestamp_seconds}`;
    } else {
      path += `?video=${note.video_id}&t=${note.timestamp_seconds}`;
    }
    navigate(path);
  }, [navigate]);

  // Handle delete
  const handleDelete = useCallback(async (noteId: string) => {
    if (window.confirm(language === 'ar' ? 'متأكد إنك عايز تمسح دي الملاحظة؟' : 'Are you sure you want to delete this note?')) {
      await deleteNote(noteId, selectedCourse || undefined, selectedChapter || undefined);
    }
  }, [deleteNote, selectedCourse, selectedChapter, language]);

  // Handle edit
  const handleEdit = useCallback((note: VideoNote) => {
    setEditingNote(note);
    setIsEditModalOpen(true);
  }, []);

  // Get unique courses from notes
  const courses = React.useMemo(() => {
    const courseMap = new Map();
    notes.forEach(note => {
      if (note.course_id && !courseMap.has(note.course_id)) {
        courseMap.set(note.course_id, {
          id: note.course_id,
          name: note.course_name || (language === 'ar' ? 'كورس مش معروف' : 'Unknown Course')
        });
      }
    });
    return Array.from(courseMap.values());
  }, [notes]);

  // Get chapters for selected course
  const chapters = React.useMemo(() => {
    if (!selectedCourse) return [];
    const chapterMap = new Map();
    notes
      .filter(n => n.course_id === selectedCourse)
      .forEach(note => {
        if (note.chapter_id && !chapterMap.has(note.chapter_id)) {
          chapterMap.set(note.chapter_id, {
            id: note.chapter_id,
            name: note.chapter_name || (language === 'ar' ? 'فصل مش معروف' : 'Unknown Chapter')
          });
        }
      });
    return Array.from(chapterMap.values());
  }, [notes, selectedCourse]);

  // Stats Card Component
  const StatCard: React.FC<{
    icon: React.ReactNode;
    label: string;
    value: number;
    color: string;
  }> = ({ icon, label, value, color }) => (
    <motion.div
      whileHover={{ y: -4 }}
      className={`p-4 rounded-xl bg-gradient-to-br ${color} bg-opacity-10 border border-gray-800/50 backdrop-blur-sm`}
    >
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-white/10 dark:bg-white/[0.06]">{icon}</div>
        <div>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-xs text-gray-400 dark:text-muted-foreground">{label}</p>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-[#050505] pb-12">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-[128px] animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-[128px] animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <motion.div
                animate={{ 
                  rotate: [0, 5, -5, 0],
                  scale: [1, 1.05, 1]
                }}
                transition={{ duration: 4, repeat: Infinity }}
                className="p-4 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-600 shadow-xl dark:shadow-none shadow-amber-500/20"
              >
                <BookOpen className="w-8 h-8 text-black" />
              </motion.div>
              <div>
                <h1 className="text-3xl font-bold text-white">{language === 'ar' ? 'دفتر الطالب' : 'My Notebook'}</h1>
                <p className="text-gray-400 dark:text-muted-foreground mt-1">
                  {language === 'ar'
                    ? `${stats?.total_notes || 0} ملاحظات فيديو متزامنة عبر ${stats?.courses_with_notes || 0} كورسات`
                    : `${stats?.total_notes || 0} synchronized video notes across ${stats?.courses_with_notes || 0} courses`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* View Mode Toggle */}
              <div className="flex items-center bg-gray-900/50 border border-gray-800/50 rounded-xl p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-gray-800 text-white' : 'text-gray-500 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'}`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-gray-800 text-white' : 'text-gray-500 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'}`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('timeline')}
                  className={`p-2 rounded-lg transition-colors ${viewMode === 'timeline' ? 'bg-gray-800 text-white' : 'text-gray-500 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'}`}
                >
                  <Clock className="w-4 h-4" />
                </button>
              </div>

              {/* Stats Toggle */}
              <button
                onClick={() => setShowStats(!showStats)}
                className={`p-2 rounded-xl border transition-colors ${showStats ? 'bg-gray-800 border-gray-700 text-white' : 'border-gray-800 text-gray-500 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200'}`}
              >
                <BarChart3 className="w-5 h-5" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Stats Section */}
        <AnimatePresence>
          {showStats && stats && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-8"
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                  icon={<StickyNote className="w-5 h-5 text-blue-400 dark:text-blue-300" />}
                  label={language === 'ar' ? 'إجمالي الملاحظات' : 'Total Notes'}
                  value={stats.total_notes}
                  color="from-blue-500/20 to-blue-600/10"
                />
                <StatCard
                  icon={<Pin className="w-5 h-5 text-amber-400 dark:text-amber-300" />}
                  label={language === 'ar' ? 'المثبتة' : 'Pinned'}
                  value={stats.pinned_notes}
                  color="from-amber-500/20 to-amber-600/10"
                />
                <StatCard
                  icon={<Star className="w-5 h-5 text-red-400 dark:text-red-300" />}
                  label={language === 'ar' ? 'المهمة' : 'Important'}
                  value={stats.important_notes}
                  color="from-red-500/20 to-red-600/10"
                />
                <StatCard
                  icon={<Calendar className="w-5 h-5 text-emerald-400 dark:text-emerald-300" />}
                  label={language === 'ar' ? 'ده الأسبوع' : 'This Week'}
                  value={stats.notes_this_week}
                  color="from-emerald-500/20 to-emerald-600/10"
                />
              </div>

              {/* Most Active Course */}
              {stats.most_active_course && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 p-4 rounded-xl bg-gradient-to-r from-amber-500/10 to-yellow-600/10 border border-amber-500/20"
                >
                  <div className="flex items-center gap-3">
                    <GraduationCap className="w-6 h-6 text-amber-400 dark:text-amber-300" />
                    <div>
                      <p className="text-sm text-gray-400 dark:text-muted-foreground">{language === 'ar' ? 'الكورس الأكثر نشاطاً' : 'Most Active Course'}</p>
                      <p className="text-lg font-semibold text-white">
                        {stats.most_active_course.name}
                        <span className="text-sm text-gray-500 dark:text-muted-foreground font-normal ml-2">
                          {language === 'ar' ? `(${stats.most_active_course.count} ملاحظات)` : `(${stats.most_active_course.count} notes)`}
                        </span>
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 dark:text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={language === 'ar' ? 'دوّر في ملاحظاتك...' : 'Search your notes...'}
              className="pl-12 pr-4 py-6 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 text-lg focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                onClick={() => handleSearch('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-muted-foreground hover:text-gray-300 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Pills */}
            <div className="flex items-center gap-2">
              {Object.entries(FILTER_TYPES).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveFilter(key as keyof typeof FILTER_TYPES)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    activeFilter === key
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-black'
                      : 'bg-gray-900/50 text-gray-400 dark:text-muted-foreground hover:text-white border border-gray-800/50'
                  }`}
                >
                  {filterTypeLabels[key] || key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
              ))}
            </div>

            <Separator orientation="vertical" className="h-6 bg-gray-800" />

            {/* Course Filter */}
            {courses.length > 0 && (
              <select
                value={selectedCourse || ''}
                onChange={(e) => {
                  setSelectedCourse(e.target.value || null);
                  setSelectedChapter(null);
                }}
                className="px-4 py-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{language === 'ar' ? 'كل الكورسات' : 'All Courses'}</option>
                {courses.map(course => (
                  <option key={course.id} value={course.id} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{course.name}</option>
                ))}
              </select>
            )}

            {/* Chapter Filter */}
            {chapters.length > 0 && (
              <select
                value={selectedChapter || ''}
                onChange={(e) => setSelectedChapter(e.target.value || null)}
                className="px-4 py-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{language === 'ar' ? 'كل الفصول' : 'All Chapters'}</option>
                {chapters.map(chapter => (
                  <option key={chapter.id} value={chapter.id} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{chapter.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Notes Display */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full"
            />
          </div>
        ) : filteredNotes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <motion.div
              animate={{ 
                rotate: [0, 10, -10, 0],
                scale: [1, 1.1, 1]
              }}
              transition={{ duration: 2, repeat: Infinity }}
              className="w-24 h-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-amber-500/20 to-yellow-600/20 flex items-center justify-center"
            >
              <BookOpen className="w-12 h-12 text-amber-400 dark:text-amber-300" />
            </motion.div>
            <h3 className="text-2xl font-semibold text-white mb-2">
              {searchQuery 
                ? (language === 'ar' ? 'مفيش ملاحظات مطابقة' : 'No notes found')
                : (language === 'ar' ? 'دفترك فارغ' : 'Your notebook is empty')}
            </h3>
            <p className="text-gray-400 dark:text-muted-foreground max-w-md mx-auto">
              {searchQuery 
                ? (language === 'ar' ? 'جرّب مصطلح بحث مختلف أو امسح عوامل التصفية' : 'Try a different search term or clear the filters')
                : (language === 'ar' ? 'ابدأ بمشاهدة الفيديوهات وأضف ملاحظات في اللحظات المهمة. هتظهر ملاحظاتك هنا منظمة حسب الكورس.' : 'Start watching videos and add notes at important moments. Your notes will appear here organized by course.')}
            </p>
            {searchQuery && (
              <Button
                onClick={() => handleSearch('')}
                variant="outline"
                className="mt-4 border-gray-700 text-gray-400 dark:text-muted-foreground hover:text-white"
              >
                {language === 'ar' ? 'مسح البحث' : 'Clear Search'}
              </Button>
            )}
          </motion.div>
        ) : (
          <>
            {/* Results count */}
            <div className="flex items-center justify-between mb-4">
              <p className="text-gray-400 dark:text-muted-foreground">
                {language === 'ar'
                  ? <>عرض <span className="text-white font-semibold">{filteredNotes.length}</span> ملاحظات</>
                  : <>Showing <span className="text-white font-semibold">{filteredNotes.length}</span> notes</>}
              </p>
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-muted-foreground">
                <Sparkles className="w-4 h-4" />
                {language === 'ar' ? 'انقر على أي ملاحظة للانتقال إلى دي اللحظة في الفيديو' : 'Click any note to jump to that moment in the video'}
              </div>
            </div>

            {/* Grid View */}
            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredNotes.map((note, index) => (
                  <motion.div
                    key={note.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <NoteCard
                      note={note}
                      onJumpToVideo={handleJumpToVideo}
                      onDelete={handleDelete}
                      onTogglePin={togglePin}
                      onToggleImportant={toggleImportant}
                      onEdit={handleEdit}
                      variant="default"
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {/* List View */}
            {viewMode === 'list' && (
              <div className="space-y-3">
                {filteredNotes.map((note, index) => (
                  <motion.div
                    key={note.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <NoteCard
                      note={note}
                      onJumpToVideo={handleJumpToVideo}
                      onDelete={handleDelete}
                      onTogglePin={togglePin}
                      onToggleImportant={toggleImportant}
                      onEdit={handleEdit}
                      variant="compact"
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {/* Timeline View - Grouped by Course/Chapter */}
            {viewMode === 'timeline' && (
              <div className="space-y-8">
                {groupedNotes.map((group, groupIndex) => (
                  <motion.div
                    key={`${group.courseId}-${group.chapterId}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: groupIndex * 0.1 }}
                  >
                    {/* Group Header */}
                    <div className="flex items-center gap-3 mb-4 pb-2 border-b border-gray-800">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600">
                        <GraduationCap className="w-5 h-5 text-black" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{group.courseName || (language === 'ar' ? 'غير مصنف' : 'Uncategorized')}</h3>
                        {group.chapterName && (
                          <p className="text-sm text-gray-500 dark:text-muted-foreground">{group.chapterName}</p>
                        )}
                      </div>
                      <Badge className="ml-auto bg-gray-800 text-gray-400 dark:text-muted-foreground">
                        {language === 'ar' ? `${group.notes.length} ملاحظات` : `${group.notes.length} notes`}
                      </Badge>
                    </div>

                    {/* Timeline Notes */}
                    <div className="relative">
                      {group.notes.map((note) => (
                        <NoteCard
                          key={note.id}
                          note={note}
                          onJumpToVideo={handleJumpToVideo}
                          onDelete={handleDelete}
                          onTogglePin={togglePin}
                          onToggleImportant={toggleImportant}
                          onEdit={handleEdit}
                          variant="timeline"
                        />
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Modal */}
      {editingNote && (
        <VideoNoteModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingNote(null);
          }}
          onSave={async (data) => {
            // Update note logic here
            setIsEditModalOpen(false);
            setEditingNote(null);
            await fetchNotes();
          }}
          timestamp={editingNote.timestamp_seconds}
          formattedTimestamp={editingNote.timestamp_formatted}
          videoTitle={editingNote.video_title}
          existingNote={{
            id: editingNote.id,
            noteText: editingNote.note_text,
            noteTitle: editingNote.note_title || '',
            colorTag: editingNote.color_tag,
            isPinned: editingNote.is_pinned,
            isImportant: editingNote.is_important,
            isPublic: editingNote.is_public,
            tags: editingNote.tags || []
          }}
        />
      )}
    </div>
  );
};

export default StudentNotebook;
