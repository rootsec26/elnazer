/**
 * Converts any standard YouTube URL to a valid embed URL.
 * Handles: watch?v=ID, youtu.be/ID, youtube.com/embed/ID, /v/ID, /u/ID, shorts URLs, and URLs with extra params.
 */
export function getYouTubeEmbedUrl(url: string): string {
  if (!url) return '';
  // Extracts the 11-character video ID from watch, embed, youtu.be, or shorts URLs
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=)|shorts\/)([\w-]{11})/);
  const videoId = match ? match[1] : null;
  return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
}

/**
 * Returns true if the URL is a YouTube link.
 */
export function isYouTubeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /youtube\.com|youtu\.be/.test(url);
}
