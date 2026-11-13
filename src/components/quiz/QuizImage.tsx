import { useState } from "react";
import { Image, AlertCircle, ExternalLink } from "lucide-react";

interface QuizImageProps {
  src: string | null | undefined;
  alt?: string;
  className?: string;
  maxWidth?: string;
  maxHeight?: string;
  showFallback?: boolean;
  onImageLoad?: () => void;
  onImageError?: () => void;
}

// Valid image file extensions
const VALID_IMAGE_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".ico", ".tiff", ".tif"
];

// Blocked domains (proxy/redirect URLs that cause issues)
const BLOCKED_DOMAINS = [
  "google.com/imgres",
  "google.com/images",
  "images.google.com",
  "encrypted-tbn0.gstatic.com",
  "lh3.googleusercontent.com",
];

const isValidImageUrl = (url: string): boolean => {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed === "") return false;

  // Allow data URIs
  if (trimmed.startsWith("data:image/")) return true;

  // Allow blob URLs
  if (trimmed.startsWith("blob:")) return true;

  // Check for valid URL format
  try {
    const parsed = new URL(trimmed);
    // Only allow http and https protocols
    if (!["http:", "https:"].includes(parsed.protocol)) return false;

    // Block proxy/redirect URLs
    const fullUrl = parsed.hostname + parsed.pathname;
    for (const blocked of BLOCKED_DOMAINS) {
      if (fullUrl.includes(blocked)) return false;
    }

    // Check for valid image extension (query params allowed)
    const pathname = parsed.pathname.toLowerCase();
    const hasValidExtension = VALID_IMAGE_EXTENSIONS.some(ext => pathname.endsWith(ext));

    // Also allow URLs without extensions (likely dynamic image endpoints)
    // but only if they're from known image hosting patterns
    if (!hasValidExtension) {
      // Allow if URL contains common image path patterns
      const imagePatterns = ['/image/', '/img/', '/photos/', '/media/', '/uploads/', '/attachments/'];
      const hasImagePattern = imagePatterns.some(p => pathname.includes(p));
      // Allow Supabase storage URLs (they use signed URLs with tokens)
      const isSupabaseStorage = parsed.hostname.includes('supabase') && pathname.includes('/storage/');
      if (!hasImagePattern && !isSupabaseStorage) {
        return false;
      }
    }

    return true;
  } catch {
    // If URL parsing fails, check if it looks like a relative path
    if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) return true;
    return false;
  }
};

// Get the resolved image URL for display
const getDisplayUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    // For Google proxy URLs, try to extract the actual image URL
    if (parsed.hostname === "encrypted-tbn0.gstatic.com" || url.includes("google.com/imgres")) {
      const imgUrl = parsed.searchParams.get("imgurl");
      if (imgUrl) return imgUrl;
    }
  } catch {
    // Not a valid URL, return as-is
  }
  return url;
};

export function QuizImage({
  src,
  alt = "Question illustration",
  className = "",
  maxWidth = "100%",
  maxHeight = "400px",
  showFallback = true,
  onImageLoad,
  onImageError,
}: QuizImageProps) {
  const [loadState, setLoadState] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  const [attemptedUrls, setAttemptedUrls] = useState<Set<string>>(new Set());

  const rawUrl = src?.trim() || "";
  const imageUrl = getDisplayUrl(rawUrl);

  if (!isValidImageUrl(rawUrl)) {
    if (!showFallback) return null;
    return (
      <div
        className={`flex items-center justify-center p-6 rounded-xl bg-zinc-900/50 border border-zinc-800/50 ${className}`}
        style={{ maxWidth, aspectRatio: "16/9" }}
      >
        <div className="text-center">
          <div className="w-14 h-14 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-7 h-7 text-red-400 dark:text-red-300" />
          </div>
          <p className="text-sm font-medium text-zinc-400 dark:text-muted-foreground mb-1">Invalid Image URL</p>
          <p className="text-xs text-zinc-600 dark:text-muted-foreground max-w-[250px] truncate">{rawUrl}</p>
        </div>
      </div>
    );
  }

  const handleLoad = () => {
    setLoadState("loaded");
    onImageLoad?.();
  };

  const handleError = () => {
    setLoadState("error");
    onImageError?.();
    setAttemptedUrls((prev) => new Set(prev).add(imageUrl));
  };

  const handleLoadStart = () => {
    if (!attemptedUrls.has(imageUrl)) {
      setLoadState("loading");
    }
  };

  const isBroken = attemptedUrls.has(imageUrl);

  if (isBroken && showFallback) {
    return (
      <div
        className={`flex items-center justify-center p-6 rounded-xl bg-zinc-900/50 border border-zinc-800/50 ${className}`}
        style={{ maxWidth, aspectRatio: "16/9" }}
      >
        <div className="text-center">
          <div className="w-14 h-14 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-3">
            <Image className="w-7 h-7 text-amber-400 dark:text-amber-300" />
          </div>
          <p className="text-sm font-medium text-zinc-400 dark:text-muted-foreground mb-1">Image Could Not Be Loaded</p>
          <p className="text-xs text-zinc-600 dark:text-muted-foreground max-w-[250px] truncate mb-2">{imageUrl}</p>
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-400 dark:text-blue-300 hover:text-blue-300 dark:hover:text-blue-300 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Open in new tab
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-xl overflow-hidden border border-slate-800/60 shadow-lg bg-slate-800/30 ${className}`}
      style={{ maxWidth, maxHeight, aspectRatio: loadState === "loaded" ? undefined : "16/9" }}
    >
      {/* Loading skeleton */}
      {loadState === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 animate-pulse z-10">
          <div className="text-center">
            <Image className="w-8 h-8 text-slate-600 dark:text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">Loading image...</p>
          </div>
        </div>
      )}

      <img
        src={imageUrl}
        alt={alt}
        onLoad={handleLoad}
        onError={handleError}
        onMouseDown={handleLoadStart}
        className="w-full h-auto object-contain bg-slate-800/50"
        style={{ maxHeight }}
        crossOrigin="anonymous"
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    </div>
  );
}

export default QuizImage;
