import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Type, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  adminGetCardTexts,
  adminUpsertCardText,
} from '../lib/secretRoomContent';

const inputCls =
  'w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none text-sm';
const labelCls = 'block text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1';

const CARD_META = {
  vault: {
    ar: { heading: 'كارت الخزنة', hint: 'اللي بيظهر على كارت "الخزنة" في الغرفة السرية' },
    en: { heading: 'Vault Card', hint: 'Text shown on the "Vault" card inside the secret room' },
  },
  daily: {
    ar: { heading: 'كارت سر اليوم', hint: 'اللي بيظهر على كارت "سر اليوم" في الغرفة السرية' },
    en: { heading: 'Daily Secret Card', hint: 'Text shown on the "Daily Secret" card inside the secret room' },
  },
} as const;

interface CardForm {
  title: string;
  body: string;
}

export function SecretRoomCardTextsTab() {
  const { language } = useLanguage();
  const { adminRole, user } = useAuth();
  const isAr = language === 'ar';

  const [forms, setForms] = useState<Record<'vault' | 'daily', CardForm>>({
    vault: { title: '', body: '' },
    daily: { title: '', body: '' },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<'vault' | 'daily', boolean>>({
    vault: false,
    daily: false,
  });

  const canManage = adminRole === 'admin' || adminRole === 'super_admin' || adminRole === 'doctor';

  const fetchTexts = useCallback(async () => {
    setLoading(true);
    const rows = await adminGetCardTexts();
    setForms(prev => {
      const next = { ...prev };
      for (const row of rows) {
        if (row.card_key === 'vault' || row.card_key === 'daily') {
          next[row.card_key] = { title: row.title, body: row.body };
        }
      }
      return next;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canManage) fetchTexts();
  }, [canManage, fetchTexts]);

  const handleSave = async (key: 'vault' | 'daily') => {
    const form = forms[key];
    if (!form.title.trim() || !form.body.trim()) {
      toast.error(isAr ? 'العنوان والنص مطلوبين' : 'Title and body are required');
      return;
    }
    setSaving(s => ({ ...s, [key]: true }));
    const res = await adminUpsertCardText(key, form.title, form.body, user?.id);
    setSaving(s => ({ ...s, [key]: false }));
    if (res.success) {
      toast.success(isAr ? 'تم حفظ النص' : 'Text saved');
    } else {
      toast.error(res.error || (isAr ? 'فشل الحفظ' : 'Save failed'));
    }
  };

  if (!canManage) return null;

  return (
    <div className="space-y-6">
      {(['vault', 'daily'] as const).map(key => {
        const meta = isAr ? CARD_META[key].ar : CARD_META[key].en;
        return (
          <div key={key} className="bg-white dark:bg-[#131c2e] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none">
            <h4 className="text-amber-900 dark:text-amber-100 font-semibold flex items-center gap-2 mb-1">
              <Type className="w-4 h-4 text-amber-400" />
              {meta.heading}
            </h4>
            <p className="text-xs text-amber-600 dark:text-amber-300/70 mb-4">{meta.hint}</p>

            {loading ? (
              <p className="text-amber-500 dark:text-amber-300 text-sm py-2">{isAr ? 'جارٍ التحميل...' : 'Loading...'}</p>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>{isAr ? 'العنوان' : 'Title'}</label>
                  <input
                    className={inputCls}
                    value={forms[key].title}
                    onChange={e => setForms(f => ({ ...f, [key]: { ...f[key], title: e.target.value } }))}
                  />
                </div>
                <div>
                  <label className={labelCls}>{isAr ? 'النص (يُكتب حرف حرف للطالب)' : 'Body (typed letter-by-letter for students)'}</label>
                  <textarea
                    className={`${inputCls} min-h-[110px]`}
                    value={forms[key].body}
                    onChange={e => setForms(f => ({ ...f, [key]: { ...f[key], body: e.target.value } }))}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSave(key)}
                  disabled={saving[key]}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 transition disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving[key] ? (isAr ? 'جاري الحفظ…' : 'Saving…') : (isAr ? 'حفظ' : 'Save')}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default SecretRoomCardTextsTab;
