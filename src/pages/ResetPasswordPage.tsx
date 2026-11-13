import React, { useState, useEffect } from "react";
import { Lock, ArrowLeft, EyeOff } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { checkRateLimit } from "../utils/rateLimiter";
import { useLanguage } from "../contexts/LanguageContext";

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

  return (
    <div className="max-w-md mx-auto">
      <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm p-8">
        <div className="text-center mb-8">
          <div className="bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-900/50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-blue-600 dark:text-blue-400 dark:text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white mb-2">
            {language === "ar" ? "إعادة تعيين كلمة المرور" : "Reset Password"}
          </h1>
          <p className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">
            {language === "ar" ? "أدخل كلمة مرور جديدة" : "Enter a new password"}
          </p>
        </div>

        {(error || success) && (
          <div
            className={`mb-6 p-4 rounded-lg ${
              error
                ? "bg-red-50 dark:bg-red-500/10 dark:bg-red-900/30 border border-red-200 dark:border-red-500/30 dark:border-red-800 text-red-800 dark:text-red-300 dark:text-red-300"
                : "bg-green-50 dark:bg-green-500/10 dark:bg-green-900/30 border border-green-200 dark:border-green-500/30 dark:border-green-800 text-green-800 dark:text-green-300 dark:text-green-300"
            }`}
          >
            {error || success}
          </div>
        )}

        {isValidSession ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-gray-700 dark:text-muted-foreground dark:text-gray-300 mb-2"
              >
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
                  className="w-full pr-12 pl-4 py-3 border border-gray-300 dark:border-white/15 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-card dark:bg-gray-700 text-gray-900 dark:text-foreground dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                  placeholder="••••••••"
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground dark:hover:text-gray-300 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium text-gray-700 dark:text-muted-foreground dark:text-gray-300 mb-2"
              >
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
                  className="w-full pr-12 pl-4 py-3 border border-gray-300 dark:border-white/15 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-card dark:bg-gray-700 text-gray-900 dark:text-foreground dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                  placeholder="••••••••"
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-3.5 text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground dark:hover:text-gray-300 transition-colors"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white px-6 py-3 rounded-lg font-medium focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  <span>{language === "ar" ? "بنحدّث كلمة المرور..." : "Updating password..."}</span>
                </>
              ) : (
                <>
                  <Lock className="w-5 h-5" />
                  <span>{language === "ar" ? "تحديث كلمة المرور" : "Update Password"}</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">
              {language === "ar" ? "بنتأكد من الرابط..." : "Verifying link..."}
            </p>
          </div>
        )}

        <div className="mt-6 text-center">
          <button
            onClick={() => onNavigate("login")}
            className="flex items-center gap-2 text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400 hover:text-gray-900 dark:hover:text-foreground dark:hover:text-white mx-auto transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{language === "ar" ? "ارجع لتسجيل الدخول" : "Back to Login"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
