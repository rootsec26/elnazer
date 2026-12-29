import { useEffect, Suspense, lazy, useState, useCallback, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { GlossaryProvider, useGlossaryContext } from "./contexts/GlossaryContext";
import { NotificationProvider } from "./components/NotificationManager";
import { Layout } from "./components/Layout";
import { OnboardingModal } from "./components/OnboardingModal";
import { GlossarySidePanel } from "./components/GlossarySidePanel";
import ErrorBoundary from "./components/ErrorBoundary";
import { AuthGuard, SuperAdminRoute } from "./components/AuthGuard";
import { IntroSplash } from "./components/intro/IntroSplash";
import { DeviceProtectionWrapper } from "./components/DeviceProtectionWrapper";
import { SmartWelcomeNotification, useShouldShowWelcome } from "./components/SmartWelcomeNotification";
const DevImpersonationBanner = import.meta.env.DEV ? lazy(() => import("./components/DevImpersonationBanner").then(m => ({ default: m.DevImpersonationBanner }))) : () => null;

import { ToastContainer } from "./components/ui/Toast";
import { Toaster } from "react-hot-toast";
import { BanAllowlistGuard, useBanRestriction } from "./components/BanAllowlistGuard";
import { useRoutePersistence, loadSavedRoute, isExcludedRoute, ONE_HOUR_MS } from "./hooks/useRoutePersistence";
import { useSessionTracker } from "./hooks/useSessionTracker";
import { useContentProtection } from "./hooks/useContentProtection";
import { useDevToolsBlocker } from "./hooks/useDevToolsBlocker";
import { useAccountActivation } from "./hooks/useAccountActivation";
import { getActivationRedirect } from "./lib/accountActivation";
import { ensureStageSystemsLoaded } from "./lib/stageSystems";
import { recordDeviceTelemetry } from "./lib/deviceTelemetry";

// Eager load critical pages, lazy load others for better performance
import AddSummaryPage from "./pages/AddSummaryPage";
import AddLessonPage from "./pages/AddLessonPage";
const HomePage = lazy(() => import("./pages/HomePage"));
const UnitPage = lazy(() => import("./pages/UnitPage"));
const EditSummaryPage = lazy(() => import("./pages/EditSummaryPage"));

// Lazy load less critical pages
const SummaryDetailPage = lazy(() => import("./pages/SummaryDetailPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignUpPage = lazy(() => import("./pages/SignUpPage"));
const AuthCallbackPage = lazy(() => import("./pages/AuthCallbackPage"));
const DesktopAuthPage = lazy(() => import("./pages/DesktopAuthPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const NoInternetPage = lazy(() => import("./pages/NoInternetPage"));
const DownloadPage = lazy(() => import("./pages/DownloadPage"));
const NewsPage = lazy(() => import("./pages/NewsPage"));
const SubjectsPage = lazy(() => import("./pages/SubjectsPage"));
const SubjectSummariesPage = lazy(() => import("./pages/SubjectSummariesPage"));
const SummariesListPage = lazy(() => import("./pages/SummariesListPage"));
const QuizDashboardPage = lazy(() => import("./pages/QuizDashboardPage"));
const QuizPlayPage = lazy(() => import("./pages/QuizPlayPage"));
const QuizExamPage = lazy(() => import("./pages/QuizExamPage"));
const QuizAttemptsPage = lazy(() => import("./pages/QuizAttemptsPage"));
const QuizResultPage = lazy(() => import("./pages/QuizResultPage"));
// Secondary Education System Pages
const LevelPage = lazy(() => import("./pages/LevelPage"));
const StageGradesPage = lazy(() => import("./pages/StageGradesPage"));
const UnitContentPage = lazy(() => import("./pages/UnitContentPage"));
// Course-related pages
const CoursesPage = lazy(() => import("./pages/CoursesPage"));
const CourseDetailPage = lazy(() => import("./pages/CourseDetailPage"));
const InstructorDashboard = lazy(() => import("./pages/InstructorDashboard"));
const AdminCoursePage = lazy(() => import("./pages/AdminCoursePage"));

const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const MySpacePage = lazy(() => import("./pages/MySpacePage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const PrivacyDetailsPage = lazy(() => import("./pages/PrivacyDetailsPage"));
const SecurityWarningPage = lazy(() => import("./pages/SecurityWarningPage"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const Gamification = lazy(() => import("./pages/Gamification"));
const MonthlyLeaderboardPage = lazy(() => import("./pages/MonthlyLeaderboardPage"));
const StudentNotebook = lazy(() => import("./pages/StudentNotebook"));
const WeakPointsDashboard = lazy(() => import("./components/WeakPointsDashboard"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const MistakeReviewHub = lazy(() => import("./components/MistakeReviewHub").then(m => ({ default: m.MistakeReviewHub })));
const AuraPage = lazy(() => import("./pages/AuraPage"));
const AuraTutorMode = lazy(() => import("./components/aura/AuraTutorMode"));
const AuraFreeChat = lazy(() => import("./components/aura/AuraFreeChat"));
const TeacherPage = lazy(() => import("./pages/TeacherPage"));
const ParentReportPage = lazy(() => import("./pages/ParentReportPage"));
const AuraHistoryPage = lazy(() => import("./pages/AuraHistoryPage").then(m => ({ default: m.AuraHistoryPage })));
const BookingPage = lazy(() => import("./pages/BookingPage"));
const SubjectComingSoonPage = lazy(() => import("./pages/SubjectComingSoonPage"));
const SecretRoomEnterPage = lazy(() => import("./pages/secret-room/SecretRoomEnterPage"));
const SecretRoomPage = lazy(() => import("./pages/secret-room/SecretRoomPage"));
const SecretRoomVaultPage = lazy(() => import("./pages/secret-room/SecretRoomVaultPage"));
const SecretRoomDailyPage = lazy(() => import("./pages/secret-room/SecretRoomDailyPage"));
const VertexPage = lazy(() => import("./pages/VertexPage"));
const BookStorePage = lazy(() => import("./pages/BookStorePage"));
// Dev Command Center — compiled out of production builds entirely.
const DevMonitorPage = import.meta.env.DEV
  ? lazy(() => import("./pages/DevMonitorPage"))
  : null;

// Lazy load non-essential components (deferred to after main UI)
const SecurityNotifications = lazy(() => import("./components/SecurityNotifications"));
const BannedPage = lazy(() => import("./pages/BannedPage").then(m => ({ default: m.BannedPage })));
const VerificationPage = lazy(() => import("./pages/VerificationPage"));

// Protected Route Component - Now using AuthGuard for enhanced security
function ProtectedRoute({
  children,
  adminOnly = false,
  allowStudentModerator = false,
}: {
  children: JSX.Element;
  adminOnly?: boolean;
  allowStudentModerator?: boolean;
}) {
  return (
    <AuthGuard
      requireAuth={true}
      requireAdmin={adminOnly}
      allowStudentModerator={allowStudentModerator}
    >
      {children}
    </AuthGuard>
  );
}

// Instructor route - requires an authorized instructor/admin role
function InstructorRoute({ children }: { children: JSX.Element }) {
  return (
    <AuthGuard requireAuth={true}>
      <InstructorRoleGate>{children}</InstructorRoleGate>
    </AuthGuard>
  );
}

function InstructorRoleGate({ children }: { children: JSX.Element }) {
  const { adminRole } = useAuth();
  if (adminRole !== "doctor" && adminRole !== "super_admin" && adminRole !== "admin") {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppContent() {
  // 1. ALL HOOKS MUST BE DECLARED FIRST AT THE VERY TOP
  useSessionTracker();
  const { user, loading, academicLevelVerified, isAdminLoading, isRoot } = useAuth();
  const { status: accountStatus } = useAccountActivation();
  const location = useLocation();
  const navigate = useNavigate();
  const [showOnboarding, setShowOnboarding] = useState(false);
  // Skip splash screen on auth callback pages (white screen fix)
  const hasAuthCode = new URLSearchParams(window.location.search).has('code');
  const [showSplash, setShowSplash] = useState(
    (() => {
      if (hasAuthCode || window.location.pathname.startsWith('/auth/')) return false;
      // Skip splash if a saved route is about to be restored (avoids flash)
      if (!isExcludedRoute(window.location.pathname)) {
        const saved = loadSavedRoute();
        if (saved && Date.now() - saved.timestamp < ONE_HOUR_MS) {
          const fullCurrent = window.location.pathname + window.location.search;
          if (fullCurrent !== saved.path) return false;
        }
      }
      return true;
    })()
  );
  const shouldShowWelcome = useShouldShowWelcome();
  const { toggleGlossary } = useGlossaryContext();
  const [deferredLoad, setDeferredLoad] = useState(false);
  const hasRestoredRef = useRef(false);
  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Persist the current route on every navigation (tracking only — restoration is synchronous below)
  useRoutePersistence();

  // Hydrate the dynamic academic-stage registry (stage_cards → systems) once,
  // so /level/<slug> routes and stage dropdowns work on direct page loads.
  useEffect(() => {
    ensureStageSystemsLoaded();
  }, []);

  // Move useEffects UP here after the initial hooks

  // Defer non-essential data loading until after main UI is painted
  useEffect(() => {
    if (!loading && user) {
      // Use requestIdleCallback to defer non-critical work until browser is idle
      const scheduleDeferredLoad = () => {
        if ('requestIdleCallback' in window) {
          (window as any).requestIdleCallback(() => {
            setDeferredLoad(true);
          }, { timeout: 2000 }); // Max 2s delay
        } else {
          // Fallback: defer with setTimeout
          setTimeout(() => setDeferredLoad(true), 100);
        }
      };
      scheduleDeferredLoad();
    }
  }, [loading, user]);

  // Record device/session telemetry once per tab session (fire-and-forget)
  useEffect(() => {
    if (!loading && user?.id) {
      void recordDeviceTelemetry(user.id);
    }
  }, [loading, user?.id]);

  // Defer analytics tracking to after page load (non-blocking)
  useEffect(() => {
    if (!loading && user && deferredLoad) {
      import("./hooks/useAnalytics").then(({ useAnalytics }) => {
        // Analytics is initialized via the hook, but we track page views here
        // This is deferred to not block the main UI
      }).catch(() => {});
    }
  }, [loading, user, deferredLoad]);

  // Check if user needs onboarding
  useEffect(() => {
    if (!user || loading) {
      setShowOnboarding(false);
      return;
    }

    // Ghost owner / root account skips onboarding entirely.
    if (isRoot) {
      setShowOnboarding(false);
      return;
    }

    // Wait for the server-side verification (get_user_initial_data RPC) to finish.
    // Without it, academicLevelVerified is still null and we'd flash the modal
    // for users who have already completed onboarding.
    if (isAdminLoading) return;

    // Rejected/suspended students must not see onboarding — the activation
    // guard routes them to /verify-account. Pending/unverified students still
    // complete onboarding FIRST; the gate holds them at /verify-account after.
    if (user && accountStatus === null) return;
    if (
      user &&
      accountStatus &&
      !accountStatus.is_admin &&
      (accountStatus.account_status === "rejected" ||
        accountStatus.account_status === "suspended")
    ) {
      setShowOnboarding(false);
      return;
    }

    // SERVER-VERIFIED source of truth (profiles table via SECURITY DEFINER RPC).
    // user_metadata is NEVER trusted here — it lives in localStorage and can be
    // edited via DevTools to bypass onboarding.
    if (academicLevelVerified) {
      setShowOnboarding(false);
    } else {
      // Fail closed: no verified academic level on the server → force onboarding
      setShowOnboarding(true);
    }
  }, [user, loading, isAdminLoading, isRoot, academicLevelVerified, accountStatus]);

  // Username is OPTIONAL — students set it from Profile or the community
  // page whenever they want. No forced onboarding modal.

  // Disable the browser's scroll restoration so a reload doesn't land
  // mid-page; manual scrolling by the user is unaffected.
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Scroll to top on route change — unless the URL carries an explicit hash
  // the user (or a deep link) actually asked for.
  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  // Keyboard shortcut for glossary (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggleGlossary();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleGlossary]);

  // Global ban allowlist guard — mounted in App() around AppContent
  const { isBanned: accountRestricted } = useBanRestriction();

  // Content protection on sensitive pages (quizzes, courses) — disables right-click, text selection, dev tools shortcuts
  const isSensitiveRoute = /^\/(quizzes|quiz-play\/|quiz-exam\/|courses)/.test(location.pathname);
  useContentProtection(isSensitiveRoute);

  // Global React DevTools neutralizer (production only)
  useDevToolsBlocker();

  // Clean up URL auth params after session is established (prevents white screen on refresh)
  // AuthCallbackPage handles its own redirect after code exchange, so we only
  // clean up stray params on non-callback routes to avoid competing navigations.
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('code') || urlParams.has('access_token')) {
      // Only clean up if we're NOT on a callback page (those handle their own flow)
      const pathname = window.location.pathname;
      if (!pathname.startsWith('/auth/callback') && !pathname.startsWith('/auth/v1/callback') && !pathname.startsWith('/auth/desktop')) {
        navigate('/', { replace: true });
      }
    }
  }, [navigate]);

  // Public parent report — standalone page, no Layout/sidebar/splash/guards.
  // Rendered before route restoration, splash, and the protected tree so a
  // parent with no account sees only the report.
  if (location.pathname.startsWith("/parent-report/")) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        }
      >
        <ErrorBoundary>
          <ParentReportPage />
        </ErrorBoundary>
      </Suspense>
    );
  }

  // Public Android download page — no splash/sidebar/auth gate.
  if (location.pathname === "/download" || location.pathname.startsWith("/download/")) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B1F4B] flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400"></div>
          </div>
        }
      >
        <ErrorBoundary>
          <DownloadPage />
        </ErrorBoundary>
      </Suspense>
    );
  }

  // Secret Room — fully standalone immersive pages: no splash, no Layout
  // (sidebar/navbar), no onboarding modal. Access is enforced inside each
  // page by SecretRoomAccessGate (server-side check_secret_room_access RPC,
  // falling back to the existing session unlock flag).
  if (location.pathname === "/secret-room" || location.pathname.startsWith("/secret-room/")) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 bg-[#05030a] flex items-center justify-center">
            <div className="h-12 w-12 rounded-full border-2 border-amber-200/20 border-t-amber-200 animate-spin"></div>
          </div>
        }
      >
        <ErrorBoundary>
          <Routes>
            <Route path="/secret-room/enter" element={<SecretRoomEnterPage />} />
            <Route path="/secret-room/vault" element={<SecretRoomVaultPage />} />
            <Route path="/secret-room/daily" element={<SecretRoomDailyPage />} />
            <Route path="/secret-room" element={<SecretRoomPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </Suspense>
    );
  }

  // ---- Synchronous route restoration (fires during render, BEFORE splash/default route) ----
  if (!hasRestoredRef.current) {
    hasRestoredRef.current = true;
    if (!isExcludedRoute(location.pathname)) {
      const saved = loadSavedRoute();
      if (saved && Date.now() - saved.timestamp < ONE_HOUR_MS) {
        // If we already happen to be on the saved path, no redirect needed
        const fullCurrent = location.pathname + location.search;
        if (fullCurrent !== saved.path) {
          return <Navigate to={saved.path} replace />;
        }
      }
    }
  }
  
  if (showSplash) {
    return <IntroSplash onComplete={handleSplashComplete} />;
  }
  
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 dark:border-amber-500 mx-auto"></div>
          <p className="mt-4 text-slate-500 dark:text-muted-foreground">
            Loading...
          </p>
        </div>
      </div>
    );
  }

  // Account activation gate: pending/rejected/suspended students may only use
  // public pages and /verify-account. Status is re-read from the DB on route
  // changes, window focus, and every 30s so admin actions apply immediately.
  if (user && !isAdminLoading && accountStatus === null) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 dark:border-amber-500"></div>
      </div>
    );
  }
  const activationRedirect = getActivationRedirect(accountStatus, location.pathname);
  if (activationRedirect) {
    // Unverified students who still owe onboarding steps get the modal first
    // (it overlays the whole screen); once it saves and reloads, the gate
    // below routes them to /verify-account — no platform access in between.
    if (showOnboarding) {
      return <OnboardingModal isOpen onComplete={() => setShowOnboarding(false)} />;
    }
    return <Navigate to={activationRedirect} replace />;
  }

  return (
    <>
      <DeviceProtectionWrapper>
        <Layout>
          <Suspense
          fallback={
            <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
              <div className="text-center">
                <div className="animate-pulse">
                  <div className="w-12 h-12 bg-blue-600/20 rounded-full mx-auto mb-4"></div>
                  <div className="h-4 bg-slate-200 rounded w-32 mx-auto mb-2"></div>
                  <div className="h-3 bg-slate-200 rounded w-24 mx-auto"></div>
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Loading page...
                </p>
              </div>
            </div>
          }
        >
          <ErrorBoundary>
            <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route
              path="/news"
              element={
                <NewsPage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:courseId" element={<CourseDetailPage />} />
            <Route
              path="/book-store"
              element={
                <ProtectedRoute>
                  <BookStorePage />
                </ProtectedRoute>
              }
            />
            {/* Secondary Education System Routes */}
            <Route path="/stage/:stageId" element={<StageGradesPage />} />
            <Route path="/level/:levelId" element={<LevelPage />} />
            <Route path="/level/:levelId/unit/:unitId" element={<UnitPage />} />
            <Route
              path="/level/:levelId/unit/:unitId/content"
              element={<UnitContentPage />}
            />
            <Route
              path="/subjects"
              element={
                <SubjectsPage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route
              path="/subjects/:subjectId"
              element={
                <SubjectSummariesPageWrapper
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route
              path="/quizzes"
              element={
                <ProtectedRoute>
                  <QuizDashboardPage
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz-play/:quizId"
              element={
                <ProtectedRoute>
                  <QuizPlayPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz-exam/:quizId"
              element={
                <ProtectedRoute>
                  <QuizExamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz-attempts"
              element={
                <ProtectedRoute>
                  <QuizAttemptsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quiz/result/:quizId"
              element={
                <ProtectedRoute>
                  <QuizResultPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/add"
              element={
                <ProtectedRoute adminOnly allowStudentModerator>
                  <AddSummaryPage
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/summaries"
              element={
                <ProtectedRoute>
                  <SummariesListPage
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/edit/:summaryId"
              element={
                <ProtectedRoute>
                  <EditSummaryPageWrapper
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/summary/:summaryId"
              element={
                <SummaryDetailPageWrapper
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route
              path="/login"
              element={
                <LoginPage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route
              path="/signup"
              element={
                <SignUpPage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route path="/auth/v1/callback" element={<AuthCallbackPage />} />
            <Route path="/auth/desktop" element={<DesktopAuthPage />} />
            <Route
              path="/reset-password"
              element={
                <ResetPasswordPage
                  onNavigate={(page: string, id?: string) => {
                    navigate(id ? `/${page}/${id}` : `/${page}`);
                  }}
                />
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/super-panel"
              element={
                <ProtectedRoute adminOnly>
                  <SuperAdminRoute>
                    <AdminDashboard />
                  </SuperAdminRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/add-lesson"
              element={
                <ProtectedRoute adminOnly>
                  <AddLessonPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/courses/:courseId"
              element={
                <ProtectedRoute adminOnly>
                  <AdminCoursePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor"
              element={
                <InstructorRoute>
                  <InstructorDashboard />
                </InstructorRoute>
              }
            />
            <Route
              path="/student-dashboard"
              element={
                <ProtectedRoute>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gamification"
              element={
                <ProtectedRoute>
                  <Gamification />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notebook"
              element={
                <ProtectedRoute>
                  <StudentNotebook />
                </ProtectedRoute>
              }
            />
            <Route
              path="/weak-points"
              element={
                <ProtectedRoute>
                  <WeakPointsDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/monthly-leaderboard"
              element={
                <ProtectedRoute>
                  <MonthlyLeaderboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/community"
              element={
                <ProtectedRoute>
                  <VertexPage />
                </ProtectedRoute>
              }
            />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/privacy/details" element={<PrivacyDetailsPage />} />
            <Route path="/no-internet" element={<NoInternetPage />} />
            <Route path="/security-warning" element={<SecurityWarningPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-space"
              element={
                <ProtectedRoute>
                  <MySpacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage
                    onBack={() => navigate("/")}
                    onNavigate={(page: string, id?: string) => {
                      navigate(id ? `/${page}/${id}` : `/${page}`);
                    }}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mistakes"
              element={
                <ProtectedRoute>
                  <MistakeReviewHub />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aura"
              element={
                <ProtectedRoute>
                  <AuraPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aura/tutor"
              element={
                <ProtectedRoute>
                  <AuraTutorMode />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aura/chat"
              element={
                <ProtectedRoute>
                  <AuraFreeChat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aura/chat/:conversationId"
              element={
                <ProtectedRoute>
                  <AuraFreeChat />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aura/history"
              element={
                <ProtectedRoute>
                  <AuraHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route path="/teacher" element={<TeacherPage />} />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/biology" element={<SubjectComingSoonPage />} />
            <Route path="/arabic" element={<SubjectComingSoonPage />} />
            <Route path="/banned" element={<BannedPage />} />
            <Route
              path="/verify-account"
              element={
                <ProtectedRoute>
                  <VerificationPage />
                </ProtectedRoute>
              }
            />
            {import.meta.env.DEV && DevMonitorPage && (
              <Route
                path="/dev-monitor"
                element={
                  <Suspense fallback={null}>
                    <DevMonitorPage />
                  </Suspense>
                }
              />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </Suspense>
        </Layout>
      </DeviceProtectionWrapper>

      <OnboardingModal
        isOpen={showOnboarding}
        onComplete={() => setShowOnboarding(false)}
      />

      {/* Smart Welcome Notification */}
      {shouldShowWelcome && user && !showOnboarding && !showSplash && (
        <SmartWelcomeNotification />
      )}

      {/* Glossary Side Panel - Accessible from any page */}
      <GlossarySidePanel />

      {/* Security Notifications - Deferred: only load after main UI paints */}
      {deferredLoad && (
        <Suspense fallback={null}>
          <SecurityNotifications />
        </Suspense>
      )}
      
      {/* Toast Notifications Container */}
      <ToastContainer />
      {/* react-hot-toast container — required for toast.* calls app-wide */}
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "hsl(var(--popover))",
            color: "hsl(var(--popover-foreground))",
            border: "1px solid hsl(var(--border))",
          },
        }}
      />
    </>
  );
}

// Helper component to extract summaryId from URL params
function SummaryDetailPageWrapper({
  onNavigate,
}: {
  onNavigate: (page: string, id?: string) => void;
}) {
  const { summaryId } = useParams<{ summaryId: string }>();
  return (
    <SummaryDetailPage summaryId={summaryId || ""} onNavigate={onNavigate} />
  );
}

// Helper component to extract subjectId and level query param from URL
function SubjectSummariesPageWrapper({
  onNavigate,
}: {
  onNavigate: (page: string, id?: string) => void;
}) {
  const { subjectId } = useParams<{ subjectId: string }>();
  const [searchParams] = useSearchParams();
  const level = searchParams.get("level");
  return (
    <SubjectSummariesPage
      subjectId={subjectId || ""}
      level={level || undefined}
      onNavigate={onNavigate}
    />
  );
}

function EditSummaryPageWrapper({
  onNavigate,
}: {
  onNavigate: (page: string, id?: string) => void;
}) {
  const { summaryId } = useParams<{ summaryId: string }>();
  // Pass key to force re-mount when ID changes
  return <EditSummaryPage key={summaryId} onNavigate={onNavigate} />;
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <DevImpersonationBanner />
          <ThemeProvider>
            <LanguageProvider>
              <NotificationProvider>
                <GlossaryProvider>
                  <BanAllowlistGuard>
                    <AppContent />
                  </BanAllowlistGuard>
                </GlossaryProvider>
              </NotificationProvider>
            </LanguageProvider>
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
