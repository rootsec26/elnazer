import { useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import {
  GraduationCap,
  Layers,
  BookOpen,
  Users,
  CreditCard,
  Flag,
  Ban,
  Newspaper,
  HelpCircle,
  BarChart3,
  Layout,
  Crown,
  ShieldAlert,
  Lock,
  CalendarClock,
  Menu,
  X,
  Unlock,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Video,
  FileText,
  Megaphone,
  BrainCircuit,
  Bell,
  Swords,
  Clock,
  Sparkles,
  UserCheck,
  School,
  MessagesSquare,
  LifeBuoy,
  LayoutDashboard,
  Radar,
} from "lucide-react";

interface MenuItem {
  key: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
  section: string;
  /** Visible ONLY to the ghost owner account — hidden from every other admin. */
  ghostOnly?: boolean;
  /** Visible ONLY when the local owner-monitor env gates pass (dev + .env.local). */
  localOnly?: boolean;
  /** Small badge rendered next to the label (e.g. "LOCAL"). */
  badge?: string;
}

interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  adminRole: string | null;
  canAccessCourses: boolean;
  isGhostOwner?: boolean;
  showLocalMonitor?: boolean;
}

const menuItems: MenuItem[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, roles: ["super_admin", "admin"], section: "main" },
  { key: "courses", label: "Courses", icon: GraduationCap, roles: ["doctor", "super_admin", "admin"], section: "content" },
  { key: "book_store", label: "Book Store", icon: BookOpen, roles: ["doctor", "super_admin", "admin"], section: "content" },
  { key: "units", label: "Units", icon: Layers, roles: [], section: "content" },
  { key: "stages", label: "Stage Cards", icon: School, roles: ["doctor", "super_admin", "admin"], section: "content" },
  { key: "summaries", label: "Summaries", icon: BookOpen, roles: [], section: "content" },
  { key: "manage_videos", label: "Manage Videos", icon: Video, roles: ["super_admin"], section: "content" },
  { key: "manage_files", label: "Manage Files", icon: FileText, roles: ["super_admin"], section: "content" },
  { key: "students", label: "Students", icon: Users, roles: ["super_admin", "admin"], section: "users" },
  { key: "community", label: "Community", icon: MessagesSquare, roles: ["super_admin", "admin"], section: "users" },
  { key: "activation_requests", label: "Phone Verification", icon: UserCheck, roles: ["super_admin", "admin"], section: "users" },
  { key: "enrollments", label: "Payments", icon: CreditCard, roles: ["doctor", "super_admin", "admin"], section: "users" },
  { key: "payment_requests", label: "Payment Requests", icon: CreditCard, roles: ["doctor", "super_admin", "admin"], section: "users" },
  { key: "bookings", label: "Booking Requests", icon: CalendarClock, roles: ["doctor", "super_admin", "admin"], section: "users" },
  { key: "support_tickets", label: "Support Tickets", icon: LifeBuoy, roles: ["super_admin", "admin"], section: "users" },
  { key: "ambitions", label: "Student Ambitions", icon: Sparkles, roles: ["super_admin"], section: "users", ghostOnly: true },
  { key: "appeals", label: "Appeals", icon: Flag, roles: [], section: "users" },
  { key: "student_bans", label: "Student Bans", icon: Ban, roles: ["super_admin"], section: "users" },
  { key: "inactive_backlog", label: "Inactive & Backlog Radar", icon: Clock, roles: ["super_admin"], section: "users" },
  { key: "news", label: "News", icon: Newspaper, roles: ["doctor", "super_admin", "admin"], section: "tools" },
  { key: "global_banner", label: "Global Banner", icon: Megaphone, roles: ["doctor", "super_admin", "admin"], section: "tools" },
  { key: "quizzes", label: "Quizzes", icon: HelpCircle, roles: ["doctor", "super_admin", "admin"], section: "tools" },
  { key: "monthly_leaderboard", label: "Monthly Leaderboard", icon: Trophy, roles: ["super_admin"], section: "tools" },
  { key: "honor_roll", label: "Honor Roll", icon: Trophy, roles: ["doctor", "super_admin"], section: "tools" },
  { key: "analytics", label: "Analytics", icon: BarChart3, roles: ["doctor", "super_admin"], section: "tools" },
  { key: "analytics_hub", label: "Diagnostic Insights", icon: BrainCircuit, roles: ["doctor", "super_admin"], section: "tools" },
  { key: "notifications", label: "Notifications", icon: Bell, roles: ["super_admin", "admin"], section: "tools" },
  { key: "auraai", label: "AuraAI", icon: Sparkles, roles: ["super_admin", "admin"], section: "tools" },
  { key: "teacher_profile", label: "Teacher Profile", icon: UserCheck, roles: ["super_admin", "admin"], section: "tools" },
  { key: "page_management", label: "Page Management", icon: Layout, roles: ["doctor", "super_admin", "admin"], section: "tools" },
  { key: "admin_management", label: "Super Admin Panel", icon: Crown, roles: ["super_admin"], section: "system" },
  { key: "super_analytics", label: "Super Analytics", icon: BarChart3, roles: ["super_admin"], section: "system" },
  { key: "security", label: "Security", icon: ShieldAlert, roles: ["super_admin", "admin"], section: "system" },
  { key: "secret_room", label: "Secret Room", icon: Lock, roles: ["doctor", "super_admin", "admin"], section: "system" },
  { key: "critical_unban", label: "Critical Unban", icon: Unlock, roles: ["super_admin"], section: "system" },
  { key: "staff_management", label: "Staff Infrastructure", icon: ShieldAlert, roles: ["super_admin"], section: "system" },
  { key: "super_control", label: "Super Control", icon: Swords, roles: ["super_admin"], section: "system" },
  { key: "owner-monitor", label: "Owner Monitor", icon: Radar, roles: ["super_admin"], section: "local", localOnly: true, badge: "LOCAL" },
];

const sectionLabels: Record<string, string> = {
  main: "Main",
  content: "Content",
  users: "Users",
  tools: "Tools",
  system: "System",
  local: "Local",
};

const sectionIcons: Record<string, string> = {
  main: "●",
  content: "●",
  users: "●",
  tools: "●",
  system: "●",
};

const arabicTabLabels: Record<string, string> = {
  overview: "نظرة عامة",
  courses: "الكورسات",
  book_store: "متجر الكتب",
  units: "الوحدات",
  stages: "المراحل الدراسية",
  summaries: "الملخصات",
  manage_videos: "إدارة الفيديوهات",
  manage_files: "إدارة الملفات",
  students: "الطلاب",
  community: "جروب المنصة",
  activation_requests: "توثيق الأرقام",
  enrollments: "المدفوعات",
  payment_requests: "طلبات الدفع",
  bookings: "طلبات الحجز",
  support_tickets: "البلاغات والدعم الفني",
  appeals: "الاستئنافات",
  student_bans: "حظر الطلاب",
  inactive_backlog: "رادار غير النشطين والتراكمات",
  news: "الأخبار",
  global_banner: "الشريط العام",
  quizzes: "الاختبارات",
  monthly_leaderboard: "لوحة صدارة الشهر",
  honor_roll: "قائمة الشرف",
  analytics: "التحليلات",
  analytics_hub: "الرؤى التشخيصية",
  notifications: "الإشعارات",
  auraai: "AuraAI",
  teacher_profile: "ملف المدرس",
  page_management: "إدارة الصفحات",
  admin_management: "لوحة المدير العام",
  super_analytics: "تحليلات شاملة",
  security: "الأمان",
  secret_room: "الغرفة السرية",
  critical_unban: "إلغاء حظر حرج",
  staff_management: "بنية الفريق",
  super_control: "التحكم الشامل",
  ambitions: "طموحات الطلاب",
  "owner-monitor": "مراقبة المالك",
};

const arabicSectionLabels: Record<string, string> = {
  main: "رئيسية",
  content: "المحتوى",
  users: "المستخدمون",
  tools: "الأدوات",
  system: "النظام",
  local: "محلي",
};

export function AdminSidebar({ activeTab, onTabChange, adminRole, canAccessCourses, isGhostOwner = false, showLocalMonitor = false }: AdminSidebarProps) {
  const { language, t, dir } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const ForwardIcon = dir === "rtl" ? ChevronLeft : ChevronRight;

  const visibleItems = menuItems.filter((item) => {
    if (item.localOnly) return showLocalMonitor;
    if (item.ghostOnly) return isGhostOwner;
    if (item.key === "courses") return canAccessCourses;
    if (item.roles.length === 0) return true;
    return item.roles.includes(adminRole || "");
  });

  const visibleSections = [...new Set(visibleItems.map((i) => i.section))];

  const handleTabClick = (key: string) => {
    onTabChange(key);
    setMobileOpen(false);
  };

  const navContent = (
    <nav className="flex flex-col gap-1">
      {visibleSections.map((section) => (
        <div key={section}>
          <div className="px-3 py-2 flex items-center gap-2">
            <span className="text-blue-500 dark:text-blue-300 text-[6px]">{sectionIcons[section]}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 dark:text-blue-300">
              {language === "ar" ? arabicSectionLabels[section] ?? sectionLabels[section] : sectionLabels[section]}
            </span>
          </div>
          {visibleItems
            .filter((item) => item.section === section)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleTabClick(item.key)}
                  className={`group w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-all duration-200 relative ${
                    isActive
                      ? "border-s-4 border-blue-500 bg-blue-50/60 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold rounded-e-xl"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/[0.06] rounded-xl"
                  }`}
                >
                  {/* Icon container */}
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200 ${
                      isActive
                        ? "bg-blue-100 dark:bg-blue-500/20"
                        : "bg-transparent group-hover:bg-slate-100 dark:group-hover:bg-white/[0.08]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 transition-all duration-200 ${
                        isActive
                          ? "text-blue-600 dark:text-blue-300"
                          : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                      }`}
                    />
                  </div>

                  {/* Label */}
                  <span className="truncate">
                    {language === "ar" ? arabicTabLabels[item.key] ?? item.label : item.label}
                  </span>

                  {item.badge && (
                    <span className="ms-auto shrink-0 text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                      {item.badge}
                    </span>
                  )}

                  {/* Active arrow indicator */}
                  {isActive && (
                    <ForwardIcon className="w-3.5 h-3.5 ms-auto text-blue-400 dark:text-blue-300 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                  )}
                </button>
              );
            })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile hamburger trigger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-20 start-4 z-40 p-2.5 bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-200"
        aria-label={language === "ar" ? "فتح قائمة الإدارة الجانبية" : "Open admin sidebar"}
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 relative">
        <div className="sticky top-20 bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none rounded-2xl p-4 max-h-[calc(100vh-8rem)] overflow-y-auto">
          {/* Header with purple accent */}
          <div className="flex items-center gap-3 px-3 py-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center">
              <Layout className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {language === "ar" ? "لوحة الإدارة" : "Admin Panel"}
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 tracking-wide">
                {language === "ar" ? "التنقل" : "Navigation"}
              </div>
            </div>
          </div>
          <div className="h-px bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 dark:from-white/10 dark:via-white/15 dark:to-white/10 mb-1" />
          {navContent}
        </div>
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm dark:bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed top-0 start-0 h-full w-72 bg-white dark:bg-[#131c2e] border-e border-slate-100 dark:border-white/10 shadow-2xl dark:shadow-none z-50 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-white/10">
              <span className="flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center">
                  <Layout className="w-3.5 h-3.5 text-blue-600" />
                </div>
                {language === "ar" ? "لوحة الإدارة" : "Admin Panel"}
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all duration-200"
                aria-label={language === "ar" ? "إغلاق الشريط الجانبي" : "Close sidebar"}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pt-2">
              {navContent}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
