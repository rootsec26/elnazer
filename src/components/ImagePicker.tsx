import { useRef, useState } from "react";
import {
  ImagePlus,
  Link2,
  UploadCloud,
  Trash2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { uploadToCloudinary } from "../lib/cloudinary";
import {
  COVER_IMAGE_ACCEPTED_TYPES,
  COVER_IMAGE_CLOUDINARY_FOLDER,
  COVER_IMAGE_MAX_BYTES,
  COVER_IMAGE_MAX_DIMENSION,
  isAcceptedCoverImageType,
  isHttpsImageUrl,
} from "../lib/imageUrl";

interface ImagePickerProps {
  /** Current image URL (https). Empty string means no image. */
  value: string;
  onChange: (url: string) => void;
  /** Cloudinary folder for uploaded files. */
  folder?: string;
  /** Tailwind aspect class for the preview, e.g. "aspect-[16/10]". */
  aspectClassName?: string;
  disabled?: boolean;
}

type Tab = "upload" | "link";

/**
 * Downscale + re-encode to WebP (max 1200px, quality 0.8) before upload so
 * cover images stay small. Falls back to JPEG when WebP isn't supported.
 */
async function compressCoverImage(file: File): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      COVER_IMAGE_MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/webp", 0.8);
    });
    const finalBlob =
      blob && blob.type === "image/webp"
        ? blob
        : await new Promise<Blob | null>((resolve) => {
            canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85);
          });

    if (!finalBlob) throw new Error("encode failed");
    const ext = finalBlob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "cover";
    return new File([finalBlob], `${baseName}.${ext}`, { type: finalBlob.type });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImagePicker({
  value,
  onChange,
  folder = COVER_IMAGE_CLOUDINARY_FOLDER,
  aspectClassName = "aspect-[16/10]",
  disabled = false,
}: ImagePickerProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<Tab>("upload");
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [linkInput, setLinkInput] = useState(value || "");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = {
    uploadTab: isAr ? "رفع من الجهاز" : "Upload from device",
    linkTab: isAr ? "رابط صورة" : "Image link",
    dropTitle: isAr ? "اسحب الصورة هنا أو اضغط للاختيار" : "Drag & drop or click to browse",
    dropHint: isAr
      ? "JPG / PNG / WebP / GIF — بحد أقصى 5MB"
      : "JPG / PNG / WebP / GIF — max 5MB",
    remove: isAr ? "إزالة الصورة" : "Remove image",
    linkLabel: isAr ? "رابط الصورة (https)" : "Image URL (https)",
    linkPlaceholder: "https://example.com/cover.jpg",
    uploading: isAr ? "جاري رفع الصورة..." : "Uploading image...",
    errType: isAr
      ? "نوع الملف غير مدعوم. المسموح: JPG / PNG / WebP / GIF"
      : "Unsupported file type. Allowed: JPG / PNG / WebP / GIF",
    errSize: isAr
      ? "حجم الصورة كبير جداً. الحد الأقصى 5MB."
      : "Image is too large. Maximum size is 5MB.",
    errLink: isAr
      ? "الرابط يجب أن يبدأ بـ https://"
      : "Link must start with https://",
    errPreview: isAr
      ? "تعذّر تحميل الصورة من هذا الرابط"
      : "Could not load the image from this link",
    errUpload: isAr
      ? "فشل رفع الصورة. حاول مرة أخرى."
      : "Image upload failed. Please try again.",
  };

  const handleFiles = async (files: FileList | File[] | null) => {
    const file = files?.[0];
    if (!file || disabled || uploading) return;
    setError(null);

    if (!isAcceptedCoverImageType(file)) {
      setError(t.errType);
      return;
    }
    if (file.size > COVER_IMAGE_MAX_BYTES) {
      setError(t.errSize);
      return;
    }

    setUploading(true);
    setUploadStage(isAr ? "جاري تجهيز الصورة..." : "Preparing image...");
    try {
      const compressed = await compressCoverImage(file);
      const result = await uploadToCloudinary(compressed, {
        folder,
        resourceType: "image",
        onProgress: (_p, stage) => setUploadStage(stage),
      });
      setPreviewFailed(false);
      onChange(result.url);
      setLinkInput(result.url);
      setTab("link");
    } catch (err: any) {
      console.error("[ImagePicker] upload failed:", err);
      setError(err?.message || t.errUpload);
    } finally {
      setUploading(false);
      setUploadStage("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleLinkChange = (raw: string) => {
    setLinkInput(raw);
    setLinkError(null);
    const trimmed = raw.trim();
    if (!trimmed) {
      onChange("");
      setPreviewFailed(false);
      return;
    }
    if (!isHttpsImageUrl(trimmed)) {
      setLinkError(t.errLink);
      return;
    }
    onChange(trimmed);
    setPreviewFailed(false);
  };

  const removeImage = () => {
    onChange("");
    setLinkInput("");
    setPreviewFailed(false);
    setError(null);
    setLinkError(null);
  };

  return (
    <div className="space-y-3">
      {/* Preview */}
      {value ? (
        <div className={`relative ${aspectClassName} w-full rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.04]`}>
          {!previewFailed ? (
            <img
              src={value}
              alt=""
              loading="lazy"
              onError={() => setPreviewFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
              <AlertCircle className="w-6 h-6" />
              <span className="text-xs">{t.errPreview}</span>
            </div>
          )}
          <button
            type="button"
            onClick={removeImage}
            disabled={disabled}
            title={t.remove}
            className="absolute top-2 left-2 w-8 h-8 rounded-lg bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex rounded-xl bg-slate-100 dark:bg-white/[0.06] p-1 gap-1">
        {(["upload", "link"] as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
              tab === key
                ? "bg-white dark:bg-white/10 text-slate-900 dark:text-slate-100 shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            {key === "upload" ? <UploadCloud className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            {key === "upload" ? t.uploadTab : t.linkTab}
          </button>
        ))}
      </div>

      {tab === "upload" ? (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={COVER_IMAGE_ACCEPTED_TYPES.join(",")}
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <div
            role="button"
            tabIndex={0}
            onClick={() => !disabled && !uploading && fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-xl px-4 py-6 flex flex-col items-center justify-center gap-2 text-center transition-all cursor-pointer ${
              dragOver
                ? "border-amber-400 bg-amber-50 dark:bg-amber-500/10"
                : "border-slate-300 dark:border-white/15 hover:border-amber-400/70 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            } ${disabled || uploading ? "opacity-60 pointer-events-none" : ""}`}
          >
            {uploading ? (
              <>
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.uploading}</p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">{uploadStage}</p>
              </>
            ) : (
              <>
                <ImagePlus className="w-6 h-6 text-slate-400 dark:text-slate-500" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.dropTitle}</p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">{t.dropHint}</p>
              </>
            )}
          </div>
        </div>
      ) : (
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
            {t.linkLabel}
          </label>
          <input
            type="url"
            dir="ltr"
            value={linkInput}
            onChange={(e) => handleLinkChange(e.target.value)}
            placeholder={t.linkPlaceholder}
            disabled={disabled}
            className="w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none"
          />
          {linkError && (
            <p className="mt-1.5 text-xs text-red-500 dark:text-red-400 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {linkError}
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-xl px-3 py-2">
          <p className="text-red-600 dark:text-red-400 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {error}
          </p>
        </div>
      )}
    </div>
  );
}
