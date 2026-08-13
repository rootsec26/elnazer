import { Ban, Clock, Shield, AlertTriangle } from "lucide-react";

interface BanScreenProps {
  daysRemaining: number;
  banReason: string;
  bannedUntil: Date | null;
}

export function BanScreen({ daysRemaining, banReason, bannedUntil }: BanScreenProps) {
  return (
    <div className="min-h-screen bg-red-50 dark:bg-red-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-700 p-6 text-center">
          <Ban className="w-16 h-16 text-white mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">
            Account Suspended
          </h1>
          <p className="text-red-100">
            Your account has been temporarily suspended
          </p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Ban Duration */}
          <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-4 text-center">
            <Clock className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto mb-2" />
            <p className="text-3xl font-bold text-red-600 dark:text-red-400">
              {daysRemaining} Days
            </p>
            <p className="text-sm text-red-600 dark:text-red-400 mt-1">
              Remaining until account restoration
            </p>
          </div>

          {/* Ban Details */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5" />
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">
                  Suspension Reason
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {banReason || "Violation of platform terms of service"}
                </p>
              </div>
            </div>

            {bannedUntil && (
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    Suspension Ends
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    {bannedUntil.toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Warning */}
          <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5" />
              <div>
                <p className="font-semibold text-orange-800 dark:text-orange-200 text-sm">
                  Important Notice
                </p>
                <p className="text-sm text-orange-700 dark:text-orange-300 mt-1">
                  Attempting to create new accounts or circumvent this suspension 
                  will result in permanent banning from the platform.
                </p>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="text-center pt-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              If you believe this is an error, please contact support:
            </p>
            <a
              href="https://wa.me/201003157008"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-2 text-blue-600 hover:text-blue-700 font-medium"
            >
              Contact Support via WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
