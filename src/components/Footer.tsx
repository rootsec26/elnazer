import { Link, useLocation } from "react-router-dom";
import { Code2, Github } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

// Single source of truth for the Mr. Mido WhatsApp link — reused by the
// payment paywall support line so the number is never duplicated.
export const WHATSAPP_MIDO_URL = "https://wa.me/201003157008";

export function Footer() {
  const { t, language } = useLanguage();
  const location = useLocation();
  const message = encodeURIComponent(
    t("footer.whatsappMsg") || "Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!"
  );
  const whatsappMido = `${WHATSAPP_MIDO_URL}?text=${message}`;
  const whatsappNada = `https://wa.me/201095071752?text=${message}`;

  return (
    <footer id="footer" className="relative bg-[#FAF7F2] dark:bg-[#1a1512] border-t-2 border-b-2 border-amber-400/60 py-10 px-6 md:px-12 text-slate-800 dark:text-foreground dark:text-foreground overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* Decorative corner patterns */}
        <div className="absolute top-0 left-0 w-20 h-20 border-l-2 border-t-2 border-amber-400/30 opacity-50" />
        <div className="absolute top-0 right-0 w-20 h-20 border-r-2 border-t-2 border-amber-400/30 opacity-50" />
        <div className="absolute bottom-0 left-0 w-20 h-20 border-l-2 border-b-2 border-amber-400/30 opacity-50" />
        <div className="absolute bottom-0 right-0 w-20 h-20 border-r-2 border-b-2 border-amber-400/30 opacity-50" />
        
        {/* Ambient warm lighting */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-amber-200/10 via-transparent to-amber-100/10 rounded-full blur-3xl pointer-events-none" />

        {/* Main Grid Layout - 4 Columns */}
        <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 items-start mb-8">
          {/* Column 1: Brand & Intro */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-3xl" aria-hidden="true">📖</span>
              <span className="text-2xl font-serif font-bold text-amber-800 dark:text-amber-300 dark:text-amber-300">{t("brandName")}</span>
            </div>
            <p className="text-xs md:text-sm text-slate-600 dark:text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-xs">
              {t("footer.brandDesc")}
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 dark:text-amber-300 dark:text-amber-300 mb-3">{t("footer.quickLinks")}</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-400 transition-colors group"
                >
                  <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                  <span>{t("nav.home")}</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/news"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-400 transition-colors group"
                >
                  <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                  <span>{t("nav.news")}</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/subjects"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-400 transition-colors group"
                >
                  <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                  <span>{t("nav.subjects")}</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/quizzes"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-400 transition-colors group"
                >
                  <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                  <span>{t("nav.quizzes")}</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-400 transition-colors group"
                >
                  <span className="text-amber-600 dark:text-amber-400" aria-hidden="true">●</span>
                  <span>{t("nav.privacy")}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Support & Help */}
          <div className="relative z-10">
            <h3 className="text-base font-serif font-bold text-amber-800 dark:text-amber-300 dark:text-amber-300 mb-1">{t("footer.supportHeading")}</h3>
            <p className="text-xs text-slate-600 dark:text-muted-foreground dark:text-muted-foreground mb-4">{t("footer.supportDesc")}</p>
            <div className="space-y-2.5">
              {/* Mr. Mido Button */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <a
                  href={whatsappMido}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={language === "ar" ? "واتساب مستر ميدو" : "WhatsApp Mr. Mido"}
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span>{language === "ar" ? "واتساب مستر ميدو" : "WhatsApp Mr. Mido"}</span>
                </a>
              </div>
              {/* Mrs. Nada Button */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <a
                  href={whatsappNada}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={language === "ar" ? "واتساب ميس ندى" : "WhatsApp Mrs. Nada"}
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span>{language === "ar" ? "واتساب ميس ندى" : "WhatsApp Mrs. Nada"}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 4: Developed By */}
          <div className="space-y-3">
             {/* Ashraf Omar Card */}
             <div className="relative rounded-2xl bg-gradient-to-br from-white via-amber-50 to-orange-100 dark:from-[#241d17] dark:via-[#2b2013] dark:to-[#1f1508] border border-amber-300/60 dark:border-amber-500/60 dark:border-amber-500/30 p-5 shadow-md shadow-amber-500/10 overflow-hidden group transition-all duration-300 hover:shadow-lg hover:shadow-amber-500/20 hover:-translate-y-1">
               <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-amber-300/40 to-transparent rounded-bl-full" aria-hidden="true" />
               <div className="flex items-center gap-2 mb-2.5">
                 <Code2 className="text-amber-600 dark:text-amber-400 w-4 h-4 inline-block mr-1.5" aria-hidden="true" />
                 <h4 className="text-xs font-semibold uppercase tracking-widest text-amber-800 dark:text-amber-300 dark:text-amber-300">Developed By</h4>
               </div>
               <p className="text-xl font-extrabold bg-gradient-to-r from-blue-800 via-blue-600 to-sky-500 dark:from-blue-300 dark:via-blue-400 dark:to-sky-300 bg-clip-text text-transparent leading-snug">
                 Ashraf Omar
               </p>
               <p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground flex items-center gap-1.5 mt-1.5">
                 <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                 AI Student
               </p>
             </div>

            {/* Buttons Row */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Portfolio Button */}
              <a
                href="https://rootsec26.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-fit px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer transition-all duration-300 hover:scale-105
                  bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-600
                  text-white
                  shadow-md shadow-indigo-500/20
                  hover:shadow-lg hover:shadow-indigo-500/30
                  ring-1 ring-indigo-200/50
                  backdrop-blur-sm
                  relative overflow-hidden"
              >
                <span className="relative flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                  <span>{language === "ar" ? "🌐 البورتفوليو" : "🌐 Portfolio"}</span>
                  <svg className="w-3 h-3 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 17L17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </span>
              </a>

              {/* GitHub Button */}
              <a
                href="https://github.com/rootsec26"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-fit px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer transition-all duration-300 hover:scale-105
                  bg-slate-800 hover:bg-slate-700
                  text-white
                  shadow-md shadow-slate-500/20
                  hover:shadow-lg hover:shadow-slate-500/30
                  ring-1 ring-slate-600/50
                  backdrop-blur-sm"
              >
                <Github className="w-3.5 h-3.5 shrink-0" />
                <span>{language === "ar" ? "تابع على GitHub" : "Follow GitHub"}</span>
                <svg className="w-3 h-3 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 17L17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="relative border-t border-amber-300/40 dark:border-amber-500/40 pt-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600 dark:text-muted-foreground dark:text-muted-foreground font-medium">
            {t("footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
}