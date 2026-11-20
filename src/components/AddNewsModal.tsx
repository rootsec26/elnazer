import { useState } from "react";
import { X, Upload, Sparkles } from "lucide-react";
import { Database } from "../types/database";
import { uploadToCloudinary } from "../lib/cloudinary";
import { FileDropzone } from "./FileDropzone";
import { DEPARTMENTS } from "../constants/academic";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";

interface AddNewsModalProps {
  showAddNews: boolean;
  newNews: Database["public"]["Tables"]["news"]["Insert"];
  onSetShowAddNews: (show: boolean) => void;
  onSetNewNews: (news: Database["public"]["Tables"]["news"]["Insert"]) => void;
  onAddNews: (
    news: Database["public"]["Tables"]["news"]["Insert"],
    fileUrl: string | null,
    imageUrls: string[] | null,
    customCategory: string | null
  ) => void;
}

export function AddNewsModal({
  showAddNews,
  newNews,
  onSetShowAddNews,
  onSetNewNews,
  onAddNews,
}: AddNewsModalProps) {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { levelOptions } = useAcademicSystems();
  const [fileFile, setFileFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [customCategory, setCustomCategory] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!showAddNews) return null;

  const removeImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddNews = async () => {
    // Check authentication first
    if (!user) {
      setError(t("admin.news.mustBeLoggedIn"));
      return;
    }

    setLoading(true);
    setError("");
    let fileUrl: string | null = null;
    const imageUrls: string[] = [];

    try {
      if (fileFile) {
        const result = await uploadToCloudinary(fileFile, {
          folder: "masarx-news-files",
        });
        fileUrl = result.url;
      }

      if (imageFiles.length > 0) {
        for (const imageFile of imageFiles) {
          const result = await uploadToCloudinary(imageFile, {
            folder: "masarx-news-images",
          });
          imageUrls.push(result.url);
        }
      }

      const finalNewsData = {
        ...newNews,
        type:
          (newNews.type as any) === "custom"
            ? "announcement"
            : (newNews.type as "announcement" | "update" | "important"),
      };

      onAddNews(finalNewsData, fileUrl, imageUrls, customCategory);
      setFileFile(null);
      setImageFiles([]);
      setCustomCategory("");
    } catch (err) {
      console.error("Error uploading files:", err);
      setError(t("admin.news.uploadError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 modal-luxury-backdrop flex items-center justify-center p-4 z-50">
      <div className="glass-premium rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] max-w-2xl w-full max-h-[90vh] overflow-y-auto border-gold/[0.08]">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-gold" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {t("admin.news.addTitle")}
                </h2>
                <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">{t("admin.news.addSubtitle")}</p>
              </div>
            </div>
            <button
              onClick={() => onSetShowAddNews(false)}
              className="p-2 text-gray-500 dark:text-muted-foreground hover:text-gold rounded-lg hover:bg-white/5 dark:hover:bg-white/[0.06] transition-all duration-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="divider-gold mb-6" />

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 dark:text-red-300 rounded-xl p-4 mb-6 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                {t("admin.news.titleLabel")}
              </label>
              <input
                type="text"
                value={newNews.title}
                onChange={(e) =>
                  onSetNewNews({ ...newNews, title: e.target.value })
                }
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                placeholder={t("admin.news.titlePlaceholder")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                {t("admin.news.typeLabel")}
              </label>
              <select
                value={newNews.type}
                onChange={(e) =>
                  onSetNewNews({
                    ...newNews,
                    type: e.target.value as any,
                  })
                }
                className="gold-select w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="announcement" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("news.typeAnnouncement")}</option>
                <option value="update" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("news.typeUpdate")}</option>
                <option value="important" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("admin.news.typeImportant")}</option>
                <option value="custom" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("admin.news.typeCustom")}</option>
              </select>
            </div>

            {(newNews.type as any) === "custom" && (
              <div>
                <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                  {t("admin.news.customCategoryLabel")}
                </label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                  placeholder={t("admin.news.customCategoryPlaceholder")}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                {t("admin.news.contentLabel")}
              </label>
              <textarea
                value={newNews.content}
                onChange={(e) =>
                  onSetNewNews({ ...newNews, content: e.target.value })
                }
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm min-h-[100px]"
                placeholder={t("admin.news.contentPlaceholder")}
              ></textarea>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                  {t("admin.news.levelLabel")}
                </label>
              <select
                value={newNews.year || ""}
                onChange={(e) =>
                  onSetNewNews({ ...newNews, year: e.target.value || null })
                }
                className="gold-select w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("summaries.allLevels")}</option>
                {levelOptions.map((level) => (
                  <option key={level.value} value={level.value} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                    {language === "ar" ? level.ar : level.en}
                  </option>
                ))}
              </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                  {t("admin.news.departmentLabel")}
                </label>
              <select
                value={newNews.department || ""}
                onChange={(e) =>
                  onSetNewNews({
                    ...newNews,
                    department: e.target.value || null,
                  })
                }
                className="gold-select w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("admin.news.allDepartments")}</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                    {dept}
                  </option>
                ))}
              </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                  {t("admin.news.subjectLabel")}
                </label>
                <input
                  type="text"
                  value={newNews.subject || ""}
                  onChange={(e) =>
                    onSetNewNews({
                      ...newNews,
                      subject: e.target.value || null,
                    })
                  }
                  className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                  placeholder={t("admin.news.subjectPlaceholder")}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                Upload file (PDF or Word) (Optional)
              </label>
              <FileDropzone
                onFileSelect={(files) => {
                  if (files.length > 0) {
                    const file = files[0];
                    if (
                      file &&
                      (file.type === "application/pdf" ||
                        file.type === "application/msword" ||
                        file.type ===
                          "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
                    ) {
                      setFileFile(file);
                      setError("");
                    } else {
                      setError("Please select a PDF or Word file only");
                      setFileFile(null);
                    }
                  }
                }}
                accept=".pdf,.doc,.docx"
                className="w-full h-32"
              >
                <div className="flex flex-col items-center justify-center w-full h-full border-2 border-white/[0.06] border-dashed rounded-xl bg-card/[0.02] hover:bg-card/[0.04] hover:border-gold/30 transition-all duration-300 cursor-pointer">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 text-gray-500 dark:text-muted-foreground mb-2" />
                    {fileFile ? (
                      <p className="text-sm text-gold">
                        {fileFile.name}
                      </p>
                    ) : (
                      <>
                        <p className="mb-2 text-sm text-gray-400 dark:text-muted-foreground">
                          <span className="font-semibold">
                            Click or drag to upload file
                          </span>
                        </p>
                        <p className="text-xs text-gray-500 dark:text-muted-foreground">
                          PDF, Word (up to 10MB)
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </FileDropzone>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                Upload images (Optional)
              </label>
              <FileDropzone
                onFileSelect={(files) => {
                  const validImages = files.filter((file) => {
                    const validTypes = [
                      "image/jpeg",
                      "image/jpg",
                      "image/png",
                      "image/gif",
                      "image/webp",
                    ];
                    return validTypes.includes(file.type);
                  });

                  if (validImages.length !== files.length) {
                    setError(
                      "Some selected files are not valid images (JPEG, PNG, GIF, WebP only)"
                    );
                  } else {
                    setError("");
                  }

                  setImageFiles((prev) => [...prev, ...validImages]);
                }}
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                multiple
                className="w-full h-32"
              >
                <div className="flex flex-col items-center justify-center w-full h-full border-2 border-white/[0.06] border-dashed rounded-xl bg-card/[0.02] hover:bg-card/[0.04] hover:border-gold/30 transition-all duration-300 cursor-pointer">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 text-gray-500 dark:text-muted-foreground mb-2" />
                    <p className="mb-2 text-sm text-gray-400 dark:text-muted-foreground">
                      <span className="font-semibold">
                        Click or drag to upload images
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-muted-foreground">
                      JPEG, PNG, GIF, WebP (up to 5MB per image)
                    </p>
                  </div>
                </div>
              </FileDropzone>

              {imageFiles.length > 0 && (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {imageFiles.map((file, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`Preview ${index + 1}`}
                        className="w-full h-24 object-cover rounded-xl border border-white/[0.06]"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute -top-2 -right-2 bg-red-500/90 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg dark:shadow-none"
                        title="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                Priority
              </label>
              <input
                type="number"
                value={newNews.priority}
                onChange={(e) =>
                  onSetNewNews({
                    ...newNews,
                    priority: parseInt(e.target.value) || 0,
                  })
                }
                className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                placeholder="Enter priority (0-10)"
                min="0"
                max="10"
              />
            </div>
          </div>

          <div className="divider-gold my-6" />

          <div className="flex gap-3">
            <button
              onClick={handleAddNews}
              disabled={loading}
              className="btn-gold-primary flex-1 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Adding..." : "Add News"}
            </button>
            <button
              onClick={() => onSetShowAddNews(false)}
              className="px-6 py-2.5 rounded-lg border border-white/[0.08] text-gray-400 dark:text-muted-foreground hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
