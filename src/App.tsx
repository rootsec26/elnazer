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
import { GlossaryProvider, useGlossaryContext } from "./contexts/GlossaryContext";
import { NotificationProvider } from "./components/NotificationManager";
import { Layout } from "./components/Layout";
import { OnboardingModal } from "./components/OnboardingModal";
import { GlossarySidePanel, GlossaryTrigger } from "./components/GlossarySidePanel";
import ErrorBoundary from "./components/ErrorBoundary";
import { AuthGuard, SuperAdminRoute } from "./components/AuthGuard";
import { SplashScreen } from "./components/SplashScreen";
import { DeviceProtectionWrapper } from "./components/DeviceProtectionWrapper";
import { SmartWelcomeNotification, useShouldShowWelcome } from "./components/SmartWelcomeNotification";
const DevImpersonationBanner = import.meta.env.DEV ? lazy(() => import("./components/DevImpersonationBanner").then(m => ({ default: m.DevImpersonationBanner }))) : () => null;
import { ToastContainer } from "./components/ui/Toast";
import { supabase } from "./lib/supabase";
import { useBanGuard } from "./hooks/useBanGuard";
import { useRoutePersistence, loadSavedRoute, isExcludedRoute, ONE_HOUR_MS } from "./hooks/useRoutePersistence";
import { useSessionTracker } from "./hooks/useSessionTracker";

// Eager load critical pages, lazy load others for better performance
import HomePage from "./pages/HomePage";
import AddSummaryPage from "./pages/AddSummaryPage";
import AddLessonPage from "./pages/AddLessonPage";
const EditSummaryPage = lazy(() => import("./pages/EditSummaryPage"));

// Lazy load less critical pages
const SummaryDetailPage = lazy(() => import("./pages/SummaryDetailPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignUpPage = lazy(() => import("./pages/SignUpPage"));
const AuthCallbackPage = lazy(() => import("./pages/AuthCallbackPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const NoInternetPage = lazy(() => import("./pages/NoInternetPage"));
const NewsPage = lazy(() => import("./pages/NewsPage"));
const SubjectsPage = lazy(() => import("./pages/SubjectsPage"));
const SubjectSummariesPage = lazy(() => import("./pages/SubjectSummariesPage"));
const QuizDashboardPage = lazy(() => import("./pages/QuizDashboardPage"));
const QuizPlayPage = lazy(() => import("./pages/QuizPlayPage"));
const QuizExamPage = lazy(() => import("./pages/QuizExamPage"));
const QuizAttemptsPage = lazy(() => import("./pages/QuizAttemptsPage"));
const QuizResultPage = lazy(() => import("./pages/QuizResultPage"));
// Secondary Education System Pages
const LevelPage = lazy(() => import("./pages/LevelPage"));
import UnitPage from "./pages/UnitPage";
// Course-related pages
const CoursesPage = lazy(() => import("./pages/CoursesPage"));
const CourseDetailPage = lazy(() => import("./pages/CourseDetailPage"));
const InstructorDashboard = lazy(() => import("./pages/InstructorDashboard"));
const AdminCoursePage = lazy(() => import("./pages/AdminCoursePage"));

const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const PrivacyDetailsPage = lazy(() => import("./pages/PrivacyDetailsPage"));
const SecurityWarningPage = lazy(() => import("./pages/SecurityWarningPage"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const Gamification = lazy(() => import("./pages/Gamification"));
const MonthlyLeaderboardPage = lazy(() => import("./pages/MonthlyLeaderboardPage"));
const StudentNotebook = lazy(() => import("./pages/StudentNotebook"));
const WeakPointsDashboard = lazy(() => import("./components/WeakPointsDashboard"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));

// Lazy load non-essential components (deferred to after main UI)
const SecurityNotifications = lazy(() => import("./components/SecurityNotifications"));
const BannedPage = lazy(() => import("./pages/BannedPage").then(m => ({ default: m.BannedPage })));

// Protected Route Component - Now using AuthGuard for enhanced security
function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: JSX.Element;
  adminOnly?: boolean;
}) {
  return (
    <AuthGuard requireAuth={true} requireAdmin={adminOnly}>
      {children}
    </AuthGuard>
  );
}

function AppContent() {
  useSessionTracker();
  const authContext = useAuth();
  const { user, loading } = authContext;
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

  // Persist the current route on every navigation (tracking only — restoration is synchronous below)
  useRoutePersistence();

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
    if (user && !loading) {
      const academicLevel = user.user_metadata?.academic_level;

      if (!academicLevel) {
        setShowOnboarding(true);
      } else {
        setShowOnboarding(false);
      }
    } else {
      setShowOnboarding(false);
    }
  }, [user, loading]);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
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

  // Global ban guard — checks is_banned and subscribes to realtime enforcement
  useBanGuard();

  // Clean up URL auth params after session is established (prevents white screen on refresh)
  // AuthCallbackPage handles its own redirect after code exchange, so we only
  // clean up stray params on non-callback routes to avoid competing navigations.
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('code') || urlParams.has('access_token')) {
      // Only clean up if we're NOT on a callback page (those handle their own flow)
      const pathname = window.location.pathname;
      if (!pathname.startsWith('/auth/callback') && !pathname.startsWith('/auth/v1/callback')) {
        navigate('/', { replace: true });
      }
    }
  }, [navigate]);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Show splash screen on initial load
  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold mx-auto"></div>
          <p className="mt-4 text-brand-gray">
            Loading...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <DeviceProtectionWrapper>
        <Layout>
          <Suspense
          fallback={
            <div className="min-h-screen bg-[#050505] flex items-center justify-center">
              <div className="text-center">
                <div className="animate-pulse">
                  <div className="w-12 h-12 bg-brand-gold/20 rounded-full mx-auto mb-4"></div>
                  <div className="h-4 bg-gray-800 rounded w-32 mx-auto mb-2"></div>
                  <div className="h-3 bg-gray-800 rounded w-24 mx-auto"></div>
                </div>
                <p className="mt-4 text-xs text-brand-gray">
                  Loading page...
                </p>
              </div>
            </div>
          }
        >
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
            {/* Secondary Education System Routes */}
            <Route path="/level/:levelId" element={<LevelPage />} />
            <Route path="/level/:levelId/unit/:unitId" element={<UnitPage />} />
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
                <ProtectedRoute>
                  <AddSummaryPage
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
              element={<AddLessonPage />}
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
                <ProtectedRoute>
                  <InstructorDashboard />
                </ProtectedRoute>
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
            <Route path="/banned" element={<BannedPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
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
      
      {/* Floating Glossary Trigger Button */}
      {user && !showSplash && (
        <GlossaryTrigger />
      )}

      {/* Security Notifications - Deferred: only load after main UI paints */}
      {deferredLoad && (
        <Suspense fallback={null}>
          <SecurityNotifications />
        </Suspense>
      )}
      
      {/* Toast Notifications Container */}
      <ToastContainer />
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
            <NotificationProvider>
              <GlossaryProvider>
                <AppContent />
              </GlossaryProvider>
            </NotificationProvider>
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
