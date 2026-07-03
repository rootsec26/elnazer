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
 * Sanitize user input text (plain text only, no HTML)
 * @param input - Raw user input
 * @returns Plain text string
 */
export function sanitizeText(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/<[^>]*>/g, '');
}
