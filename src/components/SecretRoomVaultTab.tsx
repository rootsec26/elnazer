import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Vault, Plus, Trash2, Pencil, ArrowUp, ArrowDown, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  adminGetVaultItems,
  adminUpsertVaultItem,
  adminDeleteVaultItem,
  adminReorderVaultItem,
  uploadSecretRoomFile,
  deleteSecretRoomFileByUrl,
  VaultContentType,
  PublishStatus,
  SecretVaultItem,
} from '../lib/secretRoomContent';

const EMPTY_FORM = {
  title: '',
  description: '',
  content_type: 'text' as VaultContentType,
  content_url: '',
  content_text: '',
  cover_image_url: '',
  display_order: 0,
  status: 'draft' as PublishStatus,
};

const inputCls =
  'w-full px-3 py-2 bg-gray-50 dark:bg-white/[0.04] border border-amber-200 dark:border-amber-500/30 rounded-lg text-amber-900 dark:text-amber-100 focus:ring-2 focus:ring-amber-300 focus:outline-none text-sm';
const labelCls = 'block text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1';

export function SecretRoomVaultTab() {
  const { language, dir } = useLanguage();
  const { adminRole, user } = useAuth();
  const isAr = language === 'ar';

  const [items, setItems] = useState<SecretVaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [uploading, setUploading] = useState<'content' | 'cover' | null>(null);

  const canManage = adminRole === 'admin' || adminRole === 'super_admin' || adminRole === 'doctor';

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const data = await adminGetVaultItems();
    setItems(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (canManage) fetchItems();
  }, [canManage, fetchItems]);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, display_order: items.length });
    setEditingId(null);
  };

  const startEdit = (item: SecretVaultItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description ?? '',
      content_type: item.content_type,
      content_url: item.content_url ?? '',
      content_text: item.content_text ?? '',
      cover_image_url: item.cover_image_url ?? '',
      display_order: item.display_order,
      status: item.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileUpload = async (file: File | null, kind: 'content' | 'cover') => {
    if (!file) return;
    setUploading(kind);
    const res = await uploadSecretRoomFile(file, kind);
    setUploading(null);
    if (res.error || !res.url) {
      toast.error(isAr ? 'فشل رفع الملف' : 'Upload failed');
      return;
    }
    if (kind === 'cover') {
      setForm(f => ({ ...f, cover_image_url: res.url! }));
    } else {
      setForm(f => ({ ...f, content_url: res.url! }));
    }
    toast.success(isAr ? 'تم الرفع بنجاح' : 'Uploaded');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error(isAr ? 'العنوان مطلوب' : 'Title is required');
      return;
    }
    if (form.content_type !== 'text' && !form.content_url.trim()) {
      toast.error(isAr ? 'الرابط أو الملف مطلوب' : 'URL or file is required');
      return;
    }
    if (form.content_type === 'text' && !form.content_text.trim()) {
      toast.error(isAr ? 'النص الكامل مطلوب' : 'Full text is required');
      return;
    }
    setSaving(true);
    const res = await adminUpsertVaultItem(
      {
        title: form.title,
        description: form.description,
        content_type: form.content_type,
        content_url: form.content_url,
        content_text: form.content_text,
        cover_image_url: form.cover_image_url,
        display_order: form.display_order,
        status: form.status,
      },
      editingId ?? undefined,
      user?.id
    );
    setSaving(false);
    if (res.success) {
      toast.success(isAr ? 'تم الحفظ بنجاح' : 'Saved successfully');
      resetForm();
      await fetchItems();
    } else {
      toast.error(res.error || (isAr ? 'فشل الحفظ' : 'Save failed'));
    }
  };

  const handleDelete = async (item: SecretVaultItem) => {
    if (!window.confirm(isAr ? `حذف "${item.title}"؟` : `Delete "${item.title}"?`)) return;
    const res = await adminDeleteVaultItem(item.id);
    if (res.success) {
      await deleteSecretRoomFileByUrl(item.content_url);
      await deleteSecretRoomFileByUrl(item.cover_image_url);
      toast.success(isAr ? 'تم الحذف' : 'Deleted');
      if (editingId === item.id) resetForm();
      await fetchItems();
    } else {
      toast.error(res.error || (isAr ? 'فشل الحذف' : 'Delete failed'));
    }
  };

  const handleMove = async (item: SecretVaultItem, dir: -1 | 1) => {
    const idx = items.findIndex(i => i.id === item.id);
    const swapIdx = idx + dir;
    if (idx === -1 || swapIdx < 0 || swapIdx >= items.length) return;
    const other = items[swapIdx];
    const aOrder = other.display_order;
    const bOrder = item.display_order;
    // swap display_order values
    setItems(prev => {
      const next = [...prev];
      next[idx] = { ...item, display_order: aOrder };
      next[swapIdx] = { ...other, display_order: bOrder };
      return next;
    });
    await adminReorderVaultItem(item.id, aOrder);
    await adminReorderVaultItem(other.id, bOrder);
  };

  if (!canManage) return null;

  const needsUrl = form.content_type !== 'text';
  const needsText = form.content_type === 'text';

  return (
    <div>
      {/* ── Form ── */}
      <form onSubmit={handleSave} className="bg-white dark:bg-[#0B1530] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none mb-6">
        <h4 className="text-amber-900 dark:text-amber-100 font-semibold flex items-center gap-2 mb-4">
          <Plus className="w-4 h-4 text-amber-400" />
          {editingId
            ? (isAr ? 'تعديل عنصر الخزنة' : 'Edit Vault Item')
            : (isAr ? 'إضافة عنصر جديد للخزنة' : 'Add Vault Item')}
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{isAr ? 'العنوان' : 'Title'}</label>
            <input className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'النوع' : 'Type'}</label>
            <select
              className={inputCls}
              value={form.content_type}
              onChange={e => setForm(f => ({ ...f, content_type: e.target.value as VaultContentType }))}
            >
              <option value="video">{isAr ? 'فيديو' : 'Video'}</option>
              <option value="file">{isAr ? 'ملف' : 'File'}</option>
              <option value="text">{isAr ? 'نص / مقال' : 'Text / Article'}</option>
              <option value="link">{isAr ? 'رابط' : 'Link'}</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>{isAr ? 'وصف قصير' : 'Short description'}</label>
            <input className={inputCls} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>

          {needsUrl && (
            <div className="md:col-span-2">
              <label className={labelCls}>
                {isAr ? 'الرابط' : 'URL'}
                {form.content_type === 'file' || form.content_type === 'video'
                  ? (isAr ? ' (أو ارفع ملف)' : ' (or upload a file)')
                  : ''}
              </label>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  dir="ltr"
                  placeholder="https://…"
                  value={form.content_url}
                  onChange={e => setForm(f => ({ ...f, content_url: e.target.value }))}
                />
                {(form.content_type === 'file' || form.content_type === 'video') && (
                  <label className="shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 cursor-pointer text-sm disabled:opacity-50">
                    <Upload className="w-4 h-4" />
                    {uploading === 'content' ? (isAr ? 'جاري الرفع…' : 'Uploading…') : (isAr ? 'رفع' : 'Upload')}
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploading !== null}
                      onChange={e => handleFileUpload(e.target.files?.[0] ?? null, 'content')}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {needsText && (
            <div className="md:col-span-2">
              <label className={labelCls}>{isAr ? 'النص الكامل' : 'Full text'}</label>
              <textarea
                className={`${inputCls} min-h-[160px]`}
                value={form.content_text}
                onChange={e => setForm(f => ({ ...f, content_text: e.target.value }))}
              />
            </div>
          )}

          <div className="md:col-span-2">
            <label className={labelCls}>{isAr ? 'صورة الغلاف (اختياري)' : 'Cover image (optional)'}</label>
            <div className="flex gap-2 items-center">
              <input
                className={inputCls}
                dir="ltr"
                placeholder="https://…"
                value={form.cover_image_url}
                onChange={e => setForm(f => ({ ...f, cover_image_url: e.target.value }))}
              />
              <label className="shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-amber-950 font-semibold rounded-lg hover:bg-amber-500 cursor-pointer text-sm disabled:opacity-50">
                <Upload className="w-4 h-4" />
                {uploading === 'cover' ? '…' : (isAr ? 'رفع صورة' : 'Upload')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploading !== null}
                  onChange={e => handleFileUpload(e.target.files?.[0] ?? null, 'cover')}
                />
              </label>
              {form.cover_image_url && (
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, cover_image_url: '' }))}
                  className="p-2 text-red-500 hover:text-red-400"
                  title={isAr ? 'إزالة' : 'Remove'}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {form.cover_image_url && (
              <img src={form.cover_image_url} alt="" className="mt-2 h-20 rounded-lg border border-amber-200/50 object-cover" />
            )}
          </div>

          <div>
            <label className={labelCls}>{isAr ? 'الترتيب' : 'Order'}</label>
            <input
              type="number"
              className={inputCls}
              value={form.display_order}
              onChange={e => setForm(f => ({ ...f, display_order: parseInt(e.target.value) || 0 }))}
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
            disabled={saving || uploading !== null}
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

      {/* ── List ── */}
      <div className="bg-white dark:bg-[#0B1530] border border-amber-100/60 rounded-lg p-5 shadow-sm dark:shadow-none">
        <h4 className="text-amber-900 dark:text-amber-100 font-semibold mb-4 flex items-center gap-2">
          <Vault className="w-4 h-4 text-amber-400" />
          {isAr ? 'عناصر الخزنة' : 'Vault Items'}
        </h4>

        {loading ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4">{isAr ? 'جارٍ التحميل...' : 'Loading...'}</p>
        ) : items.length === 0 ? (
          <p className="text-amber-500 dark:text-amber-300 text-center py-4 rounded-lg border border-amber-200/50">
            {isAr ? 'لا يوجد محتوى بعد' : 'No content yet'}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-amber-200/60">
            <table className="w-full text-right text-amber-900 dark:text-amber-100">
              <thead className="border-b border-amber-200/50">
                <tr>
                  <th className="p-3 font-medium">{isAr ? 'الترتيب' : 'Order'}</th>
                  <th className="p-3 font-medium">{isAr ? 'العنوان' : 'Title'}</th>
                  <th className="p-3 font-medium">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="p-3 font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 font-medium">{isAr ? 'تاريخ الإضافة' : 'Added'}</th>
                  <th className="p-3 font-medium text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-200/50 bg-white dark:bg-[#0B1530]">
                {items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-amber-500 w-6 text-center">{item.display_order}</span>
                        <button onClick={() => handleMove(item, -1)} disabled={idx === 0} className="text-amber-400 hover:text-amber-600 disabled:opacity-30" title={isAr ? 'أعلى' : 'Up'}>
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleMove(item, 1)} disabled={idx === items.length - 1} className="text-amber-400 hover:text-amber-600 disabled:opacity-30" title={isAr ? 'أسفل' : 'Down'}>
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="p-3 font-medium max-w-[220px] truncate" title={item.title}>{item.title}</td>
                    <td className="p-3 text-xs">
                      {item.content_type === 'video' ? (isAr ? 'فيديو' : 'Video')
                        : item.content_type === 'file' ? (isAr ? 'ملف' : 'File')
                        : item.content_type === 'text' ? (isAr ? 'نص' : 'Text')
                        : (isAr ? 'رابط' : 'Link')}
                    </td>
                    <td className="p-3">
                      {item.status === 'published' ? (
                        <span className="px-2 py-1 bg-emerald-100 text-emerald-800 rounded text-xs">{isAr ? 'منشور' : 'Published'}</span>
                      ) : (
                        <span className="px-2 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 rounded text-xs">{isAr ? 'مسودة' : 'Draft'}</span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-amber-500 dark:text-amber-300">
                      {new Date(item.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => startEdit(item)} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300" title={isAr ? 'تعديل' : 'Edit'}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(item)} className="text-red-400 hover:text-red-300" title={isAr ? 'حذف' : 'Delete'}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SecretRoomVaultTab;
