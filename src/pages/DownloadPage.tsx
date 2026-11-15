import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Home,
  Plus,
  Share2,
  Smartphone,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { PwaInstallButton } from "../components/PwaInstallButton";
import { HeroBackdrop } from "../components/home/HeroBackdrop";

const APK_URL = "/downloads/al-nazir.apk";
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

const iphoneSteps = [
  "افتح الموقع في Safari (مش Chrome).",
  "اضغط زر المشاركة Share من أسفل Safari.",
  "اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».",
  "افتح التطبيق من الشاشة الرئيسية.",
];

export default function DownloadPage() {
  const [apkSize, setApkSize] = useState<string | null>(null);
  const [apkBytes, setApkBytes] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch(APK_URL, { method: "HEAD", cache: "no-store" })
      .then((response) => {
        const length = response.headers.get("content-length");
        if (!active || !length) return;
        const bytes = Number(length);
        setApkBytes(bytes);
        setApkSize(formatBytes(bytes));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isPlaceholder = apkBytes !== null && apkBytes < 1024 * 1024;

  return (
    <div dir="rtl" lang="ar" className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#F5F8FF] to-white text-[#0B1F4B] dark:from-[#0B1530] dark:to-[#050B1A] dark:text-[#F1F5FF]">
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
          <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm font-bold text-[#2563EB] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <Smartphone className="h-4 w-4" />
                نسخة أندرويد الرسمية
              </p>
              <h1 className="text-4xl font-black leading-tight text-[#0B1F4B] dark:text-[#F1F5FF] sm:text-5xl">
                حمّل تطبيق الناظر على <span className="text-[#2563EB] dark:text-[#60A5FA]">موبايلك</span>
              </h1>
              <p className="mt-4 max-w-2xl text-lg leading-8 text-[#6B7A99] dark:text-[#9AA8C7]">
                تطبيق TWA خفيف يفتح نفس المنصة داخل أندرويد، وتسجيل الدخول بحساب
                Google يتم داخل التطبيق ويرجع لك تلقائياً بعد الانتهاء.
              </p>

              <div className="mt-8 rounded-[24px] border border-blue-100 bg-white/75 p-5 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_44px_rgba(37,99,235,0.16)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_20px_44px_rgba(37,99,235,0.25)]">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <img
                    src="/images/al-nazir-logo.png"
                    alt="Al-Nazir"
                    className="h-24 w-24 rounded-3xl bg-white dark:bg-[#0B1530] object-contain p-2 shadow-[0_10px_24px_rgba(37,99,235,0.15)] ring-1 ring-blue-100 dark:ring-blue-400/25"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-2xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">Al-Nazir | منصة الناظر</h2>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                        الإصدار {APP_VERSION}
                      </span>
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-[#0B1F4B] ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-400/25">
                        الحجم {apkSize ?? "..."}
                      </span>
                      {isPlaceholder && (
                        <span className="rounded-full bg-blue-100 px-3 py-1 text-[#1D4ED8] ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-400/30">
                          ملف تجريبي
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <a
                  href={APK_URL}
                  download="al-nazir.apk"
                  className="group/btn mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-4 text-lg font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(37,99,235,0.55)] dark:shadow-[0_12px_28px_rgba(37,99,235,0.25)] dark:hover:shadow-[0_18px_38px_rgba(37,99,235,0.35)] active:scale-95"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#0B1530] shadow-inner">
                    <Download className="h-5 w-5 text-[#2563EB] dark:text-[#60A5FA] transition-transform duration-300 group-hover/btn:-translate-y-0.5" />
                  </span>
                  حمّل التطبيق للأندرويد
                </a>
                <p className="mt-3 text-center text-xs text-[#6B7A99] dark:text-[#9AA8C7]">
                  {isPlaceholder
                    ? "الملف الحالي placeholder وسيتم استبداله بإصدار APK النهائي."
                    : "سيتم تنزيل al-nazir.apk مباشرة من الموقع."}
                </p>
              </div>
            </div>

            <div className="rounded-[24px] border border-blue-100 bg-white/75 p-6 shadow-[0_14px_34px_rgba(37,99,235,0.10)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_44px_rgba(37,99,235,0.16)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_20px_44px_rgba(37,99,235,0.25)]">
              <h2 className="text-2xl font-black text-[#0B1F4B] dark:text-[#F1F5FF]">خطوات التثبيت على أندرويد</h2>
              <ol className="mt-5 space-y-4">
                {androidSteps.map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] text-sm font-black text-white shadow-[0_6px_14px_rgba(37,99,235,0.35)]">
                      {index + 1}
                    </span>
                    <p className="pt-1 text-sm leading-6 text-[#3D4A6B] dark:text-[#C4CFE4]">{step}</p>
                  </li>
                ))}
              </ol>

              <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-[#1D4ED8] dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                <div className="mb-2 flex items-center gap-2 font-black">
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
                  <p className="text-sm text-[#6B7A99] dark:text-[#9AA8C7]">من خلال Safari وإضافة الموقع للشاشة الرئيسية</p>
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
                  <p className="text-sm text-[#6B7A99] dark:text-[#9AA8C7]">لو متصفحك يدعم التثبيت، استخدم الزر ده</p>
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
