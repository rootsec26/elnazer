import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useSecurity } from "../hooks/useSecurity";
import { supabase } from "../lib/supabase";
import { Shield, Loader2, Lock, Ban } from "lucide-react";
import toast from "react-hot-toast";
import { useLanguage } from "../contexts/LanguageContext";

interface AuthGuardProps {
  children: ReactNode;
  requireAuth?: boolean;
  requireAdmin?: boolean;
  requireInstructor?: boolean;
  permissions?: Array<
    | "view:summaries"
    | "create:summaries"
    | "edit:summaries"
    | "delete:summaries"
    | "view:quizzes"
    | "create:quizzes"
    | "edit:quizzes"
    | "delete:quizzes"
    | "view:courses"
    | "create:courses"
    | "edit:courses"
    | "delete:courses"
    | "view:news"
    | "create:news"
    | "edit:news"
    | "delete:news"
    | "view:users"
    | "manage:users"
    | "view:analytics"
    | "view:admin"
    | "manage:admin"
  >;
  fallback?: ReactNode;
  redirectTo?: string;
}

export function AuthGuard({
  children,
  requireAuth = true,
  requireAdmin = false,
  requireInstructor = false,
  permissions = [],
  fallback,
  redirectTo = "/login",
}: AuthGuardProps) {
  const { language, t, dir } = useLanguage();
  const { user, isAdmin, isAdminLoading, loading: authLoading } = useAuth();
  const { hasAnyPermission, loading: securityLoading, logSecurityEvent } =
    useSecurity();
  const location = useLocation();
  const [accessChecked, setAccessChecked] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [banMessage, setBanMessage] = useState("");

  useEffect(() => {
    const checkAccess = async () => {
      if (authLoading || isAdminLoading || securityLoading) return;

      // Log access attempt for sensitive routes
      if (requireAdmin || permissions.length > 0) {
        const hasAccess =
          (!requireAuth || !!user) &&
          (!requireAdmin || isAdmin) &&
          (permissions.length === 0 || hasAnyPermission(permissions));

        if (!hasAccess && user) {
          await logSecurityEvent("unauthorized_access_attempt", {
            route: location.pathname,
            requireAdmin,
            requiredPermissions: permissions,
            userRole: isAdmin ? "admin" : "user",
          });
        }
      }

      setAccessChecked(true);
    };

    checkAccess();
  }, [
    user,
    isAdmin,
    isAdminLoading,
    authLoading,
    securityLoading,
    requireAdmin,
    permissions,
    location.pathname,
    logSecurityEvent,
    requireAuth,
    hasAnyPermission,
  ]);

  // Check ban status for authenticated users
  useEffect(() => {
    const checkBan = async () => {
      if (!user || authLoading) return;

      try {
        const { data, error } = await supabase.rpc("check_student_ban_status", {
          p_student_id: user.id,
        });

        if (!error && data && data.length > 0 && data[0].is_banned) {
          setIsBanned(true);
          setBanMessage(data[0].ban_reason || (language === "ar" ? "تم حظر حسابك. يرجى التواصل مع الإدارة." : "Your account has been banned. Please contact administration."));
          // Force sign out
          await supabase.auth.signOut({ scope: "local" });
        }
      } catch (err) {
        console.error("Ban check failed:", err);
      }
    };

    checkBan();
  }, [user, authLoading]);

  // Show loading state
  if (authLoading || isAdminLoading || securityLoading || !accessChecked) {
    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-brand-blue animate-spin mx-auto mb-4" />
          <p className="text-brand-gray">
            {language === "ar" ? "جاري التحقق من الصلاحيات..." : "Verifying permissions..."}
          </p>
        </div>
      </div>
    );
  }

  // Check authentication
  if (requireAuth && !user) {
    return (
      <Navigate
        to={redirectTo}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  // Check if user is banned
  if (isBanned) {
    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center p-4">
        <div className="rounded-xl border border-white/[0.08] bg-brand-navy/80 backdrop-blur-xl p-8 max-w-md w-full text-center shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]">
          <Ban className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">
            {language === "ar" ? "الحساب محظور" : "Account Banned"}
          </h2>
          <p className="text-brand-gray mb-6">
            {banMessage || (language === "ar" ? "تم حظر حسابك. يرجى التواصل مع الإدارة." : "Your account has been banned. Please contact administration.")}
          </p>
          const navigate = useNavigate();

...

          <button
            onClick={() => navigate('/login')}
            className="w-full py-3 px-4 bg-brand-charcoal text-white rounded-lg hover:bg-brand-charcoal/80 transition-colors border border-white/10"
          >
            {language === "ar" ? "العودة لتسجيل الدخول" : "Return to Login"}
          </button>
        </div>
      </div>
    );
  }

  // Check admin requirement
  if (requireAdmin && !isAdmin) {
    toast.error(language === "ar" ? "تم رفض الوصول. ليس لديك صلاحية الوصول إلى لوحة الإدارة." : "Access denied. You don't have permission to access the admin dashboard.", { duration: 4000 });
    return <Navigate to="/" replace />;
  }

  // Check instructor requirement
  if (requireInstructor && !isAdmin) {
    // Additional instructor check can be implemented here
    // For now, we redirect to home
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center p-4">
        <div className="rounded-xl border border-white/[0.08] bg-brand-navy/80 backdrop-blur-xl p-8 max-w-md w-full text-center shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]">
          <Lock className="w-16 h-16 text-brand-gold mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">
            {language === "ar" ? "مطلوب وصول المدرّس" : "Instructor Access Required"}
          </h2>
          <p className="text-brand-gray mb-6">
            {language === "ar" ? "هذه الصفحة متاحة فقط للمدرّسين المعتمدين." : "This page is only available to certified instructors."}
          </p>
          <button
            onClick={() => window.history.back()}
            className="w-full py-3 px-4 bg-brand-charcoal text-white rounded-lg hover:bg-brand-charcoal/80 transition-colors border border-white/10"
          >
            {language === "ar" ? "رجوع" : "Go Back"}
          </button>
        </div>
      </div>
    );
  }

  // Check permissions
  if (permissions.length > 0 && !hasAnyPermission(permissions)) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center p-4">
        <div className="rounded-xl border border-white/[0.08] bg-brand-navy/80 backdrop-blur-xl p-8 max-w-md w-full text-center shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]">
          <Lock className="w-16 h-16 text-brand-gold mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">
            {language === "ar" ? "صلاحيات غير كافية" : "Insufficient Permissions"}
          </h2>
          <p className="text-brand-gray mb-6">
            {language === "ar" ? "ليس لديك الصلاحيات المطلوبة للوصول إلى هذا المحتوى." : "You do not have the required permissions to access this content."}
          </p>
          <button
            onClick={() => window.history.back()}
            className="w-full py-3 px-4 bg-brand-charcoal text-white rounded-lg hover:bg-brand-charcoal/80 transition-colors border border-white/10"
          >
            {language === "ar" ? "رجوع" : "Go Back"}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Component for resource-level permissions
interface ResourceGuardProps {
  children: ReactNode;
  resourceType: "summary" | "quiz" | "course" | "news" | "appeal";
  resourceUserId?: string;
  action: "view" | "edit" | "delete";
  isPublic?: boolean;
  fallback?: ReactNode;
}

export function ResourceGuard({
  children,
  resourceType,
  resourceUserId,
  action,
  isPublic = false,
  fallback,
}: ResourceGuardProps) {
  const { language, t, dir } = useLanguage();
  const { user, isAdmin } = useAuth();
  const { logSecurityEvent } = useSecurity();

  const canAccess = () => {
    // Public resources can be viewed by anyone
    if (action === "view" && isPublic) return true;

    // Authenticated users can view
    if (action === "view" && user) return true;

    // Admins can do anything
    if (isAdmin) return true;

    // Owners can edit/delete their own resources
    if (
      resourceUserId &&
      user?.id === resourceUserId &&
      (action === "edit" || action === "delete")
    ) {
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (!canAccess() && user) {
      logSecurityEvent("resource_access_denied", {
        resourceType,
        resourceUserId,
        action,
        attemptedBy: user.id,
      });
    }
  }, [resourceType, resourceUserId, action, user, logSecurityEvent]);

  if (!canAccess()) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center p-4">
        <div className="rounded-xl border border-white/[0.08] bg-brand-navy/80 backdrop-blur-xl p-8 max-w-md w-full text-center shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]">
          <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">
            {language === "ar" ? "غير مصرح لك بالوصول" : "Unauthorized"}
          </h2>
          <p className="text-brand-gray mb-6">
            {language === "ar"
              ? `لا يمكنك ${action === "view" ? "عرض" : action === "edit" ? "تعديل" : "حذف"} ${resourceType === "summary" ? "الملخص" : resourceType === "quiz" ? "الاختبار" : resourceType === "course" ? "الكورس" : resourceType === "news" ? "الخبر" : "الاستئناف"}.`
              : `You cannot ${action === "view" ? "view" : action === "edit" ? "edit" : "delete"} this ${resourceType === "summary" ? "summary" : resourceType === "quiz" ? "quiz" : resourceType === "course" ? "course" : resourceType === "news" ? "news" : "appeal"}.`}
            {resourceUserId && user?.id !== resourceUserId && !isAdmin && (
              <span className="block mt-2">
                {language === "ar" ? "فقط المالك أو المسؤول يمكنه القيام بذلك." : "Only the owner or an administrator can do this."}
              </span>
            )}
          </p>
          <button
            onClick={() => window.history.back()}
            className="w-full py-3 px-4 bg-brand-charcoal text-white rounded-lg hover:bg-brand-charcoal/80 transition-colors border border-white/10"
          >
            {language === "ar" ? "رجوع" : "Go Back"}
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Higher-order component for wrapping pages
// Route guard for super_admin-only pages
export function SuperAdminRoute({ children }: { children: ReactNode }) {
  const { language, t, dir } = useLanguage();
  const { adminRole, isAdminLoading } = useAuth();
  const location = useLocation();

  if (isAdminLoading) {
    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-brand-blue animate-spin mx-auto mb-4" />
          <p className="text-brand-gray">{language === "ar" ? "جاري التحقق من الصلاحيات..." : "Verifying permissions..."}</p>
        </div>
      </div>
    );
  }

  if (adminRole !== "super_admin") {
    return <Navigate to="/admin" state={{ error: "unauthorized" }} replace />;
  }

  return <>{children}</>;
}

export function withAuthGuard<P extends object>(
  Component: React.ComponentType<P>,
  options: Omit<AuthGuardProps, "children"> = {}
) {
  return function WrappedComponent(props: P) {
    return (
      <AuthGuard {...options}>
        <Component {...props} />
      </AuthGuard>
    );
  };
}
