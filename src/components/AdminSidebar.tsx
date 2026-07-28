import { useState } from "react";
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
  Trophy,
  Video,
  FileText,
  Megaphone,
  BrainCircuit,
  Bell,
  Swords,
  Clock,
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

export function AdminSidebar({ activeTab, onTabChange, adminRole, canAccessCourses }: AdminSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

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
          <div className="px-4 py-3 flex items-center gap-2">
            <span className="text-gold text-[6px]">{sectionIcons[section]}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gray-500">
              {sectionLabels[section]}
            </span>
            <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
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
                  className={`group w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all duration-300 relative ${
                    isActive
                      ? "text-gold"
                      : "text-gray-400 hover:text-gray-200"
                  }`}
                >
                  {/* Active neon indicator line */}
                  <div
                    className={`absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-r-full transition-all duration-300 ${
                      isActive
                        ? "bg-gold shadow-[0_0_8px_rgba(226,183,85,0.5)]"
                        : "bg-transparent group-hover:bg-white/[0.1] group-hover:h-4"
                    }`}
                  />

                  {/* Icon container with active glow */}
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-300 ${
                      isActive
                        ? "bg-gold/[0.12] shadow-[0_0_12px_rgba(226,183,85,0.08)]"
                        : "bg-transparent group-hover:bg-white/[0.04]"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 transition-all duration-300 ${
                        isActive
                          ? "text-gold"
                          : "text-gray-500 group-hover:text-gray-300"
                      }`}
                    />
                  </div>

                  {/* Label */}
                  <span className="truncate">{item.label}</span>

                  {/* Active arrow indicator */}
                  {isActive && (
                    <ChevronRight className="w-3.5 h-3.5 ml-auto text-gold/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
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
        className="lg:hidden fixed top-20 left-4 z-40 p-2.5 glass-premium rounded-xl text-gray-400 hover:text-gold hover:border-gold/30 transition-all duration-300"
        aria-label="Open admin sidebar"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 relative">
        <div className="sticky top-20 glass-premium rounded-2xl p-3 border-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.4)] max-h-[calc(100vh-8rem)] overflow-y-auto admin-scrollbar">
          {/* Header with gold accent */}
          <div className="flex items-center gap-3 px-3 py-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
              <Layout className="w-4 h-4 text-gold" />
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-200">Admin Panel</div>
              <div className="text-[10px] text-gray-500 tracking-wide">Navigation</div>
            </div>
          </div>
          <div className="divider-gold mb-1" />
          {navContent}
        </div>
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-obsidian/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed top-0 left-0 h-full w-72 bg-[#070A0F]/95 backdrop-blur-xl border-r border-white/[0.06] shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
              <span className="flex items-center gap-3 text-sm font-semibold text-gray-200">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
                  <Layout className="w-3.5 h-3.5 text-gold" />
                </div>
                Admin Panel
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-gray-500 hover:text-gold rounded-lg hover:bg-white/5 transition-all duration-300"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 pt-2 admin-scrollbar">
              {navContent}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
