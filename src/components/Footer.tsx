import { Link } from "react-router-dom";
import { useLanguage } from "../contexts/LanguageContext";

// Single source of truth for the Mr. Mido WhatsApp link — reused by the
// payment paywall support line so the number is never duplicated.
export const WHATSAPP_MIDO_URL = "https://wa.me/201003157008";

const WhatsAppGlyph = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

export function Footer() {
  const { t, language } = useLanguage();
  const message = encodeURIComponent(
    t("footer.whatsappMsg") || "Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!"
  );
  const whatsappMido = `${WHATSAPP_MIDO_URL}?text=${message}`;
  const whatsappNada = `https://wa.me/201095071752?text=${message}`;

  const quickLinks = [
    { to: "/", label: t("nav.home") },
    { to: "/news", label: t("nav.news") },
    { to: "/subjects", label: t("nav.subjects") },
    { to: "/quizzes", label: t("nav.quizzes") },
    { to: "/privacy", label: t("nav.privacy") },
  ];

  return (
    <footer id="footer" className="relative bg-[#FAF7F2] dark:bg-[#1a1512] border-t border-amber-300/50 dark:border-amber-500/20 py-10 px-6 md:px-12 text-slate-800 dark:text-foreground">
      <div className="max-w-7xl mx-auto">
        {/* 3 equal columns, top-aligned; single column + centered on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start text-center md:text-start">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <span className="text-3xl" aria-hidden="true">📖</span>
              <span className="text-2xl font-serif font-bold text-amber-800 dark:text-amber-300">{t("brandName")}</span>
            </div>
            <p className="text-xs md:text-sm text-slate-600 dark:text-muted-foreground leading-relaxed max-w-xs mx-auto md:mx-0">
              {t("footer.brandDesc")}
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 dark:text-amber-300 mb-3">{t("footer.quickLinks")}</h3>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                  >
                    <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Support & Help */}
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 dark:text-amber-300 mb-1">{t("footer.supportHeading")}</h3>
            <p className="text-xs text-slate-600 dark:text-muted-foreground mb-4">{t("footer.supportDesc")}</p>
            <div className="flex flex-col items-center md:items-start gap-2.5">
              <a
                href={whatsappMido}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={language === "ar" ? "واتساب مستر ميدو" : "WhatsApp Mr. Mido"}
                className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 transition-all duration-200 hover:scale-105"
              >
                <WhatsAppGlyph />
                <span>{language === "ar" ? "واتساب مستر ميدو" : "WhatsApp Mr. Mido"}</span>
              </a>
              <a
                href={whatsappNada}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={language === "ar" ? "واتساب ميس ندى" : "WhatsApp Mrs. Nada"}
                className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 transition-all duration-200 hover:scale-105"
              >
                <WhatsAppGlyph />
                <span>{language === "ar" ? "واتساب ميس ندى" : "WhatsApp Mrs. Nada"}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright — single line */}
        <div className="mt-8 border-t border-amber-300/40 dark:border-amber-500/30 pt-4 text-center">
          <p className="text-xs text-slate-600 dark:text-muted-foreground font-medium">
            © 2026 {t("brandName")} — {t("footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
}
