// src/components/SecretRoomGate.tsx
import React, { useState } from 'react';
import SecretPasswordModal from './SecretPasswordModal';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { validateSecretRoomAccess } from '../lib/secretRoom';

interface Props {
  grade: string; // e.g., 'Grade10'
  onAccessGranted: () => void;
}

const SecretRoomGate: React.FC<Props> = ({ grade, onAccessGranted }) => {
  const { language, t, dir } = useLanguage();
  const { adminRole } = useAuth();
  const isSuperAdmin = adminRole === 'super_admin' || adminRole === 'admin';

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuperAdmin) {
      // Admin/Super admin bypasses code and password
      onAccessGranted();
      return;
    }
    if (!code.trim()) {
      setError(language === "ar" ? 'اكتب رمز الدخول' : 'Please enter an access code');
      return;
    }
    // Proceed to ask for the password
    setError('');
    setShowPasswordModal(true);
  };

  const handlePasswordSubmit = async (password: string) => {
    setLoading(true);
    const res = await validateSecretRoomAccess(grade, code.trim(), password);
    setLoading(false);

    if (res.success) {
      setShowPasswordModal(false);
      onAccessGranted();
    } else {
      setError(res.message);
      setShowPasswordModal(false);
    }
  };

  return (
    <>
      {isSuperAdmin ? (
        <div className="flex flex-col items-center p-6 bg-white/10 dark:bg-white/[0.06] backdrop-blur-lg rounded-lg shadow-lg dark:shadow-none">
          <h2 className="text-2xl font-bold mb-4 text-white">{language === "ar" ? "وصول المدير" : "Admin Access"}</h2>
          <button
            onClick={onAccessGranted}
            className="mt-4 w-full bg-brand-gold hover:bg-brand-gold-bright text-black font-semibold py-2 px-4 rounded transition"
          >
            {language === "ar" ? "دخول الغرفة السرية" : "Enter Secret Room"}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center p-6 bg-white/10 dark:bg-white/[0.06] backdrop-blur-lg rounded-lg shadow-lg dark:shadow-none">
          <h2 className="text-2xl font-bold mb-4 text-white">{language === "ar" ? `الغرفة السرية - ${grade}` : `Secret Room - ${grade}`}</h2>
          <p className="text-brand-gray mb-4 text-sm text-center">{language === "ar" ? "اكتب رمز الدخول للوصول إلى الغرفة السرية." : "Please enter your access code to enter the secret room."}</p>
          <form onSubmit={handleSubmitCode} className="w-full max-w-sm">
            <input
              type="text"
              placeholder={language === "ar" ? "أدخل رمز الدخول هنا" : "Enter access code here"}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#111111] border border-gray-700 text-white focus:outline-none focus:border-brand-gold text-center font-mono"
            />
            {error && <p className="text-red-400 dark:text-red-300 mt-2 text-center text-sm">{error}</p>}
            <button
              type="submit"
              className="mt-4 w-full bg-brand-gold hover:bg-brand-gold-bright text-black font-bold py-3 px-4 rounded-lg transition"
            >
              {language === "ar" ? "متابعة" : "Continue"}
            </button>
          </form>
          {showPasswordModal && (
            <SecretPasswordModal 
              onSuccess={handlePasswordSubmit} 
              onCancel={() => { setShowPasswordModal(false); setLoading(false); }} 
            />
          )}
          {loading && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold"></div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default SecretRoomGate;
