import { XCircle } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";

export function QuizLoadingScreen() {
  const { language } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center p-12 space-y-4">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 border-4 border-slate-700 rounded-full"></div>
        <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
      </div>
      <p className="text-zinc-400 dark:text-muted-foreground animate-pulse font-medium">
        {language === "ar" ? "بنجهّز الاختبار..." : "Preparing quiz..."}
      </p>
    </div>
  );
}

export function QuizAttemptBlockedScreen({
  maxAttempts,
  attemptsUsed,
  onClose,
}: {
  maxAttempts: number;
  attemptsUsed: number;
  onClose?: () => void;
}) {
  const { language } = useLanguage();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900/95 border border-slate-700/60 rounded-2xl shadow-2xl dark:shadow-none backdrop-blur-md p-10 text-center max-w-lg w-full animate-in fade-in zoom-in duration-500">
        {/* Icon */}
        <div className="w-20 h-20 bg-amber-500/10 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-amber-400 dark:text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-black text-zinc-50 dark:text-slate-200 mb-3">
          {language === "ar" ? "تم الوصول إلى الحد الأقصى للمحاولات!" : "Attempt Limit Reached!"}
        </h2>

        {/* Message */}
        <p className="text-zinc-400 dark:text-muted-foreground mb-4 max-w-sm mx-auto leading-relaxed">
          {language === "ar" ? "لقد استخدمت كل المحاولات المسموحة" : "You have used all"} <span className="font-bold text-amber-400 dark:text-amber-300">{maxAttempts}</span> {language === "ar" ? "لالاختبار ده." : `allowed attempt${maxAttempts !== 1 ? 's' : ''} for this quiz.`}
        </p>
        <p className="text-zinc-500 dark:text-muted-foreground text-sm mb-3">
          {language === "ar" ? "كلم مدرّسك لو فاكر إن ده غلط." : "Please contact your instructor if you believe this is an error."}
        </p>

        {/* Attempts Counter */}
        <div className="inline-flex items-center gap-3 px-5 py-2.5 bg-slate-800/60 rounded-xl border border-slate-700/50 mb-8">
          <span className="text-xs text-zinc-500 dark:text-muted-foreground uppercase tracking-wider font-medium">{language === "ar" ? "المحاولات" : "Attempts"}</span>
          <span className="text-sm font-bold text-zinc-300 dark:text-slate-200">{attemptsUsed}</span>
          <span className="text-zinc-600 dark:text-muted-foreground">/</span>
          <span className="text-sm font-bold text-zinc-300 dark:text-slate-200">{maxAttempts}</span>
        </div>

        {/* Back Button */}
        <div>
          <button
            onClick={onClose}
            className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-semibold hover:from-indigo-500 hover:to-violet-500 transition-all shadow-lg dark:shadow-none shadow-indigo-600/25 active:scale-[0.98]"
          >
            {language === "ar" ? "ارجع لـ الكورس" : "Go Back to Course"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function QuizLoadErrorScreen({
  loadError,
  onRetry,
}: {
  loadError: string | null;
  onRetry: () => void;
}) {
  const { language } = useLanguage();
  return (
    <div className="text-center p-12 bg-rose-950/20 rounded-2xl border border-rose-500/30">
      <XCircle className="w-12 h-12 text-rose-400 dark:text-rose-300 mx-auto mb-4" />
      <h3 className="text-xl font-bold text-rose-200 dark:text-rose-300 mb-2">
        {language === "ar" ? "معرفناش نحمّل الاختبار" : "Failed to Load Quiz"}
      </h3>
      <p className="text-rose-300/70 dark:text-rose-300/70 mb-6">
        {loadError ? (language === "ar" ? `السبب: ${loadError}` : `Reason: ${loadError}`) : (language === "ar" ? 'حصلت مشكلة أثناء تحميل الاختبار. جرّب مرة أخرى.' : 'An error occurred while loading the quiz. Please try again.')}
      </p>
      <button
        onClick={onRetry}
        className="px-6 py-2 bg-rose-600 text-white rounded-xl hover:bg-rose-500 transition-all active:scale-95"
      >
        {language === "ar" ? "جرّب تاني" : "Try Again"}
      </button>
    </div>
  );
}
