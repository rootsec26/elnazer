import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Home,
  Monitor,
  Plus,
  Share2,
  Smartphone,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { PwaInstallButton } from "../components/PwaInstallButton";
import { HeroBackdrop } from "../components/home/HeroBackdrop";

const APK_URL = "/downloads/al-nazir.apk";
const EXE_URL = "/downloads/al-nazir-setup.exe";
const EXE_FALLBACK_SIZE = "81.9 MB";
const APP_VERSION = "1.0.0";

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const androidSteps = [
  "اضغط زر التحميل وانتظر انتهاء تنزيل ملف APK.",
  "افتح الملف من إشعارات التنزيل أو من تطبيق الملفات.",
  "إذا طلب النظام السماح بالتثبيت، اختر «السماح بالتثبيت من هذا المصدر».",
  "اضغط «تثبيت» ثم «فتح» بعد انتهاء التثبيت.",
  "سجّل الدخول بحساب Google من داخل التطبيق.",
];

const windowsSteps = [
  "اضغط زر التحميل وانتظر انتهاء تنزيل الملف.",
  "شغّل الملف al-nazir-setup.exe.",
  'لو ظهرت شاشة "Windows protected your PC" اضغط "More info" ثم "Run anyway".',
  "افتح التطبيق من سطح المكتب أو قائمة Start.",
  "سجّل الدخول بحساب Google؛ هيفتح المتصفح وبعد الموافقة هيرجعك للتطبيق تلقائياً.",
];

const iphoneSteps = [
  "افتح الموقع في Safari (مش Chrome).",
  "اضغط زر المشاركة Share من أسفل Safari.",
  "اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».",
  "افتح التطبيق من الشاشة الرئيسية.",
];

type DownloadStatus = "idle" | "starting" | "error";

export default function DownloadPage() {
  const [apkSize, setApkSize] = useState<string | null>(null);
  const [apkBytes, setApkBytes] = useState<number | null>(null);
  const [exeSize, setExeSize] = useState<string | null>(null);
  const [exeBytes, setExeBytes] = useState<number | null>(null);
  const [apkStatus, setApkStatus] = useState<DownloadStatus>("idle");
  const [exeStatus, setExeStatus] = useState<DownloadStatus>("idle");
  const [detectedOS, setDetectedOS] = useState<"windows" | "android" | "ios" | "other">("other");

  const handleDownloadClick = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    status: DownloadStatus,
    setStatus: (value: DownloadStatus) => void
  ) => {
    if (status === "error") {
      event.preventDefault();
      return;
    }
    setStatus("starting");
    window.setTimeout(() => setStatus("idle"), 4000);
  };

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("windows")) setDetectedOS("windows");
    else if (ua.includes("android")) setDetectedOS("android");
    else if (ua.includes("iphone") || ua.includes("ipad")) setDetectedOS("ios");
  }, []);

  useEffect(() => {
    let active = true;
    fetch(APK_URL, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          if (active) setApkStatus("error");
          return;
        }
        const length = response.headers.get("content-length");
        if (!active || !length) return;
        const bytes = Number(length);
        setApkBytes(bytes);
        setApkSize(formatBytes(bytes));
      })
      .catch(() => {
        if (active) setApkStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(EXE_URL, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          if (active) setExeStatus("error");
          return;
        }
        const length = response.headers.get("content-length");
        if (!active || !length) return;
        const bytes = Number(length);
        setExeBytes(bytes);
        setExeSize(formatBytes(bytes));
      })
      .catch(() => {
        if (active) setExeStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const isPlaceholder = apkBytes !== null && apkBytes < 1024 * 1024;
  const isExePlaceholder = exeBytes !== null && exeBytes < 1024 * 1024;

  const isWindows = detectedOS === "windows";
  const isAndroid = detectedOS === "android";

  return (
    <div dir="rtl" lang="ar" className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#F5F8FF] to-white text-[#0B1F4B] dark:from-[#131c2e] dark:to-[#090d16] dark:text-[#F1F5FF]">
      <HeroBackdrop />
      <div className="relative z-10">
        <header className="border-b border-blue-100/60 bg-white/70 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <Link to="/" className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-[0_8px_18px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:bg-white/[0.06] dark:ring-blue-400/25">
                <Logo size={34} alt="Al-Nazir" />
              </span>
              <span className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">Al-Nazir | منصة الناظر</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white/80 px-4 py-2 text-sm font-bold text-[#0B1F4B] dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 shadow-sm dark:shadow-none backdrop-blur transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(37,99,235,0.15)]"
            >
              <Home className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
              الرئيسية
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <section className="text-center">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-bold text-[#2563EB] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
              <Smartphone className="h-4 w-4" />
              {isWindows ? "نسخة ويندوز الرسمية" : isAndroid ? "نسخة أندرويد الرسمية" : "حمّل تطبيق الناظر"}
            </p>
            <h1 className="text-4xl font-black leading-tight text-[#0B1F4B] dark:text-[#F1F5FF] sm:text-5xl">
              {isWindows ? (
                <>حمّل تطبيق الناظر على <span className="text-[#2563EB] dark:text-[#60A5FA]">ويندوز</span></>
              ) : isAndroid ? (
                <>حمّل تطبيق الناظر على <span className="text-[#2563EB] dark:text-[#60A5FA]">موبايلك</span></>
              ) : (
                <>حمّل تطبيق الناظر على <span className="text-[#2563EB] dark:text-[#60A5FA]">موبايلك أو ويندوز</span></>
              )}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-[#94a3b8] dark:text-[#cbd5e1]">
              {isWindows
                ? "تطبيق Electron أصلي يفتح نفس المنصة داخل ويندوز، وتسجيل الدخول بحساب Google يتم في المتصفح ويرجع لك تلقائياً بعد الانتهاء."
                : isAndroid
                  ? "تطبيق TWA خفيف يفتح نفس المنصة داخل أندرويد، وتسجيل الدخول بحساب Google يتم داخل التطبيق ويرجع لك تلقائياً بعد الانتهاء."
                  : "حمّل النسخة المناسبة لجهازك: تطبيق TWA لأندرويد أو تطبيق Electron لويندوز. تسجيل الدخول بحساب Google يتم في المتصفح ويرجع لك تلقائياً."}
            </p>
          </section>

          <section className="mt-10 grid gap-8 lg:grid-cols-2">
            {/* Windows Card */}
            <div className={`rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] ${isWindows ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25 ${isWindows ? "ring-2 ring-blue-400/50" : ""}`}>
                  <Monitor className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">ويندوز</h2>
                  <p className="text-sm text-[#94a3b8] dark:text-[#cbd5e1]">تطبيق Electron أصلي لجهاز الكمبيوتر</p>
                </div>
                {isWindows && (
                  <span className="mr-auto rounded-full bg-blue-500 px-3 py-1 text-xs font-black text-white">مناسب لجهازك</span>
                )}
              </div>
              <div className="flex items-center gap-4 mb-4">
                <img
                  src="/images/al-nazir-logo.png"
                  alt="Al-Nazir"
                  className="h-16 w-16 rounded-2xl bg-white dark:bg-[#131c2e] object-contain p-2 shadow-[0_8px_18px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:ring-blue-400/25"
                />
                <div>
                  <h3 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">Al-Nazir | منصة الناظر</h3>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الإصدار {APP_VERSION}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الحجم {exeSize ?? EXE_FALLBACK_SIZE}
                    </span>
                    {isExePlaceholder && (
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-[#1D4ED8] ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-400/30">
                        ملف تجريبي
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <a
                href={EXE_URL}
                download="al-nazir-setup.exe"
                onClick={(event) => handleDownloadClick(event, exeStatus, setExeStatus)}
                className="group/btn mt-4 inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-4 text-lg font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(37,99,235,0.55)] dark:shadow-[0_12px_28px_rgba(37,99,235,0.25)] dark:hover:shadow-[0_18px_38px_rgba(37,99,235,0.35)] active:scale-95"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#131c2e] shadow-inner">
                  <Download className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA] transition-transform duration-300 group-hover/btn:-translate-y-0.5" />
                </span>
                {exeStatus === "starting" ? "جاري بدء التحميل..." : "حمّل التطبيق لويندوز"}
              </a>
              <p className="mt-3 text-center text-xs text-[#94a3b8] dark:text-[#cbd5e1]">
                {exeStatus === "error"
                  ? "تعذّر الوصول إلى ملف التحميل حالياً. حاول مرة أخرى لاحقاً أو حدّث الصفحة."
                  : "سيتم تنزيل al-nazir-setup.exe مباشرة من الموقع."}
              </p>
              <ol className="mt-5 space-y-2">
                {windowsSteps.map((step, index) => (
                  <li key={step} className="flex gap-2 text-sm leading-6 text-[#3D4A6B] dark:text-[#C4CFE4]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-xs font-black text-white">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-[#1D4ED8] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <div className="mb-1 flex items-center gap-2 font-black">
                  <AlertTriangle className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  ملاحظة مهمة
                </div>
                التطبيق مش موقّع بشهادة Code Signing، لذلك ممكن يظهر تحذير SmartScreen.
                اضغط «More info» ثم «Run anyway» بعد التأكد إنك حمّلت الملف من هذا الموقع.
              </div>
            </div>

            {/* Android Card */}
            <div className={`rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] ${isAndroid ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25 ${isAndroid ? "ring-2 ring-blue-400/50" : ""}`}>
                  <Smartphone className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">أندرويد</h2>
                  <p className="text-sm text-[#94a3b8] dark:text-[#cbd5e1]">تطبيق TWA خفيف للموبايل</p>
                </div>
                {isAndroid && (
                  <span className="mr-auto rounded-full bg-blue-500 px-3 py-1 text-xs font-black text-white">مناسب لجهازك</span>
                )}
              </div>
              <div className="flex items-center gap-4 mb-4">
                <img
                  src="/images/al-nazir-logo.png"
                  alt="Al-Nazir"
                  className="h-16 w-16 rounded-2xl bg-white dark:bg-[#131c2e] object-contain p-2 shadow-[0_8px_18px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:ring-blue-400/25"
                />
                <div>
                  <h3 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">Al-Nazir | منصة الناظر</h3>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الإصدار {APP_VERSION}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الحجم {apkSize ?? "..."}
                    </span>
                    {isPlaceholder && (
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-[#1D4ED8] ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-400/30">
                        ملف تجريبي
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <a
                href={APK_URL}
                download="al-nazir.apk"
                onClick={(event) => handleDownloadClick(event, apkStatus, setApkStatus)}
                className="group/btn mt-4 inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-4 text-lg font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(37,99,235,0.55)] dark:shadow-[0_12px_28px_rgba(37,99,235,0.25)] dark:hover:shadow-[0_18px_38px_rgba(37,99,235,0.35)] active:scale-95"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#131c2e] shadow-inner">
                  <Download className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA] transition-transform duration-300 group-hover/btn:-translate-y-0.5" />
                </span>
                {apkStatus === "starting" ? "جاري بدء التحميل..." : "حمّل التطبيق للأندرويد"}
              </a>
              <p className="mt-3 text-center text-xs text-[#94a3b8] dark:text-[#cbd5e1]">
                {apkStatus === "error"
                  ? "تعذّر الوصول إلى ملف التحميل حالياً. حاول مرة أخرى لاحقاً أو حدّث الصفحة."
                  : isPlaceholder
                    ? "الملف الحالي placeholder وسيتم استبداله بإصدار APK النهائي."
                    : "سيتم تنزيل al-nazir.apk مباشرة من الموقع."}
              </p>
              <ol className="mt-5 space-y-2">
                {androidSteps.map((step, index) => (
                  <li key={step} className="flex gap-2 text-sm leading-6 text-[#3D4A6B] dark:text-[#C4CFE4]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-xs font-black text-white">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-[#1D4ED8] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <div className="mb-1 flex items-center gap-2 font-black">
                  <AlertTriangle className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  ملاحظة مهمة
                </div>
                لو ظهر تحذير من Chrome أو Play Protect لأن التطبيق مش منشور على
                Google Play، هذا متوقع. اختر «تثبيت على أي حال» أو «Install anyway»
                بعد التأكد إنك حمّلت الملف من هذا الموقع.
              </div>
            </div>
          </section>

          <section className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-[24px] border border-blue-100 bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_44px_rgba(37,99,235,0.16)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_20px_44px_rgba(37,99,235,0.25)]">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25">
                  <Smartphone className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">للآيفون / iPhone</h2>
                  <p className="text-sm text-[#94a3b8] dark:text-[#cbd5e1]">من خلال Safari وإضافة الموقع للشاشة الرئيسية</p>
                </div>
              </div>
              <ol className="space-y-3">
                {iphoneSteps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm leading-6 text-[#3D4A6B] dark:text-[#C4CFE4]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-xs font-black text-white">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex items-start gap-2 rounded-2xl bg-blue-50 p-3 text-xs leading-5 text-[#3D4A6B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-[#C4CFE4] dark:ring-blue-400/25">
                <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                زر المشاركة في Safari هو أيقونة السهم للأعلى داخل مربع على iPhone.
              </div>
            </div>

            <div className="rounded-[24px] border border-blue-100 bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_44px_rgba(37,99,235,0.16)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_20px_44px_rgba(37,99,235,0.25)]">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25">
                  <Plus className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">تثبيت كـ PWA</h2>
                  <p className="text-sm text-[#94a3b8] dark:text-[#cbd5e1]">لو متصفحك يدعم التثبيت، استخدم الزر ده</p>
                </div>
              </div>
              <PwaInstallButton />
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-blue-50 p-3 text-xs leading-5 text-[#3D4A6B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-[#C4CFE4] dark:ring-blue-400/25">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                تسجيل الدخول بجوجل في التطبيق بيشتغل جوه نفس التطبيق ويرجعك ليه تلقائياً.
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
