import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, LogOut, MessageCircle, Send, CheckCircle, Clock, ShieldAlert, CalendarClock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
import { getDateLocale } from '../lib/formatDate';
import { SUPPORT_CONTACTS } from '../config/supportContacts';

interface OwnBan {
  id: string;
  ban_reason: string;
  ban_type: string;
  ban_expires_at: string | null;
  expires_at: string | null;
  banned_at: string;
  is_active: boolean;
}

export function BannedPage() {
  const { language } = useLanguage();
  const ar = language === 'ar';
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [appealText, setAppealText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [existingAppeal, setExistingAppeal] = useState<{ status: string; created_at: string } | null>(null);
  const [checkingAppeal, setCheckingAppeal] = useState(true);
  const [ban, setBan] = useState<OwnBan | null>(null);
  const [loadingBan, setLoadingBan] = useState(true);

  const expiry = ban ? (ban.expires_at || ban.ban_expires_at) : null;
  const isPermanent = !!ban && !expiry;
  const daysRemaining = expiry
    ? Math.max(0, Math.ceil((new Date(expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const loadBan = useCallback(async () => {
    if (!user) return;
    setLoadingBan(true);
    try {
      const { data } = await supabase
        .from('student_bans')
        .select('id, ban_reason, ban_type, ban_expires_at, expires_at, banned_at, is_active')
        .eq('student_id', user.id)
        .order('banned_at', { ascending: false })
        .limit(1);
      const row = data?.[0] as OwnBan | undefined;
      const exp = row ? (row.expires_at || row.ban_expires_at) : null;
      const stillActive = !!row && row.is_active && (!exp || new Date(exp).getTime() > Date.now());
      setBan(stillActive ? row! : null);
    } catch {
      setBan(null);
    } finally {
      setLoadingBan(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    loadBan();
    checkExistingAppeal();
  }, [user, navigate, loadBan]);

  const checkExistingAppeal = async () => {
    if (!user) return;
    setCheckingAppeal(true);
    try {
      const { data } = await supabase
        .from('appeals')
        .select('status, created_at')
        .eq('user_id', user.id)
        .eq('appeal_type', 'ban')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      if (data) setExistingAppeal(data);
    } catch {
      // No existing appeal or error
    } finally {
      setCheckingAppeal(false);
    }
  };

  const handleSubmitAppeal = async () => {
    if (!user || !appealText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from('appeals').insert({
        user_id: user.id,
        reason: appealText.trim(),
        status: 'pending',
        appeal_type: 'ban',
        created_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success(ar ? 'اتبعت التظلّم بنجاح' : 'Your appeal has been submitted successfully');
      setExistingAppeal({ status: 'pending', created_at: new Date().toISOString() });
      setAppealText('');
    } catch (err: any) {
      if (err?.code === '23505') {
        toast.error(ar ? 'عندك تظلّم بيتراجع بالفعل' : 'You already have an appeal under review');
      } else {
        toast.error(ar ? 'معرفناش نبعت التظلّم، جرّب تاني' : 'Could not submit appeal, please try again');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const whatsappMido = SUPPORT_CONTACTS.mido.whatsappUrl;
  const whatsappNada = SUPPORT_CONTACTS.nada.whatsappUrl;

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-[#FFF9EC] to-amber-50 dark:from-[#171310] dark:via-[#241d17] dark:to-[#171310] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-card border border-amber-200 dark:border-amber-500/30 rounded-3xl p-8 shadow-[0_24px_60px_-20px_rgba(217,119,6,0.25)] text-center">
          <div className="w-20 h-20 rounded-2xl bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center mx-auto mb-6">
            <Ban className="w-10 h-10 text-amber-600 dark:text-amber-400" />
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-foreground mb-2">
            {ar ? 'الحساب متقفل' : 'Account Suspended'}
          </h1>

          <p className="text-muted-foreground text-sm leading-relaxed mb-6">
            {ar
              ? 'حسابك اتقفل بسبب مخالفة شروط المنصة. مش هتقدر توصل للدروس أو الاختبارات غير لما الحظر يتشال.'
              : 'Your account has been restricted for violating the platform terms. You cannot access lessons or quizzes until the ban is lifted.'}
          </p>

          {/* Ban details */}
          {loadingBan ? (
            <div className="flex items-center justify-center py-4 mb-6">
              <Clock className="w-5 h-5 animate-spin text-amber-500 dark:text-amber-400" />
            </div>
          ) : ban ? (
            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-4 mb-6 text-start space-y-3">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
                <ShieldAlert className="w-4 h-4" />
                {ar ? 'تفاصيل الحظر' : 'Ban Details'}
              </div>
              {ban.ban_reason && (
                <p className="text-sm text-slate-700 dark:text-muted-foreground leading-relaxed">{ban.ban_reason}</p>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{ar ? 'نوع الحظر' : 'Ban type'}</span>
                <span className="font-medium text-slate-800 dark:text-foreground">
                  {ban.ban_type === 'manual'
                    ? (ar ? 'يدوي (الإدارة)' : 'Manual (Admin)')
                    : ban.ban_type.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{ar ? 'الحالة' : 'Status'}</span>
                {isPermanent ? (
                  <span className="font-bold text-red-600 dark:text-red-400">{ar ? 'حظر نهائي' : 'Permanent'}</span>
                ) : (
                  <span className="font-bold text-amber-700 dark:text-amber-400">
                    {daysRemaining} {ar ? 'يوم فاضل' : daysRemaining === 1 ? 'day left' : 'days left'}
                  </span>
                )}
              </div>
              {expiry && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{ar ? 'بينتهي في' : 'Ends on'}</span>
                  <span className="font-medium text-slate-800 dark:text-foreground flex items-center gap-1">
                    <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    {new Date(expiry).toLocaleDateString(getDateLocale(language), {
                      year: 'numeric', month: 'long', day: 'numeric',
                    })}
                  </span>
                </div>
              )}
            </div>
          ) : null}

          {/* Appeal */}
          {checkingAppeal ? (
            <div className="flex items-center justify-center py-4 mb-6">
              <Clock className="w-5 h-5 animate-spin text-slate-400 dark:text-muted-foreground" />
            </div>
          ) : existingAppeal ? (
            <div className={`p-4 rounded-xl border mb-6 ${
              existingAppeal.status === 'pending'
                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
                : existingAppeal.status === 'approved'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                {existingAppeal.status === 'pending' ? (
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                ) : existingAppeal.status === 'approved' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Ban className="w-4 h-4 text-red-600 dark:text-red-400" />
                )}
                <span className={`text-sm font-semibold ${
                  existingAppeal.status === 'pending'
                    ? 'text-amber-800 dark:text-amber-300'
                    : existingAppeal.status === 'approved'
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-red-800 dark:text-red-300'
                }`}>
                  {existingAppeal.status === 'pending'
                    ? (ar ? 'اتبعت التظلّم وهو بيتراجع' : 'Appeal submitted — under review')
                    : existingAppeal.status === 'approved'
                    ? (ar ? 'تم قبول التظلّم' : 'Appeal Approved')
                    : (ar ? 'تم رفض التظلّم' : 'Appeal Rejected')}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {ar
                  ? 'اتبعت التظلّم وهو بيتراجع دلوقتي عند الإدارة.'
                  : 'Your appeal has been submitted and is currently under review by the admin.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 mb-6 text-start">
              <textarea
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder={ar ? 'اكتب التظلّم ووضّح ليه تحب ترجعلك حسابك...' : 'Write your appeal explaining why your account should be reinstated...'}
                rows={4}
                className="w-full px-4 py-3 rounded-xl bg-amber-50/60 dark:bg-amber-500/60 border border-amber-200 dark:border-amber-500/30 text-slate-800 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-amber-400 text-sm resize-none transition-all"
              />
              <button
                onClick={handleSubmitAppeal}
                disabled={!appealText.trim() || submitting}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold transition-all"
              >
                <Send className="w-4 h-4" />
                {submitting ? (ar ? 'بنرسل...' : 'Submitting...') : (ar ? 'ابعت تظلّم' : 'Submit Appeal')}
              </button>
            </div>
          )}

          {/* Support */}
          <div className="pt-5 border-t border-border mb-6">
            <p className="text-sm text-muted-foreground font-medium mb-3">
              {ar ? 'كلّم الدعم الفني' : 'Contact Support'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <a
                href={whatsappMido}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#128C4B] hover:bg-[#25D366]/20 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                {ar ? 'مستر ميدو' : 'Mr. Mido'}
              </a>
              <a
                href={whatsappNada}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#128C4B] hover:bg-[#25D366]/20 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                {ar ? 'الميس ندى' : 'Ms. Nada'}
              </a>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-600/10 border border-amber-600/30 text-amber-800 dark:text-amber-300 hover:bg-amber-600/20 transition-all font-semibold"
          >
            <LogOut className="w-5 h-5" />
            {ar ? 'تسجيل الخروج' : 'Logout'}
          </button>
        </div>
        <p className="text-center text-xs text-slate-400 dark:text-muted-foreground mt-6">
          {ar ? 'شروط المنصة شغالة' : 'Platform Terms & Conditions apply'}
        </p>
      </div>
    </div>
  );
}
