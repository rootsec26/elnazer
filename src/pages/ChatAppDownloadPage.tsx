import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Globe,
  Home,
  MessageCircle,
  Send,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { HeroBackdrop } from "../components/home/HeroBackdrop";

const CHAT_APK_URL = "/downloads/al-nazir-chat.apk";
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

export default function ChatAppDownloadPage() {
  const [apkSize, setApkSize] = useState<string | null>(null);
  const [apkError, setApkError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [detectedOS, setDetectedOS] = useState<"android" | "other">("other");

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    setDetectedOS(ua.includes("android") ? "android" : "other");
  }, []);

  useEffect(() => {
    let active = true;
    fetch(CHAT_APK_URL, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          if (active) setApkError(true);
          return;
        }
        const length = response.headers.get("content-length");
        if (active && length) setApkSize(formatBytes(Number(length)));
      })
      .catch(() => {
        if (active) setApkError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div dir="rtl" lang="ar" className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#F5F8FF] to-white text-[#0B1F4B] dark:from-[#131c2e] dark:to-[#090d16] dark:text-[#F1F5FF]">
      <HeroBackdrop />
      <div className="relative z-10">
        <header className="border-b border-blue-100/60 bg-white/70 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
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

        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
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
              موبايل مستقل خفيف — نفس الحساب ونفس الجروبات.
            </p>
          </section>

          {/* Android card */}
          <section className="mt-10">
            <div className={`rounded-[24px] border bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 dark:bg-white/[0.05] sm:p-8 ${detectedOS === "android" ? "border-blue-300 ring-2 ring-blue-400/50 dark:border-blue-400/50 dark:ring-blue-400/30" : "border-blue-100 dark:border-white/10"}`}>
              <div className="mb-5 flex items-center gap-4">
                <img
                  src="/chat/icons/icon-192x192.png"
                  alt="الناظر شات"
                  className="h-16 w-16 rounded-2xl bg-white dark:bg-[#131c2e] object-contain p-1.5 shadow-[0_8px_18px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:ring-blue-400/25"
                />
                <div>
                  <h2 className="text-xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">الناظر شات</h2>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الإصدار {APP_VERSION}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                      الحجم {apkSize ?? "..."}
                    </span>
                    {detectedOS === "android" && (
                      <span className="rounded-full bg-blue-500 px-2 py-1 text-white">مناسب لجهازك</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {features.map(({ icon: Icon, text }) => (
                  <div
                    key={text}
                    className="flex items-center gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-sm font-bold text-[#1D4ED8] dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-200"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {text}
                  </div>
                ))}
              </div>

              <a
                href={CHAT_APK_URL}
                download="Al-Nazir-Chat.apk"
                onClick={() => {
                  setStarting(true);
                  window.setTimeout(() => setStarting(false), 4000);
                }}
                className="group/btn mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-4 text-lg font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(37,99,235,0.55)] dark:shadow-[0_12px_28px_rgba(37,99,235,0.25)] dark:hover:shadow-[0_18px_38px_rgba(37,99,235,0.35)] active:scale-95"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#131c2e] shadow-inner">
                  <Download className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA] transition-transform duration-300 group-hover/btn:-translate-y-0.5" />
                </span>
                {starting ? "جاري بدء التحميل..." : "حمّل تطبيق الناظر شات لأندرويد"}
              </a>
              <p className="mt-3 text-center text-xs text-[#94a3b8] dark:text-[#cbd5e1]">
                {apkError
                  ? "تعذّر الوصول إلى ملف التحميل حالياً. حاول مرة أخرى لاحقاً أو حدّث الصفحة."
                  : "سيتم تنزيل Al-Nazir-Chat.apk مباشرة من الموقع."}
              </p>

              <ol className="mt-6 space-y-2">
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
                التطبيق لسه مش منشور على Google Play، فممكن يظهر تحذير Play Protect.
                اختر «تثبيت على أي حال» بعد التأكد إنك حمّلت الملف من هذا الموقع.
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
                    نفس تطبيق الشات بيشتغل في المتصفح على أي جهاز — مفيدة على الكمبيوتر
                    لحد ما نوفر نسخة Desktop.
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
