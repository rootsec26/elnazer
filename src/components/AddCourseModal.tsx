import { Loader2, Save, X, Sparkles } from "lucide-react";
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/Button";
import { Textarea } from "./ui/Textarea";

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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingCourse) {
      setTitle(editingCourse.title || "");
      setDescription(editingCourse.description || "");
      setPrice(editingCourse.price?.toString() || "");
      setCourseImage(editingCourse.course_image || "");
      setAcademicLevel(editingCourse.academic_level || "");
    } else {
      setTitle("");
      setDescription("");
      setPrice("");
      setCourseImage("");
      setAcademicLevel("");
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
        is_published: false, // New courses start as unpublished
      };

      // Always set instructor_id for new courses
      if (!editingCourse && user?.id) {
        courseData.instructor_id = user.id;
      }

      console.log("Course payload being sent to Supabase:", courseData);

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

  return (
    <div className="fixed inset-0 modal-luxury-backdrop flex items-center justify-center p-4 z-50">
      <div className="glass-premium rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] max-w-2xl w-full max-h-[90vh] overflow-y-auto border-gold/[0.08] animate-in">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-gold" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  {editingCourse ? "Edit Course" : "Add New Course"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {editingCourse ? "Update course details" : "Create a new course on the platform"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gold rounded-lg hover:bg-white/5 transition-all duration-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="divider-gold mb-6" />

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Course Title <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                placeholder="Enter course title"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Course Description <span className="text-red-400">*</span>
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full gold-input rounded-lg text-sm"
                rows={4}
                placeholder="Enter detailed course description"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Price (EGP)
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                placeholder="Leave empty for free course"
                min="0"
                step="0.01"
              />
              <p className="text-xs text-gray-500 mt-1.5">
                Leave empty or 0 to make the course free
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Academic Level
              </label>
              <select
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value)}
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="">All Levels</option>
                <option value="1st Secondary">1st Secondary</option>
                <option value="2nd Secondary">2nd Secondary</option>
                <option value="3rd Secondary">3rd Secondary</option>
              </select>
              <p className="text-xs text-gray-500 mt-1.5">
                Select the target academic level for this course (optional)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Course Image URL
              </label>
              <input
                type="text"
                value={courseImage}
                onChange={(e) => setCourseImage(e.target.value)}
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                placeholder="https://example.com/image.jpg"
              />
              <p className="text-xs text-gray-500 mt-1.5">
                Paste a URL for the course thumbnail (optional)
              </p>
            </div>
          </div>

          <div className="divider-gold my-6" />

          <div className="flex justify-end gap-3">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 rounded-lg border border-white/[0.08] text-gray-400 hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="btn-gold-primary px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2"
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
    </div>
  );
};
