import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Check, X, Edit2, User, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
interface TeacherProfile {
  id: string;
  avatar_url: string | null;
  hero_line1: string;
  hero_line2: string;
  hero_tagline: string;
}

// ─────────────────────────────────────────────────────────────
// Flying Text — letter-by-letter drop/fly animation
// ─────────────────────────────────────────────────────────────
function FlyingText({
  text,
  className = '',
  delay = 0,
  highlightWords = [] as string[],
}: {
  text: string;
  className?: string;
  delay?: number;
  highlightWords?: string[];
}) {
  const words = text.split(' ');

  return (
    <span className={`inline-flex flex-wrap gap-x-[0.3em] ${className}`}>
      {words.map((word, wi) => {
        const isHighlight = highlightWords.some((hw) =>
          word.toLowerCase().includes(hw.toLowerCase())
        );
        const letters = word.split('');
        return (
          <span key={wi} className="inline-flex">
            {letters.map((char, ci) => (
              <motion.span
                key={ci}
                initial={{ opacity: 0, y: -48, rotateX: -90, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{
                  duration: 0.55,
                  delay: delay + (wi * letters.length + ci) * 0.038,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={isHighlight ? 'text-brand-gold' : ''}
                style={{ display: 'inline-block', transformOrigin: 'top center' }}
              >
                {char}
              </motion.span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// Teacher Avatar (with admin upload overlay)
// ─────────────────────────────────────────────────────────────
function TeacherAvatar({
  avatarUrl,
  onUpload,
  canEdit,
}: {
  avatarUrl: string | null;
  onUpload: (file: File) => void;
  canEdit: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file only.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be under 5 MB.');
      return;
    }

    setUploading(true);
    try {
      await onUpload(file);
      toast.success("Teacher's photo updated successfully!");
    } catch (err: any) {
      toast.error('Upload failed: ' + (err.message || 'Unknown error'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative shrink-0"
    >
      {/* Glow ring */}
      <motion.div
        animate={{
          boxShadow: [
            '0 0 20px rgba(245,158,11,0.25)',
            '0 0 45px rgba(245,158,11,0.45)',
            '0 0 20px rgba(245,158,11,0.25)',
          ],
        }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -inset-1.5 rounded-2xl"
        style={{ borderRadius: '20px' }}
      />

      {/* Avatar container */}
      <div
        className="relative w-[110px] h-[110px] sm:w-[130px] sm:h-[130px] rounded-2xl overflow-hidden border-2 border-brand-gold/40"
        style={{
          background: 'linear-gradient(135deg, #1a1a1a, #0d0d0d)',
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Mr. Mohamed Abdelnaby"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-brand-gold/10 to-transparent">
            <User className="w-12 h-12 text-brand-gold/40" />
          </div>
        )}

        {/* Upload overlay (admin only) */}
        {canEdit && !uploading && (
          <button
            onClick={() => inputRef.current?.click()}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer"
            title="Upload teacher photo"
          >
            <Camera className="w-6 h-6 text-white" />
            <span className="text-white text-[10px] font-semibold tracking-wide">Update Photo</span>
          </button>
        )}

        {/* Uploading spinner overlay */}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <Loader2 className="w-7 h-7 text-brand-gold animate-spin" />
          </div>
        )}
      </div>

      {/* Admin badge */}
      {canEdit && (
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-brand-gold flex items-center justify-center shadow-lg dark:shadow-none shadow-brand-gold/40 z-10 border-2 border-[#0a0a0a] disabled:opacity-50"
          title="Edit photo"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 text-black animate-spin" />
          ) : (
            <Camera className="w-3.5 h-3.5 text-black" />
          )}
        </motion.button>
      )}

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
        disabled={uploading}
      />
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────
// Inline editable text field (admin only)
// ─────────────────────────────────────────────────────────────
function EditableField({
  value,
  onSave,
  placeholder,
  className = '',
  isTextarea = false,
}: {
  value: string;
  onSave: (val: string) => Promise<void>;
  placeholder?: string;
  className?: string;
  isTextarea?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const handleSave = async () => {
    if (!draft.trim() || draft.trim() === value) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(draft.trim());
      setEditing(false);
    } catch (err: any) {
      toast.error('Save failed: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isTextarea) handleSave();
    if (e.key === 'Escape') {
      setDraft(value);
      setEditing(false);
    }
  };

  if (!editing) {
    return (
      <span
        className={`group/edit relative inline-flex items-center gap-1 cursor-pointer ${className}`}
        onClick={() => setEditing(true)}
        title="Click to edit"
      >
        {value}
        <Edit2 className="w-3.5 h-3.5 text-brand-gold/50 opacity-0 group-hover/edit:opacity-100 transition-opacity shrink-0 ml-1" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 w-full">
      {isTextarea ? (
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={2}
          className="flex-1 px-2 py-1 text-sm bg-black/50 border border-brand-gold/50 rounded-lg text-white focus:outline-none focus:border-brand-gold resize-none"
        />
      ) : (
        <input
          autoFocus
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 px-2 py-1 bg-black/50 border border-brand-gold/50 rounded-lg text-white focus:outline-none focus:border-brand-gold"
        />
      )}
      <button
        onClick={handleSave}
        disabled={saving}
        className="shrink-0 w-6 h-6 bg-emerald-500/20 border border-emerald-500/40 rounded flex items-center justify-center hover:bg-emerald-500/30 disabled:opacity-50"
      >
        {saving ? (
          <Loader2 className="w-3 h-3 text-emerald-400 animate-spin" />
        ) : (
          <Check className="w-3 h-3 text-emerald-400" />
        )}
      </button>
      <button
        onClick={() => { setDraft(value); setEditing(false); }}
        className="shrink-0 w-6 h-6 bg-red-500/10 border border-red-500/30 rounded flex items-center justify-center hover:bg-red-500/20"
      >
        <X className="w-3 h-3 text-red-400" />
      </button>
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Widget Export
// ─────────────────────────────────────────────────────────────
interface TeacherHeroWidgetProps {
  onNavigate: (page: string, id?: string) => void;
}

export function TeacherHeroWidget({ onNavigate }: TeacherHeroWidgetProps) {
  const { isAdmin, user } = useAuth();
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [animKey, setAnimKey] = useState(0); // Re-trigger text animation on text change

  // ── Fetch teacher profile ──────────────────────────────────
  const fetchProfile = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('teacher_profile')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn('teacher_profile fetch error:', error.message);
        // Fallback if table doesn't exist yet
        setProfile({
          id: 'fallback',
          avatar_url: null,
          hero_line1: 'Master English',
          hero_line2: 'with Mr. Mohamed Abdelnaby',
          hero_tagline:
            'Select your Secondary Year to access curated English learning materials and start your journey to fluency.',
        });
        return;
      }

      if (data) {
        setProfile(data);
      }
    } catch (err) {
      console.error('TeacherHeroWidget fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // ── Upload teacher photo ────────────────────────────────────
  const handlePhotoUpload = useCallback(
    async (file: File) => {
      if (!user || !profile) throw new Error('Not authenticated');

      // Convert to base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
        };
        reader.onerror = reject;
      });

      // Try Supabase Storage first (avatars bucket)
      const fileName = `teacher/teacher-photo-${Date.now()}.${file.name.split('.').pop()}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type,
        });

      let publicUrl: string | null = null;

      if (!uploadError && uploadData) {
        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(uploadData.path);
        publicUrl = urlData.publicUrl;
      } else {
        // Fallback: use Supabase Edge Function upload-avatar if available
        try {
          const { data: fnData, error: fnError } = await supabase.functions.invoke('upload-avatar', {
            body: {
              file: base64,
              fileName: file.name,
              contentType: file.type,
              folder: 'teacher',
              resourceType: 'image',
            },
          });
          if (!fnError && fnData?.url) {
            publicUrl = fnData.url;
          }
        } catch {
          // If edge function also fails, use data URL as last resort for preview
          publicUrl = `data:${file.type};base64,${base64}`;
        }
      }

      if (!publicUrl) {
        throw new Error('Could not obtain a public URL for the uploaded image.');
      }

      // Update teacher_profile row
      const { error: updateError } = await supabase
        .from('teacher_profile')
        .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
        .eq('id', profile.id);

      if (updateError) {
        // If profile row doesn't exist, upsert
        await supabase.from('teacher_profile').upsert({
          id: profile.id,
          avatar_url: publicUrl,
          hero_line1: profile.hero_line1,
          hero_line2: profile.hero_line2,
          hero_tagline: profile.hero_tagline,
          updated_at: new Date().toISOString(),
        });
      }

      // Update local state immediately — no page refresh needed
      setProfile((prev) => prev ? { ...prev, avatar_url: publicUrl } : prev);
    },
    [user, profile]
  );

  // ── Update hero text field ──────────────────────────────────
  const updateField = useCallback(
    async (field: keyof Pick<TeacherProfile, 'hero_line1' | 'hero_line2' | 'hero_tagline'>, value: string) => {
      if (!profile) return;

      const { error } = await supabase
        .from('teacher_profile')
        .update({ [field]: value, updated_at: new Date().toISOString() })
        .eq('id', profile.id);

      if (error) throw new Error(error.message);

      setProfile((prev) => prev ? { ...prev, [field]: value } : prev);
      // Re-trigger the flying animation for updated text
      setAnimKey((k) => k + 1);
      toast.success('Hero text updated!');
    },
    [profile]
  );

  // ─────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="relative rounded-xl overflow-hidden bg-gradient-to-br from-[#111111] to-[#0a0a0a] border border-gray-800 h-44 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-brand-gold/40 animate-spin" />
      </div>
    );
  }

  const p = profile ?? {
    id: '',
    avatar_url: null,
    hero_line1: 'Master English',
    hero_line2: 'with Mr. Mohamed Abdelnaby',
    hero_tagline: 'Select your Secondary Year to start your journey to fluency.',
  };

  return (
    <motion.div
      key={animKey}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative rounded-xl overflow-hidden border border-gray-800"
      style={{
        background:
          'linear-gradient(135deg, #0e0e0e 0%, #090909 60%, #0a0a0a 100%)',
      }}
    >
      {/* Subtle background image overlay (teacher photo faint) */}
      {p.avatar_url && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-[0.08] pointer-events-none"
          style={{ backgroundImage: `url(${p.avatar_url})` }}
        />
      )}

      {/* Gold gradient overlay from bottom */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/70 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-br from-brand-gold/5 via-transparent to-brand-blue/5 pointer-events-none" />

      {/* Admin badge */}
      <AnimatePresence>
        {isAdmin && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute top-3 right-3 z-20 px-2 py-1 rounded-full text-[10px] font-bold tracking-wider bg-brand-gold/10 border border-brand-gold/30 text-brand-gold flex items-center gap-1"
          >
            <Edit2 className="w-2.5 h-2.5" /> ADMIN EDITABLE
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="relative z-10 px-6 sm:px-10 py-10 sm:py-14">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8 max-w-4xl">

          {/* Teacher Avatar */}
          <TeacherAvatar
            avatarUrl={p.avatar_url}
            onUpload={handlePhotoUpload}
            canEdit={isAdmin}
          />

          {/* Text block */}
          <div className="flex-1 min-w-0">
            {/* Admin editable hero lines / static flying text for students */}
            <h1
              className="text-3xl sm:text-5xl font-extrabold text-white leading-tight mb-3"
              style={{ perspective: '600px' }}
            >
              {isAdmin ? (
                <span className="block text-2xl sm:text-3xl">
                  <EditableField
                    value={p.hero_line1}
                    onSave={(val) => updateField('hero_line1', val)}
                    placeholder="e.g. Master English"
                    className="text-white font-extrabold"
                  />
                </span>
              ) : (
                <FlyingText
                  key={`l1-${animKey}`}
                  text={p.hero_line1}
                  delay={0.05}
                  highlightWords={[]}
                  className="block"
                />
              )}

              <span className="block mt-1">
                {isAdmin ? (
                  <EditableField
                    value={p.hero_line2}
                    onSave={(val) => updateField('hero_line2', val)}
                    placeholder="e.g. with Mr. Mohamed Abdelnaby"
                    className="text-brand-gold font-extrabold text-xl sm:text-3xl"
                  />
                ) : (
                  <FlyingText
                    key={`l2-${animKey}`}
                    text={p.hero_line2}
                    delay={0.35}
                    highlightWords={['Mr.', 'Mohamed', 'Abdelnaby']}
                    className="text-brand-gold"
                  />
                )}
              </span>
            </h1>

            {/* Tagline */}
            <div className="mb-6 text-brand-gray text-sm sm:text-base max-w-2xl leading-relaxed">
              {isAdmin ? (
                <EditableField
                  value={p.hero_tagline}
                  onSave={(val) => updateField('hero_tagline', val)}
                  placeholder="Short tagline..."
                  className="text-brand-gray text-sm sm:text-base w-full"
                  isTextarea
                />
              ) : (
                <motion.span
                  key={`tag-${animKey}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.9 }}
                >
                  {p.hero_tagline}
                </motion.span>
              )}
            </div>

            {/* CTA */}
            <motion.button
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.1 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('subjects')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright transition-colors shadow-lg dark:shadow-none shadow-brand-gold/25"
            >
              Start Learning
              <motion.span
                animate={{ x: [0, 4, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                →
              </motion.span>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
