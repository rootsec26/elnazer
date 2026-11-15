// ============================================
// Booking Requests API — POST /api/bookings
// Receives teacher booking form submissions and stores
// them in the public.bookings table via Supabase.
// ============================================

const rateLimitStore = new Map<string, { count: number; resetAt: number; blockedUntil?: number }>();

function checkBookingRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const maxAttempts = 10;
  const blockMinutes = 15;

  const record = rateLimitStore.get(ip);

  if (record?.blockedUntil && now < record.blockedUntil) {
    return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
  }

  if (!record || now > record.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  record.count++;

  if (record.count > maxAttempts) {
    record.blockedUntil = now + blockMinutes * 60 * 1000;
    return { allowed: false, retryAfter: blockMinutes * 60 };
  }

  return { allowed: true };
}

const VALID_SUBJECTS = ["biology", "arabic", "other"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WHATSAPP_REGEX = /^\+?[0-9]{8,15}$/;

// Strip HTML tags and dangerous characters, enforce max length
function sanitize(input: unknown, maxLength: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/[<>"'&]/g, "")
    .trim()
    .slice(0, maxLength);
}

// content_details allows newlines — sanitize per line then rejoin
function sanitizeMultiline(input: unknown, maxLength: number): string {
  if (typeof input !== "string") return "";
  return input
    .split("\n")
    .map((line) => line.replace(/<[^>]*>/g, "").replace(/[<>"'&]/g, "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, maxLength);
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Rate limiting: 10 attempts per minute per IP, 15-minute block
  const clientIp =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.headers["x-real-ip"] ||
    req.socket?.remoteAddress ||
    "unknown";

  const rateLimit = checkBookingRateLimit(clientIp);
  if (!rateLimit.allowed) {
    console.warn(`[RATE LIMIT] Booking blocked for IP: ${clientIp}, retry after: ${rateLimit.retryAfter}s`);
    return res.status(429).json({
      error: "Too many requests. Please try again later.",
      retryAfter: rateLimit.retryAfter,
    });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  // Prefer service role key (bypasses RLS). Fall back to anon key —
  // the bookings table has a public INSERT policy for status='new'.
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: "Supabase is not configured." });
  }

  try {
    const { name, email, whatsapp, subject, contentDetails } = req.body || {};

    const safeName = sanitize(name, 100);
    const safeEmail = sanitize(email, 254).toLowerCase();
    const safeWhatsapp = sanitize(whatsapp, 20).replace(/[\s\-()]/g, "");
    const safeSubject = sanitize(subject, 50);
    const safeDetails = sanitizeMultiline(contentDetails, 2000);

    // ---- Validation ----
    if (safeName.length < 2) {
      return res.status(400).json({ error: "Name is required (min 2 characters)" });
    }

    if (!EMAIL_REGEX.test(safeEmail)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    if (!WHATSAPP_REGEX.test(safeWhatsapp)) {
      return res.status(400).json({ error: "Invalid WhatsApp number" });
    }

    if (!VALID_SUBJECTS.includes(safeSubject)) {
      return res.status(400).json({ error: "Invalid subject" });
    }

    if (safeDetails.length < 10) {
      return res.status(400).json({ error: "Content details are required (min 10 characters)" });
    }

    // ---- Insert into bookings ----
    const response = await fetch(`${supabaseUrl}/rest/v1/bookings`, {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        name: safeName,
        email: safeEmail,
        whatsapp: safeWhatsapp,
        subject: safeSubject,
        content_details: safeDetails,
        status: "new",
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("Bookings insert failed:", response.status, errBody);
      return res.status(500).json({ error: "Failed to save booking request" });
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("Booking error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
