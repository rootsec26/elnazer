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
    <div dir="rtl" lang="ar" className="min-h-screen bg-gradient-to-br from-[#071a33] via-[#0B1F4B] to-[#306699] text-white">
      <header className="border-b border-white/10 bg-black/10 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-lg">
              <Logo size={34} alt="Al-Nazir" />
            </span>
            <span className="text-lg font-black">Al-Nazir | منصة الناظر</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/90 transition-colors hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            الرئيسية
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-4 py-1.5 text-sm font-bold text-amber-200">
              <Smartphone className="h-4 w-4" />
              نسخة أندرويد الرسمية
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">
              حمّل تطبيق الناظر على موبايلك
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-blue-100">
              تطبيق TWA خفيف يفتح نفس المنصة داخل أندرويد، وتسجيل الدخول بحساب
              Google يتم داخل التطبيق ويرجع لك تلقائياً بعد الانتهاء.
            </p>

            <div className="mt-8 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <img
                  src="/images/al-nazir-logo.png"
                  alt="Al-Nazir"
                  className="h-24 w-24 rounded-3xl bg-white/95 object-contain p-2 shadow-xl"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-black">Al-Nazir | منصة الناظر</h2>
                  <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold text-blue-100">
                    <span className="rounded-full bg-white/10 px-3 py-1">الإصدار {APP_VERSION}</span>
                    <span className="rounded-full bg-white/10 px-3 py-1">
                      الحجم {apkSize ?? "..."}
                    </span>
                    {isPlaceholder && (
                      <span className="rounded-full bg-amber-400/20 px-3 py-1 text-amber-200">
                        ملف تجريبي
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <a
                href={APK_URL}
                download="al-nazir.apk"
                className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-amber-400 px-6 py-4 text-lg font-black text-[#0B1F4B] shadow-xl shadow-amber-950/20 transition-all hover:bg-amber-300"
              >
                <Download className="h-6 w-6" />
                حمّل التطبيق للأندرويد
              </a>
              <p className="mt-3 text-center text-xs text-blue-100/80">
                {isPlaceholder
                  ? "الملف الحالي placeholder وسيتم استبداله بإصدار APK النهائي."
                  : "سيتم تنزيل al-nazir.apk مباشرة من الموقع."}
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur">
            <h2 className="text-2xl font-black">خطوات التثبيت على أندرويد</h2>
            <ol className="mt-5 space-y-4">
              {androidSteps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-[#0B1F4B]">
                    {index + 1}
                  </span>
                  <p className="pt-1 text-sm leading-6 text-blue-50">{step}</p>
                </li>
              ))}
            </ol>

            <div className="mt-6 rounded-2xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">
              <div className="mb-2 flex items-center gap-2 font-black">
                <AlertTriangle className="h-4 w-4" />
                ملاحظة مهمة
              </div>
              لو ظهر تحذير من Chrome أو Play Protect لأن التطبيق مش منشور على
              Google Play، هذا متوقع. اختر «تثبيت على أي حال» أو «Install anyway»
              بعد التأكد إنك حمّلت الملف من هذا الموقع.
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <Smartphone className="h-6 w-6 text-amber-300" />
              </span>
              <div>
                <h2 className="text-xl font-black">للآيفون / iPhone</h2>
                <p className="text-sm text-blue-100">من خلال Safari وإضافة الموقع للشاشة الرئيسية</p>
              </div>
            </div>
            <ol className="space-y-3">
              {iphoneSteps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-6 text-blue-50">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-black">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex items-start gap-2 rounded-2xl bg-white/10 p-3 text-xs leading-5 text-blue-100">
              <Share2 className="mt-0.5 h-4 w-4 shrink-0" />
              زر المشاركة في Safari هو أيقونة السهم للأعلى داخل مربع على iPhone.
            </div>
          </div>

          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <Plus className="h-6 w-6 text-amber-300" />
              </span>
              <div>
                <h2 className="text-xl font-black">تثبيت كـ PWA</h2>
                <p className="text-sm text-blue-100">لو متصفحك يدعم التثبيت، استخدم الزر ده</p>
              </div>
            </div>
            <PwaInstallButton />
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-white/10 p-3 text-xs leading-5 text-blue-100">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              تسجيل الدخول بجوجل في التطبيق بيشتغل جوه نفس التطبيق ويرجعك ليه تلقائياً.
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
