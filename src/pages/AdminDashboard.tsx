import React, { useState, useMemo, memo, useEffect, lazy, Suspense } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Filter,
  X,
  Shield,
  Sparkles,
} from "lucide-react";
import { useSummaries } from "../hooks/useSummaries";
import { useNews } from "../hooks/useNews";
import { useAppeals } from "../hooks/useAppeals";
import { useQuizzes } from "../hooks/useQuizzes";
import { AddNewsModal } from "../components/AddNewsModal";
import { EditSummaryModal } from "../components/EditSummaryModal";
import { AddCourseModal } from "../components/AddCourseModal";
import { AdminSidebar } from "../components/AdminSidebar";
import { ACADEMIC_LEVELS, DEPARTMENTS } from "../constants/academic";
import { useAuth } from "../contexts/AuthContext";
import type { SummaryWithRatings } from "../types/database";
import { AdminNotifications } from "../components/AdminNotifications";

const DevGodModeOverlay = import.meta.env.DEV ? React.lazy(() => import("../components/DevGodModeOverlay").then(m => ({ default: m.DevGodModeOverlay }))) : () => null;

// Lazy-loaded tab components — only downloaded when the user navigates to that tab
const SummariesTab = lazy(() => import("../components/SummariesTab").then(m => ({ default: m.SummariesTab })));
const NewsTab = lazy(() => import("../components/NewsTab").then(m => ({ default: m.NewsTab })));
const AppealsTab = lazy(() => import("../components/AppealsTab").then(m => ({ default: m.AppealsTab })));
const QuizzesTab = lazy(() => import("../components/QuizzesTab").then(m => ({ default: m.QuizzesTab })));
const AdminAnalyticsPage = lazy(() => import("./AdminAnalyticsPage").then(m => ({ default: m.AdminAnalyticsPage })));
const PageManagementTab = lazy(() => import("../components/PageManagementTab").then(m => ({ default: m.PageManagementTab })));
const CoursesTab = lazy(() => import("../components/CoursesTab").then(m => ({ default: m.CoursesTab })));
const EnrollmentsTab = lazy(() => import("../components/EnrollmentsTab").then(m => ({ default: m.EnrollmentsTab })));
const SuperAdminPanel = lazy(() => import("../components/SuperAdminPanel").then(m => ({ default: m.SuperAdminPanel })));
const SuperAdminAnalyticsTab = lazy(() => import("../components/SuperAdminAnalyticsTab").then(m => ({ default: m.SuperAdminAnalyticsTab })));
const StudentsManagementTab = lazy(() => import("../components/StudentsManagementTab").then(m => ({ default: m.StudentsManagementTab })));
const UnitsManagementTab = lazy(() => import("../components/UnitsManagementTab").then(m => ({ default: m.UnitsManagementTab })));
const StudentBansTab = lazy(() => import("../components/StudentBansTab").then(m => ({ default: m.StudentBansTab })));
const SecurityAlertsTab = lazy(() => import("../components/SecurityAlertsTab").then(m => ({ default: m.SecurityAlertsTab })));
const SecretRoomAdminPanel = lazy(() => import("../components/SecretRoomAdminPanel").then(m => ({ default: m.SecretRoomAdminPanel })));
const CriticalUnbanPanel = lazy(() => import("../components/CriticalUnbanPanel").then(m => ({ default: m.CriticalUnbanPanel })));
const MonthlyLeaderboard = lazy(() => import("../components/MonthlyLeaderboard").then(m => ({ default: m.MonthlyLeaderboard })));
const ManageVideosTab = lazy(() => import("../components/ManageVideosTab").then(m => ({ default: m.ManageVideosTab })));
const ManageFilesTab = lazy(() => import("../components/ManageFilesTab").then(m => ({ default: m.ManageFilesTab })));
const AdminBannerTab = lazy(() => import("../components/AdminBannerTab").then(m => ({ default: m.AdminBannerTab })));
const StaffHub = lazy(() => import("../components/StaffHub").then(m => ({ default: m.StaffHub })));
const AnalyticsHub = lazy(() => import("../components/AnalyticsHub").then(m => ({ default: m.AnalyticsHub })));
const HonorRoll = lazy(() => import("../components/HonorRoll").then(m => ({ default: m.HonorRoll })));

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-spin rounded-full h-8 w-8 border-2 border-gold/30 border-t-gold" />
  </div>
);

// Memoized tab components to prevent unnecessary re-renders
const MemoizedSummariesTab = memo(SummariesTab);
const MemoizedNewsTab = memo(NewsTab);
const MemoizedAppealsTab = memo(AppealsTab);
const MemoizedQuizzesTab = memo(QuizzesTab);
const MemoizedPageManagementTab = memo(PageManagementTab);
const MemoizedAdminAnalyticsPage = memo(AdminAnalyticsPage);
const MemoizedCoursesTab = memo(CoursesTab);
const MemoizedEnrollmentsTab = memo(EnrollmentsTab);
const MemoizedSuperAdminPanel = memo(SuperAdminPanel);
const MemoizedSuperAdminAnalyticsTab = memo(SuperAdminAnalyticsTab);
const MemoizedStudentsManagementTab = memo(StudentsManagementTab);
const MemoizedUnitsManagementTab = memo(UnitsManagementTab);

const MemoizedStudentBansTab = memo(StudentBansTab);
const MemoizedSecurityAlertsTab = memo(SecurityAlertsTab);
const MemoizedSecretRoomAdminPanel = memo(SecretRoomAdminPanel);
const MemoizedCriticalUnbanPanel = memo(CriticalUnbanPanel);
const MemoizedMonthlyLeaderboard = memo(MonthlyLeaderboard);
const MemoizedManageVideosTab = memo(ManageVideosTab);
const MemoizedManageFilesTab = memo(ManageFilesTab);
const MemoizedAdminBannerTab = memo(AdminBannerTab);
const MemoizedStaffHub = memo(StaffHub);
const MemoizedAnalyticsHub = memo(AnalyticsHub);
const MemoizedHonorRoll = memo(HonorRoll);

export function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { adminRole, isAdmin } = useAuth();
  
  // Handle unauthorized redirect from SuperAdminRoute
  useEffect(() => {
    if (location.state && (location.state as any).error === "unauthorized") {
      toast.error("Unauthorized access. You do not have permission to view that page.");
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);
  
  // Check if user can access courses (any admin role: admin, doctor, or super_admin)
  const canAccessCourses = isAdmin && (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin");
  const [activeTab, setActiveTab] = useState(() => {
    // Read URL params synchronously on first render to avoid flash of wrong tab
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const validTabs = [
      "courses", "summaries", "news", "quizzes", "units",
      "students", "appeals", "student_bans", "enrollments",
      "analytics", "page_management", "global_banner",
      "admin_management", "super_analytics", "security", "secret_room",
      "critical_unban", "monthly_leaderboard", "manage_videos", "manage_files", "staff_management", "analytics_hub", "honor_roll", "notifications"
    ];
    if (tabParam && validTabs.includes(tabParam)) {
      return tabParam;
    }
    return canAccessCourses ? "courses" : "summaries";
  });
  const [globalFilters, setGlobalFilters] = useState({
    subject: "",
    department: "",
    year: "",
  });
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);

  // Handle URL parameters for tab switching
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const courseParam = searchParams.get("course");
    const lectureIdParam = searchParams.get("lectureId");
    
    if (tabParam && ["courses", "summaries", "news", "quizzes", "students", "units", "student_bans", "monthly_leaderboard", "global_banner", "notifications"].includes(tabParam)) {
      // Route protection: prevent admins from accessing super_admin tabs via URL
      const restrictedTabs = ["critical_unban", "admin_management", "super_analytics"];
      if (restrictedTabs.includes(tabParam) && adminRole !== "super_admin") {
        setSearchParams({ tab: "courses" }, { replace: true });
        return;
      }

      setActiveTab(tabParam);
      
      // Clear URL params after handling
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, adminRole]);

  const summariesHook = useSummaries();
  const newsHook = useNews();
  const appealsHook = useAppeals();
  const [quizSearchTerm, setQuizSearchTerm] = useState("");
  const [quizCourseFilter, setQuizCourseFilter] = useState("");
  const quizzesHook = useQuizzes({ page: 1, searchTerm: quizSearchTerm, courseFilter: quizCourseFilter });

  // Apply global filters to all data
  const filteredSummaries = useMemo(() => {
    return summariesHook.summaries.filter((s) => {
      const matchSubject =
        !globalFilters.subject || s.subject === globalFilters.subject;
      const matchDepartment =
        !globalFilters.department || s.department === globalFilters.department;
      const matchYear = !globalFilters.year || s.year === globalFilters.year;
      return matchSubject && matchDepartment && matchYear;
    });
  }, [summariesHook.summaries, globalFilters]);

  const filteredNews = useMemo(() => {
    return newsHook.news.filter((n) => {
      const matchSubject =
        !globalFilters.subject || n.subject === globalFilters.subject;
      const matchDepartment =
        !globalFilters.department || n.department === globalFilters.department;
      const matchYear = !globalFilters.year || n.year === globalFilters.year;
      return matchSubject && matchDepartment && matchYear;
    });
  }, [newsHook.news, globalFilters]);

  const filteredQuizzes = useMemo(() => {
    return quizzesHook.quizzes.filter((q) => {
      const matchSubject =
        !globalFilters.subject || q.subject === globalFilters.subject;
      const matchDepartment =
        !globalFilters.department || q.department === globalFilters.department;
      const matchYear = !globalFilters.year || q.year === globalFilters.year;
      return matchSubject && matchDepartment && matchYear;
    });
  }, [quizzesHook.quizzes, globalFilters]);

  const filteredAppeals = useMemo(() => {
    return appealsHook.appeals.filter((a) => {
      let content: any = null;
      if (a.content_type === "summary") {
        content = summariesHook.summaries.find((s) => s.id === a.content_id);
      } else if (a.content_type === "news") {
        content = newsHook.news.find((n) => n.id === a.content_id);
      }

      if (content) {
        const matchSubject =
          !globalFilters.subject || content.subject === globalFilters.subject;
        const matchDepartment =
          !globalFilters.department ||
          content.department === globalFilters.department;
        const matchYear =
          !globalFilters.year || content.year === globalFilters.year;
        return matchSubject && matchDepartment && matchYear;
      }

      return (
        !globalFilters.subject &&
        !globalFilters.department &&
        !globalFilters.year
      );
    });
  }, [
    appealsHook.appeals,
    summariesHook.summaries,
    newsHook.news,
    globalFilters,
  ]);

  const isLoading = useMemo(
    () =>
      summariesHook.loading ||
      newsHook.loading ||
      appealsHook.loading ||
      quizzesHook.loading,
    [
      summariesHook.loading,
      newsHook.loading,
      appealsHook.loading,
      quizzesHook.loading,
    ]
  );

  const handleUpdateSummaryStatus = async (
    id: string,
    status: "approved" | "rejected"
  ) => {
    const oldSummary = summariesHook.summaries.find((s) => s.id === id);
    await summariesHook.updateStatus(id, status);

    if (status === "approved" && oldSummary) {
      // notifyAllUsers logic would go here if needed
    }
  };

  const handleCreateCourse = () => {
    setEditingCourse(null);
    setShowAddCourse(true);
  };

  const handleEditCourse = (course: any) => {
    setEditingCourse(course);
    setShowAddCourse(true);
  };

  const handleSaveCourse = () => {
    // Courses tab will refresh automatically
    setShowAddCourse(false);
    setEditingCourse(null);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case "courses":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedCoursesTab
            onCreateCourse={handleCreateCourse}
            onEditCourse={handleEditCourse}
          />
        ) : (
          <div className="p-8 text-center text-gray-500">
            You don't have permission to manage courses
          </div>
        );
      case "units":
        return <MemoizedUnitsManagementTab />;
      case "summaries":
        return (
          <MemoizedSummariesTab
            summaries={filteredSummaries}
            onUpdateStatus={handleUpdateSummaryStatus}
            onDeleteSummary={summariesHook.deleteSummary}
            onEditSummary={handleEditSummary}
            onClearAllSummaries={summariesHook.clearAllSummaries}
          />
        );
      case "news":
        return (
          <MemoizedNewsTab
            news={filteredNews}
            onToggleStatus={newsHook.toggleNewsStatus}
            onSetShowAddNews={newsHook.setShowAddNews}
            onDeleteNews={newsHook.deleteNews}
          />
        );
      case "appeals":
        return (
          <MemoizedAppealsTab
            appeals={filteredAppeals}
            onAcceptAppeal={appealsHook.acceptAppeal}
            onRejectAppeal={appealsHook.rejectAppeal}
            onDeleteAppeal={appealsHook.deleteAppeal}
          />
        );
      case "quizzes":
        return (
          <MemoizedQuizzesTab
            quizzes={quizzesHook.quizzes}
            totalCount={quizzesHook.totalCount}
            currentPage={quizzesHook.currentPage}
            totalPages={quizzesHook.totalPages}
            onPageChange={quizzesHook.setPage}
            onDeleteQuiz={quizzesHook.deleteQuiz}
            onUpdateStatus={quizzesHook.updateStatus}
            onSearch={setQuizSearchTerm}
            onCourseFilter={setQuizCourseFilter}
            isLoading={quizzesHook.loading}
          />
        );
      case "enrollments":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedEnrollmentsTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            You don't have permission to access payment verifications
          </div>
        );
      case "analytics":
        return (
          <MemoizedAdminAnalyticsPage
            onNavigate={(page) => navigate(page === "home" ? "/" : `/${page}`)}
          />
        );
      case "analytics_hub":
        return (adminRole === "doctor" || adminRole === "super_admin") ? (
          <MemoizedAnalyticsHub />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only teachers and super admins can access the diagnostic report
          </div>
        );
      case "page_management":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedPageManagementTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            You don't have permission to manage page settings
          </div>
        );
      case "admin_management":
        return adminRole === "super_admin" ? (
          <MemoizedSuperAdminPanel />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can manage other admins
          </div>
        );
      case "super_analytics":
        return adminRole === "super_admin" ? (
          <MemoizedSuperAdminAnalyticsTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can access detailed analytics
          </div>
        );
      case "students":
        return (
          <MemoizedStudentsManagementTab />
        );
      case "student_bans":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedStudentBansTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only admins can manage student bans
          </div>
        );
      case "security":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSecurityAlertsTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only admins can access security alerts
          </div>
        );
      case "secret_room":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSecretRoomAdminPanel />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only teachers and admins can manage secret room codes
          </div>
        );
      case "critical_unban":
        return adminRole === "super_admin" ? (
          <MemoizedCriticalUnbanPanel />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can perform critical unbans
          </div>
        );
      case "staff_management":
        return adminRole === "super_admin" ? (
          <MemoizedStaffHub />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can access staff management
          </div>
        );
      case "monthly_leaderboard":
        return adminRole === "super_admin" ? (
          <MemoizedMonthlyLeaderboard />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can access the monthly leaderboard
          </div>
        );
      case "honor_roll":
        return (adminRole === "doctor" || adminRole === "super_admin") ? (
          <MemoizedHonorRoll />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only teachers and super admins can access the Honor Roll Hub
          </div>
        );
      case "manage_videos":
        return adminRole === "super_admin" ? (
          <MemoizedManageVideosTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can manage all videos
          </div>
        );
      case "manage_files":
        return adminRole === "super_admin" ? (
          <MemoizedManageFilesTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only super admins can manage all files
          </div>
        );
      case "global_banner":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedAdminBannerTab />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only admins can manage the global banner
          </div>
        );
      case "notifications":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <AdminNotifications />
        ) : (
          <div className="p-8 text-center text-gray-500">
            Only admins and super admins can send notifications
          </div>
        );
      default:
        return null;
    }
  };

  const [editingSummary, setEditingSummary] =
    useState<SummaryWithRatings | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  const handleEditSummary = (summary: SummaryWithRatings) => {
    setEditingSummary(summary);
    setShowEditModal(true);
  };

  const handleSaveSummary = async (id: string, updates: any) => {
    await summariesHook.editSummary(id, updates);
    setShowEditModal(false);
    setEditingSummary(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="animate-spin rounded-full h-14 w-14 border-2 border-gold/30 border-t-gold" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-gold" />
            </div>
          </div>
          <div className="text-sm text-gray-400">Loading admin dashboard...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="ltr">
      {/* Premium Header */}
      <div className="glass-premium rounded-2xl p-6 border-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.3)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center shadow-[0_0_20px_rgba(226,183,85,0.08)]">
              <Shield className="w-6 h-6 text-gold" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Admin Dashboard
              </h1>
              <p className="text-sm text-gray-400 mt-0.5">
                Manage and review content, news, and quizzes
              </p>
            </div>
          </div>

          {/* Premium Filter Bar */}
          <div className="flex flex-wrap gap-2 bg-white/[0.03] p-3 rounded-xl border border-white/[0.06] shadow-inner">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-400 mr-2">
              <Filter className="w-4 h-4 text-gold/60" />
              <span>Filter:</span>
            </div>

            <select
              value={globalFilters.year}
              onChange={(e) =>
                setGlobalFilters((prev) => ({ ...prev, year: e.target.value }))
              }
              className="gold-select text-sm px-3 py-2 rounded-lg"
            >
              <option value="">All Levels</option>
              {ACADEMIC_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>

            <select
              value={globalFilters.department}
              onChange={(e) =>
                setGlobalFilters((prev) => ({
                  ...prev,
                  department: e.target.value,
                }))
              }
              className="gold-select text-sm px-3 py-2 rounded-lg"
            >
              <option value="">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              value={globalFilters.subject}
              onChange={(e) =>
                setGlobalFilters((prev) => ({
                  ...prev,
                  subject: e.target.value,
                }))
              }
              className="gold-select text-sm px-3 py-2 rounded-lg"
            >
              <option value="">All Subjects</option>
              <option value="English">English</option>
            </select>

            {(globalFilters.subject ||
              globalFilters.department ||
              globalFilters.year) && (
              <button
                onClick={() =>
                  setGlobalFilters({ subject: "", department: "", year: "" })
                }
                className="p-1.5 text-gray-500 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
                title="Clear Filters"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-6">
        <AdminSidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSearchParams({ tab });
          }}
          adminRole={adminRole}
          canAccessCourses={canAccessCourses}
        />

        <div className="flex-1 min-w-0 glass-premium rounded-2xl p-4 sm:p-6 border-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-colors">
          {/* Assistant Admin Mode badge */}
          {adminRole === "admin" && (
            <div className="mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gold bg-gold/[0.08] border border-gold/20 rounded-full shadow-[0_0_12px_rgba(226,183,85,0.06)]">
                <Shield className="w-3 h-3" />
                Assistant Admin Mode — Limited Access
              </span>
            </div>
          )}

          <Suspense fallback={<TabFallback />}>
            {renderTabContent()}
          </Suspense>
        </div>
      </div>

      <AddNewsModal
        showAddNews={newsHook.showAddNews}
        newNews={newsHook.newNews}
        onSetShowAddNews={newsHook.setShowAddNews}
        onSetNewNews={newsHook.setNewNews}
        onAddNews={(newsData, fileUrl, imageUrls, customCategory) =>
          newsHook.addNews(
            newsData,
            fileUrl,
            imageUrls,
            customCategory,
            globalFilters.subject || null,
            globalFilters.department || null,
            globalFilters.year || null
          )
        }
      />

      <EditSummaryModal
        summary={editingSummary}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={handleSaveSummary}
      />

      <AddCourseModal
        showAddCourse={showAddCourse}
        editingCourse={editingCourse}
        onClose={() => { setShowAddCourse(false); setEditingCourse(null); }}
        onSave={handleSaveCourse}
      />

      {import.meta.env.DEV && (
        <Suspense fallback={null}>
          <DevGodModeOverlay />
        </Suspense>
      )}
    </div>
  );
}

export default AdminDashboard;
