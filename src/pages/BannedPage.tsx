import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, LogOut, MessageCircle, Send, CheckCircle, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
import { getDateLocale } from '../lib/formatDate';

export function BannedPage() {
  const { language, t, dir } = useLanguage();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [appealText, setAppealText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [existingAppeal, setExistingAppeal] = useState<{ status: string; created_at: string } | null>(null);
  const [checkingAppeal, setCheckingAppeal] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    checkExistingAppeal();
  }, [user, navigate]);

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
      toast.success(language === "ar" ? 'تم إرسال التماسك بنجاح' : 'Your appeal has been submitted successfully');
      setExistingAppeal({ status: 'pending', created_at: new Date().toISOString() });
      setAppealText('');
    } catch (err: any) {
      toast.error(err.message || (language === "ar" ? 'فشل إرسال التماسك' : 'Failed to submit appeal'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  };

  const whatsappMido = 'https://wa.me/201003157008';
  const whatsappNada = 'https://wa.me/201095071752';

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0a0a] via-[#111111] to-[#0a0a0a] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-[#111111] border border-red-500/20 rounded-3xl p-8 shadow-[0_32px_64px_rgba(0,0,0,0.5)] text-center">
          <div className="w-20 h-20 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-6">
            <Ban className="w-10 h-10 text-red-500" />
          </div>

          <h1 className="text-2xl font-bold text-white mb-3">
            {language === "ar" ? 'الحساب محظور' : 'Account Suspended'}
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed mb-8">
            {language === "ar" ? 'تم تقييد حسابك بسبب انتهاك شروط المنصة.' : 'Your account has been restricted due to violation of platform terms.'}
            <br />
            <span className="text-gray-500 text-xs mt-2 block">
              {language === "ar" ? 'يمكنك إرسال التماس أدناه لطلب استعادة الحساب.' : 'You may submit an appeal below to request reinstatement.'}
            </span>
          </p>

          {checkingAppeal ? (
            <div className="flex items-center justify-center py-4">
              <Clock className="w-5 h-5 animate-spin text-gray-500" />
            </div>
          ) : existingAppeal ? (
            <div className="space-y-4 mb-8">
              <div className={`p-4 rounded-xl border ${
                existingAppeal.status === 'pending'
                  ? 'bg-yellow-500/10 border-yellow-500/30'
                  : existingAppeal.status === 'approved'
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-red-500/10 border-red-500/30'
              }`}>
                <div className="flex items-center gap-3 mb-2">
                  {existingAppeal.status === 'pending' ? (
                    <Clock className="w-5 h-5 text-yellow-400" />
                  ) : existingAppeal.status === 'approved' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Ban className="w-5 h-5 text-red-400" />
                  )}
                  <span className={`text-sm font-semibold ${
                    existingAppeal.status === 'pending'
                      ? 'text-yellow-300'
                      : existingAppeal.status === 'approved'
                      ? 'text-emerald-300'
                      : 'text-red-300'
                  }`}>
                    {existingAppeal.status === 'pending'
                      ? language === "ar" ? 'التماس قيد المراجعة' : 'Appeal Under Review'
                      : existingAppeal.status === 'approved'
                      ? language === "ar" ? 'تم قبول التماسك' : 'Appeal Approved'
                      : language === "ar" ? 'تم رفض التماسك' : 'Appeal Rejected'}
                  </span>
                </div>
                <p className="text-xs text-gray-400">
                  {language === "ar" ? 'تم إرسال التماسك وهو قيد المراجعة حالياً بواسطة الإدارة. سيتم إشعارك فور اتخاذ القرار.' : 'Your appeal has been submitted and is currently under review by Admin. You will be notified once a decision is made.'}
                </p>
                <p className="text-[10px] text-gray-500 mt-2">
                  {language === "ar" ? 'تم الإرسال:' : 'Submitted:'} {new Date(existingAppeal.created_at).toLocaleDateString(getDateLocale(language), {
                    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 mb-8">
              <textarea
                value={appealText}
                onChange={(e) => setAppealText(e.target.value)}
                placeholder={language === "ar" ? 'اكتب التماسك موضحاً لماذا تعتقد أنه يجب استعادة حسابك...' : "Write your appeal explaining why you believe your account should be reinstated..."}
                rows={4}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 text-sm resize-none transition-all"
              />
              <button
                onClick={handleSubmitAppeal}
                disabled={!appealText.trim() || submitting}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold transition-all"
              >
                <Send className="w-4 h-4" />
                {submitting ? (language === "ar" ? 'جاري الإرسال...' : 'Submitting...') : (language === "ar" ? 'إرسال التماس' : 'Submit Appeal')}
              </button>
            </div>
          )}

          <div className="h-px bg-gradient-to-r from-transparent via-red-500/20 to-transparent mb-8" />

          <div className="space-y-4 mb-8">
            <p className="text-sm text-gray-400 font-medium">
              {language === "ar" ? 'تواصل مع الدعم الفني' : 'Contact Support'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <a
                href={whatsappMido}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] hover:bg-[#25D366]/20 hover:border-[#25D366]/50 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                {language === "ar" ? 'تواصل مع الأستاذ ميدو' : 'Contact Mr. Mido'}
              </a>
              <a
                href={whatsappNada}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] hover:bg-[#25D366]/20 hover:border-[#25D366]/50 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                {language === "ar" ? 'تواصل مع الأستاذة ندى' : 'Contact Ms. Nada'}
              </a>
            </div>
          </div>

          <div className="h-px bg-gradient-to-r from-transparent via-gray-700 to-transparent mb-8" />

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 hover:border-red-500/50 transition-all font-semibold"
          >
            <LogOut className="w-5 h-5" />
            {language === "ar" ? 'تسجيل الخروج' : 'Logout'}
          </button>
        </div>
        <p className="text-center text-xs text-gray-600 mt-6">
          {language === "ar" ? 'شروط وأحكام المنصة سارية' : 'Platform Terms & Conditions apply'}
        </p>
      </div>
    </div>
  );
}
