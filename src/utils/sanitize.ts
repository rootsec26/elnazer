import DOMPurify from 'dompurify';

// Configure DOMPurify for safe HTML rendering
const purifyConfig = {
  ALLOWED_TAGS: [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'strike', 's',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li',
    'a', 'img',
    'blockquote', 'code', 'pre',
    'div', 'span',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'sup', 'sub'
  ],
  ALLOWED_ATTR: [
    'href', 'target', 'rel', 'src', 'alt', 'title',
    'class', 'style', 'width', 'height',
    'colspan', 'rowspan', 'align'
  ],
  ALLOW_DATA_ATTR: false,
  SANITIZE_DOM: true,
  // Force all links to open in new tab with security attributes
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  // Callback to modify links for security
  uponSanitizeElement: (node: Element) => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    }
    // Force all images to have alt text
    if (node.tagName === 'IMG' && !node.hasAttribute('alt')) {
      node.setAttribute('alt', 'Image');
    }
  }
};

// ============================================
// REGEX PATTERNS FOR SECURITY VALIDATION
// ============================================

/** Detects URLs (http, https, ftp, www) in text */
const URL_REGEX = /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|ftp:\/\/[^\s<>"']+/gi;

/** Detects HTML/script tags and event handlers */
const HTML_SCRIPT_REGEX = /<script[^>]*>[\s\S]*?<\/script>|<script[^>]*\/?>|javascript:|on\w+\s*=|data:text\/html|vbscript:|<iframe[^>]*>|<object[^>]*>|<embed[^>]*>/gi;

/** Detects path traversal attempts */
const PATH_TRAVERSAL_REGEX = /\.\.\//g;

/** Allowed file extensions by category */
const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  document: ['pdf', 'doc', 'docx'],
  video: ['mp4', 'webm', 'mov'],
  audio: ['mp3', 'wav', 'ogg'],
  all: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf', 'doc', 'docx', 'mp4', 'webm', 'mov', 'mp3', 'wav'],
};

/**
 * Sanitize HTML content to prevent XSS attacks
 * @param dirty - Raw HTML string that may contain malicious content
 * @returns Sanitized HTML string safe for rendering
 */
export function sanitizeHtml(dirty: string): string {
  if (!dirty || typeof dirty !== 'string') return '';
  
  if (typeof window === 'undefined') {
    // Server-side fallback (return text content only)
    return dirty.replace(/<[^>]*>/g, '');
  }
  
  return DOMPurify.sanitize(dirty, purifyConfig);
}

/**
 * Open link securely in new tab
 * @param url - URL to open
 */
export function openSecureLink(url: string): void {
  if (!url || typeof url !== 'string') return;
  
  // Validate URL - only allow http/https
  try {
    const parsedUrl = new URL(url, window.location.origin);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      console.warn('Blocked potentially unsafe URL:', url);
      return;
    }
    
    // Open with security attributes
    const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    if (newWindow) {
      newWindow.opener = null;
    }
  } catch (e) {
    console.error('Invalid URL:', url);
  }
}

/**
 * Sanitize user input text - strips HTML tags and trims
 * @param input - Raw user input
 * @returns Plain text string safe for storage
 */
export function sanitizeText(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')  // Strip HTML tags
    .replace(/\s+/g, ' ')     // Collapse whitespace
    .trim();
}

/**
 * Sanitize user input for database storage
 * Strips HTML, script tags, event handlers, and trims whitespace
 * @param input - Raw user input
 * @returns Sanitized string safe for database storage
 */
export function sanitizeInput(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(HTML_SCRIPT_REGEX, '')  // Strip script/event handlers
    .replace(/<[^>]*>/g, '')          // Strip all HTML tags
    .replace(/&/g, '&amp;')          // Encode ampersands
    .replace(/"/g, '&quot;')         // Encode quotes
    .replace(/'/g, '&#x27;')         // Encode single quotes
    .replace(/\s+/g, ' ')            // Collapse whitespace
    .trim();
}

/**
 * Sanitize text input - lightweight version for forms
 * Strips HTML tags and dangerous characters without encoding
 * @param input - Raw user input
 * @returns Cleaned string
 */
export function sanitizeTextInput(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(HTML_SCRIPT_REGEX, '')  // Strip script/event handlers
    .replace(/<[^>]*>/g, '')          // Strip all HTML tags
    .replace(/\s+/g, ' ')            // Collapse whitespace
    .trim();
}

/**
 * Validate that text does not contain URLs
 * Used to prevent students from submitting URLs in answer/note fields
 * @param input - Text to validate
 * @returns true if no URLs found, false if URLs detected
 */
export function validateNoUrls(input: string): boolean {
  if (!input || typeof input !== 'string') return true;
  return !URL_REGEX.test(input);
}

/**
 * Validate that text does not contain HTML/script content
 * @param input - Text to validate
 * @returns true if safe, false if malicious content detected
 */
export function validateNoHtml(input: string): boolean {
  if (!input || typeof input !== 'string') return true;
  return !HTML_SCRIPT_REGEX.test(input);
}

/**
 * Validate text for safe content (no URLs, no scripts, no HTML)
 * Returns an error message if validation fails, null if safe
 * @param input - Text to validate
 * @param fieldName - Name of the field for error messages
 * @returns Error message or null
 */
export function validateSafeText(input: string, fieldName: string = 'Field'): string | null {
  if (!input || typeof input !== 'string') return null;
  
  if (!validateNoUrls(input)) {
    return `${fieldName} must not contain URLs or links`;
  }
  
  if (!validateNoHtml(input)) {
    return `${fieldName} must not contain HTML or script code`;
  }
  
  return null;
}

/**
 * Validate file extension against allowed list
 * Also checks for path traversal in filename
 * @param filename - Original filename
 * @param category - Category of allowed extensions ('image', 'document', 'video', 'all')
 * @returns true if valid, false if invalid
 */
export function validateFileExtension(
  filename: string,
  category: 'image' | 'document' | 'video' | 'all' = 'all'
): boolean {
  if (!filename || typeof filename !== 'string') return false;
  
  // Block path traversal
  if (PATH_TRAVERSAL_REGEX.test(filename)) return false;
  
  // Block null bytes
  if (filename.includes('\0')) return false;
  
  // Extract extension
  const parts = filename.split('.');
  if (parts.length < 2) return false;
  
  const ext = parts[parts.length - 1].toLowerCase();
  const allowed = ALLOWED_EXTENSIONS[category] || ALLOWED_EXTENSIONS.all;
  
  return allowed.includes(ext);
}

/**
 * Generate a safe, randomized filename
 * Strips path traversal, special characters, and prepends a UUID
 * @param originalName - Original filename from user
 * @param prefix - Optional prefix (e.g., 'avatar', 'quiz')
 * @returns Safe randomized filename
 */
export function sanitizeFilename(originalName: string, prefix: string = ''): string {
  if (!originalName || typeof originalName !== 'string') {
    return `${prefix ? prefix + '_' : ''}${crypto.randomUUID()}.unknown`;
  }
  
  // Extract extension
  const parts = originalName.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : 'bin';
  
  // Block dangerous extensions
  const dangerousExts = ['exe', 'bat', 'cmd', 'sh', 'ps1', 'vbs', 'js', 'jar', 'com', 'scr', 'pif'];
  const safeExt = dangerousExts.includes(ext) ? 'bin' : ext;
  
  // Generate random name
  const randomId = crypto.randomUUID().replace(/-/g, '');
  
  if (prefix) {
    return `${prefix}_${randomId}.${safeExt}`;
  }
  
  return `${randomId}.${safeExt}`;
}

/**
 * Validate a URL field - only allows http/https protocols
 * @param url - URL to validate
 * @returns true if safe URL, false otherwise
 */
export function validateUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Sanitize a student name - strips all non-letter characters except spaces and hyphens
 * @param name - Raw name input
 * @returns Sanitized name
 */
export function sanitizeName(name: string): string {
  if (!name || typeof name !== 'string') return '';
  return name
    .replace(/<[^>]*>/g, '')           // Strip HTML
    .replace(/[^a-zA-Z\u0600-\u06FF\s\-']/g, '')  // Keep only letters (Arabic/Latin), spaces, hyphens, apostrophes
    .replace(/\s+/g, ' ')              // Collapse whitespace
    .trim()
    .slice(0, 100);                     // Limit length
}
