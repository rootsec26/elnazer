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

import { useQuizzes } from "../hooks/useQuizzes";
import { AddNewsModal } from "../components/AddNewsModal";
import { EditSummaryModal } from "../components/EditSummaryModal";
import { AddCourseModal } from "../components/AddCourseModal";
import { AdminSidebar } from "../components/AdminSidebar";
import { DEPARTMENTS } from "../constants/academic";
import { getSystemLabels } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import type { SummaryWithRatings } from "../types/database";
import { AdminNotifications } from "../components/AdminNotifications";
import { LOCAL_MONITOR_ENABLED, isDeveloperEmail } from "../constants/developer";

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
const SuperAdminControlPanel = lazy(() => import("../components/SuperAdminControlPanel").then(m => ({ default: m.SuperAdminControlPanel })));
const InactiveBacklogRadar = lazy(() => import("../components/InactiveBacklogRadar").then(m => ({ default: m.InactiveBacklogRadar })));
const PaymentRequestsTab = lazy(() => import("../components/PaymentRequestsTab").then(m => ({ default: m.PaymentRequestsTab })));
const AuraAdminTab = lazy(() => import("../components/AuraAdminTab").then(m => ({ default: m.AuraAdminTab })));
const TeacherProfileTab = lazy(() => import("../components/TeacherProfileTab").then(m => ({ default: m.TeacherProfileTab })));
const BookingsTab = lazy(() => import("../components/BookingsTab").then(m => ({ default: m.BookingsTab })));
const StagesManagementTab = lazy(() => import("../components/StagesManagementTab").then(m => ({ default: m.StagesManagementTab })));
const ActivationRequestsTab = lazy(() => import("../components/ActivationRequestsTab").then(m => ({ default: m.ActivationRequestsTab })));
const CommunityAdminTab = lazy(() => import("../components/CommunityAdminTab").then(m => ({ default: m.CommunityAdminTab })));
const BookStoreTab = lazy(() => import("../components/BookStoreTab").then(m => ({ default: m.BookStoreTab })));
const SupportTicketsTab = lazy(() => import("../components/SupportTicketsTab").then(m => ({ default: m.SupportTicketsTab })));
const AdminOverviewTab = lazy(() => import("../components/AdminOverviewTab").then(m => ({ default: m.AdminOverviewTab })));
const AmbitionsAdminTab = lazy(() => import("../components/AmbitionsAdminTab").then(m => ({ default: m.AmbitionsAdminTab })));
const OwnerMonitorPage = lazy(() => import("../components/OwnerMonitorPage").then(m => ({ default: m.OwnerMonitorPage })));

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
const MemoizedSuperAdminControlPanel = memo(SuperAdminControlPanel);
const MemoizedInactiveBacklogRadar = memo(InactiveBacklogRadar);
const MemoizedPaymentRequestsTab = memo(PaymentRequestsTab);
const MemoizedStagesManagementTab = memo(StagesManagementTab);
const MemoizedActivationRequestsTab = memo(ActivationRequestsTab);
const MemoizedCommunityAdminTab = memo(CommunityAdminTab);
const MemoizedBookStoreTab = memo(BookStoreTab);
const MemoizedSupportTicketsTab = memo(SupportTicketsTab);
const MemoizedAdminOverviewTab = memo(AdminOverviewTab);
const MemoizedAmbitionsAdminTab = memo(AmbitionsAdminTab);

export function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { adminRole, isAdmin, isRoot, user } = useAuth();
  const { language, t } = useLanguage();
  
  // Handle unauthorized redirect from SuperAdminRoute
  useEffect(() => {
    if (location.state && (location.state as any).error === "unauthorized") {
      toast.error(language === "ar" ? "وصول غير مصرح به. ليس لديك صلاحية لعرض هذه الصفحة." : "Unauthorized access. You do not have permission to view that page.");
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);
  
  // Local Owner Monitor gates: dev build + .env.local flag + owner email
  // (email comes from VITE_OWNER_MONITOR_EMAIL — never hardcoded).
  const ownerMonitorEnabled = LOCAL_MONITOR_ENABLED && isDeveloperEmail(user?.email);

  // Check if user can access courses (any admin role: admin, doctor, or super_admin)
  const canAccessCourses = isAdmin && (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin");
  const [activeTab, setActiveTab] = useState(() => {
    // Read URL params synchronously on first render to avoid flash of wrong tab
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const validTabs = [
      "courses", "summaries", "news", "quizzes", "units", "stages",
      "students", "appeals", "student_bans", "enrollments",
      "analytics", "page_management", "global_banner",
      "admin_management", "super_analytics", "security", "secret_room",
      "critical_unban", "monthly_leaderboard", "manage_videos", "manage_files", "staff_management", "analytics_hub", "honor_roll", "notifications", "super_control", "inactive_backlog", "payment_requests", "teacher_profile", "bookings", "activation_requests", "community", "book_store", "support_tickets", "overview", "ambitions", "owner-monitor"
    ];
    if (tabParam && validTabs.includes(tabParam)) {
      return tabParam;
    }
    if (adminRole === "super_admin" || adminRole === "admin") return "overview";
    return canAccessCourses ? "courses" : "summaries";
  });
  const [globalFilters, setGlobalFilters] = useState({
    subject: "",
    department: "",
    year: "",
    system: "",
  });
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);

  // Handle URL parameters for tab switching
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const courseParam = searchParams.get("course");
    const lectureIdParam = searchParams.get("lectureId");
    
    if (tabParam && ["courses", "summaries", "news", "quizzes", "students", "units", "stages", "student_bans", "monthly_leaderboard", "global_banner", "notifications", "teacher_profile", "bookings", "activation_requests", "community", "book_store", "support_tickets", "overview", "ambitions", "owner-monitor"].includes(tabParam)) {
      // Route protection: prevent admins from accessing super_admin tabs via URL
      const restrictedTabs = ["critical_unban", "admin_management", "super_analytics", "super_control"];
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
  const { systems: academicSystems, levelOptions: academicLevelOptions } = useAcademicSystems();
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
      const matchSystem = !globalFilters.system || ((s as any)?.system ?? "general") === globalFilters.system;
      return matchSubject && matchDepartment && matchYear && matchSystem;
    });
  }, [summariesHook.summaries, globalFilters]);

  const filteredNews = useMemo(() => {
    return newsHook.news.filter((n) => {
      const matchSubject =
        !globalFilters.subject || n.subject === globalFilters.subject;
      const matchDepartment =
        !globalFilters.department || n.department === globalFilters.department;
      const matchYear = !globalFilters.year || n.year === globalFilters.year;
      const matchSystem = !globalFilters.system || ((n as any)?.system ?? "general") === globalFilters.system;
      return matchSubject && matchDepartment && matchYear && matchSystem;
    });
  }, [newsHook.news, globalFilters]);

  const filteredQuizzes = useMemo(() => {
    return quizzesHook.quizzes.filter((q) => {
      const matchSubject =
        !globalFilters.subject || q.subject === globalFilters.subject;
      const matchDepartment =
        !globalFilters.department || q.department === globalFilters.department;
      const matchYear = !globalFilters.year || q.year === globalFilters.year;
      const matchSystem = !globalFilters.system || ((q as any)?.system ?? "general") === globalFilters.system;
      return matchSubject && matchDepartment && matchYear && matchSystem;
    });
  }, [quizzesHook.quizzes, globalFilters]);

  const isLoading = useMemo(
    () =>
      summariesHook.loading ||
      newsHook.loading ||
      quizzesHook.loading,
    [
      summariesHook.loading,
      newsHook.loading,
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
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة الكورسات" : "You don't have permission to manage courses"}
          </div>
        );
      case "units":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedUnitsManagementTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة الوحدات" : "You don't have permission to manage units"}
          </div>
        );
      case "stages":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedStagesManagementTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة المراحل الدراسية" : "You don't have permission to manage stage cards"}
          </div>
        );
      case "summaries":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSummariesTab
            summaries={filteredSummaries}
            onUpdateStatus={handleUpdateSummaryStatus}
            onDeleteSummary={summariesHook.deleteSummary}
            onEditSummary={handleEditSummary}
            onClearAllSummaries={summariesHook.clearAllSummaries}
            onSummaryAdded={summariesHook.fetchSummaries}
          />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة الملخصات" : "You don't have permission to manage summaries"}
          </div>
        );
      case "news":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedNewsTab
            news={filteredNews}
            onToggleStatus={newsHook.toggleNewsStatus}
            onSetShowAddNews={newsHook.setShowAddNews}
            onDeleteNews={newsHook.deleteNews}
          />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة الأخبار" : "You don't have permission to manage news"}
          </div>
        );
      case "appeals":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedAppealsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة الاستئنافات" : "Only admins can manage appeals"}
          </div>
        );
      case "quizzes":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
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
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة الاختبارات" : "You don't have permission to manage quizzes"}
          </div>
        );
      case "enrollments":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedEnrollmentsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية للوصول إلى التحقق من المدفوعات" : "You don't have permission to access payment verifications"}
          </div>
        );
      case "payment_requests":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedPaymentRequestsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية للوصول إلى طلبات الدفع" : "You don't have permission to access payment requests"}
          </div>
        );
      case "bookings":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <BookingsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لعرض طلبات الحجز" : "You don't have permission to view booking requests"}
          </div>
        );
      case "analytics":
        return (adminRole === "doctor" || adminRole === "super_admin") ? (
          <MemoizedAdminAnalyticsPage
            onNavigate={(page) => navigate(page === "home" ? "/" : `/${page}`)}
          />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمعلمين ومديري النظام فقط الوصول إلى التحليلات" : "Only teachers and super admins can access analytics"}
          </div>
        );
      case "analytics_hub":
        return (adminRole === "doctor" || adminRole === "super_admin") ? (
          <MemoizedAnalyticsHub />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمعلمين ومديري النظام فقط الوصول إلى التقرير التشخيصي" : "Only teachers and super admins can access the diagnostic report"}
          </div>
        );
      case "page_management":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedPageManagementTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية لإدارة إعدادات الصفحة" : "You don't have permission to manage page settings"}
          </div>
        );
      case "admin_management":
        return adminRole === "super_admin" ? (
          <MemoizedSuperAdminPanel />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط إدارة المديرين الآخرين" : "Only super admins can manage other admins"}
          </div>
        );
      case "super_analytics":
        return adminRole === "super_admin" ? (
          <MemoizedSuperAdminAnalyticsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط الوصول إلى التحليلات التفصيلية" : "Only super admins can access detailed analytics"}
          </div>
        );
      case "super_control":
        return adminRole === "super_admin" ? (
          <MemoizedSuperAdminControlPanel />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط الوصول إلى لوحة التحكم الرئيسية" : "Only super admins can access the master control panel"}
          </div>
        );
      case "inactive_backlog":
        return adminRole === "super_admin" ? (
          <MemoizedInactiveBacklogRadar />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط الوصول إلى رادار غير النشطين والمتأخرين" : "Only super admins can access the Inactive & Backlog Radar"}
          </div>
        );
      case "students":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedStudentsManagementTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة الطلاب" : "Only admins can manage students"}
          </div>
        );
      case "community":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedCommunityAdminTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة المجتمع" : "Only admins can manage the community"}
          </div>
        );
      case "activation_requests":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedActivationRequestsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط مراجعة طلبات التفعيل" : "Only admins can review activation requests"}
          </div>
        );
      case "student_bans":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedStudentBansTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة حظر الطلاب" : "Only admins can manage student bans"}
          </div>
        );
      case "security":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSecurityAlertsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط الوصول إلى تنبيهات الأمان" : "Only admins can access security alerts"}
          </div>
        );
      case "secret_room":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSecretRoomAdminPanel />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمعلمين والمديرين فقط إدارة أكواد الغرفة السرية" : "Only teachers and admins can manage secret room codes"}
          </div>
        );
      case "critical_unban":
        return adminRole === "super_admin" ? (
          <MemoizedCriticalUnbanPanel />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط تنفيذ عمليات إلغاء الحظر الحرجة" : "Only super admins can perform critical unbans"}
          </div>
        );
      case "staff_management":
        return adminRole === "super_admin" ? (
          <MemoizedStaffHub />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط الوصول إلى إدارة الموظفين" : "Only super admins can access staff management"}
          </div>
        );
      case "monthly_leaderboard":
        return adminRole === "super_admin" ? (
          <MemoizedMonthlyLeaderboard />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط الوصول إلى لوحة الصدارة الشهرية" : "Only super admins can access the monthly leaderboard"}
          </div>
        );
      case "honor_roll":
        return (adminRole === "doctor" || adminRole === "super_admin") ? (
          <MemoizedHonorRoll />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمعلمين ومديري النظام فقط الوصول إلى مركز قائمة الشرف" : "Only teachers and super admins can access the Honor Roll Hub"}
          </div>
        );
      case "manage_videos":
        return adminRole === "super_admin" ? (
          <MemoizedManageVideosTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط إدارة جميع الفيديوهات" : "Only super admins can manage all videos"}
          </div>
        );
      case "manage_files":
        return adminRole === "super_admin" ? (
          <MemoizedManageFilesTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن لمدير النظام فقط إدارة جميع الملفات" : "Only super admins can manage all files"}
          </div>
        );
      case "global_banner":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedAdminBannerTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة البانر العام" : "Only admins can manage the global banner"}
          </div>
        );
      case "auraai":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <AuraAdminTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة AuraAI" : "Only admins can manage AuraAI"}
          </div>
        );
      case "teacher_profile":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <TeacherProfileTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة ملف المدرس" : "Only admins can manage the teacher profile"}
          </div>
        );
      case "book_store":
        return (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedBookStoreTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "ليس لديك صلاحية للوصول إلى متجر الكتب" : "You don't have permission to access the book store"}
          </div>
        );
      case "overview":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedAdminOverviewTab onNavigateTab={(tab) => { setActiveTab(tab); setSearchParams({ tab }); }} />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط عرض النظرة العامة" : "Only admins can view the overview"}
          </div>
        );
      case "ambitions":
        return isRoot ? (
          <MemoizedAmbitionsAdminTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "هذا القسم خاص بالمالك فقط" : "This section is owner-only"}
          </div>
        );
      case "owner-monitor":
        return ownerMonitorEnabled ? (
          <OwnerMonitorPage />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "هذا القسم متاح فقط في بيئة التطوير المحلية" : "This section is only available in the local development environment"}
          </div>
        );
      case "support_tickets":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <MemoizedSupportTicketsTab />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين فقط إدارة بلاغات الدعم" : "Only admins can manage support tickets"}
          </div>
        );
      case "notifications":
        return (adminRole === "super_admin" || adminRole === "admin") ? (
          <AdminNotifications />
        ) : (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            {language === "ar" ? "يمكن للمديرين ومديري النظام فقط إرسال الإشعارات" : "Only admins and super admins can send notifications"}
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
      <div className="min-h-screen bg-slate-50 dark:bg-white/[0.04] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="animate-spin rounded-full h-14 w-14 border-2 border-blue-200 dark:border-blue-400/30 border-t-blue-600" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <div className="text-sm text-slate-500 dark:text-slate-400">{language === "ar" ? "جاري تحميل لوحة الإدارة..." : "Loading admin dashboard..."}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/80 dark:bg-[#090d16] text-slate-800 dark:text-slate-100 p-6" dir="ltr">
      {/* Premium Header */}
      <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none rounded-3xl p-6 md:p-8 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                {language === "ar" ? "لوحة الإدارة" : "Admin Dashboard"}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {language === "ar" ? "إدارة ومراجعة المحتوى والأخبار والاختبارات" : "Manage and review content, news, and quizzes"}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap gap-2 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-xl border border-slate-100 dark:border-white/10">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400 mr-2">
              <Filter className="w-4 h-4 text-blue-500" />
              <span>{language === "ar" ? "تصفية:" : "Filter:"}</span>
            </div>

            <select
              value={globalFilters.year}
              onChange={(e) =>
                setGlobalFilters((prev) => ({ ...prev, year: e.target.value }))
              }
              className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-sm px-3 py-2 rounded-xl hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            >
              <option value="">{language === "ar" ? "جميع المستويات" : "All Levels"}</option>
              {academicLevelOptions.map((level) => (
                <option key={level.value} value={level.value}>
                  {language === "ar" ? level.ar : level.en}
                </option>
              ))}
            </select>

            <select
              value={globalFilters.system}
              onChange={(e) =>
                setGlobalFilters((prev) => ({ ...prev, system: e.target.value }))
              }
              className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-sm px-3 py-2 rounded-xl hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            >
              <option value="">{language === "ar" ? "جميع الأنظمة" : "All Systems"}</option>
              {academicSystems.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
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
              className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-sm px-3 py-2 rounded-xl hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            >
              <option value="">{language === "ar" ? "جميع الأقسام" : "All Departments"}</option>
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
              className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-sm px-3 py-2 rounded-xl hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            >
              <option value="">{language === "ar" ? "جميع المواد" : "All Subjects"}</option>
              <option value="English">English</option>
            </select>

            {(globalFilters.subject ||
              globalFilters.department ||
              globalFilters.year ||
              globalFilters.system) && (
              <button
                onClick={() =>
                  setGlobalFilters({ subject: "", department: "", year: "", system: "" })
                }
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50"
                title={language === "ar" ? "مسح الفلاتر" : "Clear Filters"}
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
          isGhostOwner={!!isRoot}
          showLocalMonitor={ownerMonitorEnabled}
        />

        <div className="flex-1 min-w-0 bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none rounded-3xl p-4 sm:p-6 transition-colors">
          {/* Assistant Admin Mode badge */}
          {adminRole === "admin" && (
            <div className="mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-full">
                <Shield className="w-3 h-3" />
                {language === "ar" ? "وضع مساعد الإدارة — صلاحيات محدودة" : "Assistant Admin Mode — Limited Access"}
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
