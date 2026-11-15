import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useTeacherProfile } from '../hooks/useTeacherProfile';
import { VerifiedBadge, FacebookIcon, SocialIconButton } from './TeacherIdentity';
import {
  validateSocialLinks, validatePhotoUrl, SOCIAL_PLATFORMS,
  type SocialLink,
} from '../lib/teacherProfile';
import { Camera, Plus, Trash2, Save, Loader2 } from 'lucide-react';

interface FormState {
  display_name: string;
  tagline_ar: string;
  tagline_en: string;
  bio_ar: string;
  bio_en: string;
  photo_url: string;
  experience_years: string;
  message_ar: string;
  message_en: string;
  social_links: SocialLink[];
  show_stats: boolean;
}

const EMPTY: FormState = {
  display_name: 'Mr Mido', tagline_ar: '', tagline_en: '', bio_ar: '', bio_en: '',
  photo_url: '', experience_years: '', message_ar: '', message_en: '',
  social_links: [], show_stats: true,
};

export function TeacherProfileTab() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { profile, loading } = useTeacherProfile();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile) return;
    setForm({
      display_name: profile.display_name || 'Mr Mido',
      tagline_ar: profile.tagline_ar || '',
      tagline_en: profile.tagline_en || '',
      bio_ar: profile.bio_ar || '',
      bio_en: profile.bio_en || '',
      photo_url: profile.photo_url || '',
      experience_years: profile.experience_years != null ? String(profile.experience_years) : '',
      message_ar: profile.message_ar || '',
      message_en: profile.message_en || '',
      social_links: (profile.social_links || []).map((l) => ({ ...l })),
      show_stats: profile.show_stats !== false,
    });
  }, [profile]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const setLink = (i: number, patch: Partial<SocialLink>) =>
    set('social_links', form.social_links.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const handleUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast.error(t('teacher.admin.imageOnly')); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error(t('teacher.admin.maxSize')); return; }
    if (!user) return;
    setUploading(true);
    try {
      const path = `teacher-profile/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, {
        cacheControl: '3600', upsert: true, contentType: file.type,
      });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      set('photo_url', data.publicUrl);
      toast.success(t('teacher.admin.uploaded'));
    } catch (e: any) {
      toast.error(e?.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSave = async () => {
    const linkErr = validateSocialLinks(form.social_links.filter((l) => l.url.trim()));
    if (linkErr) { toast.error(`${t('teacher.admin.invalidLink')}: ${linkErr}`); return; }
    const photoErr = validatePhotoUrl(form.photo_url);
    if (photoErr) { toast.error(`${t('teacher.admin.invalidPhoto')}: ${photoErr}`); return; }
    const years = form.experience_years.trim();
    if (years && (!/^\d+$/.test(years) || +years > 80)) {
      toast.error(t('teacher.admin.invalidYears')); return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('update_teacher_profile', {
        p_display_name: form.display_name.trim() || 'Mr Mido',
        p_tagline_ar: form.tagline_ar.trim(),
        p_tagline_en: form.tagline_en.trim(),
        p_bio_ar: form.bio_ar.trim(),
        p_bio_en: form.bio_en.trim(),
        p_photo_url: form.photo_url.trim(),
        p_experience_years: years ? parseInt(years, 10) : null,
        p_message_ar: form.message_ar.trim(),
        p_message_en: form.message_en.trim(),
        p_social_links: form.social_links.filter((l) => l.url.trim() && l.platform),
        p_show_stats: form.show_stats,
      });
      if (error) throw error;
      toast.success(t('teacher.admin.saved'));
    } catch (e: any) {
      toast.error(e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-amber-500 dark:text-amber-300" /></div>;
  }

  const inputCls = 'w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40';
  const labelCls = 'mb-1 block text-xs font-bold text-gray-600 dark:text-gray-300';

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] p-4">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t('teacher.admin.displayName')}</label>
            <input className={inputCls} dir="ltr" value={form.display_name} onChange={(e) => set('display_name', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{t('teacher.admin.years')}</label>
            <input className={inputCls} dir="ltr" inputMode="numeric" value={form.experience_years} onChange={(e) => set('experience_years', e.target.value)} placeholder="0" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t('teacher.admin.taglineEn')}</label>
            <input className={inputCls} value={form.tagline_en} onChange={(e) => set('tagline_en', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{t('teacher.admin.taglineAr')}</label>
            <input className={inputCls} dir="rtl" value={form.tagline_ar} onChange={(e) => set('tagline_ar', e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>{t('teacher.admin.bioEn')}</label>
          <textarea className={inputCls} rows={3} value={form.bio_en} onChange={(e) => set('bio_en', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>{t('teacher.admin.bioAr')}</label>
          <textarea className={inputCls} rows={3} dir="rtl" value={form.bio_ar} onChange={(e) => set('bio_ar', e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t('teacher.admin.messageEn')}</label>
            <textarea className={inputCls} rows={2} value={form.message_en} onChange={(e) => set('message_en', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{t('teacher.admin.messageAr')}</label>
            <textarea className={inputCls} rows={2} dir="rtl" value={form.message_ar} onChange={(e) => set('message_ar', e.target.value)} />
          </div>
        </div>

        {/* Photo */}
        <div>
          <label className={labelCls}>{t('teacher.admin.photo')}</label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              {t('teacher.admin.uploadPhoto')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
            {form.photo_url && (
              <img src={form.photo_url} alt={form.display_name} className="h-12 w-12 rounded-xl object-cover border border-gray-300 dark:border-gray-600" />
            )}
          </div>
          <input
            className={`${inputCls} mt-2`}
            dir="ltr"
            placeholder="/news.png or https://…"
            value={form.photo_url}
            onChange={(e) => set('photo_url', e.target.value)}
          />
        </div>

        {/* Social links editor */}
        <div>
          <label className={labelCls}>{t('teacher.admin.socialLinks')}</label>
          <div className="space-y-2">
            {form.social_links.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  className={`${inputCls} w-36`}
                  value={l.platform}
                  onChange={(e) => setLink(i, { platform: e.target.value })}
                >
                  {SOCIAL_PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <input
                  className={inputCls}
                  dir="ltr"
                  placeholder="https://…"
                  value={l.url}
                  onChange={(e) => setLink(i, { url: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => set('social_links', form.social_links.filter((_, j) => j !== i))}
                  className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                  aria-label="remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => set('social_links', [...form.social_links, { platform: 'facebook', url: '' }])}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-gray-400 px-3 py-1.5 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:border-amber-500"
            >
              <Plus className="h-4 w-4" /> {t('teacher.admin.addLink')}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-200">
          <input
            type="checkbox"
            checked={form.show_stats}
            onChange={(e) => set('show_stats', e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
          {t('teacher.admin.showStats')}
        </label>

        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 font-bold text-white hover:bg-amber-600 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {t('teacher.admin.save')}
        </button>
      </div>

      {/* Live preview */}
      <aside className="lg:sticky lg:top-4 h-fit rounded-2xl border border-amber-200/60 dark:border-amber-500/20 bg-gradient-to-b from-amber-50/60 to-transparent dark:from-amber-950/20 p-5">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
          {t('teacher.admin.preview')}
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-lg font-extrabold text-amber-950 dark:text-amber-200">
            <span dir="ltr">{form.display_name || 'Mr Mido'}</span>
          </span>
          <VerifiedBadge />
          {(() => {
            const fb = form.social_links.find((l) => l.platform === 'facebook' && l.url.trim());
            return fb ? (
              <a
                href={fb.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('teacher.facebookAria')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white"
              >
                <FacebookIcon className="h-4 w-4" />
              </a>
            ) : null;
          })()}
        </div>
        {form.photo_url && (
          <img src={form.photo_url} alt="preview" className="mt-4 h-24 w-24 rounded-2xl object-cover border border-gray-300 dark:border-gray-600" />
        )}
        {(form.tagline_en || form.tagline_ar) && (
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {form.tagline_en || form.tagline_ar}
          </p>
        )}
        {form.social_links.some((l) => l.url.trim()) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {form.social_links.filter((l) => l.url.trim()).map((l, i) => <SocialIconButton key={i} link={l} />)}
          </div>
        )}
      </aside>
    </div>
  );
}
