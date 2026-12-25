import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Phase-3 smoke tests.
 *
 * Tests 2 & 3 need a real student account. Provide credentials via env:
 *   E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD
 * They skip automatically when the vars are missing.
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? loadEnv("VITE_SUPABASE_URL");
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY ?? loadEnv("VITE_SUPABASE_ANON_KEY");
const STUDENT_EMAIL = process.env.E2E_STUDENT_EMAIL;
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD;

function loadEnv(key: string): string {
  try {
    const env = readFileSync(resolve(__dirname, "../.env.local"), "utf-8");
    const line = env.split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
    return line ? line.slice(key.length + 1).trim() : "";
  } catch {
    return "";
  }
}

const hasCredentials = !!(STUDENT_EMAIL && STUDENT_PASSWORD && SUPABASE_URL && SUPABASE_ANON_KEY);

// Console noise that is not an app error (dev tooling, third-party widgets).
const CONSOLE_ALLOWLIST = [
  /vite.*(server|client|hmr|websocket)/i,
  /Download the React DevTools/i,
  /supabase\.co.*(websocket|realtime)/i,
  /fonts\.g/i,
];

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (CONSOLE_ALLOWLIST.some((re) => re.test(text))) return;
    errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

/** Sign in via supabase-js and inject the session into the app's storage. */
async function signInAndInjectSession(page: Page) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: STUDENT_EMAIL!,
    password: STUDENT_PASSWORD!,
  });
  if (error || !data.session) throw new Error(`E2E sign-in failed: ${error?.message}`);

  const storageKey = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ([key, session]) => {
      window.localStorage.setItem(key, JSON.stringify(session));
    },
    [storageKey, data.session]
  );
  return data.session;
}

test.describe("smoke", () => {
  test("home page loads without console errors", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // Give lazy chunks + realtime a moment to settle.
    await page.waitForTimeout(3000);
    await expect(page.locator("body")).not.toBeEmpty();
    expect(errors, `Console errors on home page:\n${errors.join("\n")}`).toEqual([]);
  });

  test("student sign-in reaches verification gate or dashboard", async ({ page }) => {
    test.skip(!hasCredentials, "Set E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD to run");

    await signInAndInjectSession(page);
    const errors = collectConsoleErrors(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Depending on activation state the app lands on the verification gate,
    // onboarding, or the student dashboard — any of them proves auth worked.
    await page.waitForTimeout(5000);
    const landed =
      (await page.locator("text=/verification|توثيق|تحقق/i").count()) > 0 ||
      (await page.locator("text=/dashboard|لوحة|أهلا|مرحب/i").count()) > 0 ||
      page.url().includes("/verification") ||
      !page.url().includes("/login");
    expect(landed, `Expected post-login landing, got url=${page.url()}`).toBeTruthy();
    expect(errors, `Console errors after login:\n${errors.join("\n")}`).toEqual([]);
  });

  test("quiz questions load without correct_option in network or DOM", async ({ page }) => {
    test.skip(!hasCredentials, "Set E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD to run");

    const responseLeaks: string[] = [];
    page.on("response", async (res) => {
      try {
        const url = res.url();
        if (!/supabase|localhost:3000/.test(url)) return;
        const body = await res.text();
        if (/correct_option|correct_answer|correctOption/.test(body)) {
          responseLeaks.push(`${res.status()} ${url}`);
        }
      } catch {
        // non-text responses (streams) — ignore
      }
    });

    await signInAndInjectSession(page);

    // Pick the first published quiz the student can access.
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await supabase.auth.signInWithPassword({ email: STUDENT_EMAIL!, password: STUDENT_PASSWORD! });
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("id")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    test.skip(!quiz?.id, "No published quiz available for E2E");

    await page.goto(`/quiz-play/${quiz!.id}`, { waitUntil: "domcontentloaded" });

    // Wait for either the question UI or a terminal state (blocked/finished).
    const questionVisible = page.locator("text=/Question|السؤال/").first();
    const terminalVisible = page.locator("text=/limit|محاولات|Failed|معرفناش/").first();
    await expect(questionVisible.or(terminalVisible).first()).toBeVisible({ timeout: 30_000 });

    // If questions rendered, the answer keys must not appear anywhere.
    const domText = await page.locator("body").innerText();
    expect(domText, "correct_option leaked into DOM").not.toMatch(/correct_option|correct_answer/i);
    expect(responseLeaks, `Answer keys leaked in network:\n${responseLeaks.join("\n")}`).toEqual([]);
  });
});
