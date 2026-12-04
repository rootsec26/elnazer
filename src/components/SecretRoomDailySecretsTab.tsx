import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { CalendarClock, Plus, Trash2, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  adminGetDailySecrets,
  adminUpsertDailySecret,
  adminDeleteDailySecret,
  todayISODate,
  PublishStatus,
  SecretDailySecret,
} from '../lib/secretRoomContent';

const EMPTY_FORM = {
  phrase: '',
  meaning_ar: '',
  example_sentence: '',
  note: '',
  reveal_date: todayISODate(),
  status: 'draft' as PublishStatus,
};

const inputCls =
  'w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none text-sm';
const labelCls = 'block text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1';

function secretPeriod(secret: SecretDailySecret, today: string): 'upcoming' | 'current' | 'past' {
  if (secret.reveal_date > today) return 'upcoming';
  if (secret.reveal_date === today) return 'current';
  return 'past';
}

export function SecretRoomDailySecretsTab() {
  const { language } = useLanguage();
  const { adminRole, user } = useAuth();
  const isAr = language === 'ar';

  const [secrets, setSecrets] = useState<SecretDailySecret[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const canManage = adminRole === 'admin' || adminRole === 'super_admin' || adminRole === 'doctor';
  const today = todayISODate();

  const fetchSecrets = useCallback(async () => {
    setLoading(true);
    const data = await adminGetDailySecrets();
    setSecrets(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canManage) fetchSecrets();
  }, [canManage, fetchSecrets]);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
  };

  const startEdit = (secret: SecretDailySecret) => {
    setEditingId(secret.id);
    setForm({
      phrase: secret.phrase,
      meaning_ar: secret.meaning_ar,
      example_sentence: secret.example_sentence ?? '',
      note: secret.note ?? '',
      reveal_date: secret.reveal_date,
      status: secret.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.phrase.trim() || !form.meaning_ar.trim() || !form.reveal_date) {
      toast.error(isAr ? 'العبارة والمعنى وتاريخ الظهور مطلوبة' : 'Phrase, meaning and reveal date are required');
      return;
    }
    setSaving(true);
    const res = await adminUpsertDailySecret(
      {
        phrase: form.phrase,
        meaning_ar: form.meaning_ar,
        example_sentence: form.example_sentence,
        note: form.note,
        reveal_date: form.reveal_date,
        status: form.status,
      },
      editingId ?? undefined,
      user?.id
    );
    setSaving(false);
    if (res.success) {
      toast.success(isAr ? 'تم الحفظ بنجاح' : 'Saved successfully');
      resetForm();
      await fetchSecrets();
    } else {
      toast.error(res.error || (isAr ? 'فشل الحفظ' : 'Save failed'));
    }
  };

  const handleDelete = async (secret: SecretDailySecret) => {
    if (!window.confirm(isAr ? `حذف سر "${secret.phrase}"؟` : `Delete secret "${secret.phrase}"?`)) return;
    const res = await adminDeleteDailySecret(secret.id);
    if (res.success) {
      toast.success(isAr ? 'تم الحذف' : 'Deleted');
      if (editingId === secret.id) resetForm();
      await fetchSecrets();
    } else {
      toast.error(res.error || (isAr ? 'فشل الحذف' : 'Delete failed'));
    }
  };

  if (!canManage) return null;

  const periodLabel = (s: SecretDailySecret) => {
    const p = secretPeriod(s, today);
    if (p === 'upcoming') return { text: isAr ? 'قادم' : 'Upcoming', cls: 'bg-blue-100 text-blue-800' };
    if (p === 'current') return { text: isAr ? 'اليوم' : 'Today', cls: 'bg-emerald-100 text-emerald-800' };
    return { text: isAr ? 'سابق' : 'Past', cls: 'bg-gray-200 text-gray-700' };
  };

  return (
    <div>
      {/* ── Form ── */}
      <form onSubmit={handleSave} className="bg-white dark:bg-[#131c2e] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none mb-6">
        <h4 className="text-amber-900 dark:text-amber-100 font-semibold flex items-center gap-2 mb-4">
          <Plus className="w-4 h-4 text-amber-400" />
          {editingId
            ? (isAr ? 'تعديل سر' : 'Edit Secret')
            : (isAr ? 'إضافة سر جديد' : 'Add New Secret')}
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{isAr ? 'الكلمة / التعبير (إنجليزي)' : 'Word / Phrase (English)'}</label>
            <input className={inputCls} dir="ltr" value={form.phrase} onChange={e => setForm(f => ({ ...f, phrase: e.target.value }))} required />
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'المعنى بالعربي' : 'Arabic meaning'}</label>
            <input className={inputCls} value={form.meaning_ar} onChange={e => setForm(f => ({ ...f, meaning_ar: e.target.value }))} required />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{isAr ? 'جملة مثال (اختياري)' : 'Example sentence (optional)'}</label>
            <input className={inputCls} dir="ltr" value={form.example_sentence} onChange={e => setForm(f => ({ ...f, example_sentence: e.target.value }))} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{isAr ? 'ملحوظة (اختياري)' : 'Note (optional)'}</label>
            <input className={inputCls} value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} />
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'تاريخ الظهور' : 'Reveal date'}</label>
            <input
              type="date"
              className={inputCls}
              dir="ltr"
              value={form.reveal_date}
              onChange={e => setForm(f => ({ ...f, reveal_date: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'حالة النشر' : 'Status'}</label>
            <select
              className={inputCls}
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value as PublishStatus }))}
            >
              <option value="published">{isAr ? 'منشور' : 'Published'}</option>
              <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
            </select>
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 transition disabled:opacity-50"
          >
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : editingId ? (isAr ? 'حفظ التعديل' : 'Save changes') : (isAr ? 'إضافة' : 'Add')}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-5 py-2 border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
          )}
        </div>
      </form>

      {/* ── Table ── */}
      <div className="bg-white dark:bg-[#131c2e] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none">
        <h4 className="text-amber-900 dark:text-amber-100 font-semibold mb-4 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-amber-400" />
          {isAr ? 'أسرار اليوم' : 'Daily Secrets'}
        </h4>

        {loading ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4">{isAr ? 'جارٍ التحميل...' : 'Loading...'}</p>
        ) : secrets.length === 0 ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4 rounded-lg border border-amber-200/50">
            {isAr ? 'لا توجد أسرار بعد' : 'No secrets yet'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-amber-200/60">
            <table className="w-full text-right text-amber-900 dark:text-amber-100">
              <thead className="border-b border-amber-200/50">
                <tr>
                  <th className="p-3 font-medium">{isAr ? 'العبارة' : 'Phrase'}</th>
                  <th className="p-3 font-medium">{isAr ? 'المعنى' : 'Meaning'}</th>
                  <th className="p-3 font-medium">{isAr ? 'تاريخ الظهور' : 'Reveal date'}</th>
                  <th className="p-3 font-medium">{isAr ? 'الفترة' : 'Period'}</th>
                  <th className="p-3 font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 font-medium text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-200/50 bg-white dark:bg-[#131c2e]">
                {secrets.map(secret => {
                  const period = periodLabel(secret);
                  return (
                    <tr key={secret.id} className="hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors">
                      <td className="p-3 font-semibold" dir="ltr">{secret.phrase}</td>
                      <td className="p-3 max-w-[200px] truncate" title={secret.meaning_ar}>{secret.meaning_ar}</td>
                      <td className="p-3 text-xs" dir="ltr">{secret.reveal_date}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs ${period.cls}`}>{period.text}</span>
                      </td>
                      <td className="p-3">
                        {secret.status === 'published' ? (
                          <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded text-xs">{isAr ? 'منشور' : 'Published'}</span>
                        ) : (
                          <span className="px-2 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 rounded text-xs">{isAr ? 'مسودة' : 'Draft'}</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => startEdit(secret)} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300" title={isAr ? 'تعديل' : 'Edit'}>
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(secret)} className="text-red-400 hover:text-red-300" title={isAr ? 'حذف' : 'Delete'}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SecretRoomDailySecretsTab;
