import { Link } from "react-router-dom";
import { ArrowUpRight, Download, Home, MessagesSquare, Users, Zap } from "lucide-react";
import { Logo } from "../components/Logo";
import { HeroBackdrop } from "../components/home/HeroBackdrop";
import { useLanguage, type TranslationKey } from "../contexts/LanguageContext";

const VERTEX_APP_URL = "https://vertex26.vercel.app";
const VERTEX_INSTALL_URL = "https://vertex26.vercel.app/install";

const features: { icon: typeof Users; key: TranslationKey }[] = [
  { icon: Users, key: "vertex.featureGroups" },
  { icon: MessagesSquare, key: "vertex.featureChat" },
  { icon: Zap, key: "vertex.featureFast" },
];

export default function VertexPage() {
  const { t, dir } = useLanguage();

  return (
    <div dir={dir} lang={dir === "rtl" ? "ar" : "en"} className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      <HeroBackdrop />
      <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-4 py-12 sm:px-6">
        <header className="mb-8 flex w-full items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-[0_8px_18px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:bg-white/[0.06] dark:ring-blue-400/25">
              <Logo size={34} alt="Al-Nazir" />
            </span>
            <span className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">
              Al-Nazir | منصة الناظر
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white/80 px-4 py-2 text-sm font-bold text-[#0B1F4B] shadow-sm backdrop-blur transition-all hover:-translate-y-0.5 dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 dark:shadow-none"
          >
            <Home className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
            {t("vertex.backHome")}
          </Link>
        </header>

        {/* Vertex card */}
        <section className="relative w-full overflow-hidden rounded-[28px] border border-sky-200/70 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 p-8 text-center text-white shadow-[0_24px_60px_rgba(37,99,235,0.35)] sm:p-12 dark:border-sky-400/20">
          <div className="pointer-events-none absolute -top-16 -end-10 h-48 w-48 rounded-full bg-white/10 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 start-1/3 h-40 w-40 rounded-full bg-cyan-300/20 blur-3xl" aria-hidden />

          <div className="relative">
            <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <MessagesSquare className="h-8 w-8 text-white" />
            </span>

            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-bold ring-1 ring-white/20">
              <Zap className="h-3.5 w-3.5" />
              Vertex
            </p>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              {t("vertex.title")}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-sky-50/90 sm:text-base">
              {t("vertex.subtitle")}
            </p>

            <div className="mx-auto mt-6 grid max-w-lg gap-2 sm:grid-cols-3">
              {features.map(({ icon: Icon, key }) => (
                <div
                  key={key}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5 text-xs font-bold ring-1 ring-white/15"
                >
                  <Icon className="h-4 w-4 shrink-0 text-sky-200" />
                  {t(key)}
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={VERTEX_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group/btn inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-base font-black text-blue-700 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl sm:w-auto"
              >
                {t("vertex.open")}
                <ArrowUpRight className="h-5 w-5 transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5 rtl:group-hover/btn:-translate-x-0.5" />
              </a>
              <a
                href={VERTEX_INSTALL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group/btn inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-white/70 bg-white/10 px-7 py-3.5 text-base font-black text-white backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white/20 sm:w-auto"
              >
                <Download className="h-5 w-5 transition-transform group-hover/btn:-translate-y-0.5" />
                {t("vertex.download")}
              </a>
            </div>
          </div>
        </section>

        <p className="mt-6 text-center text-xs leading-6 text-slate-500 dark:text-slate-400">
          {t("vertex.note")}
        </p>
      </div>
    </div>
  );
}
