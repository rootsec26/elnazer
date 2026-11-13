import React, { useState } from 'react';
import { Key, Lock, AlertCircle, Check, X, Eye, EyeOff } from 'lucide-react';
import { Button, Input } from '../ui';
import { useAccessCodes } from '../../hooks/useAccessCodes';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

interface AccessCodeInputProps {
  contentType: 'lecture' | 'video' | 'quiz' | 'file' | 'summary';
  contentId: string;
  contentTitle: string;
  onVerified: () => void;
  onCancel?: () => void;
}

export const AccessCodeInput: React.FC<AccessCodeInputProps> = ({
  contentType,
  contentId,
  contentTitle,
  onVerified,
  onCancel,
}) => {
  const { language, t, dir } = useLanguage();
  const { verifyCode, loading } = useAccessCodes();
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const getTypeLabel = (ct: string) => {
    const map: Record<string, { en: string; ar: string }> = {
      lecture: { en: 'Lecture', ar: 'الدرس' },
      video: { en: 'Video', ar: 'الفيديو' },
      quiz: { en: 'Quiz', ar: 'الاختبار' },
      file: { en: 'File', ar: 'الملف' },
      summary: { en: 'Summary', ar: 'الملخص' },
    };
    return language === 'ar' ? map[ct].ar : map[ct].en;
  };

  const handleVerify = async () => {
    if (!code.trim()) {
      setError(language === 'ar' ? 'اكتب الرمز' : 'Please enter the code');
      return;
    }

    setError(null);
    const result = await verifyCode(code.trim(), contentType, contentId);

    if (result.canAccess) {
      setVerified(true);
      toast.success(language === 'ar'
        ? `تم التحقق بنجاح!${result.remainingUses > 0 ? ` يتبقى ${result.remainingUses} استخدامات` : ''}`
        : `Verified successfully!${result.remainingUses > 0 ? ` ${result.remainingUses} use(s) remaining` : ''}`);
      setTimeout(() => onVerified(), 1000);
    } else {
      setError(result.reason || (language === 'ar' ? 'رمز مش صح' : 'Invalid code'));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleVerify();
    }
  };

  if (verified) {
    return (
      <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-xl p-8 text-center">
        <div className="w-16 h-16 bg-green-100 dark:bg-green-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
          <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="text-xl font-bold text-green-800 dark:text-green-300 mb-2">{language === 'ar' ? 'تم التحقق بنجاح!' : 'Verified Successfully!'}</h3>
        <p className="text-green-600 dark:text-green-400">{language === 'ar' ? `بنفّتح ${getTypeLabel(contentType)}...` : `Opening ${getTypeLabel(contentType)}...`}</p>
      </div>
    );
  }

  return (
    <div className="bg-card border border-gray-200 dark:border-border rounded-xl p-6 shadow-sm">
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-blue-100 dark:bg-blue-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-blue-600 dark:text-blue-400" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-foreground mb-2">
          {getTypeLabel(contentType)} {language === 'ar' ? 'محمي برمز وصول' : 'is protected by a code'}
        </h3>
        <p className="text-gray-500 dark:text-muted-foreground">{contentTitle}</p>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-lg p-3 mb-4 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-muted-foreground mb-2">
            {language === 'ar' ? 'أدخل رمز الوصول' : 'Enter access code'}
          </label>
          <div className="relative">
            <Input
              type={showCode ? 'text' : 'password'}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder="LNZR-2026-XXXXXX"
              className="pr-10 text-center font-mono text-lg tracking-wider"
              dir="ltr"
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowCode(!showCode)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground"
            >
              {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2 text-center">
            {language === 'ar' ? 'اتبعت الرمز إلى بريدك الإلكتروني بواسطة المدرّس' : 'The code was sent to your email by the instructor'}
          </p>
        </div>

        <div className="flex gap-3">
          {onCancel && (
            <Button
              onClick={onCancel}
              variant="outline"
              className="flex-1"
              disabled={loading}
            >
              <X className="w-4 h-4 mr-2" />
              {language === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
          )}
          <Button
            onClick={handleVerify}
            disabled={loading || !code.trim()}
            className="flex-1"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                {language === 'ar' ? 'بنتأكد...' : 'Verifying...'}
              </>
            ) : (
              <>
                <Key className="w-4 h-4 mr-2" />
                {language === 'ar' ? 'تحقق من الرمز' : 'Verify Code'}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-gray-200 dark:border-border">
        <p className="text-xs text-gray-500 dark:text-muted-foreground text-center">
          {language === 'ar' ? 'الرمز مرتبط ببريدك الإلكتروني ومش ممكن استخدامه من حساب آخر' : 'The code is linked to your email and cannot be used from another account'}
        </p>
      </div>
    </div>
  );
};

export default AccessCodeInput;
