import { Loader2, Save, X, Sparkles } from "lucide-react";
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

interface AddCourseModalProps {
  showAddCourse: boolean;
  editingCourse: any;
  onClose: () => void;
  onSave: () => void;
}

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  showAddCourse,
  editingCourse,
  onClose,
  onSave,
}) => {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [courseImage, setCourseImage] = useState("");
  const [academicLevel, setAcademicLevel] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingCourse) {
      setTitle(editingCourse.title || "");
      setDescription(editingCourse.description || "");
      setPrice(editingCourse.price?.toString() || "");
      setCourseImage(editingCourse.course_image || "");
      setAcademicLevel(editingCourse.academic_level || "");
      setIsPublished(editingCourse.is_published ?? true);
    } else {
      setTitle("");
      setDescription("");
      setPrice("");
      setCourseImage("");
      setAcademicLevel("");
      setIsPublished(true);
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

    try {
      setSaving(true);

      const courseData: any = {
        title: title.trim(),
        description: description.trim(),
        price: price ? parseFloat(price) : 0,
        course_image: courseImage.trim() || null,
        academic_level: academicLevel || null,
        is_published: isPublished,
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
              <option value="1st Secondary" className="bg-card text-slate-900 dark:text-foreground">1st Secondary</option>
              <option value="2nd Secondary" className="bg-card text-slate-900 dark:text-foreground">2nd Secondary</option>
              <option value="3rd Secondary" className="bg-card text-slate-900 dark:text-foreground">3rd Secondary</option>
              <option value="Azhari 1st Secondary" className="bg-card text-slate-900 dark:text-foreground">Azhari 1st Secondary</option>
              <option value="Azhari 2nd Secondary" className="bg-card text-slate-900 dark:text-foreground">Azhari 2nd Secondary</option>
              <option value="Azhari 3rd Secondary" className="bg-card text-slate-900 dark:text-foreground">Azhari 3rd Secondary</option>
              <option value="Baccalaureate 2nd Secondary" className="bg-card text-slate-900 dark:text-foreground">Baccalaureate 2nd Secondary</option>
              <option value="1st Preparatory" className="bg-card text-slate-900 dark:text-foreground">1st Preparatory</option>
              <option value="2nd Preparatory" className="bg-card text-slate-900 dark:text-foreground">2nd Preparatory</option>
              <option value="3rd Preparatory" className="bg-card text-slate-900 dark:text-foreground">3rd Preparatory</option>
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