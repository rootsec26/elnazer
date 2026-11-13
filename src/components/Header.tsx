import React, { useState, useCallback } from 'react';
import { createPortal } from "react-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useTheme } from "../contexts/ThemeContext";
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
  X,
  Sun,
  Moon,
  Monitor,
  Check
} from "lucide-react";
import AuraMark from "./AuraMark";
import { TeacherHeaderWidget, TeacherHeaderWidgetDrawer } from "./TeacherHeaderWidget";

interface NavbarProps {
  // Pass your existing props here if needed
}

export const Header: React.FC<NavbarProps> = () => {
  const { user, isAdmin, adminRole, signOut } = useAuth();
  const { isBanned } = useBanRestriction();
  const accountRestricted = !!user && isBanned;
  const { language, dir, toggleLanguage, t, setLanguage } = useLanguage();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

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
      className="sticky top-0 z-50 w-full bg-background/90 backdrop-blur-md border-b border-border shadow-sm"
      dir={dir}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        
        {/* BRAND LOGO */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-900 dark:text-foreground shadow-md dark:bg-amber-500">
            <BookOpen className="w-6 h-6"/>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-foreground">
              {t("brandName")}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t("brandTagline")}
            </span>
          </div>
        </div>

        {/* MAIN NAV LINKS (Desktop) */}
        <nav className="hidden xl:flex items-center gap-1 bg-muted border border-border p-1.5 rounded-2xl">
          <Link to="/" className={isActiveTab("/") ? "px-3 py-1.5 text-xs font-bold rounded-xl bg-card text-foreground shadow-sm" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition"}>
            {t("nav.home")}
          </Link>
          {!accountRestricted && (
            <>
          <Link to="/news" className={isActiveTab("/news") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition"}>
            {t("nav.news")}
          </Link>
          <Link to="/subjects" className={isActiveTab("/subjects") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition"}>
            {t("nav.subjects")}
          </Link>
          <Link to="/courses" className={isActiveTab("/courses") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition"}>
            {t("nav.courses")}
          </Link>
          <Link to="/quizzes" className={isActiveTab("/quizzes") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition"}>
            {t("nav.quizzes")}
          </Link>
          <Link to="/aura" className={isActiveTab("/aura") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm flex items-center gap-1" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition flex items-center gap-1"}>
            <AuraMark className="w-3.5 h-3.5" />
            {t("nav.aura")}
          </Link>
          <Link to="/monthly-leaderboard" className={isActiveTab("/monthly-leaderboard") ? "px-3 py-1.5 text-xs font-bold text-muted-foreground shadow-sm flex items-center gap-1" : "px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition flex items-center gap-1"}>
            <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400"/>
            {t("nav.leaderboard")}
          </Link>
            </>
          )}
        </nav>

        {/* ACTION BADGES & USER CONTROLS (lg+) */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {/* Teacher identity widget — collapsed pill, expands on hover */}
          <TeacherHeaderWidget />

          {/* Summaries link - visible to all (hidden for restricted accounts) */}
          {!accountRestricted && (
            <Link to="/summaries" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-500/15 transition dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/20">
              <span className="underline underline-offset-2">{t("nav.summaries")}</span>
            </Link>
          )}

          {/* Language toggle - visible to all */}
          <button
            onClick={handleLanguageToggle}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-xs font-extrabold hover:bg-indigo-100 dark:hover:bg-indigo-500/15 transition cursor-pointer dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-400 dark:hover:bg-indigo-500/20"
          >
            <Globe className="w-3.5 h-3.5"/>
            <span>{language === "en" ? "EN" : "عربي"}</span>
          </button>

          {/* Theme toggle - visible to all */}
          <div className="relative">
            <button
              onClick={() => setIsThemeMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-extrabold hover:bg-amber-100 dark:hover:bg-amber-500/15 transition cursor-pointer dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/20"
              title={language === "ar" ? "المظهر" : "Theme"}
            >
              {resolvedTheme === "dark" ? <Moon className="w-3.5 h-3.5"/> : <Sun className="w-3.5 h-3.5"/>}
            </button>
            {isThemeMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsThemeMenuOpen(false)} />
                <div className="absolute end-0 top-full mt-2 z-50 w-36 rounded-xl border border-border bg-popover shadow-lg overflow-hidden">
                  {([
                    { value: "light", label: language === "ar" ? "فاتح" : "Light", icon: Sun },
                    { value: "dark", label: language === "ar" ? "غامق" : "Dark", icon: Moon },
                    { value: "system", label: language === "ar" ? "تلقائي" : "System", icon: Monitor },
                  ] as const).map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setTheme(opt.value); setIsThemeMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-popover-foreground hover:bg-muted transition"
                    >
                      <opt.icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span className="flex-1 text-start">{opt.label}</span>
                      {theme === opt.value && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {user ? (
            <>
              {accountRestricted ? (
                <>
                  <Link
                    to="/banned"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-bold hover:bg-red-100 dark:hover:bg-red-500/15 transition dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                  >
                    <ShieldAlert className="w-3.5 h-3.5"/>
                    <span>{language === "ar" ? "حسابك مقيّد" : "Account restricted"}</span>
                  </Link>
                  <button onClick={signOut} className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition dark:text-rose-400 dark:hover:bg-rose-500/10" title={language === "ar" ? "تسجيل الخروج" : "Logout"}>
                    <LogOut className="w-4 h-4"/>
                  </button>
                </>
              ) : (
                <>
              {/* QR CODE MODAL TRIGGER */}
              <button className="p-2 rounded-xl border border-border text-muted-foreground hover:bg-muted transition" onClick={() => setIsQrModalOpen(true)}>
                <QrCode className="w-4 h-4"/>
              </button>

              {/* NOTIFICATIONS DROPDOWN */}
              <NotificationBell onNavigate={(page, id) => navigate(id ? `/${page}/${id}` : `/${page}`)} />

              <Link to="/mistakes" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-500/15 transition dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20">
                <ShieldAlert className="w-3.5 h-3.5"/>
                <span className="underline underline-offset-2">{t("nav.mistakes")}</span>
              </Link>

              <Link to="/profile" className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted text-foreground text-xs font-bold hover:bg-secondary transition">
                <User className="w-3.5 h-3.5"/>
                <span className="underline underline-offset-2">{t("nav.profile")}</span>
              </Link>

              {/* Admin Panel Button - Show if user is admin */}
              {(adminRole === 'super_admin' || adminRole === 'admin' || isAdmin) && (
                <Link to="/admin" className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/80 rounded-xl transition-all shadow-sm dark:text-amber-400 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:border-amber-500/30">
                  <ShieldAlert className="w-3.5 h-3.5"/>
                  <span>{language === "ar" ? "الداشبورد" : "Dashboard"}</span>
                </Link>
              )}

              <button onClick={signOut} className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition dark:text-rose-400 dark:hover:bg-rose-500/10">
                <LogOut className="w-4 h-4"/>
              </button>
                </>
              )}
            </>
          ) : (
            <>
              <Link to="/login" className="px-4 py-1.5 rounded-xl bg-foreground text-background text-xs font-bold hover:opacity-90 transition">
                {t("auth.login")}
              </Link>
              <Link to="/signup" className="px-4 py-1.5 rounded-xl border border-border bg-card text-foreground text-xs font-bold hover:bg-muted transition">
                {t("auth.signUp")}
              </Link>
            </>
          )}
        </div>

        {/* MOBILE MENU TOGGLE */}
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="lg:hidden p-2.5 rounded-xl border border-border text-foreground hover:bg-muted"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6"/> : <Menu className="w-6 h-6"/>}
        </button>
      </div>

      {/* MOBILE DRAWER */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-background border-b border-border px-4 pt-2 pb-6 space-y-3">
          {/* Teacher identity — always expanded row on touch devices */}
          <TeacherHeaderWidgetDrawer onNavigate={() => setIsMobileMenuOpen(false)} />
          <div className="flex flex-col gap-2">
            <Link to="/" className={isActiveTab("/") ? "p-2.5 rounded-xl bg-muted font-bold text-foreground text-sm" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm"}>
              {t("nav.home")}
            </Link>
            {!accountRestricted && (
              <>
            <Link to="/news" className={isActiveTab("/news") ? "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm"}>
              {t("nav.news")}
            </Link>
            <Link to="/courses" className={isActiveTab("/courses") ? "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm"}>
              {t("nav.courses")}
            </Link>
            <Link to="/quizzes" className={isActiveTab("/quizzes") ? "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm"}>
              {t("nav.quizzes")}
            </Link>
            <Link to="/summaries" className={isActiveTab("/summaries") ? "p-2.5 rounded-xl bg-muted font-bold text-foreground text-sm" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm"}>
              {t("nav.summaries")}
            </Link>
            <Link to="/aura" className={isActiveTab("/aura") ? "p-2.5 rounded-xl bg-muted font-bold text-foreground text-sm flex items-center gap-2" : "p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm flex items-center gap-2"}>
              <AuraMark className="w-4 h-4" />
              {t("nav.aura")}
            </Link>
              </>
            )}
          </div>

          {user && accountRestricted && (
            <div className="flex flex-col gap-2 pt-2 border-t border-border">
              <Link to="/banned" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 bg-red-500/10 text-red-700 dark:text-red-400 font-bold rounded-2xl hover:bg-red-500/20 transition-all text-sm dark:text-red-400">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 dark:text-red-400"/>
                <span>{language === 'ar' ? 'حسابك مقيّد — عرض التفاصيل' : 'Account restricted — view details'}</span>
              </Link>
            </div>
          )}

          {user && !accountRestricted && (
            <div className="flex flex-col gap-2 pt-2 border-t border-border">
              {(adminRole === 'super_admin' || adminRole === 'admin' || isAdmin) && (
                <Link to="/admin" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold rounded-2xl hover:bg-amber-500/20 transition-all text-sm dark:text-amber-400">
                  <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 dark:text-amber-400"/>
                  <span>{language === 'ar' ? 'لوحة التحكم' : 'Dashboard'}</span>
                </Link>
              )}
              <Link to="/profile" className="p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm">
                {t("nav.profile")}
              </Link>
              <Link to="/mistakes" className="p-2.5 rounded-xl font-bold text-muted-foreground hover:bg-muted text-sm">
                {t("nav.mistakes")}
              </Link>
            </div>
          )}

          <div className="pt-2 border-t border-border flex items-center justify-between gap-2 flex-wrap">
            <button
              onClick={handleLanguageToggle}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-xs font-bold dark:bg-indigo-500/10 dark:text-indigo-400"
            >
              <Globe className="w-4 h-4"/>
              <span>{language === "en" ? "English" : "العربية"}</span>
            </button>

            {/* Theme selector (mobile) */}
            <div className="flex items-center gap-1">
              {([
                { value: "light", label: language === "ar" ? "فاتح" : "Light", icon: Sun },
                { value: "dark", label: language === "ar" ? "غامق" : "Dark", icon: Moon },
                { value: "system", label: language === "ar" ? "تلقائي" : "System", icon: Monitor },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setTheme(opt.value)}
                  className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition border ${
                    theme === opt.value
                      ? "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/40"
                      : "bg-muted text-muted-foreground border-border"
                  }`}
                >
                  <opt.icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              ))}
            </div>

            {!user && (
              <div className="flex items-center gap-2">
                <Link to="/login" className="px-4 py-2 rounded-xl bg-foreground text-background text-xs font-bold">
                  {t("auth.login")}
                </Link>
                <Link to="/signup" className="px-4 py-2 rounded-xl border border-border bg-card text-foreground text-xs font-bold">
                  {t("auth.signUp")}
                </Link>
              </div>
            )}

            {user && (
              <button onClick={signOut} className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition dark:text-rose-400 dark:hover:bg-rose-500/10">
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