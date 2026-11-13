import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, type TranslationKey } from '../contexts/LanguageContext';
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
  const { t } = useLanguage();
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  /** Renders a translation containing **highlighted** segments. */
  const rich = (key: TranslationKey, cls = "text-red-600 dark:text-red-400 dark:text-red-400") =>
    t(key)
      .split("**")
      .map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className={cls}>
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      );

  const handleAccept = async () => {
    if (!accepted) return;

    try {
      setSubmitting(true);
      setError(null);

      // Get device fingerprint
      const deviceFingerprint = await getDeviceFingerprint();

      const { error: insertError } = await supabase
        .from('student_terms_acceptance')
        .insert({
          student_id: user?.id,
          terms_version: 'v1.0',
          device_fingerprint: deviceFingerprint,
          user_agent: navigator.userAgent,
        });

      if (insertError) {
        setError(t('terms.errorSave'));
        return;
      }

      onAccept();
    } catch {
      setError(t('terms.errorUnexpected'));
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-card dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 dark:border-border dark:border-gray-700">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white">
                {t('terms.title')}
              </h2>
              <p className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">
                {t('terms.subtitle')}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Warning Banner */}
          <div className="bg-red-50 dark:bg-red-500/10 dark:bg-red-900/20 border-s-4 border-red-500 p-4 rounded-e-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900 dark:text-red-300 dark:text-red-200">
                  {t('terms.warningTitle')}
                </h3>
                <p className="text-sm text-red-800 dark:text-red-300 dark:text-red-300 mt-1">
                  {t('terms.warningBody')}
                </p>
              </div>
            </div>
          </div>

          {/* Terms List */}
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-muted dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-border dark:border-gray-600">
              <div className="bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-900/30 p-2 rounded-lg">
                <LogOut className="w-5 h-5 text-orange-600 dark:text-orange-400 dark:text-orange-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-foreground dark:text-white mb-1">
                  {t('terms.rule1.title')}
                </h4>
                <p className="text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                  {rich('terms.rule1.body')}
                </p>
                <p className="text-sm text-orange-600 dark:text-orange-400 dark:text-orange-400 mt-2 font-medium">
                  {t('terms.rule1.note')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-muted dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-border dark:border-gray-600">
              <div className="bg-red-100 dark:bg-red-500/15 dark:bg-red-900/30 p-2 rounded-lg">
                <Lock className="w-5 h-5 text-red-600 dark:text-red-400 dark:text-red-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-foreground dark:text-white mb-1">
                  {t('terms.rule2.title')}
                </h4>
                <p className="text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                  {rich('terms.rule2.body')}
                </p>
                <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400 mt-2 font-medium">
                  {t('terms.rule2.note')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-muted dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-border dark:border-gray-600">
              <div className="bg-purple-100 dark:bg-purple-500/15 dark:bg-purple-900/30 p-2 rounded-lg">
                <Smartphone className="w-5 h-5 text-purple-600 dark:text-purple-400 dark:text-purple-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-foreground dark:text-white mb-1">
                  {t('terms.rule3.title')}
                </h4>
                <p className="text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                  {rich('terms.rule3.body1', 'text-purple-600 dark:text-purple-400 dark:text-purple-400')}
                </p>
                <p className="text-gray-700 dark:text-muted-foreground dark:text-gray-300 mt-2">
                  {rich('terms.rule3.body2')}
                </p>
                <p className="text-sm text-purple-600 dark:text-purple-400 dark:text-purple-400 mt-2 font-medium">
                  {t('terms.rule3.note')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-500/30 dark:border-blue-800">
              <div className="bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-900/30 p-2 rounded-lg">
                <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900 dark:text-foreground dark:text-white mb-1">
                  {t('terms.rule4.title')}
                </h4>
                <p className="text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                  {t('terms.rule4.body')}
                </p>
              </div>
            </div>
          </div>

          {/* Agreement Checkbox */}
          <div className="border-t border-gray-200 dark:border-border dark:border-gray-700 pt-6">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-1 w-5 h-5 text-blue-600 dark:text-blue-400 rounded focus:ring-blue-500"
              />
              <div className="text-sm text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                <span className="font-semibold text-gray-900 dark:text-foreground dark:text-white">
                  {t('terms.agreeTitle')}
                </span>
                <p className="mt-1">{t('terms.agreeDesc')}</p>
              </div>
            </label>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-500/10 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 dark:border-red-800 p-3 rounded-lg">
              <p className="text-sm text-red-700 dark:text-red-400 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 dark:border-border dark:border-gray-700 flex gap-4">
          <Button
            variant="outline"
            onClick={onDecline}
            disabled={submitting}
            className="flex-1"
          >
            <X className="w-4 h-4 mr-2 rtl:mr-0 rtl:ml-2" />
            {t('terms.decline')}
          </Button>
          <Button
            onClick={handleAccept}
            disabled={!accepted || submitting}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            {submitting ? (
              <span className="flex items-center">
                <svg className="animate-spin h-4 w-4 mr-2 rtl:mr-0 rtl:ml-2" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                {t('terms.processing')}
              </span>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2 rtl:mr-0 rtl:ml-2" />
                {t('terms.accept')}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
