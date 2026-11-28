import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Briefcase, ChevronRight } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { Logo } from "./Logo";
import { SUPPORT_CONTACTS } from "../config/supportContacts";

// Thin decorative waterline at the footer's bottom edge — code-split so it
// never affects LCP/CLS.
const FooterWaves = lazy(() => import("./FooterWaves"));

// Single source of truth for the Mr. Mido WhatsApp link — reused by the
// payment paywall support line so the number is never duplicated.
export const WHATSAPP_MIDO_URL = SUPPORT_CONTACTS.mido.whatsappUrl;

const WhatsAppGlyph = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

const ColumnHeading = ({ children }: { children: ReactNode }) => (
  <div className="mb-4">
    <h3 className="text-sm font-bold tracking-wide text-blue-900 dark:text-blue-200">
      {children}
    </h3>
    <span className="mt-2 block h-px w-8 bg-gradient-to-l from-blue-500 to-transparent dark:from-blue-400/70" aria-hidden="true" />
  </div>
);

export function Footer() {
  const { t } = useLanguage();
  const message = encodeURIComponent(t("footer.whatsappMsg"));
  const whatsappMido = `${WHATSAPP_MIDO_URL}?text=${message}`;
  const whatsappNada = `${SUPPORT_CONTACTS.nada.whatsappUrl}?text=${message}`;

  const quickLinks = [
    { to: "/", label: t("nav.home") },
    { to: "/news", label: t("nav.news") },
    { to: "/subjects", label: t("nav.subjects") },
    { to: "/quizzes", label: t("nav.quizzes") },
    { to: "/privacy", label: t("nav.privacy") },
  ];

  return (
    <footer
      id="footer"
      className="relative bg-[#FAF7F2] dark:bg-[#0B1530] text-slate-800 dark:text-foreground pb-16 sm:pb-20"
    >
      {/* Thin amber gradient hairline at the top */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-blue-400/70 to-transparent dark:via-blue-500/40" aria-hidden="true" />

      {/* Subtle waterline decoration pinned to the bottom edge */}
      <Suspense fallback={null}>
        <FooterWaves />
      </Suspense>

      <div className="relative max-w-6xl mx-auto px-6 md:px-10 py-12 md:py-16">
        {/* 3 equal columns, top-aligned; single centered column on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12 items-start text-center md:text-start">
          {/* Column 1: Brand */}
          <div className="space-y-4">
            <div className="flex items-center justify-center md:justify-start gap-3">
              <span className="w-11 h-11 rounded-xl bg-white dark:bg-white shadow-sm dark:shadow-none flex items-center justify-center" aria-hidden="true">
                <Logo size={34} alt={t("brandName")} />
              </span>
              <span className="text-xl font-serif font-bold text-blue-900 dark:text-blue-200">{t("brandName")}</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-muted-foreground leading-relaxed max-w-xs mx-auto md:mx-0">
              {t("footer.brandDesc")}
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <ColumnHeading>{t("footer.quickLinks")}</ColumnHeading>
            <ul className="space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="group inline-flex items-center justify-center md:justify-start gap-2 text-sm text-slate-600 dark:text-slate-300 font-medium transition-all duration-200 hover:text-blue-700 dark:hover:text-blue-300"
                  >
                    <ChevronRight
                      className="w-3.5 h-3.5 text-blue-500/70 dark:text-blue-400/70 rtl:rotate-180 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Support & Help */}
          <div>
            <ColumnHeading>{t("footer.supportHeading")}</ColumnHeading>
            <p className="text-sm text-slate-600 dark:text-muted-foreground mb-5">{t("footer.supportDesc")}</p>
            <div className="flex flex-col items-center md:items-start gap-3">
              <a
                href={whatsappMido}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full max-w-[240px] h-11 bg-[#25A85F] hover:bg-[#1f9254] text-white text-sm font-bold rounded-xl shadow-md dark:shadow-none shadow-emerald-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:hover:shadow-none"
              >
                <WhatsAppGlyph />
                <span>{t("footer.whatsappMido")}</span>
              </a>
              <a
                href={whatsappNada}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full max-w-[240px] h-11 bg-[#25A85F] hover:bg-[#1f9254] text-white text-sm font-bold rounded-xl shadow-md dark:shadow-none shadow-emerald-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:hover:shadow-none"
              >
                <WhatsAppGlyph />
                <span>{t("footer.whatsappNada")}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 md:mt-14 border-t border-blue-200/50 dark:border-white/10 pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-center sm:text-start">
            <p className="text-sm text-slate-500 dark:text-muted-foreground font-medium order-1 sm:order-1">
              © 2026 {t("brandName")} — {t("footer.copyright")}
            </p>
            {/* سطر الـ credit: عمود رأسي — الاسم (فيسبوك) + أيقونة الـ portfolio تحتها */}
            <div className="flex flex-col items-center gap-2 order-2 sm:order-2 sm:items-start">
              <p className="text-sm text-slate-500 dark:text-muted-foreground">
                تم تطوير المنصة بواسطة{" "}
                <span dir="ltr" className="inline">
                  <a
                    href="https://www.facebook.com/rootsec26/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-800 dark:text-blue-300 no-underline transition-colors hover:text-blue-600 dark:hover:text-blue-200 hover:underline decoration-blue-500/60 underline-offset-4"
                  >
                    Ashraf Omar
                  </a>
                </span>
              </p>
              {/* Portfolio button — gradient pill مع hover preview card */}
              <div dir="ltr" className="flex flex-col items-center gap-2 sm:items-start">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600/80 dark:text-blue-300/70">
                  Developer Portfolio
                </span>
                <div className="group/portfolio relative">
                  <a
                    href="https://rootsec26.vercel.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Ashraf Omar – Portfolio (opens in a new tab)"
                    className="portfolio-btn inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-400 px-5 text-sm font-semibold text-white shadow-[0_16px_36px_-12px_rgba(37,99,235,0.55)] transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.04] hover:shadow-[0_22px_44px_-12px_rgba(37,99,235,0.7)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] dark:focus-visible:ring-blue-300 dark:focus-visible:ring-offset-[#0B1530]"
                  >
                    <Briefcase
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover/portfolio:motion-safe:animate-[portfolioBagWiggle_0.7s_ease-in-out_infinite]"
                    />
                    <span>View my Portfolio</span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 motion-safe:animate-[portfolioArrowNudge_3.6s_ease-in-out_infinite] group-hover/portfolio:motion-safe:animate-none group-hover/portfolio:translate-x-[3px] group-hover/portfolio:-translate-y-[3px]"
                    />
                  </a>
                  {/* hover preview card — desktop/hover devices only */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-3 hidden w-56 -translate-x-1/2 translate-y-1 rounded-xl border border-white/10 bg-[#0B1530]/95 px-4 py-3 text-left shadow-2xl backdrop-blur-md opacity-0 transition-all duration-200 group-hover/portfolio:translate-y-0 group-hover/portfolio:opacity-100 group-focus-within/portfolio:translate-y-0 group-focus-within/portfolio:opacity-100 md:block [@media(hover:none)]:hidden dark:bg-[#0d1b3d]/95"
                  >
                    <p className="text-sm font-bold text-white">Ashraf Omar</p>
                    <p className="text-xs text-blue-200/80">AI Student &amp; Full-Stack Developer</p>
                    <p className="mt-1 text-[11px] text-slate-400">rootsec26.vercel.app</p>
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-[#0B1530]/95 dark:border-t-[#0d1b3d]/95"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
