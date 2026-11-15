import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Newspaper,
  GraduationCap,
  BookOpen,
  FileText,
  HelpCircle,
  Trophy,
  Menu,
  X,
  User,
  ShieldAlert,
  LayoutDashboard,
  LogIn,
  UserPlus,
  LogOut,
  QrCode,
  Globe,
  Sun,
  Moon,
  Monitor,
  Check,
  Download,
} from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useBanRestriction } from "../BanAllowlistGuard";
import { NotificationBell } from "../NotificationBell";
import PlatformQRCodeModal from "../PlatformQRCodeModal";
import AuraMark from "../AuraMark";
import { TeacherAvatar, useTeacherHeaderData, type TeacherHeaderData } from "../TeacherHeaderWidget";
import { VerifiedSeal } from "../TeacherIdentity";
import { TeacherProfileModal } from "../TeacherHomeCard";
import {
  SidebarItem,
  SidebarRowBackground,
  SIDEBAR_ROW_CLASS,
  sidebarLabelClass,
} from "./SidebarItem";
import { SidebarGroup } from "./SidebarGroup";
import { Logo } from "../Logo";

interface NavEntry {
  to?: string;
  onClick?: () => void;
  icon: ReactNode;
  label: string;
}

/** Mr. Mido card pinned at the bottom of the sidebar — avatar + verified seal
 *  collapsed, name revealed on expand. Opens the shared TeacherProfileModal. */
function TeacherRailItem({ collapsed, data, loading, onOpen }: { collapsed: boolean; data: TeacherHeaderData | null; loading: boolean; onOpen: () => void }) {
  const { t } = useLanguage();

  if (loading) {
    return <div className="mx-1 my-1 h-12 animate-pulse rounded-xl bg-amber-100/70 dark:bg-amber-500/10" aria-hidden="true" />;
  }
  if (!data) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("teacher.widgetAria")}
      className={`${SIDEBAR_ROW_CLASS} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60`}
    >
      <SidebarRowBackground collapsed={collapsed} />
      <span className="relative h-9 w-9 shrink-0">
        <TeacherAvatar photo={data.photo} name={data.name} />
        <span className="absolute -bottom-1 -left-1 rounded-full ring-2 ring-[#FAF7F2] dark:ring-[#1a1512]">
          <VerifiedSeal className="h-4 w-4" />
        </span>
      </span>
      <span className={sidebarLabelClass(collapsed, false)}>
        <span dir="ltr" className="font-semibold">{data.name}</span>
      </span>
    </button>
  );
}

export function AppSidebar() {
  const { user, isAdmin, adminRole, signOut } = useAuth();
  const { isBanned } = useBanRestriction();
  const { t, language, dir, setLanguage } = useLanguage();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const { data: teacher, loading: teacherLoading } = useTeacherHeaderData();

  const accountRestricted = !!user && isBanned;
  const closeMobile = () => setMobileOpen(false);

  const isActive = (path: string) =>
    path === "/"
      ? location.pathname === "/"
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const handleLanguageToggle = () => {
    const next = language === "en" ? "ar" : "en";
    setLanguage(next);
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = next;
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Error signing out:", error);
    }
    navigate("/");
    closeMobile();
  };

  const handleBellNavigate = (page: string, id?: string) => {
    navigate(id ? `/${page}/${id}` : `/${page}`);
    closeMobile();
  };

  const canSeeAdmin =
    !!user && !accountRestricted && (isAdmin || adminRole === "super_admin" || adminRole === "admin");

  const mainItems: NavEntry[] = [
    { to: "/", icon: <Home className="h-5 w-5" />, label: t("nav.home") },
    ...(accountRestricted
      ? []
      : [
          { to: "/news", icon: <Newspaper className="h-5 w-5" />, label: t("nav.news") },
          { to: "/subjects", icon: <GraduationCap className="h-5 w-5" />, label: t("nav.subjects") },
          { to: "/courses", icon: <BookOpen className="h-5 w-5" />, label: t("nav.courses") },
          { to: "/quizzes", icon: <HelpCircle className="h-5 w-5" />, label: t("nav.quizzes") },
          { to: "/aura", icon: <AuraMark className="h-5 w-5" />, label: t("nav.aura") },
          { to: "/monthly-leaderboard", icon: <Trophy className="h-5 w-5" />, label: t("nav.leaderboard") },
        ]),
  ];

  const toolItems: NavEntry[] = user && !accountRestricted
    ? [
        { to: "/summaries", icon: <FileText className="h-5 w-5" />, label: t("nav.summaries") },
        { to: "/mistakes", icon: <ShieldAlert className="h-5 w-5" />, label: t("nav.mistakes") },
        { to: "/profile", icon: <User className="h-5 w-5" />, label: t("nav.profile") },
        ...(canSeeAdmin
          ? [{ to: "/admin", icon: <LayoutDashboard className="h-5 w-5" />, label: language === "ar" ? "لوحة التحكم" : "Dashboard" }]
          : []),
      ]
    : !user
      ? [
          { to: "/login", icon: <LogIn className="h-5 w-5" />, label: t("auth.login") },
          { to: "/signup", icon: <UserPlus className="h-5 w-5" />, label: t("auth.signUp") },
        ]
      : [];

  const themeOptions = [
    { value: "light" as const, label: language === "ar" ? "فاتح" : "Light", icon: Sun },
    { value: "dark" as const, label: language === "ar" ? "غامق" : "Dark", icon: Moon },
    { value: "system" as const, label: language === "ar" ? "تلقائي" : "System", icon: Monitor },
  ];
  const themeIcon = resolvedTheme === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />;
  const themeLabel = language === "ar" ? "المظهر" : "Theme";

  const renderNavItem = (item: NavEntry, collapsed: boolean, key: string, onClose?: () => void) => (
    <SidebarItem
      key={key}
      to={item.to}
      onClick={item.onClick ?? onClose}
      icon={item.icon}
      label={item.label}
      active={item.to ? isActive(item.to) : false}
      collapsed={collapsed}
    />
  );

  /** Shared body for the desktop rail (collapsed=true) and the mobile drawer (collapsed=false). */
  const renderBody = (collapsed: boolean, onClose?: () => void) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex shrink-0 items-center gap-3 px-3 pb-4 pt-5">
        <Link
          to="/"
          onClick={onClose}
          aria-label={t("brandName")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:bg-white"
        >
          <Logo size={30} alt={t("brandName")} />
        </Link>
        <div
          className={`min-w-0 transition-opacity duration-200 ${
            collapsed
              ? "opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100"
              : "opacity-100"
          }`}
        >
          <div className="truncate text-sm font-bold text-amber-900 dark:text-amber-200">{t("brandName")}</div>
          <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t("brandTagline")}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("aria.closeMenu")}
            className="ms-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-amber-100 hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:text-slate-400 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 space-y-1 overflow-y-auto pb-2" aria-label={language === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
        <SidebarGroup label={language === "ar" ? "التنقل" : "Navigate"} collapsed={collapsed}>
          {mainItems.map((item, i) => renderNavItem(item, collapsed, `main-${i}`, onClose))}
        </SidebarGroup>
        {toolItems.length > 0 && (
          <SidebarGroup label={language === "ar" ? "أدواتي" : "My tools"} collapsed={collapsed} divided>
            {toolItems.map((item, i) => renderNavItem(item, collapsed, `tool-${i}`, onClose))}
            {user && !accountRestricted && (
              <SidebarItem
                icon={<LogOut className="h-5 w-5" />}
                label={t("nav.logout")}
                onClick={handleSignOut}
                collapsed={collapsed}
              />
            )}
          </SidebarGroup>
        )}
      </nav>

      {/* Pinned bottom section */}
      <div className="shrink-0 space-y-1 border-t border-amber-200/60 py-3 dark:border-amber-500/25">
        <TeacherRailItem collapsed={collapsed} data={teacher} loading={teacherLoading} onOpen={() => setTeacherOpen(true)} />
        <div className="mx-3 my-1 h-px bg-amber-200/60 dark:bg-amber-500/20" aria-hidden="true" />

        {/* Notifications */}
        <div className={SIDEBAR_ROW_CLASS}>
          <SidebarRowBackground collapsed={collapsed} />
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
            <NotificationBell sidebar onNavigate={handleBellNavigate} />
          </span>
          <span className={sidebarLabelClass(collapsed, false)}>
            {language === "ar" ? "الإشعارات" : "Notifications"}
          </span>
        </div>

        {/* QR code */}
        <SidebarItem
          icon={<QrCode className="h-5 w-5" />}
          label="QR Code"
          onClick={() => setQrOpen(true)}
          collapsed={collapsed}
          ariaLabel="QR Code"
        />

        {/* App download */}
        <SidebarItem
          to="/download"
          onClick={onClose}
          icon={<Download className="h-5 w-5" />}
          label={language === "ar" ? "تحميل التطبيق" : "Get the app"}
          collapsed={collapsed}
          active={isActive("/download")}
        />

        {/* Theme switcher with upward popover */}
        <div className="relative">
          <SidebarItem
            icon={themeIcon}
            label={themeLabel}
            onClick={() => setThemeOpen((v) => !v)}
            active={themeOpen}
            collapsed={collapsed}
            ariaLabel={themeLabel}
          />
          {themeOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setThemeOpen(false)} aria-hidden="true" />
              <div className="absolute bottom-full start-2 z-50 mb-2 w-44 rounded-xl border border-amber-200/70 bg-[#FFFDF8] p-1.5 shadow-xl dark:border-amber-500/25 dark:bg-[#241d16]">
                {themeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setTheme(opt.value);
                      setThemeOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-amber-50 dark:text-slate-300 dark:hover:bg-amber-500/10"
                  >
                    <opt.icon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span className="flex-1 text-start">{opt.label}</span>
                    {theme === opt.value && <Check className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Language toggle */}
        <SidebarItem
          icon={<Globe className="h-5 w-5" />}
          label={language === "en" ? "EN" : "عربي"}
          onClick={handleLanguageToggle}
          collapsed={collapsed}
          ariaLabel={language === "en" ? "Switch to Arabic" : "التبديل للإنجليزية"}
        />
      </div>
    </div>
  );

  return (
    <>
      {/* ── Mobile top bar (< md) ── */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-amber-200/60 bg-[#FAF7F2]/95 px-4 backdrop-blur dark:border-amber-500/25 dark:bg-[#1a1512]/95 md:hidden">
        <Link to="/" className="flex items-center gap-2" aria-label={t("brandName")}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-white">
            <Logo size={28} alt={t("brandName")} />
          </span>
          <span className="text-base font-bold text-amber-900 dark:text-amber-200">{t("brandName")}</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t("aria.navMenu")}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/70 text-slate-600 transition-colors hover:bg-amber-50 hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 dark:border-amber-500/25 dark:text-slate-300 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* ── Desktop icon rail (md+) — fixed right, expands on hover/focus ── */}
      <aside
        dir="rtl"
        aria-label={language === "ar" ? "القائمة الجانبية" : "Side navigation"}
        className="group/rail fixed inset-y-0 right-0 z-40 hidden w-[68px] md:block"
      >
        {/* Animated panel background */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-[68px] border-l border-amber-200/70 bg-[#FAF7F2] shadow-[0_0_30px_rgba(120,72,10,0.10)] transition-[width] duration-200 ease-out group-hover/rail:w-[250px] group-focus-within/rail:w-[250px] motion-reduce:transition-none dark:border-amber-500/25 dark:bg-[#1a1512] dark:shadow-black/40"
        />
        {/* Fixed-width content strip, clipped by the panel width */}
        <div className="absolute inset-y-0 right-0 flex w-[68px] flex-col overflow-hidden transition-[width] duration-200 ease-out group-hover/rail:w-[250px] group-focus-within/rail:w-[250px] motion-reduce:transition-none">
          <div className="flex h-full w-[250px] flex-col">{renderBody(true)}</div>
        </div>
      </aside>

      {/* ── Mobile drawer (< md) ── */}
      <div className={`fixed inset-0 z-50 md:hidden ${mobileOpen ? "" : "pointer-events-none"}`} aria-hidden={!mobileOpen}>
        <div
          className={`absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={closeMobile}
        />
        <aside
          dir={dir}
          className={`absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-amber-200/60 bg-[#FAF7F2] shadow-2xl transition-[right,visibility] duration-300 ease-out motion-reduce:transition-none dark:border-amber-500/25 dark:bg-[#1a1512] ${
            mobileOpen ? "visible right-0" : "invisible -right-72"
          }`}
        >
          {renderBody(false, closeMobile)}
        </aside>
      </div>

      {/* Portaled modals (escape the clipped sidebar strip) */}
      {qrOpen && createPortal(<PlatformQRCodeModal isOpen={qrOpen} onClose={() => setQrOpen(false)} />, document.body)}
      {teacherOpen &&
        createPortal(
          <TeacherProfileModal
            name={teacher?.name ?? "Mr Mido"}
            photo={teacher?.photo ?? null}
            onClose={() => setTeacherOpen(false)}
            dir={dir}
            lang={language}
          />,
          document.body
        )}
    </>
  );
}
