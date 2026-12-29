import { Loader2, Save, X, Sparkles } from "lucide-react";
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useAcademicSystems } from "../hooks/useAcademicSystems";

interface AddCourseModalProps {
  showAddCourse: boolean;
  editingCourse: any;
  onClose: () => void;
  onSave: () => void;
}

const toLocalInputValue = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  showAddCourse,
  editingCourse,
  onClose,
  onSave,
}) => {
  const { user } = useAuth();
  const { levelOptions } = useAcademicSystems();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [courseImage, setCourseImage] = useState("");
  const [academicLevel, setAcademicLevel] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  // Discount / offer (optional)
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountPrice, setDiscountPrice] = useState("");
  const [discountPct, setDiscountPct] = useState("");
  const [discountLabel, setDiscountLabel] = useState("");
  const [discountEndsAt, setDiscountEndsAt] = useState("");

  useEffect(() => {
    if (editingCourse) {
      setTitle(editingCourse.title || "");
      setDescription(editingCourse.description || "");
      setPrice(editingCourse.price?.toString() || "");
      setCourseImage(editingCourse.course_image || "");
      setAcademicLevel(editingCourse.academic_level || "");
      setIsPublished(editingCourse.is_published ?? true);
      setDiscountEnabled(editingCourse.discount_price != null);
      setDiscountPrice(
        editingCourse.discount_price != null ? String(editingCourse.discount_price) : ""
      );
      const ep = Number(editingCourse.price);
      const edp = Number(editingCourse.discount_price);
      setDiscountPct(
        ep > 0 && Number.isFinite(edp) && edp < ep
          ? String(Math.round((1 - edp / ep) * 1000) / 10)
          : ""
      );
      setDiscountLabel(editingCourse.discount_label || "");
      setDiscountEndsAt(toLocalInputValue(editingCourse.discount_ends_at));
    } else {
      setTitle("");
      setDescription("");
      setPrice("");
      setCourseImage("");
      setAcademicLevel("");
      setIsPublished(true);
      setDiscountEnabled(false);
      setDiscountPrice("");
      setDiscountPct("");
      setDiscountLabel("");
      setDiscountEndsAt("");
    }
  }, [editingCourse, showAddCourse]);

  const handleSave = async () => {
    if (!title.trim() || !description.trim()) {
      alert("Please fill in all required fields");
      return;
    }

    // MUST have user.id for new courses (instructor_id is NOT NULL in database)
    if (!editingCourse && !user?.id) {
      alert("You must be logged in to create a course");
      return;
    }

    const priceNum = price ? parseFloat(price) : 0;
    const discountFields: {
      discount_price: number | null;
      discount_label: string | null;
      discount_ends_at: string | null;
    } = { discount_price: null, discount_label: null, discount_ends_at: null };

    if (discountEnabled) {
      const dp = parseFloat(discountPrice);
      if (!(priceNum > 0)) {
        alert("Discounts require a paid course — set a price first");
        return;
      }
      if (!Number.isFinite(dp) || dp < 0 || dp >= priceNum) {
        alert("Discounted price must be a number >= 0 and less than the original price");
        return;
      }
      discountFields.discount_price = dp;
      discountFields.discount_label = discountLabel.trim() || null;
      discountFields.discount_ends_at = discountEndsAt
        ? new Date(discountEndsAt).toISOString()
        : null;
    }

    try {
      setSaving(true);

      const courseData: any = {
        title: title.trim(),
        description: description.trim(),
        price: priceNum,
        course_image: courseImage.trim() || null,
        academic_level: academicLevel || null,
        is_published: isPublished,
        ...discountFields,
      };

      // Always set instructor_id for new courses
      if (!editingCourse && user?.id) {
        courseData.instructor_id = user.id;
      }

      if (editingCourse) {
        const { error } = await supabase
          .from("courses")
          .update(courseData)
          .eq("id", editingCourse.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("courses")
          .insert(courseData)
          .select();

        if (error) {
          console.error("Insert error:", error);
          throw new Error(`Failed to create course: ${error.message}`);
        }

        if (!data || data.length === 0) {
          throw new Error("Course was not created - no data returned");
        }
      }

      onSave();
      onClose();
    } catch (error) {
      console.error("Error saving course:", error);
      alert("Failed to save course");
    } finally {
      setSaving(false);
    }
  };

  if (!showAddCourse) return null;

  const priceNumPreview = price ? parseFloat(price) : 0;
  const discountPriceNum = parseFloat(discountPrice);
  const discountPriceValid =
    Number.isFinite(discountPriceNum) &&
    discountPriceNum >= 0 &&
    priceNumPreview > 0 &&
    discountPriceNum < priceNumPreview;
  const derivedPct =
    discountPriceValid && priceNumPreview > 0
      ? Math.round((1 - discountPriceNum / priceNumPreview) * 1000) / 10
      : null;

  const handleDiscountPriceChange = (value: string) => {
    setDiscountPrice(value);
    const dp = parseFloat(value);
    if (Number.isFinite(dp) && dp >= 0 && priceNumPreview > 0) {
      setDiscountPct(String(Math.round((1 - dp / priceNumPreview) * 1000) / 10));
    } else {
      setDiscountPct("");
    }
  };

  const handleDiscountPctChange = (value: string) => {
    setDiscountPct(value);
    const p = parseFloat(value);
    if (Number.isFinite(p) && priceNumPreview > 0) {
      const clamped = Math.min(Math.max(p, 0), 99.99);
      setDiscountPrice((priceNumPreview * (1 - clamped / 100)).toFixed(2));
    } else if (value === "") {
      setDiscountPrice("");
    }
  };

  const inputClass =
    "w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";
  const textareaClass =
    "w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl p-4 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";
  const selectClass =
    "w-full bg-card text-slate-900 dark:text-foreground border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none cursor-pointer";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-slate-100 dark:border-border shadow-2xl dark:shadow-none p-6 sm:p-8 max-w-2xl w-full text-slate-900 dark:text-foreground overflow-y-auto max-h-[90vh]">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
                {editingCourse ? "Edit Course" : "Add New Course"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {editingCourse ? "Update course details" : "Create a new course on the platform"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground rounded-lg bg-muted hover:bg-slate-200 dark:hover:bg-white/10 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="my-6 border-t border-slate-100 dark:border-border" />

        <div className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              Course Title <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              placeholder="Enter course title"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              Course Description <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={textareaClass}
              rows={4}
              placeholder="Enter detailed course description"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              Price (EGP)
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={inputClass}
              placeholder="Leave empty for free course"
              min="0"
              step="0.01"
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Leave empty or 0 to make the course free
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              Academic Level
            </label>
            <select
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className={selectClass}
            >
              <option value="" className="bg-card text-slate-900 dark:text-foreground">All Levels</option>
              {levelOptions.map((level) => (
                <option key={level.value} value={level.value} className="bg-card text-slate-900 dark:text-foreground">
                  {level.en}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground mt-1.5">
              Select the target academic level for this course (optional)
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              Course Image URL
            </label>
            <input
              type="text"
              value={courseImage}
              onChange={(e) => setCourseImage(e.target.value)}
              className={inputClass}
              placeholder="https://example.com/image.jpg"
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Paste a URL for the course thumbnail (optional)
            </p>
          </div>

          {/* Discount & Offer (optional) */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  Discount &amp; Offer (optional)
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Show a lower price for a limited time — students see the original price crossed out
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiscountEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                  discountEnabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-white/15"
                }`}
                aria-pressed={discountEnabled}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    discountEnabled ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0.5 rtl:-translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            {discountEnabled && (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
                      Discounted Price (EGP)
                    </label>
                    <input
                      type="number"
                      value={discountPrice}
                      onChange={(e) => handleDiscountPriceChange(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. 350"
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
                      Discount %
                    </label>
                    <input
                      type="number"
                      value={discountPct}
                      onChange={(e) => handleDiscountPctChange(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. 30"
                      min="0"
                      max="99.99"
                      step="0.1"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Editing either field updates the other automatically
                    </p>
                  </div>
                </div>

                {discountPrice !== "" && !discountPriceValid && priceNumPreview > 0 && (
                  <p className="text-xs font-semibold text-red-500 dark:text-red-400">
                    Discounted price must be ≥ 0 and less than {priceNumPreview} EGP
                  </p>
                )}
                {discountEnabled && !(priceNumPreview > 0) && (
                  <p className="text-xs font-semibold text-red-500 dark:text-red-400">
                    Set a course price above first — discounts only apply to paid courses
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
                      Offer Title (optional)
                    </label>
                    <input
                      type="text"
                      value={discountLabel}
                      onChange={(e) => setDiscountLabel(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. Final review offer"
                      maxLength={120}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
                      Offer Ends At (optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={discountEndsAt}
                      onChange={(e) => setDiscountEndsAt(e.target.value)}
                      className={inputClass}
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      After this time the original price returns automatically
                    </p>
                  </div>
                </div>

                {/* Live preview — exactly what the student will see */}
                <div className="rounded-xl border border-white/10 bg-[#0E1424]/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Student preview
                  </p>
                  {discountPriceValid ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm text-slate-400 line-through">
                        {priceNumPreview} EGP
                      </span>
                      <span className="text-lg font-black text-emerald-400">
                        {discountPriceNum} EGP
                      </span>
                      {derivedPct != null && derivedPct > 0 && (
                        <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {derivedPct}% OFF
                        </span>
                      )}
                      {discountLabel.trim() && (
                        <span className="text-xs font-semibold text-amber-300">
                          {discountLabel.trim()}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">
                      {priceNumPreview > 0
                        ? `${priceNumPreview} EGP — enter a valid discounted price to preview`
                        : "Set a course price to enable a discount"}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-3 p-4 rounded-xl border border-border bg-slate-50 dark:bg-muted">
            <input
              type="checkbox"
              id="publish-course"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 mt-0.5 text-amber-500 dark:text-amber-400 rounded focus:ring-amber-500 dark:focus:ring-amber-400/40"
            />
            <div>
              <label htmlFor="publish-course" className="block text-sm font-bold text-slate-800 dark:text-foreground cursor-pointer">
                Publish immediately — visible to all students
              </label>
              <p className="text-xs text-muted-foreground mt-1">
                Leave unchecked to save as a draft (visible only to you). You can publish/unpublish anytime from the Courses tab.
              </p>
            </div>
          </div>
        </div>

        <div className="my-6 border-t border-slate-100 dark:border-border" />

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={saving}
            className="bg-muted hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-muted-foreground font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md dark:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {editingCourse ? "Update Course" : "Create Course"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};