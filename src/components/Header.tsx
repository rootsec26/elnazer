import React, { useState, useCallback } from 'react';
import { createPortal } from "react-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { BookOpen } from "lucide-react";
import PlatformQRCodeModal from "../components/PlatformQRCodeModal";
import { NotificationBell } from "./NotificationBell";
import { useBanRestriction } from "./BanAllowlistGuard";
import { 
  Globe, 
  QrCode, 
  User, 
  LogOut, 
  ShieldAlert, 
  Trophy,
  Menu,
  X
} from "lucide-react";

interface NavbarProps {
  // Pass your existing props here if needed
}

export const Header: React.FC<NavbarProps> = () => {
  const { user, isAdmin, adminRole, signOut } = useAuth();
  const { isBanned } = useBanRestriction();
  const accountRestricted = !!user && isBanned;
  const { language, dir, toggleLanguage, t, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  // Bind language toggle to context
  const handleLanguageToggle = useCallback(() => {
    const newLang = language === "en" ? "ar" : "en";
    setLanguage(newLang);
    document.documentElement.dir = newLang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = newLang;
  }, [language, setLanguage]);

  // Detect active tab based on current pathname
  const isActiveTab = (path: string) => location.pathname === path || (path === "/" && location.pathname === "/");

  return (
    <header 
      className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-md border-b border-slate-100 shadow-sm" 
      dir={dir}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        
        {/* BRAND LOGO */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-900 shadow-md">
            <BookOpen className="w-6 h-6"/>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-slate-900">
              {t("brandName")}
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {t("brandTagline")}
            </span>
          </div>
        </div>

        {/* MAIN NAV LINKS (Desktop) */}
        <nav className="hidden xl:flex items-center gap-1 bg-slate-50 border border-slate-200/80 p-1.5 rounded-2xl">
          <Link to="/" className={isActiveTab("/") ? "px-3 py-1.5 text-xs font-bold rounded-xl bg-white text-slate-900 shadow-sm" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"}>
            {t("nav.home")}
          </Link>
          {!accountRestricted && (
            <>
          <Link to="/news" className={isActiveTab("/news") ? "px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"}>
            {t("nav.news")}
          </Link>
          <Link to="/subjects" className={isActiveTab("/subjects") ? "px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"}>
            {t("nav.subjects")}
          </Link>
          <Link to="/courses" className={isActiveTab("/courses") ? "px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"}>
            {t("nav.courses")}
          </Link>
          <Link to="/quizzes" className={isActiveTab("/quizzes") ? "px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"}>
            {t("nav.quizzes")}
          </Link>
          <Link to="/monthly-leaderboard" className={isActiveTab("/monthly-leaderboard") ? "px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm flex items-center gap-1" : "px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center gap-1"}>
            <Trophy className="w-3.5 h-3.5 text-amber-500"/>
            {t("nav.leaderboard")}
          </Link>
            </>
          )}
        </nav>

        {/* ACTION BADGES & USER CONTROLS (lg+) */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {/* Summaries link - visible to all (hidden for restricted accounts) */}
          {!accountRestricted && (
            <Link to="/summaries" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-xs font-bold hover:bg-amber-100 transition">
              <span className="underline underline-offset-2">{t("nav.summaries")}</span>
            </Link>
          )}

          {/* Language toggle - visible to all */}
          <button 
            onClick={handleLanguageToggle} 
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-extrabold hover:bg-indigo-100 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5"/>
            <span>{language === "en" ? "EN" : "عربي"}</span>
          </button>

          {user ? (
            <>
              {accountRestricted ? (
                <>
                  <Link
                    to="/banned"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 transition"
                  >
                    <ShieldAlert className="w-3.5 h-3.5"/>
                    <span>{language === "ar" ? "حسابك مقيّد" : "Account restricted"}</span>
                  </Link>
                  <button onClick={signOut} className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition" title={language === "ar" ? "تسجيل الخروج" : "Logout"}>
                    <LogOut className="w-4 h-4"/>
                  </button>
                </>
              ) : (
                <>
              {/* QR CODE MODAL TRIGGER */}
              <button className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition" onClick={() => setIsQrModalOpen(true)}>
                <QrCode className="w-4 h-4"/>
              </button>

              {/* NOTIFICATIONS DROPDOWN */}
              <NotificationBell onNavigate={(page, id) => navigate(id ? `/${page}/${id}` : `/${page}`)} />

              <Link to="/mistakes" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 transition">
                <ShieldAlert className="w-3.5 h-3.5"/>
                <span className="underline underline-offset-2">{t("nav.mistakes")}</span>
              </Link>

              <Link to="/profile" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200 transition">
                <User className="w-3.5 h-3.5"/>
                <span className="underline underline-offset-2">{t("nav.profile")}</span>
              </Link>

              {/* Admin Panel Button - Show if user is admin */}
              {(adminRole === 'super_admin' || adminRole === 'admin' || isAdmin) && (
                <Link to="/admin" className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-all shadow-sm">
                  <ShieldAlert className="w-3.5 h-3.5"/>
                  <span>{language === "ar" ? "الداشبورد" : "Dashboard"}</span>
                </Link>
              )}

              <button onClick={signOut} className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition">
                <LogOut className="w-4 h-4"/>
              </button>
                </>
              )}
            </>
          ) : (
            <>
              <Link to="/login" className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition">
                {t("auth.login")}
              </Link>
              <Link to="/signup" className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition">
                {t("auth.signUp")}
              </Link>
            </>
          )}
        </div>

        {/* MOBILE MENU TOGGLE */}
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6"/> : <Menu className="w-6 h-6"/>}
        </button>
      </div>

      {/* MOBILE DRAWER */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-6 space-y-3">
          <div className="flex flex-col gap-2">
            <Link to="/" className={isActiveTab("/") ? "p-2.5 rounded-xl bg-slate-100 font-bold text-slate-900 text-sm" : "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm"}>
              {t("nav.home")}
            </Link>
            {!accountRestricted && (
              <>
            <Link to="/news" className={isActiveTab("/news") ? "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm" : "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm"}>
              {t("nav.news")}
            </Link>
            <Link to="/courses" className={isActiveTab("/courses") ? "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm" : "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm"}>
              {t("nav.courses")}
            </Link>
            <Link to="/quizzes" className={isActiveTab("/quizzes") ? "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm" : "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm"}>
              {t("nav.quizzes")}
            </Link>
            <Link to="/summaries" className={isActiveTab("/summaries") ? "p-2.5 rounded-xl bg-slate-100 font-bold text-slate-900 text-sm" : "p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm"}>
              {t("nav.summaries")}
            </Link>
              </>
            )}
          </div>

          {user && accountRestricted && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
              <Link to="/banned" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 bg-red-500/10 text-red-700 font-bold rounded-2xl hover:bg-red-500/20 transition-all text-sm">
                <ShieldAlert className="w-5 h-5 text-red-600"/>
                <span>{language === 'ar' ? 'حسابك مقيّد — عرض التفاصيل' : 'Account restricted — view details'}</span>
              </Link>
            </div>
          )}

          {user && !accountRestricted && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
              {(adminRole === 'super_admin' || adminRole === 'admin' || isAdmin) && (
                <Link to="/admin" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 text-amber-700 font-bold rounded-2xl hover:bg-amber-500/20 transition-all text-sm">
                  <ShieldAlert className="w-5 h-5 text-amber-600"/>
                  <span>{language === 'ar' ? 'لوحة التحكم' : 'Dashboard'}</span>
                </Link>
              )}
              <Link to="/profile" className="p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm">
                {t("nav.profile")}
              </Link>
              <Link to="/mistakes" className="p-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-50 text-sm">
                {t("nav.mistakes")}
              </Link>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <button 
              onClick={handleLanguageToggle} 
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold"
            >
              <Globe className="w-4 h-4"/>
              <span>{language === "en" ? "English" : "العربية"}</span>
            </button>

            {!user && (
              <div className="flex items-center gap-2">
                <Link to="/login" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
                  {t("auth.login")}
                </Link>
                <Link to="/signup" className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold">
                  {t("auth.signUp")}
                </Link>
              </div>
            )}

            {user && (
              <button onClick={signOut} className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition">
                <LogOut className="w-4 h-4"/>
              </button>
            )}
          </div>
        </div>
      )}

      {/* QR MODAL PORTALED TO BODY (avoids header backdrop-filter clipping fixed positioning) */}
      {createPortal(
        <PlatformQRCodeModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} />,
        document.body
      )}
    </header>
  );
};