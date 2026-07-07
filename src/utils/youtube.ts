/**
 * Converts any standard YouTube URL to a valid embed URL.
 * Handles: watch?v=ID, youtu.be/ID, youtube.com/embed/ID, /v/ID, /u/ID, and URLs with extra params.
 */
export function getYouTubeEmbedUrl(url: string): string {
  if (!url) return "";

  // Already an embed URL — return as-is
  if (/youtube\.com\/embed\//.test(url)) {
    return url;
  }

  // Regex covers all standard YouTube URL formats
  const regExp =
    /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*)/;
  const match = url.match(regExp);

  const videoId = match && match[2].length === 11 ? match[2] : null;

  return videoId
    ? `https://www.youtube.com/embed/${videoId}`
    : url;
}

/**
 * Returns true if the URL is a YouTube link.
 */
export function isYouTubeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /youtube\.com|youtu\.be/.test(url);
}
