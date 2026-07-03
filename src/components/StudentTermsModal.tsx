import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { AlertTriangle, Shield, Lock, Smartphone, LogOut, CheckCircle, X } from 'lucide-react';
import { Button } from './ui/Button';

interface StudentTermsModalProps {
  isOpen: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export const StudentTermsModal: React.FC<StudentTermsModalProps> = ({
  isOpen,
  onAccept,
  onDecline,
}) => {
  const { user } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAccept = async () => {
    if (!accepted) return;
    
    try {
      setSubmitting(true);
      setError(null);

      // Get device fingerprint
      const deviceFingerprint = await getDeviceFingerprint();
      const ipAddress = await getIPAddress();

      const { error: insertError } = await supabase
        .from('student_terms_acceptance')
        .insert({
          student_id: user?.id,
          terms_version: 'v1.0',
          ip_address: ipAddress,
          device_fingerprint: deviceFingerprint,
          user_agent: navigator.userAgent,
        });

      if (insertError) {
        console.error('Terms acceptance error:', insertError);
        setError('Failed to save acceptance. Please try again.');
        return;
      }

      onAccept();
    } catch (err) {
      console.error('Error accepting terms:', err);
      setError('An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  const getDeviceFingerprint = async (): Promise<string> => {
    const components = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      screen.colorDepth.toString(),
      new Date().getTimezoneOffset().toString(),
      !!window.sessionStorage,
      !!window.localStorage,
      !!window.indexedDB,
    ];
    const str = components.join('###');
    // Simple hash
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(16, '0');
  };

  const getIPAddress = async (): Promise<string> => {
    try {
      const response = await fetch('https://api.ipify.org?format=json');
      const data = await response.json();
      return data.ip || 'unknown';
    } catch {
      return 'unknown';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-blue-600" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Terms & Conditions
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Please read carefully before accessing the course
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Warning Banner */}
          <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 rounded-r-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900 dark:text-red-200">
                  IMPORTANT: Strict Platform Rules
                </h3>
                <p className="text-sm text-red-800 dark:text-red-300 mt-1">
                  Violation of these rules will result in automatic bans. No exceptions.
                </p>
              </div>
            </div>
          </div>

          {/* Terms List */}
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
              <div className="bg-orange-100 dark:bg-orange-900/30 p-2 rounded-lg">
                <LogOut className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                  1. Account Logout Limit
                </h4>
                <p className="text-gray-700 dark:text-gray-300">
                  You may NOT log out more than <strong className="text-red-600">2 times in 24 hours</strong>. 
                  On the <strong className="text-red-600">3rd logout</strong>, you will receive an 
                  <strong className="text-red-600"> automatic 4-week (28-day) ban</strong>.
                </p>
                <p className="text-sm text-orange-600 dark:text-orange-400 mt-2 font-medium">
                  ⚠️ Each logout is tracked with your IP address and device.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
              <div className="bg-red-100 dark:bg-red-900/30 p-2 rounded-lg">
                <Lock className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                  2. Lecture Code Attempts (PERMANENT BAN)
                </h4>
                <p className="text-gray-700 dark:text-gray-300">
                  You have <strong className="text-red-600">3 attempts</strong> to enter the correct lecture code. 
                  After <strong className="text-red-600">3 wrong attempts</strong>, you will be 
                  <strong className="text-red-600"> PERMANENTLY BANNED</strong> from accessing that course.
                </p>
                <p className="text-sm text-red-600 dark:text-red-400 mt-2 font-medium">
                  🚫 To restore access, the admin MUST contact the platform engineer manually. 
                  This process may take several days.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
              <div className="bg-purple-100 dark:bg-purple-900/30 p-2 rounded-lg">
                <Smartphone className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                  3. Device Switching Detection
                </h4>
                <p className="text-gray-700 dark:text-gray-300">
                  The platform detects when you switch devices. 
                  <strong className="text-purple-600"> On the 2nd device switch</strong>, 
                  you will be automatically logged out. 
                </p>
                <p className="text-gray-700 dark:text-gray-300 mt-2">
                  On the <strong className="text-red-600">3rd device switch</strong>, you will receive an 
                  <strong className="text-red-600"> automatic 10-day ban</strong>.
                </p>
                <p className="text-sm text-purple-600 dark:text-purple-400 mt-2 font-medium">
                  📱 Your device fingerprint is tracked for security.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
                <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                  4. No Account Sharing
                </h4>
                <p className="text-gray-700 dark:text-gray-300">
                  Sharing your account or codes with others will result in immediate permanent ban 
                  and possible legal action.
                </p>
              </div>
            </div>
          </div>

          {/* Agreement Checkbox */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-1 w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
              />
              <div className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-semibold text-gray-900 dark:text-white">
                  I have read, understood, and agree to ALL the terms above.
                </span>
                <p className="mt-1">
                  I understand that violating any rule will result in automatic bans without warning, 
                  and some bans require contacting the platform engineer to lift.
                </p>
              </div>
            </label>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 rounded-lg">
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex gap-4">
          <Button
            variant="outline"
            onClick={onDecline}
            disabled={submitting}
            className="flex-1"
          >
            <X className="w-4 h-4 mr-2" />
            Decline (No Access)
          </Button>
          <Button
            onClick={handleAccept}
            disabled={!accepted || submitting}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            {submitting ? (
              <span className="flex items-center">
                <svg className="animate-spin h-4 w-4 mr-2" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Processing...
              </span>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                I Agree & Accept
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
