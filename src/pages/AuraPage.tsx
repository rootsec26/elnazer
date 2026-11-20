import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuraEligibility } from '../hooks/useAura';
import AuraMark from '../components/AuraMark';
import { BRAND } from '../lib/brand';
import { AuraAccessNotice, AuraTermsNote } from '../components/aura/AuraChatShell';
import { GraduationCap, MessageCircle, History, Loader2, ArrowLeft } from 'lucide-react';

const AURA_CARD = 'bg-[var(--aura-card)] border-[var(--aura-card-border)]';
const AURA_TEXT = 'text-[var(--aura-text)]';
const AURA_MUTED = 'text-[var(--aura-muted)]';
const AURA_IDLE = 'border-[var(--aura-card-border)] bg-[var(--aura-card)] hover:border-[var(--aura-accent-line)]';

export const AuraPage: React.FC = () => {
  const { t: tt } = useLanguage();
  const { eligible, eligibilityLoading, access } = useAuraEligibility();

  if (eligibilityLoading) {
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--aura-muted)]" />
      </div>
    );
  }

  const modes = eligible
    ? [
        {
          to: '/aura/tutor',
          icon: GraduationCap,
          title: tt('aura.modeTutor'),
          desc: tt('aura.modeTutorDesc'),
        },
        {
          to: '/aura/chat',
          icon: MessageCircle,
          title: tt('aura.modeChat'),
          desc: tt('aura.modeChatDesc'),
        },
      ]
    : [];

  return (
    <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-10">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] flex items-center justify-center mx-auto">
            <AuraMark className="w-8 h-8" />
          </div>
          <h1 className="aura-serif text-3xl font-black text-[var(--aura-text)]">
            <span dir="ltr">{BRAND}</span>
          </h1>
          <p className={`${AURA_MUTED} max-w-xl mx-auto`}>{tt('aura.free.pickSubtitle')}</p>
          <Link to="/aura/history" className={`inline-flex items-center gap-1.5 text-sm ${AURA_MUTED} hover:text-[var(--aura-accent)] transition`}>
            <History className="w-4 h-4" /> {tt('aura.history')}
          </Link>
        </div>

        {/* Always-visible usage terms */}
        <AuraTermsNote />

        {eligible ? (
          /* Mode cards */
          <div className="grid gap-4 sm:grid-cols-2">
            {modes.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                className={`group rounded-3xl border p-6 space-y-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${AURA_IDLE} ${AURA_CARD}`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] transition-transform duration-300 group-hover:scale-110">
                    <m.icon className="w-6 h-6" style={{ color: 'var(--aura-accent)' }} />
                  </span>
                  <ArrowLeft className="w-5 h-5 text-[var(--aura-muted)] transition-transform duration-300 group-hover:-translate-x-1 rtl:rotate-180" />
                </div>
                <div>
                  <h2 className={`font-bold aura-serif text-lg ${AURA_TEXT}`}>{m.title}</h2>
                  <p className={`text-sm mt-1 leading-relaxed ${AURA_MUTED}`}>{m.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          /* Locked notice in place of the chat cards — no chat UI rendered */
          <AuraAccessNotice access={access} />
        )}
      </div>
    </div>
  );
};

export default AuraPage;
