import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { KeyRound, Vault, CalendarClock, Type, Shield } from 'lucide-react';
import SecretRoomCodesTab from './SecretRoomCodesTab';
import SecretRoomVaultTab from './SecretRoomVaultTab';
import SecretRoomDailySecretsTab from './SecretRoomDailySecretsTab';
import SecretRoomCardTextsTab from './SecretRoomCardTextsTab';

type SecretRoomSubTab = 'codes' | 'vault' | 'daily' | 'texts';

const SUB_TABS: Array<{ key: SecretRoomSubTab; icon: typeof KeyRound; ar: string; en: string }> = [
  { key: 'codes', icon: KeyRound, ar: 'الأكواد وكلمات السر', en: 'Codes & Passwords' },
  { key: 'vault', icon: Vault, ar: 'محتوى الخزنة', en: 'Vault Content' },
  { key: 'daily', icon: CalendarClock, ar: 'أسرار اليوم', en: 'Daily Secrets' },
  { key: 'texts', icon: Type, ar: 'نصوص الكروت', en: 'Card Texts' },
];

/**
 * Secret Room admin section — split into sub-tabs.
 * Sub-tab 1 (codes & passwords) keeps the original logic untouched.
 */
export function SecretRoomAdminPanel() {
  const { language } = useLanguage();
  const { adminRole } = useAuth();
  const isAr = language === 'ar';
  const [activeSubTab, setActiveSubTab] = useState<SecretRoomSubTab>('codes');

  // Restrict to admins only (same rule as before)
  if (adminRole !== 'admin' && adminRole !== 'super_admin' && adminRole !== 'doctor') {
    return null;
  }

  return (
    <div className="bg-white dark:bg-[#131c2e] border border-amber-100/60 shadow-sm dark:shadow-none rounded-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-4">
        <Shield className="text-amber-500 dark:text-amber-300 w-6 h-6" />
        <h3 className="text-xl font-bold text-amber-900 dark:text-amber-100">
          {isAr ? 'إدارة الغرفة السرية' : 'Secret Room Management'}
        </h3>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-amber-200/50 pb-3">
        {SUB_TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSubTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                active
                  ? 'bg-amber-600 text-amber-950'
                  : 'text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20'
              }`}
            >
              <Icon className="w-4 h-4" />
              {isAr ? tab.ar : tab.en}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'codes' && <SecretRoomCodesTab />}
      {activeSubTab === 'vault' && <SecretRoomVaultTab />}
      {activeSubTab === 'daily' && <SecretRoomDailySecretsTab />}
      {activeSubTab === 'texts' && <SecretRoomCardTextsTab />}
    </div>
  );
}

export default SecretRoomAdminPanel;
