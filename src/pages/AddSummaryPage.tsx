import { useState } from "react";
import { Upload, Send, CheckCircle, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { uploadToCloudinary } from "../lib/cloudinary";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications as useBrowserNotifications } from "../components/NotificationManager";
import { useNotifications as useDbNotifications } from "../hooks/useNotifications";
import type { SummaryInsert } from "../types/database";
import { FileDropzone } from "../components/FileDropzone";
import { ACADEMIC_LEVELS, DEPARTMENTS } from "../constants/academic";

interface AddSummaryPageProps {
  onNavigate: (page: string) => void;
}

function AddSummaryPage({ onNavigate }: AddSummaryPageProps) {
  const { user, displayName } = useAuth();
  const { sendNotification } = useBrowserNotifications();
  const { notifyAdmins } = useDbNotifications();
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    content: "",
  });

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [uploadProgress, setUploadProgress] = useState<{
    [key: string]: number;
  }>({});
  const [uploadStage, setUploadStage] = useState<string>("");
  const [attachmentType, setAttachmentType] = useState<"file" | "link">("file");
  const [driveLink, setDriveLink] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setUploadProgress({});
    setUploadStage("");

    try {
      // Validate attachment data
      if (attachmentType === "link" && driveLink.trim()) {
        // Basic URL validation
        try {
          new URL(driveLink.trim());
        } catch {
          setError("Please enter a valid link");
          return;
        }
      } else if (attachmentType === "link" && !driveLink.trim()) {
        setError("Please enter a Google Drive link or choose to upload a file");
        return;
      }

      let cloudinaryResult = null;
      const uploadedImageUrls: string[] = [];

      if (attachmentType === "file" && pdfFile) {
        // Upload file to Cloudinary with metadata
        setUploadStage("Uploading PDF file...");
        cloudinaryResult = await uploadToCloudinary(pdfFile, {
          folder: "masarx-summaries",
          onProgress: (progress, stage) => {
            setUploadProgress((prev) => ({ ...prev, pdf: progress }));
            setUploadStage(stage);
          },
        });

        console.log("File uploaded to Cloudinary:", cloudinaryResult.public_id);
      }

      // Upload images to Cloudinary
      if (imageFiles.length > 0) {
        setUploadStage("Uploading images...");
        for (let i = 0; i < imageFiles.length; i++) {
          const imageFile = imageFiles[i];
          try {
            const imageResult = await uploadToCloudinary(imageFile, {
              folder: "masarx-summary-images",
              onProgress: (progress, stage) => {
                const overallProgress =
                  (i * 100 + progress) / imageFiles.length;
                setUploadProgress((prev) => ({
                  ...prev,
                  images: overallProgress,
                }));
                setUploadStage(
                  `Uploading image ${i + 1}/${imageFiles.length}: ${stage}`
                );
              },
            });
            uploadedImageUrls.push(imageResult.url);
            console.log("Image uploaded to Cloudinary:", imageResult.public_id);
          } catch (imgError) {
            console.error("Error uploading image:", imgError);
            // Continue with other images even if one fails
          }
        }
      }

      // Create summary record in database
      const summaryData: SummaryInsert = {
        title: formData.title,
        subject: formData.subject,
        year: formData.year,
        department: formData.department,
        content:
          uploadedImageUrls.length > 0
            ? `${formData.content}\n\n[IMAGES:${JSON.stringify(
                uploadedImageUrls
              )}]`
            : formData.content,
        contributor_name: displayName || null,
        pdf_url:
          attachmentType === "file"
            ? cloudinaryResult?.url || null
            : driveLink || null,
        status: "pending",
        user_id: user?.id || "",
      };

      const { data: insertedData, error: insertError } = await supabase
        .from("summaries")
        .insert(summaryData)
        .select()
        .single();

      if (insertError) throw insertError;

      // Send notification to admins
      notifyAdmins(
        "New summary needs review",
        `Summary "${formData.title}" submitted by ${displayName || "Anonymous"}`,
        "admin_submission",
        insertedData.id,
        "summary"
      );

      setSuccess(true);

      // Send success notification to user
      const notificationMessage = pdfFile
        ? `Summary "${formData.title}" uploaded and will be reviewed soon`
        : `Summary "${formData.title}" submitted and will be reviewed soon`;

      sendNotification("Summary submitted successfully!", {
        body: notificationMessage,
        icon: "/logo.png",
        tag: "summary-submitted",
      });

      // Notify admins via webhook (for files) or here (for text summaries)
      if (!pdfFile && insertedData) {
        notifyAdmins(
          "New summary needs review",
          `Summary "${formData.title}" in ${
            formData.subject
          } submitted by ${displayName || "User"}`,
          "admin_submission",
          insertedData.id,
          "summary"
        );
      }

      setFormData({
        title: "",
        subject: "",
        year: "",
        department: "",
        content: "",
      });
      setPdfFile(null);
      setImageFiles([]);
      setAttachmentType("file");
      setDriveLink("");
      setUploadProgress({});
      setUploadStage("");

      setTimeout(() => {
        onNavigate("home");
      }, 2000);
    } catch (err) {
      console.error("Error submitting summary:", err);
      setError("An error occurred while submitting the summary. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const removeImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 sm:p-8 text-center transition-colors">
          <CheckCircle className="w-12 h-12 sm:w-16 sm:h-16 text-green-600 dark:text-green-400 mx-auto mb-4" />
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Summary submitted successfully!
          </h2>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4">
            The summary will be reviewed by moderators and published soon
          </p>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-500">
            You will be redirected to the home page...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 lg:p-8 transition-colors">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Add New Summary
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4 sm:mb-6">
          Share your summary with fellow students
        </p>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg p-4 mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div>
            <label
              htmlFor="summary-title"
              className="block text-sm font-medium text-zinc-300 mb-2"
            >
              Summary Title <span className="text-red-500">*</span>
            </label>
            <input
              id="summary-title"
              name="summaryTitle"
              type="text"
              required
              autoComplete="off"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 placeholder-zinc-500 text-base"
              placeholder="Example: Chapter 1 Summary - Introduction to Programming"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="summary-department"
                className="block text-sm font-medium text-zinc-300 mb-2"
              >
                Department <span className="text-red-500">*</span>
              </label>
              <select
                id="summary-department"
                name="summaryDepartment"
                required
                autoComplete="off"
                value={formData.department}
                onChange={(e) =>
                  setFormData({ ...formData, department: e.target.value })
                }
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100"
              >
                <option value="" className="bg-zinc-900 text-zinc-100">Select Department</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="bg-zinc-900 text-zinc-100">
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="summary-year"
                className="block text-sm font-medium text-zinc-300 mb-2"
              >
                Academic Level <span className="text-red-500">*</span>
              </label>
              <select
                id="summary-year"
                name="summaryYear"
                required
                autoComplete="off"
                value={formData.year}
                onChange={(e) =>
                  setFormData({ ...formData, year: e.target.value })
                }
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100"
              >
                <option value="" className="bg-zinc-900 text-zinc-100">Select Level</option>
                {ACADEMIC_LEVELS.map((level) => (
                  <option key={level} value={level} className="bg-zinc-900 text-zinc-100">
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="summary-subject"
              className="block text-sm font-medium text-zinc-300 mb-2"
            >
              Subject Name <span className="text-red-500">*</span>
            </label>
              <select
                id="summary-subject"
                name="summarySubject"
                required
                autoComplete="off"
                value={formData.subject}
                onChange={(e) =>
                  setFormData({ ...formData, subject: e.target.value })
                }
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100"
              >
                <option value="" className="bg-zinc-900 text-zinc-100">Select Subject</option>
                <option value="Information Technology Fundamentals" className="bg-zinc-900 text-zinc-100">
                  Information Technology Fundamentals
                </option>
                <option value="Hand Drawing" className="bg-zinc-900 text-zinc-100">Hand Drawing</option>
                <option value="Organization Behavior" className="bg-zinc-900 text-zinc-100">Organization Behavior</option>
                <option value="Physics 1" className="bg-zinc-900 text-zinc-100">Physics 1</option>
                <option value="Mathematics 1" className="bg-zinc-900 text-zinc-100">Mathematics 1</option>
                <option value="Human Rights" className="bg-zinc-900 text-zinc-100">Human Rights</option>
                <option value="Electronics" className="bg-zinc-900 text-zinc-100">Electronics</option>
                <option value="English Language" className="bg-zinc-900 text-zinc-100">English Language</option>
                <option value="Islamic Culture" className="bg-zinc-900 text-zinc-100">Islamic Culture</option>
                <option value="Scientific Thinking" className="bg-zinc-900 text-zinc-100">Scientific Thinking</option>
                <option value="Mathematics Fundamentals" className="bg-zinc-900 text-zinc-100">Mathematics Fundamentals</option>
              </select>
          </div>

          <div>
            <label
              htmlFor="summary-content"
              className="block text-sm font-medium text-zinc-300 mb-2"
            >
              Summary Content <span className="text-red-500">*</span>
            </label>
            <textarea
              id="summary-content"
              name="summaryContent"
              required
              autoComplete="off"
              value={formData.content}
              onChange={(e) =>
                setFormData({ ...formData, content: e.target.value })
              }
              rows={10}
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 placeholder-zinc-500 text-base"
              placeholder="Write summary content here..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Attachments (Optional)
            </label>

            {/* Attachment Type */}
            <div className="flex gap-4 mb-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="attachmentType"
                  value="file"
                  checked={attachmentType === "file"}
                  onChange={(e) => setAttachmentType(e.target.value as "file")}
                  className="ml-2 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-zinc-300 mr-2">
                  Upload PDF File
                </span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="attachmentType"
                  value="link"
                  checked={attachmentType === "link"}
                  onChange={(e) => setAttachmentType(e.target.value as "link")}
                  className="ml-2 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-zinc-300 mr-2">
                  Google Drive Link
                </span>
              </label>
            </div>

            {/* Upload File */}
            {attachmentType === "file" && (
              <div className="mb-4">
                <label               className="block text-xs font-medium text-zinc-500 mb-2">
                  Upload PDF File
                </label>
                <FileDropzone
                  onFileSelect={(files) => {
                    if (files.length > 0) {
                      // Create a synthetic event to reuse existing handler logic or call logic directly
                      // Reusing logic directly is cleaner here
                      const file = files[0];
                      if (file && file.type === "application/pdf") {
                        setPdfFile(file);
                        setError("");
                      } else {
                        setError("Please select a PDF file only");
                        setPdfFile(null);
                      }
                    }
                  }}
                  accept=".pdf"
                  className="w-full h-32"
                >
                  <div className="flex flex-col items-center justify-center w-full h-full border-2 border-gray-300 dark:border-gray-600 border-dashed rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 text-gray-500 dark:text-gray-400 mb-2" />
                      {pdfFile ? (
                        <p className="text-sm text-gray-700 dark:text-gray-300">
                          {pdfFile.name}
                        </p>
                      ) : (
                        <>
                          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                            <span className="font-semibold">
                              Click or drag to upload PDF file
                            </span>
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500">
                            PDF only (up to 10MB)
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </FileDropzone>
              </div>
            )}

            {/* Google Drive Link */}
            {attachmentType === "link" && (
              <div className="mb-4">
                <label               className="block text-xs font-medium text-zinc-500 mb-2">
                  Google Drive Link
                </label>
                <input
                  type="url"
                  value={driveLink}
                  onChange={(e) => setDriveLink(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full px-3 sm:px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 placeholder-zinc-500 text-base"
                />
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                  Make sure the link is accessible to everyone (public)
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Upload Images (Optional)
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
              <div className="flex flex-col items-center justify-center w-full h-full border-2 border-gray-300 dark:border-gray-600 border-dashed rounded-lg bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-8 h-8 text-gray-500 dark:text-gray-400 mb-2" />
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                    <span className="font-semibold">
                      Click or drag to upload images
                    </span>
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    JPEG, PNG, GIF, WebP (up to 5MB per image)
                  </p>
                </div>
              </div>
            </FileDropzone>

            {/* Display Selected Images */}
            {imageFiles.length > 0 && (
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {imageFiles.map((file, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-24 object-cover rounded-lg border border-gray-200 dark:border-gray-600"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Remove Image"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {displayName && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>Note:</strong> Summary will be published under name:{" "}
                <strong>{displayName}</strong>
              </p>
            </div>
          )}

          {/* Progress indicator during upload */}
          {loading && uploadStage && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-blue-800 dark:text-blue-300">
                  {uploadStage}
                </span>
                {Object.values(uploadProgress).some((p) => p > 0) && (
                  <span className="text-sm text-blue-600 dark:text-blue-400">
                    {Math.round(
                      Object.values(uploadProgress).reduce(
                        (a, b) => Math.max(a, b),
                        0
                      )
                    )}
                    %
                  </span>
                )}
              </div>
              {Object.values(uploadProgress).some((p) => p > 0) && (
                <div className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2">
                  <div
                    className="bg-blue-600 dark:bg-blue-500 h-2 rounded-full transition-all duration-300"
                    style={{
                      width: `${Object.values(uploadProgress).reduce(
                        (a, b) => Math.max(a, b),
                        0
                      )}%`,
                    }}
                  ></div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-lg font-medium focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Submit Summary</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddSummaryPage;
