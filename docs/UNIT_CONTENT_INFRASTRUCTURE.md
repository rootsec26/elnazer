# Al-Nazer Platform - Unit Content Infrastructure Setup

## ✅ Completed Tasks

### 1. TypeScript Types Created

#### A. Extended Database Types (`src/types/database.ts`)
Added TypeScript definitions for the following tables:
- `unit_videos` - Video content for educational units
- `unit_files` - File attachments for units (PDFs, docs, etc.)
- `unit_vocabulary` - Vocabulary/glossary for English learning
- `unit_announcements` - Announcements specific to units
- `student_mistakes` - Student quiz mistake tracking

Each table includes:
- `Row` type - for reading data
- `Insert` type - for creating new records
- `Update` type - for modifying existing records

#### B. Specialized Unit Types (`src/types/units.ts`)
Created comprehensive types for unit content management:
- `UnitVideo`, `UnitVideoInsert`, `UnitVideoUpdate`
- `UnitFile`, `UnitFileInsert`, `UnitFileUpdate`
- `UnitVocabulary`, `UnitVocabularyInsert`, `UnitVocabularyUpdate`
- `UnitAnnouncement`, `UnitAnnouncementInsert`, `UnitAnnouncementUpdate`
- `Grade`, `GradeInsert`, `GradeUpdate` - for student performance tracking
- `UnitWithContent` - extended unit type with content counts
- `UnitTabType` - union type for the 5 tabs: 'videos' | 'files' | 'vocabulary' | 'quizzes' | 'announcements'
- `UnitContentState` - interface for managing tab content state

### 2. Supabase Client Configuration (`src/lib/supabase.ts`)

#### Environment Variables
Updated to use Next.js convention:
- `NEXT_PUBLIC_SUPABASE_URL` (previously `VITE_SUPABASE_URL`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (previously `VITE_SUPABASE_ANON_KEY`)

#### Client Setup
- Using `@supabase/ssr` with `createBrowserClient`
- Cookie-based session storage (required for Edge Middleware)
- 1-year cookie expiration
- Lax same-site policy for security

#### Helper Functions
- `checkSupabaseConnection()` - Health check for database connectivity
- `chatHelpers` - Complete chat system with CRUD operations
- `realtimeHelpers` - Real-time subscriptions for messages and updates

### 3. Database Schema Reference

Based on `supabase/schema.sql` and `supabase/vocabulary_schema.sql`:

#### Core Tables (Already in Schema)
- `units` - Educational units structure
- `quizzes` - Quiz definitions
- `quiz_questions` - Individual quiz questions
- `quiz_attempts` - Student quiz attempts

#### New Tables (To Be Created in Supabase)
The following tables need to be created in your Supabase database:

```sql
-- Unit Videos
CREATE TABLE unit_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  duration INTEGER, -- in seconds
  order_index INTEGER DEFAULT 0,
  secondary_level TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unit Files
CREATE TABLE unit_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL, -- 'pdf', 'docx', 'pptx', etc.
  file_size INTEGER, -- in bytes
  order_index INTEGER DEFAULT 0,
  secondary_level TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unit Vocabulary
CREATE TABLE unit_vocabulary (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  meaning_arabic TEXT NOT NULL,
  example_sentence TEXT,
  phonetic TEXT,
  audio_url TEXT,
  order_index INTEGER DEFAULT 0,
  secondary_level TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unit Announcements
CREATE TABLE unit_announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  announcement_type TEXT DEFAULT 'general', -- 'general', 'urgent', 'academic', 'important'
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grades (for student performance tracking)
CREATE TABLE grades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id UUID REFERENCES quizzes(id) ON DELETE SET NULL,
  assignment_id UUID,
  exam_id UUID,
  score DECIMAL NOT NULL,
  max_score DECIMAL NOT NULL,
  grade_type TEXT NOT NULL, -- 'quiz', 'assignment', 'exam', 'participation'
  subject TEXT NOT NULL,
  unit_name TEXT,
  secondary_level TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 📁 Project Structure

```
src/
├── types/
│   ├── database.ts          # Main database types (extended with new tables)
│   └── units.ts             # Specialized unit content types
├── lib/
│   └── supabase.ts          # Supabase client with helpers
└── pages/
    └── UnitContentPage.tsx  # (To be created in next phase)
```

## 🔧 Environment Setup

### Required Environment Variables
Create or update your `.env.local` file:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### Installation
Dependencies are already configured in `package.json`:
- `@supabase/supabase-js` - Core Supabase client
- `@supabase/ssr` - SSR-compatible client with cookie support

## 🚀 Next Steps

### Immediate Actions Required:

1. **Create Database Tables in Supabase**
   - Run the SQL schema provided above in Supabase SQL Editor
   - Enable RLS on all new tables
   - Create appropriate RLS policies

2. **Create Storage Buckets** (in Supabase Storage)
   - `unit-videos` - For video files
   - `unit-files` - For PDFs and documents
   - `vocabulary-audio` - For pronunciation audio files

3. **Create Indexes** for performance:
   ```sql
   CREATE INDEX idx_unit_videos_unit_id ON unit_videos(unit_id);
   CREATE INDEX idx_unit_files_unit_id ON unit_files(unit_id);
   CREATE INDEX idx_unit_vocabulary_unit_id ON unit_vocabulary(unit_id);
   CREATE INDEX idx_unit_announcements_unit_id ON unit_announcements(unit_id);
   CREATE INDEX idx_grades_student_id ON grades(student_id);
   ```

## 📋 Ready for Phase 2

The infrastructure is now ready for:
- Building the 5-tab unit content page (Videos, Files, Vocabulary, Quizzes, Announcements)
- Implementing CRUD operations for each content type
- Adding real-time updates for announcements
- Creating grade tracking and analytics
- Building admin interfaces for content management

## 🔐 Security Notes

- All new tables should have RLS enabled
- Students can view published content
- Only admins can create/update/delete content
- Students can only view their own grades
- Real-time subscriptions respect RLS policies

## 📝 Type Usage Examples

```typescript
// Import types
import { UnitVideo, UnitFile, UnitVocabulary, UnitAnnouncement, UnitTabType } from '@/types/units';
import { UnitWithContent, UnitContentState } from '@/types/units';
import { supabase } from '@/lib/supabase';

// Fetch unit videos
const { data: videos } = await supabase
  .from('unit_videos')
  .select('*')
  .eq('unit_id', unitId)
  .order('order_index');

// Type-safe state management
const [contentState, setContentState] = useState<UnitContentState>({
  videos: [],
  files: [],
  vocabulary: [],
  quizzes: [],
  announcements: [],
  loading: false,
  error: null
});
```

---

**Status**: ✅ Infrastructure Complete - Ready for UI Development Phase
**Date**: 2026-06-28
**Next Phase**: Build Unit Content Page with 5 Tabs