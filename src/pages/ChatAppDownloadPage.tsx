import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Globe,
  Home,
  MessageCircle,
  Monitor,
  PlusSquare,
  Send,
  Share,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { HeroBackdrop } from "../components/home/HeroBackdrop";

const CHAT_APK_URL = "/downloads/al-nazir-chat.apk";
const CHAT_EXE_URL = "/downloads/al-nazir-chat-setup.exe";
const CHAT_WEB_URL = "/chat/";
const APP_VERSION = "1.0.0";

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const features = [
  { icon: Users, text: "جروب دفعتك + الجروب العام أوتوماتيك" },
  { icon: MessageCircle, text: "رسائل خاصة موثّقة بطلب وموافقة وكود" },
  { icon: Send, text: "رد وتثبيت وتفاعل وإشارات كتابة" },
  { icon: Sparkles, text: "نفس حساب Google بتاع المنصة" },
];

const androidSteps = [
  "اضغط زر التحميل وانتظر انتهاء تنزيل ملف APK.",
  "افتح الملف من إشعارات التنزيل أو من تطبيق الملفات.",
  "لو طلب النظام السماح بالتثبيت اختر «السماح بالتثبيت من هذا المصدر».",
  "اضغط «تثبيت» ثم «فتح».",
  "سجّل الدخول بنفس حساب Google المستخدم في المنصة.",
];

const windowsSteps = [
  "اضغط زر التحميل وانتظر انتهاء تنزيل ملف التثبيت.",
  'لو ظهرت شاشة "Windows protected your PC" اضغط "More info" ثم "Run anyway".',
  "ثبّت التطبيق وافتحه من سطح المكتب أو قائمة Start.",
  "سجّل الدخول بحساب Google؛ هيرجعك للتطبيق تلقائياً.",
];

function useHeadSize(url: string) {
  const [size, setSize] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    fetch(url, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          if (active) setError(true);
          return;
        }
        const length = response.headers.get("content-length");
        if (active && length) setSize(formatBytes(Number(length)));
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [url]);
  return { size, error };
}

export default function ChatAppDownloadPage() {
  const apk = useHeadSize(CHAT_APK_URL);
  const exe = useHeadSize(CHAT_EXE_URL);
  const [apkStarting, setApkStarting] = useState(false);
  const [exeStarting, setExeStarting] = useState(false);
  const [detectedOS, setDetectedOS] = useState<"windows" | "android" | "ios" | "other">("other");

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("windows")) setDetectedOS("windows");
    else if (ua.includes("android")) setDetectedOS("android");
    else if (ua.includes("iphone") || ua.includes("ipad")) setDetectedOS("ios");
  }, []);

  const badge = (active: boolean) =>
    active ? (
      <span className="rounded-full bg-blue-500 px-2 py-1 text-white">مناسب لجهازك</span>
    ) : null;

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
              className="inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white/80 px-4 py-2 text-sm font-bold text-[#0B1F4B] dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 shadow-sm dark:shadow-none backdrop-blur transition-all hover:-translate-y-0.5"
            >
              <Home className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
              الرئيسية
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <section className="text-center">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-bold text-[#2563EB] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
              <MessageCircle className="h-4 w-4" />
              المجتمع والشات انتقلوا لتطبيق مستقل
            </p>
            <h1 className="text-4xl font-black leading-tight text-[#0B1F4B] dark:text-[#F1F5FF] sm:text-5xl">
              حمّل تطبيق <span className="text-[#2563EB] dark:text-[#60A5FA]">الناظر شات</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-[#94a3b8] dark:text-[#cbd5e1]">
              عشان المنصة تفضل مركّزة على المذاكرة والدروس، فصلنا المجتمع والشات في تطبيق
              مستقل خفيف — نفس الحساب ونفس الجروبات.
            </p>
            <div className="mx-auto mt-6 grid max-w-3xl gap-2 sm:grid-cols-2">
              {features.map(({ icon: Icon, text }) => (
                <div
                  key={text}
                  className="flex items-center gap-2.5 rounded-2xl border border-blue-100 bg-white/70 px-3.5 py-2.5 text-sm font-bold text-[#1D4ED8] backdrop-blur dark:border-blue-400/25 dark:bg-white/[0.05] dark:text-blue-200"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                  {text}
                </div>
              ))}
            </div>
          </section>

          <section className="mt-10 grid gap-6 lg:grid-cols-3">
            {/* Android */}
            <div className={`flex flex-col rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] ${detectedOS === "android" ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25 ${detectedOS === "android" ? "ring-2 ring-blue-400/50" : ""}`}>
                  <Smartphone className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">أندرويد</h2>
                  <p className="text-xs text-[#94a3b8] dark:text-[#cbd5e1]">APK خفيف للموبايل</p>
                </div>
                <div className="mr-auto flex flex-col items-end gap-1">
                  {badge(detectedOS === "android")}
                  <span className="text-[11px] font-bold text-[#94a3b8] dark:text-[#cbd5e1]">
                    {apk.size ?? "..."} • {APP_VERSION}
                  </span>
                </div>
              </div>
              <a
                href={CHAT_APK_URL}
                download="Al-Nazir-Chat.apk"
                onClick={() => {
                  setApkStarting(true);
                  window.setTimeout(() => setApkStarting(false), 4000);
                }}
                className="group/btn mt-auto inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-3.5 text-base font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] active:scale-95"
              >
                <Download className="h-5 w-5 transition-transform group-hover/btn:-translate-y-0.5" />
                {apkStarting ? "جاري التحميل..." : "حمّل APK"}
              </a>
              <ol className="mt-4 space-y-1.5">
                {androidSteps.map((step, index) => (
                  <li key={step} className="flex gap-2 text-xs leading-5 text-[#3D4A6B] dark:text-[#C4CFE4]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-[10px] font-black text-white">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-2.5 text-[11px] leading-5 text-[#1D4ED8] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <div className="mb-1 flex items-center gap-1.5 font-black">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Play Protect
                </div>
                التطبيق مش على Google Play — اختر «تثبيت على أي حال».
              </div>
            </div>

            {/* iPhone */}
            <div className={`flex flex-col rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] ${detectedOS === "ios" ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25 ${detectedOS === "ios" ? "ring-2 ring-blue-400/50" : ""}`}>
                  <Smartphone className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">آيفون / iPad</h2>
                  <p className="text-xs text-[#94a3b8] dark:text-[#cbd5e1]">تطبيق ويب مستقل (PWA)</p>
                </div>
                {badge(detectedOS === "ios")}
              </div>
              <a
                href={CHAT_WEB_URL}
                target="_blank"
                rel="noreferrer"
                className="group/btn mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full border border-blue-300 bg-white px-6 py-3.5 text-base font-black text-[#2563EB] transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(37,99,235,0.2)] dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300"
              >
                افتح في Safari
                <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:-translate-x-0.5" />
              </a>
              <ol className="mt-4 space-y-1.5">
                <li className="flex gap-2 text-xs leading-5 text-[#3D4A6B] dark:text-[#C4CFE4]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-black text-white"><Share className="h-3 w-3" /></span>
                  <span className="pt-0.5">اضغط زر <b>المشاركة Share</b> في Safari</span>
                </li>
                <li className="flex gap-2 text-xs leading-5 text-[#3D4A6B] dark:text-[#C4CFE4]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-black text-white"><PlusSquare className="h-3 w-3" /></span>
                  <span className="pt-0.5">اختر <b>«إضافة إلى الشاشة الرئيسية»</b></span>
                </li>
                <li className="flex gap-2 text-xs leading-5 text-[#3D4A6B] dark:text-[#C4CFE4]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-black text-white">3</span>
                  <span className="pt-0.5">افتح «الناظر شات» من الشاشة الرئيسية</span>
                </li>
              </ol>
              <p className="mt-3 text-[11px] leading-5 text-[#94a3b8] dark:text-[#cbd5e1]">
                لازم يكون مفتوح في <b>Safari</b> مش Chrome — آبل مش بتسمح بإضافة PWAs من متصفحات تانية.
              </p>
            </div>

            {/* Windows */}
            <div className={`flex flex-col rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] ${detectedOS === "windows" ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25 ${detectedOS === "windows" ? "ring-2 ring-blue-400/50" : ""}`}>
                  <Monitor className="h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">ويندوز</h2>
                  <p className="text-xs text-[#94a3b8] dark:text-[#cbd5e1]">تطبيق Desktop مستقل</p>
                </div>
                <div className="mr-auto flex flex-col items-end gap-1">
                  {badge(detectedOS === "windows")}
                  <span className="text-[11px] font-bold text-[#94a3b8] dark:text-[#cbd5e1]">
                    {exe.size ?? "..."} • {APP_VERSION}
                  </span>
                </div>
              </div>
              <a
                href={CHAT_EXE_URL}
                download="Al-Nazir-Chat-Setup.exe"
                onClick={() => {
                  setExeStarting(true);
                  window.setTimeout(() => setExeStarting(false), 4000);
                }}
                className="group/btn mt-auto inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-3.5 text-base font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] active:scale-95"
              >
                <Download className="h-5 w-5 transition-transform group-hover/btn:-translate-y-0.5" />
                {exeStarting ? "جاري التحميل..." : "حمّل نسخة الكمبيوتر"}
              </a>
              <ol className="mt-4 space-y-1.5">
                {windowsSteps.map((step, index) => (
                  <li key={step} className="flex gap-2 text-xs leading-5 text-[#3D4A6B] dark:text-[#C4CFE4]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-[10px] font-black text-white">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-2.5 text-[11px] leading-5 text-[#1D4ED8] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <div className="mb-1 flex items-center gap-1.5 font-black">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  SmartScreen
                </div>
                التطبيق مش موقّع بشهادة Code Signing — اضغط «More info» ثم «Run anyway».
              </div>
            </div>
          </section>

          {/* Web fallback */}
          <section className="mt-8">
            <div className="rounded-[24px] border border-blue-100 bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md dark:border-white/10 dark:bg-white/[0.05] sm:p-8">
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-start">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 ring-1 ring-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:ring-blue-400/25">
                  <Globe className="h-7 w-7 text-[#2563EB] dark:text-[#60A5FA]" />
                </span>
                <div className="flex-1">
                  <h2 className="text-lg font-black text-[#0B1F4B] dark:text-[#F1F5FF]">نسخة الويب — جرّب فوراً</h2>
                  <p className="mt-1 text-sm leading-6 text-[#94a3b8] dark:text-[#cbd5e1]">
                    نفس تطبيق الشات بيشتغل في المتصفح على أي جهاز — مفيدة للتجربة السريعة.
                  </p>
                </div>
                <a
                  href={CHAT_WEB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="group/btn inline-flex shrink-0 items-center gap-2 rounded-full border border-blue-300 bg-white px-6 py-3 text-sm font-black text-[#2563EB] transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(37,99,235,0.2)] dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300"
                >
                  افتح نسخة الويب
                  <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:-translate-x-0.5" />
                </a>
              </div>
            </div>
          </section>

          <section className="mt-8 rounded-[24px] border border-blue-100 bg-gradient-to-l from-blue-50 to-indigo-50 p-6 text-center dark:border-blue-400/25 dark:from-blue-500/10 dark:to-indigo-500/10 sm:p-8">
            <p className="text-base font-bold leading-8 text-[#1D4ED8] dark:text-blue-200">
              سجّل بنفس إيميل جوجل اللي بتستخدمه في المنصة، وهتلاقي جروب دفعتك
              وحسابك جاهزين تلقائياً.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/community"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-5 py-2.5 text-sm font-black text-white shadow-[0_10px_24px_rgba(37,99,235,0.4)]"
              >
                <Smartphone className="h-4 w-4" />
                حمّل الناظر شات
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-full border border-blue-300 bg-white px-5 py-2.5 text-sm font-black text-[#2563EB] dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300"
              >
                ارجع للمنصة
              </Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
