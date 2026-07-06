/**
 * API Request Sanitization Middleware
 * Scrubs inputs for SQL injection, XSS, and other attacks
 */

export interface SanitizationResult {
  safe: boolean;
  sanitized?: string;
  reason?: string;
  blocked?: boolean;
}

// SQL Injection patterns
const SQL_INJECTION_PATTERNS = [
  /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
  /((\%3D)|(=))[^\n]*((\%27)|(\')|(\-\-)|(\%3B)|(;))/i,
  /\w*((\%27)|(\'))((\%6F)|o|(\%4F))((\%72)|r|(\%52))/i,
  /((\%27)|(\'))union/i,
  /exec(\s|\+)+(s|x)p\w+/i,
  /UNION\s+SELECT/i,
  /INSERT\s+INTO/i,
  /DELETE\s+FROM/i,
  /DROP\s+TABLE/i,
  /ALTER\s+TABLE/i,
  /;.*--/i,
  /'\s*OR\s*['"\d]/i,
  /'\s*AND\s*['"\d]/i,
  /1\s*=\s*1/i,
  /SLEEP\s*\(/i,
  /BENCHMARK\s*\(/i,
  /WAITFOR\s+DELAY/i,
  /EXECUTE\s+IMMEDIATE/i,
];

// XSS patterns
const XSS_PATTERNS = [
  /<script[^>]*>/i,
  /javascript:/i,
  /on\w+\s*=/i,
  /eval\s*\(/i,
  /document\.(cookie|write|location)/i,
  /window\.(location|open)/i,
  /alert\s*\(/i,
  /confirm\s*\(/i,
  /prompt\s*\(/i,
  /<iframe[^>]*>/i,
  /<object[^>]*>/i,
  /<embed[^>]*>/i,
  /<form[^>]*>/i,
  /data:text\/html/i,
  /vbscript:/i,
  /expression\s*\(/i,
];

// Command injection patterns
const COMMAND_INJECTION_PATTERNS = [
  /[;&|`$]/,
  /\$\(/,
  /\{.*\}/,
  /\\n/i,
  /\\r/i,
];

// Path traversal patterns
const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//,
  /\.\.\\/,
  /\/etc\/passwd/i,
  /\/etc\/shadow/i,
  /\/proc\/self/i,
];

/**
 * Check if input contains SQL injection patterns
 */
export function checkSqlInjection(input: string): boolean {
  return SQL_INJECTION_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Check if input contains XSS patterns
 */
export function checkXssAttempt(input: string): boolean {
  return XSS_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Check if input contains command injection patterns
 */
export function checkCommandInjection(input: string): boolean {
  return COMMAND_INJECTION_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Check if input contains path traversal patterns
 */
export function checkPathTraversal(input: string): boolean {
  return PATH_TRAVERSAL_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Sanitize a single input string
 */
export function sanitizeInput(input: string | null | undefined): SanitizationResult {
  if (input === null || input === undefined) {
    return { safe: true, sanitized: '' };
  }

  const str = String(input);

  // Check for SQL injection
  if (checkSqlInjection(str)) {
    return {
      safe: false,
      reason: 'sql_injection_detected',
      blocked: true,
    };
  }

  // Check for XSS
  if (checkXssAttempt(str)) {
    return {
      safe: false,
      reason: 'xss_attempt_detected',
      blocked: true,
    };
  }

  // Check for command injection
  if (checkCommandInjection(str)) {
    return {
      safe: false,
      reason: 'command_injection_detected',
      blocked: true,
    };
  }

  // Check for path traversal
  if (checkPathTraversal(str)) {
    return {
      safe: false,
      reason: 'path_traversal_detected',
      blocked: true,
    };
  }

  // Basic HTML sanitization
  const sanitized = str
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');

  return { safe: true, sanitized };
}

/**
 * Sanitize an object recursively
 */
export function sanitizeObject(obj: any): { safe: boolean; sanitized?: any; reason?: string } {
  if (obj === null || obj === undefined) {
    return { safe: true, sanitized: obj };
  }

  if (typeof obj === 'string') {
    return sanitizeInput(obj);
  }

  if (Array.isArray(obj)) {
    const sanitizedArray = [];
    for (const item of obj) {
      const result = sanitizeObject(item);
      if (!result.safe) {
        return result;
      }
      sanitizedArray.push(result.sanitized);
    }
    return { safe: true, sanitized: sanitizedArray };
  }

  if (typeof obj === 'object') {
    const sanitizedObj: any = {};
    for (const [key, value] of Object.entries(obj)) {
      // Sanitize key
      const keyResult = sanitizeInput(key);
      if (!keyResult.safe) {
        return { safe: false, reason: keyResult.reason };
      }

      // Sanitize value
      const valueResult = sanitizeObject(value);
      if (!valueResult.safe) {
        return { safe: false, reason: valueResult.reason };
      }

      sanitizedObj[key] = valueResult.sanitized;
    }
    return { safe: true, sanitized: sanitizedObj };
  }

  return { safe: true, sanitized: obj };
}

/**
 * Sanitize request body
 */
export async function sanitizeRequestBody(req: Request): Promise<{ safe: boolean; body?: any; reason?: string }> {
  try {
    const contentType = req.headers.get('content-type');
    
    if (!contentType?.includes('application/json')) {
      return { safe: true };
    }

    const body = await req.json();
    const result = sanitizeObject(body);

    if (!result.safe) {
      return { safe: false, reason: result.reason };
    }

    return { safe: true, body: result.sanitized };
  } catch (error) {
    return { safe: false, reason: 'invalid_json' };
  }
}

/**
 * Sanitize URL parameters
 */
export function sanitizeUrlParams(url: string): { safe: boolean; sanitized?: string; reason?: string } {
  try {
    const urlObj = new URL(url);
    
    // Check path
    const pathResult = sanitizeInput(urlObj.pathname);
    if (!pathResult.safe) {
      return { safe: false, reason: pathResult.reason };
    }

    // Check search params
    for (const [key, value] of urlObj.searchParams.entries()) {
      const keyResult = sanitizeInput(key);
      if (!keyResult.safe) {
        return { safe: false, reason: keyResult.reason };
      }

      const valueResult = sanitizeInput(value);
      if (!valueResult.safe) {
        return { safe: false, reason: valueResult.reason };
      }
    }

    return { safe: true, sanitized: urlObj.toString() };
  } catch (error) {
    return { safe: false, reason: 'invalid_url' };
  }
}

/**
 * Middleware function for Edge Functions
 * Includes: URL sanitization, body sanitization, and rate limiting (10 req/min/IP)
 */
export async function sanitizationMiddleware(
  req: Request
): Promise<{ safe: boolean; response?: Response; sanitizedBody?: any }> {
  // 1. Rate limit check (10 requests per minute per IP)
  const rateLimitResponse = enforceRateLimit(req, 10, 60000);
  if (rateLimitResponse) {
    return { safe: false, response: rateLimitResponse };
  }

  // 2. Sanitize URL
  const urlResult = sanitizeUrlParams(req.url);
  if (!urlResult.safe) {
    return {
      safe: false,
      response: new Response(
        JSON.stringify({ error: 'Invalid request', reason: urlResult.reason }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      ),
    };
  }

  // 3. Sanitize body
  const bodyResult = await sanitizeRequestBody(req);
  if (!bodyResult.safe) {
    return {
      safe: false,
      response: new Response(
        JSON.stringify({ error: 'Invalid input', reason: bodyResult.reason }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      ),
    };
  }

  return { safe: true, sanitizedBody: bodyResult.body };
}

/**
 * Check for suspicious user agent
 */
export function checkSuspiciousUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return true;

  const suspiciousPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /curl/i,
    /wget/i,
    /python/i,
    /java/i,
    /perl/i,
    /ruby/i,
  ];

  return suspiciousPatterns.some(pattern => pattern.test(userAgent));
}

/**
 * Rate limiting check (simple in-memory)
 * Default: 10 requests per minute per IP (brute force protection)
 */
const requestCounts = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 10,
  windowMs: number = 60000
): { allowed: boolean; remaining?: number; resetAt?: number } {
  const now = Date.now();
  const record = requestCounts.get(identifier);

  if (!record || now > record.resetAt) {
    requestCounts.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs };
  }

  if (record.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: record.resetAt };
  }

  record.count++;
  return { allowed: true, remaining: maxRequests - record.count, resetAt: record.resetAt };
}

/**
 * Extract client IP from request headers
 */
export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

/**
 * Enforce rate limit on a request. Returns Response if blocked, null if allowed.
 */
export function enforceRateLimit(
  req: Request,
  maxRequests: number = 10,
  windowMs: number = 60000
): Response | null {
  const clientIp = getClientIp(req);
  const result = checkRateLimit(clientIp, maxRequests, windowMs);

  if (!result.allowed) {
    return new Response(
      JSON.stringify({
        error: "Rate limit exceeded",
        message: `Too many requests. Maximum ${maxRequests} requests per ${windowMs / 1000} seconds.`,
        retryAfter: Math.ceil((result.resetAt! - Date.now()) / 1000),
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil((result.resetAt! - Date.now()) / 1000)),
          "X-RateLimit-Limit": String(maxRequests),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(result.resetAt! / 1000)),
        },
      }
    );
  }

  return null;
}
