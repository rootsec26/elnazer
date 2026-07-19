const YOUTUBE_REGEX = /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=)|shorts\/)([\w-]{11})/;

/**
 * Extracts the 11-character YouTube video ID from any standard YouTube URL format.
 * Supports: watch?v=ID, youtu.be/ID, youtube.com/embed/ID, /v/ID, shorts URLs, and URLs with extra params.
 * Returns null if no valid ID is found.
 */
export function getYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const match = url.match(YOUTUBE_REGEX);
  return match ? match[1] : null;
}

/**
 * Converts any standard YouTube URL to a valid embed URL.
 * Falls back to the original URL if not a valid YouTube link.
 */
export function getYouTubeEmbedUrl(url: string): string {
  const videoId = getYouTubeVideoId(url);
  return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
}

/**
 * Returns true if the URL is a YouTube link.
 */
export function isYouTubeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /youtube\.com|youtu\.be/.test(url);
}
