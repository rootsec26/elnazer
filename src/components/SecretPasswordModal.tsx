import React, { useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface SecretPasswordModalProps {
  onSuccess: (password: string) => void;
  onCancel: () => void;
}

export default function SecretPasswordModal({ onSuccess, onCancel }: SecretPasswordModalProps) {
  const { language, t, dir } = useLanguage();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!password.trim()) {
      setError(language === "ar" ? 'اكتب كلمة المرور' : 'Please enter the password');
      return;
    }
    // In a real app you would validate via RPC; here we just forward.
    onSuccess(password.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onCancel}>
      <div className="bg-[#111111] border border-gray-800 rounded-2xl p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <h3 className="text-xl font-bold text-white mb-4">{language === "ar" ? "كلمة مرور الغرفة السرية" : "Secret Room Password"}</h3>
        <input
          type="password"
          value={password}
          onChange={e => { setPassword(e.target.value); setError(null); }}
          placeholder="••••••••"
          className="w-full px-4 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-lg text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
        />
        {error && <p className="mt-2 text-red-400 dark:text-red-300 text-sm">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded"
          >
            {language === "ar" ? "إلغاء" : "Cancel"}
          </button>
          <button
            onClick={handleSubmit}
            className="px-4 py-2 bg-brand-gold text-black font-semibold rounded hover:bg-brand-gold-bright"
          >
            {language === "ar" ? "تأكيد" : "Confirm"}
            </button>
        </div>
      </div>
    </div>
  );
}
