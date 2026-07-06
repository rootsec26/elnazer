import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, LogOut, MessageCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function BannedPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  // If no user is logged in, redirect to login
  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
    }
  }, [user, navigate]);

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  };

  // WhatsApp contact links
  const whatsappMido = 'https://wa.me/201003157008';
  const whatsappNada = 'https://wa.me/201095071752';

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0a0a] via-[#111111] to-[#0a0a0a] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Main Card */}
        <div className="bg-[#111111] border border-red-500/20 rounded-3xl p-8 shadow-[0_32px_64px_rgba(0,0,0,0.5)] text-center">
          {/* Icon */}
          <div className="w-20 h-20 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-6">
            <Ban className="w-10 h-10 text-red-500" />
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-white mb-3">
            Account Suspended
          </h1>

          {/* Explanation */}
          <p className="text-gray-400 text-sm leading-relaxed mb-8">
            Your account has been restricted due to violation of platform terms.
            <br />
            <span className="text-gray-500 text-xs mt-2 block">
              If you believe this is a mistake, please contact our support team.
            </span>
          </p>

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-red-500/20 to-transparent mb-8" />

          {/* Contact Section */}
          <div className="space-y-4 mb-8">
            <p className="text-sm text-gray-400 font-medium">
              Contact Support
            </p>

            <div className="grid grid-cols-2 gap-3">
              <a
                href={whatsappMido}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] hover:bg-[#25D366]/20 hover:border-[#25D366]/50 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                Contact Mr. Mido
              </a>

              <a
                href={whatsappNada}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] hover:bg-[#25D366]/20 hover:border-[#25D366]/50 transition-all text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                Contact Ms. Nada
              </a>
            </div>
          </div>

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-gray-700 to-transparent mb-8" />

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 hover:border-red-500/50 transition-all font-semibold"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>

        {/* Footer text */}
        <p className="text-center text-xs text-gray-600 mt-6">
          Platform Terms & Conditions apply
        </p>
      </div>
    </div>
  );
}
