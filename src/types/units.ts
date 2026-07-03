// Types for Unit Content Management
// These types correspond to the unit_videos, unit_files, unit_vocabulary, and unit_announcements tables
import { Quiz } from './database';

export type UnitVideo = {
  id: string;
  unit_id: string;
  title: string;
  description: string | null;
  video_url: string;
  duration: number | null; // in seconds
  order_index: number;
  secondary_level: string;
  unit_name: string;
  created_at: string;
  updated_at: string;
};

export type UnitVideoInsert = {
  id?: string;
  unit_id: string;
  title: string;
  description?: string | null;
  video_url: string;
  duration?: number | null;
  order_index?: number;
  secondary_level: string;
  unit_name: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitVideoUpdate = {
  id?: string;
  unit_id?: string;
  title?: string;
  description?: string | null;
  video_url?: string;
  duration?: number | null;
  order_index?: number;
  secondary_level?: string;
  unit_name?: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitFile = {
  id: string;
  unit_id: string;
  title: string;
  description: string | null;
  file_url: string;
  file_type: string; // e.g., 'pdf', 'docx', 'pptx'
  file_size: number | null; // in bytes
  order_index: number;
  secondary_level: string;
  unit_name: string;
  created_at: string;
  updated_at: string;
};

export type UnitFileInsert = {
  id?: string;
  unit_id: string;
  title: string;
  description?: string | null;
  file_url: string;
  file_type: string;
  file_size?: number | null;
  order_index?: number;
  secondary_level: string;
  unit_name: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitFileUpdate = {
  id?: string;
  unit_id?: string;
  title?: string;
  description?: string | null;
  file_url?: string;
  file_type?: string;
  file_size?: number | null;
  order_index?: number;
  secondary_level?: string;
  unit_name?: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitVocabulary = {
  id: string;
  unit_id: string;
  word: string;
  meaning_arabic: string;
  example_sentence: string | null;
  phonetic: string | null;
  audio_url: string | null;
  order_index: number;
  secondary_level: string;
  unit_name: string;
  created_at: string;
  updated_at: string;
};

export type UnitVocabularyInsert = {
  id?: string;
  unit_id: string;
  word: string;
  meaning_arabic: string;
  example_sentence?: string | null;
  phonetic?: string | null;
  audio_url?: string | null;
  order_index?: number;
  secondary_level: string;
  unit_name: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitVocabularyUpdate = {
  id?: string;
  unit_id?: string;
  word?: string;
  meaning_arabic?: string;
  example_sentence?: string | null;
  phonetic?: string | null;
  audio_url?: string | null;
  order_index?: number;
  secondary_level?: string;
  unit_name?: string;
  created_at?: string;
  updated_at?: string;
};

export type UnitAnnouncement = {
  id: string;
  unit_id: string;
  title: string;
  content: string;
  announcement_type: 'general' | 'urgent' | 'academic' | 'important';
  is_active: boolean;
  priority: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type UnitAnnouncementInsert = {
  id?: string;
  unit_id: string;
  title: string;
  content: string;
  announcement_type?: 'general' | 'urgent' | 'academic' | 'important';
  is_active?: boolean;
  priority?: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type UnitAnnouncementUpdate = {
  id?: string;
  unit_id?: string;
  title?: string;
  content?: string;
  announcement_type?: 'general' | 'urgent' | 'academic' | 'important';
  is_active?: boolean;
  priority?: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
};

// Grade type for student performance tracking
export type Grade = {
  id: string;
  student_id: string;
  quiz_id: string | null;
  assignment_id: string | null;
  exam_id: string | null;
  score: number;
  max_score: number;
  grade_type: 'quiz' | 'assignment' | 'exam' | 'participation';
  subject: string;
  unit_name: string | null;
  secondary_level: string;
  created_at: string;
  updated_at: string;
};

export type GradeInsert = {
  id?: string;
  student_id: string;
  quiz_id?: string | null;
  assignment_id?: string | null;
  exam_id?: string | null;
  score: number;
  max_score: number;
  grade_type?: 'quiz' | 'assignment' | 'exam' | 'participation';
  subject: string;
  unit_name?: string | null;
  secondary_level: string;
  created_at?: string;
  updated_at?: string;
};

export type GradeUpdate = {
  id?: string;
  student_id?: string;
  quiz_id?: string | null;
  assignment_id?: string | null;
  exam_id?: string | null;
  score?: number;
  max_score?: number;
  grade_type?: 'quiz' | 'assignment' | 'exam' | 'participation';
  subject?: string;
  unit_name?: string | null;
  secondary_level?: string;
  created_at?: string;
  updated_at?: string;
};

// Extended Unit type with content counts
export type UnitWithContent = {
  id: string;
  secondary_level: string;
  unit_name: string;
  unit_number: number | null;
  description: string | null;
  created_at: string;
  videos_count?: number;
  files_count?: number;
  vocabulary_count?: number;
  quizzes_count?: number;
  announcements_count?: number;
};

// Tab content types for the 5 tabs
export type UnitTabType = 'videos' | 'files' | 'vocabulary' | 'quizzes' | 'announcements';

export interface UnitContentState {
  videos: UnitVideo[];
  files: UnitFile[];
  vocabulary: UnitVocabulary[];
  quizzes: Quiz[];
  announcements: UnitAnnouncement[];
  loading: boolean;
  error: string | null;
}