import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

// Permission types for the application
type Permission =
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
  | "view:system"
  | "manage:system";

// Role-based permissions mapping
const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  super_admin: [
    "view:summaries", "create:summaries", "edit:summaries", "delete:summaries",
    "view:quizzes", "create:quizzes", "edit:quizzes", "delete:quizzes",
    "view:courses", "create:courses", "edit:courses", "delete:courses",
    "view:news", "create:news", "edit:news", "delete:news",
    "view:users", "manage:users",
    "view:analytics", "view:admin", "manage:admin", "view:system", "manage:system"
  ],
  admin: [
    "view:summaries", "create:summaries", "edit:summaries", "delete:summaries",
    "view:quizzes", "create:quizzes", "edit:quizzes", "delete:quizzes",
    "view:courses", "create:courses", "edit:courses", "delete:courses",
    "view:news", "create:news", "edit:news", "delete:news",
    "view:users", "manage:users",
    "view:analytics", "view:admin"
  ],
  doctor: [
    "view:summaries", "create:summaries", "edit:own:summaries",
    "view:quizzes", "create:quizzes", "edit:own:quizzes",
    "view:courses", "create:courses", "edit:own:courses",
    "view:news"
  ],
  viewer: [
    "view:summaries", "view:quizzes", "view:courses", "view:news"
  ],
  student: [
    "view:summaries", "view:quizzes", "view:courses", "view:news", "view:videos"
  ]
};

interface SecurityCheck {
  loading: boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  hasAllPermissions: (permissions: Permission[]) => boolean;
  canAccessRoute: (route: string) => boolean;
  isOwner: (resourceUserId: string) => boolean;
  logSecurityEvent: (event: string, details?: Record<string, any>) => Promise<void>;
}

// Protected routes configuration
const PROTECTED_ROUTES: Record<string, { auth: boolean; permissions?: Permission[]; adminOnly?: boolean }> = {
  "/add": { auth: true, permissions: ["create:summaries"] },
  "/edit/:id": { auth: true, permissions: ["edit:summaries"] },
  "/quizzes": { auth: true, permissions: ["view:quizzes"] },
  "/quiz-play/:id": { auth: true, permissions: ["view:quizzes"] },
  "/quiz-attempts": { auth: true, permissions: ["view:quizzes"] },
  "/admin": { auth: true, adminOnly: true, permissions: ["view:admin"] },
  "/instructor": { auth: true, permissions: ["view:courses", "create:courses"] },
  "/profile": { auth: true },
  "/courses/:id/manage": { auth: true, permissions: ["edit:courses"] }
};

export function useSecurity(): SecurityCheck {
  const { user, isAdmin, adminRole, isAdminLoading } = useAuth();
  const [userPermissions, setUserPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);

  // Load user permissions based on role
  useEffect(() => {
    const loadPermissions = async () => {
      if (!user) {
        setUserPermissions([]);
        setLoading(false);
        return;
      }

      try {
        // Start with base student permissions
        let permissions: Permission[] = [...(ROLE_PERMISSIONS.student || [])];

        // If admin, merge admin permissions
        if (isAdmin && adminRole) {
          const adminPerms = ROLE_PERMISSIONS[adminRole] || [];
          permissions = [...new Set([...permissions, ...adminPerms])];
        }

        // Only admins can have create/edit permissions
        // Students and regular users are strictly view-only
        if (!isAdmin) {
          // Force view-only permissions for non-admins
          permissions = ["view:summaries", "view:quizzes", "view:courses", "view:news", "view:videos"];
        }

        setUserPermissions(permissions);
      } catch (error) {
        console.error("Error loading permissions:", error);
        // Fallback to basic permissions
        setUserPermissions(ROLE_PERMISSIONS.student || []);
      } finally {
        setLoading(false);
      }
    };

    if (!isAdminLoading) {
      loadPermissions();
    }
  }, [user, isAdmin, adminRole, isAdminLoading]);

  // Check if user has a specific permission
  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (!user) return false;
      if (isAdmin && adminRole === "super_admin") return true;
      return userPermissions.includes(permission);
    },
    [user, isAdmin, adminRole, userPermissions]
  );

  // Check if user has any of the specified permissions
  const hasAnyPermission = useCallback(
    (permissions: Permission[]): boolean => {
      if (!user) return false;
      if (isAdmin && adminRole === "super_admin") return true;
      return permissions.some((p) => userPermissions.includes(p));
    },
    [user, isAdmin, adminRole, userPermissions]
  );

  // Check if user has all specified permissions
  const hasAllPermissions = useCallback(
    (permissions: Permission[]): boolean => {
      if (!user) return false;
      if (isAdmin && adminRole === "super_admin") return true;
      return permissions.every((p) => userPermissions.includes(p));
    },
    [user, isAdmin, adminRole, userPermissions]
  );

  // Check if user can access a specific route
  const canAccessRoute = useCallback(
    (route: string): boolean => {
      if (!user) return false;

      // Find matching route pattern
      const routeConfig = Object.entries(PROTECTED_ROUTES).find(([pattern]) => {
        // Convert pattern to regex
        const regexPattern = pattern
          .replace(/:id/g, "[^/]+")
          .replace(/\*/g, ".*");
        return new RegExp(`^${regexPattern}$`).test(route);
      });

      if (!routeConfig) return true; // Public route

      const config = routeConfig[1];

      // Check authentication
      if (config.auth && !user) return false;

      // Check admin only
      if (config.adminOnly && !isAdmin) return false;

      // Check permissions
      if (config.permissions && !hasAnyPermission(config.permissions)) {
        return false;
      }

      return true;
    },
    [user, isAdmin, hasAnyPermission]
  );

  // Check if user is owner of a resource
  const isOwner = useCallback(
    (resourceUserId: string): boolean => {
      if (!user) return false;
      return user.id === resourceUserId;
    },
    [user]
  );

  // Log security events for audit
  const logSecurityEvent = useCallback(
    async (event: string, details?: Record<string, any>): Promise<void> => {
      if (!user) return;

      try {
        await supabase.from("audit_logs").insert({
          operation_name: event,
          user_id: user.id,
          changed_data: {
            ...details,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
          },
        });
      } catch (error) {
        console.error("Error logging security event:", error);
      }
    },
    [user]
  );

  return {
    loading: loading || isAdminLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessRoute,
    isOwner,
    logSecurityEvent,
  };
}

// Hook for protecting resources with ownership check
export function useResourceSecurity(resourceType: string, resourceUserId?: string) {
  const { user, isAdmin } = useAuth();
  const { isOwner, logSecurityEvent, hasPermission } = useSecurity();

  const canView = isAdmin || !!user;
  const canEdit = isAdmin || (resourceUserId ? isOwner(resourceUserId) : false);
  const canDelete = isAdmin || (resourceUserId ? isOwner(resourceUserId) : false);

  const checkPermission = async (action: "view" | "edit" | "delete") => {
    const hasAccess =
      action === "view" ? canView : action === "edit" ? canEdit : canDelete;

    if (!hasAccess) {
      await logSecurityEvent("access_denied", {
        resourceType,
        resourceUserId,
        action,
        attemptedBy: user?.id,
      });
    }

    return hasAccess;
  };

  return {
    canView,
    canEdit,
    canDelete,
    checkPermission,
    isResourceOwner: resourceUserId ? isOwner(resourceUserId) : false,
  };
}

// Hook for rate limiting
export function useRateLimit(key: string, maxRequests: number = 10, windowMs: number = 60000) {
  const [isLimited, setIsLimited] = useState(false);

  const checkRateLimit = useCallback(() => {
    const now = Date.now();
    const storageKey = `rate_limit_${key}`;
    const stored = localStorage.getItem(storageKey);

    let requests: number[] = [];
    if (stored) {
      requests = JSON.parse(stored).filter((time: number) => now - time < windowMs);
    }

    if (requests.length >= maxRequests) {
      setIsLimited(true);
      return false;
    }

    requests.push(now);
    localStorage.setItem(storageKey, JSON.stringify(requests));
    setIsLimited(false);
    return true;
  }, [key, maxRequests, windowMs]);

  const resetRateLimit = useCallback(() => {
    localStorage.removeItem(`rate_limit_${key}`);
    setIsLimited(false);
  }, [key]);

  return { isLimited, checkRateLimit, resetRateLimit };
}
