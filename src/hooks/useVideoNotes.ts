import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface VideoNote {
  id: string;
  video_id: string;
  video_title: string;
  course_id: string | null;
  course_name: string | null;
  chapter_id: string | null;
  chapter_name: string | null;
  timestamp_seconds: number;
  timestamp_formatted: string;
  note_text: string;
  note_title: string | null;
  color_tag: 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'pink';
  is_pinned: boolean;
  is_important: boolean;
  is_public: boolean;
  created_at: string;
  tags: string[];
}

export interface NoteStats {
  total_notes: number;
  pinned_notes: number;
  important_notes: number;
  public_notes: number;
  courses_with_notes: number;
  chapters_with_notes: number;
  notes_this_week: number;
  notes_this_month: number;
  favorite_color: string | null;
  most_active_course: {
    id: string;
    name: string;
    count: number;
  } | null;
}

export interface NoteSummary {
  student_id: string;
  course_id: string | null;
  course_name: string | null;
  chapter_id: string | null;
  chapter_name: string | null;
  total_notes: number;
  pinned_notes: number;
  important_notes: number;
  last_note_date: string;
  first_timestamp: number;
  last_timestamp: number;
}

const COLOR_OPTIONS = [
  { value: 'blue', label: 'Blue', class: 'bg-blue-500', gradient: 'from-blue-500 to-blue-600' },
  { value: 'green', label: 'Green', class: 'bg-emerald-500', gradient: 'from-emerald-500 to-emerald-600' },
  { value: 'yellow', label: 'Yellow', class: 'bg-yellow-500', gradient: 'from-yellow-500 to-yellow-600' },
  { value: 'orange', label: 'Orange', class: 'bg-orange-500', gradient: 'from-orange-500 to-orange-600' },
  { value: 'red', label: 'Red', class: 'bg-red-500', gradient: 'from-red-500 to-red-600' },
  { value: 'purple', label: 'Purple', class: 'bg-purple-500', gradient: 'from-purple-500 to-purple-600' },
  { value: 'pink', label: 'Pink', class: 'bg-pink-500', gradient: 'from-pink-500 to-pink-600' },
] as const;

export function useVideoNotes() {
  const [notes, setNotes] = useState<VideoNote[]>([]);
  const [summaries, setSummaries] = useState<NoteSummary[]>([]);
  const [stats, setStats] = useState<NoteStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Format seconds to HH:MM:SS
  const formatTimestamp = useCallback((seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // Fetch notes for a specific course/chapter
  const fetchNotes = useCallback(async (courseId?: string, chapterId?: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error: fetchError } = await supabase
        .rpc('get_student_notes', {
          p_student_id: user.id,
          p_course_id: courseId || null,
          p_chapter_id: chapterId || null,
          p_limit: 100
        });

      if (fetchError) throw fetchError;
      setNotes(data || []);
    } catch (err) {
      console.error('Error fetching video notes:', err);
      setError('Failed to load notes');
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch all note summaries (organized by course/chapter)
  const fetchSummaries = useCallback(async () => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('student_notes_summary')
        .select('*')
        .eq('student_id', user.id)
        .order('last_note_date', { ascending: false });

      if (error) throw error;
      setSummaries(data || []);
    } catch (err) {
      console.error('Error fetching note summaries:', err);
    }
  }, []);

  // Fetch note statistics
  const fetchStats = useCallback(async () => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const { data, error } = await supabase
        .rpc('get_student_note_stats', {
          p_student_id: user.id
        });

      if (error) throw error;
      setStats(data);
    } catch (err) {
      console.error('Error fetching note stats:', err);
    }
  }, []);

  // Add new note
  const addNote = useCallback(async (noteData: {
    videoId: string;
    videoTitle: string;
    courseId?: string;
    courseName?: string;
    chapterId?: string;
    chapterName?: string;
    timestampSeconds: number;
    noteText: string;
    noteTitle?: string;
    colorTag?: string;
  }) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .rpc('add_video_note', {
          p_student_id: user.id,
          p_video_id: noteData.videoId,
          p_video_title: noteData.videoTitle,
          p_course_id: noteData.courseId || null,
          p_course_name: noteData.courseName || null,
          p_chapter_id: noteData.chapterId || null,
          p_chapter_name: noteData.chapterName || null,
          p_timestamp_seconds: noteData.timestampSeconds,
          p_note_text: noteData.noteText,
          p_note_title: noteData.noteTitle || null,
          p_color_tag: noteData.colorTag || 'blue'
        });

      if (error) throw error;
      
      // Refresh notes
      await fetchNotes(noteData.courseId, noteData.chapterId);
      await fetchSummaries();
      await fetchStats();
      
      return data;
    } catch (err) {
      console.error('Error adding note:', err);
      throw err;
    }
  }, [fetchNotes, fetchSummaries, fetchStats]);

  // Delete note
  const deleteNote = useCallback(async (noteId: string, courseId?: string, chapterId?: string) => {
    try {
      const { error } = await supabase
        .from('video_notes')
        .delete()
        .eq('id', noteId);

      if (error) throw error;
      
      // Refresh
      await fetchNotes(courseId, chapterId);
      await fetchSummaries();
      await fetchStats();
    } catch (err) {
      console.error('Error deleting note:', err);
      throw err;
    }
  }, [fetchNotes, fetchSummaries, fetchStats]);

  // Update note
  const updateNote = useCallback(async (noteId: string, updates: {
    noteText?: string;
    noteTitle?: string;
    colorTag?: string;
    isPublic?: boolean;
  }, courseId?: string, chapterId?: string) => {
    try {
      const { error } = await supabase
        .from('video_notes')
        .update({
          note_text: updates.noteText,
          note_title: updates.noteTitle,
          color_tag: updates.colorTag,
          is_public: updates.isPublic,
          updated_at: new Date().toISOString()
        })
        .eq('id', noteId);

      if (error) throw error;
      
      await fetchNotes(courseId, chapterId);
    } catch (err) {
      console.error('Error updating note:', err);
      throw err;
    }
  }, [fetchNotes]);

  // Toggle pin status
  const togglePin = useCallback(async (noteId: string, courseId?: string, chapterId?: string) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .rpc('toggle_note_pin', {
          p_note_id: noteId,
          p_student_id: user.id
        });

      if (error) throw error;
      
      await fetchNotes(courseId, chapterId);
      await fetchSummaries();
      
      return data;
    } catch (err) {
      console.error('Error toggling pin:', err);
      throw err;
    }
  }, [fetchNotes, fetchSummaries]);

  // Toggle important status
  const toggleImportant = useCallback(async (noteId: string, courseId?: string, chapterId?: string) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .rpc('toggle_note_important', {
          p_note_id: noteId,
          p_student_id: user.id
        });

      if (error) throw error;
      
      await fetchNotes(courseId, chapterId);
      await fetchSummaries();
      
      return data;
    } catch (err) {
      console.error('Error toggling important:', err);
      throw err;
    }
  }, [fetchNotes, fetchSummaries]);

  // Search notes
  const searchNotes = useCallback(async (query: string) => {
    if (!query.trim()) {
      await fetchNotes();
      return;
    }

    setLoading(true);
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .rpc('search_video_notes', {
          p_student_id: user.id,
          p_search_query: query,
          p_limit: 20
        });

      if (error) throw error;
      setNotes(data || []);
    } catch (err) {
      console.error('Error searching notes:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchNotes]);

  // Add tag to note
  const addTag = useCallback(async (noteId: string, tag: string) => {
    try {
      const { error } = await supabase
        .from('video_note_tags')
        .insert({ note_id: noteId, tag: tag.toLowerCase().trim() });

      if (error) throw error;
    } catch (err) {
      console.error('Error adding tag:', err);
    }
  }, []);

  // Remove tag from note
  const removeTag = useCallback(async (noteId: string, tag: string) => {
    try {
      const { error } = await supabase
        .from('video_note_tags')
        .delete()
        .eq('note_id', noteId)
        .eq('tag', tag.toLowerCase().trim());

      if (error) throw error;
    } catch (err) {
      console.error('Error removing tag:', err);
    }
  }, []);

  // Get notes at specific timestamp (for video navigation)
  const getNotesAtTimestamp = useCallback(async (videoId: string, timestamp: number, windowSeconds: number = 5) => {
    try {
      const { data, error } = await supabase
        .rpc('get_notes_at_timestamp', {
          p_video_id: videoId,
          p_timestamp: timestamp,
          p_window_seconds: windowSeconds
        });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Error fetching notes at timestamp:', err);
      return [];
    }
  }, []);

  // Navigate to video at specific timestamp
  const navigateToNote = useCallback((note: VideoNote, navigate: (path: string) => void) => {
    // Build URL with timestamp parameter
    let path = `/courses/${note.course_id}`;
    if (note.chapter_id) {
      path += `/content?chapter=${note.chapter_id}&video=${note.video_id}&t=${note.timestamp_seconds}`;
    } else {
      path += `?video=${note.video_id}&t=${note.timestamp_seconds}`;
    }
    
    navigate(path);
  }, []);

  // Group notes by course/chapter for organization
  const groupedNotes = useCallback(() => {
    const grouped: Record<string, {
      courseId: string | null;
      courseName: string | null;
      chapterId: string | null;
      chapterName: string | null;
      notes: VideoNote[];
    }> = {};

    notes.forEach(note => {
      const key = `${note.course_id || 'uncategorized'}-${note.chapter_id || 'no-chapter'}`;
      
      if (!grouped[key]) {
        grouped[key] = {
          courseId: note.course_id,
          courseName: note.course_name,
          chapterId: note.chapter_id,
          chapterName: note.chapter_name,
          notes: []
        };
      }
      
      grouped[key].notes.push(note);
    });

    // Sort notes within each group by timestamp
    Object.values(grouped).forEach(group => {
      group.notes.sort((a, b) => a.timestamp_seconds - b.timestamp_seconds);
    });

    return Object.values(grouped).sort((a, b) => {
      // Pinned notes first, then by most recent
      const aPinned = a.notes.some(n => n.is_pinned);
      const bPinned = b.notes.some(n => n.is_pinned);
      if (aPinned !== bPinned) return bPinned ? 1 : -1;
      return 0;
    });
  }, [notes]);

  // Load initial data
  useEffect(() => {
    fetchSummaries();
    fetchStats();
  }, [fetchSummaries, fetchStats]);

  return {
    notes,
    summaries,
    stats,
    loading,
    error,
    COLOR_OPTIONS,
    formatTimestamp,
    fetchNotes,
    fetchSummaries,
    fetchStats,
    addNote,
    deleteNote,
    updateNote,
    togglePin,
    toggleImportant,
    searchNotes,
    addTag,
    removeTag,
    getNotesAtTimestamp,
    navigateToNote,
    groupedNotes: groupedNotes()
  };
}

export default useVideoNotes;
