# Security Documentation

## Overview

This document describes the security architecture implemented in the Masar X platform, including RLS policies, authentication guards, and security middleware.

## Table of Contents

1. [Row Level Security (RLS) Policies](#row-level-security-rls-policies)
2. [Authentication & Authorization](#authentication--authorization)
3. [Security Hooks & Middleware](#security-hooks--middleware)
4. [Route Protection](#route-protection)
5. [Audit Logging](#audit-logging)
6. [Best Practices](#best-practices)

---

## Row Level Security (RLS) Policies

All database tables have RLS enabled with appropriate policies. These policies are defined in:
- `supabase/schema.sql`
- `supabase/migrations_manual/02_rls_policies.sql`

### Policy Summary

| Table | Select | Insert | Update | Delete |
|-------|--------|--------|--------|--------|
| profiles | Everyone | Own | Own | - |
| admins | Authenticated | Super Admin | Super Admin | Super Admin |
| subjects | Everyone | Admin | Admin | Admin |
| summaries | Approved/Owner/Admin | Authenticated | Owner/Admin | Owner/Admin |
| quizzes | Published/Owner/Admin | Authenticated | Owner/Admin | Owner/Admin |
| quiz_questions | Quiz Visibility | Quiz Owner | Quiz Owner | Quiz Owner |
| quiz_attempts | Own/Admin | Authenticated | - | - |
| reviews | Everyone | Authenticated | Own/Admin | Own/Admin |
| news | Active/Admin | Admin | Admin | Admin |
| appeals | Own/Admin | Authenticated | Own (pending) | Admin |
| courses | Published/Instructor/Admin | Authenticated | Instructor/Admin | Instructor/Admin |
| enrollments | Student/Instructor/Admin | Authenticated | Instructor/Admin | - |
| course_summaries | Course Visibility | Instructor/Admin | Instructor/Admin | Instructor/Admin |
| course_videos | Course Visibility | Instructor/Admin | Instructor/Admin | Instructor/Admin |
| course_files | Course Visibility | Instructor/Admin | Instructor/Admin | Instructor/Admin |
| chats | Participant/Creator | Authenticated | - | - |
| messages | Chat Participant | Chat Participant | Own | - |
| chat_participants | Chat Participant | Chat Member | - | - |
| ai_summaries | Chat Participant | System | System | System |
| assistant_messages | Own | Own | Own | - |
| notifications | Own | System | Own | - |
| password_reset_tokens | System | System | System | System |
| analytics | Own/Admin | Authenticated | - | - |
| system_logs | Admin | System | - | - |
| audit_logs | Admin | System | - | - |
| units | Everyone | Admin | Admin | Admin |

---

## Authentication & Authorization

### AuthGuard Component

The `AuthGuard` component provides comprehensive route protection:

```tsx
import { AuthGuard } from "./components/AuthGuard";

// Basic authentication check
<AuthGuard requireAuth={true}>
  <ProtectedPage />
</AuthGuard>

// Admin only
<AuthGuard requireAuth={true} requireAdmin={true}>
  <AdminPage />
</AuthGuard>

// Permission-based
<AuthGuard 
  requireAuth={true} 
  permissions={["create:summaries", "edit:summaries"]}
>
  <EditorPage />
</AuthGuard>
```

### Available Permissions

- `view:summaries`, `create:summaries`, `edit:summaries`, `delete:summaries`
- `view:quizzes`, `create:quizzes`, `edit:quizzes`, `delete:quizzes`
- `view:courses`, `create:courses`, `edit:courses`, `delete:courses`
- `view:news`, `create:news`, `edit:news`, `delete:news`
- `view:users`, `manage:users`
- `view:analytics`, `view:admin`, `manage:admin`, `view:system`, `manage:system`

### Role-Based Access

| Role | Permissions |
|------|-------------|
| super_admin | All permissions |
| admin | Most permissions except system management |
| doctor | Create/edit own content |
| viewer | View only |
| student | View + create summaries/quizzes |

---

## Security Hooks & Middleware

### useSecurity Hook

```tsx
import { useSecurity } from "./hooks/useSecurity";

function MyComponent() {
  const { 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions,
    canAccessRoute,
    isOwner,
    logSecurityEvent 
  } = useSecurity();

  // Check single permission
  if (hasPermission("create:summaries")) {
    // Show create button
  }

  // Check any permission
  if (hasAnyPermission(["edit:summaries", "delete:summaries"])) {
    // Show edit/delete controls
  }

  // Check route access
  if (canAccessRoute("/admin")) {
    // Show admin link
  }

  // Check ownership
  if (isOwner(resource.user_id)) {
    // Show owner controls
  }

  // Log security event
  await logSecurityEvent("suspicious_activity", { details });
}
```

### useResourceSecurity Hook

```tsx
import { useResourceSecurity } from "./hooks/useSecurity";

function ResourceComponent({ resource }) {
  const { canView, canEdit, canDelete, isResourceOwner } = useResourceSecurity(
    "summary",
    resource.user_id
  );

  return (
    <div>
      {canView && <ViewContent />}
      {canEdit && <EditButton />}
      {canDelete && <DeleteButton />}
    </div>
  );
}
```

### useRateLimit Hook

```tsx
import { useRateLimit } from "./hooks/useSecurity";

function FormComponent() {
  const { isLimited, checkRateLimit, resetRateLimit } = useRateLimit(
    "submit_form",
    5, // max 5 requests
    60000 // per 1 minute
  );

  const handleSubmit = () => {
    if (!checkRateLimit()) {
      alert("Too many attempts. Please try again later.");
      return;
    }
    // Process submission
  };
}
```

---

## Route Protection

### Protected Routes in App.tsx

Routes are protected using the `ProtectedRoute` component which wraps `AuthGuard`:

```tsx
<Route
  path="/admin"
  element={
    <ProtectedRoute adminOnly>
      <AdminDashboard />
    </ProtectedRoute>
  }
/>

<Route
  path="/add"
  element={
    <ProtectedRoute>
      <AddSummaryPage />
    </ProtectedRoute>
  }
/>
```

### Resource Guard

```tsx
import { ResourceGuard } from "./components/AuthGuard";

<ResourceGuard
  resourceType="summary"
  resourceUserId={summary.user_id}
  action="edit"
  isPublic={summary.status === "approved"}
>
  <EditSummaryForm />
</ResourceGuard>
```

---

## Audit Logging

Security events are logged to the `audit_logs` table:

### Logged Events

- `unauthorized_access_attempt` - User tried to access restricted route
- `resource_access_denied` - User tried to access restricted resource
- `suspicious_activity` - Custom security events

### Log Structure

```json
{
  "operation_name": "event_type",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z",
  "changed_data": {
    "route": "/admin",
    "userAgent": "...",
    "details": {...}
  }
}
```

---

## Best Practices

### 1. Always Use RLS
- Never rely solely on client-side checks
- Always enable RLS on all tables
- Test policies with different user roles

### 2. Defense in Depth
- Client-side: Use AuthGuard for UX
- Server-side: RLS policies enforce security
- Database: Constraints and validations

### 3. Principle of Least Privilege
- Grant minimum necessary permissions
- Use specific permissions instead of broad access
- Regular review of admin roles

### 4. Audit Everything
- Log all security-relevant events
- Monitor for suspicious patterns
- Regular security audits

### 5. Secure Storage
- Never store passwords in code
- Use environment variables for secrets
- Rotate API keys regularly

---

## Security Checklist

- [ ] RLS enabled on all tables
- [ ] Policies tested with different roles
- [ ] AuthGuard used on protected routes
- [ ] Audit logging implemented
- [ ] Rate limiting configured
- [ ] Environment variables secured
- [ ] Regular security reviews scheduled

---

## Emergency Contacts

For security issues, contact:
- Security Team: security@masarx.com
- Admin Dashboard: `/admin` (admin only)
