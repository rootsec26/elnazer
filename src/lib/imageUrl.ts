// Shared validation/constants for unit & quiz cover images.

export const COVER_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5MB
export const COVER_IMAGE_MAX_DIMENSION = 1200;
export const COVER_IMAGE_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
export const COVER_IMAGE_CLOUDINARY_FOLDER = "masarx-covers";

/** Only https:// image links are allowed (blocks javascript:, data:, http:). */
export function isHttpsImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed.toLowerCase().startsWith("https://")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isAcceptedCoverImageType(file: File): boolean {
  if ((COVER_IMAGE_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return true;
  }
  // Some browsers report an empty MIME type — fall back to extension.
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  return ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
}
