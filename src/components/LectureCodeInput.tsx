import { useState } from "react";
import { supabase } from "../lib/supabase";
import { 
  Key, 
  Lock, 
  AlertTriangle,
  CheckCircle,
  Loader2,
  Shield,
  Ban
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

interface LectureCodeInputProps {
  lectureId: string;
  onSuccess: () => void;
  onBanned: (daysRemaining: number, reason: string) => void;
}

export function LectureCodeInput({ lectureId, onSuccess, onBanned }: LectureCodeInputProps) {
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [banInfo, setBanInfo] = useState<{ days: number; reason: string } | null>(null);

  const validateCode = async () => {
    if (!code.trim()) {
      setError("Please enter a lecture code");
      return;
    }

    if (!user) {
      setError("You must be logged in to access this lecture");
      return;
    }

    setValidating(true);
    setError(null);

    try {
      // Get IP and device info for security logging
      const ipAddress = await fetch("https://api.ipify.org?format=json")
        .then((res) => res.json())
        .then((data) => data.ip)
        .catch(() => "unknown");

      const deviceFingerprint = `${navigator.userAgent}-${screen.width}x${screen.height}`;

      const { data, error } = await supabase.rpc("validate_lecture_code", {
        p_lecture_id: lectureId,
        p_student_id: user.id,
        p_code: code.trim().toUpperCase(),
        p_ip_address: ipAddress,
        p_device_fingerprint: deviceFingerprint,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const result = data[0];

        switch (result.status) {
          case "success":
            setSuccess(true);
            setTimeout(() => onSuccess(), 1500);
            break;

          case "banned":
            setIsBanned(true);
            setBanInfo({
              days: result.ban_days_remaining,
              reason: result.message,
            });
            onBanned(result.ban_days_remaining, result.message);
            break;

          case "used":
            setError("This code has already been used. Each code can only be used once.");
            break;

          case "invalid":
            setError("Invalid code. Please check your code and try again.");
            break;

          default:
            setError("An unexpected error occurred. Please try again.");
        }
      }
    } catch (err) {
      console.error("Error validating code:", err);
      setError("Error validating code. Please try again.");
    } finally {
      setValidating(false);
    }
  };

  // If banned, show ban message
  if (isBanned && banInfo) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-500 rounded-xl p-8 text-center">
        <Ban className="w-16 h-16 text-red-600 dark:text-red-400 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-red-600 dark:text-red-400 mb-2">
          ACCOUNT SUSPENDED
        </h3>
        <p className="text-red-700 dark:text-red-300 font-semibold mb-4">
          Your account has been suspended for {banInfo.days} days
        </p>
        <div className="bg-red-100 dark:bg-red-800/50 rounded-lg p-4 mb-4">
          <p className="text-red-800 dark:text-red-200 text-sm">
            <strong>Reason:</strong> {banInfo.reason}
          </p>
        </div>
        <p className="text-sm text-red-600 dark:text-red-400">
          Code sharing is strictly prohibited. All violations are logged and result in 
          immediate account suspension.
        </p>
      </div>
    );
  }

  // If success, show success message
  if (success) {
    return (
      <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-500 rounded-xl p-8 text-center">
        <CheckCircle className="w-16 h-16 text-green-600 dark:text-green-400 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-green-600 dark:text-green-400 mb-2">
          Access Granted!
        </h3>
        <p className="text-green-700 dark:text-green-300">
          Your code has been validated. Opening lecture...
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-6">
      {/* Header */}
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-blue-600 dark:text-blue-400" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
          Lecture Access Required
        </h3>
        <p className="text-gray-600 dark:text-gray-400 text-sm">
          This lecture is protected. Please enter your unique access code to continue.
        </p>
      </div>

      {/* Input */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Enter Your Lecture Code
          </label>
          <div className="relative">
            <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX"
              maxLength={8}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white font-mono text-lg tracking-wider uppercase focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !validating) {
                  validateCode();
                }
              }}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Enter the 8-character code provided by your instructor
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5" />
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        {/* Submit Button */}
        <button
          onClick={validateCode}
          disabled={validating || !code.trim()}
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {validating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Validating...
            </>
          ) : (
            <>
              <Shield className="w-5 h-5" />
              Validate & Access Lecture
            </>
          )}
        </button>
      </div>

      {/* Anti-Sharing Warning */}
      <div className="mt-6 bg-gradient-to-r from-red-500 to-orange-500 rounded-lg p-4 text-white">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div className="text-sm">
            <p className="font-semibold mb-1">Warning: Code Sharing Prohibited</p>
            <p className="text-white/90">
              Each code is tied to your account. Using someone else's code will result in 
              <strong> immediate 21-day account suspension</strong>. All attempts are logged.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
