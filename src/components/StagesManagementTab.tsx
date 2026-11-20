import { useMemo, useRef, useState } from "react";
import {
  GraduationCap,
  Pencil,
  Save,
  Loader2,
  X,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ImagePlus,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { uploadToCloudinary } from "../lib/cloudinary";
import { useLanguage } from "../contexts/LanguageContext";
import { useStageCards } from "../hooks/useStageCards";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import {
  buildLevelCards,
  type StageCardRow,
} from "../data/levels";
import {
  getContentLevel,
  getSystemDef,
  type SystemId,
  type GradeId,
} from "../constants/systems";

interface StageFormState {
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  badge_text_ar: string;
  badge_text_en: string;
  image_url: string;
  image_object_position: string;
  is_active: boolean;
}

const EMPTY_FORM: StageFormState = {
  name_ar: "",
  name_en: "",
  description_ar: "",
  description_en: "",
  badge_text_ar: "",
  badge_text_en: "",
  image_url: "",
  image_object_position: "center",
  is_active: true,
};

const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

const toFormState = (row: StageCardRow): StageFormState => ({
  name_ar: row.name_ar ?? "",
  name_en: row.name_en ?? "",
  description_ar: row.description_ar ?? "",
  description_en: row.description_en ?? "",
  badge_text_ar: row.badge_text_ar ?? "",
  badge_text_en: row.badge_text_en ?? "",
  image_url: row.image_url ?? "",
  image_object_position: row.image_object_position || "center",
  is_active: row.is_active,
});

/** slug مقترح من الاسم الإنجليزي — ولو عربي/فاضي بنستخدم stage-N */
const suggestSlug = (nameEn: string, existingIds: Set<string>): string => {
  const base = nameEn
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  if (base && SLUG_REGEX.test(base) && !/^\d+$/.test(base) && !existingIds.has(base)) {
    return base;
  }
  let n = existingIds.size + 1;
  while (existingIds.has(`stage-${n}`)) n += 1;
  return `stage-${n}`;
};

const inputClass =
  "w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition";

const labelClass = "block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5";

export function StagesManagementTab() {
  const { language } = useLanguage();
  const isAr = language === "ar";
  const { rows, loading, refresh } = useStageCards();
  const { systems } = useAcademicSystems();

  const [editing, setEditing] = useState<StageCardRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<StageFormState | null>(null);
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // للعرض في القائمة: نفس منطق صفحة الطالب (بيانات الداتابيز فوق الافتراضية)
  const displayCards = useMemo(() => buildLevelCards(rows), [rows]);
  const displayById = useMemo(
    () => new Map(displayCards.map((c) => [c.id as string, c])),
    [displayCards]
  );

  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => a.sort_order - b.sort_order),
    [rows]
  );

  const openEdit = (row: StageCardRow) => {
    setCreating(false);
    setEditing(row);
    setForm(toFormState(row));
    setSlug("");
    setSlugTouched(false);
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setForm({ ...EMPTY_FORM });
    setSlug(suggestSlug("", new Set(rows.map((r) => r.id))));
    setSlugTouched(false);
  };

  const closeEdit = () => {
    setEditing(null);
    setCreating(false);
    setForm(null);
    setSlug("");
    setSlugTouched(false);
  };

  const setField = <K extends keyof StageFormState>(key: K, value: StageFormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleImageFile = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(isAr ? "الملف لازم يكون صورة" : "File must be an image");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(isAr ? "حجم الصورة كبير (الحد الأقصى 5MB)" : "Image too large (max 5MB)");
      return;
    }
    try {
      setUploading(true);
      const result = await uploadToCloudinary(file, {
        resourceType: "image",
        folder: "stage-cards",
      });
      if (result?.url) {
        setField("image_url", result.url);
        toast.success(isAr ? "تم رفع الصورة" : "Image uploaded");
      } else {
        throw new Error("No URL returned");
      }
    } catch (err: any) {
      console.error("Stage image upload failed:", err);
      toast.error(isAr ? "فشل رفع الصورة" : "Image upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const validateForm = (): string | null => {
    if (!form) return null;
    const nameAr = form.name_ar.trim();
    if (!nameAr) {
      return isAr ? "اسم المرحلة بالعربي مطلوب" : "Arabic stage name is required";
    }
    if (nameAr.length > 120 || form.name_en.length > 120) {
      return isAr ? "الاسم طويل جداً (الحد الأقصى 120 حرف)" : "Name is too long (max 120 chars)";
    }
    if (form.description_ar.length > 300 || form.description_en.length > 300) {
      return isAr ? "الوصف طويل جداً (الحد الأقصى 300 حرف)" : "Description is too long (max 300 chars)";
    }
    if (form.badge_text_ar.length > 120 || form.badge_text_en.length > 120) {
      return isAr ? "نص البادج طويل جداً (الحد الأقصى 120 حرف)" : "Badge text is too long (max 120 chars)";
    }
    if (form.image_url.trim().length > 500) {
      return isAr ? "رابط الصورة طويل جداً" : "Image URL is too long";
    }
    return null;
  };

  const validateSlug = (value: string): string | null => {
    const v = value.trim().toLowerCase();
    if (!v) return isAr ? "الـ slug مطلوب" : "Slug is required";
    if (v.length > 60) return isAr ? "الـ slug طويل جداً" : "Slug is too long";
    if (!SLUG_REGEX.test(v)) {
      return isAr
        ? "الـ slug إنجليزي فقط: حروف صغيرة وأرقام وشرطات"
        : "Slug must be lowercase english letters, numbers and dashes";
    }
    if (/^\d+$/.test(v)) {
      return isAr ? "الـ slug مش ممكن يكون أرقام بس" : "Slug cannot be numbers only";
    }
    // ممنوع يتعارض مع route قديم أو نظام أساسي (مثل general-1)
    for (const sys of systems) {
      if (v === sys.id || v.startsWith(`${sys.id}-`)) {
        return isAr
          ? "الـ slug ده بيتعارض مع مرحلة موجودة"
          : "Slug conflicts with an existing stage";
      }
    }
    if (rows.some((r) => r.id === v)) {
      return isAr ? "الـ slug مستخدم بالفعل" : "Slug already in use";
    }
    return null;
  };

  const payloadFromForm = () => ({
    name_ar: form!.name_ar.trim(),
    name_en: form!.name_en.trim(),
    description_ar: form!.description_ar.trim(),
    description_en: form!.description_en.trim(),
    badge_text_ar: form!.badge_text_ar.trim(),
    badge_text_en: form!.badge_text_en.trim(),
    image_url: form!.image_url.trim() || null,
    image_object_position: form!.image_object_position.trim() || "center",
    is_active: form!.is_active,
    updated_at: new Date().toISOString(),
  });

  const handleSave = async () => {
    if (!form) return;
    const validationError = validateForm();
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);

      if (editing) {
        const { error } = await supabase
          .from("stage_cards")
          .update(payloadFromForm())
          .eq("id", editing.id);
        if (error) throw error;
        toast.success(isAr ? "تم حفظ المرحلة بنجاح" : "Stage saved successfully");
      } else {
        const slugError = validateSlug(slug);
        if (slugError) {
          toast.error(slugError);
          setSaving(false);
          return;
        }
        const nextOrder = rows.reduce((max, r) => Math.max(max, r.sort_order), 0) + 1;
        const { error } = await supabase.from("stage_cards").insert({
          ...payloadFromForm(),
          id: slug.trim().toLowerCase(),
          sort_order: nextOrder,
          created_at: new Date().toISOString(),
        });
        if (error) throw error;

        // صف في grades عشان الاختبارات تقدر تستهدف المرحلة الجديدة
        // (grades.name = الـ slug — نفس قيمة units.secondary_level)
        try {
          await supabase.from("grades").insert({ name: slug.trim().toLowerCase() });
        } catch {
          // الصف ممكن يكون موجود — مش مشكلة
        }

        toast.success(isAr ? "تمت إضافة المرحلة بنجاح" : "Stage added successfully");
      }

      closeEdit();
      await refresh();
    } catch (err: any) {
      console.error("Error saving stage card:", err);
      const msg = err?.code === "23505"
        ? isAr ? "الـ slug مستخدم بالفعل" : "Slug already in use"
        : isAr ? "فشل حفظ المرحلة" : "Failed to save stage";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row: StageCardRow) => {
    try {
      const { error } = await supabase
        .from("stage_cards")
        .update({ is_active: !row.is_active, updated_at: new Date().toISOString() })
        .eq("id", row.id);
      if (error) throw error;
      await refresh();
    } catch (err) {
      console.error("Error toggling stage:", err);
      toast.error(isAr ? "فشل تحديث المرحلة" : "Failed to update stage");
    }
  };

  const moveStage = async (row: StageCardRow, direction: -1 | 1) => {
    const index = sortedRows.findIndex((r) => r.id === row.id);
    const neighbor = sortedRows[index + direction];
    if (index === -1 || !neighbor) return;
    try {
      await Promise.all([
        supabase.from("stage_cards").update({ sort_order: neighbor.sort_order, updated_at: new Date().toISOString() }).eq("id", row.id),
        supabase.from("stage_cards").update({ sort_order: row.sort_order, updated_at: new Date().toISOString() }).eq("id", neighbor.id),
      ]);
      await refresh();
    } catch (err) {
      console.error("Error reordering stages:", err);
      toast.error(isAr ? "فشل تغيير الترتيب" : "Failed to reorder");
    }
  };

  /** كل القيم اللي المحتوى ممكن يتخزن بيها للمرحلة دي */
  const stageContentValues = (stageId: string): string[] => {
    const def = getSystemDef(stageId);
    if (!def) return [stageId];
    const levels = def.grades
      .map((g) => getContentLevel(stageId, g))
      .filter(Boolean);
    return [...new Set([stageId, ...levels])];
  };

  const countLinkedContent = async (stageId: string): Promise<number> => {
    const values = stageContentValues(stageId);
    const levelList = values.filter((v) => v !== stageId);
    const inList = [stageId, ...levelList].join(",");
    const checks: PromiseLike<any>[] = [];

    // الوحدات: system = slug أو secondary_level = أي قيمة محتوى للمرحلة
    checks.push(
      supabase
        .from("units")
        .select("id", { count: "exact", head: true })
        .or(`system.eq.${stageId},secondary_level.in.(${inList})`)
    );

    // الاختبارات
    checks.push(
      supabase
        .from("quizzes")
        .select("id", { count: "exact", head: true })
        .or(`system.eq.${stageId},secondary_level.in.(${inList})`)
    );

    // الملخصات (year) والأخبار (year) — القيم دي content levels
    if (values.length > 0) {
      checks.push(
        supabase.from("summaries").select("id", { count: "exact", head: true }).in("year", values)
      );
      checks.push(
        supabase.from("news").select("id", { count: "exact", head: true }).in("year", values)
      );
    }

    // الكورسات (academic_level)
    checks.push(
      supabase.from("courses").select("id", { count: "exact", head: true }).in("academic_level", values)
    );

    // الطلاب: academic_system = slug أو academic_level = content level
    checks.push(
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("academic_system", stageId)
    );
    if (values.length > 0) {
      checks.push(
        supabase.from("profiles").select("id", { count: "exact", head: true }).in("academic_level", values)
      );
    }

    const results = await Promise.all(
      checks.map((q) => Promise.resolve(q).catch(() => ({ count: 0 })))
    );
    return results.reduce((sum, r) => sum + (r.count ?? 0), 0);
  };

  const handleDelete = async (row: StageCardRow) => {
    const name = row.name_ar || row.name_en || row.id;
    const ok = window.confirm(
      isAr
        ? `متأكد إنك عايز تمسح مرحلة "${name}"؟`
        : `Are you sure you want to delete stage "${name}"?`
    );
    if (!ok) return;

    setDeletingId(row.id);
    try {
      const linked = await countLinkedContent(row.id);
      if (linked > 0) {
        toast.error(
          isAr
            ? "المرحلة دي فيها محتوى، اخفيها بدل ما تمسحها"
            : "This stage has linked content — hide it instead of deleting"
        );
        return;
      }

      const { error } = await supabase.from("stage_cards").delete().eq("id", row.id);
      if (error) throw error;

      // نظّف صف الـ grade المرتبط (لو موجود) — best effort
      try {
        await supabase.from("grades").delete().eq("name", row.id);
      } catch {
        // ignore
      }

      toast.success(isAr ? "تم حذف المرحلة" : "Stage deleted");
      await refresh();
    } catch (err) {
      console.error("Error deleting stage:", err);
      toast.error(isAr ? "فشل حذف المرحلة" : "Failed to delete stage");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  const modalOpen = !!form && (editing !== null || creating);

  return (
    <div className="space-y-6" dir={isAr ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
              {isAr ? "إدارة المراحل الدراسية" : "Stage Cards Management"}
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {isAr
                ? "عدّل النصوص والصور اللي بتظهر في كروت «اختار مستواك» في الصفحة الرئيسية"
                : "Edit the texts and images shown in the level cards on the homepage"}
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white text-sm font-bold px-4 py-2.5 shadow-md dark:shadow-none shadow-blue-100 transition-all"
        >
          <Plus className="w-4 h-4" />
          {isAr ? "إضافة مرحلة جديدة" : "Add New Stage"}
        </button>
      </div>

      {/* Cards list */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {sortedRows.map((row, index) => {
          const preview = displayById.get(row.id);
          const thumb = preview?.image ?? null;
          const isCore = ["preparatory", "baccalaureate", "general", "azhari"].includes(row.id);
          return (
            <div
              key={row.id}
              className="flex items-center gap-3 bg-white dark:bg-[#0B1530] rounded-2xl p-4 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none"
            >
              <div className="w-20 h-14 shrink-0 rounded-xl overflow-hidden bg-slate-100 dark:bg-white/[0.06]">
                {thumb ? (
                  <img src={thumb} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300 dark:text-slate-600">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                    {row.name_ar || preview?.title.ar}
                  </p>
                  {!row.is_active && (
                    <span className="shrink-0 rounded-full bg-slate-100 dark:bg-white/[0.08] px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {isAr ? "مخفية" : "Hidden"}
                    </span>
                  )}
                  {isCore && (
                    <span className="shrink-0 rounded-full bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                      {isAr ? "أساسية" : "Core"}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                  {row.badge_text_ar || preview?.gradesLabel.ar}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400/70 dark:text-slate-600" dir="ltr">
                  {row.id} · #{row.sort_order}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <button
                  onClick={() => moveStage(row, -1)}
                  disabled={index === 0}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 disabled:opacity-30 disabled:hover:bg-transparent transition"
                  title={isAr ? "أعلى" : "Move up"}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => moveStage(row, 1)}
                  disabled={index === sortedRows.length - 1}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 disabled:opacity-30 disabled:hover:bg-transparent transition"
                  title={isAr ? "أسفل" : "Move down"}
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <button
                  onClick={() => toggleActive(row)}
                  className={`p-1.5 rounded-lg transition ${
                    row.is_active
                      ? "text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                      : "text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.07]"
                  }`}
                  title={row.is_active ? (isAr ? "إخفاء" : "Hide") : (isAr ? "إظهار" : "Show")}
                >
                  {row.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => openEdit(row)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition"
                  title={isAr ? "تعديل" : "Edit"}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(row)}
                  disabled={deletingId === row.id}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-40 transition"
                  title={isAr ? "حذف" : "Delete"}
                >
                  {deletingId === row.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
        {sortedRows.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-400 dark:text-slate-500">
            {isAr ? "مفيش مراحل في الداتابيز — الصفحة بتعرض القيم الافتراضية" : "No stages in database — the page shows default values"}
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {modalOpen && form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm dark:bg-black/60" onClick={closeEdit} />
          <div
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0B1530] rounded-3xl border border-slate-100 dark:border-white/10 shadow-2xl p-6"
            dir={isAr ? "rtl" : "ltr"}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {creating
                    ? isAr ? "إضافة مرحلة جديدة" : "Add New Stage"
                    : isAr ? "تعديل المرحلة" : "Edit Stage"}
                </h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5" dir="ltr">
                  {creating
                    ? isAr ? "الـ slug هو الرابط الثابت للمرحلة — مش بيتغير بعد الإنشاء" : "slug is the stage's permanent link — it never changes"
                    : `${editing?.id} — ${isAr ? "الاسم مش بيأثر على الروابط" : "name does not affect links"}`}
                </p>
              </div>
              <button
                onClick={closeEdit}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition"
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Slug (create only) */}
              {creating && (
                <div className="rounded-2xl border border-slate-100 dark:border-white/10 p-4">
                  <label className={labelClass}>
                    {isAr ? "الـ slug (إنجليزي — الرابط الثابت) *" : "Slug (english — permanent link) *"}
                  </label>
                  <input
                    className={`${inputClass} font-mono`}
                    dir="ltr"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                    maxLength={60}
                    placeholder="e.g. final-review"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                    {isAr
                      ? "حروف إنجليزية صغيرة وأرقام وشرطات بس — بيتولد تلقائيًا من الاسم ومش بيتغير بعد الحفظ"
                      : "lowercase english letters, numbers & dashes — auto-generated from the name and immutable after save"}
                  </p>
                  {slugTouched && slug.trim() && validateSlug(slug) && (
                    <p className="mt-1.5 text-[11px] text-red-500">{validateSlug(slug)}</p>
                  )}
                </div>
              )}

              {/* Arabic fields */}
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 p-4 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-500">
                  {isAr ? "النصوص العربية" : "Arabic Texts"}
                </p>
                <div>
                  <label className={labelClass}>{isAr ? "اسم المرحلة (عربي) *" : "Stage name (Arabic) *"}</label>
                  <input
                    className={inputClass}
                    value={form.name_ar}
                    onChange={(e) => setField("name_ar", e.target.value)}
                    maxLength={120}
                    placeholder="مثال: مراجعة نهائية"
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "الوصف (عربي)" : "Description (Arabic)"}</label>
                  <input
                    className={inputClass}
                    value={form.description_ar}
                    onChange={(e) => setField("description_ar", e.target.value)}
                    maxLength={300}
                    placeholder="مثال: ملخصات وقواعد وتدريبات"
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "نص البادج / الصفوف (عربي)" : "Badge / grades text (Arabic)"}</label>
                  <input
                    className={inputClass}
                    value={form.badge_text_ar}
                    onChange={(e) => setField("badge_text_ar", e.target.value)}
                    maxLength={120}
                    placeholder="مثال: أولى / تانية / تالتة ثانوي"
                  />
                </div>
              </div>

              {/* English fields */}
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 p-4 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-500">
                  English Texts
                </p>
                <div>
                  <label className={labelClass}>{isAr ? "اسم المرحلة (English)" : "Stage name (English)"}</label>
                  <input
                    className={inputClass}
                    dir="ltr"
                    value={form.name_en}
                    onChange={(e) => {
                      setField("name_en", e.target.value);
                      if (creating && !slugTouched) {
                        setSlug(suggestSlug(e.target.value, new Set(rows.map((r) => r.id))));
                      }
                    }}
                    maxLength={120}
                    placeholder="e.g. Final Review"
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "الوصف (English)" : "Description (English)"}</label>
                  <input
                    className={inputClass}
                    dir="ltr"
                    value={form.description_en}
                    onChange={(e) => setField("description_en", e.target.value)}
                    maxLength={300}
                    placeholder="e.g. Summaries & practice for all grades"
                  />
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "نص البادج (English)" : "Badge text (English)"}</label>
                  <input
                    className={inputClass}
                    dir="ltr"
                    value={form.badge_text_en}
                    onChange={(e) => setField("badge_text_en", e.target.value)}
                    maxLength={120}
                    placeholder="e.g. 1st / 2nd / 3rd Secondary"
                  />
                </div>
              </div>

              {/* Image */}
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 p-4 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-500">
                  {isAr ? "الصورة" : "Image"}
                </p>
                <div className="flex items-start gap-3">
                  <div className="w-28 h-20 shrink-0 rounded-xl overflow-hidden bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10">
                    {form.image_url ? (
                      <img src={form.image_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-300 dark:text-slate-600">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFile(e.target.files?.[0] ?? null)}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-400/40 hover:text-blue-600 transition disabled:opacity-40"
                    >
                      {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                      {uploading
                        ? isAr ? "جاري الرفع..." : "Uploading..."
                        : isAr ? "رفع صورة" : "Upload image"}
                    </button>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {isAr ? "JPG/PNG/WebP — حد أقصى 5MB" : "JPG/PNG/WebP — max 5MB"}
                    </p>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "أو مسار / رابط الصورة" : "Or image path / URL"}</label>
                  <input
                    className={inputClass}
                    dir="ltr"
                    value={form.image_url}
                    onChange={(e) => setField("image_url", e.target.value)}
                    maxLength={500}
                    placeholder="/images/levels/stage.webp or https://..."
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                    {isAr
                      ? "سيبها فاضية لعرض صورة افتراضية — مسار داخل public/ أو رابط كامل"
                      : "Leave empty for the placeholder — path inside public/ or a full URL"}
                  </p>
                </div>
                <div>
                  <label className={labelClass}>{isAr ? "موضع الصورة (object-position)" : "Image position (object-position)"}</label>
                  <input
                    className={inputClass}
                    dir="ltr"
                    value={form.image_object_position}
                    onChange={(e) => setField("image_object_position", e.target.value)}
                    placeholder="center 25%"
                  />
                </div>
              </div>

              {/* Visibility toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
                <div className="flex items-center gap-3">
                  {form.is_active ? (
                    <Eye className="w-5 h-5 text-blue-600" />
                  ) : (
                    <EyeOff className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {form.is_active
                        ? isAr ? "المرحلة ظاهرة للطلاب" : "Visible to students"
                        : isAr ? "المرحلة مخفية" : "Hidden from students"}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {isAr ? "الكارت المخفي مش هيظهر في «اختار مستواك»" : "Hidden cards don't appear in level selection"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setField("is_active", !form.is_active)}
                  className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                    form.is_active ? "bg-blue-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform duration-300 ${
                      form.is_active ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={closeEdit}
                disabled={saving}
                className="rounded-xl border border-slate-200 dark:border-white/10 px-4 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition disabled:opacity-40"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                onClick={handleSave}
                disabled={saving || uploading}
                className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md dark:shadow-none shadow-blue-100 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? (isAr ? "جاري الحفظ..." : "Saving...") : (isAr ? "حفظ" : "Save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
