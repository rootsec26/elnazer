import {
  Plus,
  Shield,
  LogOut,
  User,
  Menu,
  X,
  GraduationCap,
  FileText,
  Home,
  Trophy,
  Newspaper,
  BookOpen,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useNavigate, useLocation } from "react-router-dom";
import { NotificationBell } from "./NotificationBell";

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  path: string;
  isActive?: boolean;
  onClick: () => void;
  dir: string;
}

function NavItem({ icon, label, path, isActive, onClick, dir }: NavItemProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-start text-sm font-bold uppercase tracking-widest transition-all duration-200 ${
        isActive
          ? "bg-[#8B5CF6] text-white"
          : "text-[#9CA3AF] hover:text-white hover:bg-[#1A1A2E]"
      }`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {isActive && (
        <ChevronRight
          className={`w-4 h-4 shrink-0 ${
            dir === "rtl" ? "rotate-180 ml-0" : "ml-auto"
          }`}
        />
      )}
    </button>
  );
}

export const Sidebar = React.memo(function Sidebar() {
  const { user, isAdmin, isAdminLoading, isStudentModerator, signOut } = useAuth();
  const { language, dir, t } = useLanguage();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const currentPage =
    location.pathname === "/"
      ? "home"
      : location.pathname.substring(1).split("/")[0];

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/");
      setIsMobileOpen(false);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const handleNavigate = (page: string) => {
    navigate(page === "home" ? "/" : `/${page}`);
    setIsMobileOpen(false);
  };

  const navItems = [
    { icon: <Home className="w-5 h-5" />, label: t("nav.home"), path: "home" },
    {
      icon: <Newspaper className="w-5 h-5" />,
      label: t("nav.news"),
      path: "news",
    },
    {
      icon: <GraduationCap className="w-5 h-5" />,
      label: t("nav.subjects"),
      path: "subjects",
    },
    {
      icon: <BookOpen className="w-5 h-5" />,
      label: t("nav.courses"),
      path: "courses",
    },
    {
      icon: <FileText className="w-5 h-5" />,
      label: t("nav.quizzes"),
      path: "quizzes",
    },
    {
      icon: <Trophy className="w-5 h-5" />,
      label: t("nav.leaderboard"),
      path: "monthly-leaderboard",
    },
    {
      icon: <MessageCircle className="w-5 h-5" />,
      label: t("nav.community"),
      path: "community",
    },
    // /add is admin-only + student moderators (AuthGuard allowStudentModerator)
    ...(isAdmin || isStudentModerator
      ? [{
          icon: <Plus className="w-5 h-5" />,
          label: t("nav.addSummary"),
          path: "add",
        }]
      : []),
  ];

  const sidebarContent = (
    <div
      dir={dir}
      className="flex flex-col h-full bg-[#0A0A0A] border-e-2 border-[#1A1A2E]"
    >
      {/* Logo */}
      <div className="p-6 border-b-2 border-[#1A1A2E]">
        <button
          onClick={() => handleNavigate("home")}
          className="flex items-center gap-3 text-white hover:text-[#8B5CF6] transition-colors"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-[#131c2e] p-1 shadow-md dark:shadow-none">
            <img
              src="/brand-logo.png"
              alt="Al-Nazir"
              width={40}
              height={40}
              className="w-10 h-10 object-contain"
            />
          </span>
          <div className="hidden lg:block">
            <h1 className="text-lg font-extrabold uppercase tracking-wider bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-sm">
              {t("brandName")}
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6B7280]">
              {t("brandTagline")}
            </p>
          </div>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        <div className="space-y-1 px-3">
          {navItems.map((item) => (
            <NavItem
              key={item.path}
              icon={item.icon}
              label={item.label}
              path={item.path}
              isActive={currentPage === item.path}
              onClick={() => handleNavigate(item.path)}
              dir={dir}
            />
          ))}
        </div>

        {/* Admin Section */}
        {user && (
          <div className="mt-6 px-3">
            <p className="px-4 mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#4B5563] dark:text-muted-foreground">
              {t("sidebar.account")}
            </p>
            <div className="space-y-1">
              {isAdminLoading ? (
                <div className="flex items-center gap-3 px-4 py-3 text-[#6B7280]">
                  <div className="w-5 h-5 border-2 border-[#8B5CF6] border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm font-bold">
                    {t("sidebar.loading")}
                  </span>
                </div>
              ) : (
                isAdmin && (
                  <NavItem
                    icon={<Shield className="w-5 h-5" />}
                    label={t("nav.admin")}
                    path="admin"
                    isActive={currentPage === "admin"}
                    onClick={() => handleNavigate("admin")}
                    dir={dir}
                  />
                )
              )}
              <NavItem
                icon={<User className="w-5 h-5" />}
                label={t("nav.profile")}
                path="profile"
                isActive={currentPage === "profile"}
                onClick={() => handleNavigate("profile")}
                dir={dir}
              />
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Actions */}
      <div className="p-4 border-t-2 border-[#1A1A2E] space-y-2">
        {/* Notifications */}
        <div className="flex items-center gap-3 px-4 py-3 text-[#9CA3AF]">
          <NotificationBell onNavigate={handleNavigate} />
        </div>

        {/* Auth Actions */}
        {user ? (
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 text-[#EF4444] hover:bg-[#EF4444]/10 transition-all text-sm font-bold uppercase tracking-widest"
          >
            <LogOut className="w-5 h-5" />
            <span>{t("nav.logout")}</span>
          </button>
        ) : (
          <div className="space-y-2">
            <button
              onClick={() => handleNavigate("signup")}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#8B5CF6] text-white font-black uppercase tracking-wider text-sm hover:bg-[#7C3AED] transition-all"
            >
              {t("auth.signUp")}
            </button>
            <button
              onClick={() => handleNavigate("login")}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-[#1A1A2E] text-[#9CA3AF] font-bold uppercase tracking-wider text-sm hover:border-[#8B5CF6] hover:text-white transition-all"
            >
              {t("auth.login")}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden fixed top-4 start-4 z-50 p-3 bg-[#0A0A0A] border-2 border-[#1A1A2E] text-white hover:border-[#8B5CF6] transition-all"
        aria-label={t("aria.navMenu")}
      >
        <Menu className="w-6 h-6" />
      </button>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:start-0 lg:z-40 lg:w-64 lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/80"
            onClick={() => setIsMobileOpen(false)}
          />
          <aside
            className={`absolute inset-y-0 ${
              dir === "rtl" ? "right-0" : "left-0"
            } w-72 flex flex-col animate-in slide-in-from-${
              dir === "rtl" ? "right" : "left"
            } duration-300`}
          >
            {/* Close Button */}
            <button
              onClick={() => setIsMobileOpen(false)}
              className={`absolute top-4 ${
                dir === "rtl" ? "left-4" : "right-4"
              } p-2 text-[#9CA3AF] hover:text-white hover:bg-[#1A1A2E] transition-all z-10`}
              aria-label={t("aria.closeMenu")}
            >
              <X className="w-6 h-6" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
});
