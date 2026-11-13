import React from 'react';
import { Ban, AlertTriangle, Clock, Lock, LogOut, Smartphone, Shield } from 'lucide-react';

interface BanBannerProps {
  banType: string;
  banReason: string;
  banExpiresAt: string | null;
  daysRemaining: number | null;
  requiresAdminIntervention: boolean;
}

export const StudentBanBanner: React.FC<BanBannerProps> = ({
  banType,
  banReason,
  banExpiresAt,
  daysRemaining,
  requiresAdminIntervention,
}) => {
  const getBanIcon = () => {
    switch (banType) {
      case 'account_switching':
        return <LogOut className="w-8 h-8 text-red-600 dark:text-red-400" />;
      case 'wrong_lecture_code':
        return <Lock className="w-8 h-8 text-red-600 dark:text-red-400" />;
      case 'device_switching':
        return <Smartphone className="w-8 h-8 text-red-600 dark:text-red-400" />;
      case 'code_sharing':
        return <Shield className="w-8 h-8 text-red-600 dark:text-red-400" />;
      default:
        return <Ban className="w-8 h-8 text-red-600 dark:text-red-400" />;
    }
  };

  const getBanTitle = () => {
    switch (banType) {
      case 'account_switching':
        return 'Account Switching Ban (4 Weeks)';
      case 'wrong_lecture_code':
        return 'Permanent Ban - Wrong Lecture Code';
      case 'device_switching':
        return 'Device Switching Ban (10 Days)';
      case 'code_sharing':
        return 'Code Sharing Ban';
      default:
        return 'Account Banned';
    }
  };

  const getBanDescription = () => {
    switch (banType) {
      case 'account_switching':
        return (
          <>
            <p className="mb-2">
              You logged out <strong>3 or more times in 24 hours</strong>, which triggered an automatic ban.
            </p>
            <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400">
              This ban is automatic and cannot be appealed.
            </p>
          </>
        );
      case 'wrong_lecture_code':
        return (
          <>
            <p className="mb-2">
              You entered the wrong lecture code <strong>3 times</strong>. This is a <strong>PERMANENT BAN</strong>.
            </p>
            <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400 font-semibold">
              Only the platform engineer can restore your access. Contact your admin to reach the engineer.
            </p>
          </>
        );
      case 'device_switching':
        return (
          <>
            <p className="mb-2">
              You switched devices <strong>3 or more times</strong>, which triggered an automatic ban.
            </p>
            <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400">
              This ban is automatic and will expire after the ban period.
            </p>
          </>
        );
      default:
        return <p>{banReason}</p>;
    }
  };

  const isPermanent = !banExpiresAt;

  return (
    <div className="bg-red-50 dark:bg-red-500/10 dark:bg-red-900/20 border-2 border-red-500 rounded-xl p-6 mb-6">
      <div className="flex items-start gap-4">
        <div className="bg-red-100 dark:bg-red-500/15 dark:bg-red-900/40 p-3 rounded-full">
          {getBanIcon()}
        </div>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-red-900 dark:text-red-300 dark:text-red-200 mb-2">
            {getBanTitle()}
          </h2>
          <div className="text-red-800 dark:text-red-300 dark:text-red-300 mb-4">
            {getBanDescription()}
          </div>

          {/* Ban Duration */}
          <div className="bg-card dark:bg-gray-800 rounded-lg p-4 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5 text-red-600 dark:text-red-400" />
              <span className="font-semibold text-gray-900 dark:text-foreground dark:text-white">
                Ban Status
              </span>
            </div>
            
            {isPermanent ? (
              <div className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-red-600 dark:text-red-400" />
                <span className="text-red-700 dark:text-red-400 dark:text-red-300 font-bold">
                  PERMANENT BAN
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 dark:text-muted-foreground dark:text-gray-300">Days Remaining:</span>
                  <span className="font-bold text-red-600 dark:text-red-400 text-xl">
                    {daysRemaining} days
                  </span>
                </div>
                <div className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">
                  Ban expires: {new Date(banExpiresAt!).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Admin Intervention Notice */}
          {requiresAdminIntervention && (
            <div className="bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-500/30 dark:border-orange-800 rounded-lg p-4">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-orange-900 dark:text-orange-300 dark:text-orange-200 mb-1">
                    Requires Engineer Intervention
                  </p>
                  <p className="text-sm text-orange-800 dark:text-orange-300 dark:text-orange-300">
                    This ban can ONLY be lifted by the platform engineer. Your admin must contact 
                    the engineer directly to request access restoration. This process may take several days.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Contact Info */}
          <div className="mt-4 text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400">
            <p className="font-medium">Ban Reason Logged:</p>
            <p className="italic">{banReason}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Mini warning component for showing violation counts
interface ViolationWarningsProps {
  logoutCount: number;
  deviceSwitches: number;
  wrongCodeAttempts: number;
}

export const ViolationWarnings: React.FC<ViolationWarningsProps> = ({
  logoutCount,
  deviceSwitches,
  wrongCodeAttempts,
}) => {
  return (
    <div className="space-y-2">
      {logoutCount > 0 && (
        <div className={`flex items-center gap-2 p-2 rounded-lg ${
          logoutCount >= 2 ? 'bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 dark:text-orange-200' : 'bg-yellow-50 dark:bg-yellow-500/10 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-300 dark:text-yellow-200'
        }`}>
          <LogOut className="w-4 h-4" />
          <span className="text-sm font-medium">
            Logouts today: {logoutCount}/3 {logoutCount >= 2 && '(WARNING: 1 more = 4-week ban!)'}
          </span>
        </div>
      )}

      {deviceSwitches > 0 && (
        <div className={`flex items-center gap-2 p-2 rounded-lg ${
          deviceSwitches >= 2 ? 'bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 dark:text-orange-200' : 'bg-yellow-50 dark:bg-yellow-500/10 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-300 dark:text-yellow-200'
        }`}>
          <Smartphone className="w-4 h-4" />
          <span className="text-sm font-medium">
            Device switches: {deviceSwitches}/3 {deviceSwitches >= 2 && '(WARNING: 1 more = 10-day ban!)'}
          </span>
        </div>
      )}

      {wrongCodeAttempts > 0 && (
        <div className={`flex items-center gap-2 p-2 rounded-lg ${
          wrongCodeAttempts >= 2 ? 'bg-red-100 dark:bg-red-500/15 dark:bg-red-900/30 text-red-800 dark:text-red-300 dark:text-red-200' : 'bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-900/20 text-orange-800 dark:text-orange-300 dark:text-orange-200'
        }`}>
          <Lock className="w-4 h-4" />
          <span className="text-sm font-medium">
            Wrong code attempts: {wrongCodeAttempts}/3 {wrongCodeAttempts >= 2 && '(WARNING: 1 more = PERMANENT BAN!)'}
          </span>
        </div>
      )}
    </div>
  );
};
