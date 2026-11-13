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
} from "lucide-react";

interface MenuItem {
  key: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
  section: string;
}

interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  adminRole: string | null;
  canAccessCourses: boolean;
}

const menuItems: MenuItem[] = [
  { key: "courses", label: "Courses", icon: GraduationCap, roles: ["doctor", "super_admin", "admin"], section: "content" },
  { key: "units", label: "Units", icon: Layers, roles: [], section: "content" },
  { key: "summaries", label: "Summaries", icon: BookOpen, roles: [], section: "content" },
  { key: "manage_videos", label: "Manage Videos", icon: Video, roles: ["super_admin"], section: "content" },
  { key: "manage_files", label: "Manage Files", icon: FileText, roles: ["super_admin"], section: "content" },
  { key: "students", label: "Students", icon: Users, roles: ["super_admin", "admin"], section: "users" },
  { key: "enrollments", label: "Payments", icon: CreditCard, roles: ["doctor", "super_admin", "admin"], section: "users" },
  { key: "payment_requests", label: "Payment Requests", icon: CreditCard, roles: ["doctor", "super_admin", "admin"], section: "users" },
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
];

const sectionLabels: Record<string, string> = {
  content: "Content",
  users: "Users",
  tools: "Tools",
  system: "System",
};

const sectionIcons: Record<string, string> = {
  content: "●",
  users: "●",
  tools: "●",
  system: "●",
};

const arabicTabLabels: Record<string, string> = {
  courses: "الكورسات",
  units: "الوحدات",
  summaries: "الملخصات",
  manage_videos: "إدارة الفيديوهات",
  manage_files: "إدارة الملفات",
  students: "الطلاب",
  enrollments: "المدفوعات",
  payment_requests: "طلبات الدفع",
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
};

const arabicSectionLabels: Record<string, string> = {
  content: "المحتوى",
  users: "المستخدمون",
  tools: "الأدوات",
  system: "النظام",
};

export function AdminSidebar({ activeTab, onTabChange, adminRole, canAccessCourses }: AdminSidebarProps) {
  const { language, t, dir } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const ForwardIcon = dir === "rtl" ? ChevronLeft : ChevronRight;

  const visibleItems = menuItems.filter((item) => {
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
            <span className="text-amber-500 text-[6px]">{sectionIcons[section]}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500">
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
                      ? "border-s-4 border-amber-500 bg-amber-50/50 text-amber-700 font-semibold rounded-e-xl"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl"
                  }`}
                >
                  {/* Icon container */}
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200 ${
                      isActive
                        ? "bg-amber-100"
                        : "bg-transparent group-hover:bg-slate-100"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 transition-all duration-200 ${
                        isActive
                          ? "text-amber-600"
                          : "text-slate-400 group-hover:text-slate-600"
                      }`}
                    />
                  </div>

                  {/* Label */}
                  <span className="truncate">
                    {language === "ar" ? arabicTabLabels[item.key] ?? item.label : item.label}
                  </span>

                  {/* Active arrow indicator */}
                  {isActive && (
                    <ForwardIcon className="w-3.5 h-3.5 ms-auto text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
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
        className="lg:hidden fixed top-20 start-4 z-40 p-2.5 bg-white border border-slate-100 shadow-sm rounded-xl text-slate-500 hover:text-purple-600 hover:border-purple-200 transition-all duration-200"
        aria-label={language === "ar" ? "فتح قائمة الإدارة الجانبية" : "Open admin sidebar"}
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 relative">
        <div className="sticky top-20 bg-white border border-slate-100 shadow-sm rounded-2xl p-4 max-h-[calc(100vh-8rem)] overflow-y-auto">
          {/* Header with purple accent */}
          <div className="flex items-center gap-3 px-3 py-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center">
              <Layout className="w-4 h-4 text-purple-600" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-800">
                {language === "ar" ? "لوحة الإدارة" : "Admin Panel"}
              </div>
              <div className="text-[10px] text-slate-400 tracking-wide">
                {language === "ar" ? "التنقل" : "Navigation"}
              </div>
            </div>
          </div>
          <div className="h-px bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 mb-1" />
          {navContent}
        </div>
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed top-0 start-0 h-full w-72 bg-white border-e border-slate-100 shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                <div className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center">
                  <Layout className="w-3.5 h-3.5 text-purple-600" />
                </div>
                {language === "ar" ? "لوحة الإدارة" : "Admin Panel"}
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-all duration-200"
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
