import React, { useState, useEffect } from "react";
import { Lock, ArrowLeft, EyeOff, Eye } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { checkRateLimit } from "../utils/rateLimiter";
import { useLanguage } from "../contexts/LanguageContext";
import { Logo } from "../components/Logo";
import { AUTH_SURFACE as A } from "../lib/authSurface";

interface ResetPasswordPageProps {
  onNavigate: (page: string) => void;
}

function ResetPasswordPage({ onNavigate }: ResetPasswordPageProps) {
  const { language, t, dir } = useLanguage();
  const [searchParams] = useSearchParams();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);

  // Check for valid reset token from URL parameters
  useEffect(() => {
    const token = searchParams.get("token");

    if (!token) {
      setError(language === "ar" ? "رابط إعادة التعيين مش صح. اطلب رابط جديد." : "Invalid reset link. Please request a new link.");
      setTimeout(() => onNavigate("login"), 3000);
      return;
    }

    // Token exists, assume valid for now (will be validated on submit)
    // This avoids RLS issues with anonymous access
    setIsValidSession(true);
  }, [searchParams, onNavigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError(language === "ar" ? "كلمتا المرور غير متطابقتين" : "Passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      setError(language === "ar" ? "لازم تكون كلمة المرور 6 أحرف على الأقل" : "Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    try {
      // Client-side rate limit: 3 attempts per 5 minutes
      const rateCheck = checkRateLimit('reset-password', 3, 5 * 60 * 1000);
      if (!rateCheck.allowed) {
        throw new Error(language === "ar" ? `محاولات إعادة تعيين كتيرة. جرّب بعد ${rateCheck.retryAfterSeconds} ثانية.` : `Too many reset attempts. Please try again in ${rateCheck.retryAfterSeconds} seconds.`);
      }

      // Get reset token from URL
      const resetToken = searchParams.get("token");
      if (!resetToken) {
        throw new Error(language === "ar" ? "رمز إعادة التعيين مفقود من الرابط" : "Reset token missing from link");
      }

      // Call the Edge Function to validate token and reset password
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token: resetToken,
            newPassword: newPassword,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || (language === "ar" ? "حصلت مشكلة في تحديث كلمة المرور" : "Failed to update password"));
      }

      setSuccess(
        language === "ar" ? "تم تحديث كلمة المرور بنجاح! بنعيدك لصفحة تسجيل الدخول..." : "Password updated successfully! Redirecting to login page..."
      );

      // Redirect after successful password reset
      setTimeout(() => {
        onNavigate("login");
      }, 3000);
    } catch (err) {
      console.error("Error updating password:", err);
      setError(
        err instanceof Error
          ? err.message
          : language === "ar" ? "حصلت مشكلة أثناء تحديث كلمة المرور. جرّب مرة أخرى." : "An error occurred while updating password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white py-3 pe-11 ps-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-amber-400/60 dark:focus:ring-amber-400/20";

  return (
    <div className={A.page}>
      <div className={A.glowAmber} />
      <div className={A.glowBlue} />

      <div className={A.card}>
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white/70 dark:border-white/10 dark:bg-white/[0.04]">
          <Logo size={36} alt="Al-Nazir" />
        </div>

        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10">
            <Lock className="h-6 w-6 text-amber-500 dark:text-amber-300" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            {language === "ar" ? "إعادة تعيين كلمة المرور" : "Reset Password"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {language === "ar" ? "أدخل كلمة مرور جديدة" : "Enter a new password"}
          </p>
        </div>

        {(error || success) && (
          <div className={`mb-5 ${error ? A.errorBox : A.successBox}`}>
            {error || success}
          </div>
        )}

        {isValidSession ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-password" className={A.label}>
                {language === "ar" ? "كلمة المرور الجديدة" : "New Password"}
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  name="newPassword"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputCls}
                  placeholder="••••••••"
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300"
                  aria-label={language === "ar" ? "إظهار كلمة المرور" : "Toggle password visibility"}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-new-password" className={A.label}>
                {language === "ar" ? "تأكيد كلمة المرور" : "Confirm New Password"}
              </label>
              <div className="relative">
                <input
                  id="confirm-new-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputCls}
                  placeholder="••••••••"
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300"
                  aria-label={language === "ar" ? "إظهار كلمة المرور" : "Toggle password visibility"}
                >
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className={A.primaryBtn}>
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-b-2 border-white"></span>
                  <span>{language === "ar" ? "بنحدّث كلمة المرور..." : "Updating password..."}</span>
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5" />
                  <span>{language === "ar" ? "تحديث كلمة المرور" : "Update Password"}</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="py-8 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-amber-400"></div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {language === "ar" ? "بنتأكد من الرابط..." : "Verifying link..."}
            </p>
          </div>
        )}

        <div className="mt-6 text-center">
          <button
            onClick={() => onNavigate("login")}
            className={A.ghostBtn}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{language === "ar" ? "ارجع لتسجيل الدخول" : "Back to Login"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
